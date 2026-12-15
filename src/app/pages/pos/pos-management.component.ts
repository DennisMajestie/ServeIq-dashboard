import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  Branch,
  BranchesApiService,
  PosApiService,
  PosTerminal,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { BranchContextService } from '../../core/branch-context.service';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { UiTabsComponent, UiTabItem } from '../../ui/tabs.component';
import { OnlinePaymentsComponent } from './online-payments.component';
import { PaymentAttentionComponent } from './payment-attention.component';

export interface PosTerminalDialogData {
  readonly terminal: PosTerminal | null;
}

@Component({
  selector: 'app-pos-terminal-dialog',
  imports: [
    UiButtonComponent,
    UiCheckboxComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.terminal ? 'Edit POS Terminal' : 'Add POS Terminal'">
      <form class="pos-form" (submit)="submit($event)" novalidate>
        <app-ui-form-field label="Label" for="pos-label" [required]="true">
          <app-ui-input
            id="pos-label"
            [value]="label()"
            [disabled]="submitting()"
            (valueChange)="label.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field
          label="Serial Number"
          for="pos-serial"
          hint="On the back of the machine. Needed to send amounts to a Moniepoint machine."
        >
          <app-ui-input
            id="pos-serial"
            [value]="serial()"
            [disabled]="submitting()"
            (valueChange)="serial.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Account Number" for="pos-account">
          <app-ui-input
            id="pos-account"
            maxlength="30"
            [value]="account()"
            [disabled]="submitting()"
            (valueChange)="account.set($event)"
          />
        </app-ui-form-field>
        <app-ui-checkbox
          id="pos-active"
          label="Active"
          [checked]="active()"
          [disabled]="submitting()"
          (checkedChange)="active.set($event)"
        />
        @if (error()) {
          <p class="pos-error" role="alert">{{ error() }}</p>
        }
        <div dialog-actions class="pos-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button
            [disabled]="!label().trim() || submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            Save
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .pos-form {
      display: grid;
      gap: 14px;
      min-width: min(420px, 84vw);
    }
    .pos-error {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .pos-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class PosTerminalDialogComponent {
  readonly data = inject<PosTerminalDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<any | undefined>);
  readonly label = signal(this.data.terminal?.label ?? '');
  readonly serial = signal(this.data.terminal?.serialNumber ?? '');
  readonly account = signal(this.data.terminal?.accountNumber ?? '');
  readonly active = signal(this.data.terminal?.isActive ?? true);
  readonly submitting = signal(false);
  readonly error = signal('');

  close(value: any | undefined): void {
    this.ref.close(value);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    if (!this.label().trim()) return;
    this.submitting.set(true);
    this.close({
      label: this.label().trim(),
      is_active: this.active(),
      serial_number: this.serial() || undefined,
      account_number: this.account() || undefined,
    });
  }
}

@Component({
  selector: 'app-pos-management',
  imports: [
    OnlinePaymentsComponent,
    PaymentAttentionComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiCheckboxComponent,
    UiInputComponent,
    UiSelectComponent,
    UiSkeletonComponent,
    UiTabsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Payments and card machines</h1>
        <p>Card machines, bank transfer accounts and when takeaway guests pay.</p>
      </div>
    </div>

    @if (branchOptions().length > 1) {
      <section class="card pos-branch">
        <app-ui-select
          [options]="branchOptions()"
          [value]="activeBranchId()"
          (valueChange)="setActiveBranch($event)"
        />
      </section>
    }

    @if (canSeeAttention() && activeBranchId()) {
      <app-payment-attention [branchId]="activeBranchId()" />
    }

    <app-ui-tabs [items]="sections" [(active)]="activeSection" label="POS sections" />

    <section class="card pos-section">
      @switch (activeSection()) {
        @case ('terminals') {
          <header>
            <strong>POS Terminals</strong>
            <app-ui-button
              [disabled]="isCreatingTerminal()"
              [loading]="isCreatingTerminal()"
              (click)="addTerminal()"
              >Add Terminal</app-ui-button
            >
          </header>
          @if (loadingTerminals()) {
            <app-ui-skeleton height="56px" />
          } @else {
            <table class="table">
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Serial</th>
                  <th>Account</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (terminal of terminals(); track terminal.id) {
                  <tr>
                    <td>{{ terminal.label }}</td>
                    <td>{{ terminal.serialNumber || '—' }}</td>
                    <td>{{ terminal.accountNumber || '—' }}</td>
                    <td>
                      <app-ui-badge [tone]="terminal.isActive ? 'good' : 'neutral'">{{
                        terminal.isActive ? 'Active' : 'Inactive'
                      }}</app-ui-badge>
                    </td>
                    <td>
                      <div class="row-actions">
                        <app-ui-button
                          size="sm"
                          variant="secondary"
                          icon="edit"
                          [disabled]="isTerminalBusy(terminal.id)"
                          [loading]="isTerminalBusy(terminal.id)"
                          (click)="editTerminal(terminal)"
                          >Edit</app-ui-button
                        >
                        <app-ui-button
                          size="sm"
                          variant="danger"
                          icon="trash"
                          [disabled]="isTerminalBusy(terminal.id)"
                          [loading]="isTerminalBusy(terminal.id)"
                          (click)="deleteTerminal(terminal)"
                          >Delete</app-ui-button
                        >
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5">No terminals yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        }
        @case ('online-payments') {
          @if (!canEditPayments()) {
            <p class="pos-readonly" role="note">
              Only owners and managers can change payment settings.
            </p>
          } @else if (activeBranchId()) {
            <app-online-payments [branchId]="activeBranchId()" />
          }
        }
        @case ('payment-webhooks') {
          <header><strong>Bank transfer alerts</strong></header>
          @if (!canEditPayments()) {
            <p class="pos-readonly" role="note">
              Only owners and managers can change payment settings.
            </p>
          }
          @for (provider of providers(); track provider.name) {
            <div class="pos-provider">
              <app-ui-checkbox
                [id]="'pos-provider-' + provider.name"
                [label]="provider.label || provider.name"
                [checked]="enabledProviders().has(provider.name)"
                [disabled]="provider.type === 'manual' || !canEditPayments()"
                (checkedChange)="toggleProvider(provider.name, $event)"
              />
              @if (provider.verificationMethod === 'hmac-sha512') {
                <app-ui-input
                  type="password"
                  placeholder="Webhook secret (from your provider's dashboard)"
                  [disabled]="!canEditPayments()"
                  [value]="providerConfig(provider.name)['webhook_secret'] || ''"
                  (valueChange)="setProviderField(provider.name, 'webhook_secret', $event)"
                />
              } @else if (provider.verificationMethod === 'rsa') {
                <app-ui-input
                  placeholder="Public key (from your provider's dashboard)"
                  [disabled]="!canEditPayments()"
                  [value]="providerConfig(provider.name)['public_key'] || ''"
                  (valueChange)="setProviderField(provider.name, 'public_key', $event)"
                />
              }
              <app-ui-input
                placeholder="Account number"
                [id]="'pos-account-' + provider.name"
                [disabled]="!canEditPayments()"
                [error]="accountNumberError(provider.name)"
                [value]="providerConfig(provider.name)['account_number'] || ''"
                (valueChange)="setProviderField(provider.name, 'account_number', $event)"
              />
            </div>
          }
          <div class="pos-readiness">
            <app-ui-badge [tone]="ready() ? 'good' : 'warn'">{{
              ready() ? 'Ready' : 'Not finished'
            }}</app-ui-badge>
            <span class="muted">{{ readyCount() }} account(s) ready for transfers</span>
          </div>
          @if (canEditPayments()) {
            <app-ui-button
              [disabled]="isSavingPayment()"
              [loading]="isSavingPayment()"
              (click)="savePaymentSettings()"
              >Save Payment Settings</app-ui-button
            >
          }
        }
        @case ('takeaway-policy') {
          <header><strong>When do takeaway guests pay?</strong></header>
          <app-ui-select
            [options]="policyOptions"
            [value]="takeawayPolicy()"
            [disabled]="!canEditPayments()"
            (valueChange)="takeawayPolicy.set($event)"
          />
          @if (canEditPayments()) {
            <app-ui-button
              [disabled]="isSavingPayment()"
              [loading]="isSavingPayment()"
              (click)="savePaymentSettings()"
              >Save</app-ui-button
            >
          } @else {
            <p class="pos-readonly" role="note">
              Only owners and managers can change payment settings.
            </p>
          }
        }
      }
    </section>
  `,
  styles: `
    .pos-branch {
      margin-bottom: var(--gap);
      padding: var(--gap);
      border-radius: var(--r-lg);
      background: var(--well);
    }
    .pos-section {
      display: grid;
      gap: var(--gap);
    }
    .pos-section > header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--line);
    }
    .pos-provider {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 14px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .pos-provider + .pos-provider {
      margin-top: 10px;
    }
    .pos-readonly {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--warn-soft);
      color: var(--warn);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .pos-readiness {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px;
      border-radius: var(--r-md);
      background: var(--card-2);
      font-size: var(--fs-md);
    }
    .pos-section app-ui-button {
      min-height: 38px;
    }
  `,
})
export class PosManagementComponent implements OnInit {
  private readonly api = inject(PosApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly branchContext = inject(BranchContextService);
  private readonly permissions = inject(PermissionService);

  /** Payment settings decide where customers send money: owners and managers only. */
  readonly canEditPayments = computed(() => this.permissions.isManagerOrOwner());
  /** The same people the server lets see and settle them. */
  readonly canSeeAttention = computed(
    () => this.canEditPayments() || this.permissions.getRole() === 'supervisor',
  );
  /** Account numbers as last loaded or saved, to confirm any change before saving. */
  private readonly savedAccounts = signal<Record<string, string>>({});

  readonly sections: readonly UiTabItem[] = [
    { id: 'terminals', label: 'Terminals' },
    { id: 'online-payments', label: 'Online Payments' },
    { id: 'payment-webhooks', label: 'Bank transfer alerts' },
    { id: 'takeaway-policy', label: 'Takeaway payment' },
  ];
  readonly activeSection = signal('terminals');
  readonly terminals = signal<readonly PosTerminal[]>([]);
  readonly loadingTerminals = signal(true);
  readonly branches = signal<readonly Branch[]>([]);
  readonly activeBranchId = signal('');
  readonly providers = signal<readonly any[]>([]);
  readonly enabledProviders = signal<Set<string>>(new Set());
  readonly providerSettings = signal<Record<string, Record<string, string>>>({});
  readonly takeawayPolicy = signal('prepay');
  readonly isSavingPayment = signal(false);
  readonly isCreatingTerminal = signal(false);
  readonly busyTerminalIds = signal<ReadonlySet<string>>(new Set());
  readonly policyOptions: readonly UiOption[] = [
    { value: 'prepay', label: 'Before the order is made' },
    { value: 'pay_on_pickup', label: 'Pay on pickup' },
  ];
  readonly branchOptions = computed<readonly UiOption[]>(() =>
    this.branches().map((branch) => ({ value: branch.id, label: branch.name })),
  );
  readonly readyCount = computed(
    () =>
      Object.values(this.providerSettings()).filter((config) => config['account_number']).length,
  );
  readonly ready = computed(() => this.readyCount() > 0);

  ngOnInit(): void {
    this.loadTerminals();
    this.branchesApi.list().subscribe({
      next: (branches) => {
        this.branches.set(branches ?? []);
        // Same branch as the header and the rest of the app (follow-up to #54).
        this.activeBranchId.set(this.branchContext.activeBranchId() || branches?.[0]?.id || '');
        this.loadPaymentSettings();
      },
      error: (err) => {
        this.branches.set([]);
        this.toasts.toast(showApiErrorToast(err, 'Could not load branches'), { warn: true });
      },
    });
    this.branchesApi.getPlatformPaymentProviders().subscribe({
      next: (rows) => this.providers.set(rows ?? []),
      error: (err) => {
        this.providers.set([]);
        this.toasts.toast(showApiErrorToast(err, 'Could not load payment providers'), {
          warn: true,
        });
      },
    });
  }

  loadTerminals(): void {
    this.api.getAll().subscribe({
      next: (rows) => {
        this.terminals.set(rows ?? []);
        this.loadingTerminals.set(false);
      },
      error: (err) => {
        this.loadingTerminals.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not load terminals'), { warn: true });
      },
    });
  }

  setActiveBranch(id: string): void {
    this.activeBranchId.set(id);
    // Switch the app-wide branch, as Settings does, so the header follows.
    const branch = this.branches().find((b) => b.id === id);
    localStorage.setItem('activeBranchId', id);
    localStorage.setItem('branchId', id);
    localStorage.setItem('branchName', branch?.name ?? '');
    this.branchContext.syncFromStorage();
    this.loadPaymentSettings();
  }

  loadPaymentSettings(): void {
    const id = this.activeBranchId();
    if (!id) return;
    this.branchesApi.getById(id).subscribe({
      next: (branch) => {
        const settings = branch.settings ?? {};
        const enabled = new Set<string>(['manual', ...(settings.enabled_providers ?? [])]);
        if (!settings.enabled_providers && settings.payment_provider)
          enabled.add(settings.payment_provider);
        this.enabledProviders.set(enabled);
        const saved = configsByName(settings.payment_providers);
        this.providerSettings.set(saved);
        this.savedAccounts.set(accountNumbersOf(saved));
        this.takeawayPolicy.set(settings.takeaway_payment_policy ?? 'prepay');
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load payment settings'), {
          warn: true,
        }),
    });
  }

  isTerminalBusy(id: string): boolean {
    return this.busyTerminalIds().has(id);
  }

  private setTerminalBusy(id: string, busy: boolean): void {
    this.busyTerminalIds.update((ids) => {
      const next = new Set(ids);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  addTerminal(): void {
    if (this.isCreatingTerminal()) return;
    this.dialogs
      .open(PosTerminalDialogComponent, { terminal: null })
      .closed.subscribe((payload: any) => {
        if (!payload || this.isCreatingTerminal()) return;
        this.isCreatingTerminal.set(true);
        this.api
          .create(payload)
          .pipe(finalize(() => this.isCreatingTerminal.set(false)))
          .subscribe({
            next: () => {
              this.toasts.toast('Terminal saved');
              this.loadTerminals();
            },
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Save Failed'), { warn: true }),
          });
      });
  }

  editTerminal(terminal: PosTerminal): void {
    if (this.isTerminalBusy(terminal.id)) return;
    this.dialogs.open(PosTerminalDialogComponent, { terminal }).closed.subscribe((payload: any) => {
      if (!payload || this.isTerminalBusy(terminal.id)) return;
      this.setTerminalBusy(terminal.id, true);
      this.api
        .update(terminal.id, payload)
        .pipe(finalize(() => this.setTerminalBusy(terminal.id, false)))
        .subscribe({
          next: () => {
            this.toasts.toast('Terminal saved');
            this.loadTerminals();
          },
          error: (err) => this.toasts.toast(showApiErrorToast(err, 'Save Failed'), { warn: true }),
        });
    });
  }

  deleteTerminal(terminal: PosTerminal): void {
    if (this.isTerminalBusy(terminal.id)) return;
    void this.dialogs
      .confirm({
        title: 'Delete POS Terminal?',
        message: `Delete ${terminal.label}?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed || this.isTerminalBusy(terminal.id)) return;
        this.setTerminalBusy(terminal.id, true);
        this.api
          .remove(terminal.id)
          .pipe(finalize(() => this.setTerminalBusy(terminal.id, false)))
          .subscribe({
            next: () => {
              this.toasts.toast('Terminal deleted');
              this.loadTerminals();
            },
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Delete Failed'), { warn: true }),
          });
      });
  }

  providerConfig(name: string): Record<string, string> {
    return this.providerSettings()[name] ?? {};
  }

  toggleProvider(name: string, enabled: boolean): void {
    const next = new Set(this.enabledProviders());
    if (enabled) next.add(name);
    else next.delete(name);
    this.enabledProviders.set(next);
  }

  setProviderField(name: string, field: string, value: string): void {
    this.providerSettings.update((settings) => ({
      ...settings,
      [name]: { ...(settings[name] ?? {}), [field]: value },
    }));
  }

  /** A Nigerian (NUBAN) account number is exactly 10 digits. Empty means not set. */
  accountNumberError(name: string): string {
    const value = (this.providerConfig(name)['account_number'] ?? '').trim();
    return value && !/^\d{10}$/.test(value) ? 'Account number must be exactly 10 digits.' : '';
  }

  async savePaymentSettings(): Promise<void> {
    if (this.isSavingPayment() || !this.canEditPayments()) return;
    const invalid = this.providers().find((p) => this.accountNumberError(p.name));
    if (invalid) {
      this.toasts.toast(`Fix the account number for ${invalid.label || invalid.name} first.`, {
        warn: true,
      });
      return;
    }
    const before = this.savedAccounts();
    const after = accountNumbersOf(this.providerSettings());
    const changes = Object.keys({ ...before, ...after })
      .filter((name) => (before[name] ?? '') !== (after[name] ?? ''))
      .map((name) => `${name}: ${before[name] || 'none'} → ${after[name] || 'none'}`);
    if (changes.length > 0) {
      const confirmed = await this.dialogs.confirm({
        title: 'Change payment account?',
        message: `Customers will be told to pay into the new account. ${changes.join('; ')}`,
        confirmLabel: 'Change account',
        cancelLabel: 'Cancel',
        tone: 'danger',
      });
      if (!confirmed || this.isSavingPayment()) return;
    }
    this.isSavingPayment.set(true);
    const enabled = [...this.enabledProviders()];
    const settings = {
      payment_provider: enabled.find((name) => name !== 'manual') ?? 'manual',
      enabled_providers: enabled,
      payment_providers: Object.entries(this.providerSettings()).map(([name, config]) => {
        const known = this.providers().find((p) => p.name === name);
        return {
          name,
          ...(known && {
            label: known.label,
            type: known.type,
            verification_method: known.verificationMethod,
          }),
          config:
            config['account_number'] != null
              ? { ...config, account_number: config['account_number'].trim() }
              : { ...config },
        };
      }),
      takeaway_payment_policy: this.takeawayPolicy(),
    };
    this.branchesApi
      .updateSettings(this.activeBranchId(), { settings })
      .pipe(finalize(() => this.isSavingPayment.set(false)))
      .subscribe({
        next: () => {
          this.savedAccounts.set(after);
          this.toasts.toast('Payment settings saved');
        },
        error: (err) => {
          this.toasts.toast(showApiErrorToast(err, 'Could not save payment settings'), {
            warn: true,
          });
        },
      });
  }
}

/** The server keeps a list of `{ name, config }`. This screen works by name. */
function configsByName(saved: unknown): Record<string, Record<string, string>> {
  if (!Array.isArray(saved)) return {};
  return Object.fromEntries(
    saved.filter((p) => p?.name).map((p) => [p.name, { ...(p.config ?? {}) }]),
  );
}

function accountNumbersOf(
  settings: Record<string, Record<string, string>>,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [name, config] of Object.entries(settings ?? {})) {
    const value = (config?.['account_number'] ?? '').trim();
    if (value) result[name] = value;
  }
  return result;
}
