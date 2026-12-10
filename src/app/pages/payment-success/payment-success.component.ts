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
        <app-ui-button (click)="goToDashboard()">Go to Dashboard</app-ui-button>
      </section>
    </main>
  `,
  styles: `
    .pay {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 20px;
    }
    .pay-card {
      width: min(460px, 100%);
      display: grid;
      justify-items: center;
      text-align: center;
      gap: 14px;
      padding: 32px 28px;
      border-radius: var(--r-lg);
      background: var(--card);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
    }
    .pay-card h1,
    .pay-card p {
      margin: 0;
    }
    .pay-icon {
      display: grid;
      place-items: center;
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: var(--good-soft);
      color: var(--good);
      font-size: var(--fs-2xl);
      font-weight: 700;
    }
    .pay-error {
      width: 100%;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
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
