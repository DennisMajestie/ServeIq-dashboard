import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  Branch,
  BranchesApiService,
  Customer,
  CustomerQuery,
  CustomersApiService,
  RegisterCustomerRequest,
  showApiErrorToast,
} from '@ombria/shared';
import { firstValueFrom } from 'rxjs';
import { BranchContextService } from '../../core/branch-context.service';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { PaginationMeta, UiPaginationComponent } from '../../ui/pagination.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-register-customer-dialog',
  imports: [
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiCheckboxComponent,
    UiButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Register customer">
      <form class="cust-form" (submit)="submit($event)" novalidate>
        @if (formError()) {
          <p class="cust-error" role="alert">{{ formError() }}</p>
        }

        <app-ui-form-field label="Full name" for="cw-name" [required]="true">
          <app-ui-input
            id="cw-name"
            placeholder="Full name"
            [value]="fullName()"
            [disabled]="submitting()"
            (valueChange)="fullName.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Phone number" for="cw-phone" [required]="true">
          <app-ui-input
            id="cw-phone"
            type="tel"
            placeholder="Phone number"
            [value]="phoneNumber()"
            [disabled]="submitting()"
            (valueChange)="phoneNumber.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Email (optional)" for="cw-email">
          <app-ui-input
            id="cw-email"
            type="email"
            placeholder="Email (optional)"
            [value]="email()"
            [disabled]="submitting()"
            (valueChange)="email.set($event)"
          />
        </app-ui-form-field>

        <app-ui-checkbox
          id="cw-consent"
          label="Receive marketing messages"
          [checked]="marketingConsent()"
          [disabled]="submitting()"
          (checkedChange)="marketingConsent.set($event)"
        />

        <div dialog-actions class="cust-actions">
          <app-ui-button variant="secondary" type="button" (click)="close()">Cancel</app-ui-button>
          <app-ui-button
            type="button"
            [disabled]="submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            {{ submitting() ? 'Saving...' : 'Register' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .cust-form {
      display: grid;
      gap: 14px;
      min-width: min(380px, 84vw);
    }
    .cust-error {
      margin: 0;
      padding: 9px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .cust-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class RegisterCustomerDialogComponent {
  private readonly ref = inject(DialogRef<boolean | undefined>);
  private readonly api = inject(CustomersApiService);
  protected readonly _data = inject<Record<string, never>>(DIALOG_DATA, { optional: true });

  readonly fullName = signal('');
  readonly phoneNumber = signal('');
  readonly email = signal('');
  readonly marketingConsent = signal(false);
  readonly formError = signal('');
  readonly submitting = signal(false);

  close(): void {
    this.ref.close(false);
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.submitting()) return;
    const fullName = this.fullName().trim();
    const phoneNumber = this.phoneNumber().trim();
    if (!fullName || !phoneNumber) {
      this.formError.set('Name and phone are required');
      return;
    }

    this.submitting.set(true);
    this.formError.set('');
    const payload: RegisterCustomerRequest = {
      fullName,
      phoneNumber,
      email: this.email().trim() || undefined,
      marketingConsent: this.marketingConsent(),
    };

    try {
      await firstValueFrom(this.api.create(payload));
      this.submitting.set(false);
      this.ref.close(true);
    } catch (err: unknown) {
      this.submitting.set(false);
      const e = err as { serverMessage?: string; message?: string };
      this.formError.set(e?.serverMessage || e?.message || 'Could not register customer');
    }
  }
}

const STATUS_OPTIONS: readonly UiOption[] = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

