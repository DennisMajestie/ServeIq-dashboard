import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  Bill,
  BillsApiService,
  Business,
  BusinessApiService,
  MenuApiService,
  MenuItem,
  OrderItem,
  OrdersApiService,
  ReportsApiService,
  SalesEntry,
  Tab,
  TabsApiService,
  Table,
  TablesApiService,
  User,
  UserApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import {
  BillRates,
  billRates,
  estimateBill,
  itemUnitKobo,
  tabDeliveryFeeKobo,
} from '../../core/bill-estimate';
import { shortCode } from '../../core/plain-words';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent, BadgeTone } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { BillReceiptDialogComponent, BillReceiptDialogData } from './bill-receipt-dialog.component';

type StatusFilter = 'all' | 'paid' | 'pending';
type SourceFilter = 'all' | 'receipt' | 'computed';
type SortField = 'total' | 'date' | 'items' | 'waiter';
type SortDir = 'asc' | 'desc';
type BillSource = 'receipt' | 'generated' | 'computed';

interface BillWithTab {
  readonly bill: Bill;
  readonly tab: Tab;
  readonly source: BillSource;
}

const STATUS_OPTIONS: readonly UiOption[] = [
  { value: 'all', label: 'All Status' },
  { value: 'paid', label: 'Paid' },
  { value: 'pending', label: 'Not paid' },
];

const SOURCE_OPTIONS: readonly UiOption[] = [
  { value: 'all', label: 'All types' },
  { value: 'receipt', label: 'Bill or receipt' },
  { value: 'computed', label: 'Estimate' },
];

const SORT_OPTIONS: readonly UiOption[] = [
  { value: 'total', label: 'Sort: Total' },
  { value: 'date', label: 'Sort: Date' },
  { value: 'items', label: 'Sort: Items' },
  { value: 'waiter', label: 'Sort: Waiter' },
];

