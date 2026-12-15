import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Branch } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSwitchComponent } from '../../ui/switch.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-reservations',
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
          <span class="set-card__icon"><app-ui-icon name="calendar" [size]="20" /></span>
          <div class="set-card__title">
            <h2>Table Reservations</h2>
            <p>
              Let customers book tables online on the public menu and manage bookings from the
              Reservations page. Customers only see times with free tables.
            </p>
          </div>
        </header>

        <div class="set-toggle-row">
          <app-ui-switch
            label="Reservations enabled"
            [checked]="enabled()"
            (checkedChange)="enabled.set($event)"
          />
          <span class="set-toggle-state" [class.is-on]="enabled()">
            {{ enabled() ? 'Reservations enabled' : 'Reservations disabled' }}
          </span>
        </div>

        <div class="set-grid set-grid--2">
          <div class="set-toggle-card">
            <div class="set-toggle-card__text">
              <strong>Allow online booking</strong>
              <p>Show the Book a Table option on the public menu.</p>
            </div>
            <app-ui-switch
              label="Allow online booking"
              [checked]="allowOnline()"
              (checkedChange)="allowOnline.set($event)"
            />
          </div>
          <div class="set-toggle-card">
            <div class="set-toggle-card__text">
              <strong>Auto-confirm bookings</strong>
              <p>Confirm bookings instantly instead of leaving them pending.</p>
            </div>
            <app-ui-switch
              label="Accept bookings automatically"
              [checked]="autoConfirm()"
              (checkedChange)="autoConfirm.set($event)"
            />
          </div>
        </div>

        <div class="set-grid set-grid--2">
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
        </div>

        <div class="set-grid set-grid--2">
          <app-ui-form-field
            label="Largest group"
            for="res-party"
            hint="Largest party a customer can book for online."
          >
            <app-ui-input
              id="res-party"
              type="number"
              min="1"
              max="50"
              placeholder="e.g. 12"
              [value]="party()"
              (valueChange)="party.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field
            label="How many days ahead guests can book"
            for="res-advance"
            hint="How far ahead customers can book. E.g. 30."
          >
            <app-ui-input
              id="res-advance"
              type="number"
              min="1"
              max="90"
              placeholder="e.g. 30"
              [value]="advance()"
              (valueChange)="advance.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field
            label="How long a booking lasts (minutes)"
            for="res-duration"
            hint="How long a booking reserves a table for."
          >
            <app-ui-input
              id="res-duration"
              type="number"
              min="15"
              step="15"
              placeholder="e.g. 90"
              [value]="duration()"
              (valueChange)="duration.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field
            label="Minutes between booking times"
            for="res-slot"
            hint="For example, 30 offers 6:00, 6:30 and 7:00."
          >
            <app-ui-input
              id="res-slot"
              type="number"
              min="5"
              step="5"
              placeholder="e.g. 30"
              [value]="slot()"
              (valueChange)="slot.set($event)"
            />
          </app-ui-form-field>
        </div>
      </div>

      <app-ui-button [disabled]="settings.saving()" [loading]="settings.saving()" (click)="save()">
        Save Reservation Settings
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
    .set-toggle-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 16px;
      background: var(--well);
      border: 1px solid var(--line);
      border-radius: var(--r-md);
    }
    .set-toggle-card__text strong {
      display: block;
      font-size: var(--fs-md);
      font-weight: 600;
      color: var(--ink);
    }
    .set-toggle-card__text p {
      margin: 4px 0 0;
      color: var(--muted);
      font-size: var(--fs-xs);
      line-height: 1.4;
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
