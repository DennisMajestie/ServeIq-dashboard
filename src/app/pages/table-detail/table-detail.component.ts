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
  BusinessApiService,
  BillsApiService,
  MenuApiService,
  OrderItem,
  OrdersApiService,
  Tab,
  Table,
  TablesApiService,
  TabsApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { EMPTY, Observable, catchError, finalize, of, switchMap, tap } from 'rxjs';
import { BillRates, billRates, estimateBill, tabDeliveryFeeKobo } from '../../core/bill-estimate';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { TableAddItemsDialogComponent } from './table-add-items-dialog.component';
import { TableBillDialogComponent, TableBillDialogData } from './table-bill-dialog.component';
import { TableChoiceDialogComponent } from './table-choice-dialog.component';
import { TableDetailHeaderComponent } from './table-detail-header.component';
import { TableEditDialogComponent, TableEditDialogData } from './table-edit-dialog.component';
import { TabVoidDialogComponent } from '../tab-detail/tab-void-dialog.component';
import { TableOpenDialogComponent, TableOpenDialogData } from './table-open-dialog.component';
import { TableOrderListComponent } from './table-order-list.component';
import { TableOrderSummaryComponent } from './table-order-summary.component';

export interface MergeTab extends Tab {
  table?: { tableNumber?: string; table_number?: string };
  waiter?: { fullName?: string; full_name?: string };
}

