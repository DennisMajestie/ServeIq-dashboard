import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';

/** A staff PIN is exactly four digits. */
export function isValidStaffPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export interface StaffResetPinDialogData {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
}

/** Confirmation step for a PIN reset; the manager enters the new 4-digit PIN here. */
@Component({
  selector: 'app-staff-reset-pin-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.title">
      <form class="stf-form" (submit)="submit($event)" novalidate>
        <p class="stf-hint">{{ data.message }}</p>
        <app-ui-form-field
          label="New PIN"
          for="stf-new-pin"
          hint="Enter exactly 4 digits."
          [required]="true"
          [error]="pinError()"
        >
          <app-ui-input id="stf-new-pin" [value]="pin()" (valueChange)="pin.set($event)" />
        </app-ui-form-field>
        <div dialog-actions class="stf-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button [disabled]="!valid()" (click)="submit($event)">{{
            data.confirmLabel
          }}</app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .stf-form {
      display: grid;
      gap: 14px;
      min-width: min(360px, 84vw);
    }
    .stf-hint {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--well);
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .stf-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class StaffResetPinDialogComponent {
  readonly data = inject<StaffResetPinDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<string | undefined>);
  readonly pin = signal('');
  readonly valid = computed(() => isValidStaffPin(this.pin().trim()));
  readonly pinError = computed(() =>
    this.pin() && !this.valid() ? 'PIN must be exactly 4 digits.' : '',
  );

  close(value: string | undefined): void {
    this.ref.close(value);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (!this.valid()) return;
    this.close(this.pin().trim());
  }
}
