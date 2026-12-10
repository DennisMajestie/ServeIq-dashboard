import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  ApplyDiscountRequest,
  Bill,
  BillsApiService,
  BusinessApiService,
  OrderItem,
  OrdersApiService,
  Table,
  TablesApiService,
  Tab,
  TabsApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { EMPTY, Observable, catchError, finalize, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { TabAddItemsDialogComponent } from './tab-add-items-dialog.component';
import { TabActionsBarComponent } from './tab-actions-bar.component';
import { TabChoiceDialogComponent } from './tab-choice-dialog.component';
import { TabCloseDialogComponent } from './tab-close-dialog.component';
import { TabDetailHeaderComponent } from './tab-detail-header.component';
import { TabOrderSummaryComponent } from './tab-order-summary.component';
import { TabOrdersTableComponent, TabQuantityChange } from './tab-orders-table.component';

interface OpenTabView extends Tab {
  table?: { tableNumber?: string; table_number?: string };
  waiter?: { fullName?: string; full_name?: string };
}

@Component({
  selector: 'app-tab-detail',
  imports: [
    TabActionsBarComponent,
    TabDetailHeaderComponent,
    TabOrderSummaryComponent,
    TabOrdersTableComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="td-page">
      <app-tab-detail-header [tab]="tab()" (back)="goBack()" />

      @if (isLoading()) {
        <section class="card td-loading" aria-busy="true">
          @for (i of [1, 2, 3]; track i) {
            <app-ui-skeleton height="64px" />
          }
        </section>
      } @else {
        <div class="td-content">
          <app-tab-orders-table
            [orders]="orders()"
            [trackingCode]="tab()?.trackingCode"
            [addDisabled]="addItemsPending()"
            [qtyPendingIds]="qtyPendingIds()"
            [removingIds]="removingOrderIds()"
            (addItems)="openAddItems()"
            (qtyChange)="onQtyChange($event)"
            (remove)="removeOrderItem($event)"
            (copyTracking)="copyTrackingCode()"
          />

          <app-tab-order-summary
            [subtotalKobo]="subtotal()"
            [vatKobo]="vat()"
            [serviceChargePercent]="serviceChargePercent()"
            [serviceChargeKobo]="serviceCharge()"
            [totalKobo]="grandTotal()"
            [busy]="actionPending()"
            [discountPending]="applyingDiscount()"
            [(discountKobo)]="discountKobo"
            [(discountReason)]="discountReason"
            [(showDiscountInput)]="showDiscountInput"
            (applyDiscount)="applyDiscountToTab()"
          />

          <app-tab-actions-bar
            [canTransfer]="availableTables().length > 0"
            [canMerge]="canMerge()"
            [hasOpenTabs]="openTabs().length > 0"
            [busy]="actionPending()"
            [transferPending]="transferringTab()"
            [mergePending]="mergingTab()"
            [voidPending]="voidingTab()"
            [closePending]="closingTab()"
            (transfer)="transferTab()"
            (merge)="mergeTab()"
            (voidTab)="voidTab()"
            (closeTab)="closeTab()"
            (viewBill)="printBill()"
          />
        </div>
      }
    </div>
  `,
  styles: `
    .td-page {
      display: grid;
      gap: 16px;
    }
    .td-loading {
      display: grid;
      gap: 10px;
    }
    .td-content {
      display: grid;
      gap: 16px;
    }
  `,
})
export class TabDetailComponent implements OnInit {
  private readonly tabsApi = inject(TabsApiService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly billsApi = inject(BillsApiService);
  private readonly tablesApi = inject(TablesApiService);
  private readonly businessApi = inject(BusinessApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  tabId = '';
  readonly tab = signal<Tab | null>(null);
  readonly orders = signal<readonly OrderItem[]>([]);
  readonly availableTables = signal<readonly Table[]>([]);
  readonly openTabs = signal<readonly OpenTabView[]>([]);
  readonly isLoading = signal(true);
  readonly addItemsPending = signal(false);
  readonly transferringTab = signal(false);
  readonly mergingTab = signal(false);
  readonly voidingTab = signal(false);
  readonly closingTab = signal(false);
  readonly applyingDiscount = signal(false);
  /**
   * True while any tab-level mutation (transfer, merge, void, discount, generate+close) is in
   * flight. One action at a time per tab (#32); the per-action signals drive the button spinners.
   */
  readonly actionPending = computed(
    () =>
      this.transferringTab() ||
      this.mergingTab() ||
      this.voidingTab() ||
      this.closingTab() ||
      this.applyingDiscount(),
  );
  /** Order item ids with a quantity update request in flight. */
  readonly qtyPendingIds = signal<ReadonlySet<string>>(new Set());
  /** Order item ids with a remove request in flight. */
  readonly removingOrderIds = signal<ReadonlySet<string>>(new Set());
  /** Order items with a quantity change or removal in flight; one request per item at a time (#32). */
  readonly itemPendingIds = computed<ReadonlySet<string>>(
    () => new Set([...this.qtyPendingIds(), ...this.removingOrderIds()]),
  );
  readonly discountKobo = signal(0);
  readonly discountReason = signal('');
  readonly showDiscountInput = signal(false);
  readonly serviceChargePercent = signal(10);

  readonly canMerge = computed(() => this.permissions.hasPermission('merge_tables'));
  readonly subtotal = computed(() =>
    this.orders().reduce((sum, item) => sum + (item.priceKobo || 0) * (item.quantity || 1), 0),
  );
  readonly vat = computed(() => this.subtotal() * 0.075);
  readonly serviceCharge = computed(() =>
    Math.round(this.subtotal() * (this.serviceChargePercent() / 100)),
  );
  readonly total = computed(() => this.subtotal() + this.vat() + this.serviceCharge());
  // The displayed discount is the one sent to bills.generate(); subtract it so the
  // on-screen total matches the bill the backend produces (defect #31).
  readonly grandTotal = computed(() => Math.max(0, this.total() - this.discountKobo()));

  ngOnInit(): void {
    this.tabId = this.route.snapshot.paramMap.get('id') || '';
    this.loadBusinessSettings();
    // The skeleton covers the tab and its orders; clear it once both have settled,
    // whether they succeeded or failed (defect #30).
    forkJoin([this.loadTab(), this.loadOrders()])
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe();
    this.loadAvailableTables();
    this.loadOpenTabs();
  }

  private loadBusinessSettings(): void {
    this.businessApi
      .getBusiness()
      .pipe(
        catchError((err: unknown) =>
          this.loadFailed(err, 'Could not load business settings', null),
        ),
      )
      .subscribe((business) => {
        if (business?.serviceChargePercent != null) {
          this.serviceChargePercent.set(business.serviceChargePercent);
        }
      });
  }

  private loadTab(): Observable<unknown> {
    return this.tabsApi.getTab(this.tabId).pipe(
      catchError((err: unknown) => this.loadFailed(err, 'Could not load this tab', null)),
      tap((tab) => {
        if (tab) this.tab.set(tab);
      }),
    );
  }

  private loadOrders(): Observable<unknown> {
    return this.ordersApi.getByTab(this.tabId).pipe(
      catchError((err: unknown) =>
        this.loadFailed(err, 'Could not load orders for this tab', [] as OrderItem[]),
      ),
      tap((orders) => this.orders.set(orders ?? [])),
    );
  }

  private loadFailed<T>(err: unknown, fallback: string, value: T): Observable<T> {
    this.toasts.toast(showApiErrorToast(err, fallback), { warn: true });
    return of(value);
  }

  private loadAvailableTables(): void {
    this.tablesApi
      .getAllTables()
      .pipe(
        catchError((err: unknown) => this.loadFailed(err, 'Could not load tables', [] as Table[])),
      )
      .subscribe((tables) =>
        this.availableTables.set((tables ?? []).filter((t) => t.status === 'available')),
      );
  }

  private loadOpenTabs(): void {
    this.tabsApi
      .getAllTabs({ status: 'open' })
      .pipe(
        catchError((err: unknown) => this.loadFailed(err, 'Could not load open tabs', [] as Tab[])),
      )
      .subscribe((tabs) =>
        this.openTabs.set(
          ((tabs ?? []) as OpenTabView[]).filter(
            (t) => t.id !== this.tabId && t.status === 'open' && t.tabType !== 'takeaway',
          ),
        ),
      );
  }

  goBack(): void {
    this.location.back();
  }

  openAddItems(): void {
    const ref = this.dialogs.open(TabAddItemsDialogComponent, {
      tabId: this.tabId,
      pending: this.addItemsPending,
    });
    ref.closed.subscribe((result) => {
      if (result === true) this.loadOrders().subscribe();
    });
  }

  onQtyChange(change: TabQuantityChange): void {
    this.updateOrderQuantity(change.item, change.quantity);
  }

  updateOrderQuantity(item: OrderItem, quantity: number): void {
    if (this.itemPendingIds().has(item.id)) return;
    if (quantity <= 0) {
      void this.removeOrderItem(item);
      return;
    }
    this.setQtyPending(item.id, true);
    this.ordersApi
      .updateItem(item.id, { quantity })
      .pipe(finalize(() => this.setQtyPending(item.id, false)))
      .subscribe({
        next: (updated) =>
          this.orders.update((orders) => orders.map((o) => (o.id === item.id ? updated : o))),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Update Failed'), { warn: true }),
      });
  }

  private setQtyPending(id: string, pending: boolean): void {
    this.qtyPendingIds.update((ids) => {
      const next = new Set(ids);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  private setRemovingOrder(id: string, removing: boolean): void {
    this.removingOrderIds.update((ids) => {
      const next = new Set(ids);
      if (removing) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async removeOrderItem(item: OrderItem): Promise<void> {
    if (this.itemPendingIds().has(item.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Remove item?',
      message: `Remove "${item.menuItemName}" from this tab?`,
      confirmLabel: 'Remove',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed || this.itemPendingIds().has(item.id)) return;
    this.setRemovingOrder(item.id, true);
    this.ordersApi
      .deleteItem(item.id)
      .pipe(finalize(() => this.setRemovingOrder(item.id, false)))
      .subscribe({
        next: () => this.orders.update((orders) => orders.filter((o) => o.id !== item.id)),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not remove item. Please try again.'), {
            warn: true,
          }),
      });
  }

  async copyTrackingCode(): Promise<void> {
    const code = this.tab()?.trackingCode;
    if (!code || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      this.toasts.toast(`Tracking Code Copied: ${code}`);
    } catch {
      this.toasts.toast('Copy Failed', { warn: true });
    }
  }

  transferTab(): void {
    if (this.actionPending()) return;
    const tables = this.availableTables();
    if (tables.length === 0) {
      this.toasts.toast('No tables available');
      return;
    }
    const ref = this.dialogs.open(TabChoiceDialogComponent, {
      title: 'Transfer to Table',
      options: tables.map((t) => ({
        value: t.id,
        label: t.label || t.tableNumber || `Table ${t.id.slice(0, 6)}`,
      })),
      placeholder: 'Select a table',
      confirmLabel: 'Transfer',
    });
    ref.closed.subscribe((value) => {
      const tableId = typeof value === 'string' ? value : '';
      if (!tableId || this.actionPending()) return;
      this.transferringTab.set(true);
      this.tabsApi
        .transferTab(this.tabId, tableId)
        .pipe(finalize(() => this.transferringTab.set(false)))
        .subscribe({
          next: () => {
            this.toasts.toast('Tab Transferred');
            this.loadTab().subscribe();
            this.loadAvailableTables();
          },
          error: (err: unknown) =>
            this.toasts.toast(showApiErrorToast(err, 'Transfer Failed'), { warn: true }),
        });
    });
  }

  mergeTab(): void {
    if (this.actionPending()) return;
    const tabs = this.openTabs();
    if (tabs.length === 0) {
      this.toasts.toast('No other open tabs to merge into');
      return;
    }
    const options = tabs.map((t) => {
      const tableLabel =
        t.table?.tableNumber || t.table?.table_number || t.tableId || 'Unknown table';
      const waiterLabel = t.waiter?.fullName || t.waiter?.full_name || '';
      return {
        value: t.id,
        label: `Table ${tableLabel}${waiterLabel ? ' — ' + waiterLabel : ''}`,
      };
    });
    const ref = this.dialogs.open(TabChoiceDialogComponent, {
      title: 'Merge Into Tab',
      message:
        'All orders from this tab will move onto the selected tab, and this table will be released.',
      options,
      placeholder: 'Select a target tab',
      confirmLabel: 'Merge',
    });
    ref.closed.subscribe((value) => {
      const targetTabId = typeof value === 'string' ? value : '';
      if (!targetTabId || this.actionPending()) return;
      this.mergingTab.set(true);
      this.tabsApi
        .mergeTab(this.tabId, targetTabId)
        .pipe(finalize(() => this.mergingTab.set(false)))
        .subscribe({
          next: (mergedTab) => {
            const target = mergedTab as OpenTabView;
            const targetLabel =
              target?.table?.tableNumber || target?.table?.table_number || 'target';
            this.toasts.toast(`Orders moved to Table ${targetLabel}. This table was released.`);
            void this.router.navigate(['/tabs']);
          },
          error: (err: unknown) =>
            this.toasts.toast(showApiErrorToast(err, 'Merge Failed'), { warn: true }),
        });
    });
  }

  async voidTab(): Promise<void> {
    if (this.actionPending()) return;
    const orderCount = this.orders().length;
    const itemsText =
      orderCount > 0
        ? `This will void the tab, release the table, and restore stock for ${orderCount} ordered item${orderCount > 1 ? 's' : ''}. Cannot be undone.`
        : 'This will void the tab and release the table. Cannot be undone.';
    const confirmed = await this.dialogs.confirm({
      title: 'Void Tab?',
      message: itemsText,
      confirmLabel: 'Void',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed || this.actionPending()) return;
    this.voidingTab.set(true);
    this.tabsApi
      .voidTab(this.tabId)
      .pipe(finalize(() => this.voidingTab.set(false)))
      .subscribe({
        next: () => {
          const successText =
            orderCount > 0
              ? `Tab Voided — stock restored for ${orderCount} item${orderCount > 1 ? 's' : ''}`
              : 'Tab Voided';
          this.toasts.toast(successText);
          void this.router.navigate(['/tables']);
        },
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Void Failed'), { warn: true }),
      });
  }

  applyDiscountToTab(): void {
    if (this.discountKobo() <= 0 || this.actionPending()) return;
    const payload: ApplyDiscountRequest = {
      discountKobo: this.discountKobo(),
      reason: this.discountReason() || undefined,
    };
    this.applyingDiscount.set(true);
    this.billsApi
      .applyDiscount(this.tabId, payload)
      .pipe(finalize(() => this.applyingDiscount.set(false)))
      .subscribe({
        next: () => {
          this.toasts.toast('Discount Applied');
          this.showDiscountInput.set(false);
          this.loadTab().subscribe();
          this.loadOrders().subscribe();
        },
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Failed to apply discount'), { warn: true }),
      });
  }

  closeTab(): void {
    if (this.actionPending()) return;
    const ref = this.dialogs.open(TabCloseDialogComponent, {
      kind: 'preview',
      subtotalKobo: this.subtotal(),
      vatKobo: this.vat(),
      serviceChargePercent: this.serviceChargePercent(),
      serviceChargeKobo: this.serviceCharge(),
      discountKobo: this.discountKobo(),
      totalKobo: this.grandTotal(),
    });
    ref.closed.subscribe((confirmed) => {
      if (confirmed !== true || this.actionPending()) return;
      // The guard spans generate + close and is released when the chain settles, whichever
      // step fails (the two calls stay separate and non-atomic, as before).
      this.closingTab.set(true);
      this.billsApi
        .generate(this.tabId, { discountKobo: this.discountKobo() || undefined })
        .pipe(
          catchError((err: unknown) => {
            this.toasts.toast(showApiErrorToast(err, 'Failed to Generate Bill'), { warn: true });
            return EMPTY;
          }),
          switchMap((bill: Bill) =>
            this.tabsApi.closeTab(this.tabId).pipe(
              catchError((err: unknown) => {
                this.toasts.toast(showApiErrorToast(err, 'Failed to Close Tab'), { warn: true });
                return EMPTY;
              }),
              map(() => bill),
            ),
          ),
          finalize(() => this.closingTab.set(false)),
        )
        .subscribe((bill: Bill) => {
          const resultRef = this.dialogs.open(TabCloseDialogComponent, {
            kind: 'result',
            bill,
          });
          resultRef.closed.subscribe((choice) => {
            if (choice === 'view') void this.router.navigate(['/bills']);
          });
        });
    });
  }

  printBill(): void {
    void this.router.navigate(['/bills']);
  }
}
