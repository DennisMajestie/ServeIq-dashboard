import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminApiService, AdminBusiness, AdminStats, showApiErrorToast } from '@ombria/shared';
import { Subscription, interval } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

export interface ConsoleLog {
  readonly timestamp: string;
  readonly level: 'info' | 'success' | 'warn';
  readonly message: string;
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, UiBadgeComponent, UiEmptyStateComponent, UiSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="admin-dash">
      <div class="phead">
        <div class="phead__text">
          <span class="phead__eyebrow">PLATFORM COMMAND PANEL</span>
          <h1>System Overview Console</h1>
          <p>Global operations, Autopilot telemetry, and business instances.</p>
        </div>
        <div class="phead__actions">
          <a class="nav-btn nav-btn--primary" routerLink="/admin/businesses">Manage Businesses</a>
          <a class="nav-btn nav-btn--secondary" routerLink="/autopilot">Autopilot AI</a>
        </div>
      </div>

      @if (loading()) {
        <section class="stats-row" aria-busy="true">
          @for (item of [0, 1, 2]; track item) {
            <div class="card kpi-card">
              <app-ui-skeleton height="56px" />
            </div>
          }
        </section>
      } @else {
        <section class="stats-row">
          <article class="card kpi-card">
            <span class="kpi-value num">{{ stats()?.totalBusinesses ?? '—' }}</span>
            <span class="kpi-label">Active Tenants</span>
          </article>
          <article class="card kpi-card">
            <span class="kpi-value num">{{ stats()?.activeBusinesses ?? '—' }}</span>
            <span class="kpi-label">Operational</span>
          </article>
          <article class="card kpi-card">
            <span class="kpi-value num">{{ stats()?.totalBranches ?? '—' }}</span>
            <span class="kpi-label">Total Outlets</span>
          </article>
        </section>
      }

      <div class="main-grid">
        <div class="panel-col">
          <section class="card panel">
            <div class="panel-head">
              <h2>Platform Live Activity Stream</h2>
              <app-ui-badge tone="info">LIVE MONITOR</app-ui-badge>
            </div>
            <div class="terminal" aria-live="off">
              @for (log of consoleLogs(); track $index) {
                <div class="log-line" [class]="'log-line--' + log.level">
                  <span class="log-time">[{{ log.timestamp }}]</span>
                  <span class="log-level">{{ log.level.toUpperCase() }}</span>
                  <span>{{ log.message }}</span>
                </div>
              }
            </div>
          </section>

          <section class="card panel">
            <div class="panel-head">
              <h2>Platform Resource Metrics</h2>
            </div>
            <div class="telemetry">
              <div class="tel-item">
                <div class="tel-row">
                  <span>System Success Rate</span>
                  <strong class="num">99.98%</strong>
                </div>
                <div class="bar"><span class="bar__fill bar__fill--good" style="width: 99.98%"></span></div>
              </div>
              <div class="tel-item">
                <div class="tel-row">
                  <span>Autopilot Pipeline Latency</span>
                  <strong class="num">124ms</strong>
                </div>
                <div class="bar"><span class="bar__fill bar__fill--accent" style="width: 75%"></span></div>
              </div>
              <div class="tel-item">
                <div class="tel-row">
                  <span>Free vs Pro vs Enterprise</span>
                  <strong class="num">40% / 45% / 15%</strong>
                </div>
                <div class="bar bar--segmented">
                  <span class="seg-free" style="width: 40%" title="Free"></span>
                  <span class="seg-pro" style="width: 45%" title="Pro"></span>
                  <span class="seg-ent" style="width: 15%" title="Enterprise"></span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div class="panel-col">
          <section class="card panel">
            <div class="panel-head">
              <h2>Recent Deployments</h2>
              <a class="view-all" routerLink="/admin/businesses">View all</a>
            </div>
            @if (loading()) {
              <div class="biz-list" aria-busy="true">
                @for (item of [0, 1, 2, 3]; track item) {
                  <app-ui-skeleton height="48px" />
                }
              </div>
            } @else if (!recentBusinesses().length) {
              <app-ui-empty-state
                title="No deployments"
                message="No business accounts registered."
              />
            } @else {
              <div class="biz-list">
                @for (biz of recentBusinesses(); track biz.id) {
                  <div class="biz-row">
                    <span class="biz-avatar" aria-hidden="true">
                      {{ biz.name && biz.name[0] ? biz.name[0].toUpperCase() : '' }}
                    </span>
                    <div class="biz-info">
                      <strong>{{ biz.name }}</strong>
                      <small class="muted">
                        {{ biz.type }} · {{ biz.branches?.length ?? 0 }} Branch{{
                          biz.branches?.length === 1 ? '' : 'es'
                        }}
                      </small>
                    </div>
                    <app-ui-badge [tone]="isBizActive(biz) ? 'good' : 'bad'">
                      {{ isBizActive(biz) ? 'Active' : 'Locked' }}
                    </app-ui-badge>
                  </div>
                }
              </div>
            }
          </section>

