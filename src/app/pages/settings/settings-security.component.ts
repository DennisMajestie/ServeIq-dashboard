import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { ToastService } from '../../core/toast.service';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-security',
  imports: [UiButtonComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <h2>Security</h2>
      <div class="set-card">
        <app-ui-form-field label="New password" for="sec-new" [required]="true">
          <app-ui-input
            id="sec-new"
            type="password"
            [value]="password()"
            (valueChange)="password.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Confirm password" for="sec-confirm" [required]="true">
          <app-ui-input
            id="sec-confirm"
            type="password"
            [value]="confirm()"
            (valueChange)="confirm.set($event)"
          />
        </app-ui-form-field>
        <app-ui-button
          [disabled]="settings.saving() || !password() || !confirm()"
          [loading]="settings.saving()"
          (click)="save()"
        >
          Update Password
        </app-ui-button>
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
export class SettingsSecurityComponent {
  readonly settings = inject(SettingsFormService);
  private readonly toasts = inject(ToastService);
  readonly password = signal('');
  readonly confirm = signal('');

  save(): void {
    const password = this.password();
    if (password.length < 8) {
      this.toasts.toast('Password must be at least 8 characters', { warn: true });
      return;
    }
    if (password !== this.confirm()) {
      this.toasts.toast('Passwords do not match', { warn: true });
      return;
    }
    this.settings.updatePassword(password, () => {
      this.password.set('');
      this.confirm.set('');
    });
  }
}
