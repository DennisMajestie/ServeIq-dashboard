import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Branch } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSwitchComponent } from '../../ui/switch.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-delivery',
  imports: [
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
          <span class="set-card__icon"><app-ui-icon name="delivery" [size]="20" /></span>
          <div class="set-card__title">
            <h2>Home Delivery</h2>
            <p>
              Let customers order for home delivery on the public menu. These orders are prepaid by
              the customer, and riders assigned from the Delivery Board accept and complete each
              run.
            </p>
          </div>
        </header>

        <div class="set-toggle-row">
          <app-ui-switch
            label="Delivery enabled"
            [checked]="enabled()"
            (checkedChange)="enabled.set($event)"
          />
          <span class="set-toggle-state" [class.is-on]="enabled()">
            {{ enabled() ? 'Home delivery enabled' : 'Home delivery disabled' }}
          </span>
        </div>

        <div class="set-grid set-grid--2">
          <app-ui-form-field
            label="Delivery fee"
            for="del-fee"
            hint="Flat fee customers pay for every delivery. E.g. ₦1,500."
          >
            <app-ui-input
              id="del-fee"
              type="number"
              min="0"
              step="100"
              placeholder="e.g. 1500"
              [value]="fee()"
              (valueChange)="fee.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field
            label="Rider payout"
            for="del-payout"
            hint="What each rider earns per completed delivery. E.g. ₦1,000."
          >
            <app-ui-input
              id="del-payout"
              type="number"
              min="0"
              step="100"
              placeholder="e.g. 1000"
              [value]="payout()"
              (valueChange)="payout.set($event)"
            />
          </app-ui-form-field>
        </div>
      </div>

      <app-ui-button [disabled]="settings.saving()" [loading]="settings.saving()" (click)="save()">
        Save Delivery Settings
      </app-ui-button>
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
    .set-card__title h2 {
      margin: 0;
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.02em;
    }
    .set-card__title p {
      margin: 6px 0 0;
      color: var(--muted);
      font-size: var(--fs-sm);
      line-height: 1.5;
      max-width: 640px;
    }
    .set-toggle-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .set-toggle-state {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--muted);
    }
    .set-toggle-state.is-on {
      color: var(--accent-text);
    }
    .set-grid {
      display: grid;
      gap: 16px;
    }
    .set-grid--2 {
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    }
  `,
})
export class SettingsDeliveryComponent {
  readonly settings = inject(SettingsFormService);
  readonly enabled = signal(false);
  readonly fee = signal('0');
  readonly payout = signal('0');

  constructor() {
    this.settings.loadBranch(this.settings.selectedBranchId(), (branch: Branch) => {
      const delivery = branch.settings?.delivery;
      this.enabled.set(delivery?.enabled === true);
      this.fee.set(String((delivery?.fee_kobo ?? 0) / 100));
      this.payout.set(String((delivery?.rider_payout_kobo ?? 0) / 100));
    });
  }

  save(): void {
    const settings = {
      delivery: {
        enabled: this.enabled(),
        fee_kobo: Math.max(0, Math.round(Number(this.fee()) * 100)),
        rider_payout_kobo: Math.max(0, Math.round(Number(this.payout()) * 100)),
      },
    };
    this.settings.saveBranchSettings(
      this.settings.selectedBranchId(),
      settings,
      'Delivery settings saved',
    );
  }
}
