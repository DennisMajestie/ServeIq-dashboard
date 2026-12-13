import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  BranchesApiService,
  DashboardStats,
  PeakHoursEntry,
  ReportsApiService,
  SalesEntry,
  TopItemEntry,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, catchError, forkJoin, of } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { downloadCsv } from '../../core/csv-export';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiChartComponent, UiChartDataset } from '../../ui/chart.component';
import { UiDateComponent } from '../../ui/date.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

interface StaffPerformanceRow {
  readonly name: string;
  readonly role: string;
  readonly sales: number;
  readonly revenueShare: number;
  readonly rank: number;
}

interface CategoryPerformanceRow {
  readonly name: string;
  readonly revenueKobo: number;
  readonly percentage: number;
}

const HOUR_LABELS = [
  '12AM',
  '1AM',
  '2AM',
  '3AM',
  '4AM',
  '5AM',
  '6AM',
  '7AM',
  '8AM',
  '9AM',
  '10AM',
  '11AM',
  '12PM',
  '1PM',
  '2PM',
  '3PM',
  '4PM',
  '5PM',
  '6PM',
  '7PM',
  '8PM',
  '9PM',
  '10PM',
  '11PM',
];

@Component({
  selector: 'app-analytics',
  imports: [
    UiAlertComponent,
    MoneyComponent,
    RouterLink,
    UiBadgeComponent,
    UiButtonComponent,
    UiChartComponent,
    UiDateComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Analytics</h1>
        <p>Real-time revenue intelligence and staff performance metrics</p>
      </div>
      <div class="phead__actions">
        <app-ui-button (click)="exportReport()" [disabled]="isLoading()">Export</app-ui-button>
      </div>
    </div>

    @if (dataUnavailable()) {
      <app-ui-alert class="an-alert" tone="bad" title="Live data is unavailable">
        Unable to load live data for this period. Try a different date range or try again.
        <app-ui-button alertAction variant="secondary" size="sm" icon="refresh" (click)="loadAll()"
          >Try Again</app-ui-button
        >
      </app-ui-alert>
    } @else if (failedParts().length) {
      <app-ui-alert class="an-alert" tone="warn" title="Some figures are missing">
        Could not load {{ failedParts().join(', ') }}. They are shown as empty below.
        <app-ui-button alertAction variant="secondary" size="sm" icon="refresh" (click)="loadAll()"
          >Try Again</app-ui-button
        >
      </app-ui-alert>
    }

    <section class="an-toolbar card">
      <div class="chips" role="group" aria-label="Preset ranges">
        @for (r of ranges; track r.key) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="selectedRange() === r.key"
            (click)="setRange(r.key)"
          >
            {{ r.label }}
          </button>
        }
      </div>
      <div class="an-dates">
        <label class="sr" for="an-date-from">From date</label>
        <app-ui-date id="an-date-from" [value]="dateFrom()" (valueChange)="onDateFrom($event)" />
        <span class="muted">to</span>
        <label class="sr" for="an-date-to">To date</label>
        <app-ui-date id="an-date-to" [value]="dateTo()" (valueChange)="onDateTo($event)" />
      </div>
    </section>

    @if (isLoading()) {
      <div class="an-skeletons" aria-busy="true">
        <app-ui-skeleton height="96px" />
        <app-ui-skeleton height="280px" />
      </div>
    } @else {
      <div class="kpis">
        <article class="kpi kpi--1">
          <span class="kpi__label">Total Revenue</span>
          <strong class="kpi__value num">
            <app-money [kobo]="totalRevenueKobo()" />
          </strong>
        </article>
        <article class="kpi kpi--2">
          <span class="kpi__label">Avg Ticket</span>
          <strong class="kpi__value num">
            <app-money [kobo]="avgTicketKobo()" />
          </strong>
        </article>
        <article class="kpi kpi--3">
          <span class="kpi__label">Active Tabs</span>
          <strong class="kpi__value num">{{ activeTabsDisplay() }}</strong>
        </article>
        <article class="kpi kpi--4">
          <span class="kpi__label">Tables Occupied</span>
          <strong class="kpi__value num">{{ activeTablesDisplay() }}</strong>
        </article>
      </div>

      <section class="card an-chart-card">
        <div class="an-card-head">
          <div>
            <h2>Revenue Velocity</h2>
            <p class="muted">Throughput by hour across selected range</p>
          </div>
          <span class="muted num">{{ peakHoursData().length }} data points</span>
        </div>

        @if (peakHoursData().length === 0) {
          <app-ui-empty-state icon="clock" title="No hourly data for this period" />
        } @else {
          <app-ui-chart
            type="line"
            height="260px"
            ariaLabel="Hourly revenue and order velocity"
            [labels]="chartLabels()"
            [datasets]="chartDatasets()"
          />
        }
      </section>

      <div class="an-bottom">
        <section class="card">
          <div class="an-card-head">
            <h2>Top Items</h2>
            <span class="muted">{{ dateFrom() }} – {{ dateTo() }}</span>
          </div>
          @if (categoryROI().length === 0) {
            <app-ui-empty-state icon="info" title="No recent orders to show" />
          } @else {
            <div class="cat-grid">
              @for (cat of categoryROI(); track cat.name) {
                <article class="cat-card">
                  <div class="cat-card__top">
                    <strong>{{ cat.name }}</strong>
                    <app-ui-badge tone="info">{{ cat.percentage }}%</app-ui-badge>
                  </div>
                  <p class="muted num">
                    <app-money [kobo]="cat.revenueKobo" />
                    Revenue
                  </p>
                  <div class="bar-track" aria-hidden="true">
                    <div class="bar-fill" [style.width.%]="cat.percentage"></div>
                  </div>
                </article>
              }
            </div>
          }
        </section>

        <section class="card">
          <div class="an-card-head">
            <h2>Staff Performance</h2>
            <a class="view-all" routerLink="/staff">View All</a>
          </div>
          @if (staffData().length === 0) {
            <app-ui-empty-state icon="user" title="No staff performance data" />
          } @else {
            <div class="staff-list">
              @for (staff of staffData(); track staff.name) {
                <div class="staff-row">
                  <span class="staff-rank">#{{ staff.rank }}</span>
                  <div>
                    <strong>{{ staff.name }}</strong>
                    <small class="muted">{{ staff.role }} · {{ staff.sales }} Orders</small>
                  </div>
                  <div class="staff-share">
                    <strong class="num">{{ staff.revenueShare }}%</strong>
                    <div class="bar-track bar-track--sm" aria-hidden="true">
                      <div class="bar-fill" [style.width.%]="staff.revenueShare"></div>
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </section>
      </div>
    }
  `,
  styles: `
    .an-alert {
      margin-bottom: 14px;
    }
    .an-toolbar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .chip[aria-pressed='true'] {
      background: var(--accent);
      color: var(--accent-ink);
      box-shadow: var(--shadow-sm);
    }
    .an-dates {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .an-skeletons {
      display: grid;
      gap: 14px;
    }
    .kpi--1 .kpi__value {
      color: var(--accent-text);
    }
    .an-chart-card {
      margin-top: 16px;
      margin-bottom: 16px;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    .an-card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 12px;
    }
    .an-card-head h2 {
      margin: 0;
      font-size: var(--fs-lg);
      letter-spacing: -0.01em;
    }
    .an-card-head p {
      margin: 2px 0 0;
      font-size: var(--fs-sm);
    }
    .an-bottom {
      display: grid;
      grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
      gap: var(--gap);
    }
    .cat-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .cat-card {
      padding: 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
      display: grid;
      gap: 8px;
      transition: border-color 0.18s var(--ease), box-shadow 0.18s var(--ease);
    }
    .cat-card:hover {
      border-color: var(--line-2);
      box-shadow: var(--shadow-sm);
    }
    .cat-card__top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .cat-card p {
      margin: 0;
      font-size: var(--fs-sm);
    }
    .bar-track {
      height: 6px;
      border-radius: var(--r-full);
      background: var(--line);
      overflow: hidden;
    }
    .bar-track--sm {
      width: 72px;
      height: 5px;
    }
    .bar-fill {
      height: 100%;
      border-radius: var(--r-full);
      background: var(--accent);
    }
    .view-all {
      color: var(--accent-text);
      font-size: var(--fs-sm);
      font-weight: 700;
      text-decoration: none;
    }
    .view-all:hover {
      text-decoration: underline;
    }
    .staff-list {
      display: grid;
      gap: 10px;
    }
    .staff-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 8px 10px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--well);
    }
    .staff-rank {
      width: 28px;
      flex: none;
      font-size: var(--fs-xs);
      font-weight: 700;
      color: var(--brand);
    }
    .staff-row div:first-child {
      display: grid;
      gap: 2px;
      flex: 1;
      min-width: 0;
    }
    .staff-share {
      display: grid;
      justify-items: end;
      gap: 4px;
    }
    @media (max-width: 960px) {
      .an-bottom {
        grid-template-columns: 1fr;
      }
      .cat-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 640px) {
      .an-toolbar,
      .an-dates {
        width: 100%;
      }
    }
  `,
})
export class AnalyticsComponent implements OnInit {
  private readonly reportsApi = inject(ReportsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly toasts = inject(ToastService);

  readonly ranges = [
    { key: 'daily', label: 'Daily' },
    { key: 'weekly', label: 'Weekly' },
    { key: 'monthly', label: 'Monthly' },
    { key: 'quarterly', label: 'Quarterly' },
    { key: '6months', label: '6 Months' },
    { key: 'annual', label: 'Annual' },
  ] as const;

  readonly isLoading = signal(true);
  readonly dataUnavailable = signal(false);
  /** Names of the requests that failed on the last load; their panels render empty (#21). */
  readonly failedParts = signal<string[]>([]);
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly selectedRange = signal<string>('monthly');

  readonly totalRevenueKobo = signal(0);
  readonly avgTicketKobo = signal(0);
  readonly activeTabsDisplay = signal('—');
  readonly activeTablesDisplay = signal('—');
  readonly categoryROI = signal<CategoryPerformanceRow[]>([]);
  readonly staffData = signal<StaffPerformanceRow[]>([]);
  readonly peakHoursData = signal<PeakHoursEntry[]>([]);

  readonly chartLabels = computed(() =>
    this.peakHoursData().map((d) => this.getHoursForChart(d.hour) || `${d.hour}:00`),
  );

  readonly chartDatasets = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Revenue',
      data: this.peakHoursData().map((d) => d.revenueKobo / 100),
      colorToken: '--c1',
      fill: true,
      tension: 0.35,
    },
    {
      label: 'Orders',
      data: this.peakHoursData().map((d) => d.orderCount),
      colorToken: '--c2',
      fill: false,
      tension: 0.35,
    },
  ]);

  ngOnInit(): void {
    this.setRange('monthly');
  }

  setRange(key: string): void {
    this.selectedRange.set(key);
    const now = new Date();
    const from = new Date();
    switch (key) {
      case 'daily':
        break;
      case 'weekly':
        from.setDate(now.getDate() - 7);
        break;
      case 'monthly':
        from.setDate(now.getDate() - 30);
        break;
      case 'quarterly':
        from.setDate(now.getDate() - 90);
        break;
      case '6months':
        from.setDate(now.getDate() - 180);
        break;
      case 'annual':
        from.setDate(now.getDate() - 365);
        break;
    }
    this.dateFrom.set(from.toISOString().split('T')[0]);
    this.dateTo.set(now.toISOString().split('T')[0]);
    this.loadAll();
  }

  onDateFrom(value: string): void {
    this.dateFrom.set(value);
    this.selectedRange.set('');
    this.loadAll();
  }

  onDateTo(value: string): void {
    this.dateTo.set(value);
    this.selectedRange.set('');
    this.loadAll();
  }

  loadAll(): void {
    this.isLoading.set(true);
    const df = this.dateFrom() || undefined;
    const dt = this.dateTo() || undefined;
    const failed: { part: string; err: unknown }[] = [];
    const orFallback = <T>(source: Observable<T>, part: string, fallback: T): Observable<T> =>
      source.pipe(
        catchError((err: unknown) => {
          failed.push({ part, err });
          return of(fallback);
        }),
      );

    forkJoin({
      stats: orFallback<DashboardStats | null>(this.branchesApi.getStats(), 'live stats', null),
      sales: orFallback(this.reportsApi.getSales(df, dt), 'sales', [] as SalesEntry[]),
      topItems: orFallback(this.reportsApi.getTopItems(df, dt), 'top items', [] as TopItemEntry[]),
      peakHours: orFallback(
        this.reportsApi.getPeakHours(undefined, df, dt),
        'hourly revenue',
        [] as PeakHoursEntry[],
      ),
    }).subscribe(({ stats, sales, topItems, peakHours }) => {
      this.failedParts.set(failed.map((f) => f.part));
      if (failed.length) {
        this.toasts.toast(showApiErrorToast(failed[0].err, 'Some analytics could not be loaded.'), {
          warn: true,
        });
      }
      this.peakHoursData.set(peakHours);

      if (stats) {
        this.dataUnavailable.set(false);
        this.applyMetrics(stats, sales);
        this.updateStaffData(stats.waiterPerformance ?? []);
      } else if (sales.length) {
        this.dataUnavailable.set(false);
        this.applyMetrics(null, sales);
        this.staffData.set([]);
      } else {
        this.dataUnavailable.set(true);
        this.totalRevenueKobo.set(0);
        this.avgTicketKobo.set(0);
        this.activeTabsDisplay.set('—');
        this.activeTablesDisplay.set('—');
        this.staffData.set([]);
      }

      this.updateCategoryROI(topItems);
      this.isLoading.set(false);
    });
  }

  getHoursForChart(hour: number): string {
    return HOUR_LABELS[hour] || '';
  }

  exportReport(): void {
    const rows = this.peakHoursData()
      .map((d) => `${d.hour}:00,${d.orderCount},${(d.revenueKobo / 100).toFixed(2)}`)
      .join('\n');
    const csv = `Hour,Orders,Revenue (NGN)\n${rows}`;
    downloadCsv(`analytics-report-${this.dateFrom()}_to_${this.dateTo()}.csv`, csv);
  }

  private applyMetrics(stats: DashboardStats | null, sales: SalesEntry[]): void {
    const totalKobo = sales.reduce((s, e) => s + e.revenueKobo, 0);
    const totalOrders = sales.reduce((s, e) => s + e.orderCount, 0);
    const avgTicket = totalOrders > 0 ? totalKobo / totalOrders : 0;

    this.totalRevenueKobo.set(totalKobo);
    this.avgTicketKobo.set(avgTicket);
    this.activeTabsDisplay.set(stats ? String(stats.openTabs) : '—');
    this.activeTablesDisplay.set(stats ? String(stats.activeTables) : '—');
  }

  private updateStaffData(
    waiterPerformance: NonNullable<DashboardStats['waiterPerformance']>,
  ): void {
    const totalRevenue = waiterPerformance.reduce((sum, w) => sum + (w.revenueKobo || 0), 0);
    const rows = waiterPerformance
      .map((w) => ({
        name: w.waiter?.fullName || 'Unknown Waiter',
        role: 'Staff',
        sales: w.tabsCount || 0,
        revenueShare:
          totalRevenue > 0 ? Math.round(((w.revenueKobo || 0) / totalRevenue) * 100) : 0,
        rank: 0,
      }))
      .sort((a, b) => b.revenueShare - a.revenueShare || a.name.localeCompare(b.name));
    this.staffData.set(rows.map((row, index) => ({ ...row, rank: index + 1 })));
  }

  private updateCategoryROI(items: TopItemEntry[]): void {
    if (!items.length) {
      this.categoryROI.set([]);
      return;
    }
    const totalKobo = items.reduce((s, i) => s + i.revenueKobo, 0) || 1;
    const sorted = [...items].sort((a, b) => b.revenueKobo - a.revenueKobo).slice(0, 3);
    this.categoryROI.set(
      sorted.map((item) => ({
        name: item.name,
        revenueKobo: item.revenueKobo,
        percentage: Math.round((item.revenueKobo / totalKobo) * 100),
      })),
    );
  }
}
