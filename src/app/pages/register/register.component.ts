import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';

const DEMO_VIDEO_URL = 'https://www.youtube.com/embed/dQw4w9WgXcQ';
/** Same minimum the field hint states and Reset Password enforces (#56). */
const MIN_PASSWORD_LENGTH = 8;

@Component({
  selector: 'app-register-demo-dialog',
  imports: [UiDialogComponent, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="ServeIQ — At a Glance">
      <div class="demo-frame">
        <iframe
          [src]="videoUrl"
          title="ServeIQ platform demo"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        ></iframe>
      </div>
      <p class="demo-copy">
        AI-powered order management, real-time tracking, POS integration, and intelligent analytics
        — all in one platform.
      </p>
      <div dialog-actions>
        <app-ui-button (click)="close()">Close</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .demo-frame {
      position: relative;
      padding-bottom: 56.25%;
      height: 0;
      overflow: hidden;
      border-radius: var(--r-md);
      margin-bottom: 14px;
      background: var(--well);
      border: 1px solid var(--line);
    }
    .demo-frame iframe {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      border: 0;
      border-radius: var(--r-md);
    }
    .demo-copy {
      margin: 0;
      font-size: var(--fs-md);
      line-height: 1.5;
      color: var(--muted);
    }
  `,
})
export class RegisterDemoDialogComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly dialogs = inject(UiDialogComponent, { optional: true });
  readonly videoUrl: SafeResourceUrl =
    this.sanitizer.bypassSecurityTrustResourceUrl(DEMO_VIDEO_URL);

  close(): void {
    this.dialogs?.close();
  }
}

@Component({
  selector: 'app-register',
  imports: [
    RouterLink,
    UiButtonComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="reg">
      <form class="card reg-card" (submit)="onFormSubmit($event)" novalidate>
        <div class="reg-head">
          <img class="reg-logo" src="/ServeIQ.png" alt="ServeIQ" />
          <h1>Create your account</h1>
          <p class="muted">Step {{ step() }}/2 — {{ stepTitle() }}</p>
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
            <h2>Business Profile</h2>
            <p class="muted">Establish your organizational footprint.</p>
            <app-ui-form-field label="Business Name" for="reg-business" [required]="true">
              <app-ui-input
                id="reg-business"
                placeholder="e.g. Lumina Grand Resorts"
                [value]="businessName()"
                (valueChange)="businessName.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field
              label="Admin Password"
              for="reg-password"
              hint="At least 8 characters. Used for account authentication."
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
            <h2>Administrator</h2>
            <p class="muted">Assign the primary platform custodian.</p>
            <app-ui-form-field label="Legal Name" for="reg-name" [required]="true">
              <app-ui-input
                id="reg-name"
                placeholder="Alex Chen"
                [value]="fullName()"
                (valueChange)="fullName.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Email Address" for="reg-email" [required]="true">
              <app-ui-input
                id="reg-email"
                type="email"
                placeholder="alex@serveiq.com"
                [value]="email()"
                (valueChange)="email.set($event)"
              />
            </app-ui-form-field>
          </section>
        }

        <button type="button" class="demo-btn" (click)="playDemo()">
          <span>View Demo — See ServeIQ in action</span>
          <span aria-hidden="true">→</span>
        </button>

        <div class="reg-actions">
          @if (step() === 2) {
            <app-ui-button variant="secondary" size="lg" (click)="prevStep()">Back</app-ui-button>
          }
          <app-ui-button
            size="lg"
            [disabled]="!canProceed() || isLoading()"
            [loading]="isLoading()"
            (click)="step() === 1 ? nextStep() : onSubmit()"
          >
            {{ step() === 1 ? 'Continue' : isLoading() ? 'Synthesizing...' : 'Initiate Platform' }}
          </app-ui-button>
        </div>

        <p class="reg-login muted">Already registered? <a routerLink="/login">Sign in</a></p>
      </form>

      <footer class="reg-foot">
        <span class="status"><i class="dot"></i> SYSTEM OPERATIONAL</span>
        <span class="ver">v2.4.0-ADMIN</span>
      </footer>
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
    .demo-btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--card-2);
      color: var(--ink);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      transition: background var(--ease) 0.18s;
    }
    .demo-btn:hover {
      background: var(--login-accent-soft);
      border-color: var(--brand);
    }
    .demo-btn:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 2px;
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
    .reg-foot {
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
      animation: reg-breathe 2s ease-in-out infinite;
    }
    @keyframes reg-breathe {
      0%,
      100% {
        opacity: 0.5;
      }
      50% {
        opacity: 1;
      }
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
      .reg-foot {
        font-size: var(--fs-2xs);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .dot {
        animation: none;
      }
      app-ui-button,
      .demo-btn {
        transition: none;
      }
    }
  `,
})
export class RegisterComponent implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly dialogs = inject(DialogService);

  readonly step = signal(1);
  readonly businessName = signal('');
  readonly fullName = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly isLoading = signal(false);

  readonly stepTitle = computed(() =>
    this.step() === 1 ? 'Business Profile' : 'Administrator',
  );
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

  playDemo(): void {
    this.dialogs.open(RegisterDemoDialogComponent, {}, 'ui-dialog-panel');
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
        businessType: 'restaurant',
      })
      .subscribe({
        next: () => {
          this.toasts.toast('Platform Initialized! Welcome to ServeIQ.');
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
                ? err?.error?.message || 'Invalid registration data'
                : err?.error?.message ||
                  'Registration failed. Check your connection and try again.';
          this.toasts.toast(message, { warn: true });
        },
      });
  }
}
