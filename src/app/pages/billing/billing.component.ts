import { DatePipe, TitleCasePipe } from '@angular/common';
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
  Business,
  BusinessApiService,
  SubscriptionPlan,
  SubscriptionStatus,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { SubscriptionService } from '../../core/subscription.service';
import { ToastService } from '../../core/toast.service';
import { BadgeTone, UiBadgeComponent } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-billing',
  imports: [
    UiAlertComponent,
    DatePipe,
    TitleCasePipe,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="billing">
      <div class="phead">
        <div class="phead__text">
          <h1>Billing &amp; Subscription</h1>
        </div>
      </div>

      @if (restrictionReason()) {
        <app-ui-alert tone="bad" icon="card" title="Subscription action required">
          {{ restrictionReason() }}
          @if (suggestedAction()) {
            <span class="restriction-hint">Suggested action: {{ suggestedAction() }}</span>
          }
        </app-ui-alert>
      }

      @if (subService.loading()) {
        <div class="card billing__loading" aria-busy="true">
          <app-ui-skeleton height="28px" />
          <app-ui-skeleton height="84px" />
        </div>
      } @else {
        @if (subService.subscription(); as sub) {
          <section class="card current-sub">
            <div class="current-sub__head">
              <h2>Current Subscription</h2>
              <app-ui-badge [tone]="statusTone(sub.status, isOverdue())">
                {{ isOverdue() ? 'Renewal Overdue' : (sub.status | titlecase) }}
              </app-ui-badge>
            </div>

            @if (isOverdue()) {
              <app-ui-alert tone="warn" icon="clock" title="Renewal overdue" role="alert" compact>
                Your renewal date ({{ sub.currentPeriodEnd | date: 'mediumDate' }}) has passed and
                payment may have failed. Retry payment now to keep using ServeIQ without
                interruption.
              </app-ui-alert>
            }

            <dl class="sub-details">
              @if (sub.plan) {
                <div class="detail-row">
                  <dt>Plan</dt>
                  <dd>{{ sub.plan.name }}</dd>
                </div>
              }
              @if (sub.currentPeriodEnd) {
                <div class="detail-row">
                  <dt>Renewal Date</dt>
                  <dd [class.urgent]="isOverdue()">
                    {{ sub.currentPeriodEnd | date: 'mediumDate' }}
                  </dd>
                </div>
              }
              @if (sub.trialEndsAt) {
                <div class="detail-row">
                  <dt>Trial Ends</dt>
                  <dd>{{ sub.trialEndsAt | date: 'mediumDate' }}</dd>
                </div>
              }
              @if (sub.gracePeriodEndsAt) {
                <div class="detail-row">
                  <dt>Your access ends</dt>
                  <dd class="urgent">{{ sub.gracePeriodEndsAt | date: 'mediumDate' }}</dd>
                </div>
              }
              @if (sub.canceledAt) {
                <div class="detail-row">
                  <dt>Canceled</dt>
                  <dd>{{ sub.canceledAt | date: 'mediumDate' }}</dd>
                </div>
              }
            </dl>

            @if ((sub.status === 'active' || sub.status === 'trialing') && !isOverdue()) {
              <div class="sub-actions">
                <app-ui-button
                  variant="secondary"
                  [disabled]="isCancelling()"
                  [loading]="isCancelling()"
                  (click)="cancelSubscription()"
                >
                  Cancel Subscription
                </app-ui-button>
              </div>
            }
            @if (sub.status === 'past_due' || sub.status === 'expired' || isOverdue()) {
              <div class="sub-actions">
                <app-ui-button
                  [disabled]="isProcessing()"
                  [loading]="isProcessing()"
                  (click)="retryPayment()"
                >
                  {{
                    isProcessing()
                      ? 'Processing...'
                      : sub.status === 'expired'
                        ? 'Renew Subscription'
                        : 'Retry Payment'
                  }}
                </app-ui-button>
              </div>
            }
          </section>
        }

        @if (subService.status !== 'active' || !subService.subscription()?.plan) {
          <section class="plans-section">
            <div class="plans-section__head">
              <h2>{{ subService.subscription() ? 'Upgrade Your Plan' : 'Choose a Plan' }}</h2>
              @if (!subService.subscription()) {
                <p class="muted">Select a plan to start using ServeIQ</p>
              }
            </div>

            @if (subService.plansLoading() || businessLoading()) {
              <div class="plans-grid" aria-busy="true">
                @for (item of [0, 1, 2]; track item) {
                  <div class="card plan-card">
                    <app-ui-skeleton height="24px" />
                    <app-ui-skeleton height="40px" />
                    <app-ui-skeleton height="72px" />
                  </div>
                }
              </div>
            } @else if (filteredPlans().length === 0) {
              <app-ui-empty-state
                title="No plans available"
                message="No plans available for this region. Please contact support."
              />
            } @else {
              <div class="plans-grid">
                @for (plan of filteredPlans(); track plan.id || plan.name) {
                  <article
                    class="card plan-card"
                    [class.plan-card--featured]="plan.name === 'Pro'"
                    [class.plan-card--current]="subService.subscription()?.plan?.name === plan.name"
                  >
                    <h3 class="plan-name">{{ plan.name }}</h3>
                    <div class="plan-price">
                      @if (plan.price === 0) {
                        <span class="amount">Free</span>
                      } @else {
                        <span class="amount num">
                          <app-money
                            [kobo]="plan.price"
                            [currency]="business()?.currency || 'NGN'"
                          />
                        </span>
                        <span class="interval">
                          {{ plan.billingInterval === 'yearly' ? '/year' : '/month' }}
                        </span>
                      }
                    </div>

                    <ul class="plan-features">
                      <li>Up to {{ plan.features.maxTables }} tables</li>
                      <li>Up to {{ plan.features.maxWaiters }} waiters</li>
                      <li>
                        {{
                          plan.features.reportingEnabled
                            ? 'Reporting & analytics'
                            : 'Basic reporting'
                        }}
                      </li>
                    </ul>

                    <app-ui-button
                      [variant]="plan.price === 0 ? 'secondary' : 'primary'"
                      [disabled]="
                        isProcessing() || subService.subscription()?.plan?.name === plan.name
                      "
                      [loading]="isProcessing()"
                      (click)="selectPlan(plan)"
                    >
                      {{
                        subService.subscription()?.plan?.name === plan.name
                          ? 'Current Plan'
                          : plan.price === 0
                            ? 'Start Free'
                            : 'Choose ' + plan.name
                      }}
                    </app-ui-button>
                  </article>
                }
              </div>
            }
          </section>
        }
      }
    </div>
  `,
  styles: `
    .billing {
      display: grid;
      gap: var(--gap);
    }
    .current-sub__head h2,
    .plans-section__head h2,
    .plans-section__head p,
    .plan-name {
      margin: 0;
    }
    .billing__loading,
    .current-sub {
      display: grid;
      gap: var(--gap);
    }
    .current-sub__head {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .restriction-hint {
      display: block;
      margin-top: 4px;
      color: var(--accent-text);
      font-weight: 600;
    }
    .sub-details {
      display: grid;
      gap: 0;
      margin: 0;
      padding: 6px 14px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .detail-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 10px 0;
    }
    .detail-row + .detail-row {
      border-top: 1px solid var(--line);
    }
    .detail-row dt {
      color: var(--muted);
    }
    .detail-row dd {
      margin: 0;
      font-weight: 600;
      color: var(--ink);
    }
    .urgent {
      padding: 2px 10px;
      border-radius: var(--r-full);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
    }
    .sub-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .sub-actions app-ui-button {
      min-height: 40px;
    }
    .plans-section {
      display: grid;
      gap: var(--gap);
    }
    .plans-section__head {
      display: grid;
      gap: 4px;
    }
    .plans-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: var(--gap);
    }
    .plan-card {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: var(--gap);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      background: var(--card);
      box-shadow: var(--shadow-sm);
      transition:
        border-color 0.2s var(--ease),
        box-shadow 0.2s var(--ease);
    }
    .plan-card:hover {
      border-color: var(--line-2);
      box-shadow: var(--shadow);
    }
    .plan-card--featured {
      border-color: var(--accent);
      box-shadow:
        inset 0 0 0 1px var(--accent),
        var(--shadow-sm);
    }
    .plan-card--featured .plan-name {
      color: var(--accent-text);
    }
    .plan-card--current {
      opacity: 0.72;
    }
    .plan-price {
      display: flex;
      align-items: baseline;
      gap: 4px;
    }
    .amount {
      color: var(--accent-text);
      font-size: var(--fs-2xl);
      font-weight: 700;
    }
    .interval {
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .plan-features {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
      flex: 1;
    }
    .plan-features li {
      position: relative;
      padding-left: 18px;
      font-size: var(--fs-md);
    }
    .plan-features li::before {
      content: '✓';
      position: absolute;
      left: 0;
      color: var(--accent-text);
      font-weight: 700;
    }
    .plan-card app-ui-button {
      min-height: 42px;
    }
  `,
})
export class BillingComponent implements OnInit {
  readonly subService = inject(SubscriptionService);
  private readonly businessApi = inject(BusinessApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  readonly restrictionReason = signal(this.route.snapshot.queryParamMap.get('reason') ?? '');
  readonly suggestedAction = signal(
    this.route.snapshot.queryParamMap.get('suggested_action') ?? '',
  );
  readonly isProcessing = signal(false);
  /** True while a cancel confirmation or request is in flight (#59). */
  readonly isCancelling = signal(false);
  readonly business = signal<Business | null>(null);
  readonly businessLoading = signal(true);

  readonly filteredPlans = computed(() => {
    const biz = this.business();
    const allPlans = this.subService.plans();
    if (!allPlans.length) return [];
    const currency = biz?.currency || 'NGN';
    const seen = new Set<string>();
    const filtered = allPlans.filter((p) => {
      if (p.currency !== currency) return false;
      const key = p.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (currency === 'NGN') {
      const hasPro = filtered.some((p) => p.name === 'Pro');
      const hasEnterprise = filtered.some((p) => p.name === 'Enterprise');
      const fallbackPlans: SubscriptionPlan[] = [];
      if (!hasPro) {
        fallbackPlans.push({
          id: 'fallback-pro-NGN',
          name: 'Pro',
          price: 3500000,
          currency: 'NGN',
          billingInterval: 'monthly',
          features: { maxTables: 20, maxWaiters: 15, reportingEnabled: true },
          isActive: true,
        });
      }
      if (!hasEnterprise) {
        fallbackPlans.push({
          id: 'fallback-enterprise-NGN',
          name: 'Enterprise',
          price: 10000000,
          currency: 'NGN',
          billingInterval: 'monthly',
          features: { maxTables: 100, maxWaiters: 50, reportingEnabled: true },
          isActive: true,
        });
      }
      return [...filtered, ...fallbackPlans];
    }
    return filtered;
  });

  readonly isOverdue = computed(() => {
    const sub = this.subService.subscription();
    if (!sub || sub.status !== 'active' || !sub.currentPeriodEnd) return false;
    return new Date(sub.currentPeriodEnd).getTime() < Date.now();
  });

  ngOnInit(): void {
    this.subService.load();
    this.subService.loadPlans();
    this.businessApi.getBusiness().subscribe({
      next: (biz) => {
        this.business.set(biz);
        this.businessLoading.set(false);
      },
      error: (err) => {
        this.businessLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not load your business details'), {
          warn: true,
        });
      },
    });
  }

  statusTone(status: SubscriptionStatus, overdue: boolean): BadgeTone {
    if (overdue || status === 'past_due') return 'warn';
    if (status === 'active') return 'good';
    if (status === 'trialing') return 'info';
    if (status === 'expired') return 'bad';
    return 'neutral';
  }

  selectPlan(plan: SubscriptionPlan): void {
    if (this.isProcessing()) return;
    if (this.subService.subscription()?.plan?.name === plan.name) return;
    if (plan.price === 0) {
      this.chooseFreePlan(plan);
    } else {
      this.choosePaidPlan(plan);
    }
  }

  private chooseFreePlan(plan: SubscriptionPlan): void {
    if (!plan.id) {
      this.toasts.toast('Free plan not available: Please contact support.', { warn: true });
      return;
    }
    this.isProcessing.set(true);
    this.subService.initializePlan(plan.id).subscribe({
      next: () => {
        this.isProcessing.set(false);
        this.toasts.toast('Subscription activated!');
        this.subService.load();
      },
      error: (err) => {
        this.isProcessing.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to activate plan'), { warn: true });
      },
    });
  }

  private choosePaidPlan(plan: SubscriptionPlan): void {
    if (!plan.id) {
      this.toasts.toast('Plan not found: Please refresh and try again.', { warn: true });
      return;
    }
    this.isProcessing.set(true);
    const callbackUrl = `${window.location.origin}/payment-success`;
    this.subService.initializePlan(plan.id, callbackUrl).subscribe({
      next: (res) => {
        this.isProcessing.set(false);
        if (res.reference) {
          sessionStorage.setItem('serveiq_subscription_ref', res.reference);
        }
        if (res.authorizationUrl) {
          this.redirectToAuthorization(res.authorizationUrl);
        }
      },
      error: (err) => {
        this.isProcessing.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to initiate payment'), { warn: true });
      },
    });
  }

  protected redirectToAuthorization(url: string): void {
    window.location.href = url;
  }

  retryPayment(): void {
    if (this.isProcessing()) return;
    const sub = this.subService.subscription();
    const plan = sub?.plan;
    if (!plan || !plan.id) {
      this.toasts.toast('No plan selected: Please choose a plan below.', { warn: true });
      return;
    }
    this.choosePaidPlan(plan);
  }

  async cancelSubscription(): Promise<void> {
    if (this.isCancelling()) return;
    this.isCancelling.set(true);
    let confirmed = false;
    try {
      confirmed = await this.dialogs.confirm({
        title: 'Cancel Subscription?',
        message: 'You will continue to have access until the end of the current billing period.',
        confirmLabel: 'Yes, cancel',
        cancelLabel: 'Keep it',
        tone: 'danger',
      });
    } finally {
      if (!confirmed) this.isCancelling.set(false);
    }
    if (!confirmed) return;
    this.subService
      .cancel()
      .pipe(finalize(() => this.isCancelling.set(false)))
      .subscribe({
        next: () => {
          this.toasts.toast('Subscription canceled');
          this.subService.load();
          this.subService.loadPlans();
        },
        error: (err) => {
          this.toasts.toast(showApiErrorToast(err, 'Failed to cancel'), { warn: true });
        },
      });
  }
}
