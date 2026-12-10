import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  BranchesApiService,
  DashboardStats,
  PeakHoursEntry,
  ReportsApiService,
  Shift,
  ShiftsApiService,
  Tab,
  TabsApiService,
  WaiterPerformance,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, catchError, forkJoin, of } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { ToastService } from '../../core/toast.service';
import { BadgeTone, UiBadgeComponent } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiChartComponent, UiChartDataset } from '../../ui/chart.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

export interface PremiumEventItem {
  readonly id: string;
  readonly tx: string;
  readonly status: 'Paid' | 'Void' | 'Pending';
  readonly tone: BadgeTone;
  readonly tableLabel: string;
  readonly totalKobo: number;
  readonly time: string;
}

export interface StaffAvatarItem {
  readonly initial: string;
  readonly colorToken: string;
  readonly isMore: boolean;
}

const AVATAR_TOKENS = ['--accent', '--c2', '--c3', '--c4', '--c5'] as const;

@Component({
  selector: 'app-premium-dashboard',
  imports: [
    UiAlertComponent,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiChartComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="premium-dash">
      <header class="dash-header">
        <div>
          <h1>{{ businessName() }} Admin</h1>
          <p class="muted">Visionary Hospitality Management &amp; Analytics</p>
        </div>
        <div class="header-actions">
          <div class="status-badge">
            <span class="status-dot" [class.is-active]="systemTag() === 'SYSTEM_ACTIVE'"></span>
            <span>{{ systemStatus() }}</span>
          </div>
          <app-ui-button variant="primary" type="button">New Order</app-ui-button>
        </div>
      </header>

      @if (dataUnavailable()) {
        <app-ui-alert tone="bad" title="Live metrics are unavailable">
          The dashboard could not load its figures. Check your connection and try again.
          <app-ui-button
            alertAction
            variant="secondary"
            size="sm"
            icon="refresh"
            [loading]="isLoading()"
            (click)="loadData()"
            >Try Again</app-ui-button
          >
        </app-ui-alert>
      }

      @if (isLoading()) {
        <section class="bento-grid" aria-busy="true">
          @for (item of [0, 1, 2]; track item) {
            <div class="card bento-card">
              <app-ui-skeleton height="120px" />
            </div>
          }
        </section>
      } @else {
        <section class="bento-grid">
          <article class="card bento-card card-revenue">
            <div class="card-top">
              <span class="card-label">Total Revenue</span>
              <div class="revenue-row">
                <strong class="revenue-amount num">
                  <app-money [kobo]="totalRevenueKobo()" />
                </strong>
                <span class="revenue-growth">{{ revenueGrowth() }}</span>
              </div>
            </div>
            @if (peakHours().length > 0) {
              <div class="sparkline">
                <app-ui-chart
                  type="line"
                  height="72px"
                  ariaLabel="Order volume trend"
                  [showAxes]="false"
                  [labels]="chartLabels()"
                  [datasets]="sparklineDataset()"
                />
              </div>
            }
          </article>

          <article class="card bento-card card-staff">
            <span class="card-label">Staff Online</span>
            <div class="staff-ring">
              <span class="staff-count num">{{ staffOnline() }}</span>
            </div>
            <p class="card-subtext muted">Active Floor Crew</p>
          </article>

          <article class="card bento-card card-turnaround">
            <span class="card-label">Avg Turnaround</span>
            <div class="turnaround-ring">
              <svg viewBox="0 0 96 96" class="ring-svg" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="transparent"
                  stroke="var(--line)"
                  stroke-width="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="transparent"
                  stroke="var(--accent)"
                  stroke-width="8"
                  stroke-dasharray="251.2"
                  [attr.stroke-dashoffset]="251.2 - (251.2 * turnaroundPercent()) / 100"
                  class="ring-progress"
                />
              </svg>
              <div class="ring-center">
                <span class="turnaround-value num">{{ avgTurnaround() }}m</span>
              </div>
            </div>
            <p class="card-subtext muted">Target: {{ targetTurnaround() }}m</p>
          </article>

          <article class="card bento-card card-health">
            <div class="health-header">
              <div>
                <h2>Operational Health</h2>
                <p class="muted">Real-time load and service efficiency metrics across all zones.</p>
              </div>
              <div class="health-tags">
                <app-ui-badge tone="info">{{ zoneTag() }}</app-ui-badge>
                <app-ui-badge tone="neutral">{{ systemTag() }}</app-ui-badge>
              </div>
            </div>

            @if (peakHours().length === 0) {
              <app-ui-empty-state
                icon="clock"
                title="No telemetry points"
                message="Peak hour telemetry will appear once orders are recorded."
              />
            } @else {
              <app-ui-chart
                type="line"
                height="240px"
                ariaLabel="Operational health metrics"
                [showLegend]="true"
                [labels]="chartLabels()"
                [datasets]="healthDatasets()"
              />
            }
          </article>

          <article class="card bento-card card-events">
            <h2>Recent Events</h2>
            @if (recentEvents().length === 0) {
              <app-ui-empty-state
                title="No recent events"
                message="Recent tab activity will appear here."
              />
            } @else {
              <div class="events-list">
                @for (evt of recentEvents(); track evt.id) {
                  <div class="event-item">
                    <div class="event-header">
                      <span class="event-tx num">{{ evt.tx }}</span>
                      <app-ui-badge [tone]="evt.tone">{{ evt.status }}</app-ui-badge>
                    </div>
                    <p class="event-desc">
                      {{ evt.tableLabel }} - <app-money [kobo]="evt.totalKobo" />
                    </p>
                    <p class="event-time num">{{ evt.time }}</p>
                  </div>
                }
              </div>
            }
            <app-ui-button variant="secondary" type="button">View All History</app-ui-button>
          </article>
        </section>

        <section class="card staff-bar">
          <div class="staff-avatars">
            <div class="avatar-stack">
              @for (av of staffAvatars(); track $index) {
                @if (av.isMore) {
                  <div class="avatar-item avatar-item--more">{{ av.initial }}</div>
                } @else {
                  <div class="avatar-item" [style.background]="'var(' + av.colorToken + ')'">
                    {{ av.initial }}
                  </div>
                }
              }
            </div>
            <div class="staff-info">
              <strong>Premium Support</strong>
              <span class="muted">Concierge line available 24/7</span>
            </div>
          </div>
          <div class="staff-actions">
            <app-ui-button variant="secondary" type="button">Get Help</app-ui-button>
            <app-ui-button variant="primary" type="button">Export Report</app-ui-button>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .premium-dash {
      display: grid;
      gap: 20px;
    }
    .dash-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 16px;
    }
    .dash-header h1,
    .dash-header p,
    .health-header h2,
    .health-header p,
    .card-events h2,
    .card-subtext {
      margin: 0;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-radius: var(--r-full);
      border: 1px solid var(--line);
      background: var(--well);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: var(--r-full);
      background: var(--muted);
    }
    .status-dot.is-active {
      background: var(--good);
    }
    .bento-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
    }
    @media (max-width: 1024px) {
      .bento-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 640px) {
      .bento-grid {
        grid-template-columns: 1fr;
      }
    }
    .bento-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .card-label {
      font-size: var(--fs-xs);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--muted);
    }
    .card-revenue {
      grid-column: span 2;
      justify-content: space-between;
    }
    @media (max-width: 640px) {
      .card-revenue {
        grid-column: span 1;
      }
    }
    .revenue-row {
      display: flex;
      align-items: baseline;
      gap: 10px;
      margin-top: 6px;
    }
    .revenue-amount {
      font-size: var(--fs-2xl);
      font-weight: 700;
    }
    .revenue-growth {
      font-size: var(--fs-md);
      font-weight: 700;
      color: var(--accent);
    }
    .card-staff,
    .card-turnaround {
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .staff-ring {
      width: 76px;
      height: 76px;
      border-radius: var(--r-full);
      border: 2px solid var(--accent);
      background: var(--accent-soft);
      display: grid;
      place-items: center;
    }
    .staff-count {
      font-size: var(--fs-2xl);
      font-weight: 700;
      color: var(--accent);
    }
    .turnaround-ring {
      position: relative;
      width: 88px;
      height: 88px;
    }
    .ring-svg {
      width: 100%;
      height: 100%;
      transform: rotate(-90deg);
    }
    .ring-progress {
      stroke-linecap: round;
    }
    .ring-center {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
    }
    .turnaround-value {
      font-size: var(--fs-lg);
      font-weight: 700;
    }
    .card-health {
      grid-column: span 3;
    }
    .card-events {
      grid-column: span 1;
    }
    @media (max-width: 1024px) {
      .card-health,
      .card-events {
        grid-column: span 2;
      }
    }
    @media (max-width: 640px) {
      .card-health,
      .card-events {
        grid-column: span 1;
      }
    }
    .health-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 12px;
    }
    .health-tags {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .events-list {
      flex: 1;
      display: grid;
      gap: 14px;
    }
    .event-item {
      border-left: 2px solid var(--line);
      padding-left: 12px;
    }
    .event-item:first-child {
      border-left-color: var(--accent);
    }
    .event-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .event-tx {
      font-family: monospace;
      font-size: var(--fs-xs);
      font-weight: 700;
    }
    .event-desc {
      margin: 4px 0 2px;
      font-size: var(--fs-sm);
    }
    .event-time {
      margin: 0;
      font-size: var(--fs-xs);
      color: var(--muted);
    }
    .staff-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    .staff-avatars {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .avatar-stack {
      display: flex;
    }
    .avatar-item {
      width: 36px;
      height: 36px;
      border-radius: var(--r-full);
      display: grid;
      place-items: center;
      color: var(--accent-ink);
      font-size: var(--fs-sm);
      font-weight: 700;
      margin-left: -10px;
      border: 2px solid var(--card);
    }
    .avatar-item:first-child {
      margin-left: 0;
    }
    .avatar-item--more {
      background: var(--accent-soft);
      color: var(--accent);
      font-size: var(--fs-xs);
    }
    .staff-info {
      display: grid;
      gap: 2px;
    }
    .staff-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
  `,
})
export class PremiumDashboardComponent implements OnInit {
  private readonly branchesApi = inject(BranchesApiService);
  private readonly reportsApi = inject(ReportsApiService);
  private readonly tabsApi = inject(TabsApiService);
  private readonly shiftsApi = inject(ShiftsApiService);
  private readonly toasts = inject(ToastService);

  readonly businessName = signal('ServeIQ');
  readonly totalRevenueKobo = signal(0);
  readonly revenueGrowth = signal('—');
  readonly staffOnline = signal(0);
  readonly avgTurnaround = signal(0);
  readonly targetTurnaround = signal(45);
  readonly turnaroundPercent = signal(0);
  readonly systemStatus = signal('Offline');
  readonly zoneTag = signal('SYSTEM_IDLE');
  readonly systemTag = signal('LOADING');
  readonly recentEvents = signal<PremiumEventItem[]>([]);
  readonly staffAvatars = signal<StaffAvatarItem[]>([]);
  readonly peakHours = signal<PeakHoursEntry[]>([]);
  readonly isLoading = signal(true);
  readonly dataUnavailable = signal(false);

  readonly chartLabels = computed(() => this.peakHours().map((d) => `${d.hour}:00`));

  readonly sparklineDataset = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Orders',
      data: this.peakHours().map((d) => d.orderCount),
      colorToken: '--accent',
      fill: false,
      tension: 0.35,
    },
  ]);

  readonly healthDatasets = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Revenue Load',
      data: this.peakHours().map((d) => Math.round(d.revenueKobo / 100000)),
      colorToken: '--accent',
      fill: true,
      tension: 0.35,
    },
    {
      label: 'Order Load',
      data: this.peakHours().map((d) => d.orderCount * 5),
      colorToken: '--c2',
      fill: true,
      tension: 0.35,
    },
  ]);

  ngOnInit(): void {
    this.businessName.set(localStorage.getItem('businessName') || 'ServeIQ');
    this.loadData();
  }

  protected loadData(): void {
    const today = new Date().toISOString().split('T')[0];
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const from = thirtyDaysAgo.toISOString().split('T')[0];

    // Each call keeps its fallback so the rest of the page still renders, but failures are
    // recorded and the first one is toasted once (#63).
    const failed: unknown[] = [];
    const orFallback = <T>(source: Observable<T>, fallback: T): Observable<T> =>
      source.pipe(
        catchError((err: unknown) => {
          failed.push(err);
          return of(fallback);
        }),
      );

    forkJoin({
      stats: orFallback<DashboardStats | null>(this.branchesApi.getStats(), null),
      peakHours: orFallback<PeakHoursEntry[]>(
        this.reportsApi.getPeakHours(undefined, from, today),
        [],
      ),
      peakEfficiency: orFallback(this.reportsApi.getPeakEfficiency(from, today), []),
      tabs: orFallback<Tab[]>(this.tabsApi.getAllTabsUnpaginated(), []),
      // A 404 means no shift is open, which is a normal state, not a failure.
      shift: this.shiftsApi.getCurrent().pipe(
        catchError((err: unknown) => {
          if ((err as { statusCode?: number } | null)?.statusCode !== 404) failed.push(err);
          return of(null);
        }),
      ),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: ({ stats, peakHours, peakEfficiency, tabs, shift }) => {
          if (failed.length) {
            this.toasts.toast(
              showApiErrorToast(failed[0], 'Some dashboard data could not be loaded.'),
              { warn: true },
            );
          }
          if (stats) this.updateFromStats(stats);
          if (peakHours.length) this.updateFromPeakHours(peakHours);
          if (peakEfficiency.length) this.updateFromEfficiency(peakEfficiency);
          if (tabs.length) this.updateFromTabs(tabs);
          if (shift) this.updateFromShift(shift);

          if (!stats && !peakHours.length && !tabs.length) {
            this.dataUnavailable.set(true);
          } else {
            this.dataUnavailable.set(false);
          }
        },
        error: () => this.dataUnavailable.set(true),
      });
  }

  private updateFromStats(stats: DashboardStats): void {
    this.totalRevenueKobo.set(stats.dailyRevenue || 0);

    const staff = stats.waiterPerformance || [];
    this.staffOnline.set(staff.length);

    const baseAvatars: StaffAvatarItem[] = staff.slice(0, 5).map((w: WaiterPerformance, idx) => ({
      initial: (w.waiter?.fullName || '?').charAt(0).toUpperCase(),
      colorToken: AVATAR_TOKENS[idx % AVATAR_TOKENS.length],
      isMore: false,
    }));

    if (staff.length > 5) {
      baseAvatars.push({
        initial: `+${staff.length - 5}`,
        colorToken: '',
        isMore: true,
      });
    }

    this.staffAvatars.set(baseAvatars);
  }

  private updateFromPeakHours(data: PeakHoursEntry[]): void {
    this.peakHours.set(data);
    this.zoneTag.set(data.some((d) => d.orderCount > 5) ? 'ZONE_ALPHA' : 'ZONE_BETA');
  }

  private updateFromEfficiency(
    data: { hour: number; totalCovers: number; avgDurationMinutes: number }[],
  ): void {
    const valid = data.filter((d) => d.avgDurationMinutes > 0);
    if (!valid.length) return;
    const avg = Math.round(valid.reduce((s, d) => s + d.avgDurationMinutes, 0) / valid.length);
    this.avgTurnaround.set(avg);
    const target = this.targetTurnaround();
    this.turnaroundPercent.set(target > 0 ? Math.min(Math.round((avg / target) * 100), 100) : 100);
  }

  private updateFromTabs(tabs: Tab[]): void {
    const recent = tabs
      .filter((t) => t.status !== 'voided')
      .sort(
        (a, b) =>
          new Date(b.closedAt || b.openedAt).getTime() -
          new Date(a.closedAt || a.openedAt).getTime(),
      )
      .slice(0, 4);

    this.recentEvents.set(
      recent.map((t) => {
        const paid = t.status === 'paid';
        const voided = t.status === 'voided';
        return {
          id: t.id,
          tx: `#${t.id.slice(0, 8).toUpperCase()}`,
          status: paid ? 'Paid' : voided ? 'Void' : 'Pending',
          tone: paid ? 'good' : voided ? 'bad' : 'warn',
          tableLabel: `Table ${t.tableId?.slice(0, 4) || '??'}`,
          totalKobo: this.calculateTabTotal(t),
          time:
            new Date(t.closedAt || t.openedAt).toISOString().replace('T', ' ').slice(0, 19) +
            ' UTC',
        };
      }),
    );
  }

  private updateFromShift(shift: Shift): void {
    if (shift.status === 'open') {
      const start = new Date(shift.openedAt);
      const h = start.getHours().toString().padStart(2, '0');
      const m = start.getMinutes().toString().padStart(2, '0');
      this.systemStatus.set(`Shift Open (${h}:${m} UTC)`);
      this.systemTag.set('SYSTEM_ACTIVE');
    } else {
      this.systemStatus.set('Offline');
      this.systemTag.set('SYSTEM_IDLE');
    }
  }

  private calculateTabTotal(tab: Tab): number {
    const items = tab.orderItems || [];
    return items.reduce((s, i) => s + (i.priceKobo || 0) * (i.quantity || 0), 0);
  }
}
