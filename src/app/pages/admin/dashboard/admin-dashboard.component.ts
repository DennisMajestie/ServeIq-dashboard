import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AdminApiService,
  AdminBusiness,
  AdminStats,
  AdminSystemHealth,
  AdminWebhookEvent,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { MoneyComponent } from '../../../ui/money.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';
import { outcomeOf, providerName } from '../payment-notifications/webhook-labels';

@Component({
  selector: 'app-admin-dashboard',
  imports: [
    DatePipe,
    MoneyComponent,
    RouterLink,
    UiBadgeComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="admin-dash">
      <div class="phead">
        <div class="phead__text">
          <h1>Platform Overview</h1>
          <p>How ServeIQ is doing across every business.</p>
        </div>
        <div class="phead__actions">
          <a class="nav-btn nav-btn--primary" routerLink="/admin/businesses">Manage Businesses</a>
          <a class="nav-btn nav-btn--secondary" routerLink="/admin/payment-notifications"
            >Payment Notifications</a
          >
        </div>
      </div>

      @if (loading()) {
        <section class="stats-row" aria-busy="true">
          @for (item of [0, 1, 2, 3]; track item) {
            <div class="card kpi-card">
              <app-ui-skeleton height="56px" />
            </div>
          }
        </section>
      } @else {
        <section class="stats-row">
          <article class="card kpi-card">
            <span class="kpi-value num">{{ stats()?.totalBusinesses ?? '—' }}</span>
            <span class="kpi-label">Businesses</span>
          </article>
          <article class="card kpi-card">
            <span class="kpi-value num">{{ stats()?.activeBusinesses ?? '—' }}</span>
            <span class="kpi-label">Active</span>
          </article>
          <article class="card kpi-card">
            <span class="kpi-value num">{{ stats()?.totalBranches ?? '—' }}</span>
            <span class="kpi-label">Branches</span>
          </article>
          <article class="card kpi-card">
            <span class="kpi-value num">{{ stats()?.newBusinessesThisMonth ?? '—' }}</span>
            <span class="kpi-label">New This Month</span>
          </article>
        </section>
      }

      <div class="main-grid">
        <div class="panel-col">
          <section class="card panel">
            <div class="panel-head">
              <h2>Latest Payment Notifications</h2>
              <a class="view-all" routerLink="/admin/payment-notifications">View all</a>
            </div>
            @if (eventsError()) {
              <p class="muted" role="alert">{{ eventsError() }}</p>
            } @else if (!events()) {
              <app-ui-skeleton height="120px" />
            } @else {
              <div class="biz-list">
                @for (event of events(); track event.id) {
                  <div class="biz-row">
                    <div class="biz-info">
                      <strong>{{ providerName(event.provider) }}</strong>
                      <small class="muted">
                        @if (event.amountKobo !== null) {
                          <app-money [kobo]="event.amountKobo" /> ·
                        }
                        {{ event.createdAt | date: 'd MMM, HH:mm' }}
                      </small>
                    </div>
                    <app-ui-badge [tone]="outcomeOf(event.outcome).tone">{{
                      outcomeOf(event.outcome).label
                    }}</app-ui-badge>
                  </div>
                } @empty {
                  <p class="muted">No payment provider has sent anything yet.</p>
                }
              </div>
            }
          </section>

          <section class="card panel">
            <div class="panel-head">
              <h2>Subscriptions by Plan</h2>
            </div>
            <div class="telemetry">
              @for (plan of plans(); track plan.name) {
                <div class="tel-item">
                  <div class="tel-row">
                    <span>{{ plan.name }}</span>
                    <strong class="num">{{ plan.count }}</strong>
                  </div>
                  <div class="bar">
                    <span class="bar__fill bar__fill--accent" [style.width.%]="plan.percent"></span>
                  </div>
                </div>
              } @empty {
                <p class="muted">{{ stats() ? 'No subscriptions yet.' : '—' }}</p>
              }
            </div>
          </section>
        </div>

        <div class="panel-col">
          <section class="card panel">
            <div class="panel-head">
              <h2>Newest Businesses</h2>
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
                title="No businesses"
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
                          (biz.branches?.length ?? 0) === 1 ? '' : 'es'
                        }}
                      </small>
                    </div>
                    <app-ui-badge [tone]="isBizActive(biz) ? 'good' : 'bad'">
                      {{ isBizActive(biz) ? 'Active' : 'Inactive' }}
                    </app-ui-badge>
                  </div>
                }
              </div>
            }
          </section>

          <section class="card panel">
            <div class="panel-head">
              <h2>System Health</h2>
              <a class="view-all" routerLink="/admin/system-health">Details</a>
            </div>
            @if (healthError()) {
              <p class="muted" role="alert">{{ healthError() }}</p>
            } @else if (health(); as h) {
              <div class="engine-body">
                <div class="engine-row">
                  <span class="muted">Status</span>
                  <app-ui-badge [tone]="h.status === 'healthy' ? 'good' : 'bad'">{{
                    h.status === 'healthy' ? 'Healthy' : 'Needs attention'
                  }}</app-ui-badge>
                </div>
                <div class="engine-row">
                  <span class="muted">Database reply time</span>
                  <strong class="num">{{
                    h.database.latencyMs === null ? '—' : h.database.latencyMs + ' ms'
                  }}</strong>
                </div>
                <div class="engine-row">
                  <span class="muted">Failed offline syncs</span>
                  <strong class="num">{{ h.syncQueue?.failed ?? '—' }}</strong>
                </div>
              </div>
            } @else {
              <app-ui-skeleton height="80px" />
            }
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
    .bar__fill--accent {
      background: var(--brand);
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
export class AdminDashboardComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly toasts = inject(ToastService);

  readonly loading = signal(true);
  readonly stats = signal<AdminStats | null>(null);
  readonly recentBusinesses = signal<readonly AdminBusiness[]>([]);
  readonly events = signal<readonly AdminWebhookEvent[] | null>(null);
  readonly eventsError = signal('');
  readonly health = signal<AdminSystemHealth | null>(null);
  readonly healthError = signal('');

  readonly providerName = providerName;
  readonly outcomeOf = outcomeOf;

  readonly plans = computed(() => {
    const rows = this.stats()?.subscriptionBreakdown ?? [];
    const total = rows.reduce((sum, r) => sum + (r.count ?? 0), 0);
    return rows
      .map((r) => ({
        name: (r.plan ?? 'No plan').replace('free_trial', 'Free trial'),
        count: r.count ?? 0,
        percent: total ? ((r.count ?? 0) / total) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);
  });

  ngOnInit(): void {
    this.adminApi.getStats().subscribe({
      next: (s) => this.stats.set(s),
      error: (err: unknown) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load platform stats.'), {
          warn: true,
        }),
    });

    // Newest first, so the first five are the latest to join.
    this.adminApi.listBusinesses(1, 5).subscribe({
      next: (res) => {
        this.recentBusinesses.set(res.data ?? []);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not load businesses.'), { warn: true });
      },
    });

    this.fill(this.adminApi.listWebhookEvents({ limit: 6 }), this.events, this.eventsError);
    this.fill(this.adminApi.getSystemHealth(), this.health, this.healthError);
  }

  isBizActive(biz: AdminBusiness): boolean {
    return !!(biz.isActive ?? biz.is_active);
  }

  private fill<T>(
    request: Observable<T>,
    into: WritableSignal<T | null>,
    error: WritableSignal<string>,
  ): void {
    request.subscribe({
      next: (value) => into.set(value),
      error: (err: unknown) => error.set(showApiErrorToast(err, 'Could not load this.')),
    });
  }
}
