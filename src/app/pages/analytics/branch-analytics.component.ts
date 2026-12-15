import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { BranchKPI, BranchesApiService, showApiErrorToast } from '@ombria/shared';
import { downloadCsv } from '../../core/csv-export';
import { CurrencyContextService } from '../../core/currency-context.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiChartComponent, UiChartDataset } from '../../ui/chart.component';
import { UiDateComponent } from '../../ui/date.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

interface ComparisonBranchEntry {
  readonly branchId: string;
  readonly branchName: string;
  readonly value: number;
  readonly rank: number;
}

interface ComparisonMetric {
  readonly label: string;
  readonly unit: 'currency' | 'number' | 'minutes';
  readonly branches: readonly ComparisonBranchEntry[];
}

interface RevenueTrendPoint {
  readonly date: string;
  readonly branches: readonly { readonly branchId: string; readonly revenue: number }[];
}

const CHART_COLOR_TOKENS = ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6'] as const;

const RANGE_OPTIONS: readonly UiOption[] = [
  { value: 'daily', label: 'Today' },
  { value: 'weekly', label: 'Last 7 days' },
  { value: 'monthly', label: 'Last 30 days' },
  { value: 'quarterly', label: 'Last 90 days' },
  { value: '6months', label: 'Last 6 months' },
  { value: 'annual', label: 'Last 12 months' },
];

