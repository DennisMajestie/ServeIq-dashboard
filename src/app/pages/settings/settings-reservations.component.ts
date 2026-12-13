import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Branch } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSwitchComponent } from '../../ui/switch.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-reservations',
  imports: [UiButtonComponent, UiFormFieldComponent, UiInputComponent, UiSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <h2>Reservations</h2>
      <div class="set-card">
        <app-ui-form-field label="Enabled">
          <app-ui-switch
            label="Reservations enabled"
            [checked]="enabled()"
            (checkedChange)="enabled.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Allow online">
          <app-ui-switch
            label="Allow online"
            [checked]="allowOnline()"
            (checkedChange)="allowOnline.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Auto confirm">
          <app-ui-switch
            label="Auto confirm"
            [checked]="autoConfirm()"
            (checkedChange)="autoConfirm.set($event)"
          />
        </app-ui-form-field>
        <div class="set-grid">
          <app-ui-form-field label="Opening time" for="res-open">
            <app-ui-input
              id="res-open"
              type="time"
              [value]="opening()"
              (valueChange)="opening.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Closing time" for="res-close">
            <app-ui-input
              id="res-close"
              type="time"
              [value]="closing()"
              (valueChange)="closing.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Max party size" for="res-party">
            <app-ui-input
              id="res-party"
              type="number"
              min="1"
              max="50"
              [value]="party()"
              (valueChange)="party.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Advance days" for="res-advance">
            <app-ui-input
              id="res-advance"
              type="number"
              min="1"
              max="90"
              [value]="advance()"
              (valueChange)="advance.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Duration (minutes)" for="res-duration">
            <app-ui-input
              id="res-duration"
              type="number"
              min="15"
              step="15"
              [value]="duration()"
              (valueChange)="duration.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Slot interval (minutes)" for="res-slot">
            <app-ui-input
              id="res-slot"
              type="number"
              min="5"
              step="5"
              [value]="slot()"
              (valueChange)="slot.set($event)"
            />
          </app-ui-form-field>
        </div>
        <app-ui-button [disabled]="settings.saving()" [loading]="settings.saving()" (click)="save()"
          >Save Reservation Settings</app-ui-button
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
    .set-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class SettingsReservationsComponent {
  readonly settings = inject(SettingsFormService);
  readonly enabled = signal(false);
  readonly allowOnline = signal(true);
  readonly autoConfirm = signal(false);
  readonly opening = signal('11:00');
  readonly closing = signal('22:00');
  readonly party = signal('12');
  readonly advance = signal('30');
  readonly duration = signal('90');
  readonly slot = signal('30');

  constructor() {
    this.settings.loadBranch(this.settings.selectedBranchId(), (branch: Branch) => {
      const reservation = branch.settings?.reservation;
      if (!reservation) return;
      this.enabled.set(reservation.enabled === true);
      this.allowOnline.set(reservation.allow_online !== false);
      this.autoConfirm.set(reservation.auto_confirm === true);
      this.opening.set(reservation.opening_time || '11:00');
      this.closing.set(reservation.closing_time || '22:00');
      this.party.set(String(reservation.max_party_size ?? 12));
      this.advance.set(String(reservation.advance_days ?? 30));
      this.duration.set(String(reservation.default_duration_minutes ?? 90));
      this.slot.set(String(reservation.slot_interval_minutes ?? 30));
    });
  }

  save(): void {
    const reservation = {
      enabled: this.enabled(),
      allow_online: this.allowOnline(),
      auto_confirm: this.autoConfirm(),
      opening_time: this.opening(),
      closing_time: this.closing(),
      max_party_size: Math.max(1, Number(this.party())),
      advance_days: Math.max(1, Number(this.advance())),
      default_duration_minutes: Math.max(15, Number(this.duration())),
      slot_interval_minutes: Math.max(5, Number(this.slot())),
    };
    this.settings.saveBranchSettings(
      this.settings.selectedBranchId(),
      { reservation },
      'Reservation settings saved',
    );
  }
}