@Component({
  selector: 'app-bills',
  imports: [
    UiAlertComponent,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiInputComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Bills &amp; Payments</h1>
        <p>View and manage all billing records across your venue.</p>
      </div>
    </div>

    <section class="card bills-summary" aria-label="Bill summary">
      <div class="bills-summary__item">
        <span class="muted">Total Revenue</span>
        <strong class="num"><app-money [kobo]="filteredTotalKobo()" /></strong>
      </div>
      <div class="bills-summary__item">
        <span class="muted">Transactions</span>
        <strong class="num">{{ filteredSortedBills().length }}</strong>
      </div>
      <div class="bills-summary__item">
        <span class="muted">Paid</span>
        <strong class="num accent">{{ filteredPaidCount() }}</strong>
      </div>
      <div class="bills-summary__item">
        <span class="muted">Pending</span>
        <strong class="num">{{ filteredPendingCount() }}</strong>
      </div>
    </section>

    <div class="bills-toolbar">
      <div class="bills-search">
        <label class="sr" for="bills-search">Search bills</label>
        <app-ui-input
          id="bills-search"
          type="search"
          placeholder="Search by table, waiter or bill number..."
          [value]="search()"
          (valueChange)="onSearch($event)"
        />
        @if (search()) {
          <app-ui-button
            class="bills-clear"
            variant="ghost"
            size="sm"
            aria-label="Clear search"
            (click)="clearSearch()"
          >
            <app-ui-icon name="close" [size]="14" />
          </app-ui-button>
        }
      </div>

      <div class="bills-filters">
        <app-ui-select
          id="bills-status"
          aria-label="Status filter"
          [options]="statusOptions"
          [value]="status()"
          (valueChange)="onStatus($event)"
        />
        <app-ui-select
          id="bills-source"
          aria-label="Type filter"
          [options]="sourceOptions"
          [value]="source()"
          (valueChange)="onSource($event)"
        />
        <app-ui-select
          id="bills-waiter"
          aria-label="Waiter filter"
          [options]="waiterSelectOptions()"
          [value]="waiter()"
          (valueChange)="onWaiter($event)"
        />
        <app-ui-select
          id="bills-sort"
          aria-label="Sort field"
          [options]="sortOptions"
          [value]="sortField()"
          (valueChange)="onSortField($event)"
        />
        <app-ui-button
          variant="secondary"
          size="sm"
          aria-label="Toggle sort order"
          title="Toggle order"
          (click)="toggleSortDir()"
        >
          <app-ui-icon [name]="sortDir() === 'asc' ? 'arrowUp' : 'arrowDown'" [size]="16" />
        </app-ui-button>
      </div>
    </div>

    @if (isLoading()) {
      <section class="card bills-loading" aria-busy="true">
        @for (line of [0, 1, 2, 3, 4]; track line) {
          <app-ui-skeleton height="64px" />
        }
      </section>
    } @else if (loadError(); as message) {
      <app-ui-alert tone="bad" title="Could not load bills">
        {{ message }} Refresh the page to try again.
      </app-ui-alert>
    } @else {
      <section class="card">
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Table</th>
                <th class="sortable" (click)="setSort('waiter')">
                  Waiter
                  @if (sortField() === 'waiter') {
                    <span class="bills-arrow">{{ sortArrow() }}</span>
                  }
                </th>
                <th>Items</th>
                <th>Subtotal</th>
                <th>Service charge</th>
                <th class="sortable" (click)="setSort('total')">
                  Total
                  @if (sortField() === 'total') {
                    <span class="bills-arrow">{{ sortArrow() }}</span>
                  }
                </th>
                <th>Method</th>
                <th>Status</th>
                <th>Type</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of filteredSortedBills(); track entry.tab.id) {
                <tr>
                  <td>
                    <strong>{{ placeLabel(entry.tab) }}</strong>
                    <span class="bills-table-label">{{ tabShortId(entry.tab.id) }}</span>
                  </td>
                  <td>{{ waiterMap()[entry.tab.waiterId || ''] || '—' }}</td>
                  <td class="num">{{ (entry.bill.orderItems || []).length }}</td>
                  <td class="num"><app-money [kobo]="entry.bill.subtotalKobo" /></td>
                  <td class="num"><app-money [kobo]="entry.bill.serviceChargeKobo || 0" /></td>
                  <td class="num bills-total"><app-money [kobo]="entry.bill.totalKobo" /></td>
                  <td>
                    @if (entry.bill.paymentMethod) {
                      <app-ui-badge tone="info">{{
                        titleCase(entry.bill.paymentMethod)
                      }}</app-ui-badge>
                    } @else {
                      <app-ui-badge>—</app-ui-badge>
                    }
                  </td>
                  <td>
                    <app-ui-badge [tone]="statusTone(entry.bill)">
                      {{ entry.bill.paidAt ? 'Paid' : 'Not paid' }}
                    </app-ui-badge>
                  </td>
                  <td>
                    <app-ui-badge [tone]="sourceTone(entry)">
                      {{ sourceLabel(entry) }}
                    </app-ui-badge>
                  </td>
                  <td>
                    <app-ui-button
                      variant="ghost"
                      size="sm"
                      aria-label="View Details"
                      title="View Details"
                      (click)="viewReceipt(entry)"
                    >
                      <app-ui-icon name="card" [size]="16" />
                      View Details
                    </app-ui-button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="10">
                    <app-ui-empty-state
                      [title]="
                        allBills().length ? 'No match for current filters.' : 'No bills found.'
                      "
                    />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
  styles: `
    .bills-summary {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: var(--gap);
    }
    .bills-summary__item {
      display: grid;
      gap: 4px;
      padding: 14px 16px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card-2);
      font-size: var(--fs-sm);
    }
    .bills-summary__item strong {
      font-size: var(--fs-2xl);
      line-height: 1.15;
    }
    .bills-summary__item .accent {
      color: var(--accent-text);
    }
    .bills-summary__item .muted-text {
      color: var(--muted);
      font-size: var(--fs-lg);
    }
    .bills-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin-bottom: var(--gap);
      padding: 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .bills-search {
      position: relative;
      flex: 1;
      min-width: 240px;
      max-width: 360px;
    }
    .bills-clear {
      position: absolute;
      right: 4px;
      top: 4px;
    }
    .bills-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .bills-filters app-ui-select {
      min-width: 140px;
    }
    .bills-filters app-ui-select,
    .bills-search app-ui-input {
      min-height: 40px;
    }
    .bills-loading {
      display: grid;
      gap: 10px;
      padding: var(--gap);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .table-scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--fs-md);
    }
    th,
    td {
      padding: 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
      vertical-align: middle;
    }
    th {
      color: var(--muted);
      font-size: var(--fs-xs);
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    th.sortable {
      cursor: pointer;
      transition: color 0.2s var(--ease);
    }
    th.sortable:hover {
      color: var(--accent-text);
    }
    tbody tr {
      transition: background 0.2s var(--ease);
    }
    tbody tr:hover {
      background: var(--card-2);
    }
    .bills-arrow {
      font-size: 0.7em;
      color: var(--accent-text);
    }
    .bills-total {
      font-weight: 700;
      color: var(--ink);
    }
    .bills-table-label {
      display: inline-block;
      margin-left: 8px;
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--accent-text);
    }
    td[colspan] {
      padding: 24px 12px;
      text-align: center;
    }
    td[colspan] app-ui-empty-state {
      display: block;
    }
    @media (max-width: 960px) {
      .bills-summary {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .bills-search,
      .bills-filters app-ui-select {
        min-width: 100%;
      }
    }
  `,
})
export class BillsComponent implements OnInit {
  private readonly billsApi = inject(BillsApiService);
  private readonly tabsApi = inject(TabsApiService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly userApi = inject(UserApiService);
  private readonly reportsApi = inject(ReportsApiService);
  private readonly menuApi = inject(MenuApiService);
  private readonly tablesApi = inject(TablesApiService);
  private readonly businessApi = inject(BusinessApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly statusOptions = STATUS_OPTIONS;
  readonly sourceOptions = SOURCE_OPTIONS;
  readonly sortOptions = SORT_OPTIONS;

  readonly allBills = signal<BillWithTab[]>([]);
  readonly bills = this.allBills.asReadonly();
  readonly waiterMap = signal<Record<string, string>>({});
  readonly menuItems = signal<MenuItem[]>([]);
  readonly tableNumbers = signal<Record<string, string>>({});
  private readonly rates = signal<BillRates>(billRates(null));
  readonly reportTotalKobo = signal(0);
  readonly reportTransactionCount = signal(0);
  readonly isLoading = signal(true);
  /** Set when the tab list fails to load, so a failure is not shown as "No bills found." (#33). */
  readonly loadError = signal<string | null>(null);

  readonly search = signal('');
  readonly status = signal<StatusFilter>('all');
  readonly source = signal<SourceFilter>('all');
  readonly waiter = signal('');
  readonly waiterOptions = signal<{ id: string; name: string }[]>([]);
  readonly sortField = signal<SortField>('total');
  readonly sortDir = signal<SortDir>('desc');

  readonly waiterSelectOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: 'All Waiters' },
    ...this.waiterOptions().map((w) => ({ value: w.id, label: w.name })),
  ]);

  readonly filteredSortedBills = computed(() => {
    let list = this.allBills();
    const query = this.search().toLowerCase().trim();
    const status = this.status();
    const source = this.source();
    const wf = this.waiter();
    const field = this.sortField();
    const dir = this.sortDir();

    if (query) {
      list = list.filter(
        (e) =>
          e.tab.id.toLowerCase().includes(query) ||
          this.placeLabel(e.tab).toLowerCase().includes(query) ||
          (this.waiterMap()[e.tab.waiterId || ''] || '').toLowerCase().includes(query) ||
          (e.bill.id || '').toLowerCase().includes(query),
      );
    }

    if (status !== 'all') {
      list = list.filter((e) => (status === 'paid' ? !!e.bill.paidAt : !e.bill.paidAt));
    }

    if (source !== 'all') {
      list = list.filter((e) => e.source === source);
    }

    if (wf) {
      list = list.filter((e) => e.tab.waiterId === wf);
    }

    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (field === 'total') cmp = a.bill.totalKobo - b.bill.totalKobo;
      else if (field === 'date') {
        cmp = new Date(a.bill.createdAt || 0).getTime() - new Date(b.bill.createdAt || 0).getTime();
      } else if (field === 'items') {
        cmp = (a.bill.orderItems || []).length - (b.bill.orderItems || []).length;
      } else if (field === 'waiter') {
        const na = this.waiterMap()[a.tab.waiterId || ''] || '';
        const nb = this.waiterMap()[b.tab.waiterId || ''] || '';
        cmp = na.localeCompare(nb);
      }
      return dir === 'asc' ? cmp : -cmp;
    });

    return list;
  });

  readonly filteredTotalKobo = computed(() =>
    this.filteredSortedBills()
      .filter((e) => !!e.bill.paidAt)
      .reduce((sum, e) => sum + e.bill.totalKobo, 0),
  );
  readonly filteredPaidCount = computed(
    () => this.filteredSortedBills().filter((e) => !!e.bill.paidAt).length,
  );
  readonly filteredPendingCount = computed(
    () => this.filteredSortedBills().filter((e) => !e.bill.paidAt).length,
  );

  ngOnInit(): void {
    this.loadAllBills();
  }

  /** Table and tab pages link here with the tab whose bill should open. */
  private openRequestedBill(): void {
    const tabId = this.route.snapshot.queryParamMap.get('tab');
    const entry = tabId ? this.allBills().find((e) => e.tab.id === tabId) : undefined;
    if (entry) this.viewReceipt(entry);
  }

  private loadAllBills(): void {
    const failed: { part: string; err: unknown }[] = [];
    const orFallback = <T>(source: Observable<T>, part: string, fallback: T): Observable<T> =>
      source.pipe(
        catchError((err: unknown) => {
          failed.push({ part, err });
          return of(fallback);
        }),
      );

    forkJoin({
      tabs: orFallback(this.tabsApi.getAllTabsUnpaginated(), 'tabs', [] as Tab[]),
      waiters: orFallback(this.userApi.listWaiters(), 'waiters', [] as User[]),
      waiterList: orFallback(
        this.tabsApi.getWaiterList(),
        'waiter list',
        [] as { id: string; fullName: string; role: string }[],
      ),
      sales: orFallback(this.reportsApi.getSales(), 'sales', [] as SalesEntry[]),
      menuItems: orFallback(this.menuApi.getAllItems(), 'menu items', [] as MenuItem[]),
      tables: orFallback(this.tablesApi.getAllTables(), 'tables', [] as Table[]),
      business: orFallback<Business | null>(
        this.businessApi.getBusiness(),
        'your VAT and service charge rates',
        null,
      ),
    }).subscribe(({ tabs, waiters, waiterList, sales, menuItems, tables, business }) => {
      this.rates.set(billRates(business));
      this.tableNumbers.set(Object.fromEntries((tables ?? []).map((t) => [t.id, t.tableNumber])));
      const tabsFailure = failed.find((f) => f.part === 'tabs');
      if (tabsFailure) {
        this.loadError.set(showApiErrorToast(tabsFailure.err, 'The server did not respond.'));
      }
      const others = failed.filter((f) => f.part !== 'tabs');
      if (others.length) {
        this.toasts.toast(
          showApiErrorToast(
            others[0].err,
            `Could not load ${others.map((f) => f.part).join(', ')}.`,
          ),
          { warn: true },
        );
      }

      const map: Record<string, string> = {};
      (waiters as User[]).forEach((w) => {
        map[w.id] = w.fullName;
      });
      (waiterList as { id: string; fullName: string; role: string }[]).forEach((w) => {
        if (!map[w.id]) map[w.id] = w.fullName;
      });
      this.waiterMap.set(map);

      this.waiterOptions.set(
        (waiterList as { id: string; fullName: string; role: string }[])
          .map((w) => ({ id: w.id, name: w.fullName }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );

      this.menuItems.set(Array.isArray(menuItems) ? (menuItems as MenuItem[]) : []);

      const entries = sales as SalesEntry[];
      const totalKobo = entries.reduce((sum, e) => sum + (e.revenueKobo || 0), 0);
      const totalTx = entries.reduce((sum, e) => sum + (e.orderCount || 0), 0);
      this.reportTotalKobo.set(totalKobo);
      this.reportTransactionCount.set(totalTx);

      // A cancelled tab is never billed.
      const tabList = ((tabs ?? []) as Tab[]).filter((t) => t.status !== 'voided');
      if (!tabList.length) {
        this.isLoading.set(false);
        return;
      }
      const lookupErrors: unknown[] = [];
      const requests = tabList.map((tab) => this.loadBillForTab(tab, lookupErrors));
      forkJoin(requests).subscribe((results) => {
        this.allBills.set(results.filter((r): r is BillWithTab => r !== null));
        this.isLoading.set(false);
        this.openRequestedBill();
        if (lookupErrors.length) {
          const count = lookupErrors.length;
          this.toasts.toast(
            showApiErrorToast(
              lookupErrors[0],
              `Could not load orders for ${count} tab${count > 1 ? 's' : ''}. Some bills may be missing or incomplete.`,
            ),
            { warn: true },
          );
        }
      });
    });
  }

  /** Same fallbacks as before (tab dropped / bill without items); failures are recorded in `errors` (#33). */
  private loadBillForTab(tab: Tab, errors: unknown[]) {
    return this.billsApi.getByTab(tab.id).pipe(
      switchMap((bill) => {
        if (bill) return this.fetchOrdersAndWrap(tab, bill, 'receipt', errors);
        return this.ordersApi.getByTab(tab.id).pipe(map((items) => this.wrapComputed(tab, items)));
      }),
      catchError((err: unknown) => {
        errors.push(err);
        return of(null as BillWithTab | null);
      }),
    );
  }

  private fetchOrdersAndWrap(
    tab: Tab,
    bill: Bill,
    source: 'receipt' | 'generated',
    errors: unknown[],
  ) {
    return this.ordersApi.getByTab(tab.id).pipe(
      map((items) => {
        const normalized = items.map((o) => this.normalizeOrderItem(o)) as OrderItem[];
        return { bill: { ...bill, orderItems: normalized }, tab, source } as BillWithTab;
      }),
      catchError((err: unknown) => {
        errors.push(err);
        return of({ bill, tab, source } as BillWithTab);
      }),
    );
  }

  private normalizeOrderItem(o: any): any {
    return {
      ...o,
      menuItemId: o.menuItemId ?? o.menu_item_id ?? '',
      menuItemName:
        o.menuItemName || o.menu_item_name || o.menuItem?.name || o.menu_item?.name || '',
      priceKobo: itemUnitKobo(o),
      quantity: o.quantity ?? o.qty ?? 1,
    };
  }

  private wrapComputed(tab: Tab, items: OrderItem[]): BillWithTab {
    return { bill: this.computeBillFromOrders(tab, items), tab, source: 'computed' };
  }

  private computeBillFromOrders(tab: Tab, items: OrderItem[]): Bill {
    const { vatKobo, ...estimate } = estimateBill(items, this.rates(), {
      deliveryFeeKobo: tabDeliveryFeeKobo(tab),
    });
    return {
      ...estimate,
      taxKobo: vatKobo,
      id: '',
      tabId: tab.id,
      branchId: '',
      serviceChargePercent: this.rates().serviceChargePercent,
      discountKobo: 0,
      createdAt: new Date(),
      orderItems: items.map((o) => this.normalizeOrderItem(o)),
    };
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  clearSearch(): void {
    this.search.set('');
  }

  onStatus(value: string): void {
    this.status.set(value as StatusFilter);
  }

  onSource(value: string): void {
    this.source.set(value as SourceFilter);
  }

  onWaiter(value: string): void {
    this.waiter.set(value);
  }

  onSortField(value: string): void {
    this.setSort(value as SortField);
  }

  toggleSortDir(): void {
    this.sortDir.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
  }

  setSort(field: SortField): void {
    if (this.sortField() === field) {
      this.toggleSortDir();
    } else {
      this.sortField.set(field);
      this.sortDir.set('desc');
    }
  }

  sortArrow(): string {
    return this.sortDir() === 'asc' ? '▲' : '▼';
  }

  tabShortId(id: string): string {
    return shortCode(id);
  }

  placeLabel(tab: Tab): string {
    if (tab.tabType === 'takeaway') return 'Takeaway';
    const number = this.tableNumbers()[tab.tableId];
    return number ? `Table ${number}` : 'Table';
  }

  sourceLabel(entry: BillWithTab): string {
    if (entry.source === 'computed') return 'Estimate';
    return entry.bill.paidAt ? 'Receipt' : 'Bill';
  }

  sourceTone(entry: BillWithTab): BadgeTone {
    if (entry.source === 'computed') return 'neutral';
    return entry.bill.paidAt ? 'good' : 'info';
  }

  statusTone(bill: Bill): BadgeTone {
    return bill.paidAt ? 'good' : 'bad';
  }

  titleCase(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
  }

  viewReceipt(entry: BillWithTab): void {
    const data: BillReceiptDialogData = {
      bill: entry.bill,
      tab: entry.tab,
      source: entry.source,
      waiterName: this.waiterMap()[entry.tab.waiterId || ''] || '—',
      menuItems: this.menuItems(),
      tableNumber: this.tableNumbers()[entry.tab.tableId],
    };
    this.dialogs.open(BillReceiptDialogComponent, data);
  }
}
