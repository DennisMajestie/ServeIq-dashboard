import { A11yModule } from '@angular/cdk/a11y';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService, NETWORK_ERROR_MESSAGE } from '@ombria/shared';
import { PermissionService } from '../core/permission.service';
import { ToastService } from '../core/toast.service';
import { UiButtonComponent } from '../ui/button.component';
import { UiCheckboxComponent } from '../ui/checkbox.component';
import { DialogService } from '../ui/dialog.service';
import { UiFormFieldComponent } from '../ui/form-field.component';
import { UiIconComponent } from '../ui/icon.component';
import { UiInputComponent } from '../ui/input.component';

export interface LoginAlertData {
  readonly title: string;
  readonly message: string;
  readonly mark?: string;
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
      <div class="login-alert__mark" aria-hidden="true">{{ data.mark || '!' }}</div>
      <h2>{{ data.title }}</h2>
      <p>{{ data.message }}</p>
      <div class="login-alert__actions">
        <app-ui-button variant="brand" (click)="ref.close()">OK</app-ui-button>
      </div>
      <span class="login-alert__progress" aria-hidden="true"></span>
    </div>
  `,
  styles: `
    .login-alert {
      min-width: 300px;
      display: grid;
      justify-items: center;
      position: relative;
      padding: 12px 8px 20px;
      text-align: center;
    }
    .login-alert__mark {
      width: 68px;
      height: 68px;
      display: grid;
      place-items: center;
      border: 2px solid var(--brand);
      border-radius: var(--r-full);
      background: var(--brand-soft);
      color: var(--brand-deep);
      font-size: 36px;
      font-weight: 300;
      line-height: 1;
      margin-bottom: 16px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-2xl);
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--ink);
    }
    p {
      margin: 8px 0 0;
      color: var(--muted);
      font-size: var(--fs-md);
      line-height: 1.5;
    }
    .login-alert__actions {
      margin-top: 22px;
      width: 100%;
    }
    .login-alert__actions app-ui-button {
      width: 100%;
      border-radius: var(--r-full) !important;
    }
    .login-alert__progress {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 26%;
      height: 3px;
      border-radius: var(--r-full);
      background: var(--brand);
      animation: login-alert-progress 1.6s var(--ease) infinite;
    }
    @keyframes login-alert-progress {
      0% {
        transform: translateX(0);
      }
      100% {
        transform: translateX(285%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .login-alert__progress {
        animation: none;
      }
    }
  `,
})
export class LoginAlertComponent {
  readonly data = inject<LoginAlertData>(DIALOG_DATA);
  readonly ref = inject(DialogRef);
}

@Component({
  selector: 'app-login-success-dialog',
  imports: [A11yModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="login-success" role="status" aria-live="polite" cdkTrapFocus>
      <div class="login-success__mark" aria-hidden="true">✓</div>
      <h2>Welcome Back!</h2>
      <p>Establishing secure session...</p>
      <span class="login-success__progress" aria-hidden="true"></span>
    </div>
  `,
  styles: `
    .login-success {
      min-width: 320px;
      display: grid;
      justify-items: center;
      position: relative;
      padding: 12px 8px 20px;
      text-align: center;
    }
    .login-success__mark {
      width: 68px;
      height: 68px;
      display: grid;
      place-items: center;
      border: 2px solid var(--brand);
      border-radius: var(--r-full);
      background: var(--brand-soft);
      color: var(--brand-deep);
      font-size: 40px;
      font-weight: 300;
      margin-bottom: 16px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-2xl);
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--ink);
    }
    p {
      margin: 8px 0 0;
      color: var(--muted);
      line-height: 1.5;
    }
    .login-success__progress {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 26%;
      height: 3px;
      border-radius: var(--r-full);
      background: var(--brand);
      animation: login-success-progress 1.6s var(--ease) infinite;
    }
    @keyframes login-success-progress {
      0% {
        transform: translateX(0);
      }
      100% {
        transform: translateX(285%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .login-success__progress {
        animation: none;
      }
    }
  `,
})
export class LoginSuccessDialogComponent {}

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
      gap: 16px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-2xl);
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--ink);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .actions app-ui-button {
      border-radius: var(--r-full) !important;
    }
    .actions app-ui-button[variant='secondary'] {
      background: var(--card) !important;
      color: var(--ink) !important;
      border-color: var(--line-2) !important;
      box-shadow: none !important;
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
    UiIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      @if (isBooting()) {
        <div class="boot" role="status">Opening dashboard...</div>
      } @else {
        <form class="card" (submit)="onSubmit($event)" novalidate>
          <div class="head">
            <img class="logo" src="/ServeIQ.png" alt="ServeIQ" />
            <h1>Welcome in!</h1>
            <p>Enter credentials to manage your Command Centre.</p>
          </div>

          <app-ui-form-field
            label="Email Address"
            for="email"
            [required]="true"
            [error]="emailError()"
          >
            <div class="field-wrap">
              <app-ui-input
                id="email"
                type="email"
                placeholder="name@restaurant.com"
                autocomplete="email"
                [value]="email()"
                [error]="emailError()"
                (valueChange)="email.set($event)"
              />
              <app-ui-icon name="user" class="field-ico" aria-hidden="true" />
            </div>
          </app-ui-form-field>

          <app-ui-form-field
            label="Password"
            for="password"
            [required]="true"
            [error]="passwordError()"
          >
            <div class="field-wrap">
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
                class="field-ico field-ico--btn"
                [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                (click)="showPassword.set(!showPassword())"
              >
                <app-ui-icon [name]="showPassword() ? 'eyeOff' : 'eye'" aria-hidden="true" />
              </button>
            </div>
          </app-ui-form-field>

          <div class="row">
            <app-ui-checkbox
              label="Remember me"
              [checked]="remember()"
              (checkedChange)="remember.set($event)"
            />
          </div>

          <!-- Lets Enter submit the form: browsers need a native submit button for that. -->
          <button type="submit" hidden tabindex="-1" aria-hidden="true"></button>
          <app-ui-button type="submit" size="lg" [disabled]="isLoading()" [loading]="isLoading()">
            <span>{{ isLoading() ? 'Signing in...' : 'Sign In' }}</span>
          </app-ui-button>

          <p class="signup">Don't have an account? <a routerLink="/register">Sign Up</a></p>
          <p class="support">Need help? <a href="#" (click)="contactSupport($event)">Contact Support</a></p>
        </form>

        <footer class="foot">
          <span class="status"><i class="dot"></i> SYSTEM OPERATIONAL</span>
          <span class="ver">v2.4.0-ADMIN</span>
        </footer>
      }
    </main>
  `,
  styles: `
    .login {
      --login-accent: var(--brand);
      --login-accent-ink: var(--brand-ink);
      --login-accent-soft: var(--brand-soft);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 24px;
      padding: 32px 20px 20px;
      background:
        radial-gradient(
          120% 80% at 50% -10%,
          color-mix(in oklab, var(--brand) 9%, transparent),
          transparent 62%
        ),
        var(--bg);
    }
    .card {
      width: min(440px, 100%);
      display: grid;
      gap: 18px;
      padding: 36px 32px;
      border-radius: var(--r-lg);
      background: var(--card);
      border: 1px solid var(--line);
      box-shadow:
        inset 0 3px 0 var(--brand),
        var(--shadow-lg);
    }
    .head {
      display: grid;
      justify-items: center;
      gap: 6px;
      margin-bottom: 8px;
      text-align: center;
    }
    .logo {
      height: 112px;
      width: auto;
      max-width: 100%;
      object-fit: contain;
      margin-bottom: 8px;
    }
    h1 {
      margin: 6px 0 0;
      font-size: clamp(var(--fs-3xl), 5vw, var(--fs-4xl));
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.1;
      color: var(--ink);
    }
    p {
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-md);
      line-height: 1.5;
    }
    .field-wrap {
      position: relative;
    }
    .field-ico {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--brand-deep);
      pointer-events: none;
      opacity: 0.75;
    }
    .field-ico--btn {
      pointer-events: auto;
      background: none;
      border: 0;
      cursor: pointer;
      padding: 4px;
      display: grid;
      place-items: center;
      opacity: 0.7;
    }
    .field-ico--btn:hover {
      opacity: 1;
      color: var(--brand-deep);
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
      color: var(--login-accent);
      cursor: pointer;
      font: inherit;
      font-weight: 600;
      text-decoration: none;
    }
    .link:hover {
      color: var(--brand-deep);
      text-decoration: underline;
    }
    app-ui-button {
      width: 100%;
      background: var(--login-accent) !important;
      color: var(--login-accent-ink) !important;
      border-color: var(--login-accent) !important;
      height: 48px;
      border-radius: var(--r-full) !important;
      font-size: var(--fs-lg);
      box-shadow: 0 8px 18px -10px var(--brand) !important;
      transition:
        background var(--ease) 0.18s,
        transform var(--ease) 0.18s;
    }
    app-ui-button:hover:not([disabled]) {
      background: var(--brand-deep) !important;
      transform: translateY(-1px);
    }
    app-ui-button[disabled] {
      opacity: 0.6;
    }
    .signup {
      font-size: var(--fs-md);
      text-align: center;
      margin-top: 4px;
    }
    .signup a,
    .support a {
      color: var(--brand-deep);
      font-weight: 600;
      text-decoration: none;
      border-bottom: 1px solid var(--brand-soft);
    }
    .signup a:hover,
    .support a:hover {
      color: var(--brand);
      border-bottom-color: var(--brand);
    }
    .support {
      font-size: var(--fs-sm);
      text-align: center;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 16px;
      font-size: var(--fs-xs);
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--good);
      box-shadow: 0 0 0 3px var(--good-soft);
      animation: breathe 2s ease-in-out infinite;
    }
    @keyframes breathe {
      0%, 100% { opacity: 0.5; }
      50% { opacity: 1; }
    }
    .boot {
      color: var(--muted);
      font-size: var(--fs-lg);
    }
    @media (max-width: 480px) {
      .login {
        padding: 20px 14px 16px;
        gap: 18px;
      }
      .card {
        padding: 28px 20px;
        gap: 16px;
      }
      .logo {
        height: 88px;
      }
      .foot {
        font-size: var(--fs-2xs);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .dot {
        animation: none;
      }
      app-ui-button {
        transition: none;
      }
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

  readonly email = signal('');
  readonly password = signal('');
  readonly emailError = signal('');
  readonly passwordError = signal('');
  readonly showPassword = signal(false);
  readonly remember = signal(false);
  readonly isLoading = signal(false);
  readonly isBooting = signal(false);
  private successRef: { close: () => void } | null = null;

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

  contactSupport(event: Event): void {
    event.preventDefault();
    this.toasts.toast('Message support on WhatsApp: 0701 036 1332');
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
        this.successRef = this.dialogs.open(LoginSuccessDialogComponent, {});
        const finish = () => {
          this.successRef?.close();
          this.successRef = null;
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
    this.dialogs.open(LoginAlertComponent, { title, message, mark: '!' });
  }
}
