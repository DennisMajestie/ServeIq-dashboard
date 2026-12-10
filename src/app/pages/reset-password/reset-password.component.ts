import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';

@Component({
  selector: 'app-reset-password',
  imports: [RouterLink, UiButtonComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="reset">
      <form class="card reset-card" (submit)="onSubmit($event)" novalidate>
        <div class="reset-head">
          <span class="reset-eyebrow">AUTHENTICATION</span>
          <h1>Reset Password</h1>
          <p class="muted">Enter your new password below.</p>
        </div>

        <app-ui-form-field label="New Password" for="reset-new" [required]="true">
          <app-ui-input
            id="reset-new"
            type="password"
            placeholder="Min. 8 characters"
            [value]="password()"
            (valueChange)="password.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Confirm Password" for="reset-confirm" [required]="true">
          <app-ui-input
            id="reset-confirm"
            type="password"
            placeholder="Re-enter password"
            [value]="confirm()"
            (valueChange)="confirm.set($event)"
          />
        </app-ui-form-field>

        <app-ui-button
          [disabled]="isLoading() || !token() || !password() || !confirm()"
          [loading]="isLoading()"
          (click)="onSubmit()"
        >
          {{ isLoading() ? 'Resetting...' : 'Reset Password' }}
        </app-ui-button>

        @if (!token()) {
          <p class="muted">This reset link is missing a token.</p>
        }

        <p class="reset-back muted"><a routerLink="/login">Back to sign in</a></p>
      </form>
    </main>
  `,
  styles: `
    .reset {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 20px;
    }
    .reset-card {
      width: min(440px, 100%);
      display: grid;
      gap: 14px;
      padding: 28px;
      border-radius: var(--r-lg);
      background: var(--card);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
    }
    .reset-head {
      display: grid;
      gap: 4px;
    }
    .reset-head h1,
    .reset-head p {
      margin: 0;
    }
    .reset-eyebrow {
      font-size: var(--fs-xs);
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--accent);
    }
    .reset-back {
      margin: 0;
      text-align: center;
      font-size: var(--fs-md);
    }
  `,
})
export class ResetPasswordComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);

  readonly token = signal(this.route.snapshot.queryParamMap.get('token') || '');
  readonly password = signal('');
  readonly confirm = signal('');
  readonly isLoading = signal(false);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.token.set(params.get('token') || '');
    });
  }

  onSubmit(event?: Event): void {
    event?.preventDefault();
    if (this.isLoading() || !this.token()) return;
    if (!this.password() || this.password().length < 8) {
      this.toasts.toast('Password too short: Must be at least 8 characters', { warn: true });
      return;
    }
    if (this.password() !== this.confirm()) {
      this.toasts.toast('Passwords do not match', { warn: true });
      return;
    }
    this.isLoading.set(true);
    this.auth.resetPassword({ token: this.token(), password: this.password() }).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.toasts.toast('Password Reset');
        void this.router.navigate(['/login']);
      },
      error: (err: any) => {
        this.isLoading.set(false);
        this.toasts.toast(err?.error?.message || 'Invalid or expired token', { warn: true });
      },
    });
  }
}
