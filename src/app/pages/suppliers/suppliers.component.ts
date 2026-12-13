import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CreateSupplierRequest, Supplier, SuppliersApiService } from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { UiTextareaComponent } from '../../ui/textarea.component';

export interface SupplierDialogData {
  readonly supplier: Supplier | null;
}

@Component({
  selector: 'app-supplier-dialog',
  imports: [
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiTextareaComponent,
    UiButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="isEdit ? 'Edit Supplier' : 'Add New Supplier'">
      <form class="sup-form" (submit)="submit($event)" novalidate>
        @if (formError()) {
          <p class="sup-error" role="alert">{{ formError() }}</p>
        }

        <app-ui-form-field label="Name" for="sup-name" [required]="true">
          <app-ui-input
            id="sup-name"
            [value]="name()"
            [disabled]="submitting()"
            (valueChange)="name.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Contact Person" for="sup-contact">
          <app-ui-input
            id="sup-contact"
            [value]="contactPerson()"
            [disabled]="submitting()"
            (valueChange)="contactPerson.set($event)"
          />
        </app-ui-form-field>

        <div class="sup-row">
          <app-ui-form-field label="Phone" for="sup-phone">
            <app-ui-input
              id="sup-phone"
              [value]="phone()"
              [disabled]="submitting()"
              (valueChange)="phone.set($event)"
            />
          </app-ui-form-field>

          <app-ui-form-field label="Email" for="sup-email">
            <app-ui-input
              id="sup-email"
              type="email"
              [value]="email()"
              [disabled]="submitting()"
              (valueChange)="email.set($event)"
            />
          </app-ui-form-field>
        </div>

        <app-ui-form-field label="Address" for="sup-address">
          <app-ui-textarea
            id="sup-address"
            [rows]="2"
            [value]="address()"
            [disabled]="submitting()"
            (valueChange)="address.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Notes" for="sup-note">
          <app-ui-textarea
            id="sup-note"
            [rows]="2"
            [value]="note()"
            [disabled]="submitting()"
            (valueChange)="note.set($event)"
          />
        </app-ui-form-field>

        <div dialog-actions class="sup-actions">
          <app-ui-button variant="secondary" type="button" (click)="close()">Cancel</app-ui-button>
          <app-ui-button
            type="button"
            [disabled]="submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            {{ submitting() ? 'Saving...' : 'Save' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .sup-form {
      display: grid;
      gap: 14px;
      min-width: min(440px, 84vw);
    }
    .sup-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .sup-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .sup-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 520px) {
      .sup-row {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class SupplierDialogComponent {
  private readonly data = inject<SupplierDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<Supplier | undefined>);
  private readonly suppliersApi = inject(SuppliersApiService);
  private readonly toasts = inject(ToastService);

  readonly isEdit = !!this.data.supplier;
  readonly name = signal(this.data.supplier?.name ?? '');
  readonly contactPerson = signal(this.data.supplier?.contactPerson ?? '');
  readonly phone = signal(this.data.supplier?.phone ?? '');
  readonly email = signal(this.data.supplier?.email ?? '');
  readonly address = signal(this.data.supplier?.address ?? '');
  readonly note = signal(this.data.supplier?.note ?? '');
  readonly formError = signal('');
  readonly submitting = signal(false);

  close(): void {
    this.ref.close();
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    if (!this.name().trim()) {
      this.formError.set('Name is required');
      return;
    }

    this.submitting.set(true);
    this.formError.set('');

    const payload: CreateSupplierRequest = {
      name: this.name(),
      contactPerson: this.contactPerson() || undefined,
      phone: this.phone() || undefined,
      email: this.email() || undefined,
      address: this.address() || undefined,
      note: this.note() || undefined,
    };

    const request = this.data.supplier
      ? this.suppliersApi.update(this.data.supplier.id, payload)
      : this.suppliersApi.create(payload);

    request.subscribe({
      next: (saved) => {
        this.submitting.set(false);
        this.ref.close(saved);
      },
      error: (err) => {
        this.submitting.set(false);
        const status = err?.statusCode ?? err?.status;
        const errorsMap = err?.errors ?? err?.error?.errors;
        const msg = err?.serverMessage || err?.error?.message || err?.message;
        if (status === 422 && errorsMap) {
          const fieldErrors = Object.values(errorsMap).flat().join('; ');
          this.formError.set(fieldErrors || 'Validation error');
        } else if (status === 400 && msg) {
          this.formError.set(msg);
        } else {
          this.formError.set(msg || 'Failed to save. Please try again.');
          this.toasts.toast(msg || 'Failed to save', { warn: true });
        }
      },
    });
  }
}

@Component({
  selector: 'app-suppliers',
  imports: [UiButtonComponent, UiEmptyStateComponent, UiIconComponent, UiSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Suppliers</h1>
        <p>Manage your suppliers and contact info</p>
      </div>
      <div class="phead__actions">
        <app-ui-button (click)="openCreateModal()">
          <app-ui-icon name="plus" [size]="16" />
          Add Supplier
        </app-ui-button>
      </div>
    </div>

    @if (isLoading()) {
      <div class="sup-grid" aria-busy="true">
        @for (item of [0, 1, 2]; track item) {
          <section class="card">
            <app-ui-skeleton width="140px" height="20px" />
            <app-ui-skeleton height="64px" />
          </section>
        }
      </div>
    } @else if (suppliers().length === 0) {
      <section class="card">
        <app-ui-empty-state title="No suppliers found">
          <app-ui-button (click)="openCreateModal()">Add First Supplier</app-ui-button>
        </app-ui-empty-state>
      </section>
    } @else {
      <div class="sup-grid">
        @for (supplier of suppliers(); track supplier.id) {
          <article class="card sup-card">
            <div class="sup-card__head">
              <span class="av" aria-hidden="true">{{ getInitials(supplier.name) }}</span>
              <div class="sup-card__title">
                <h2>{{ supplier.name }}</h2>
                @if (supplier.contactPerson) {
                  <small class="muted">{{ supplier.contactPerson }}</small>
                }
              </div>
            </div>

            <dl class="sup-card__details">
              @if (supplier.phone) {
                <div>
                  <dt>Phone</dt>
                  <dd>{{ supplier.phone }}</dd>
                </div>
              }
              @if (supplier.email) {
                <div>
                  <dt>Email</dt>
                  <dd>{{ supplier.email }}</dd>
                </div>
              }
              @if (supplier.address) {
                <div>
                  <dt>Address</dt>
                  <dd>{{ supplier.address }}</dd>
                </div>
              }
              @if (supplier.note) {
                <div>
                  <dt>Notes</dt>
                  <dd>{{ supplier.note }}</dd>
                </div>
              }
            </dl>

            <div class="sup-card__foot">
              <app-ui-button
                variant="secondary"
                icon="edit"
                size="sm"
                (click)="openEditModal(supplier)"
              >
                Edit
              </app-ui-button>
              <app-ui-button
                variant="danger"
                icon="trash"
                size="sm"
                [disabled]="deletingIds().has(supplier.id)"
                [loading]="deletingIds().has(supplier.id)"
                (click)="deleteSupplier(supplier)"
              >
                Delete
              </app-ui-button>
            </div>
          </article>
        }
      </div>
    }
  `,
  styles: `
    .sup-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: var(--gap);
    }
    .sup-card {
      display: grid;
      gap: 14px;
      align-content: start;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
      transition: transform 0.18s var(--ease), box-shadow 0.18s var(--ease);
    }
    .sup-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
    }
    .sup-card__head {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .sup-card .av {
      background: var(--accent-soft);
      color: var(--accent-text);
      box-shadow: inset 0 0 0 1px var(--line);
      border-radius: var(--r-md);
    }
    .sup-card__title {
      min-width: 0;
    }
    .sup-card__title h2 {
      margin: 0;
      font-size: var(--fs-lg);
      letter-spacing: -0.01em;
      color: var(--ink);
    }
    .sup-card__details {
      margin: 0;
      display: grid;
      gap: 8px;
    }
    .sup-card__details div {
      display: grid;
      gap: 2px;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--line);
    }
    .sup-card__details div:last-child {
      border-bottom: 0;
      padding-bottom: 0;
    }
    .sup-card__details dt {
      font-size: var(--fs-2xs);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
      font-weight: 700;
    }
    .sup-card__details dd {
      margin: 0;
      font-size: var(--fs-md);
      color: var(--ink);
      overflow-wrap: anywhere;
    }
    .sup-card__foot {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 640px) {
      .sup-grid {
        grid-template-columns: 1fr;
      }
      .sup-card__foot {
        justify-content: flex-start;
      }
    }
  `,
})
export class SuppliersComponent implements OnInit {
  private readonly suppliersApi = inject(SuppliersApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  private readonly deletingIds = signal<ReadonlySet<string>>(new Set<string>());

  readonly suppliers = signal<Supplier[]>([]);
  readonly isLoading = signal(true);

  ngOnInit(): void {
    this.loadSuppliers();
  }

  loadSuppliers(): void {
    this.isLoading.set(true);
    this.suppliersApi.list().subscribe({
      next: (data) => {
        this.suppliers.set(Array.isArray(data) ? data : []);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toasts.toast('Failed to load suppliers', { warn: true });
      },
    });
  }

  openCreateModal(): void {
    const ref = this.dialogs.open<SupplierDialogComponent, SupplierDialogData>(
      SupplierDialogComponent,
      { supplier: null },
    );
    ref.closed.subscribe((saved) => {
      const supplier = saved as Supplier | undefined;
      if (!supplier) return;
      this.suppliers.update((list) => [...list, supplier]);
      this.toasts.toast('Supplier Created');
    });
  }

  openEditModal(supplier: Supplier): void {
    const ref = this.dialogs.open<SupplierDialogComponent, SupplierDialogData>(
      SupplierDialogComponent,
      { supplier },
    );
    ref.closed.subscribe((saved) => {
      const updated = saved as Supplier | undefined;
      if (!updated) return;
      this.suppliers.update((list) => list.map((s) => (s.id === updated.id ? updated : s)));
      this.toasts.toast('Supplier Updated');
    });
  }

  async deleteSupplier(supplier: Supplier): Promise<void> {
    // Guard against concurrent deletes for the same row (double-click / double confirm).
    if (this.deletingIds().has(supplier.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Delete Supplier',
      message: `Are you sure you want to delete ${supplier.name}? This cannot be undone.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    if (this.deletingIds().has(supplier.id)) return;
    this.deletingIds.update((set) => new Set(set).add(supplier.id));

    this.suppliersApi.removeById(supplier.id).subscribe({
      next: () => {
        this.suppliers.set(this.suppliers().filter((s) => s.id !== supplier.id));
        this.deletingIds.update((set) => {
          const next = new Set(set);
          next.delete(supplier.id);
          return next;
        });
        this.toasts.toast('Supplier Deleted');
      },
      error: () => {
        this.deletingIds.update((set) => {
          const next = new Set(set);
          next.delete(supplier.id);
          return next;
        });
        this.toasts.toast('Delete Failed', { warn: true });
      },
    });
  }

  getInitials(name: string): string {
    return name
      .split(' ')
      .filter((n) => !!n)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }
}
