import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Branch } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSwitchComponent } from '../../ui/switch.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-delivery',
  imports: [UiButtonComponent, UiFormFieldComponent, UiInputComponent, UiSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <h2>Delivery</h2>
      <div class="set-card">
        <app-ui-form-field label="Enabled">
          <app-ui-switch
            label="Delivery enabled"
            [checked]="enabled()"
            (checkedChange)="enabled.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field
          label="Delivery fee (₦)"
          for="del-fee"
          hint="Amount charged to the customer"
        >
          <app-ui-input
            id="del-fee"
            type="number"
            min="0"
            step="100"
            [value]="fee()"
            (valueChange)="fee.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field
          label="Rider payout (₦)"
          for="del-payout"
          hint="Amount paid to the rider"
        >
          <app-ui-input
            id="del-payout"
            type="number"
            min="0"
            step="100"
            [value]="payout()"
            (valueChange)="payout.set($event)"
          />
        </app-ui-form-field>
        <app-ui-button [disabled]="settings.saving()" [loading]="settings.saving()" (click)="save()"
          >Save Delivery Settings</app-ui-button
        >
      </div>
    </div>
  `,
  styles: `
    .set-section {
      display: grid;
      gap: var(--gap);
    }
    .set-card {
      display: grid;
      gap: 16px;
      padding: 20px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    h2 {
      margin: 0;
      font-size: var(--fs-2xl);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.02em;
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
