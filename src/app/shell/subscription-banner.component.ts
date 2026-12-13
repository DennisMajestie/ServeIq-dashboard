import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from '@ombria/shared';
import { UiIconComponent } from '../ui/icon.component';

@Component({
  selector: 'app-subscription-banner',
  imports: [DatePipe, RouterLink, UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visibleSub(); as sub) {
      <div class="sub-banner" role="region" aria-label="Subscription status">
        @switch (bannerKind()) {
          @case ('trialing') {
            <div class="sub-banner__inner sub-banner--trialing">
              <app-ui-icon name="info" [size]="18" />
              <span>
                Free trial — {{ daysLeft(sub.trialEndsAt) }} days remaining.
                <a routerLink="/billing">Choose a plan</a> to keep access.
              </span>
            </div>
          }
          @case ('overdue') {
            <div class="sub-banner__inner sub-banner--overdue">
              <app-ui-icon name="alert" [size]="18" />
              <span>
                Subscription renewal is overdue — payment may have failed.
                <a routerLink="/billing">Renew now</a> to keep access.
              </span>
            </div>
          }
          @case ('past_due') {
            <div class="sub-banner__inner sub-banner--past_due">
              <app-ui-icon name="alert" [size]="18" />
              <span>
                Payment failed — {{ daysLeft(sub.gracePeriodEndsAt) }} days before lockout.
                <a routerLink="/billing">Update payment</a>.
              </span>
            </div>
          }
          @case ('expired') {
            <div class="sub-banner__inner sub-banner--expired">
              <app-ui-icon name="alert" [size]="18" />
              <span>
                Subscription expired.
                <a routerLink="/billing">Choose a plan</a> to restore access.
              </span>
            </div>
          }
          @case ('canceled') {
            <div class="sub-banner__inner sub-banner--canceled">
              <app-ui-icon name="info" [size]="18" />
              <span>
                Canceled — expires {{ sub.currentPeriodEnd | date: 'mediumDate' }}.
                <a routerLink="/billing">Reactivate</a>.
              </span>
            </div>
          }
        }
      </div>
    }
  `,
  styles: `
    .sub-banner {
      margin-top: 12px;
    }
    .sub-banner__inner {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 16px;
      border-radius: var(--r-md);
      font-size: var(--fs-md);
      font-weight: 600;
      border: 1px solid var(--line);
      box-shadow: var(--shadow-sm);
    }
    .sub-banner__inner a {
      color: inherit;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    .sub-banner--trialing {
      background: var(--info-soft);
      color: var(--info);
      border-color: color-mix(in oklab, var(--info) 24%, var(--info-soft));
    }
    .sub-banner--overdue,
    .sub-banner--past_due {
      background: var(--warn-soft);
      color: var(--warn);
      border-color: color-mix(in oklab, var(--warn) 24%, var(--warn-soft));
    }
    .sub-banner--expired {
      background: var(--bad-soft);
      color: var(--bad);
      border-color: color-mix(in oklab, var(--bad) 24%, var(--bad-soft));
    }
    .sub-banner--canceled {
      background: var(--well);
      color: var(--muted);
    }
  `,
})
export class SubscriptionBannerComponent {
  /** Current tenant subscription, or null if none loaded. */
  readonly subscription = input<Subscription | null>(null);
  /** Current user's normalized role; super_admin hides the banner. */
  readonly role = input('');

  readonly visibleSub = computed(() => {
    const sub = this.subscription();
    if (!sub || this.role() === 'super_admin') return null;
    if (sub.status === 'active' && !this.isSubOverdue(sub.currentPeriodEnd)) return null;
    return sub;
  });

  readonly bannerKind = computed(() => {
    const sub = this.visibleSub();
    if (!sub) return null;
    if (sub.status === 'active' && this.isSubOverdue(sub.currentPeriodEnd)) return 'overdue';
    return sub.status;
  });

  daysLeft(dateStr: string | null): number {
    if (!dateStr) return 0;
    const diff = new Date(dateStr).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  isSubOverdue(date: string | null): boolean {
    if (!date) return false;
    return new Date(date).getTime() < Date.now();
  }
}