@Component({
  selector: 'app-customers',
  imports: [
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiInputComponent,
    UiPaginationComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Customers</h1>
        <p>Customer directory and visit history</p>
      </div>
      <div class="phead__actions">
        @if (permissions.hasPermission('manage_customers')) {
          <app-ui-button (click)="register()">
            <app-ui-icon name="plus" [size]="16" />
            Register Customer
          </app-ui-button>
        }
      </div>
    </div>

    <div class="cust-filters">
      <div class="cust-filter">
        <label class="sr" for="cust-branch">Branch</label>
        <app-ui-select
          id="cust-branch"
          [options]="branchOptions()"
          [value]="branchId()"
          (valueChange)="onBranchValue($event)"
        />
      </div>
      <div class="cust-filter cust-filter--search">
        <label class="sr" for="cust-search">Search customers</label>
        <app-ui-input
          id="cust-search"
          type="search"
          placeholder="Search name, phone, code..."
          [value]="search()"
          (valueChange)="onSearchValue($event)"
        />
      </div>
      <div class="cust-filter">
        <label class="sr" for="cust-status">Status</label>
        <app-ui-select
          id="cust-status"
          [options]="statusOptions"
          [value]="status()"
          (valueChange)="onStatusValue($event)"
        />
      </div>
    </div>

    <section class="card">
      @if (loading()) {
        <div class="cust-loading" aria-busy="true">
          @for (item of [0, 1, 2, 3]; track item) {
            <app-ui-skeleton height="36px" />
          }
        </div>
      } @else if (customers().length === 0) {
        <app-ui-empty-state title="No customers found" />
      } @else {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Visits</th>
                <th>Total spend</th>
                <th>Points</th>
                <th>Rewards</th>
                <th>Registered</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (c of customers(); track c.id) {
                <tr
                  class="clickable"
                  tabindex="0"
                  (click)="openProfile(c)"
                  (keydown.enter)="openProfile(c)"
                >
                  <td>
                    <div class="cust-name">
                      <strong>{{ c.fullName }}</strong>
                      <small class="muted">{{ c.customerCode }}</small>
                    </div>
                  </td>
                  <td>{{ c.phoneNumber }}</td>
                  <td class="num">{{ c.totalVisits || 0 }}</td>
                  <td class="num">
                    <app-money [kobo]="c.totalSpendKobo || 0" />
                  </td>
                  <td class="num">{{ c.pointsBalance || 0 }}</td>
                  <td class="num">{{ c.availableRewards || 0 }}</td>
                  <td>{{ formatDate(c.registeredAt) }}</td>
                  <td>
                    <app-ui-badge [tone]="c.status === 'inactive' ? 'neutral' : 'good'">
                      {{ c.status }}
                    </app-ui-badge>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="cust-pager">
          <app-ui-pagination [meta]="paginationMeta()" (pageChange)="goToPage($event)" />
        </div>
      }
    </section>
  `,
  styles: `
    .cust-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: var(--gap);
    }
    .cust-filter {
      min-width: 170px;
    }
    .cust-filter--search {
      flex: 1;
      min-width: 220px;
      max-width: 340px;
    }
    .cust-loading {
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
    thead th {
      color: var(--muted);
      font-weight: 600;
      font-size: var(--fs-xs);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    th,
    td {
      padding: 12px 14px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    tbody tr:last-child td {
      border-bottom: 0;
    }
    tr.clickable {
      cursor: pointer;
    }
    tr.clickable:hover td {
      background: var(--card-2);
    }
    .cust-name {
      display: grid;
      gap: 2px;
    }
    .cust-name strong {
      color: var(--ink);
    }
    .cust-pager {
      margin-top: var(--gap);
      padding-top: var(--gap);
      border-top: 1px solid var(--line);
      display: flex;
      justify-content: flex-end;
    }
  `,
})
export class CustomersComponent implements OnInit {
  private readonly api = inject(CustomersApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly router = inject(Router);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly branchContext = inject(BranchContextService);
  protected readonly permissions = inject(PermissionService);

  readonly statusOptions = STATUS_OPTIONS;
  readonly customers = signal<Customer[]>([]);
  readonly branches = signal<Branch[]>([]);
  readonly branchId = signal('');
  readonly search = signal('');
  readonly status = signal('');
  readonly page = signal(1);
  readonly meta = signal({ total: 0, page: 1, limit: 20, totalPages: 0 });
  readonly loading = signal(true);

  readonly branchOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: 'All branches' },
    ...this.branches().map((b) => ({ value: b.id, label: b.name })),
  ]);

  readonly paginationMeta = computed<PaginationMeta>(() => {
    const m = this.meta();
    return {
      page: m.page,
      perPage: m.limit,
      total: m.total,
      totalPages: m.totalPages || 1,
    };
  });

  private initialized = false;
  private lastShellBranch = '';

  constructor() {
    effect(() => {
      const next = this.branchContext.activeBranchId();
      if (!this.initialized || next === this.lastShellBranch) return;
      this.lastShellBranch = next;
      this.branchId.set(next);
      this.page.set(1);
      void this.load();
    });
  }

  ngOnInit(): void {
    this.initialized = true;
    const saved = this.readBranchId();
    this.lastShellBranch = saved;
    this.branchId.set(saved);
    void this.loadBranches();
    void this.load();
  }

  private readBranchId(): string {
    try {
      return localStorage.getItem('branchId') || localStorage.getItem('activeBranchId') || '';
    } catch {
      return '';
    }
  }

  async loadBranches(): Promise<void> {
    try {
      const list = await firstValueFrom(this.branchesApi.list());
      this.branches.set(list ?? []);
    } catch (err) {
      this.toasts.toast(showApiErrorToast(err, 'Failed to load branches'), { warn: true });
    }
  }

  onBranchValue(value: string): void {
    this.branchId.set(value);
    this.page.set(1);
    void this.load();
  }

  onSearchValue(value: string): void {
    this.search.set(value.trim());
    this.page.set(1);
    void this.load();
  }

  onStatusValue(value: string): void {
    this.status.set(value);
    this.page.set(1);
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    const query: CustomerQuery = {
      page: this.page(),
      limit: 20,
      branchId: this.branchId() || undefined,
      search: this.search() || undefined,
      status: this.status() || undefined,
    };
    try {
      const res = await firstValueFrom(this.api.list(query));
      this.customers.set(res?.data ?? []);
      if (res?.meta) this.meta.set(res.meta);
    } catch (err: unknown) {
      const e = err as { serverMessage?: string; message?: string };
      this.toasts.toast(e?.serverMessage || e?.message || 'Could not load customers', {
        warn: true,
      });
    } finally {
      this.loading.set(false);
    }
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > (this.meta().totalPages || 1)) return;
    this.page.set(nextPage);
    void this.load();
  }

  changePage(delta: number): void {
    this.goToPage(this.page() + delta);
  }

  openProfile(customer: Customer): void {
    void this.router.navigate(['/customers', customer.id]);
  }

  register(): void {
    const ref = this.dialogs.open(RegisterCustomerDialogComponent, {});
    ref.closed.subscribe((created) => {
      if (!created) return;
      this.toasts.toast('Customer registered');
      void this.load();
    });
  }

  formatDate(value?: string | Date | null): string {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-NG');
  }
}
