import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  AdminApiService,
  AdminBusiness,
  AdminStats,
  AuthService,
  SubscriptionFilter,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { BadgeTone, UiBadgeComponent } from '../../../ui/badge.component';
import { UiAlertComponent } from '../../../ui/alert.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';
import { BusinessShiftTemplatesDialogComponent } from './business-shift-templates-dialog.component';

const SUB_FILTERS: readonly { readonly value: SubscriptionFilter; readonly label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'expired', label: 'Expired' },
  { value: 'past_due', label: 'Past Due' },
  { value: 'trialing', label: 'Trialing' },
  { value: 'canceled', label: 'Canceled' },
];

@Component({
  selector: 'app-admin-businesses',
  imports: [
    UiAlertComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (impersonatingId()) {
      <app-ui-alert class="impersonate-alert" tone="brand" icon="eye" role="status">
        Opening <strong>{{ impersonatingId() }}</strong> dashboard…
      </app-ui-alert>
    }

    <div class="biz-page">
      <div class="phead">
        <div class="phead__text">
          <h1>Business Management</h1>
          <p>Oversee all registered businesses across the platform.</p>
        </div>
      </div>

      <section class="stats-grid">
        <article class="card stat-card">
          <span class="stat-label">Total Businesses</span>
          <span class="stat-value num">{{ stats()?.totalBusinesses ?? '—' }}</span>
        </article>
        <article class="card stat-card">
          <span class="stat-label">Active Subscriptions</span>
          <span class="stat-value num">{{ activeSubscriptions() }}</span>
        </article>
        <article class="card stat-card">
          <span class="stat-label">Expired / Past Due</span>
          <span class="stat-value num">{{ expiredSubscriptions() }}</span>
        </article>
        <article class="card stat-card">
          <span class="stat-label">Plan Breakdown</span>
          <span class="stat-value stat-value--long">{{ planBreakdown() || '—' }}</span>
        </article>
      </section>

      <section class="card table-section">
        <div class="table-head">
          <h2>All Businesses</h2>
          <div class="table-head__right">
            <div class="filter-tabs" role="tablist" aria-label="Subscription status filter">
              @for (f of filters; track f.value) {
                <button
                  type="button"
                  role="tab"
                  class="filter-tab"
                  [class.is-active]="subFilter() === f.value"
                  [attr.aria-selected]="subFilter() === f.value"
                  (click)="subFilter.set(f.value)"
                >
                  {{ f.label }}
                </button>
              }
            </div>
            @if (filteredBusinesses().length) {
              <span class="muted">Showing {{ filteredBusinesses().length }} businesses</span>
            }
          </div>
        </div>

        @if (isLoading()) {
          <div class="loading-rows" aria-busy="true">
            @for (row of [0, 1, 2, 3]; track row) {
              <app-ui-skeleton height="40px" />
            }
          </div>
        } @else if (!filteredBusinesses().length) {
          <app-ui-empty-state
            title="No businesses found"
            message="No businesses match this filter."
          />
        } @else {
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Business</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Subscription</th>
                  <th scope="col">Active</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Branches</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (biz of filteredBusinesses(); track biz.id) {
                  <tr class="biz-row" (click)="openDashboard(biz)">
                    <td>
                      <div class="biz-cell">
                        <strong>{{ biz.name }}</strong>
                        <small class="muted">{{ biz.email }}</small>
                      </div>
                    </td>
                    <td>
                      <app-ui-badge>{{
                        biz.subscriptionPlan ?? biz.subscription_plan
                      }}</app-ui-badge>
                    </td>
                    <td>
                      <app-ui-badge [tone]="subTone(biz)">{{ subLabel(biz) }}</app-ui-badge>
                    </td>
                    <td>
                      <app-ui-badge [tone]="isBizActive(biz) ? 'good' : 'bad'">
                        {{ isBizActive(biz) ? 'Active' : 'Inactive' }}
                      </app-ui-badge>
                    </td>
                    <td>{{ biz.owner?.fullName ?? biz.owner?.full_name ?? '—' }}</td>
                    <td class="num">{{ biz.branches?.length || 0 }}</td>
                    <td (click)="$event.stopPropagation()">
                      <div class="row-actions">
                        <app-ui-button
                          variant="ghost"
                          size="sm"
                          (click)="openDashboard(biz)"
                          [loading]="impersonatingId() === biz.name"
                          [disabled]="!!impersonatingId()"
                        >
                          Impersonate
                        </app-ui-button>
                        <app-ui-button
                          variant="ghost"
                          size="sm"
                          (click)="toggleActive(biz)"
                          [loading]="togglingIds().has(biz.id)"
                          [disabled]="togglingIds().has(biz.id)"
                        >
                          {{ isBizActive(biz) ? 'Deactivate' : 'Activate' }}
                        </app-ui-button>
                        @if (subStatus(biz) === 'expired' || subStatus(biz) === 'past_due') {
                          <app-ui-button
                            variant="secondary"
                            size="sm"
                            (click)="extendSubscription(biz)"
                            [loading]="extendingIds().has(biz.id)"
                            [disabled]="extendingIds().has(biz.id)"
                          >
                            Extend
                          </app-ui-button>
                        }
                        <app-ui-button
                          variant="secondary"
                          size="sm"
                          (click)="openShiftTemplates(biz)"
                        >
                          Templates
                        </app-ui-button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .biz-page {
      display: grid;
      gap: 20px;
    }
    .table-head h2 {
      margin: 0;
    }
    .impersonate-alert {
      margin-bottom: 12px;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
    }
    .stat-card {
      display: grid;
      gap: 6px;
      padding: 20px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .stat-label {
      font-size: var(--fs-xs);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }
    .stat-value {
      font-size: var(--fs-2xl);
      font-weight: 700;
      color: var(--brand-deep);
    }
    .stat-value--long {
      font-size: var(--fs-md);
      font-weight: 600;
      color: var(--ink-2);
    }
    .table-section {
      display: grid;
      gap: 16px;
      padding: 20px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .table-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .table-head h2 {
      font-size: var(--fs-lg);
      font-weight: 700;
      color: var(--ink);
    }
    .table-head__right {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .filter-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .filter-tab {
      padding: 5px 12px;
      border-radius: var(--r-full);
      border: 1px solid var(--line);
      background: var(--card-2);
      color: var(--muted);
      font: inherit;
      font-size: var(--fs-xs);
      font-weight: 600;
      cursor: pointer;
    }
    .filter-tab:hover {
      color: var(--ink);
    }
    .filter-tab.is-active {
      background: var(--brand);
      color: var(--brand-ink);
      border-color: var(--brand);
    }
    .loading-rows {
      display: grid;
      gap: 8px;
    }
    .table-scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th {
      text-align: left;
      padding: 10px 12px;
      font-size: var(--fs-xs);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
      background: var(--well);
      border-bottom: 1px solid var(--line);
    }
    td {
      padding: 12px;
      border-bottom: 1px solid var(--line);
      vertical-align: middle;
    }
    .biz-row {
      cursor: pointer;
    }
    .biz-row:hover {
      background: var(--well);
    }
    .biz-cell {
      display: grid;
      gap: 2px;
    }
    .biz-cell strong {
      color: var(--ink);
    }
    .row-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  `,
})
export class BusinessesComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly authService = inject(AuthService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  readonly filters = SUB_FILTERS;
  readonly isLoading = signal(true);
  readonly businesses = signal<AdminBusiness[]>([]);
  readonly stats = signal<AdminStats | null>(null);
  readonly subFilter = signal<SubscriptionFilter>('all');
  readonly impersonatingId = signal<string | null>(null);
  /** Business ids with an activate/deactivate request in flight (#61). */
  readonly togglingIds = signal<ReadonlySet<string>>(new Set());
  /** Business ids with a subscription extension in flight (#61). */
  readonly extendingIds = signal<ReadonlySet<string>>(new Set());

  readonly filteredBusinesses = computed(() => {
    const list = this.businesses();
    const filter = this.subFilter();
    if (filter === 'all') return list;
    return list.filter((b) => this.subStatus(b) === filter);
  });

  readonly activeSubscriptions = computed(
    () => this.businesses().filter((b) => this.subStatus(b) === 'active').length,
  );

  readonly expiredSubscriptions = computed(
    () =>
      this.businesses().filter((b) => {
        const s = this.subStatus(b);
        return s === 'expired' || s === 'past_due' || s === 'canceled';
      }).length,
  );

  readonly planBreakdown = computed(() => {
    const plans = this.businesses().reduce(
      (acc, b) => {
        const plan = (b.subscriptionPlan ?? b.subscription_plan) || 'unknown';
        acc[plan] = (acc[plan] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
    return Object.entries(plans)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' · ');
  });

  ngOnInit(): void {
    this.loadStats();
    this.loadBusinesses();
  }

  isBizActive(biz: AdminBusiness): boolean {
    return !!(biz.isActive ?? biz.is_active);
  }

  subStatus(biz: AdminBusiness): string {
    const status = biz.subscriptionStatus ?? biz.subscription_status;
    return status ? status.toLowerCase() : 'expired';
  }

  subLabel(biz: AdminBusiness): string {
    const s = this.subStatus(biz);
    return s === 'past_due' ? 'Past Due' : s.charAt(0).toUpperCase() + s.slice(1);
  }

  subTone(biz: AdminBusiness): BadgeTone {
    const s = this.subStatus(biz);
    if (s === 'active') return 'good';
    if (s === 'trialing') return 'info';
    if (s === 'past_due') return 'warn';
    if (s === 'expired') return 'bad';
    return 'neutral';
  }

  private loadStats(): void {
    this.adminApi.getStats().subscribe({
      next: (s) => this.stats.set(s),
      error: (err: unknown) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load platform stats.'), {
          warn: true,
        }),
    });
  }

  private loadBusinesses(): void {
    this.isLoading.set(true);
    this.adminApi.listBusinesses().subscribe({
      next: (res) => {
        const list = Array.isArray(res)
          ? res
          : res && Array.isArray((res as { data?: AdminBusiness[] }).data)
            ? (res as { data: AdminBusiness[] }).data
            : [];
        this.businesses.set(list);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not load businesses.'), { warn: true });
      },
    });
  }

  toggleActive(biz: AdminBusiness): void {
    if (this.togglingIds().has(biz.id)) return;
    this.togglingIds.set(withId(this.togglingIds(), biz.id, true));
    const newActiveState = !this.isBizActive(biz);
    this.adminApi
      .toggleBusinessActive(biz.id, newActiveState)
      .pipe(finalize(() => this.togglingIds.set(withId(this.togglingIds(), biz.id, false))))
      .subscribe({
        next: (updated) => {
          this.businesses.update((list) =>
            list.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)),
          );
        },
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not update business status.'), {
            warn: true,
          }),
      });
  }

  openDashboard(biz: AdminBusiness): void {
    // One impersonation at a time; the row and the Impersonate button both land here.
    if (this.impersonatingId()) return;
    this.impersonatingId.set(biz.name);
    const branchId = biz.branches?.[0]?.id;
    this.authService.impersonate(biz.id, branchId, biz.name).subscribe({
      next: () => void this.router.navigate(['/dashboard']),
      error: (err: unknown) => {
        this.impersonatingId.set(null);
        this.toasts.toast(showApiErrorToast(err, 'Could not open this business dashboard.'), {
          warn: true,
        });
      },
    });
  }

  extendSubscription(biz: AdminBusiness): void {
    if (this.extendingIds().has(biz.id)) return;
    this.extendingIds.set(withId(this.extendingIds(), biz.id, true));
    const days = 30;
    this.adminApi
      .extendSubscription(biz.id, days)
      .pipe(finalize(() => this.extendingIds.set(withId(this.extendingIds(), biz.id, false))))
      .subscribe({
        next: () => {
          this.businesses.update((list) =>
            list.map((b) =>
              b.id === biz.id
                ? { ...b, subscription_status: 'active', subscriptionStatus: 'active' }
                : b,
            ),
          );
        },
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not extend the subscription.'), {
            warn: true,
          }),
      });
  }

  openShiftTemplates(biz: AdminBusiness): void {
    this.dialogs.open(BusinessShiftTemplatesDialogComponent, { business: biz }, 'ui-dialog-panel');
  }
}

function withId(ids: ReadonlySet<string>, id: string, present: boolean): ReadonlySet<string> {
  const next = new Set(ids);
  if (present) next.add(id);
  else next.delete(id);
  return next;
}