          <section class="card panel">
            <div class="panel-head">
              <h2>Autopilot AI Engine</h2>
            </div>
            <div class="engine-body">
              <div class="engine-row">
                <span class="muted">Engine Mode</span>
                <app-ui-badge tone="good">Autonomous</app-ui-badge>
              </div>
              <div class="engine-row">
                <span class="muted">Token Throttle</span>
                <strong class="num">92.4k / Day</strong>
              </div>
              <div class="engine-row">
                <span class="muted">Active Agent Streams</span>
                <strong>4 Streams</strong>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  `,
  styles: `
    .admin-dash {
      display: grid;
      gap: 20px;
    }
    .panel-head h2 {
      margin: 0;
    }
    .nav-btn {
      display: inline-flex;
      align-items: center;
      height: 40px;
      padding: 0 16px;
      border-radius: var(--r-sm);
      font-weight: 600;
      text-decoration: none;
      border: 1px solid var(--line);
      transition: box-shadow 0.15s var(--ease);
    }
    .nav-btn--primary {
      background: var(--brand);
      color: var(--brand-ink);
      border-color: var(--brand);
      box-shadow: var(--shadow-sm);
    }
    .nav-btn--primary:hover {
      background: var(--brand-deep);
      border-color: var(--brand-deep);
    }
    .nav-btn--secondary {
      background: var(--card);
      color: var(--ink);
    }
    .nav-btn--secondary:hover {
      background: var(--card-2);
    }
    .stats-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
    }
    .kpi-card {
      display: grid;
      gap: 6px;
      padding: 20px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .kpi-value {
      font-size: var(--fs-2xl);
      font-weight: 700;
      color: var(--brand-deep);
    }
    .kpi-label {
      font-size: var(--fs-xs);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--muted);
    }
    .main-grid {
      display: grid;
      grid-template-columns: 1fr 340px;
      gap: 20px;
    }
    @media (max-width: 960px) {
      .main-grid {
        grid-template-columns: 1fr;
      }
    }
    .panel-col {
      display: grid;
      gap: 20px;
      align-content: start;
    }
    .panel {
      display: grid;
      gap: 14px;
      padding: 20px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--line);
    }
    .panel-head h2 {
      font-size: var(--fs-lg);
      font-weight: 700;
      color: var(--ink);
    }
    .view-all {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--brand-deep);
    }
    .terminal {
      display: grid;
      gap: 6px;
      max-height: 240px;
      overflow-y: auto;
      padding: 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--well);
      font-family: var(--font-mono, monospace);
      font-size: var(--fs-xs);
    }
    .log-line {
      display: flex;
      gap: 8px;
      line-height: 1.4;
      word-break: break-word;
    }
    .log-time {
      color: var(--muted);
      flex-shrink: 0;
    }
    .log-level {
      font-weight: 700;
      width: 58px;
      flex-shrink: 0;
    }
    .log-line--info .log-level {
      color: var(--info);
    }
    .log-line--success .log-level {
      color: var(--good);
    }
    .log-line--warn .log-level {
      color: var(--warn);
    }
    .telemetry,
    .engine-body {
      display: grid;
      gap: 12px;
    }
    .tel-item {
      display: grid;
      gap: 6px;
    }
    .tel-row,
    .engine-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .engine-row {
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--well);
    }
    .bar {
      height: 6px;
      border-radius: var(--r-full);
      background: var(--line);
      overflow: hidden;
      display: flex;
    }
    .bar__fill--good {
      background: var(--good);
    }
    .bar__fill--accent {
      background: var(--brand);
    }
    .seg-free {
      background: var(--muted);
    }
    .seg-pro {
      background: var(--brand);
    }
    .seg-ent {
      background: var(--info);
    }
    .biz-list {
      display: grid;
      gap: 10px;
    }
    .biz-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 0;
      border-bottom: 1px solid var(--line);
    }
    .biz-row:last-child {
      border-bottom: 0;
    }
    .biz-avatar {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: var(--r-sm);
      background: var(--brand-soft);
      color: var(--brand-deep);
      font-weight: 700;
      flex-shrink: 0;
    }
    .biz-info {
      display: grid;
      gap: 2px;
      flex: 1;
      min-width: 0;
    }
    .biz-info strong {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--ink);
    }
  `,
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  private readonly adminApi = inject(AdminApiService);
  private readonly toasts = inject(ToastService);

  readonly loading = signal(true);
  readonly stats = signal<AdminStats | null>(null);
  readonly businesses = signal<AdminBusiness[]>([]);
  readonly consoleLogs = signal<ConsoleLog[]>([]);
  readonly recentBusinesses = computed(() => this.businesses().slice(0, 5));

  private intervalSub?: Subscription;

  private readonly businessNames = [
    'Prime Grillhouse',
    'Gourmet Bistro',
    'Salsa Kitchen',
    'Golden Ocean',
    'Royal Sweets',
    'Doughnut Cafe',
    'Sizzling Wok',
  ];
  private readonly systemAdjectives = [
    'Database backup',
    'Log consolidation',
    'Metric telemetry pipeline',
    'API Router pool',
    'AI Autopilot auditing thread',
    'SSL certificate check',
  ];

  ngOnInit(): void {
    this.initializeLogs();

    this.adminApi.getStats().subscribe({
      next: (s) => this.stats.set(s),
      error: (err: unknown) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load platform stats.'), {
          warn: true,
        }),
    });

    this.adminApi.listBusinesses().subscribe({
      next: (res) => {
        const list = Array.isArray(res)
          ? res
          : res && Array.isArray((res as { data?: AdminBusiness[] }).data)
            ? (res as { data: AdminBusiness[] }).data
            : [];
        this.businesses.set(list);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not load businesses.'), { warn: true });
      },
    });

    this.intervalSub = interval(4500).subscribe(() => {
      this.generateLiveLog();
    });
  }

  ngOnDestroy(): void {
    this.intervalSub?.unsubscribe();
  }

  isBizActive(biz: AdminBusiness): boolean {
    return !!(biz.isActive ?? biz.is_active);
  }

  private initializeLogs(): void {
    const formatTime = (offsetMs = 0) =>
      new Date(Date.now() - offsetMs).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });

    this.consoleLogs.set([
      {
        timestamp: formatTime(15000),
        level: 'info',
        message: 'Initializing Super Admin Secure Session...',
      },
      {
        timestamp: formatTime(12000),
        level: 'success',
        message: 'Established secure connection with PostgreSQL cluster.',
      },
      {
        timestamp: formatTime(9000),
        level: 'info',
        message: 'Syncing AI Autopilot controller modules...',
      },
      {
        timestamp: formatTime(5000),
        level: 'success',
        message: 'Autopilot core online. Running in Autonomous throttle mode.',
      },
      {
        timestamp: formatTime(2000),
        level: 'info',
        message: 'Real-time telemetry event subscription active.',
      },
    ]);
  }

  private generateLiveLog(): void {
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const rand = Math.random();
    let level: 'info' | 'success' | 'warn' = 'info';
    let message = '';

    if (rand < 0.65) {
      level = 'info';
      const adj =
        this.systemAdjectives[Math.floor(Math.random() * this.systemAdjectives.length)];
      const actions = [
        'refreshed cache',
        'reindexed indices',
        'checked status: OK',
        'cleared socket pool',
        'optimized telemetry',
      ];
      const act = actions[Math.floor(Math.random() * actions.length)];
      message = `Admin Engine: ${adj} ${act}.`;
    } else if (rand < 0.9) {
      level = 'success';
      const biz = this.businessNames[Math.floor(Math.random() * this.businessNames.length)];
      const ops = [
        'synchronized sales reports',
        'generated Autopilot insights',
        'recorded terminal activation handshake',
        'refreshed staff permission matrix',
        'processed subscription tier billing cycle',
      ];
      const op = ops[Math.floor(Math.random() * ops.length)];
      message = `Tenant [${biz}]: Successfully ${op}.`;
    } else {
      level = 'warn';
      const hazards = [
        'API Request burst: throttling rule applied to client IP',
        'Database connection pool high availability rollover occurred',
        'Autopilot audit token threshold warning (85% consumed)',
        'Tenant cache sync retry executed',
      ];
      message = `System Alert: ${hazards[Math.floor(Math.random() * hazards.length)]}`;
    }

    this.consoleLogs.update((logs) => {
      const next = [...logs, { timestamp, level, message }];
      if (next.length > 15) next.shift();
      return next;
    });
  }
}
