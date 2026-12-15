import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  BranchesApiService,
  DashboardStats,
  PeakEfficiencyEntry,
  PeakHoursEntry,
  ReportsApiService,
  Table,
  TableVelocityEntry,
  TablesApiService,
  User,
  UserApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { interval } from 'rxjs';
import { BranchContextService } from '../../core/branch-context.service';
import { PermissionService, formatRoleLabel } from '../../core/permission.service';
import { StaffCompetitionService } from '../../core/staff-competition.service';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiChartComponent, UiChartDataset } from '../../ui/chart.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { IconName, UiIconComponent } from '../../ui/icon.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-dashboard',
  imports: [
    UiAlertComponent,
    UiButtonComponent,
    DatePipe,
    RouterLink,
    MoneyComponent,
    UiBadgeComponent,
    UiChartComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Dashboard</h1>
        <p class="dash-greeting">
          Welcome back, <b class="dash-name">{{ greetingName() }}</b>!
          <span class="dash-role">{{ roleLabel() }}</span>
        </p>
        <p>
          Today at
          <strong>{{ branchName() || 'Dashboard' }}</strong>
        </p>
      </div>
      <div class="phead__actions">
        <a class="btn btn--sm" routerLink="/reports">View full report</a>
      </div>
    </div>

    @if (isLoading()) {
      <div class="kpis" aria-busy="true">
        @for (item of [0, 1, 2, 3]; track item) {
          <div class="kpi kpi--skeleton">
            <app-ui-skeleton width="96px" height="14px" />
            <app-ui-skeleton width="130px" height="28px" />
            <app-ui-skeleton width="70px" height="12px" />
          </div>
        }
      </div>
      <div class="dash-grid dash-grid--skeleton">
        <section class="card">
          <app-ui-skeleton width="160px" height="18px" />
          <app-ui-skeleton height="240px" />
        </section>
        <section class="card">
          <app-ui-skeleton width="140px" height="18px" />
          <app-ui-skeleton height="240px" />
        </section>
      </div>
    } @else {
      @if (errorMessage()) {
        <div class="dash-error" role="alert">
          <app-ui-icon name="alert" [size]="18" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <div class="kpis">
        <article class="kpi kpi--1">
          <div class="kpi__label">
            <app-ui-icon name="card" [size]="16" />
            <span>Today's Revenue</span>
          </div>
          <div class="kpi__value num">
            <app-money [kobo]="stats().realTimeSales" />
          </div>
          <div class="kpi__foot">
            <span>{{ stats().realTimeSales > 0 ? 'Today' : 'Sales' }}</span>
            @if (peakHours().length > 0) {
              <app-ui-chart
                type="line"
                [labels]="peakHourLabels()"
                [datasets]="sparklineDatasets()"
                [showAxes]="false"
                height="30px"
                class="kpi-spark"
                ariaLabel="Revenue trend"
              />
            }
          </div>
        </article>

        <article class="kpi kpi--2">
          <div class="kpi__label">
            <app-ui-icon name="grid" [size]="16" />
            <span>Active Tables</span>
          </div>
          <div class="kpi__value num">{{ activeTables() }}</div>
          <div class="kpi__foot">
            <span>of {{ totalTables() }} · {{ occupancyPercent() }}% busy</span>
          </div>
        </article>

        <article class="kpi kpi--3">
          <div class="kpi__label">
            <app-ui-icon name="clock" [size]="16" />
            <span>Open Tabs</span>
          </div>
          <div class="kpi__value num">{{ stats().openTabs }}</div>
          <div class="kpi__foot">
            <span>Current</span>
          </div>
        </article>

        <article class="kpi kpi--4">
          <div class="kpi__label">
            <app-ui-icon name="check" [size]="16" />
            <span>Tabs Completed</span>
          </div>
          <div class="kpi__value num">{{ stats().todayTabsCount }}</div>
          <div class="kpi__foot">
            <span>Today</span>
          </div>
        </article>
      </div>

      <div class="dash-trio">
        <section class="card">
          <div class="chead">
            <div class="chead__text">
              <h2>Today's sales</h2>
              <p>Sales so far and orders by hour</p>
            </div>
            @if (stats().realTimeSales > 0) {
              <app-ui-badge tone="good">Today</app-ui-badge>
            }
          </div>
          <div class="pulse-value num">
            <app-money [kobo]="stats().realTimeSales" />
          </div>
          @if (peakHours().length > 0) {
            <app-ui-chart
              type="line"
              [labels]="peakHourLabels()"
              [datasets]="sparklineDatasets()"
              [showAxes]="false"
              height="68px"
              ariaLabel="Revenue pulse sparkline"
            />
          }
        </section>

        <section class="card">
          <div class="chead">
            <div class="chead__text">
              <h2>Time per table</h2>
              <p>How long guests usually stay</p>
            </div>
            <app-ui-badge tone="info" [dot]="true">
              {{
                peakEfficiencyLabel() ? 'Busiest at ' + peakEfficiencyLabel() : 'No busy hour yet'
              }}
            </app-ui-badge>
          </div>
          <div class="metric-big num">
            {{ avgTableVelocity() }}
            <small>avg.</small>
          </div>
        </section>

        <section class="card">
          <div class="chead">
            <div class="chead__text">
              <h2>Staff with sales</h2>
              <p>Waiters who closed a table today</p>
            </div>
          </div>
          <div class="staff-row">
            <span class="metric-big num">{{ staffOnDuty() }}</span>
            <div class="avstack" aria-label="Active staff">
              @for (wp of waiterPerformance().slice(0, 2); track wp.waiter.id) {
                <span class="av" [title]="wp.waiter.fullName">
                  @if (wp.waiter.avatarUrl) {
                    <img [src]="wp.waiter.avatarUrl" [alt]="wp.waiter.fullName" />
                  } @else {
                    {{ getInitials(wp.waiter.fullName) }}
                  }
                </span>
              }
              @if (staffOnDuty() > 2) {
                <span class="av av--more">+{{ staffOnDuty() - 2 }}</span>
              }
            </div>
          </div>
        </section>
      </div>

      <div class="dash-grid">
        <div class="dash-main">
          <section class="card">
            <div class="chead">
              <div class="chead__text">
                <h2>Peak Hours</h2>
                <p>Orders by hour, from finished tabs</p>
              </div>
              <a class="linkbtn" routerLink="/reports">Full report</a>
            </div>
            @if (peakHours().length > 0) {
              <app-ui-chart
                type="bar"
                [labels]="peakHourLabels()"
                [datasets]="peakHourDatasets()"
                height="260px"
                ariaLabel="Peak hours order volume chart"
              />
            } @else {
              <app-ui-empty-state
                icon="clock"
                title="No busy hours yet"
                message="Orders by hour show here once tabs are paid."
              />
            }
          </section>

          <section class="card">
            <div class="chead">
              <div class="chead__text">
                <h2>Top waiters</h2>
                <p>Who sold the most today</p>
              </div>
            </div>
            <div class="dash-leaders">
              @for (entry of competition.entries().slice(0, 3); track entry.id) {
                <div class="dash-leader-row">
                  <span class="dash-leader-rank">#{{ entry.rank }}</span>
                  <span class="av av--sm" aria-hidden="true">
                    @if (entry.avatarUrl) {
                      <img [src]="entry.avatarUrl" [alt]="entry.name" />
                    } @else {
                      {{ getInitials(entry.name) }}
                    }
                  </span>
                  <span class="dash-leader-name">{{ entry.name }}</span>
                  <strong>{{ entry.value }}%</strong>
                </div>
              } @empty {
                <p class="muted">No waiter activity today.</p>
              }
            </div>
          </section>
        </div>

        <div class="dash-side">
          <section class="card">
            <div class="chead">
              <div class="chead__text">
                <h2>Recent Orders</h2>
                <p>Latest branch activity</p>
              </div>
              <a class="linkbtn" routerLink="/tables">View All Orders</a>
            </div>
            @if (recentOrders().length > 0) {
              <div class="order-list">
                @for (order of recentOrders().slice(0, 5); track $index) {
                  <a class="order-row" routerLink="/tables">
                    <div class="order-row__meta">
                      <strong>{{ order.menuItemName }}</strong>
                      <small>x{{ order.quantity }} · {{ order.createdAt | date: 'short' }}</small>
                    </div>
                    <strong class="num">
                      <app-money [kobo]="order.subtotalKobo" />
                    </strong>
                  </a>
                }
              </div>
            } @else {
              <app-ui-empty-state title="No orders yet today" />
            }
          </section>

          <section class="card">
            <div class="chead">
              <div class="chead__text">
                <h2>Needs Attention</h2>
                <p>Things to look at now</p>
              </div>
            </div>
            @if (needsAttention().length > 0) {
              <div class="attention-list">
                @for (item of needsAttention(); track item.label) {
                  <app-ui-alert [icon]="item.icon" [title]="item.label">
                    {{ item.sub }}
                    <app-ui-button alertAction variant="brand" size="sm" [routerLink]="item.route"
                      >View</app-ui-button
                    >
                  </app-ui-alert>
                }
              </div>
            } @else {
              <app-ui-empty-state
                icon="check"
                title="All clear"
                message="Nothing needs your attention."
              />
            }
          </section>
        </div>
      </div>
    }
  `,
  styles: `
    .phead h1 {
      color: var(--ink);
    }
    .phead p {
      color: var(--muted);
    }
    .kpi--skeleton {
      gap: 12px;
      justify-content: center;
    }
    .dash-error {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: var(--gap);
      padding: 12px 16px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--bad-soft);
      color: var(--bad);
      font-weight: 600;
    }
    .dash-trio {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--gap);
      margin-top: var(--gap);
    }
    .dash-grid {
      display: grid;
      grid-template-columns: 1.6fr 1fr;
      gap: var(--gap);
      margin-top: var(--gap);
      align-items: start;
    }
    .dash-grid--skeleton {
      margin-top: var(--gap);
    }
    .dash-main {
      display: grid;
      gap: var(--gap);
      align-content: start;
      min-width: 0;
    }
    .dash-side {
      display: grid;
      gap: var(--gap);
    }
    .pulse-value {
      font-size: var(--fs-3xl);
      font-weight: 700;
      margin-bottom: 10px;
      color: var(--ink);
    }
    .metric-big {
      font-size: var(--fs-4xl);
      font-weight: 700;
      color: var(--ink);
      display: inline-flex;
      align-items: baseline;
      gap: 6px;
    }
    .metric-big small {
      font-size: var(--fs-md);
      font-weight: 500;
      color: var(--muted);
    }
    .staff-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
    .dash-leaders {
      display: grid;
      gap: 8px;
      margin-top: 12px;
    }
    .dash-leader-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--line);
    }
    .dash-leader-row:last-child {
      border-bottom: 0;
      padding-bottom: 0;
    }
    .dash-leader-rank {
      font-size: var(--fs-xs);
      font-weight: 700;
      color: var(--brand);
      width: 24px;
    }
    .dash-leader-name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .avstack {
      display: flex;
      align-items: center;
    }
    .avstack .av {
      border: 2px solid var(--panel);
      margin-left: -8px;
    }
    .avstack .av:first-child {
      margin-left: 0;
    }
    .av--more {
      background: var(--card-3);
      color: var(--ink);
      font-size: var(--fs-2xs);
    }
    .order-list,
    .attention-list {
      display: grid;
      gap: 8px;
    }
    .order-row,
    .attention-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card-2);
    }
    .order-row:hover,
    .attention-row:hover {
      background: var(--card-3);
    }
    .order-row__meta,
    .attention-row > div {
      display: grid;
      gap: 2px;
      min-width: 0;
    }
    .order-row__meta strong,
    .attention-row strong {
      font-size: var(--fs-md);
      color: var(--ink);
    }
    .order-row__meta small,
    .attention-row small {
      color: var(--muted);
      font-size: var(--fs-xs);
    }
    .dash-greeting {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      font-size: var(--fs-3xl);
      font-weight: 600;
      color: var(--ink);
      line-height: 1.25;
      letter-spacing: -0.02em;
    }
    .dash-name {
      font-weight: 800;
      color: var(--ink);
    }
    .dash-role {
      display: inline-flex;
      align-items: center;
      height: 22px;
      padding: 0 9px;
      border-radius: var(--r-full);
      background: var(--accent-soft);
      color: var(--accent-text);
      font-size: var(--fs-2xs);
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .kpi-spark {
      width: 92px;
      height: 30px;
      margin-left: auto;
    }
    @media (max-width: 1024px) {
      .kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .dash-trio,
      .dash-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 640px) {
      .kpis {
        grid-template-columns: 1fr;
      }
      .staff-row {
        justify-content: flex-start;
      }
      .order-row,
      .attention-row {
        align-items: flex-start;
        flex-wrap: wrap;
      }
    }
  `,
})
export class DashboardComponent implements OnInit {
  private readonly branchService = inject(BranchesApiService);
  private readonly reportsService = inject(ReportsApiService);
  private readonly userApi = inject(UserApiService);
  private readonly tablesApi = inject(TablesApiService);
  readonly competition = inject(StaffCompetitionService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly branchContext = inject(BranchContextService);
  private readonly permissions = inject(PermissionService);
  private readonly toasts = inject(ToastService);

  readonly isLoading = signal(true);
  readonly branchName = signal('');
  readonly currentUser = signal<User | null>(null);
  readonly greetingName = computed(
    () => this.currentUser()?.fullName?.trim().split(/\s+/)[0] || 'there',
  );
  readonly roleLabel = computed(() =>
    formatRoleLabel(this.permissions.getRole() || this.currentUser()?.role || '', (code) =>
      this.permissions.hasPermission(code),
    ),
  );
  readonly peakHours = signal<PeakHoursEntry[]>([]);
  readonly tableVelocity = signal<TableVelocityEntry[]>([]);
  readonly peakEfficiency = signal<PeakEfficiencyEntry[]>([]);
  readonly stats = signal<DashboardStats>({
    realTimeSales: 0,
    activeTables: 0,
    totalTables: 0,
    openTabs: 0,
    dailyRevenue: 0,
    todayTabsCount: 0,
    waiterPerformance: [],
    recentOrders: [],
  });
  readonly errorMessage = signal<string | null>(null);

  private initialized = false;
  private lastBranchId = '';
  private statsLoaded = false;

  readonly waiterPerformance = computed(() => (this.stats().waiterPerformance || []).slice(0, 5));
  readonly recentOrders = computed(() => this.stats().recentOrders || []);
  readonly tables = signal<readonly Table[]>([]);
  readonly tablesLoaded = signal(false);
  readonly activeTables = computed(() =>
    this.tablesLoaded()
      ? this.tables().filter((table) => table.status === 'occupied').length
      : this.stats().activeTables,
  );
  readonly totalTables = computed(() =>
    this.tablesLoaded() ? this.tables().length : this.stats().totalTables,
  );
  readonly staffCount = computed(
    () => (this.stats().waiterPerformance || []).filter((entry) => entry.tabsCount > 0).length,
  );
  readonly staffOnDuty = computed(() => this.staffCount());

  readonly occupancyPercent = computed(() => {
    const total = this.totalTables();
    if (total === 0) return 0;
    return Math.round((this.activeTables() / total) * 100);
  });

  readonly avgTableVelocity = computed(() => {
    const entries = this.tableVelocity();
    if (entries.length === 0) return '—';
    const avg = entries.reduce((sum, e) => sum + e.avgDurationMinutes, 0) / entries.length;
    return `${Math.round(avg)}m`;
  });

  readonly peakEfficiencyLabel = computed(() => {
    const entries = this.peakEfficiency();
    if (entries.length === 0) return '';
    const best = entries.reduce((a, b) => (a.totalCovers > b.totalCovers ? a : b));
    return this.formatHour(best.hour);
  });

  readonly peakHourLabels = computed(() =>
    this.peakHours().map((entry) => this.formatHour(entry.hour)),
  );

  readonly peakHourDatasets = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Orders',
      data: this.peakHours().map((entry) => entry.orderCount),
      colorToken: '--c2',
    },
  ]);

  readonly sparklineDatasets = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Orders',
      data: this.peakHours().map((entry) => entry.orderCount),
      colorToken: '--c4',
      fill: true,
    },
  ]);

  readonly needsAttention = computed(() => {
    const items: { label: string; sub: string; route: string; icon: IconName }[] = [];
    const s = this.stats();
    if (s.openTabs > 0) {
      items.push({
        label: `${s.openTabs} open tab${s.openTabs === 1 ? '' : 's'}`,
        sub: 'not paid yet',
        route: '/tabs',
        icon: 'card',
      });
    }
    if (s.activeTables > 0) {
      items.push({
        label: `${s.activeTables} active table${s.activeTables === 1 ? '' : 's'}`,
        sub: 'currently seated',
        route: '/tables',
        icon: 'grid',
      });
    }
    if (this.staffOnDuty() === 0) {
      items.push({
        label: 'No staff sales yet today',
        sub: 'check that a shift is open',
        route: '/shifts',
        icon: 'user',
      });
    }
    return items.slice(0, 4);
  });

  constructor() {
    effect(() => {
      const nextBranch = this.branchContext.activeBranchId();
      if (!this.initialized || nextBranch === this.lastBranchId) return;
      this.lastBranchId = nextBranch;
      this.refreshAll();
    });
  }

  ngOnInit(): void {
    this.userApi
      .getMe()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (user) => {
          this.currentUser.set(user as User);
          let role: string = user.role;
          if (role === 'superadmin') role = 'super_admin';
          if (role === 'super_admin') {
            void this.router.navigate(['/admin/dashboard']);
          } else {
            this.initializeDashboard();
          }
        },
        error: () => {
          this.initializeDashboard();
        },
      });
  }

  private initializeDashboard(): void {
    this.initialized = true;
    this.lastBranchId = this.getBranchId();
    this.refreshAll();
    interval(30000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadStats();
        this.loadTables();
        this.loadPeakHours();
        this.loadTableVelocity();
        this.loadPeakEfficiency();
      });
  }

  private refreshAll(): void {
    this.loadBranchName();
    this.loadStats();
    this.loadTables();
    this.loadPeakHours();
    this.loadTableVelocity();
    this.loadPeakEfficiency();
  }

  private getBranchId(): string {
    try {
      return localStorage.getItem('branchId') || '';
    } catch {
      return '';
    }
  }

  loadBranchName(): void {
    const branchId = this.getBranchId();
    if (!branchId) {
      this.branchName.set('');
      return;
    }
    this.branchService
      .getById(branchId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (branch) => this.branchName.set(branch.name),
      });
  }

  loadStats(): void {
    // Only show the skeleton on the initial load. Background 30 s polls must
    // refresh silently instead of flipping the whole page back to a skeleton.
    if (!this.statsLoaded) this.isLoading.set(true);
    this.errorMessage.set(null);
    this.branchService
      .getStats()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (s: DashboardStats) => {
          this.stats.set(s);
          this.competition.primeFromStats(s);
          this.statsLoaded = true;
          this.isLoading.set(false);
        },
        error: (error: { status?: number; statusCode?: number }) => {
          this.isLoading.set(false);
          const status = error?.status ?? error?.statusCode;
          this.errorMessage.set(
            status === 401 ? 'Please sign in again.' : 'Could not load your figures.',
          );
        },
      });
  }

  loadTables(): void {
    this.tablesApi
      .getAllTables()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.tables.set(rows ?? []);
          this.tablesLoaded.set(true);
        },
        error: () => this.tablesLoaded.set(false),
      });
  }

  loadPeakHours(): void {
    const branchId = this.getBranchId();
    if (!branchId) return;
    this.reportsService
      .getPeakHours(branchId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (entries) => this.peakHours.set(entries || []),
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not load busy hours.'), { warn: true }),
      });
  }

  loadTableVelocity(): void {
    const branchId = this.getBranchId();
    if (!branchId) return;
    this.reportsService
      .getTableVelocity(branchId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (entries) => this.tableVelocity.set(entries || []),
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not load time per table.'), {
            warn: true,
          }),
      });
  }

  loadPeakEfficiency(): void {
    this.reportsService
      .getPeakEfficiency()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (entries) => this.peakEfficiency.set(entries || []),
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not load guests by hour.'), {
            warn: true,
          }),
      });
  }

  formatHour(hour: number): string {
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}${ampm}`;
  }

  getInitials(name: string | undefined | null): string {
    if (!name) return '?';
    return name
      .split(' ')
      .filter((n) => !!n)
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  }
}
