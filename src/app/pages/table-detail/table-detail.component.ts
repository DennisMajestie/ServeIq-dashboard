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
import { catchError, of } from 'rxjs';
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
              <app-ui-button (click)="openAddItemsModal()">Open New Tab</app-ui-button>
            </app-ui-empty-state>
          </section>
        } @else {
          <div class="td-page__grid">
            <app-table-order-list
              [orders]="orders()"
              (addItem)="openAddItemsModal()"
              (remove)="removeOrderItem($event)"
            />
            <app-table-order-summary
              [subtotal]="subtotal()"
              [vat]="vat()"
              [serviceCharge]="serviceCharge()"
              [serviceChargePercent]="serviceChargePercent()"
              [total]="totalAmount()"
              [canMerge]="canMerge()"
              [hasTab]="!!tab()"
              [openTabsCount]="openTabs().length"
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
      padding-top: 16px;
      border-top: 1px solid var(--line);
      font-size: var(--fs-sm);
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
  readonly serviceChargePercent = signal(10);

  readonly canMerge = computed(() => this.permissions.hasPermission('merge_tables'));
  readonly subtotal = computed(() => this.getSubtotal());
  readonly vat = computed(() => this.getVat());
  readonly serviceCharge = computed(() => this.getServiceCharge());
  readonly totalAmount = computed(() => this.getTotal());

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
      .pipe(catchError(() => of(null)))
      .subscribe((business) => {
        if (business?.serviceChargePercent != null) {
          this.serviceChargePercent.set(business.serviceChargePercent);
        }
      });
  }

  loadData(): void {
    this.isLoading.set(true);
    const id = this.tableId();

    this.tablesApi
      .getTable(id)
      .pipe(catchError(() => of(null)))
      .subscribe((table) => {
        if (table) {
          this.table.set(table);
          this.loadTabForTable(id);
        } else {
          this.isLoading.set(false);
        }
      });

    this.loadOpenTabs();
  }

  loadOpenTabs(): void {
    this.tabsApi
      .getAllTabs({ status: 'open' })
      .pipe(catchError(() => of([] as MergeTab[])))
      .subscribe((tabs) => {
        this.openTabs.set(
          (tabs || []).filter(
            (tab) =>
              tab.id !== this.tab()?.id && tab.status === 'open' && tab.tabType !== 'takeaway',
          ),
        );
      });
  }

  loadTabForTable(tableId: string): void {
    this.tabsApi
      .getAllTabs({ status: 'open' })
      .pipe(catchError(() => of([] as MergeTab[])))
      .subscribe({
        next: (tabs) => {
          const openTab = (tabs || []).find((tab) => tab.tableId === tableId);
          if (openTab) {
            this.tab.set(openTab);
            this.loadOrders(openTab.id);
            this.openTabs.set(
              tabs.filter(
                (tab) =>
                  tab.id !== openTab.id && tab.status === 'open' && tab.tabType !== 'takeaway',
              ),
            );
          } else {
            this.isLoading.set(false);
          }
        },
        error: () => this.isLoading.set(false),
      });
  }

  loadOrders(tabId: string): void {
    this.ordersApi
      .getByTab(tabId)
      .pipe(catchError(() => of([] as OrderItem[])))
      .subscribe((items) => {
        this.orders.set(items || []);
        this.isLoading.set(false);
      });
  }

  goBack(): void {
    void this.router.navigate(['/tables']);
  }

  viewHistory(): void {
    void this.router.navigate(['/tabs']);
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

  openAddItemsModal(): void {
    this.dialogs
      .open(TableAddItemsDialogComponent, { tabId: this.tab()?.id ?? null })
      .closed.subscribe((added) => {
        if (added === true && this.tab()) this.loadOrders(this.tab()!.id);
      });
  }

  removeOrderItem(item: OrderItem): void {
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
        if (!confirmed) return;
        this.ordersApi.deleteItem(item.id).subscribe({
          next: () => this.orders.update((items) => items.filter((order) => order.id !== item.id)),
          error: () => this.toasts.toast('Remove Failed', { warn: true }),
        });
      });
  }

  closeTab(): void {
    const tab = this.tab();
    if (!tab) return;

    this.billsApi.generate(tab.id).subscribe({
      next: (bill) => {
        this.tabsApi.closeTab(tab.id).subscribe({
          next: () => {
            const data: TableBillDialogData = {
              subtotalKobo: bill.subtotalKobo,
              serviceChargePercent: bill.serviceChargePercent,
              totalKobo: bill.totalKobo,
            };
            this.dialogs.open(TableBillDialogComponent, data).closed.subscribe((viewBills) => {
              if (viewBills === true) void this.router.navigate(['/bills']);
              else this.loadData();
            });
          },
          error: () => this.toasts.toast('Failed to Close Tab', { warn: true }),
        });
      },
      error: () => this.toasts.toast('Failed to Generate Bill', { warn: true }),
    });
  }

  printBill(): void {
    void this.router.navigate(['/bills']);
  }

  voidTab(): void {
    const tab = this.tab();
    if (!tab) return;

    const orderCount = this.orders().length;
    const itemsText =
      orderCount > 0
        ? `This will void the tab, release the table, and restore stock for ${orderCount} ordered item${orderCount > 1 ? 's' : ''}. Cannot be undone.`
        : 'This will void the tab and release the table. Cannot be undone.';

    void this.dialogs
      .confirm({
        title: 'Void Tab?',
        message: itemsText,
        confirmLabel: 'Void',
        cancelLabel: 'Cancel',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        this.tabsApi.voidTab(tab.id).subscribe({
          next: () => {
            const successText =
              orderCount > 0
                ? `Tab Voided — stock restored for ${orderCount} item${orderCount > 1 ? 's' : ''}`
                : 'Tab Voided';
            this.toasts.toast(successText);
            void this.router.navigate(['/tables']);
          },
          error: () => this.toasts.toast('Void Failed', { warn: true }),
        });
      });
  }

  mergeTab(): void {
    const currentId = this.tab()?.id;
    if (!currentId) {
      this.dialogs.open(UiDialogComponent, { title: 'No open tab on this table' });
      return;
    }

    const candidates = this.openTabs().filter((tab) => tab.id !== currentId);
    if (candidates.length === 0) {
      this.dialogs.open(UiDialogComponent, { title: 'No other open tabs to merge into' });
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
      if (typeof targetId !== 'string' || !targetId) return;
      this.tabsApi.mergeTab(currentId, targetId).subscribe({
        next: (mergedTab) => {
          const target = mergedTab as MergeTab;
          const targetLabel = target?.table?.tableNumber || target?.table?.table_number || 'target';
          this.toasts.toast(`Orders moved to Table ${targetLabel}. This table was released.`);
          void this.router.navigate(['/tables']);
        },
        error: (err) => this.toasts.toast(showApiErrorToast(err, 'Merge Failed'), { warn: true }),
      });
    });
  }

  getSubtotal(): number {
    return this.orders().reduce((sum, item) => {
      const price =
        item.priceKobo || item.price_kobo || item.unitPriceKobo || item.unit_price_kobo || 0;
      return sum + price * (item.quantity || item.qty || 1);
    }, 0);
  }

  getVat(): number {
    return this.getSubtotal() * 0.075;
  }

  getServiceCharge(): number {
    return Math.round(this.getSubtotal() * (this.serviceChargePercent() / 100));
  }

  getTotal(): number {
    return this.getSubtotal() + this.getVat() + this.getServiceCharge();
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
