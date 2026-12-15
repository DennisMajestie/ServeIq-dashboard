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
import { EMPTY, Observable, catchError, finalize, forkJoin, of, tap } from 'rxjs';
import { BillRates, billRates, estimateBill, tabDeliveryFeeKobo } from '../../core/bill-estimate';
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
import { TabVoidDialogComponent } from './tab-void-dialog.component';

interface OpenTabView extends Tab {
  table?: { tableNumber?: string; table_number?: string };
  waiter?: { fullName?: string; full_name?: string };
}

/** An updated order comes back without its dish name; keep the one already shown. */
function withItemName(updated: OrderItem, previous: OrderItem): OrderItem {
  return { ...updated, menuItemName: updated.menuItemName || previous.menuItemName };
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
      <app-tab-detail-header [tab]="tab()" [tableNumber]="tableNumber()" (back)="goBack()" />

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
            [vatPercent]="vatPercent()"
            [deliveryFeeKobo]="deliveryFee()"
            [serviceChargePercent]="serviceChargePercent()"
            [serviceChargeKobo]="serviceCharge()"
            [totalKobo]="grandTotal()"
            [busy]="actionPending()"
            [discountPending]="applyingDiscount()"
            [discountKobo]="discountKobo()"
            [(discountReason)]="discountReason"
            [(showDiscountInput)]="showDiscountInput"
            (applyDiscount)="applyDiscountToTab($event)"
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
            (viewBill)="viewBill()"
          />
        </div>
      }
    </div>
  `,
  styles: `
    .td-page {
      display: grid;
      gap: var(--gap);
      min-width: 0;
    }
    .td-loading {
      display: grid;
      gap: 10px;
    }
    .td-content {
      display: grid;
      gap: var(--gap);
      min-width: 0;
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
  private readonly allTables = signal<readonly Table[]>([]);
  readonly tableNumber = computed(
    () => this.allTables().find((t) => t.id === this.tab()?.tableId)?.tableNumber ?? '',
  );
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
  readonly rates = signal<BillRates>(billRates(null));
  readonly serviceChargePercent = computed(() => this.rates().serviceChargePercent);
  readonly vatPercent = computed(() => this.rates().vatPercent);

  readonly canMerge = computed(() => this.permissions.hasPermission('merge_tables'));
  private readonly estimate = computed(() =>
    estimateBill(this.orders(), this.rates(), { deliveryFeeKobo: tabDeliveryFeeKobo(this.tab()) }),
  );
  readonly subtotal = computed(() => this.estimate().subtotalKobo);
  readonly vat = computed(() => this.estimate().vatKobo);
  readonly serviceCharge = computed(() => this.estimate().serviceChargeKobo);
  readonly deliveryFee = computed(() => this.estimate().deliveryFeeKobo);
  readonly total = computed(() => this.estimate().totalKobo);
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
        this.rates.set(billRates(business));
      });
  }

  private loadTab(): Observable<unknown> {
    return this.tabsApi.getTab(this.tabId).pipe(
      catchError((err: unknown) => this.loadFailed(err, 'Could not load this tab', null)),
      tap((tab) => {
        if (!tab) return;
        this.tab.set(tab);
        // A bill that already exists may carry a discount given earlier.
        this.loadBillDiscount();
      }),
    );
  }

  private loadBillDiscount(): void {
    this.billsApi.getByTab(this.tabId).subscribe((bill) => {
      if (bill) this.discountKobo.set(Number(bill.discountKobo) || 0);
    });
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
      .subscribe((tables) => {
        this.allTables.set(tables ?? []);
        this.availableTables.set((tables ?? []).filter((t) => t.status === 'available'));
      });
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
          this.orders.update((orders) =>
            orders.map((o) => (o.id === item.id ? withItemName(updated, o) : o)),
          ),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not change the quantity'), {
            warn: true,
          }),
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
      this.toasts.toast('Could not copy', { warn: true });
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
      title: 'Move to another table',
      options: tables.map((t) => ({
        value: t.id,
        label: t.label || t.tableNumber || `Table ${t.id.slice(0, 6)}`,
      })),
      placeholder: 'Select a table',
      confirmLabel: 'Move',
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
            this.toasts.toast('Tab moved');
            this.loadTab().subscribe();
            this.loadAvailableTables();
          },
          error: (err: unknown) =>
            this.toasts.toast(showApiErrorToast(err, 'Could not move the tab'), { warn: true }),
        });
    });
  }

  mergeTab(): void {
    if (this.actionPending()) return;
    const tabs = this.openTabs();
    if (tabs.length === 0) {
      this.toasts.toast('There is no other open tab to join');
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
      title: 'Join with another tab',
      message:
        'All orders from this tab will move onto the selected tab, and this table will be free.',
      options,
      placeholder: 'Choose a tab',
      confirmLabel: 'Join',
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
            this.toasts.toast(`Orders moved to Table ${targetLabel}. This table is free.`);
            void this.router.navigate(['/tabs']);
          },
          error: (err: unknown) =>
            this.toasts.toast(showApiErrorToast(err, 'Could not join the tabs'), { warn: true }),
        });
    });
  }

  async voidTab(): Promise<void> {
    if (this.actionPending()) return;
    const orderCount = this.orders().length;
    const reason = await new Promise<string | undefined>((resolve) => {
      this.dialogs
        .open(TabVoidDialogComponent, { orderCount })
        .closed.subscribe((value) => resolve(typeof value === 'string' ? value : undefined));
    });
    if (!reason?.trim() || this.actionPending()) return;
    this.voidingTab.set(true);
    this.tabsApi
      .voidTab(this.tabId, reason.trim())
      .pipe(finalize(() => this.voidingTab.set(false)))
      .subscribe({
        next: () => {
          const successText =
            orderCount > 0
              ? `Tab cancelled. Stock put back for ${orderCount} item${orderCount > 1 ? 's' : ''}`
              : 'Tab cancelled';
          this.toasts.toast(successText);
          void this.router.navigate(['/tables']);
        },
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not cancel the tab'), { warn: true }),
      });
  }

  applyDiscountToTab(amountKobo: number): void {
    if (amountKobo < 0 || this.actionPending()) return;
    if (amountKobo === 0 && this.discountKobo() === 0) return;
    const payload: ApplyDiscountRequest = {
      discountKobo: amountKobo,
      reason: this.discountReason().trim() || undefined,
    };
    this.applyingDiscount.set(true);
    this.billsApi
      .applyDiscount(this.tabId, payload)
      .pipe(finalize(() => this.applyingDiscount.set(false)))
      .subscribe({
        next: (bill) => {
          this.discountKobo.set(Number(bill?.discountKobo ?? amountKobo));
          this.toasts.toast(amountKobo > 0 ? 'Discount added' : 'Discount removed');
          this.showDiscountInput.set(false);
          this.loadTab().subscribe();
          this.loadOrders().subscribe();
        },
        error: (err: unknown) => {
          // No bill yet: hold the discount here and send it when the bill is made.
          if ((err as { statusCode?: number } | null)?.statusCode === 404) {
            this.discountKobo.set(amountKobo);
            this.showDiscountInput.set(false);
            this.toasts.toast(
              amountKobo > 0
                ? 'Discount saved. It will be on the bill when you make it.'
                : 'Discount removed',
            );
            return;
          }
          this.toasts.toast(showApiErrorToast(err, 'Could not add the discount'), { warn: true });
        },
      });
  }

  closeTab(): void {
    if (this.actionPending()) return;
    const ref = this.dialogs.open(TabCloseDialogComponent, {
      kind: 'preview',
      subtotalKobo: this.subtotal(),
      vatKobo: this.vat(),
      vatPercent: this.vatPercent(),
      deliveryFeeKobo: this.deliveryFee(),
      serviceChargePercent: this.serviceChargePercent(),
      serviceChargeKobo: this.serviceCharge(),
      discountKobo: this.discountKobo(),
      totalKobo: this.grandTotal(),
    });
    ref.closed.subscribe((confirmed) => {
      if (confirmed !== true || this.actionPending()) return;
      // Only the bill is made here. Recording the payment closes the tab and frees the table.
      this.closingTab.set(true);
      this.billsApi
        .generate(this.tabId, {
          discountKobo: this.discountKobo() || undefined,
          discountReason: this.discountKobo()
            ? this.discountReason().trim() || undefined
            : undefined,
        })
        .pipe(
          catchError((err: unknown) => {
            this.toasts.toast(showApiErrorToast(err, 'Could not make the bill'), { warn: true });
            return EMPTY;
          }),
          finalize(() => this.closingTab.set(false)),
        )
        .subscribe((bill: Bill) => {
          if (Number(bill?.discountKobo || 0) < this.discountKobo()) {
            this.toasts.toast(
              'The discount was not added. Ask a manager or supervisor to give it.',
              {
                warn: true,
              },
            );
          }
          const resultRef = this.dialogs.open(TabCloseDialogComponent, {
            kind: 'result',
            bill,
          });
          resultRef.closed.subscribe((choice) => {
            if (choice === 'view') this.viewBill();
            else this.loadTab().subscribe();
          });
        });
    });
  }

  viewBill(): void {
    void this.router.navigate(['/bills'], { queryParams: { tab: this.tabId } });
  }
}
