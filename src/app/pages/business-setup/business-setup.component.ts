import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  BranchesApiService,
  Business,
  BusinessApiService,
  COUNTRIES,
  UserApiService,
  getCountryByCode,
  getCountryByCurrency,
  showApiErrorToast,
} from '@ombria/shared';
import { BranchContextService } from '../../core/branch-context.service';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiStep, UiStepperComponent } from '../../ui/stepper.component';

function buildCurrencyOptions(): readonly UiOption[] {
  const seen = new Set<string>();
  const options: UiOption[] = [];
  for (const country of COUNTRIES) {
    if (seen.has(country.currency)) continue;
    seen.add(country.currency);
    options.push({
      value: country.currency,
      label: `${country.currency} (${country.currencySymbol}) — ${country.name}`,
    });
  }
  return options;
}

@Component({
  selector: 'app-business-setup',
  imports: [
    UiButtonComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
    UiSelectComponent,
    UiStepperComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="setup">
      <header class="setup__head">
        <span class="setup__mark" aria-hidden="true">
          <app-ui-icon name="cloche" [size]="26" />
        </span>
        <h1>Welcome to ServeIQ</h1>
        <p class="muted">Get your restaurant running in minutes</p>
      </header>

      <app-ui-stepper [steps]="steps" [active]="step() - 1" />

      @switch (step()) {
        @case (1) {
          <form class="card set-card" (submit)="onBusinessSubmit($event)" novalidate>
            <div>
              <h2>Business Profile</h2>
              <p class="muted">Confirm your business details</p>
            </div>
            <app-ui-form-field label="Business Name" for="biz-name" [required]="true">
              <app-ui-input
                id="biz-name"
                placeholder="My Restaurant"
                [value]="name()"
                (valueChange)="name.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Business Type" for="biz-type">
              <app-ui-select
                id="biz-type"
                [options]="typeOptions"
                [value]="type()"
                (valueChange)="type.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Country" for="biz-country">
              <app-ui-select
                id="biz-country"
                placeholder="Select your country"
                [options]="countryOptions"
                [value]="country()"
                (valueChange)="onCountry($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Currency" for="biz-currency">
              <app-ui-select
                id="biz-currency"
                [options]="currencyOptions"
                [value]="currency()"
                (valueChange)="currency.set($event)"
              />
            </app-ui-form-field>
            <div class="set-actions">
              <app-ui-button
                [disabled]="savingBusiness()"
                [loading]="savingBusiness()"
                (click)="saveBusiness()"
              >
                {{ savingBusiness() ? 'Saving...' : 'Continue' }}
              </app-ui-button>
            </div>
          </form>
        }
        @case (2) {
          <form class="card set-card" (submit)="onBranchSubmit($event)" novalidate>
            <div>
              <h2>Your First Branch</h2>
              <p class="muted">Create your restaurant's first location</p>
            </div>
            <app-ui-form-field label="Branch Name" for="br-name" [required]="true">
              <app-ui-input
                id="br-name"
                placeholder="Main Branch"
                [value]="branchName()"
                (valueChange)="branchName.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Address" for="br-address" [required]="true">
              <app-ui-input
                id="br-address"
                placeholder="123 Restaurant Street"
                [value]="branchAddress()"
                (valueChange)="branchAddress.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Phone Number" for="br-phone">
              <app-ui-input
                id="br-phone"
                placeholder="+234 800 000 0000"
                [value]="branchPhone()"
                (valueChange)="branchPhone.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Location (optional)" for="br-location">
              <app-ui-input
                id="br-location"
                placeholder="Lagos, Nigeria"
                [value]="branchLocation()"
                (valueChange)="branchLocation.set($event)"
              />
            </app-ui-form-field>
            <div class="set-actions">
              <app-ui-button variant="ghost" (click)="skip()">Skip</app-ui-button>
              <app-ui-button variant="secondary" (click)="step.set(1)">Back</app-ui-button>
              <app-ui-button
                [disabled]="savingBranch()"
                [loading]="savingBranch()"
                (click)="createBranch()"
              >
                {{ savingBranch() ? 'Creating...' : 'Continue' }}
              </app-ui-button>
            </div>
          </form>
        }
        @case (3) {
          <form class="card set-card" (submit)="onStaffSubmit($event)" novalidate>
            <div>
              <h2>Invite Your Team</h2>
              <p class="muted">Add staff members to get started</p>
            </div>
            <app-ui-form-field label="Staff Name" for="staff-name" [required]="true">
              <app-ui-input
                id="staff-name"
                placeholder="e.g. Jane Doe"
                [value]="staffName()"
                (valueChange)="staffName.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Staff Email" for="staff-email" [required]="true">
              <app-ui-input
                id="staff-email"
                type="email"
                placeholder="e.g. jane@example.com"
                [value]="staffEmail()"
                (valueChange)="staffEmail.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Role" for="staff-role">
              <app-ui-select
                id="staff-role"
                [options]="roleOptions"
                [value]="staffRole()"
                (valueChange)="staffRole.set($event)"
              />
            </app-ui-form-field>
            <div class="set-actions">
              <app-ui-button variant="ghost" (click)="skip()">Skip</app-ui-button>
              <app-ui-button variant="secondary" (click)="step.set(2)">Back</app-ui-button>
              <app-ui-button
                [disabled]="invitingStaff()"
                [loading]="invitingStaff()"
                (click)="inviteStaff()"
              >
                {{ invitingStaff() ? 'Inviting...' : 'Invite' }}
              </app-ui-button>
            </div>
          </form>
        }
        @case (4) {
          <section class="card set-card set-ready">
            <div class="set-ready__icon" aria-hidden="true">✓</div>
            <h2>All Set!</h2>
            <p class="muted">Your business is ready to go.</p>
            <div class="set-ready__status" role="status">
              <span class="set-ready__spinner" aria-hidden="true"></span>
              <span>Finalizing account setup...</span>
            </div>
            <div class="set-ready__action">
              <app-ui-button (click)="goToDashboard()">Go to Dashboard</app-ui-button>
            </div>
          </section>
        }
      }
    </main>
  `,
  styles: `
    .setup {
      display: grid;
      gap: 20px;
      max-width: 560px;
      margin: 24px auto;
    }
    .setup__head {
      display: grid;
      justify-items: center;
      text-align: center;
      gap: 8px;
    }
    .setup__head h1,
    .set-card h2 {
      margin: 0;
    }
    .setup__head h1 {
      font-size: var(--fs-4xl);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.03em;
    }
    .setup__head p,
    .set-card p {
      margin: 0;
      color: var(--muted);
    }
    .setup__mark {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      border-radius: var(--r-md);
      background: var(--brand);
      color: var(--brand-ink);
      font-size: var(--fs-2xl);
      font-weight: 700;
      box-shadow: var(--shadow);
    }
    .set-card {
      display: grid;
      gap: 16px;
      padding: 24px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .set-card h2 {
      font-size: var(--fs-2xl);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.02em;
    }
    .set-actions {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
      padding-top: 16px;
      border-top: 1px solid var(--line);
    }
    .set-ready {
      justify-items: center;
      text-align: center;
      padding: 32px 24px;
    }
    .set-ready__icon {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      border-radius: var(--r-full);
      background: var(--good-soft);
      color: var(--good);
      font-size: var(--fs-2xl);
      font-weight: 700;
    }
    .set-ready__status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .set-ready__spinner {
      width: 14px;
      height: 14px;
      border-radius: var(--r-full);
      border: 2px solid var(--line-2);
      border-top-color: var(--brand);
      animation: setup-spin 0.8s linear infinite;
    }
    @keyframes setup-spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class BusinessSetupComponent implements OnInit {
  private readonly businessApi = inject(BusinessApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly users = inject(UserApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly steps: readonly UiStep[] = [
    { id: 'business', label: 'Business' },
    { id: 'branch', label: 'Branch' },
    { id: 'team', label: 'Team' },
    { id: 'done', label: 'Ready' },
  ];
  readonly step = signal(1);
  readonly name = signal('');
  readonly type = signal('restaurant');
  readonly country = signal('');
  readonly currency = signal('NGN');
  readonly branchName = signal('');
  readonly branchAddress = signal('');
  readonly branchPhone = signal('');
  readonly branchLocation = signal('');
  readonly staffName = signal('');
  readonly staffEmail = signal('');
  readonly staffRole = signal('waiter');
  readonly savingBusiness = signal(false);
  readonly savingBranch = signal(false);
  readonly invitingStaff = signal(false);

  readonly typeOptions: readonly UiOption[] = [
    { value: 'restaurant', label: 'Restaurant' },
    { value: 'bar', label: 'Bar / Pub' },
    { value: 'cafe', label: 'Café' },
    { value: 'fast-food', label: 'Fast Food' },
    { value: 'bakery', label: 'Bakery' },
    { value: 'other', label: 'Other' },
  ];
  readonly countryOptions: readonly UiOption[] = COUNTRIES.map((country) => ({
    value: country.code,
    label: country.name,
  }));
  readonly currencyOptions: readonly UiOption[] = buildCurrencyOptions();
  readonly roleOptions: readonly UiOption[] = [
    { value: 'waiter', label: 'Waiter' },
    { value: 'chef', label: 'Chef' },
    { value: 'supervisor', label: 'Supervisor' },
    { value: 'manager', label: 'Manager' },
  ];

  ngOnInit(): void {
    this.businessApi.getBusiness().subscribe({
      next: (business: Business) => {
        this.name.set(business.name || '');
        this.type.set(business.type || 'restaurant');
        this.currency.set(business.currency || 'NGN');
        if (business.country) {
          this.country.set(business.country);
        } else {
          const match = getCountryByCurrency(business.currency || 'NGN');
          if (match) this.country.set(match.code);
        }
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load your business details'), {
          warn: true,
        }),
    });
    this.branchesApi.list().subscribe({
      next: (branches) => {
        if (branches?.length) this.step.set(4);
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load your branches'), { warn: true }),
    });
  }

  onCountry(code: string): void {
    this.country.set(code);
    const country = getCountryByCode(code);
    if (country) this.currency.set(country.currency);
  }

  onBusinessSubmit(event: Event): void {
    event.preventDefault();
    this.saveBusiness();
  }

  onBranchSubmit(event: Event): void {
    event.preventDefault();
    this.createBranch();
  }

  onStaffSubmit(event: Event): void {
    event.preventDefault();
    this.inviteStaff();
  }

  saveBusiness(): void {
    if (this.savingBusiness()) return;
    if (!this.name().trim()) {
      this.toasts.toast('Business name is required', { warn: true });
      return;
    }
    this.savingBusiness.set(true);
    this.businessApi
      .updateBusiness({
        name: this.name().trim(),
        type: this.type(),
        country: this.country(),
        currency: this.currency(),
      } as Partial<Business>)
      .subscribe({
        next: () => {
          this.savingBusiness.set(false);
          this.step.set(2);
        },
        error: (err) => {
          this.savingBusiness.set(false);
          this.toasts.toast(showApiErrorToast(err, 'Failed to save business settings'), {
            warn: true,
          });
        },
      });
  }

  createBranch(): void {
    if (this.savingBranch()) return;
    if (!this.branchName().trim() || !this.branchAddress().trim()) {
      this.toasts.toast('Branch name and address are required', { warn: true });
      return;
    }
    this.savingBranch.set(true);
    this.branchesApi
      .create({
        name: this.branchName().trim(),
        address: this.branchAddress().trim(),
        phone_number: this.branchPhone().trim(),
        location: this.branchLocation().trim() || undefined,
      })
      .subscribe({
        next: (branch) => {
          localStorage.setItem('branchId', branch.id);
          localStorage.setItem('branchName', branch.name);
          this.branchContext.syncFromStorage();
          this.savingBranch.set(false);
          this.step.set(3);
        },
        error: (err) => {
          this.savingBranch.set(false);
          this.toasts.toast(showApiErrorToast(err, 'Failed to create branch'), { warn: true });
        },
      });
  }

  inviteStaff(): void {
    if (this.invitingStaff()) return;
    if (!this.staffName().trim() || !this.staffEmail().trim()) {
      this.toasts.toast('Staff name and email are required', { warn: true });
      return;
    }
    const branchId = localStorage.getItem('branchId');
    if (!branchId) {
      this.toasts.toast('No branch found. Create a branch first.', { warn: true });
      return;
    }
    this.invitingStaff.set(true);
    this.users
      .createWaiter({
        fullName: this.staffName().trim(),
        email: this.staffEmail().trim(),
        role: this.staffRole() as 'waiter' | 'supervisor',
        branchId,
      })
      .subscribe({
        next: () => {
          this.invitingStaff.set(false);
          this.step.set(4);
        },
        error: (err) => {
          this.invitingStaff.set(false);
          this.toasts.toast(showApiErrorToast(err, 'Failed to invite staff'), { warn: true });
        },
      });
  }

  skip(): void {
    this.goToDashboard();
  }

  goToDashboard(): void {
    void this.router.navigate(['/dashboard']);
  }
}
