import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Branch, Business, COUNTRIES } from '@ombria/shared';
import { DialogService } from '../../ui/dialog.service';
import { UiAlertComponent } from '../../ui/alert.component';
import { BranchContextService } from '../../core/branch-context.service';
import { ToastService } from '../../core/toast.service';

import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSwitchComponent } from '../../ui/switch.component';
import { BranchDialogComponent } from './branch-dialog.component';
import { QrDialogComponent } from './qr-dialog.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-branch-setup',
  imports: [
    UiAlertComponent,
    UiButtonComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
    UiSelectComponent,
    UiSwitchComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <h2>Branch Settings</h2>

      <div class="set-card set-card--code">
        <div class="set-inline">
          <span class="set-code-label">Your Business Code</span>
          <app-ui-input id="set-code" [value]="kds.business()?.businessCode || ''" readonly />
          <app-ui-button variant="secondary" size="sm" icon="card" (click)="copyCode()"
            >Copy</app-ui-button
          >
        </div>
        <div class="set-inline">
          <span class="set-code-label">Waiter App URL</span>
          <app-ui-input id="set-waiter-url" [value]="WAITER_URL" readonly />
          <app-ui-button variant="secondary" size="sm" icon="card" (click)="copyWaiterUrl()"
            >Copy</app-ui-button
          >
        </div>
        <app-ui-alert tone="info" compact
          >Share the code and this URL with your staff so they can log in to the waiter app.</app-ui-alert
        >
      </div>

      <div class="set-card">
        <header class="set-card__head">
          <span class="set-card__icon"><app-ui-icon name="user" [size]="16" /></span>
          <strong>Branch Global Identity</strong>
        </header>
        <div class="set-grid">
          <app-ui-form-field label="Profile Name" for="set-profile-name">
            <app-ui-input
              id="set-profile-name"
              [value]="profileName()"
              (valueChange)="profileName.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Email" for="set-profile-email">
            <app-ui-input id="set-profile-email" [value]="kds.profile()?.email || ''" readonly />
          </app-ui-form-field>
        </div>
        <app-ui-button
          variant="brand"
          [disabled]="kds.saving()"
          [loading]="kds.saving()"
          (click)="saveProfile()"
          >Save Changes</app-ui-button
        >
      </div>

      <div class="set-card">
        <header class="set-card__head">
          <span class="set-card__icon"><app-ui-icon name="grid" [size]="16" /></span>
          <strong>Active Branch</strong>
        </header>
        <app-ui-form-field label="Current Branch" for="set-active-branch">
          <app-ui-select
            id="set-active-branch"
            [options]="branchOptions()"
            [value]="activeBranch()"
            (valueChange)="activeBranch.set($event)"
          />
        </app-ui-form-field>
        <app-ui-button variant="brand" (click)="setActiveBranch()">Set Active Branch</app-ui-button>
        <app-ui-alert tone="info" compact icon="clock"
          >Global identity changes take up to 5 minutes to propagate.</app-ui-alert
        >
      </div>

      <div class="set-card">
        <header class="set-card__head">
          <span class="set-card__icon"><app-ui-icon name="power" [size]="16" /></span>
          <strong>Kitchen Display</strong>
        </header>
        <p class="set-help">
          Show orders on the Kitchen Display board for a branch. When off, orders flow through the
          standard supervisor-approved flow.
        </p>
        <div class="set-row">
          <app-ui-select
            [options]="kdsBranchOptions()"
            [value]="kds.kdsBranch()"
            (valueChange)="kds.kdsBranch.set($event); kds.loadKds($event)"
          />
          <app-ui-switch
            label="Enabled"
            [checked]="kds.kdsEnabled()"
            (checkedChange)="kds.toggleKds($event)"
          />
        </div>
        @if (kds.kdsEnabled()) {
          <div class="set-row">
            <app-ui-form-field label="Default Kitchen Department" for="set-kds-dept">
              <app-ui-input
                id="set-kds-dept"
                [value]="kdsDepartment()"
                [disabled]="true"
                readonly
              />
            </app-ui-form-field>
            <app-ui-button
              variant="brand"
              size="sm"
              (click)="kds.saveKdsDepartment(kdsDepartment())"
              >Save Default</app-ui-button
            >
          </div>
          <p class="set-help">
            Self-service orders (no waiter and without a put-away station route) default to
            &ldquo;Unassigned&rdquo;.
          </p>
        }
      </div>

      <div class="set-card">
        <header class="set-card__head">
          <span class="set-card__icon"><app-ui-icon name="grid" [size]="16" /></span>
          <strong>Your Branches</strong>
          <app-ui-button variant="brand" size="sm" icon="plus" (click)="addBranch()"
            >Add Branch</app-ui-button
          >
        </header>
        @for (branch of kds.branches(); track branch.id) {
          <div class="set-row">
            <span
              ><strong>{{ branch.name }}</strong>
              <span class="muted">{{ branch.address }}</span></span
            >
            <div class="row-actions set-actions">
              <app-ui-button size="sm" variant="secondary" icon="grid" (click)="showQr(branch)"
                >QR</app-ui-button
              >
              <app-ui-button size="sm" variant="secondary" icon="edit" (click)="editBranch(branch)"
                >Edit</app-ui-button
              >
              <app-ui-button
                size="sm"
                variant="ghost"
                [disabled]="kds.deletingBranchIds().has(branch.id)"
                [loading]="kds.deletingBranchIds().has(branch.id)"
                (click)="deleteBranch(branch)"
                >Delete</app-ui-button
              >
            </div>
          </div>
        }
      </div>

      <div class="set-card">
        <header class="set-card__head">
          <span class="set-card__icon"><app-ui-icon name="info" [size]="16" /></span>
          <strong>Global Branch Configurations</strong>
        </header>
        <div class="set-grid">
          <app-ui-form-field label="Tax rate (%)" for="set-tax">
            <app-ui-input
              id="set-tax"
              type="number"
              [value]="taxRate()"
              (valueChange)="taxRate.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="VIP Price Adjustment (%)" for="set-vip">
            <app-ui-input
              id="set-vip"
              type="number"
              [value]="vip()"
              (valueChange)="vip.set($event)"
            />
          </app-ui-form-field>
          <p class="set-help">
            Items on the VIP menu are charged this % higher than their regular price.
          </p>
          <app-ui-form-field label="Service Charge (%)" for="set-service">
            <app-ui-input
              id="set-service"
              type="number"
              [value]="service()"
              (valueChange)="service.set($event)"
            />
          </app-ui-form-field>
          <p class="set-help">Added to every sale as a service charge.</p>
          <app-ui-form-field label="Discount (%)" for="set-discount">
            <app-ui-input
              id="set-discount"
              type="number"
              [value]="discount()"
              (valueChange)="discount.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field
            [label]="'Discount Minimum Order (' + currency() + ')'"
            for="set-discount-min"
          >
            <app-ui-input
              id="set-discount-min"
              type="number"
              [value]="discountMin()"
              (valueChange)="discountMin.set($event)"
            />
          </app-ui-form-field>
          <p class="set-help">
            Percentage taken off the original order minimum. Leave 0 to disable.
          </p>
          <app-ui-form-field label="Country" for="set-country">
            <app-ui-select
              id="set-country"
              [options]="countryOptions"
              [value]="country()"
              (valueChange)="onCountry($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Currency" for="set-currency">
            <app-ui-input
              id="set-currency"
              [value]="currency()"
              (valueChange)="currency.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Timezone" for="set-timezone">
            <app-ui-input
              id="set-timezone"
              [value]="timezone()"
              (valueChange)="timezone.set($event)"
            />
          </app-ui-form-field>
        </div>
        <div class="set-footer">
          <app-ui-button variant="secondary" (click)="discard()">Discard Changes</app-ui-button>
          <app-ui-button
            variant="brand"
            [disabled]="kds.saving()"
            [loading]="kds.saving()"
            (click)="saveSettings()"
            >Synchronize Branch</app-ui-button
          >
        </div>
      </div>
    </div>
  `,
  styles: `
    .set-section {
      display: grid;
      gap: 20px;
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
    .set-card--code {
      background: var(--card);
      border-color: var(--brand);
    }
    .set-card__head {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--line);
    }
    .set-card__head > strong {
      flex: 1;
      font-size: var(--fs-lg);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.01em;
    }
    .set-card__icon {
      width: 30px;
      height: 30px;
      display: grid;
      place-items: center;
      border-radius: var(--r-sm);
      background: var(--brand-soft);
      color: var(--brand-deep);
    }
    .set-code-label {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--brand-deep);
    }
    .set-help {
      margin: -6px 0 4px;
      color: var(--muted);
      font-size: var(--fs-xs);
      line-height: 1.5;
    }
    .set-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
    }
    .set-row,
    .set-inline,
    .set-actions,
    .set-footer {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .set-row {
      padding: 12px 0;
      border-bottom: 1px solid var(--line);
    }
    .set-row strong {
      color: var(--ink);
    }
    .set-actions {
      margin-left: auto;
    }
    .set-footer {
      justify-content: flex-end;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    h2,
    h3 {
      margin: 0;
    }
    h2 {
      font-size: var(--fs-2xl);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.02em;
    }
    h3 {
      font-size: var(--fs-lg);
      font-weight: 600;
      color: var(--muted);
    }
    @media (max-width: 640px) {
      .set-row {
        align-items: flex-start;
      }
      .set-actions {
        margin-left: 0;
        width: 100%;
      }
    }
  `,
})
export class SettingsBranchSetupComponent {
  /** Public login URL for the ServeIQ waiter app, shared with staff. */
  readonly WAITER_URL =
    'https://serve-iq-waiter-git-pw-1d3421-charlesgift231-gmailcoms-projects.vercel.app/login';

  readonly kds = inject(SettingsFormService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly branchContext = inject(BranchContextService);
  readonly countryOptions: readonly UiOption[] = COUNTRIES.map((country) => ({
    value: country.code,
    label: country.name,
  }));

  readonly profileName = signal('');
  readonly activeBranch = signal('');
  readonly kdsDepartment = signal('');
  readonly taxRate = signal('0');
  readonly vip = signal('0');
  readonly service = signal('0');
  readonly discount = signal('0');
  readonly discountMin = signal('0');
  readonly country = signal('');
  readonly currency = signal('NGN');
  readonly timezone = signal('Africa/Lagos');

  readonly branch = computed(() => this.kds.business());
  readonly profile = computed(() => this.kds.profile());
  readonly branchOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: 'All Branches' },
    ...this.kds.branches().map((branch) => ({ value: branch.id, label: branch.name })),
  ]);
  readonly kdsBranchOptions = computed<readonly UiOption[]>(() =>
    this.kds.branches().map((branch) => ({ value: branch.id, label: branch.name })),
  );
  readonly departmentOptions = computed<readonly UiOption[]>(() =>
    this.kds.departments().map((dept) => ({ value: dept.id, label: dept.name })),
  );

  constructor() {
    effect(() => {
      const business = this.kds.business();
      if (business) {
        this.taxRate.set(String(business.taxRate ?? 0));
        this.vip.set(String(business.vipSurchargePercent ?? 0));
        this.service.set(String(business.serviceChargePercent ?? 0));
        this.discount.set(String(business.discountPercent ?? 0));
        this.discountMin.set(String((business.discountMinOrderAmount ?? 0) / 100));
        this.country.set(business.country ?? 'NG');
        this.currency.set(business.currency ?? 'NGN');
        this.timezone.set(business.timezone ?? 'Africa/Lagos');
      }
      const profile = this.kds.profile();
      if (profile) this.profileName.set(profile.fullName);
    });
  }

  copyCode(): void {
    void navigator.clipboard?.writeText(this.branch()?.businessCode ?? '');
  }

  copyWaiterUrl(): void {
    void navigator.clipboard?.writeText(this.WAITER_URL);
  }

  saveProfile(): void {
    this.kds.saveProfile(this.profileName());
  }

  setActiveBranch(): void {
    const id = this.activeBranch();
    void this.dialogs
      .confirm({
        title: 'Switch active branch?',
        message: 'The dashboard will reload for the selected branch.',
        confirmLabel: 'Switch',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        const branch = this.kds.branches().find((item) => item.id === id);
        localStorage.setItem('activeBranchId', id);
        localStorage.setItem('branchId', id);
        localStorage.setItem('branchName', branch?.name ?? '');
        this.branchContext.syncFromStorage();
        void this.router.navigate(['/dashboard']);
      });
  }

  onCountry(value: string): void {
    const updated = this.kds.applyCountry(value, {
      country: this.country(),
      currency: this.currency(),
      timezone: this.timezone(),
    });
    this.country.set(updated.country ?? value);
    this.currency.set(updated.currency ?? 'NGN');
    this.timezone.set(updated.timezone ?? 'Africa/Lagos');
  }

  discard(): void {
    const business = this.kds.business();
    if (!business) return;
    this.taxRate.set(String(business.taxRate ?? 0));
    this.vip.set(String(business.vipSurchargePercent ?? 0));
    this.service.set(String(business.serviceChargePercent ?? 0));
    this.discount.set(String(business.discountPercent ?? 0));
    this.discountMin.set(String((business.discountMinOrderAmount ?? 0) / 100));
  }

  saveSettings(): void {
    const payload: Partial<Business> = {
      taxRate: Number(this.taxRate()),
      vipSurchargePercent: Number(this.vip()),
      serviceChargePercent: Number(this.service()),
      discountPercent: Number(this.discount()),
      discountMinOrderAmount: Math.round(Number(this.discountMin()) * 100),
      country: this.country(),
      currency: this.currency(),
      timezone: this.timezone(),
    };
    this.kds.saveBusiness(payload, () => undefined);
  }

  addBranch(): void {
    this.dialogs.open(BranchDialogComponent, { branch: null }).closed.subscribe((data: any) => {
      if (data) this.kds.createBranch(data, () => undefined);
    });
  }

  editBranch(branch: Branch): void {
    this.dialogs.open(BranchDialogComponent, { branch }).closed.subscribe((data: any) => {
      if (data) this.kds.updateBranch(branch.id, data, () => undefined);
    });
  }

  deleteBranch(branch: Branch): void {
    if (this.kds.deletingBranchIds().has(branch.id)) return;
    void this.dialogs
      .confirm({
        title: 'Delete branch?',
        message: `Delete ${branch.name}?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (confirmed) this.kds.deleteBranch(branch.id, () => undefined);
      });
  }

  showQr(branch: Branch): void {
    this.dialogs.open(QrDialogComponent, { branchId: branch.id });
  }
}
