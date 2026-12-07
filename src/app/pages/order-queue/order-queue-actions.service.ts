import { Injectable, inject, signal } from '@angular/core';
import {
  AuditApiService,
  AuditLog,
  BillsApiService,
  OrderGroup,
  OrdersApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { firstValueFrom } from 'rxjs';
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
  readonly cashProcessingTabId = signal<string | null>(null);
  readonly cashRemovingTabId = signal<string | null>(null);

  groupKey(group: OrderGroup): string {
    return group.tabId + group.createdAt;
  }

  isProcessingGroup(group: OrderGroup): boolean {
    return this.processingGroupId() === this.groupKey(group);
  }

  progressFor(group: OrderGroup): GroupProgress | null {
    if (!this.isProcessingGroup(group)) return null;
    return this.groupProgress();
  }

  retryGroup(): void {
    if (this.groupProgress()?.failed) this.groupProgress.set(null);
  }

  async executeSequentially(
    group: OrderGroup,
    action: QueueAction,
    getBody?: (itemId: string) => QueueBody,
  ): Promise<void> {
    if (this.processingGroupId() === this.groupKey(group)) return;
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
      } catch {
        this.groupProgress.set({
          total: group.items.length,
          completed: group.items.filter((entry) => entry._actionDone).length,
          failed: true,
          errorMessage: 'An error occurred',
        });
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

  confirmPickup(group: OrderGroup, onDone: () => void): void {
    if (this.isProcessingAction() || this.isProcessingGroup(group)) return;
    void this.dialogs
      .confirm({
        title: 'Confirm Waiter Pickup?',
        message: `Has the waiter collected the order for Table ${group.tableNumber || '—'}?`,
        confirmLabel: 'Yes, Picked Up',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        this.isProcessingAction.set(true);
        const items = group.items.filter((item) => !item._actionDone);
        let completed = 0;
        items.forEach((item) => {
          this.api.confirmPickup(item.id).subscribe({
            next: () => {
              item._actionDone = true;
              completed++;
              if (completed === items.length) {
                this.isProcessingAction.set(false);
                onDone();
              }
            },
            error: (err) => {
              this.isProcessingAction.set(false);
              this.toasts.toast(showApiErrorToast(err, 'Failed to confirm pickup'), { warn: true });
            },
          });
        });
      });
  }

  confirmCash(group: OrderGroup, onDone: () => void): void {
    if (this.isProcessingAction() || this.isProcessingGroup(group) || this.cashProcessingTabId())
      return;
    void this.dialogs
      .confirm({
        title: 'Confirm Cash Payment?',
        message: `Table ${group.tableNumber || '—'} has chosen to pay cash at the counter. Expected amount: ${this.currency.formatKobo(group.billTotalKobo ?? group.totalKobo ?? 0)}. Confirming records the cash payment and returns the held order to Pending.`,
        confirmLabel: 'Yes, Confirm Cash',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        this.cashProcessingTabId.set(group.tabId);
        this.billsApi.confirmCash(group.tabId).subscribe({
          next: () => {
            this.cashProcessingTabId.set(null);
            this.toasts.toast('Payment Confirmed — cash received');
            onDone();
          },
          error: (err) => {
            this.cashProcessingTabId.set(null);
            this.toasts.toast(showApiErrorToast(err, 'Failed to confirm cash payment'), {
              warn: true,
            });
          },
        });
      });
  }

  removeCash(group: OrderGroup, onDone: () => void): void {
    if (this.isProcessingAction() || this.cashProcessingTabId() || this.cashRemovingTabId()) return;
    void this.dialogs
      .confirm({
        title: 'Remove Cash Request?',
        message: `Remove the pending cash request for Table ${group.tableNumber || '—'}?`,
        confirmLabel: 'Yes, remove it',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        this.cashRemovingTabId.set(group.tabId);
        this.billsApi.removeCashRequest(group.tabId).subscribe({
          next: () => {
            this.cashRemovingTabId.set(null);
            this.toasts.toast('Request Removed — cash request cleared');
            onDone();
          },
          error: (err) => {
            this.cashRemovingTabId.set(null);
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
