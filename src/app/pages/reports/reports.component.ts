import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  Branch,
  BranchesApiService,
  PeakEfficiencyEntry,
  PeakHoursEntry,
  ReportsApiService,
  SalesEntry,
  TableVelocityEntry,
  TopItemEntry,
  showApiErrorToast,
} from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiChartComponent, UiChartDataset } from '../../ui/chart.component';
import { UiDateComponent } from '../../ui/date.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { UiTabItem, UiTabsComponent } from '../../ui/tabs.component';

type ReportTabId = 'sales' | 'peak-hours' | 'top-items' | 'table-velocity' | 'peak-efficiency';

const TAB_ITEMS: readonly UiTabItem[] = [
  { id: 'sales', label: 'Sales' },
  { id: 'peak-hours', label: 'Peak Hours' },
  { id: 'top-items', label: 'Top Items' },
  { id: 'table-velocity', label: 'Table Velocity' },
  { id: 'peak-efficiency', label: 'Peak Efficiency' },
];

@Component({
  selector: 'app-reports',
  imports: [
    MoneyComponent,
    UiChartComponent,
    UiDateComponent,
    UiEmptyStateComponent,
    UiSelectComponent,
    UiSkeletonComponent,
    UiTabsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Reports</h1>
        <p>Sales, peak hours, top items, table velocity, and efficiency breakdown</p>
      </div>
      <div class="phead__actions rep-filters">
        <div class="rep-dates">
          <label class="sr" for="rep-from">From date</label>
          <app-ui-date id="rep-from" [value]="dateFrom()" (valueChange)="onDateFrom($event)" />
          <label class="sr" for="rep-to">To date</label>
          <app-ui-date id="rep-to" [value]="dateTo()" (valueChange)="onDateTo($event)" />
        </div>
        @if (branches().length > 1) {
          <div class="rep-branch">
            <label class="sr" for="rep-branch">Branch</label>
            <app-ui-select
              id="rep-branch"
              [options]="branchOptions()"
              [value]="selectedBranchId()"
              (valueChange)="onBranchChange($event)"
            />
          </div>
        }
      </div>
    </div>

    <div class="rep-tabs">
      <app-ui-tabs
        label="Report categories"
        [items]="tabs"
        [active]="activeTab()"
        (activeChange)="switchTab($event)"
      />
    </div>

    @if (branchFilterIgnored()) {
      <p class="muted rep-scope-note" role="note">
        This report covers all branches. The branch filter applies to Peak Hours and Table
        Velocity only.
      </p>
    }

    @if (loading()) {
      <section class="card rep-loading" aria-busy="true">
        @for (item of [0, 1, 2]; track item) {
          <app-ui-skeleton height="38px" />
        }
      </section>
    } @else {
      @switch (activeTab()) {
        @case ('sales') {
          <div class="kpis rep-kpis">
            <article class="kpi kpi--1">
              <span class="kpi__label">Total Revenue</span>
              <strong class="kpi__value num">
                <app-money [kobo]="totalRevenueKobo()" />
              </strong>
            </article>
            <article class="kpi kpi--2">
              <span class="kpi__label">Total Orders</span>
              <strong class="kpi__value num">{{ totalOrders() }}</strong>
            </article>
          </div>

          <section class="card">
            @if (salesData().length === 0) {
              <app-ui-empty-state icon="clock" title="No sales data for this period" />
            } @else {
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Revenue</th>
                      <th>Orders</th>
                      <th>Payment Method</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (entry of salesData(); track entry.date + entry.paymentMethod) {
                      <tr>
                        <td class="num">{{ formatDate(entry.date) }}</td>
                        <td class="num">
                          <app-money [kobo]="entry.revenueKobo" />
                        </td>
                        <td class="num">{{ entry.orderCount }}</td>
                        <td>{{ entry.paymentMethod }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </section>
        }

        @case ('peak-hours') {
          <section class="card">
            @if (peakHoursData().length === 0) {
              <app-ui-empty-state icon="clock" title="No peak hour data for this period" />
            } @else {
              <app-ui-chart
                type="bar"
                height="260px"
                ariaLabel="Orders by hour"
                [labels]="peakHoursLabels()"
                [datasets]="peakHoursDatasets()"
              />
            }
          </section>
        }

        @case ('top-items') {
          <section class="card">
            @if (topItemsData().length === 0) {
              <app-ui-empty-state icon="info" title="No items sold in this period" />
            } @else {
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Item</th>
                      <th>Category</th>
                      <th>Quantity Sold</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (item of topItemsData(); track item.menuItemId; let i = $index) {
                      <tr>
                        <td class="num muted">{{ i + 1 }}</td>
                        <td>
                          <strong>{{ item.name }}</strong>
                        </td>
                        <td>{{ item.category }}</td>
                        <td class="num">{{ item.quantitySold }}</td>
                        <td class="num">
                          <app-money [kobo]="item.revenueKobo" />
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </section>
        }

        @case ('table-velocity') {
          <section class="card">
            @if (velocityData().length === 0) {
              <app-ui-empty-state icon="clock" title="No velocity data available" />
            } @else {
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Table</th>
                      <th>Avg Turnover</th>
                      <th>Total Orders</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (entry of velocityData(); track entry.tableId) {
                      <tr>
                        <td>
                          <strong>{{
                            entry.tableNumber || 'Table ' + entry.tableId.slice(0, 8)
                          }}</strong>
                        </td>
                        <td class="num">{{ entry.avgDurationMinutes }} min</td>
                        <td class="num">{{ entry.totalCovers }}</td>
                        <td class="muted">—</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </section>
        }

        @case ('peak-efficiency') {
          @if (efficiencyData().length === 0) {
            <section class="card">
              <app-ui-empty-state icon="clock" title="No efficiency data available" />
            </section>
          } @else {
            <div class="eff-grid">
              @for (entry of efficiencyData(); track entry.hour) {
                <article class="kpi">
                  <span class="kpi__label">{{ entry.hour }}:00</span>
                  <strong class="kpi__value num">{{ entry.totalCovers }}</strong>
                  <small class="kpi__sub muted"
                    >Covers (avg {{ entry.avgDurationMinutes }} min)</small
                  >
                </article>
              }
            </div>
          }
        }
      }
    }
  `,
  styles: `
    .rep-filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }
    .rep-dates {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .rep-branch {
      min-width: 210px;
    }
    .rep-scope-note {
      margin: 0 0 var(--gap);
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--info-soft);
      color: var(--info);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .rep-tabs {
      margin-bottom: 16px;
    }
    .rep-loading {
      display: grid;
      gap: 10px;
    }
    .rep-kpis {
      margin-bottom: 16px;
    }
    .rep-kpis .kpi--1 .kpi__value,
    .eff-grid .kpi__value {
      color: var(--accent-text);
    }
    section.card:not(.rep-loading) {
      overflow: hidden;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    .table-scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--fs-md);
    }
    thead th {
      position: sticky;
      top: 0;
      background: var(--card);
      box-shadow: inset 0 -1px 0 var(--line);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      font-size: var(--fs-2xs);
    }
    th,
    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    th {
      color: var(--muted);
      font-weight: 600;
    }
    tbody tr:hover td {
      background: var(--card-2);
    }
    td.num {
      text-align: right;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .eff-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: var(--gap);
    }
    .eff-grid .kpi {
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    @media (max-width: 640px) {
      .rep-branch {
        min-width: 0;
        width: 100%;
      }
      .rep-filters {
        width: 100%;
      }
    }
  `,
})
export class ReportsComponent implements OnInit {
  private readonly reportsApi = inject(ReportsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly toasts = inject(ToastService);

  readonly tabs = TAB_ITEMS;
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly loading = signal(false);
  readonly activeTab = signal<ReportTabId>('sales');
  readonly selectedBranchId = signal('all');

  readonly branches = signal<Branch[]>([]);
  readonly salesData = signal<SalesEntry[]>([]);
  readonly peakHoursData = signal<PeakHoursEntry[]>([]);
  readonly topItemsData = signal<TopItemEntry[]>([]);
  readonly velocityData = signal<TableVelocityEntry[]>([]);
  readonly efficiencyData = signal<PeakEfficiencyEntry[]>([]);

  readonly branchOptions = computed<readonly UiOption[]>(() => [
    { value: 'all', label: 'All Branches (Aggregated)' },
    ...this.branches().map((b) => ({ value: b.id, label: b.name })),
  ]);

  /** Sales, Top Items and Peak Efficiency take no branchId, so a chosen branch does not filter them (#25). */
  readonly branchFilterIgnored = computed(
    () =>
      this.selectedBranchId() !== 'all' &&
      (this.activeTab() === 'sales' ||
        this.activeTab() === 'top-items' ||
        this.activeTab() === 'peak-efficiency'),
  );

  readonly totalRevenueKobo = computed(() =>
    this.salesData().reduce((sum, e) => sum + e.revenueKobo, 0),
  );
  readonly totalOrders = computed(() => this.salesData().reduce((sum, e) => sum + e.orderCount, 0));

  readonly peakHoursLabels = computed(() => this.peakHoursData().map((e) => `${e.hour}:00`));
  readonly peakHoursDatasets = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Orders',
      data: this.peakHoursData().map((e) => e.orderCount),
      colorToken: '--c1',
    },
  ]);

  ngOnInit(): void {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);
    this.dateFrom.set(start.toISOString().split('T')[0]);
    this.dateTo.set(end.toISOString().split('T')[0]);
    this.loadBranches();
    this.loadActiveTab();
  }

  loadBranches(): void {
    this.branchesApi.list().subscribe({
      next: (branches) => this.branches.set(branches),
      error: (err: unknown) => {
        this.branches.set([]);
        this.toasts.toast(showApiErrorToast(err, 'Could not load branches'), { warn: true });
      },
    });
  }

  switchTab(tab: string | null): void {
    const next = (tab || 'sales') as ReportTabId;
    this.activeTab.set(next);
    this.loadActiveTab();
  }

  onDateFrom(value: string): void {
    this.dateFrom.set(value);
    this.loadActiveTab();
  }

  onDateTo(value: string): void {
    this.dateTo.set(value);
    this.loadActiveTab();
  }

  onBranchChange(branchId: string): void {
    this.selectedBranchId.set(branchId || 'all');
    this.loadActiveTab();
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });
  }

  loadActiveTab(): void {
    const df = this.dateFrom() || undefined;
    const dt = this.dateTo() || undefined;
    const tab = this.activeTab();
    const branchId = this.selectedBranchId() === 'all' ? undefined : this.selectedBranchId();
    this.loading.set(true);

    switch (tab) {
      case 'sales':
        this.reportsApi.getSales(df, dt).subscribe({
          next: (data) => {
            this.salesData.set(data);
            this.loading.set(false);
          },
          error: (err: unknown) => this.loadFailed(err),
        });
        break;
      case 'peak-hours':
        this.reportsApi.getPeakHours(branchId, df, dt).subscribe({
          next: (data) => {
            this.peakHoursData.set(data);
            this.loading.set(false);
          },
          error: (err: unknown) => this.loadFailed(err),
        });
        break;
      case 'top-items':
        this.reportsApi.getTopItems(df, dt).subscribe({
          next: (data) => {
            this.topItemsData.set(data);
            this.loading.set(false);
          },
          error: (err: unknown) => this.loadFailed(err),
        });
        break;
      case 'table-velocity':
        this.reportsApi.getTableVelocity(branchId, df, dt).subscribe({
          next: (data) => {
            this.velocityData.set(data);
            this.loading.set(false);
          },
          error: (err: unknown) => this.loadFailed(err),
        });
        break;
      case 'peak-efficiency':
        this.reportsApi.getPeakEfficiency(df, dt).subscribe({
          next: (data) => {
            this.efficiencyData.set(data);
            this.loading.set(false);
          },
          error: (err: unknown) => this.loadFailed(err),
        });
        break;
    }
  }

  private loadFailed(err: unknown): void {
    this.loading.set(false);
    const label = TAB_ITEMS.find((t) => t.id === this.activeTab())?.label ?? 'report';
    this.toasts.toast(
      showApiErrorToast(err, `Could not load the ${label} report. Check your connection and try again.`),
      { warn: true },
    );
  }
}
