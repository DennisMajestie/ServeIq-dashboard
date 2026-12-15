import { Injectable, inject, signal } from '@angular/core';
import {
  AuditApiService,
  AuditLog,
  BillsApiService,
  OrderGroup,
  OrderGroupItem,
  OrdersApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { catchError, finalize, firstValueFrom, forkJoin, map, of } from 'rxjs';
import { CurrencyContextService } from '../../core/currency-context.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';

export interface GroupProgress {
  readonly total: number;
  readonly completed: number;
  readonly failed: boolean;
  readonly errorMessage?: string;
}

export type QueueAction = 'approve' | 'decline' | 'deliver';
export type QueueBody = Record<string, unknown>;

interface FailedGroup {
  readonly action: QueueAction;
  readonly getBody?: (itemId: string) => QueueBody;
  readonly progress: GroupProgress;
}

export interface PickupFailure {
  readonly item: OrderGroupItem;
  readonly message: string;
}

const ACTION_FALLBACK: Record<QueueAction, string> = {
  approve: 'Could not approve this order. Retry the remaining items.',
  decline: 'Could not decline this order. Retry the remaining items.',
  deliver: 'Could not clear this order. Retry the remaining items.',
};

function withId(set: ReadonlySet<string>, id: string): ReadonlySet<string> {
  return new Set(set).add(id);
}

function withoutId(set: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(set);
  next.delete(id);
  return next;
}

@Injectable({ providedIn: 'root' })
export class OrderQueueActionsService {
  private readonly api = inject(OrdersApiService);
  private readonly billsApi = inject(BillsApiService);
  private readonly auditApi = inject(AuditApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly currency = inject(CurrencyContextService);

  readonly processingGroupId = signal<string | null>(null);
  readonly groupProgress = signal<GroupProgress | null>(null);
  readonly isProcessingAction = signal(false);
  /** Orders that stopped part-way, with what is needed to carry on. */
  private readonly failedGroups = signal<ReadonlyMap<string, FailedGroup>>(new Map());
  /** Order item ids whose pickup confirmation is in flight. */
  readonly pickupInFlight = signal<ReadonlySet<string>>(new Set());
  /** Order item id -> backend message for pickups that failed and can be retried. */
  readonly pickupFailures = signal<ReadonlyMap<string, string>>(new Map());
  /** Tab ids whose cash confirmation / cash-request removal is in flight. */
  readonly cashConfirmingTabIds = signal<ReadonlySet<string>>(new Set());
  readonly cashRemovingTabIds = signal<ReadonlySet<string>>(new Set());

  groupKey(group: OrderGroup): string {
    return group.tabId + group.createdAt;
  }

  isProcessingGroup(group: OrderGroup): boolean {
    return this.processingGroupId() === this.groupKey(group);
  }

  progressFor(group: OrderGroup): GroupProgress | null {
    if (this.isProcessingGroup(group)) return this.groupProgress();
    return this.failedGroups().get(this.groupKey(group))?.progress ?? null;
  }

  isPickingUp(group: OrderGroup): boolean {
    const inFlight = this.pickupInFlight();
    return group.items.some((item) => inFlight.has(item.id));
  }

  pickupFailuresFor(group: OrderGroup): readonly PickupFailure[] {
    const failures = this.pickupFailures();
    return group.items
      .filter((item) => !item._actionDone && failures.has(item.id))
      .map((item) => ({ item, message: failures.get(item.id) ?? '' }));
  }

  isConfirmingCash(tabId: string): boolean {
    return this.cashConfirmingTabIds().has(tabId);
  }

  isRemovingCash(tabId: string): boolean {
    return this.cashRemovingTabIds().has(tabId);
  }

  private isCashBusy(tabId: string): boolean {
    return this.isConfirmingCash(tabId) || this.isRemovingCash(tabId);
  }

  /** Sends the items that did not go through again, with the same answers as before. */
  retryGroup(group: OrderGroup): Promise<void> {
    const failed = this.failedGroups().get(this.groupKey(group));
    if (!failed) return Promise.resolve();
    return this.executeSequentially(group, failed.action, failed.getBody);
  }

  private setFailed(group: OrderGroup, failed: FailedGroup | null): void {
    this.failedGroups.update((current) => {
      const next = new Map(current);
      if (failed) next.set(this.groupKey(group), failed);
      else next.delete(this.groupKey(group));
      return next;
    });
  }

  async executeSequentially(
    group: OrderGroup,
    action: QueueAction,
    getBody?: (itemId: string) => QueueBody,
  ): Promise<void> {
    if (this.processingGroupId() === this.groupKey(group)) return;
    this.setFailed(group, null);
    this.processingGroupId.set(this.groupKey(group));
    this.groupProgress.set({ total: group.items.length, completed: 0, failed: false });

    const remaining = group.items.filter((item) => !item._actionDone);
    const toProcess = remaining.length > 0 ? remaining : group.items;

    for (const item of toProcess) {
      if (item._actionDone) continue;
      this.groupProgress.set({
        total: group.items.length,
        completed: group.items.filter((entry) => entry._actionDone).length,
        failed: false,
      });
      try {
        const body = getBody?.(item.id);
        if (action === 'approve') {
          await firstValueFrom(this.api.approveOrder(item.id, body as any));
        } else if (action === 'decline') {
          await firstValueFrom(this.api.declineOrder(item.id, body as any));
        } else {
          await firstValueFrom(this.api.deliverOrder(item.id));
        }
        item._actionDone = true;
      } catch (err) {
        const message = showApiErrorToast(err, ACTION_FALLBACK[action]);
        const progress: GroupProgress = {
          total: group.items.length,
          completed: group.items.filter((entry) => entry._actionDone).length,
          failed: true,
          errorMessage: message,
        };
        this.groupProgress.set(progress);
        this.setFailed(group, { action, getBody, progress });
        this.toasts.toast(message, { warn: true });
        this.processingGroupId.set(null);
        return;
      }
    }

    this.groupProgress.set({
      total: group.items.length,
      completed: group.items.length,
      failed: false,
    });
    this.processingGroupId.set(null);
  }

  /**
   * Confirms waiter pickup with one request per item (unchanged API usage). Each item has its
   * own in-flight guard; once all requests settle, succeeded items stay confirmed and failed
   * items are recorded with the backend message so only they are sent again on retry.
   */
  confirmPickup(group: OrderGroup, onDone: () => void): void {
    if (this.isProcessingGroup(group) || this.isPickingUp(group)) return;
    if (this.pickupTargets(group).length === 0) return;
    void this.dialogs
      .confirm({
        title: 'Confirm Waiter Pickup?',
        message: `Has the waiter collected the order for Table ${group.tableNumber || '—'}?`,
        confirmLabel: 'Yes, Picked Up',
      })
      .then((confirmed) => {
        if (!confirmed || this.isPickingUp(group)) return;
        const items = this.pickupTargets(group);
        if (items.length === 0) return;
        this.pickupInFlight.update((set) => new Set([...set, ...items.map((item) => item.id)]));
        this.pickupFailures.update((failures) => {
          const next = new Map(failures);
          items.forEach((item) => next.delete(item.id));
          return next;
        });
        forkJoin(
          items.map((item) =>
            this.api.confirmPickup(item.id).pipe(
              map(() => ({ item, error: null as string | null })),
              catchError((err: unknown) =>
                of({ item, error: showApiErrorToast(err, 'Failed to confirm pickup') }),
              ),
              finalize(() => this.pickupInFlight.update((set) => withoutId(set, item.id))),
            ),
          ),
        ).subscribe((results) => {
          const failed: PickupFailure[] = [];
          for (const result of results) {
            if (result.error === null) result.item._actionDone = true;
            else failed.push({ item: result.item, message: result.error });
          }
          if (failed.length > 0) {
            this.pickupFailures.update((failures) => {
              const next = new Map(failures);
              failed.forEach((entry) => next.set(entry.item.id, entry.message));
              return next;
            });
            const detail = failed
              .map((entry) => `${entry.item.menuItemName}: ${entry.message}`)
              .join('; ');
            this.toasts.toast(
              `Pickup not confirmed for ${failed.length} of ${results.length} items (${detail}). Retry to send only the failed items.`,
              { warn: true },
            );
          }
          if (failed.length < results.length) onDone();
        });
      });
  }

  /** Items still to confirm: only the previously failed ones when a retry is pending. */
  private pickupTargets(group: OrderGroup): readonly OrderGroupItem[] {
    const open = group.items.filter((item) => !item._actionDone);
    const failures = this.pickupFailures();
    const failed = open.filter((item) => failures.has(item.id));
    return failed.length > 0 ? failed : open;
  }

  confirmCash(group: OrderGroup, onDone: () => void): void {
    const tabId = group.tabId;
    if (this.isProcessingGroup(group) || this.isCashBusy(tabId)) return;
    void this.dialogs
      .confirm({
        title: 'Confirm Cash Payment?',
        message: `Table ${group.tableNumber || '—'} has chosen to pay cash at the counter. Expected amount: ${this.currency.formatKobo(group.billTotalKobo ?? group.totalKobo ?? 0)}. Confirming records the cash payment and returns the held order to Pending.`,
        confirmLabel: 'Yes, Confirm Cash',
      })
      .then((confirmed) => {
        if (!confirmed || this.isCashBusy(tabId)) return;
        this.cashConfirmingTabIds.update((set) => withId(set, tabId));
        this.billsApi
          .confirmCash(tabId)
          .pipe(finalize(() => this.cashConfirmingTabIds.update((set) => withoutId(set, tabId))))
          .subscribe({
            next: () => {
              this.toasts.toast('Payment Confirmed — cash received');
              onDone();
            },
            error: (err) => {
              this.toasts.toast(showApiErrorToast(err, 'Failed to confirm cash payment'), {
                warn: true,
              });
            },
          });
      });
  }

  removeCash(group: OrderGroup, onDone: () => void): void {
    const tabId = group.tabId;
    if (this.isCashBusy(tabId)) return;
    void this.dialogs
      .confirm({
        title: 'Remove Cash Request?',
        message: `Remove the pending cash request for Table ${group.tableNumber || '—'}?`,
        confirmLabel: 'Yes, remove it',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed || this.isCashBusy(tabId)) return;
        this.cashRemovingTabIds.update((set) => withId(set, tabId));
        this.billsApi
          .removeCashRequest(tabId)
          .pipe(finalize(() => this.cashRemovingTabIds.update((set) => withoutId(set, tabId))))
          .subscribe({
            next: () => {
              this.toasts.toast('Request Removed — cash request cleared');
              onDone();
            },
            error: (err) => {
              this.toasts.toast(showApiErrorToast(err, 'Failed to remove cash request'), {
                warn: true,
              });
            },
          });
      });
  }

  loadTimeline(groupId: string): Promise<readonly AuditLog[]> {
    return firstValueFrom(
      this.auditApi.list({ entity_type: 'order', entity_id: groupId, limit: 50 }),
    ).then((result: any) => (Array.isArray(result) ? result : (result?.data ?? [])));
  }
}
