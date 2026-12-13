import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Department, DepartmentsApiService } from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiColumn, UiTableComponent, UiTableRowAction } from '../../ui/table.component';

export interface DepartmentDialogData {
  readonly department: Department | null;
}

@Component({
  selector: 'app-department-dialog',
  imports: [
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiCheckboxComponent,
    UiButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="isEdit ? 'Edit Department' : 'New Department'">
      <form class="dept-form" (submit)="submit($event)" novalidate>
        @if (formError()) {
          <p class="dept-error" role="alert">{{ formError() }}</p>
        }

        <app-ui-form-field label="Department Name" for="dept-name" [required]="true">
          <app-ui-input
            id="dept-name"
            placeholder="e.g. Kitchen, Bar, Grill"
            [value]="name()"
            [disabled]="submitting()"
            (valueChange)="name.set($event)"
          />
        </app-ui-form-field>

        @if (isEdit) {
          <app-ui-checkbox
            id="dept-active"
            label="Active"
            [checked]="isActive()"
            [disabled]="submitting()"
            (checkedChange)="isActive.set($event)"
          />
        }

        <div dialog-actions class="dept-actions">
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
    .dept-form {
      display: grid;
      gap: 14px;
      min-width: min(360px, 80vw);
    }
    .dept-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .dept-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 4px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class DepartmentDialogComponent {
  private readonly data = inject<DepartmentDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<Department | undefined>);
  private readonly departmentsApi = inject(DepartmentsApiService);

  readonly isEdit = !!this.data.department;
  readonly name = signal(this.data.department?.name ?? '');
  readonly isActive = signal(this.data.department?.isActive !== false);
  readonly formError = signal('');
  readonly submitting = signal(false);

  close(): void {
    this.ref.close();
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    const trimmed = this.name().trim();
    if (!trimmed) {
      this.formError.set('Department name is required');
      return;
    }
    this.submitting.set(true);
    this.formError.set('');

    if (this.data.department) {
      this.departmentsApi
        .update(this.data.department.id, { name: trimmed, is_active: this.isActive() })
        .subscribe({
          next: (updated) => {
            this.submitting.set(false);
            this.ref.close(updated);
          },
          error: (err) => {
            this.submitting.set(false);
            this.formError.set(
              err?.serverMessage ||
                err?.error?.message ||
                err?.message ||
                'Failed to update department',
            );
          },
        });
    } else {
      this.departmentsApi.create(trimmed).subscribe({
        next: (saved) => {
          this.submitting.set(false);
          this.ref.close(saved);
        },
        error: (err) => {
          this.submitting.set(false);
          this.formError.set(
            err?.serverMessage ||
              err?.error?.message ||
              err?.message ||
              'Failed to create department',
          );
        },
      });
    }
  }
}

@Component({
  selector: 'app-departments',
  imports: [UiButtonComponent, UiIconComponent, UiTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Departments</h1>
        <p>Create departments like Kitchen, Bar, Grill to assign orders during approval.</p>
      </div>
      <div class="phead__actions">
        <app-ui-button (click)="openCreateModal()">
          <app-ui-icon name="plus" [size]="16" />
          New Department
        </app-ui-button>
      </div>
    </div>

    <section class="card">
      <app-ui-table
        [columns]="columns"
        [rows]="tableRows()"
        [loading]="isLoading()"
        [error]="loadError()"
        [actions]="rowActions"
        [busyRowIds]="deletingIds()"
        emptyTitle="No Departments Yet"
        emptyMessage="Create departments like Kitchen, Bar, Grill to assign orders during approval."
        (rowActionItem)="onRowAction($event)"
      />
    </section>
  `,
  styles: `
    .phead {
      margin-bottom: var(--gap);
    }
    section.card {
      overflow: hidden;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    @media (max-width: 640px) {
      .phead__actions {
        width: 100%;
      }
    }
  `,
})
export class DepartmentsComponent implements OnInit {
  private readonly departmentsApi = inject(DepartmentsApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly deletingIds = signal<ReadonlySet<string>>(new Set<string>());

  readonly departments = signal<Department[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal('');

  readonly columns: readonly UiColumn[] = [
    { key: 'name', label: 'Name', sortable: true },
    {
      key: 'isActive',
      label: 'Status',
      kind: 'badge',
      format: (value) => (value === false ? 'Inactive' : 'Active'),
      badgeTone: (value) => (value === false ? 'neutral' : 'good'),
    },
    {
      key: 'createdAt',
      label: 'Created',
      format: (value) => (value ? new Date(String(value)).toLocaleDateString() : '—'),
    },
  ];

  readonly rowActions: readonly UiTableRowAction[] = [
    { id: 'edit', label: 'Edit' },
    { id: 'delete', label: 'Delete', tone: 'danger' },
  ];

  readonly tableRows = computed<readonly Record<string, unknown>[]>(() =>
    this.departments().map((d) => ({ ...d })),
  );

  ngOnInit(): void {
    this.loadDepartments();
  }

  loadDepartments(): void {
    this.isLoading.set(true);
    this.loadError.set('');
    this.departmentsApi.getAll(true).subscribe({
      next: (data) => {
        this.departments.set(Array.isArray(data) ? data : []);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.loadError.set('Failed to load departments');
        this.toasts.toast('Failed to load departments', { warn: true });
      },
    });
  }

  openCreateModal(): void {
    const ref = this.dialogs.open<DepartmentDialogComponent, DepartmentDialogData>(
      DepartmentDialogComponent,
      { department: null },
    );
    ref.closed.subscribe((saved) => {
      const dept = saved as Department | undefined;
      if (!dept) return;
      this.departments.update((list) => [...list, dept]);
      this.toasts.toast('Department Created');
    });
  }

  openEditModal(dept: Department): void {
    const ref = this.dialogs.open<DepartmentDialogComponent, DepartmentDialogData>(
      DepartmentDialogComponent,
      { department: dept },
    );
    ref.closed.subscribe((updated) => {
      const deptUpdated = updated as Department | undefined;
      if (!deptUpdated) return;
      this.departments.update((list) =>
        list.map((d) => (d.id === deptUpdated.id ? deptUpdated : d)),
      );
      this.toasts.toast('Department Updated');
    });
  }

  onRowAction(event: { action: string; row: Record<string, unknown> }): void {
    const dept = event.row as unknown as Department;
    if (event.action === 'edit') {
      this.openEditModal(dept);
    } else if (event.action === 'delete') {
      void this.deleteDepartment(dept);
    }
  }

  async deleteDepartment(dept: Department): Promise<void> {
    // Guard against concurrent deletes for the same row (double-click / double confirm).
    if (this.deletingIds().has(dept.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Delete Department',
      message: `Are you sure you want to delete "${dept.name}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    if (this.deletingIds().has(dept.id)) return;
    this.deletingIds.update((set) => new Set(set).add(dept.id));

    this.departmentsApi.remove(dept.id).subscribe({
      next: () => {
        this.departments.set(this.departments().filter((d) => d.id !== dept.id));
        this.deletingIds.update((set) => {
          const next = new Set(set);
          next.delete(dept.id);
          return next;
        });
        this.toasts.toast('Department Deleted');
      },
      error: () => {
        this.deletingIds.update((set) => {
          const next = new Set(set);
          next.delete(dept.id);
          return next;
        });
        this.toasts.toast('Delete Failed', { warn: true });
      },
    });
  }
}
