import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import {
  AdminBillingInterval,
  AdminPlan,
  CreatePlanPayload,
  showApiErrorToast,
  SubscriptionsApiService,
  UpdatePlanPayload,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiCheckboxComponent } from '../../../ui/checkbox.component';
import { UiDialogComponent } from '../../../ui/dialog.component';
import { DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../../ui/form-field.component';
import { UiIconComponent } from '../../../ui/icon.component';
import { UiInputComponent } from '../../../ui/input.component';
import { MoneyComponent } from '../../../ui/money.component';
import { UiOption, UiSelectComponent } from '../../../ui/select.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

const CURRENCY_OPTIONS: readonly UiOption[] = [
  { value: 'NGN', label: 'NGN' },
  { value: 'USD', label: 'USD' },
  { value: 'GBP', label: 'GBP' },
  { value: 'EUR', label: 'EUR' },
];

const INTERVAL_OPTIONS: readonly UiOption[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export interface PlanDialogData {
  readonly plan: AdminPlan | null;
}

@Component({
  selector: 'app-plan-dialog',
  imports: [
    UiButtonComponent,
    UiCheckboxComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="isEdit ? 'Edit Subscription Plan' : 'New Subscription Plan'">
      <form class="plan-form" (submit)="submit($event)">
        @if (error()) {
          <p class="plan-error" role="alert">{{ error() }}</p>
        }

        <app-ui-form-field label="Plan Name" for="plan-name">
          <app-ui-input
            id="plan-name"
            placeholder="e.g. Pro"
            [value]="name()"
            (valueChange)="name.set($event)"
          />
        </app-ui-form-field>

        <div class="plan-grid">
          <app-ui-form-field label="Price" for="plan-price">
            <app-ui-input
              id="plan-price"
              placeholder="e.g. 35000.00"
              [value]="priceMajor()"
              (valueChange)="priceMajor.set($event)"
            />
          </app-ui-form-field>

          <app-ui-form-field label="Currency" for="plan-currency">
            <app-ui-select
              id="plan-currency"
              [options]="currencyOptions"
              [value]="currency()"
              (valueChange)="currency.set($event)"
            />
          </app-ui-form-field>
        </div>

        <app-ui-form-field label="Billing Interval" for="plan-interval">
          <app-ui-select
            id="plan-interval"
            [options]="intervalOptions"
            [value]="interval()"
            (valueChange)="onInterval($event)"
          />
        </app-ui-form-field>

        <div class="plan-grid">
          <app-ui-form-field label="Max Tables" for="plan-tables">
            <app-ui-input
              id="plan-tables"
              type="number"
              placeholder="e.g. 20"
              [value]="maxTables()"
              (valueChange)="maxTables.set($event)"
            />
          </app-ui-form-field>

          <app-ui-form-field label="Max Staff" for="plan-waiters">
            <app-ui-input
              id="plan-waiters"
              type="number"
              placeholder="e.g. 15"
              [value]="maxWaiters()"
              (valueChange)="maxWaiters.set($event)"
            />
          </app-ui-form-field>
        </div>

        <app-ui-form-field label="Paystack Plan Code" for="plan-code">
          <app-ui-input
            id="plan-code"
            placeholder="e.g. PLN_abc123 (optional)"
            [value]="paystackPlanCode()"
            (valueChange)="paystackPlanCode.set($event)"
          />
        </app-ui-form-field>

        <app-ui-checkbox
          id="plan-active"
          label="Active and available for purchase"
          [(checked)]="isActive"
        />

        <div class="plan-actions">
          <app-ui-button variant="secondary" (click)="close(false)">Cancel</app-ui-button>
          <app-ui-button [disabled]="submitting()" [loading]="submitting()" (click)="submit($event)">
            {{ submitting() ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Plan' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .plan-form {
      display: grid;
      gap: 12px;
      min-width: min(440px, 86vw);
    }
    .plan-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .plan-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .plan-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 4px;
    }
  `,
})
export class PlanDialogComponent {
  private readonly ref = inject(DialogRef<boolean | undefined>);
  private readonly data = inject<PlanDialogData>(DIALOG_DATA, { optional: true }) ?? { plan: null };
  private readonly subApi = inject(SubscriptionsApiService);
  private readonly toasts = inject(ToastService);

  readonly isEdit = !!this.data.plan;
  readonly currencyOptions = CURRENCY_OPTIONS;
  readonly intervalOptions = INTERVAL_OPTIONS;

  readonly name = signal(this.data.plan?.name ?? '');
  readonly priceMajor = signal(this.data.plan ? (this.data.plan.price / 100).toFixed(2) : '');
  readonly currency = signal(this.data.plan?.currency || 'NGN');
  readonly interval = signal<AdminBillingInterval>(
    this.data.plan?.billingInterval === 'yearly' ? 'yearly' : 'monthly',
  );
  readonly maxTables = signal(
    this.data.plan?.features?.['maxTables'] != null
      ? String(this.data.plan.features['maxTables'])
      : '',
  );
  readonly maxWaiters = signal(
    this.data.plan?.features?.['maxWaiters'] != null
      ? String(this.data.plan.features['maxWaiters'])
      : '',
  );
  readonly paystackPlanCode = signal(this.data.plan?.paystackPlanCode ?? '');
  readonly isActive = signal(this.data.plan ? this.data.plan.isActive : true);
  readonly error = signal('');
  readonly submitting = signal(false);

  onInterval(value: string): void {
    this.interval.set(value === 'yearly' ? 'yearly' : 'monthly');
  }

  close(saved: boolean): void {
    this.ref.close(saved);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;

    const trimmedName = this.name().trim();
    if (!trimmedName) {
      this.error.set('Plan name is required');
      return;
    }

    const rawPrice = this.priceMajor().trim();
    const price = rawPrice ? Math.round(parseFloat(rawPrice) * 100) : 0;
    if (!this.isEdit && (Number.isNaN(price) || price < 0)) {
      this.error.set('Enter a valid price (0 for free)');
      return;
    }
    if (this.isEdit && (Number.isNaN(price) || price < 0)) {
      this.error.set('Enter a valid price (0 for free)');
      return;
    }

    const rawTables = this.maxTables().trim();
    const rawWaiters = this.maxWaiters().trim();
    const features: Record<string, unknown> = {
      maxTables: rawTables ? parseInt(rawTables, 10) : 0,
      maxWaiters: rawWaiters ? parseInt(rawWaiters, 10) : 0,
      reportingEnabled: true,
    };
    const code = this.paystackPlanCode().trim();

    this.submitting.set(true);
    this.error.set('');

    if (this.data.plan) {
      const payload: UpdatePlanPayload = {
        name: trimmedName,
        price,
        currency: this.currency() || 'NGN',
        billing_interval: this.interval(),
        features,
        paystack_plan_code: code || undefined,
      };
      this.subApi.updatePlan(this.data.plan.id, payload).subscribe({
        next: () => {
          this.submitting.set(false);
          this.toasts.toast('Plan Updated');
          this.ref.close(true);
        },
        error: (err: { error?: { message?: string } }) => {
          this.submitting.set(false);
          this.error.set(err?.error?.message || 'Update Failed');
        },
      });
      return;
    }

    const createPayload: CreatePlanPayload = {
      name: trimmedName,
      price,
      currency: this.currency() || 'NGN',
      billing_interval: this.interval(),
      features,
      is_active: this.isActive(),
      paystack_plan_code: code || undefined,
    };
    this.subApi.createPlan(createPayload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.toasts.toast('Plan Created');
        this.ref.close(true);
      },
      error: (err: { error?: { message?: string } }) => {
        this.submitting.set(false);
        this.error.set(err?.error?.message || 'Create Failed');
      },
    });
  }
}

@Component({
  selector: 'app-admin-plans',
  imports: [
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Subscription Plans</h1>
        <p>
          Platform-wide subscription tiers offered to businesses on the billing page. Prices are
          entered in the plan's currency; display price converts automatically.
        </p>
      </div>
      <div class="phead__actions">
        <app-ui-button (click)="openCreate()">
          <app-ui-icon name="plus" [size]="16" />
          New Plan
        </app-ui-button>
      </div>
    </div>

    <section class="card">
      <div class="plans-head">
        <h2>All Plans</h2>
        @if (plans().length > 0) {
          <span class="muted">{{ plans().length }} configured</span>
        }
      </div>

      @if (isLoading()) {
        <div class="plans-loading" aria-busy="true">
          @for (item of [0, 1, 2]; track item) {
            <app-ui-skeleton height="38px" />
          }
        </div>
      } @else if (plans().length === 0) {
        <app-ui-empty-state icon="card" title="No plans yet" hint="Click New Plan to create one." />
      } @else {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Plan</th>
                <th>Price</th>
                <th>Interval</th>
                <th>Limits</th>
                <th>Paystack Code</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (p of plans(); track p.id) {
                <tr>
                  <td>
                    <div class="plan-name">
                      <strong>{{ p.name }}</strong>
                      <small class="muted num">{{ p.id }}</small>
                    </div>
                  </td>
                  <td class="num">
                    @if (p.price === 0) {
                      Free · {{ p.currency || 'NGN' }}
                    } @else {
                      <app-money [kobo]="p.price" [currency]="p.currency || 'NGN'" />
                      {{ p.currency || 'NGN' }}
                    }
                  </td>
                  <td>
                    <app-ui-badge tone="neutral">{{
                      intervalLabel(p.billingInterval)
                    }}</app-ui-badge>
                  </td>
                  <td class="muted">{{ limits(p) || '—' }}</td>
                  <td class="num muted">{{ p.paystackPlanCode || '—' }}</td>
                  <td>
                    <app-ui-badge [tone]="p.isActive ? 'good' : 'bad'">
                      {{ p.isActive ? 'Active' : 'Inactive' }}
                    </app-ui-badge>
                  </td>
                  <td>
                    <div class="row-actions">
                      <app-ui-button
                        variant="ghost"
                        size="sm"
                        [attr.aria-label]="p.isActive ? 'Deactivate' : 'Activate'"
                        [loading]="busyIds().has(p.id)"
                        [disabled]="busyIds().has(p.id)"
                        (click)="toggleActive(p)"
                      >
                        {{ p.isActive ? 'Deactivate' : 'Activate' }}
                      </app-ui-button>
                      <app-ui-button
                        variant="secondary"
                        size="sm"
                        aria-label="Edit"
                        (click)="edit(p)"
                      >
                        <app-ui-icon name="edit" [size]="15" />
                        Edit
                      </app-ui-button>
                      <app-ui-button
                        variant="danger"
                        size="sm"
                        aria-label="Delete"
                        (click)="remove(p)"
                        [loading]="busyIds().has(p.id)"
                        [disabled]="busyIds().has(p.id)"
                      >
                        <app-ui-icon name="trash" [size]="15" />
                        Delete
                      </app-ui-button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .plans-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .plans-head h2 {
      margin: 0;
      font-size: var(--fs-lg);
    }
    .plans-loading {
      display: grid;
      gap: 10px;
    }
    .table-scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--fs-md);
    }
    th,
    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    th {
      color: var(--muted);
      font-weight: 600;
    }
    .plan-name {
      display: grid;
      gap: 2px;
    }
    .row-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  `,
})
export class PlansComponent implements OnInit {
  private readonly subApi = inject(SubscriptionsApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly busyIds = signal<ReadonlySet<string>>(new Set());

  readonly plans = signal<AdminPlan[]>([]);
  readonly isLoading = signal(true);

  ngOnInit(): void {
    this.load();
  }

  intervalLabel(interval: string): string {
    return interval === 'yearly' ? 'Yearly' : 'Monthly';
  }

  limits(p: AdminPlan): string {
    const f = (p.features || {}) as unknown as Record<string, unknown>;
    const parts: string[] = [];
    if (f['maxTables'] != null) parts.push(`${String(f['maxTables'])} tables`);
    if (f['maxWaiters'] != null) parts.push(`${String(f['maxWaiters'])} staff`);
    if (f['reportingEnabled'] != null) parts.push(f['reportingEnabled'] ? 'reports' : 'no reports');
    return parts.join(' · ');
  }

  openCreate(): void {
    const ref = this.dialogs.open(PlanDialogComponent, { plan: null });
    ref.closed.subscribe((saved) => {
      if (saved) this.load();
    });
  }

  edit(p: AdminPlan): void {
    const ref = this.dialogs.open(PlanDialogComponent, { plan: p });
    ref.closed.subscribe((saved) => {
      if (saved) this.load();
    });
  }

  toggleActive(p: AdminPlan): void {
    // Guard against concurrent toggles for the same plan (double-click).
    if (this.busyIds().has(p.id)) return;
    this.busyIds.update((s) => new Set(s).add(p.id));
    this.subApi
      .togglePlanActive(p.id)
      .pipe(finalize(() => this.clearBusy(p.id)))
      .subscribe({
        next: () => {
          this.load();
        },
        error: () => {
          this.toasts.toast('Update Failed', { warn: true });
        },
      });
  }

  async remove(p: AdminPlan): Promise<void> {
    // Guard against concurrent deletes for the same plan (double-click).
    if (this.busyIds().has(p.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Delete plan?',
      message: `"${p.name}" (${p.currency}) will be removed. Active subscriptions on this plan will be affected.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    if (this.busyIds().has(p.id)) return;
    this.busyIds.update((s) => new Set(s).add(p.id));

    this.subApi
      .deletePlan(p.id)
      .pipe(finalize(() => this.clearBusy(p.id)))
      .subscribe({
        next: () => {
          this.toasts.toast('Plan Deleted');
          this.load();
        },
        error: () => {
          this.toasts.toast('Delete Failed', { warn: true });
        },
      });
  }

  private clearBusy(id: string): void {
    this.busyIds.update((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  }

  private load(): void {
    this.isLoading.set(true);
    this.subApi.getAllPlans().subscribe({
      next: (list) => {
        this.plans.set(Array.isArray(list) ? list : []);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to load plans'), { warn: true });
      },
    });
  }
}