@Component({
  selector: 'app-branch-analytics',
  imports: [
    UiAlertComponent,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiChartComponent,
    UiDateComponent,
    UiEmptyStateComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Branch Analytics</h1>
        <p>Compare how your branches are doing</p>
      </div>
      <div class="phead__actions">
        <app-ui-button (click)="exportComparison()" [disabled]="isLoading()"
          >Export CSV</app-ui-button
        >
      </div>
    </div>

    <section class="card ba-toolbar">
      <div class="ba-range">
        <label class="sr" for="ba-range">Date range preset</label>
        <app-ui-select
          id="ba-range"
          [options]="rangeOptions"
          [value]="selectedRange()"
          (valueChange)="setRange($event)"
        />
      </div>
      <div class="ba-dates">
        <label class="sr" for="ba-from">From date</label>
        <app-ui-date id="ba-from" [value]="dateFrom()" (valueChange)="onDateFrom($event)" />
        <span class="muted">to</span>
        <label class="sr" for="ba-to">To date</label>
        <app-ui-date id="ba-to" [value]="dateTo()" (valueChange)="onDateTo($event)" />
      </div>
    </section>

    @if (loadError(); as message) {
      <app-ui-alert class="ba-alert" tone="bad" title="Could not load your branches' figures">
        {{ message }}
        <app-ui-button alertAction variant="secondary" size="sm" icon="refresh" (click)="loadAll()"
          >Try Again</app-ui-button
        >
      </app-ui-alert>
    }

    @if (isLoading()) {
      <div class="ba-skeletons" aria-busy="true">
        <app-ui-skeleton height="96px" />
        <app-ui-skeleton height="260px" />
      </div>
    } @else {
      <div class="kpis">
        <article class="kpi kpi--1">
          <span class="kpi__label">Total sales (all branches)</span>
          <strong class="kpi__value num">
            <app-money [kobo]="totalRevenueAll()" />
          </strong>
        </article>
        <article class="kpi kpi--2">
          <span class="kpi__label">Paid bills</span>
          <strong class="kpi__value num">{{ totalOrdersAll().toLocaleString() }}</strong>
        </article>
        <article class="kpi kpi--3">
          <span class="kpi__label">Average bill</span>
          <strong class="kpi__value num">
            <app-money [kobo]="weightedAvgTicket()" />
          </strong>
        </article>
        <article class="kpi kpi--4">
          <span class="kpi__label">Branches</span>
          <strong class="kpi__value num">{{ branchKPIs().length }}</strong>
        </article>
      </div>

      <section class="card ba-section">
        <h2>Branch by branch</h2>
        @if (branchKPIs().length === 0) {
          <app-ui-empty-state icon="clock" title="No branch data available for this period" />
        } @else {
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Branch</th>
                  <th>Sales</th>
                  <th>Paid bills</th>
                  <th>Average bill</th>
                  <th>Time per table</th>
                  <th>Tables in use now</th>
                  <th>Open tabs now</th>
                </tr>
              </thead>
              <tbody>
                @for (kpi of branchKPIs(); track kpi.branchId) {
                  <tr>
                    <td>
                      <app-ui-badge [tone]="rankTone(kpi.rank || 0)">
                        #{{ kpi.rank }}
                      </app-ui-badge>
                    </td>
                    <td>
                      <strong>{{ kpi.branchName }}</strong>
                    </td>
                    <td class="num">
                      <app-money [kobo]="kpi.totalRevenue" />
                    </td>
                    <td class="num">{{ kpi.totalOrders.toLocaleString() }}</td>
                    <td class="num">
                      <app-money [kobo]="kpi.avgTicket" />
                    </td>
                    <td class="num">{{ kpi.tableVelocity }} min</td>
                    <td class="num">{{ kpi.activeTables }}</td>
                    <td class="num">{{ kpi.openTabs }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      @if (comparisonMetrics().length > 0) {
        <section class="ba-section">
          <h2 class="ba-heading">Side by side</h2>
          <div class="metrics-grid">
            @for (metric of comparisonMetrics(); track metric.label) {
              <article class="card metric-card">
                <h3>{{ metric.label }}</h3>
                <div class="metric-bars">
                  @for (b of metric.branches; track b.branchId) {
                    <div class="metric-bar">
                      <div class="bar-header">
                        <span>{{ b.branchName }}</span>
                        <strong class="num">
                          @if (metric.unit === 'currency') {
                            <app-money [kobo]="b.value" />
                          } @else if (metric.unit === 'minutes') {
                            {{ b.value }} min
                          } @else {
                            {{ b.value.toLocaleString() }}
                          }
                        </strong>
                      </div>
                      <div class="bar-track" aria-hidden="true">
                        <div class="bar-fill" [style.width.%]="getBarWidth(metric, b)"></div>
                      </div>
                    </div>
                  }
                </div>
              </article>
            }
          </div>
        </section>
      }

      @if (revenueTrends().length > 0) {
        <section class="card ba-section">
          <h2>Sales by day</h2>
          <app-ui-chart
            type="line"
            height="260px"
            ariaLabel="Sales by day for each branch"
            [labels]="trendLabels()"
            [datasets]="trendDatasets()"
          />
        </section>
      }

      <section class="ba-section">
        <h2 class="ba-heading">Highlights</h2>
        <div class="insights-grid">
          @if (topBranch()) {
            <article class="card insight-card">
              <span class="muted">Highest sales</span>
              <strong>{{ topBranch()!.branchName }}</strong>
              <p class="num muted">
                Sales: <app-money [kobo]="topBranch()!.totalRevenue" /> ({{
                  topBranch()!.totalOrders
                }}
                paid bills)
              </p>
            </article>
          }
          @if (bottomBranch() && branchKPIs().length > 1) {
            <article class="card insight-card">
              <span class="muted">Lowest sales</span>
              <strong>{{ bottomBranch()!.branchName }}</strong>
              <p class="num muted">
                Sales: <app-money [kobo]="bottomBranch()!.totalRevenue" /> — {{ gapPercentage() }}%
                below the top branch
              </p>
            </article>
          }
          <article class="card insight-card">
            <span class="muted">Quickest tables</span>
            <strong>{{ fastestTurnover()?.branchName || '—' }}</strong>
            <p class="num muted">{{ fastestTurnover()?.tableVelocity || 0 }} min avg</p>
          </article>
          <article class="card insight-card">
            <span class="muted">Highest average bill</span>
            <strong>{{ highestAvgTicket()?.branchName || '—' }}</strong>
            <p class="num muted">
              <app-money [kobo]="highestAvgTicket()?.avgTicket || 0" />
            </p>
          </article>
        </div>
      </section>
    }
  `,
  styles: `
    .ba-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .ba-range {
      min-width: 170px;
    }
    .ba-dates {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .ba-skeletons {
      display: grid;
      gap: 14px;
    }
    .ba-alert {
      margin-bottom: 14px;
    }
    .kpi--1 .kpi__value {
      color: var(--accent-text);
    }
    .ba-section {
      margin-top: 16px;
    }
    .ba-section.card {
      overflow: hidden;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    .ba-section h2,
    .ba-heading {
      margin: 0 0 12px;
      font-size: var(--fs-lg);
      letter-spacing: -0.01em;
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
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--gap);
    }
    .metric-card {
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .metric-card h3 {
      margin: 0 0 12px;
      font-size: var(--fs-md);
      color: var(--accent-text);
    }
    .metric-bars {
      display: grid;
      gap: 10px;
    }
    .bar-header {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      font-size: var(--fs-sm);
      margin-bottom: 4px;
    }
    .bar-track {
      height: 6px;
      border-radius: var(--r-full);
      background: var(--line);
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      border-radius: var(--r-full);
      background: var(--accent);
    }
    .insights-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--gap);
    }
    .insight-card {
      display: grid;
      gap: 4px;
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .insight-card strong {
      font-size: var(--fs-lg);
      letter-spacing: -0.01em;
    }
    .insight-card p {
      margin: 0;
      font-size: var(--fs-sm);
    }
    @media (max-width: 1024px) {
      .metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .insights-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 640px) {
      .metrics-grid,
      .insights-grid,
      .ba-toolbar,
      .ba-dates {
        grid-template-columns: 1fr;
        width: 100%;
      }
    }
  `,
})
export class BranchAnalyticsComponent implements OnInit {
  private readonly branchesApi = inject(BranchesApiService);
  private readonly currency = inject(CurrencyContextService);

  readonly rangeOptions = RANGE_OPTIONS;
  readonly branchKPIs = signal<BranchKPI[]>([]);
  readonly comparisonMetrics = signal<ComparisonMetric[]>([]);
  readonly revenueTrends = signal<readonly RevenueTrendPoint[]>([]);

  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  /** Only the newest request may fill the page when dates change quickly. */
  private latestRequest = 0;
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly selectedRange = signal<string>('monthly');

  readonly totalRevenueAll = computed(() =>
    this.branchKPIs().reduce((sum, k) => sum + k.totalRevenue, 0),
  );
  readonly totalOrdersAll = computed(() =>
    this.branchKPIs().reduce((sum, k) => sum + k.totalOrders, 0),
  );
  readonly weightedAvgTicket = computed(() => {
    const totalRev = this.totalRevenueAll();
    const totalOrd = this.totalOrdersAll();
    return totalOrd > 0 ? totalRev / totalOrd : 0;
  });
  readonly topBranch = computed(() => this.branchKPIs()[0] || null);
  readonly bottomBranch = computed(() => {
    const kpis = this.branchKPIs();
    return kpis.length > 1 ? kpis[kpis.length - 1] : null;
  });
  readonly fastestTurnover = computed(() => {
    // 0 means no table was used, not a very quick one.
    const kpis = this.branchKPIs()
      .filter((k) => k.tableVelocity > 0)
      .sort((a, b) => a.tableVelocity - b.tableVelocity);
    return kpis[0] || null;
  });
  readonly highestAvgTicket = computed(() => {
    const kpis = [...this.branchKPIs()].sort((a, b) => b.avgTicket - a.avgTicket);
    return kpis[0] || null;
  });
  readonly gapPercentage = computed(() => {
    const top = this.topBranch();
    const bottom = this.bottomBranch();
    if (!top || !bottom || top.totalRevenue === 0) return 0;
    return Math.round((1 - bottom.totalRevenue / top.totalRevenue) * 100);
  });

  readonly trendLabels = computed(() => this.revenueTrends().map((t) => t.date));
  readonly trendDatasets = computed<readonly UiChartDataset[]>(() => {
    const trends = this.revenueTrends();
    return this.branchKPIs().map((branch, idx) => ({
      label: branch.branchName,
      data: trends.map((t) => {
        const match = t.branches.find((b) => b.branchId === branch.branchId);
        return (match?.revenue || 0) / 100;
      }),
      colorToken: CHART_COLOR_TOKENS[idx % CHART_COLOR_TOKENS.length],
      tension: 0.3,
    }));
  });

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
    this.loadAll();
  }

  onDateTo(value: string): void {
    this.dateTo.set(value);
    this.loadAll();
  }

  loadAll(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    const request = ++this.latestRequest;
    this.branchesApi
      .getBusinessKPIs(this.dateFrom() || undefined, this.dateTo() || undefined)
      .subscribe({
        next: (data) => {
          if (request !== this.latestRequest) return;
          const kpis = [...(data?.branchComparison ?? [])].sort(
            (a, b) => b.totalRevenue - a.totalRevenue,
          );
          this.branchKPIs.set(kpis.map((kpi, index) => ({ ...kpi, rank: index + 1 })));
          this.buildComparisonMetrics(this.branchKPIs());
          this.revenueTrends.set(data?.trends ?? []);
          this.isLoading.set(false);
        },
        error: (err: unknown) => {
          if (request !== this.latestRequest) return;
          this.loadError.set(showApiErrorToast(err, 'The server did not respond.'));
          this.branchKPIs.set([]);
          this.comparisonMetrics.set([]);
          this.revenueTrends.set([]);
          this.isLoading.set(false);
        },
      });
  }

  rankTone(rank: number): 'good' | 'info' | 'warn' | 'neutral' {
    if (rank === 1) return 'good';
    if (rank === 2) return 'info';
    if (rank === 3) return 'warn';
    return 'neutral';
  }

  getBarWidth(metric: ComparisonMetric, branch: { value: number }): number {
    const values = metric.branches.map((b) => b.value);
    const max = Math.max(...values, 1);
    return (branch.value / max) * 100;
  }

  exportComparison(): void {
    const headers = [
      'Branch',
      'Sales',
      'Paid bills',
      'Average bill',
      'Minutes per table',
      'Tables in use now',
      'Open tabs now',
    ];
    const rows = this.branchKPIs().map((k) => [
      k.branchName,
      this.currency.formatKobo(k.totalRevenue),
      k.totalOrders.toLocaleString(),
      this.currency.formatKobo(k.avgTicket),
      k.tableVelocity.toString(),
      k.activeTables.toString(),
      k.openTabs.toString(),
    ]);
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
    downloadCsv(`branch-comparison-${this.dateFrom()}_to_${this.dateTo()}.csv`, csv);
  }

  private buildComparisonMetrics(kpis: BranchKPI[]): void {
    this.comparisonMetrics.set([
      {
        label: 'Sales',
        unit: 'currency',
        branches: kpis.map((k, i) => ({
          branchId: k.branchId,
          branchName: k.branchName,
          value: k.totalRevenue,
          rank: i + 1,
        })),
      },
      {
        label: 'Paid bills',
        unit: 'number',
        branches: kpis.map((k, i) => ({
          branchId: k.branchId,
          branchName: k.branchName,
          value: k.totalOrders,
          rank: i + 1,
        })),
      },
      {
        label: 'Average bill',
        unit: 'currency',
        branches: kpis.map((k, i) => ({
          branchId: k.branchId,
          branchName: k.branchName,
          value: k.avgTicket,
          rank: i + 1,
        })),
      },
      {
        label: 'Time per table',
        unit: 'minutes',
        branches: kpis.map((k, i) => ({
          branchId: k.branchId,
          branchName: k.branchName,
          value: k.tableVelocity,
          rank: i + 1,
        })),
      },
      {
        label: 'Tables in use now',
        unit: 'number',
        branches: kpis.map((k, i) => ({
          branchId: k.branchId,
          branchName: k.branchName,
          value: k.activeTables,
          rank: i + 1,
        })),
      },
      {
        label: 'Open tabs now',
        unit: 'number',
        branches: kpis.map((k, i) => ({
          branchId: k.branchId,
          branchName: k.branchName,
          value: k.openTabs,
          rank: i + 1,
        })),
      },
    ]);
  }
}
