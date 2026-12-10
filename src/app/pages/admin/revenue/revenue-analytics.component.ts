import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  AdminApiService,
  AdminRevenue,
  AdminRevenueSeries,
  AdminStats,
  showApiErrorToast,
} from '@ombria/shared';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiChartComponent, UiChartDataset } from '../../../ui/chart.component';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { MoneyComponent } from '../../../ui/money.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

interface MrrCurrencyEntry {
  readonly currency: string;
  readonly amount: number;
}

@Component({
  selector: 'app-admin-revenue',
  imports: [
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiChartComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Revenue &amp; Analytics</h1>
        <p>Platform-wide financials: lifetime revenue, subscription health, and growth metrics.</p>
      </div>
      <div class="phead__actions">
        <app-ui-button
          variant="secondary"
          (click)="load()"
          [disabled]="isLoading()"
          [loading]="isLoading()"
        >
          Refresh
        </app-ui-button>
      </div>
    </div>

    @if (isLoading() && !stats()) {
      <div class="rev-skeletons" aria-busy="true">
        <app-ui-skeleton height="110px" />
        <app-ui-skeleton height="240px" />
      </div>
    } @else if (stats()) {
      <div class="kpis">
        <article class="kpi kpi--1">
          <span class="kpi__label">Lifetime Revenue</span>
          <strong class="kpi__value num">
            <app-money [kobo]="stats()!.totalRevenueKobo || 0" />
          </strong>
          <small class="kpi__sub muted">{{ stats()!.totalBusinesses ?? 0 }} businesses</small>
        </article>

        <article class="kpi kpi--2">
          <span class="kpi__label">Active Businesses</span>
          <strong class="kpi__value num">{{ stats()!.activeBusinesses ?? 0 }}</strong>
          <small class="kpi__sub muted">
            {{ (stats()!.totalBusinesses || 0) - (stats()!.activeBusinesses || 0) }} inactive
          </small>
        </article>

        <article class="kpi kpi--3">
          <span class="kpi__label">Subscribers (Active + Trialing)</span>
          <strong class="kpi__value num">
            {{ (stats()!.subscriptionActive || 0) + (stats()!.subscriptionTrialing || 0) }}
          </strong>
          <small class="kpi__sub muted">{{ stats()!.subscriptionPastDue || 0 }} past due</small>
        </article>

        <article class="kpi kpi--4">
          <span class="kpi__label">New Businesses (30d)</span>
          <strong class="kpi__value num">{{ stats()!.newBusinessesThisMonth ?? 0 }}</strong>
          <small class="kpi__sub muted">{{ stats()!.totalBranches ?? 0 }} branches</small>
        </article>

        @if (revenue()) {
          <article class="kpi">
            <span class="kpi__label">MRR (Active + Trialing)</span>
            <strong class="kpi__value num rev-mrr">
              @if (mrrByCurrency().length === 0) {
                —
              } @else {
                @for (m of mrrByCurrency(); track m.currency; let last = $last) {
                  <span>
                    <app-money [kobo]="m.amount" [currency]="m.currency" />
                    {{ m.currency }}
                  </span>
                  @if (!last) {
                    <span class="muted"> · </span>
                  }
                }
              }
            </strong>
            <small class="kpi__sub muted">
              {{ revenue()!.recurringSubscribers || 0 }} paying branches
            </small>
          </article>
        }
      </div>

      @if (monthlyRevenueSeries().length > 0) {
        <section class="card rev-section">
          <h2>Monthly Revenue (last 12 months)</h2>
          <app-ui-chart
            type="bar"
            height="240px"
            ariaLabel="Monthly platform revenue"
            [labels]="monthlyRevenueLabels()"
            [datasets]="monthlyRevenueDatasets()"
          />
          <div class="rev-month-list">
            @for (pt of monthlyRevenueSeries(); track pt.month) {
              <div class="rev-month-row">
                <span>{{ pt.month }}</span>
                <strong class="num"><app-money [kobo]="pt.revenueKobo || 0" /></strong>
              </div>
            }
          </div>
        </section>
      }

      <section class="card rev-section">
        <h2>Subscription Status</h2>
        <div class="rev-status-grid">
          @for (s of statusItems(); track s.label) {
            <div class="rev-status-pill">
              <app-ui-badge [tone]="s.tone">{{ s.label }}</app-ui-badge>
              <strong class="num">{{ s.count }}</strong>
            </div>
          }
        </div>
      </section>

      @if (planItems().length > 0) {
        <section class="card rev-section">
          <h2>Subscriptions by Plan</h2>
          <app-ui-chart
            type="bar"
            height="220px"
            ariaLabel="Subscriptions by plan"
            [labels]="planChartLabels()"
            [datasets]="planChartDatasets()"
          />
        </section>
      }

      @if (stats()!.recentBusinesses?.length) {
        <section class="card rev-section">
          <h2>Recent Businesses</h2>
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Type</th>
                  <th>Plan</th>
                  <th>Created</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (b of recentBusinesses(); track b.id) {
                  <tr>
                    <td>
                      <div class="rev-biz">
                        <strong>{{ b.name }}</strong>
                        <small class="muted num">{{ b.email }}</small>
                      </div>
                    </td>
                    <td>{{ b.type }}</td>
                    <td>{{ b.subscription_plan }}</td>
                    <td class="num muted">{{ formatDate(b.created_at) }}</td>
                    <td>
                      <app-ui-badge [tone]="b.is_active ? 'good' : 'bad'">
                        {{ b.is_active ? 'Active' : 'Inactive' }}
                      </app-ui-badge>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <p class="rev-note muted">
        Data is a point-in-time aggregate from the platform database. Numbers are not real-time.
      </p>
    } @else {
      <section class="card">
        <app-ui-empty-state icon="info" title="No platform analytics available" />
      </section>
    }
  `,
  styles: `
    .rev-skeletons {
      display: grid;
      gap: 14px;
    }
    .rev-mrr {
      font-size: var(--fs-lg);
      line-height: 1.3;
    }
    .rev-section {
      margin-top: 16px;
    }
    .rev-section h2 {
      margin: 0 0 12px;
      font-size: var(--fs-lg);
    }
    .rev-month-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 8px;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .rev-month-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      border-radius: var(--r-sm);
      background: var(--well);
      font-size: var(--fs-sm);
    }
    .rev-status-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .rev-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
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
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    th {
      color: var(--muted);
      font-weight: 600;
    }
    .rev-biz {
      display: grid;
      gap: 2px;
    }
    .rev-note {
      margin: 16px 0 0;
      font-size: var(--fs-sm);
    }
  `,
})
export class RevenueAnalyticsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly toasts = inject(ToastService);

  readonly stats = signal<AdminStats | null>(null);
  readonly revenue = signal<AdminRevenue | null>(null);
  readonly isLoading = signal(false);
  readonly isRevenueLoading = signal(false);

  readonly statusItems = computed(() => {
    const s = this.stats();
    if (!s) return [];
    return [
      { label: 'Active', count: s.subscriptionActive || 0, tone: 'good' as const },
      { label: 'Trialing', count: s.subscriptionTrialing || 0, tone: 'info' as const },
      { label: 'Past Due', count: s.subscriptionPastDue || 0, tone: 'warn' as const },
      { label: 'Expired', count: s.subscriptionExpired || 0, tone: 'warn' as const },
      { label: 'Canceled', count: s.subscriptionCanceled || 0, tone: 'bad' as const },
    ];
  });

  readonly planItems = computed(() => {
    const items = this.stats()?.subscriptionBreakdown || [];
    const total = items.reduce((sum, i) => sum + (i.count || 0), 0) || 1;
    return items
      .map((i) => ({
        plan: i.plan || 'free_trial',
        count: i.count || 0,
        pct: Math.round(((i.count || 0) / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  });

  readonly mrrByCurrency = computed<readonly MrrCurrencyEntry[]>(() => {
    const mrr = this.revenue()?.mrr || {};
    return Object.keys(mrr).map((c) => ({
      currency: c,
      amount: mrr[c],
    }));
  });

  readonly monthlyRevenueSeries = computed<readonly AdminRevenueSeries[]>(
    () => this.revenue()?.monthlyRevenue || [],
  );

  readonly monthlyRevenueLabels = computed(() => this.monthlyRevenueSeries().map((pt) => pt.month));

  readonly monthlyRevenueDatasets = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Revenue',
      data: this.monthlyRevenueSeries().map((pt) => (pt.revenueKobo || 0) / 100),
      colorToken: '--c1',
    },
  ]);

  readonly planChartLabels = computed(() => this.planItems().map((p) => p.plan));
  readonly planChartDatasets = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Businesses',
      data: this.planItems().map((p) => p.count),
      colorToken: '--c2',
    },
  ]);

  readonly recentBusinesses = computed(() => (this.stats()?.recentBusinesses ?? []).slice(0, 8));

  ngOnInit(): void {
    this.load();
    this.loadRevenue();
  }

  load(): void {
    this.isLoading.set(true);
    this.adminApi.getStats().subscribe({
      next: (s) => {
        this.stats.set(s);
        this.isLoading.set(false);
      },
      error: (err: { message?: string }) => {
        this.isLoading.set(false);
        this.toasts.toast(err?.message || 'Load Failed', { warn: true });
      },
    });
  }

  loadRevenue(): void {
    this.isRevenueLoading.set(true);
    this.adminApi.getRevenue(12).subscribe({
      next: (r) => {
        this.revenue.set(r);
        this.isRevenueLoading.set(false);
      },
      error: (err: unknown) => {
        this.isRevenueLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not load revenue data.'), { warn: true });
      },
    });
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString();
  }
}
