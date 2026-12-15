import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';

/** Same minimum the field hint states and Reset Password enforces (#56). */
const MIN_PASSWORD_LENGTH = 8;

/** The types the server accepts. */
const BUSINESS_TYPES: readonly UiOption[] = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'bar', label: 'Bar' },
  { value: 'lounge', label: 'Lounge' },
  { value: 'club', label: 'Club' },
  { value: 'cafe', label: 'Café' },
];

@Component({
  selector: 'app-register',
  imports: [
    RouterLink,
    UiButtonComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="reg">
      <form class="card reg-card" (submit)="onFormSubmit($event)" novalidate>
        <div class="reg-head">
          <img class="reg-logo" src="/ServeIQ.png" alt="ServeIQ" />
          <h1>Create your account</h1>
          <p class="muted">Step {{ step() }} of 2: {{ stepTitle() }}</p>
        </div>

        <div
          class="reg-progress"
          role="progressbar"
          [attr.aria-valuenow]="step()"
          aria-valuemin="1"
          aria-valuemax="2"
        >
          <span [style.width.%]="step() * 50"></span>
        </div>

        @if (step() === 1) {
          <section class="reg-step">
            <h2>Your business</h2>
            <p class="muted">Tell us about your place.</p>
            <app-ui-form-field label="Business Name" for="reg-business" [required]="true">
              <app-ui-input
                id="reg-business"
                placeholder="e.g. Mama Put Kitchen"
                [value]="businessName()"
                (valueChange)="businessName.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Type of business" for="reg-type" [required]="true">
              <app-ui-select
                id="reg-type"
                [options]="businessTypes"
                [value]="businessType()"
                (valueChange)="businessType.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field
              label="Password"
              for="reg-password"
              hint="At least 8 characters. You will use it to sign in."
              [required]="true"
            >
              <div class="password">
                <app-ui-input
                  id="reg-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  placeholder="••••••••"
                  [value]="password()"
                  (valueChange)="password.set($event)"
                />
                <button
                  type="button"
                  class="reveal"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                  (click)="showPassword.set(!showPassword())"
                >
                  <app-ui-icon [name]="showPassword() ? 'eyeOff' : 'eye'" [size]="18" />
                </button>
              </div>
            </app-ui-form-field>
          </section>
        } @else {
          <section class="reg-step">
            <h2>Your details</h2>
            <p class="muted">Who owns this account?</p>
            <app-ui-form-field label="Full name" for="reg-name" [required]="true">
              <app-ui-input
                id="reg-name"
                placeholder="e.g. Ada Okafor"
                [value]="fullName()"
                (valueChange)="fullName.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Email Address" for="reg-email" [required]="true">
              <app-ui-input
                id="reg-email"
                type="email"
                placeholder="you@example.com"
                [value]="email()"
                (valueChange)="email.set($event)"
              />
            </app-ui-form-field>
          </section>
        }

        <div class="reg-actions">
          @if (step() === 2) {
            <app-ui-button variant="secondary" (click)="prevStep()">Back</app-ui-button>
          }
          <app-ui-button
            [disabled]="!canProceed() || isLoading()"
            [loading]="isLoading()"
            (click)="step() === 1 ? nextStep() : onSubmit()"
          >
            {{
              step() === 1
                ? 'Continue'
                : isLoading()
                  ? 'Creating your account...'
                  : 'Create account'
            }}
          </app-ui-button>
        </div>

        <p class="reg-login muted">Already registered? <a routerLink="/login">Sign in</a></p>
      </form>
    </main>
  `,
  styles: `
    .reg {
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
    .reg-card {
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
    .reg-head {
      display: grid;
      justify-items: center;
      gap: 6px;
      text-align: center;
      margin-bottom: 6px;
    }
    .reg-logo {
      height: 112px;
      width: auto;
      max-width: 100%;
      object-fit: contain;
      margin-bottom: 8px;
    }
    .reg-head h1 {
      margin: 6px 0 0;
      font-size: clamp(var(--fs-3xl), 5vw, var(--fs-4xl));
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.1;
      color: var(--ink);
    }
    .reg-head p,
    .reg-step h2,
    .reg-step p {
      margin: 0;
    }
    .reg-step h2 {
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--ink);
    }
    .reg-progress {
      height: 6px;
      border-radius: var(--r-full);
      background: var(--line);
      overflow: hidden;
    }
    .reg-progress span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: var(--login-accent);
      transition: width 0.35s var(--ease);
    }
    .reg-step {
      display: grid;
      gap: 12px;
    }
    .password {
      position: relative;
    }
    .reveal {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      border: 0;
      background: none;
      color: var(--brand-deep);
      cursor: pointer;
      padding: 4px;
      display: grid;
      place-items: center;
      opacity: 0.75;
    }
    .reveal:hover {
      opacity: 1;
    }
    .reg-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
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
    .reg-actions app-ui-button {
      width: auto;
    }
    .reg-actions app-ui-button:only-child {
      width: 100%;
    }
    .reg-actions app-ui-button[variant='secondary'] {
      background: var(--card) !important;
      color: var(--ink) !important;
      border-color: var(--line-2) !important;
      box-shadow: none !important;
    }
    .reg-actions app-ui-button[variant='secondary']:hover {
      background: var(--card-2) !important;
      transform: none;
    }
    app-ui-button[disabled] {
      opacity: 0.6;
    }
    .reg-login {
      margin: 0;
      text-align: center;
      font-size: var(--fs-md);
    }
    .reg-login a {
      color: var(--brand-deep);
      font-weight: 600;
      border-bottom: 1px solid var(--brand-soft);
    }
    .reg-login a:hover {
      color: var(--brand);
      border-bottom-color: var(--brand);
    }
    @media (max-width: 480px) {
      .reg {
        padding: 20px 14px 16px;
        gap: 18px;
      }
      .reg-card {
        padding: 28px 20px;
        gap: 16px;
      }
      .reg-logo {
        height: 88px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      app-ui-button {
        transition: none;
      }
    }
  `,
})
export class RegisterComponent implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  readonly step = signal(1);
  readonly businessTypes = BUSINESS_TYPES;
  readonly businessName = signal('');
  readonly businessType = signal('restaurant');
  readonly fullName = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly isLoading = signal(false);

  readonly stepTitle = computed(() => (this.step() === 1 ? 'Your business' : 'Your details'));
  readonly canProceed = computed(() =>
    this.step() === 1
      ? !!this.businessName() && this.password().length >= MIN_PASSWORD_LENGTH
      : !!(this.fullName() && this.email()),
  );

  private redirectTimer?: ReturnType<typeof setTimeout>;

  ngOnDestroy(): void {
    if (this.redirectTimer) clearTimeout(this.redirectTimer);
  }

  nextStep(): void {
    if (this.canProceed() && this.step() < 2) this.step.set(2);
  }

  prevStep(): void {
    if (this.step() > 1) this.step.set(1);
  }

  onFormSubmit(event: Event): void {
    event.preventDefault();
    if (this.step() === 1) {
      this.nextStep();
      return;
    }
    this.onSubmit();
  }

  onSubmit(): void {
    if (this.isLoading()) return;
    if (!this.businessName() || !this.fullName() || !this.email() || !this.password()) {
      this.toasts.toast('Please fill in all required fields to continue.', { warn: true });
      return;
    }
    this.isLoading.set(true);
    this.auth
      .register({
        fullName: this.fullName(),
        email: this.email(),
        password: this.password(),
        businessName: this.businessName(),
        businessType: this.businessType(),
      })
      .subscribe({
        next: () => {
          this.toasts.toast('Account created. Welcome to ServeIQ.');
          this.auth.login(this.email(), this.password()).subscribe({
            // isLoading stays true through the 1 s delay so the form cannot re-register,
            // and is released as the page navigates away (#56).
            next: () => {
              this.redirectTimer = setTimeout(() => {
                this.isLoading.set(false);
                void this.router.navigate(['/setup']);
              }, 1000);
            },
            error: () => {
              this.isLoading.set(false);
              void this.router.navigate(['/login']);
            },
          });
        },
        error: (err: any) => {
          this.isLoading.set(false);
          const message =
            err?.status === 409
              ? err?.error?.message ||
                err?.error?.error ||
                err?.message ||
                'This email is already registered'
              : err?.status === 400
                ? err?.error?.message || 'Check the details you entered and try again.'
                : err?.error?.message ||
                  'We could not create your account. Check your connection and try again.';
          this.toasts.toast(message, { warn: true });
        },
      });
  }
}
