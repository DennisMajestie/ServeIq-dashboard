import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { AdminApiService, AdminPaymentProvider, showApiErrorToast } from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiDialogComponent } from '../../../ui/dialog.component';
import { DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../../ui/form-field.component';
import { UiIconComponent } from '../../../ui/icon.component';
import { UiInputComponent } from '../../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../../ui/select.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

const TYPE_OPTIONS: readonly UiOption[] = [
  { value: 'manual', label: 'Manual' },
  { value: 'webhook', label: 'Webhook' },
];

const VERIFICATION_OPTIONS: readonly UiOption[] = [
  { value: 'none', label: 'None' },
  { value: 'hmac-sha512', label: 'HMAC-SHA512' },
  { value: 'rsa', label: 'RSA' },
];

export interface PaymentProviderDialogData {
  readonly provider: AdminPaymentProvider | null;
}

@Component({
  selector: 'app-payment-provider-dialog',
  imports: [
    UiButtonComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="isEdit ? 'Edit Payment Provider' : 'New Payment Provider'">
      <form class="pp-form" (submit)="submit($event)">
        @if (error()) {
          <p class="pp-error" role="alert">{{ error() }}</p>
        }

        <app-ui-form-field label="Provider Key (unique)" for="pp-name">
          <app-ui-input
            id="pp-name"
            placeholder="e.g. opay, monnify"
            [disabled]="isEdit"
            [value]="name()"
            (valueChange)="name.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Display Label" for="pp-label">
          <app-ui-input
            id="pp-label"
            placeholder="e.g. Stripe"
            [value]="label()"
            (valueChange)="label.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Type" for="pp-type">
          <app-ui-select
            id="pp-type"
            [options]="typeOptions"
            [value]="type()"
            (valueChange)="onType($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Verification Method" for="pp-verify">
          <app-ui-select
            id="pp-verify"
            [options]="verificationOptions"
            [value]="verification()"
            (valueChange)="onVerification($event)"
          />
        </app-ui-form-field>

        <div class="pp-actions">
          <app-ui-button variant="secondary" (click)="close(false)">Cancel</app-ui-button>
          <app-ui-button
            [disabled]="submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            {{ submitting() ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Provider' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .pp-form {
      display: grid;
      gap: 12px;
      min-width: min(400px, 84vw);
    }
    .pp-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .pp-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 4px;
    }
  `,
})
export class PaymentProviderDialogComponent {
  private readonly ref = inject(DialogRef<boolean | undefined>);
  private readonly data = inject<PaymentProviderDialogData>(DIALOG_DATA, { optional: true }) ?? {
    provider: null,
  };
  private readonly adminApi = inject(AdminApiService);
  private readonly toasts = inject(ToastService);

  readonly isEdit = !!this.data.provider;
  readonly typeOptions = TYPE_OPTIONS;
  readonly verificationOptions = VERIFICATION_OPTIONS;

  readonly name = signal(this.data.provider?.name ?? '');
  readonly label = signal(this.data.provider?.label ?? '');
  readonly type = signal<'manual' | 'webhook'>(
    this.data.provider?.type === 'webhook' ? 'webhook' : 'manual',
  );
  readonly verification = signal<'hmac-sha512' | 'rsa' | 'none'>(
    this.data.provider?.verificationMethod || this.data.provider?.verification_method || 'none',
  );
  readonly error = signal('');
  readonly submitting = signal(false);

  onType(value: string): void {
    this.type.set(value === 'webhook' ? 'webhook' : 'manual');
  }

  onVerification(value: string): void {
    if (value === 'hmac-sha512' || value === 'rsa') {
      this.verification.set(value);
      return;
    }
    this.verification.set('none');
  }

  close(saved: boolean): void {
    this.ref.close(saved);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;

    const trimmedName = this.name().trim();
    const trimmedLabel = this.label().trim();
    if (!this.isEdit && (!trimmedName || !trimmedLabel)) {
      this.error.set('Name and label are required');
      return;
    }
    if (this.isEdit && !trimmedLabel) {
      this.error.set('Label is required');
      return;
    }
    // Branch settings are keyed by this name, and the API layer converts key casing in both
    // directions, so capitals or symbols would silently lose a branch's settings.
    if (!this.isEdit && !/^[a-z][a-z0-9_]*$/.test(trimmedName)) {
      this.error.set(
        'Provider key must start with a lowercase letter and use only lowercase letters, digits and underscores (e.g. opay, monnify).',
      );
      return;
    }

    const rawVerify = this.verification();
    const verificationMethod: 'hmac-sha512' | 'rsa' | undefined =
      rawVerify === 'hmac-sha512' || rawVerify === 'rsa' ? rawVerify : undefined;

    this.submitting.set(true);
    this.error.set('');

    if (this.data.provider) {
      this.adminApi
        .updatePaymentProvider(this.data.provider.id, {
          label: trimmedLabel,
          type: this.type(),
          verification_method: verificationMethod,
        })
        .subscribe({
          next: () => {
            this.submitting.set(false);
            this.toasts.toast('Provider Updated');
            this.ref.close(true);
          },
          error: () => {
            this.submitting.set(false);
            this.error.set('Update Failed');
          },
        });
      return;
    }

    this.adminApi
      .createPaymentProvider({
        name: trimmedName,
        label: trimmedLabel,
        type: this.type(),
        verification_method: verificationMethod,
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.toasts.toast('Provider Created');
          this.ref.close(true);
        },
        error: () => {
          this.submitting.set(false);
          this.error.set('Create Failed');
        },
      });
  }
}

@Component({
  selector: 'app-admin-payment-providers',
  imports: [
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
        <h1>Payment Providers</h1>
        <p>
          Platform-wide payment providers available to every business. Define providers once here;
          branches enable and configure their own keys in Settings.
        </p>
      </div>
      <div class="phead__actions">
        <app-ui-button (click)="openCreate()">
          <app-ui-icon name="plus" [size]="16" />
          New Provider
        </app-ui-button>
      </div>
    </div>

    <section class="card">
      <div class="pp-head">
        <h2>All Providers</h2>
        @if (providers().length > 0) {
          <span class="muted">{{ providers().length }} configured</span>
        }
      </div>

      @if (isLoading()) {
        <div class="pp-loading" aria-busy="true">
          @for (item of [0, 1, 2]; track item) {
            <app-ui-skeleton height="38px" />
          }
        </div>
      } @else if (providers().length === 0) {
        <app-ui-empty-state
          icon="card"
          title="No payment providers yet"
          hint="Click New Provider to add one."
        />
      } @else {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Provider</th>
                <th>Type</th>
                <th>Verification</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (p of providers(); track p.id) {
                <tr>
                  <td>
                    <div class="pp-name">
                      <strong>{{ p.label }}</strong>
                      <small class="muted num">{{ p.name }}</small>
                    </div>
                  </td>
                  <td>
                    <app-ui-badge tone="neutral">{{ typeLabel(p) }}</app-ui-badge>
                  </td>
                  <td>
                    <app-ui-badge tone="neutral">{{ verificationLabel(p) }}</app-ui-badge>
                  </td>
                  <td>
                    <app-ui-badge [tone]="isActive(p) ? 'good' : 'bad'">
                      {{ isActive(p) ? 'Active' : 'Inactive' }}
                    </app-ui-badge>
                  </td>
                  <td>
                    <div class="row-actions">
                      <app-ui-button
                        variant="ghost"
                        size="sm"
                        [attr.aria-label]="isActive(p) ? 'Deactivate' : 'Activate'"
                        (click)="toggleActive(p)"
                        [loading]="busyIds().has(p.id)"
                        [disabled]="busyIds().has(p.id)"
                      >
                        {{ isActive(p) ? 'Deactivate' : 'Activate' }}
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
    .pp-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .pp-head h2 {
      margin: 0;
      font-size: var(--fs-lg);
    }
    .pp-loading {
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
    .pp-name {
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
export class PaymentProvidersComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly busyIds = signal<ReadonlySet<string>>(new Set());

  readonly providers = signal<AdminPaymentProvider[]>([]);
  readonly isLoading = signal(true);

  ngOnInit(): void {
    this.load();
  }

  isActive(p: AdminPaymentProvider): boolean {
    return p.isActive ?? p.is_active;
  }

  typeLabel(p: AdminPaymentProvider): string {
    return p.type === 'webhook' ? 'Webhook' : 'Manual';
  }

  verificationLabel(p: AdminPaymentProvider): string {
    const method = p.verificationMethod || p.verification_method;
    if (!method || method === 'none') return '—';
    return method.toUpperCase();
  }

  openCreate(): void {
    const ref = this.dialogs.open(PaymentProviderDialogComponent, { provider: null });
    ref.closed.subscribe((saved) => {
      if (saved) this.load();
    });
  }

  edit(p: AdminPaymentProvider): void {
    const ref = this.dialogs.open(PaymentProviderDialogComponent, { provider: p });
    ref.closed.subscribe((saved) => {
      if (saved) this.load();
    });
  }

  toggleActive(p: AdminPaymentProvider): void {
    // Guard against concurrent toggles for the same provider (double-click).
    if (this.busyIds().has(p.id)) return;
    this.busyIds.update((s) => new Set(s).add(p.id));
    this.adminApi
      .updatePaymentProvider(p.id, { is_active: !this.isActive(p) })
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

  async remove(p: AdminPaymentProvider): Promise<void> {
    // Guard against concurrent deletes for the same provider (double-click).
    if (this.busyIds().has(p.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Delete provider?',
      message: `"${p.label}" will be removed from the platform. Branches that configured it keep their keys but it will no longer be available for new branches.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    if (this.busyIds().has(p.id)) return;
    this.busyIds.update((s) => new Set(s).add(p.id));

    this.adminApi
      .deletePaymentProvider(p.id)
      .pipe(finalize(() => this.clearBusy(p.id)))
      .subscribe({
        next: () => {
          this.toasts.toast('Provider Deleted');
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
    this.adminApi.listPaymentProviders().subscribe({
      next: (list) => {
        this.providers.set(Array.isArray(list) ? list : []);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to load payment providers'), {
          warn: true,
        });
      },
    });
  }
}
