import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Business, RewardsApiService, RewardsSummary, showApiErrorToast } from '@ombria/shared';
import { CurrencyContextService } from '../../core/currency-context.service';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSwitchComponent } from '../../ui/switch.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-rewards',
  imports: [
    MoneyComponent,
    UiButtonComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
    UiSwitchComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <div class="set-card">
        <header class="set-card__head">
          <span class="set-card__icon"><app-ui-icon name="medal" [size]="20" /></span>
          <div class="set-card__title">
            <h2>Guest rewards</h2>
            <p>
              Dine-in guests join their table from the tracking page with a name and phone number.
              When the bill is paid, the person who paid earns money off their next visit, and
              friends who are new to you get a smaller welcome discount. Your waiter checks their
              number and applies it next time.
            </p>
          </div>
        </header>

        <div class="set-toggle-row">
          <app-ui-switch label="Guest rewards" [(checked)]="enabled" />
          <span>{{ enabled() ? 'Rewards are on' : 'Rewards are off' }}</span>
        </div>

        <div class="set-grid">
          <app-ui-form-field
            label="Discount for whoever pays (%)"
            for="rew-payer"
            hint="One per bill. Set 0 to give nothing."
          >
            <app-ui-input id="rew-payer" type="number" [(value)]="payerPercent" />
          </app-ui-form-field>
          <app-ui-form-field
            [label]="'Most the payer can save (' + symbol() + ')'"
            for="rew-payer-max"
            hint="Set 0 for no limit."
          >
            <app-ui-input id="rew-payer-max" type="number" [(value)]="payerMax" />
          </app-ui-form-field>
          <app-ui-form-field
            label="Welcome discount for new friends (%)"
            for="rew-welcome"
            hint="Once per phone number. Set 0 to give nothing."
          >
            <app-ui-input id="rew-welcome" type="number" [(value)]="welcomePercent" />
          </app-ui-form-field>
          <app-ui-form-field
            [label]="'Most a new friend can save (' + symbol() + ')'"
            for="rew-welcome-max"
            hint="Set 0 for no limit."
          >
            <app-ui-input id="rew-welcome-max" type="number" [(value)]="welcomeMax" />
          </app-ui-form-field>
          <app-ui-form-field
            label="Days before a reward expires"
            for="rew-days"
            hint="1 to 365. Counted from the day the bill was paid."
          >
            <app-ui-input id="rew-days" type="number" [(value)]="validDays" />
          </app-ui-form-field>
        </div>
        <p class="set-note">
          Changes apply to new rewards only. A guest keeps what they were already promised. If the
          bill also earns your spending discount, only the bigger of the two is used.
        </p>
        @if (error()) {
          <p class="set-error" role="alert">{{ error() }}</p>
        }
        <div>
          <app-ui-button
            variant="brand"
            [disabled]="settings.saving() || !settings.business()"
            [loading]="settings.saving()"
            (click)="save()"
            >Save rewards</app-ui-button
          >
        </div>
      </div>

      @if (summary(); as s) {
        <div class="set-card">
          <h2>Rewards so far</h2>
          <dl class="rew-stats">
            <div>
              <dt>Waiting to be used</dt>
              <dd>{{ s.active }}</dd>
            </div>
            <div>
              <dt>Used</dt>
              <dd>{{ s.used }}</dd>
            </div>
            <div>
              <dt>Expired</dt>
              <dd>{{ s.expired }}</dd>
            </div>
            <div>
              <dt>Total taken off bills</dt>
              <dd><app-money [kobo]="s.discountGivenKobo" /></dd>
            </div>
          </dl>
        </div>
      }
    </div>
  `,
  styles: `
    .set-section {
      display: grid;
      gap: var(--gap);
    }
    .set-card {
      display: grid;
      gap: 20px;
      padding: 24px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .set-card__head {
      display: flex;
      gap: 14px;
      align-items: flex-start;
    }
    .set-card__icon {
      flex: 0 0 auto;
      width: 40px;
      height: 40px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--r-md);
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    h2 {
      margin: 0;
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--ink);
    }
    .set-card__title p,
    .set-note {
      margin: 4px 0 0;
      max-width: 72ch;
      color: var(--muted);
    }
    .set-toggle-row {
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--ink);
    }
    .set-grid,
    .rew-stats {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
    }
    .rew-stats {
      margin: 0;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    }
    .rew-stats dt {
      color: var(--muted);
    }
    .rew-stats dd {
      margin: 4px 0 0;
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--ink);
    }
    .set-error {
      margin: 0;
      color: var(--bad);
    }
  `,
})
export class SettingsRewardsComponent {
  readonly settings = inject(SettingsFormService);
  private readonly rewards = inject(RewardsApiService);
  private readonly toasts = inject(ToastService);
  private readonly currency = inject(CurrencyContextService);

  readonly enabled = signal(false);
  readonly payerPercent = signal('');
  readonly payerMax = signal('');
  readonly welcomePercent = signal('');
  readonly welcomeMax = signal('');
  readonly validDays = signal('');
  readonly error = signal('');
  readonly summary = signal<RewardsSummary | null>(null);
  readonly symbol = computed(() => this.currency.currency().symbol);

  constructor() {
    effect(() => {
      const business = this.settings.business();
      if (business) this.fill(business);
    });
    this.rewards
      .summary()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (summary) => this.summary.set(summary),
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not load the rewards report'), {
            warn: true,
          }),
      });
  }

  private fill(business: Business): void {
    this.enabled.set(business.rewardsEnabled === true);
    this.payerPercent.set(String(Number(business.rewardPayerPercent ?? 0)));
    this.payerMax.set(String((business.rewardPayerMaxKobo ?? 0) / 100));
    this.welcomePercent.set(String(Number(business.rewardWelcomePercent ?? 0)));
    this.welcomeMax.set(String((business.rewardWelcomeMaxKobo ?? 0) / 100));
    this.validDays.set(String(business.rewardValidDays ?? 60));
  }

  save(): void {
    if (this.settings.saving() || !this.settings.business()) return;
    const percents = [this.payerPercent(), this.welcomePercent()].map(Number);
    const limits = [this.payerMax(), this.welcomeMax()].map((v) => Math.round(Number(v) * 100));
    const days = Number(this.validDays());
    const problem = percents.some((p) => !(p >= 0 && p <= 100))
      ? 'Enter a percentage from 0 to 100.'
      : limits.some((l) => !(l >= 0))
        ? 'Enter a limit of 0 or more.'
        : !(Number.isInteger(days) && days >= 1 && days <= 365)
          ? 'Enter a whole number of days from 1 to 365.'
          : this.enabled() && percents.every((p) => p === 0)
            ? 'Set at least one discount above 0 before turning rewards on.'
            : '';
    this.error.set(problem);
    if (problem) return;
    this.settings.saveBusiness(
      {
        rewardsEnabled: this.enabled(),
        rewardPayerPercent: percents[0],
        rewardPayerMaxKobo: limits[0],
        rewardWelcomePercent: percents[1],
        rewardWelcomeMaxKobo: limits[1],
        rewardValidDays: days,
      },
      () => undefined,
    );
  }
}
