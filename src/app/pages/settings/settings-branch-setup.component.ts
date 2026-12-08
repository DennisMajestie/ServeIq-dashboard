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
import { BranchContextService } from '../../core/branch-context.service';
import { ToastService } from '../../core/toast.service';

import { UiButtonComponent } from '../../ui/button.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSwitchComponent } from '../../ui/switch.component';
import { BranchDialogComponent } from './branch-dialog.component';
import { QrDialogComponent } from './qr-dialog.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-branch-setup',
  imports: [
    UiButtonComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
    UiSwitchComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <h2>Branch Settings</h2>
      <div class="set-card">
        <app-ui-form-field label="Business Code" for="set-code">
          <div class="set-inline">
            <app-ui-input id="set-code" [value]="kds.business()?.businessCode || ''" readonly />
            <app-ui-button variant="secondary" size="sm" (click)="copyCode()">Copy</app-ui-button>
          </div>
        </app-ui-form-field>
      </div>

      <h3>Branch Global Identity</h3>
      <div class="set-card">
        <app-ui-form-field label="Profile name" for="set-profile-name">
          <app-ui-input
            id="set-profile-name"
            [value]="profileName()"
            (valueChange)="profileName.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Email" for="set-profile-email">
          <app-ui-input id="set-profile-email" [value]="kds.profile()?.email || ''" readonly />
        </app-ui-form-field>
        <app-ui-button [disabled]="kds.saving()" [loading]="kds.saving()" (click)="saveProfile()"
          >Save Profile</app-ui-button
        >
      </div>

      <h3>Active Branch</h3>
      <div class="set-card">
        <app-ui-select
          [options]="branchOptions()"
          [value]="activeBranch()"
          (valueChange)="activeBranch.set($event)"
        />
        <app-ui-button variant="secondary" (click)="setActiveBranch()"
          >Set Active Branch</app-ui-button
        >
      </div>

      <h3>Kitchen Display</h3>
      <div class="set-card">
        <app-ui-select
          [options]="kdsBranchOptions()"
          [value]="kds.kdsBranch()"
          (valueChange)="kds.kdsBranch.set($event); kds.loadKds($event)"
        />
        <app-ui-form-field label="Enabled">
          <app-ui-switch
            label="Kitchen display enabled"
            [checked]="kds.kdsEnabled()"
            (checkedChange)="kds.toggleKds($event)"
          />
        </app-ui-form-field>
        @if (kds.kdsEnabled()) {
          <app-ui-select
            [options]="departmentOptions()"
            [value]="kdsDepartment()"
            (valueChange)="kdsDepartment.set($event); kds.saveKdsDepartment($event)"
          />
        }
      </div>

      <h3>Your Branches</h3>
      <div class="set-card">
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
        <app-ui-button variant="secondary" (click)="addBranch()">Add Branch</app-ui-button>
      </div>

      <h3>Global Branch Configurations</h3>
      <div class="set-card">
        <div class="set-grid">
          <app-ui-form-field label="Tax rate (%)" for="set-tax">
            <app-ui-input
              id="set-tax"
              type="number"
              [value]="taxRate()"
              (valueChange)="taxRate.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="VIP surcharge (%)" for="set-vip">
            <app-ui-input
              id="set-vip"
              type="number"
              [value]="vip()"
              (valueChange)="vip.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="Service charge (%)" for="set-service">
            <app-ui-input
              id="set-service"
              type="number"
              [value]="service()"
              (valueChange)="service.set($event)"
            />
          </app-ui-form-field>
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
          <app-ui-button [disabled]="kds.saving()" [loading]="kds.saving()" (click)="saveSettings()"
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
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card);
      box-shadow: var(--shadow-sm);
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
      padding: 10px 0;
      border-bottom: 1px solid var(--line);
    }
    .set-actions {
      margin-left: auto;
    }
    .set-footer {
      justify-content: flex-end;
      padding-top: 8px;
      border-top: 1px solid var(--line);
    }
    h2,
    h3 {
      margin: 0;
    }
    h2 {
      font-size: var(--fs-2xl);
      font-weight: 600;
    }
    h3 {
      font-size: var(--fs-lg);
      font-weight: 600;
      color: var(--muted);
    }
  `,
})
export class SettingsBranchSetupComponent {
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
