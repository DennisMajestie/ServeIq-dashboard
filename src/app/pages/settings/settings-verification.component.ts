import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-verification',
  imports: [UiBadgeComponent, UiButtonComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <h2>Email Verification</h2>
      <div class="set-card">
        <p><span class="muted">Email:</span> {{ email() }}</p>
        @if (verified()) {
          <app-ui-badge tone="good">Verified</app-ui-badge>
        } @else {
          <app-ui-button
            variant="secondary"
            [disabled]="sending()"
            [loading]="sending()"
            (click)="send()"
          >
            {{ sending() ? 'Sending...' : 'Send Code' }}
          </app-ui-button>
          @if (sent()) {
            <app-ui-form-field label="Verification code" for="ver-code">
              <app-ui-input id="ver-code" [value]="code()" (valueChange)="code.set($event)" />
            </app-ui-form-field>
            <app-ui-button
              [disabled]="settings.verifying() || !code()"
              [loading]="settings.verifying()"
              (click)="verify()"
            >
              {{ settings.verifying() ? 'Verifying...' : 'Verify' }}
            </app-ui-button>
          }
        }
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
    p {
      margin: 0;
      font-size: var(--fs-md);
    }
    .muted {
      color: var(--muted);
      font-weight: 600;
    }
  `,
})
export class SettingsVerificationComponent {
  readonly settings = inject(SettingsFormService);
  readonly email = computed(() => this.settings.profile()?.email ?? '');
  readonly code = signal('');
  readonly sending = this.settings.sendingCode;
  readonly sent = signal(false);
  readonly verified = signal(false);

  send(): void {
    if (this.sending()) return;
    this.settings.sendCode(() => this.sent.set(true));
  }

  verify(): void {
    const otp = this.code();
    if (!otp || this.settings.verifying()) return;
    this.settings.verifyEmail(otp, () => this.verified.set(true));
  }
}
