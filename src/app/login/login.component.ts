import { A11yModule } from '@angular/cdk/a11y';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService, NETWORK_ERROR_MESSAGE } from '@ombria/shared';
import { PermissionService } from '../core/permission.service';
import { ThemeService } from '../core/theme.service';
import { ToastService } from '../core/toast.service';
import { UiButtonComponent } from '../ui/button.component';
import { UiCheckboxComponent } from '../ui/checkbox.component';
import { DialogService } from '../ui/dialog.service';
import { UiFormFieldComponent } from '../ui/form-field.component';
import { UiInputComponent } from '../ui/input.component';

export interface LoginAlertData {
  readonly title: string;
  readonly message: string;
}

@Component({
  selector: 'app-login-alert',
  imports: [A11yModule, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="login-alert"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="data.title"
      cdkTrapFocus
    >
      <h2>{{ data.title }}</h2>
      <p>{{ data.message }}</p>
      <app-ui-button (click)="ref.close()">OK</app-ui-button>
    </div>
  `,
  styles: `
    .login-alert {
      min-width: 280px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-xl);
      color: var(--ink);
    }
    p {
      margin: 0;
      color: var(--muted);
    }
  `,
})
export class LoginAlertComponent {
  readonly data = inject<LoginAlertData>(DIALOG_DATA);
  readonly ref = inject(DialogRef);
}

@Component({
  selector: 'app-forgot-password-dialog',
  imports: [A11yModule, UiButtonComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-label="Reset Password"
      cdkTrapFocus
      (submit)="submit($event)"
    >
      <h2>Reset Password</h2>
      <app-ui-form-field label="Email Address" for="reset-email" [error]="error()">
        <app-ui-input
          id="reset-email"
          type="email"
          placeholder="name@business.com"
          [value]="email()"
          [error]="error()"
          (valueChange)="email.set($event)"
        />
      </app-ui-form-field>
      <div class="actions">
        <app-ui-button variant="secondary" type="button" (click)="ref.close()"
          >Cancel</app-ui-button
        >
        <app-ui-button type="submit">Send Reset Link</app-ui-button>
      </div>
    </form>
  `,
  styles: `
    .dialog {
      min-width: 300px;
      display: grid;
      gap: 14px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-xl);
      color: var(--ink);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class ForgotPasswordDialogComponent {
  readonly ref = inject(DialogRef);
  readonly email = signal('');
  readonly error = signal('');

  submit(event: Event): void {
    event.preventDefault();
    if (!this.email().trim()) {
      this.error.set('Please enter your email');
      return;
    }
    this.ref.close(this.email().trim());
  }
}

@Component({
  selector: 'app-login',
  imports: [
    RouterLink,
    UiButtonComponent,
    UiCheckboxComponent,
    UiFormFieldComponent,
    UiInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      @if (isBooting()) {
        <div class="boot" role="status">Opening dashboard...</div>
      } @else {
        <form class="card" (submit)="onSubmit($event)" novalidate>
          <div class="head">
            <span class="mark" aria-hidden="true">S</span>
            <h1>Welcome back</h1>
            <p>Enter your credentials to manage your floor.</p>
          </div>

          <app-ui-form-field
            label="Email Address"
            for="email"
            [required]="true"
            [error]="emailError()"
          >
            <app-ui-input
              id="email"
              type="email"
              placeholder="name@restaurant.com"
              autocomplete="email"
              [value]="email()"
              [error]="emailError()"
              (valueChange)="email.set($event)"
            />
          </app-ui-form-field>

          <app-ui-form-field
            label="Password"
            for="password"
            [required]="true"
            [error]="passwordError()"
          >
            <div class="password">
              <app-ui-input
                id="password"
                [type]="showPassword() ? 'text' : 'password'"
                placeholder="••••••••"
                autocomplete="current-password"
                [value]="password()"
                [error]="passwordError()"
                (valueChange)="password.set($event)"
              />
              <button
                type="button"
                class="reveal"
                [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                (click)="showPassword.set(!showPassword())"
              >
                {{ showPassword() ? 'Hide' : 'Show' }}
              </button>
            </div>
          </app-ui-form-field>

          <div class="row">
            <app-ui-checkbox
              label="Remember me"
              [checked]="remember()"
              (checkedChange)="remember.set($event)"
            />
            <button type="button" class="link" (click)="forgotPassword()">Forgot password?</button>
          </div>

          <app-ui-button type="submit" [disabled]="isLoading()" [loading]="isLoading()">
            {{ isLoading() ? 'Signing in...' : 'Sign In' }}
          </app-ui-button>

          <p class="signup">Don't have an account? <a routerLink="/register">Sign Up</a></p>
          <button type="button" class="link theme" (click)="theme.toggle()">
            {{ theme.mode() === 'dark' ? 'Use light theme' : 'Use dark theme' }}
          </button>
        </form>
      }
    </main>
  `,
  styles: `
    .login {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 20px;
    }
    .card {
      width: min(440px, 100%);
      display: grid;
      gap: 16px;
      padding: 28px;
      border-radius: var(--r-lg);
      background: var(--card);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
    }
    .head {
      display: grid;
      justify-items: center;
      gap: 6px;
      margin-bottom: 8px;
    }
    .mark {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: var(--r-md);
      background: var(--accent);
      color: var(--accent-ink);
      font-size: var(--fs-2xl);
      font-weight: 700;
    }
    h1 {
      margin: 0;
      font-size: var(--fs-2xl);
      color: var(--ink);
    }
    p {
      margin: 0;
      color: var(--muted);
      text-align: center;
    }
    .password {
      position: relative;
    }
    .reveal {
      position: absolute;
      right: 8px;
      top: 8px;
      height: 24px;
      border: 0;
      background: none;
      color: var(--muted);
      cursor: pointer;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .link {
      border: 0;
      background: none;
      color: var(--info);
      cursor: pointer;
      font: inherit;
      font-weight: 600;
    }
    .signup {
      font-size: var(--fs-md);
    }
    .theme {
      justify-self: center;
    }
    .boot {
      color: var(--muted);
      font-size: var(--fs-lg);
    }
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  readonly theme = inject(ThemeService);

  readonly email = signal('');
  readonly password = signal('');
  readonly emailError = signal('');
  readonly passwordError = signal('');
  readonly showPassword = signal(false);
  readonly remember = signal(false);
  readonly isLoading = signal(false);
  readonly isBooting = signal(false);

  constructor() {
    const token = this.route.snapshot.queryParamMap.get('token');
    const role = this.route.snapshot.queryParamMap.get('role') || localStorage.getItem('userRole');
    if (token) {
      this.isBooting.set(true);
      this.auth.setToken(token);
      if (role) localStorage.setItem('userRole', role);
      const done = () => {
        this.isBooting.set(false);
        void this.router.navigateByUrl(this.redirectFor(role), { replaceUrl: true });
      };
      this.permissions.loadPermissions().subscribe({ next: done, error: done });
    }
  }

  forgotPassword(): void {
    const ref = this.dialogs.open(ForgotPasswordDialogComponent, {});
    ref.closed.subscribe((result) => {
      if (typeof result !== 'string' || !result) return;
      this.auth.forgotPassword({ email: result }).subscribe({
        next: (response) =>
          void this.router.navigate(['/reset-password'], {
            queryParams: { token: response.token },
          }),
        error: (error) =>
          this.alert('Reset Failed', error?.serverMessage || error?.message || 'Please try again.'),
      });
    });
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    if (this.isLoading()) return;
    if (!this.email() || !this.password()) {
      this.alert(
        'Missing Fields',
        'Please enter both email and password to access your dashboard.',
      );
      return;
    }
    this.isLoading.set(true);
    this.auth.login(this.email(), this.password()).subscribe({
      next: () => {
        const finish = () => {
          this.isLoading.set(false);
          void this.router.navigateByUrl(this.redirectFor(localStorage.getItem('userRole')));
        };
        this.permissions.loadPermissions().subscribe({ next: finish, error: finish });
      },
      error: (error) => {
        this.isLoading.set(false);
        const status = error?.statusCode ?? error?.status;
        if (status === 401) this.alert('Authentication Failed', 'Invalid email or password');
        else if (status === 0 || error?.serverMessage === NETWORK_ERROR_MESSAGE)
          this.alert('Connection Error', NETWORK_ERROR_MESSAGE);
        else
          this.alert('Login Failed', error?.serverMessage || error?.message || 'Please try again.');
      },
    });
  }

  private redirectFor(role: string | null): string {
    if (role === 'super_admin') return '/admin/dashboard';
    if (role === 'rider') return '/delivery';
    return '/dashboard';
  }

  private alert(title: string, message: string): void {
    this.toasts.toast(`${title}: ${message}`, { warn: true });
    this.dialogs.open(LoginAlertComponent, { title, message });
  }
}