@Component({
  selector: 'app-table-detail',
  imports: [
    TableDetailHeaderComponent,
    TableOrderListComponent,
    TableOrderSummaryComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="td-page">
      @if (isLoading()) {
        <section class="card td-page__loading" aria-busy="true">
          <app-ui-skeleton width="220px" height="24px" />
          <app-ui-skeleton height="120px" />
        </section>
      } @else {
        <app-table-detail-header
          [title]="table()?.tableNumber || tableId()"
          [status]="tab()?.status || table()?.status || 'available'"
          (back)="goBack()"
          (viewHistory)="viewHistory()"
          (edit)="editTable()"
        />

        @if (!tab()) {
          <section class="card">
            <app-ui-empty-state
              icon="grid"
              title="No Open Tab"
              message="This table does not have an active tab."
            >
              <app-ui-button (click)="openNewTab()">Open New Tab</app-ui-button>
            </app-ui-empty-state>
          </section>
        } @else {
          <div class="td-page__grid">
            <app-table-order-list
              [orders]="orders()"
              [busyIds]="removingIds()"
              (addItem)="openAddItemsModal()"
              (remove)="removeOrderItem($event)"
            />
            <app-table-order-summary
              [subtotal]="subtotal()"
              [vat]="vat()"
              [vatPercent]="vatPercent()"
              [serviceCharge]="serviceCharge()"
              [serviceChargePercent]="serviceChargePercent()"
              [discountKobo]="discountKobo()"
              [total]="totalAmount()"
              [canMerge]="canMerge()"
              [hasTab]="!!tab()"
              [openTabsCount]="openTabs().length"
              [closePending]="closingTab()"
              [voidPending]="voidingTab()"
              [mergePending]="mergingTab()"
              (closeTab)="closeTab()"
              (printBill)="printBill()"
              (voidTab)="voidTab()"
              (mergeTab)="mergeTab()"
            />
          </div>
        }

        <footer class="td-page__footer">
          <span class="muted">
            <app-ui-icon name="clock" [size]="14" />
            @if (tab()?.openedAt) {
              Opened {{ getTimeAgo(tab()!.openedAt) }}
            } @else {
              Table {{ table()?.tableNumber || tableId() }}
            }
          </span>
          <span class="muted">Table Detail • ServeIQ</span>
        </footer>
      }
    </div>
  `,
  styles: `
    .td-page {
      display: grid;
      gap: 16px;
    }
    .td-page__loading {
      display: grid;
      gap: 12px;
      padding: 16px;
    }
    .td-page__grid {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: var(--gap);
      align-items: start;
    }
    .td-page__footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: var(--gap);
      border-top: 1px solid var(--line);
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .td-page__footer .muted {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    @media (max-width: 960px) {
      .td-page__grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class TableDetailComponent implements OnInit {
  private readonly tabsApi = inject(TabsApiService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly billsApi = inject(BillsApiService);
  private readonly menuApi = inject(MenuApiService);
  private readonly tablesApi = inject(TablesApiService);
  private readonly businessApi = inject(BusinessApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly tableId = signal('');
  readonly table = signal<Table | null>(null);
  readonly tab = signal<MergeTab | null>(null);
  readonly orders = signal<OrderItem[]>([]);
  readonly openTabs = signal<MergeTab[]>([]);
  readonly isLoading = signal(true);
  readonly rates = signal<BillRates>(billRates(null));
  readonly serviceChargePercent = computed(() => this.rates().serviceChargePercent);
  readonly vatPercent = computed(() => this.rates().vatPercent);
  /** Order item ids with a remove request in flight (double-submit guard). */
  readonly removingIds = signal<ReadonlySet<string>>(new Set());
  readonly closingTab = signal(false);
  readonly voidingTab = signal(false);
  readonly mergingTab = signal(false);

  readonly canMerge = computed(() => this.permissions.hasPermission('merge_tables'));
  /** Discount already on this tab's bill, if it has one. */
  readonly discountKobo = signal(0);
  private readonly estimate = computed(() =>
    estimateBill(this.orders(), this.rates(), {
      deliveryFeeKobo: tabDeliveryFeeKobo(this.tab()),
      discountKobo: this.discountKobo(),
    }),
  );
  readonly subtotal = computed(() => this.estimate().subtotalKobo);
  readonly vat = computed(() => this.estimate().vatKobo);
  readonly serviceCharge = computed(() => this.estimate().serviceChargeKobo);
  readonly totalAmount = computed(() => this.estimate().totalKobo);

  ngOnInit(): void {
    this.loadBusinessSettings();
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.tableId.set(id);
        this.loadData();
      }
    });
  }

  loadBusinessSettings(): void {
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

  loadData(): void {
    this.isLoading.set(true);
    const id = this.tableId();

    // The skeleton covers the table, its open tab and that tab's orders; clear it once
    // the whole chain has settled, whether it succeeded or failed (defect #28).
    this.tablesApi
      .getTable(id)
      .pipe(
        catchError((err: unknown) => this.loadFailed(err, 'Could not load this table', null)),
        switchMap((table) => {
          if (!table) return of(null);
          this.table.set(table);
          return this.loadTabForTable(id);
        }),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe();

    this.loadOpenTabs();
  }

  loadOpenTabs(): void {
    this.tabsApi
      .getAllTabs({ status: 'open' })
      .pipe(
        catchError((err: unknown) =>
          this.loadFailed(err, 'Could not load open tabs', [] as MergeTab[]),
        ),
      )
      .subscribe((tabs) => {
        this.openTabs.set(
          (tabs || []).filter(
            (tab) =>
              tab.id !== this.tab()?.id && tab.status === 'open' && tab.tabType !== 'takeaway',
          ),
        );
      });
  }

  loadTabForTable(tableId: string): Observable<unknown> {
    // A tab with a bill still holds the table until it is paid.
    return this.tabsApi.getAllTabs({ status: 'open,billed' }).pipe(
      catchError((err: unknown) =>
        this.loadFailed<MergeTab[] | null>(err, 'Could not load the open tab for this table', null),
      ),
      switchMap((tabs) => {
        // A failed load keeps the last known tab, so an error never makes the table look free.
        if (tabs === null) return of(null);
        const openTab = (tabs || []).find((tab) => tab.tableId === tableId);
        if (!openTab) {
          // The tab was paid or cancelled: drop it and its orders.
          this.tab.set(null);
          this.orders.set([]);
          this.discountKobo.set(0);
          return of(null);
        }
        this.tab.set(openTab);
        this.billsApi
          .getByTab(openTab.id)
          .subscribe((bill) => this.discountKobo.set(Number(bill?.discountKobo) || 0));
        this.openTabs.set(
          tabs.filter(
            (tab) => tab.id !== openTab.id && tab.status === 'open' && tab.tabType !== 'takeaway',
          ),
        );
        return this.loadOrders(openTab.id);
      }),
    );
  }

  loadOrders(tabId: string): Observable<unknown> {
    return this.ordersApi.getByTab(tabId).pipe(
      catchError((err: unknown) =>
        this.loadFailed(err, 'Could not load orders for this table', [] as OrderItem[]),
      ),
      tap((items) => this.orders.set(items || [])),
    );
  }

  private loadFailed<T>(err: unknown, fallback: string, value: T): Observable<T> {
    this.toasts.toast(showApiErrorToast(err, fallback), { warn: true });
    return of(value);
  }

  private setRemoving(id: string, removing: boolean): void {
    this.removingIds.update((ids) => {
      const next = new Set(ids);
      if (removing) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  goBack(): void {
    void this.router.navigate(['/tables']);
  }

  viewHistory(): void {
    void this.router.navigate(['/tabs'], { queryParams: { table: this.tableId() } });
  }

  editTable(): void {
    const table = this.table();
    const data: TableEditDialogData = {
      tableId: this.tableId(),
      tableNumber: table?.tableNumber || '',
      capacity: table?.capacity || 0,
    };
    this.dialogs.open(TableEditDialogComponent, data).closed.subscribe((updated) => {
      if (updated) this.table.set(updated as Table);
    });
  }

  /** Opens the tab first, then goes straight to choosing items for it. */
  openNewTab(): void {
    const data: TableOpenDialogData = {
      tableId: this.tableId(),
      tableNumber: this.table()?.tableNumber || '',
    };
    this.dialogs.open(TableOpenDialogComponent, data).closed.subscribe((opened) => {
      const tab = opened as MergeTab | undefined;
      if (!tab?.id) return;
      this.tab.set(tab);
      this.orders.set([]);
      this.toasts.toast('Tab opened');
      this.openAddItemsModal();
    });
  }

  openAddItemsModal(): void {
    this.dialogs
      .open(TableAddItemsDialogComponent, { tabId: this.tab()?.id ?? null })
      .closed.subscribe((added) => {
        if (added === true && this.tab()) this.loadOrders(this.tab()!.id).subscribe();
      });
  }

  removeOrderItem(item: OrderItem): void {
    // Guard against double-submit; the shared table reflects this via `busyRowIds`.
    if (this.removingIds().has(item.id)) return;
    const name = item.menuItemName || item.menu_item_name;
    void this.dialogs
      .confirm({
        title: 'Remove item?',
        message: `Remove "${name}" from this tab?`,
        confirmLabel: 'Remove',
        cancelLabel: 'Cancel',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed || this.removingIds().has(item.id)) return;
        this.setRemoving(item.id, true);
        this.ordersApi
          .deleteItem(item.id)
          .pipe(finalize(() => this.setRemoving(item.id, false)))
          .subscribe({
            next: () =>
              this.orders.update((items) => items.filter((order) => order.id !== item.id)),
            error: (err: unknown) =>
              this.toasts.toast(showApiErrorToast(err, 'Could not remove the item'), {
                warn: true,
              }),
          });
      });
  }

  closeTab(): void {
    const tab = this.tab();
    if (!tab || this.closingTab()) return;

    // Only the bill is made here. Recording the payment closes the tab and frees the table.
    this.closingTab.set(true);
    this.billsApi
      .generate(tab.id)
      .pipe(
        catchError((err: unknown) => {
          this.toasts.toast(showApiErrorToast(err, 'Could not make the bill'), { warn: true });
          return EMPTY;
        }),
        finalize(() => this.closingTab.set(false)),
      )
      .subscribe((bill) => {
        const data: TableBillDialogData = {
          subtotalKobo: bill.subtotalKobo,
          serviceChargeKobo: Number(bill.serviceChargeKobo) || 0,
          taxKobo: Number(bill.taxKobo) || 0,
          discountKobo: Number(bill.discountKobo) || 0,
          totalKobo: bill.totalKobo,
        };
        this.dialogs.open(TableBillDialogComponent, data).closed.subscribe((viewBills) => {
          if (viewBills === true) this.viewBill(tab.id);
          else this.loadData();
        });
      });
  }

  printBill(): void {
    const tab = this.tab();
    if (tab) this.viewBill(tab.id);
  }

  /** Opens this tab's own bill, ready to print or share. */
  private viewBill(tabId: string): void {
    void this.router.navigate(['/bills'], { queryParams: { tab: tabId } });
  }

  voidTab(): void {
    const tab = this.tab();
    if (!tab || this.voidingTab()) return;

    const orderCount = this.orders().length;
    void this.dialogs.open(TabVoidDialogComponent, { orderCount }).closed.subscribe((value) => {
      const reason = typeof value === 'string' ? value.trim() : '';
      if (!reason || this.voidingTab()) return;
      this.voidingTab.set(true);
      this.tabsApi
        .voidTab(tab.id, reason)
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
    });
  }

  mergeTab(): void {
    if (this.mergingTab()) return;
    const currentId = this.tab()?.id;
    if (!currentId) {
      this.dialogs.open(UiDialogComponent, { title: 'No open tab on this table' });
      return;
    }

    const candidates = this.openTabs().filter((tab) => tab.id !== currentId);
    if (candidates.length === 0) {
      this.dialogs.open(UiDialogComponent, { title: 'There is no other open tab to join' });
      return;
    }

    const options = candidates.map((tab) => {
      const tableLabel =
        tab.table?.tableNumber || tab.table?.table_number || tab.tableId || 'Unknown table';
      const waiterLabel = tab.waiter?.fullName || tab.waiter?.full_name || '';
      return {
        value: tab.id,
        label: `Table ${tableLabel}${waiterLabel ? ' — ' + waiterLabel : ''}`,
      };
    });

    this.dialogs.open(TableChoiceDialogComponent, { options }).closed.subscribe((targetId) => {
      if (typeof targetId !== 'string' || !targetId || this.mergingTab()) return;
      this.mergingTab.set(true);
      this.tabsApi
        .mergeTab(currentId, targetId)
        .pipe(finalize(() => this.mergingTab.set(false)))
        .subscribe({
          next: (mergedTab) => {
            const target = mergedTab as MergeTab;
            const targetLabel =
              target?.table?.tableNumber || target?.table?.table_number || 'target';
            this.toasts.toast(`Orders moved to Table ${targetLabel}. This table is free.`);
            void this.router.navigate(['/tables']);
          },
          error: (err: unknown) =>
            this.toasts.toast(showApiErrorToast(err, 'Could not join the tabs'), { warn: true }),
        });
    });
  }

  getTimeAgo(date: Date | string): string {
    const now = Date.now();
    const then = new Date(date).getTime();
    const diff = Math.floor((now - then) / 60000);
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff} minutes ago`;
    const hours = Math.floor(diff / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    return `${Math.floor(hours / 24)} days ago`;
  }
}
