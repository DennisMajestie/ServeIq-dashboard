import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { showApiErrorToast } from '@ombria/shared';
import { SubscriptionService } from '../../core/subscription.service';
import { UiButtonComponent } from '../../ui/button.component';

@Component({
  selector: 'app-payment-success',
  imports: [UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pay">
      <section class="card pay-card">
        <div class="pay-icon" aria-hidden="true">✓</div>
        <h1>Payment Successful!</h1>
        <p class="muted">
          Your subscription has been activated. You now have access to all the features of your
          chosen plan.
        </p>
        @if (verifyError()) {
          <p class="pay-error" role="alert">{{ verifyError() }}</p>
        }
        @if (redirecting()) {
          <p class="muted">
            Redirecting to dashboard in <strong>{{ seconds() }}</strong> seconds...
          </p>
        }
        <app-ui-button size="lg" (click)="goToDashboard()">Go to Dashboard</app-ui-button>
      </section>
    </main>
  `,
  styles: `
    .pay {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 20px;
      background:
        radial-gradient(
          120% 80% at 50% -10%,
          color-mix(in oklab, var(--brand) 9%, transparent),
          transparent 62%
        ),
        var(--bg);
    }
    .pay-card {
      width: min(460px, 100%);
      display: grid;
      justify-items: center;
      text-align: center;
      gap: 14px;
      padding: 40px 32px;
      border-radius: var(--r-lg);
      background: var(--card);
      border: 1px solid var(--line);
      box-shadow:
        inset 0 3px 0 var(--brand),
        var(--shadow-lg);
    }
    .pay-card h1,
    .pay-card p {
      margin: 0;
    }
    .pay-card h1 {
      font-size: clamp(var(--fs-3xl), 5vw, var(--fs-4xl));
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.1;
      color: var(--ink);
    }
    .pay-card p {
      line-height: 1.5;
    }
    .pay-card strong {
      color: var(--brand-deep);
    }
    .pay-icon {
      display: grid;
      place-items: center;
      width: 68px;
      height: 68px;
      border-radius: var(--r-full);
      background: var(--brand-soft);
      color: var(--brand-deep);
      box-shadow: inset 0 0 0 1px var(--line);
      font-size: var(--fs-2xl);
      font-weight: 700;
      margin-bottom: 4px;
    }
    .pay-error {
      width: 100%;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      text-align: center;
    }
    app-ui-button {
      width: 100%;
      height: 48px;
      margin-top: 4px;
      background: var(--brand) !important;
      color: var(--brand-ink) !important;
      border-color: var(--brand) !important;
      border-radius: var(--r-full) !important;
      font-size: var(--fs-lg);
      box-shadow: 0 8px 18px -10px var(--brand) !important;
      transition:
        background var(--ease) 0.18s,
        transform var(--ease) 0.18s;
    }
    app-ui-button:hover:not([disabled]) {
      background: var(--brand-deep) !important;
      transform: translateY(-1px);
    }
    @media (max-width: 480px) {
      .pay-card {
        padding: 32px 20px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      app-ui-button {
        transition: none;
      }
    }
  `,
})
export class PaymentSuccessComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly subscriptions = inject(SubscriptionService);

  readonly verifyError = signal<string | null>(null);
  readonly seconds = signal(10);
  /** True once the redirect countdown is running (after verification succeeds, #58). */
  readonly redirecting = signal(false);
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const reference =
      params.get('reference') ||
      params.get('trxref') ||
      sessionStorage.getItem('serveiq_subscription_ref');

    if (reference) {
      this.subscriptions.verify(reference).subscribe({
        next: () => {
          sessionStorage.removeItem('serveiq_subscription_ref');
          this.subscriptions.load();
          this.startCountdown();
        },
        error: (err: unknown) => {
          this.verifyError.set(showApiErrorToast(err, 'Could not confirm your payment.'));
        },
      });
    } else {
      // Nothing to verify: keep the original unconditional redirect.
      this.startCountdown();
    }
  }

  private startCountdown(): void {
    if (this.timer) return;
    this.redirecting.set(true);
    this.timer = setInterval(() => {
      this.seconds.update((value) => value - 1);
      if (this.seconds() <= 0) this.goToDashboard();
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  goToDashboard(): void {
    if (this.timer) clearInterval(this.timer);
    void this.router.navigate(['/dashboard']);
  }
}
