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
  BranchesApiService,
  CreateWaiterRequest,
  UploadApiService,
  User,
  UserApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import {
  StaffResetPinDialogComponent,
  StaffResetPinDialogData,
  isValidStaffPin,
} from './staff-reset-pin-dialog.component';
import { PermissionDirective } from '../../core/permission.directive';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { DialogService } from '../../ui/dialog.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFileUploadComponent } from '../../ui/file-upload.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';

export interface StaffDialogData {
  readonly user: User | null;
}

const ROLE_OPTIONS: readonly UiOption[] = [
  { value: 'waiter', label: 'Waiter' },
  { value: 'supervisor', label: 'Supervisor (Business Manager)' },
  { value: 'manager', label: 'Manager' },
  { value: 'chef', label: 'Chef' },
  { value: 'rider', label: 'Rider' },
];

@Component({
  selector: 'app-staff-dialog',
  imports: [
    UiButtonComponent,
    UiDialogComponent,
    UiFileUploadComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.user ? 'Edit Staff Member' : 'Add Staff Member'">
      <form class="stf-form" (submit)="submit($event)" novalidate>
        @if (error()) {
          <p class="stf-error" role="alert">{{ error() }}</p>
        }
        <app-ui-form-field label="Full Name" for="stf-name" [required]="true">
          <app-ui-input
            id="stf-name"
            [value]="name()"
            [disabled]="submitting()"
            (valueChange)="name.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Email" for="stf-email">
          <app-ui-input
            id="stf-email"
            type="email"
            [value]="email()"
            [disabled]="submitting()"
            (valueChange)="email.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Phone" for="stf-phone">
          <app-ui-input
            id="stf-phone"
            [value]="phone()"
            [disabled]="submitting()"
            (valueChange)="phone.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Role" for="stf-role" [required]="true">
          <app-ui-select
            id="stf-role"
            [options]="roles"
            [value]="role()"
            [disabled]="submitting()"
            (valueChange)="onRole($event)"
          />
        </app-ui-form-field>
        <app-ui-file-upload
          accept="image/*"
          [disabled]="submitting()"
          (filesChange)="onAvatar($event)"
        />
        @if (avatarUrl()) {
          <img class="stf-avatar" [src]="avatarUrl()" alt="Selected avatar" />
        }
        @if (!data.user) {
          <p class="stf-hint">A PIN will be generated for this staff member.</p>
        }
        <div dialog-actions class="stf-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button
            [disabled]="submitting() || !name().trim()"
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
    .stf-form {
      display: grid;
      gap: 12px;
      min-width: min(420px, 84vw);
    }
    .stf-error {
      margin: 0;
      color: var(--bad);
      font-size: var(--fs-sm);
    }
    .stf-hint {
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .stf-avatar {
      max-height: 96px;
      width: 96px;
      object-fit: cover;
      border-radius: var(--r-full);
    }
    .stf-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class StaffDialogComponent {
  readonly data = inject<StaffDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<User | undefined>);
  private readonly api = inject(UserApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly uploads = inject(UploadApiService);
  private readonly toasts = inject(ToastService);
  readonly roles = ROLE_OPTIONS;
  readonly name = signal(this.data.user?.fullName ?? '');
  readonly email = signal(this.data.user?.email ?? '');
  readonly phone = signal('');
  readonly role = signal<string>(this.data.user?.role ?? 'waiter');
  readonly avatarUrl = signal('');
  readonly submitting = signal(false);
  readonly error = signal('');
  private avatarFile: File | null = null;

  close(value: User | undefined): void {
    this.ref.close(value);
  }

  onRole(value: string): void {
    this.role.set(value);
  }

  onAvatar(files: readonly File[]): void {
    this.avatarFile = files[0] ?? null;
    if (!this.avatarFile) return;
    const reader = new FileReader();
    reader.onload = () => this.avatarUrl.set(String(reader.result ?? ''));
    reader.readAsDataURL(this.avatarFile);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    const fullName = this.name().trim();
    if (!fullName) {
      this.error.set('Full name is required.');
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const finish = (avatar_url?: string) => {
      if (this.data.user) {
        this.api
          .updateUser(this.data.user.id, {
            fullName,
            email: this.email(),
            role: this.role() as any,
            avatar_url,
          } as any)
          .subscribe({
            next: (user) => {
              this.submitting.set(false);
              this.close({ ...this.data.user!, ...user });
            },
            error: (err) => {
              this.submitting.set(false);
              this.error.set(showApiErrorToast(err, 'Could not update staff member'));
            },
          });
        return;
      }
      const stored = localStorage.getItem('branchId') || localStorage.getItem('businessId') || '';
      if (!stored) {
        this.submitting.set(false);
        this.error.set('No Branch Found');
        return;
      }
      const payload: CreateWaiterRequest = {
        fullName,
        email: this.email(),
        phone: this.phone(),
        branchId: stored,
        role: this.role() as any,
        avatar_url,
      } as CreateWaiterRequest;
      this.api.createWaiter(payload).subscribe({
        next: (user) => {
          this.submitting.set(false);
          this.toasts.toast('Staff member added');
          this.close(user);
        },
        error: (err) => {
          this.submitting.set(false);
          this.error.set(showApiErrorToast(err, 'Could not add staff member'));
        },
      });
    };
    const file = this.avatarFile;
    if (!file) {
      finish();
      return;
    }
    this.uploads.uploadFile(file).subscribe({
      next: (result) => finish(result.url),
      error: (err) => {
        // Saving continues without the photo, as before, but the failure is no longer silent (#42).
        const reason = showApiErrorToast(err, 'no response from the server').replace(/\.$/, '');
        this.toasts.toast(`Photo upload failed: ${reason}. Saving without a photo.`, {
          warn: true,
        });
        finish(undefined);
      },
    });
  }
}

@Component({
  selector: 'app-staff-pin-dialog',
  imports: [UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Staff PIN">
      <p>
        PIN: <strong>{{ data.pin }}</strong>
      </p>
      <div dialog-actions><app-ui-button (click)="close()">Done</app-ui-button></div>
    </app-ui-dialog>
  `,
  styles: `
    p {
      color: var(--muted);
      font-size: var(--fs-md);
    }
    strong {
      color: var(--ink);
      font-family: var(--font-mono, monospace);
    }
  `,
})
export class StaffPinDialogComponent {
  readonly data = inject<{ pin: string }>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);

  close(): void {
    this.ref.close();
  }
}

@Component({
  selector: 'app-staff',
  imports: [
    PermissionDirective,
    UiBadgeComponent,
    UiButtonComponent,
    UiIconComponent,
    UiInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Staff</h1>
        <p>Manage staff members, roles and PINs.</p>
      </div>
      <div class="stf-head">
        <app-ui-input
          type="search"
          placeholder="Search staff"
          [value]="search()"
          (valueChange)="search.set($event)"
        />
        <app-ui-button *appPermission="'create_staff'" icon="plus" (click)="openAddStaffModal()"
          >Add Staff</app-ui-button
        >
      </div>
    </div>

    <section class="card">
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loadError(); as message) {
              <tr role="alert">
                <td colspan="5">Could not load staff. {{ message }}</td>
              </tr>
            }
            @for (user of filteredWaiters(); track user.id) {
              <tr>
                <td>{{ user.fullName }}</td>
                <td>{{ user.email || '—' }}</td>
                <td>
                  <span class="stf-role"
                    ><app-ui-icon name="user" [size]="14" /> {{ user.role }}</span
                  >
                </td>
                <td>
                  <app-ui-badge [dot]="true" [tone]="user.isActive === false ? 'bad' : 'good'">{{
                    user.isActive === false ? 'Inactive' : 'Active'
                  }}</app-ui-badge>
                </td>
                <td>
                  <div class="row-actions">
                    <app-ui-button
                      *appPermission="'edit_staff'"
                      icon="edit"
                      variant="secondary"
                      size="sm"
                      (click)="openEditWaiter(user)"
                      >Edit</app-ui-button
                    >
                    <app-ui-button
                      *appPermission="'reset_password'"
                      icon="key"
                      variant="warning"
                      size="sm"
                      [disabled]="busyIds().has(user.id)"
                      (click)="resetPin(user)"
                      >Reset PIN</app-ui-button
                    >
                    <app-ui-button
                      *appPermission="'edit_staff'"
                      [icon]="user.isActive === false ? 'refresh' : 'power'"
                      [variant]="user.isActive === false ? 'success' : 'danger'"
                      size="sm"
                      [disabled]="busyIds().has(user.id)"
                      (click)="toggleStatus(user)"
                    >
                      {{ user.isActive === false ? 'Reactivate' : 'Deactivate' }}
                    </app-ui-button>
                    <app-ui-button
                      *appPermission="'delete_staff'"
                      icon="trash"
                      variant="danger"
                      size="sm"
                      [disabled]="busyIds().has(user.id)"
                      (click)="deleteWaiter(user)"
                      >Delete</app-ui-button
                    >
                  </div>
                </td>
              </tr>
            } @empty {
              @if (!loadError()) {
                <tr>
                  <td colspan="5">No staff members.</td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .stf-head {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
    }
    .stf-head app-ui-input {
      min-width: 220px;
    }
    .stf-role {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--muted);
    }
  `,
})
export class StaffComponent implements OnInit {
  private readonly api = inject(UserApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  readonly search = signal('');
  readonly staff = signal<readonly User[]>([]);
  readonly isLoading = signal(true);
  /** Set when the staff list fails to load, so a failure is not shown as "No staff members" (#42). */
  readonly loadError = signal<string | null>(null);
  /** Staff ids with a reset PIN, deactivate, reactivate or delete in flight (#42). */
  readonly busyIds = signal<ReadonlySet<string>>(new Set());
  readonly filteredWaiters = computed(() => {
    const query = this.search().toLowerCase().trim();
    return query
      ? this.staff().filter(
          (user) =>
            user.fullName.toLowerCase().includes(query) ||
            (user.email || '').toLowerCase().includes(query),
        )
      : this.staff();
  });

  ngOnInit(): void {
    this.loadStaff();
  }

  loadStaff(): void {
    this.loadError.set(null);
    this.api.listStaff().subscribe({
      next: (rows) => {
        this.staff.set(rows ?? []);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.loadError.set(showApiErrorToast(err, 'The server did not respond.'));
        this.isLoading.set(false);
      },
    });
    this.branchesApi.getStats().subscribe({
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load branch stats'), { warn: true }),
    });
  }

  openAddStaffModal(): void {
    this.dialogs.open(StaffDialogComponent, { user: null }).closed.subscribe((value) => {
      const user = value as User | undefined;
      if (user) this.staff.update((list) => [...list, user]);
    });
  }

  openEditWaiter(user: User): void {
    this.dialogs.open(StaffDialogComponent, { user }).closed.subscribe((value) => {
      const updated = value as User | undefined;
      if (updated)
        this.staff.update((list) => list.map((u) => (u.id === user.id ? { ...u, ...updated } : u)));
    });
  }

  /**
   * Confirms the reset and collects the new PIN in one dialog, then sends the
   * PIN the manager entered. Cancelling the dialog sends nothing.
   */
  resetPin(
    user: User,
    prompt: Omit<StaffResetPinDialogData, 'message'> = {
      title: 'Reset PIN?',
      confirmLabel: 'Reset PIN',
    },
  ): void {
    const data: StaffResetPinDialogData = {
      ...prompt,
      message: `Enter a new 4-digit PIN for ${user.fullName}.`,
    };
    if (this.isBusy(user.id)) return;
    this.dialogs.open(StaffResetPinDialogComponent, data).closed.subscribe((value) => {
      const pin = typeof value === 'string' ? value : '';
      if (!isValidStaffPin(pin) || this.isBusy(user.id)) return;
      this.setBusy(user.id, true);
      this.api
        .resetStaffPin(user.id, pin)
        .pipe(finalize(() => this.setBusy(user.id, false)))
        .subscribe({
          next: () => {
            this.staff.update((list) => list.map((u) => (u.id === user.id ? { ...u, pin } : u)));
            this.dialogs.open(StaffPinDialogComponent, { pin });
          },
          error: (err) =>
            this.toasts.toast(showApiErrorToast(err, 'Could not reset PIN'), { warn: true }),
        });
    });
  }

  toggleStatus(user: User): void {
    if (user.isActive === false) this.reactivateWaiter(user);
    else this.deactivateWaiter(user);
  }

  deactivateWaiter(user: User): void {
    if (this.isBusy(user.id)) return;
    void this.dialogs
      .confirm({
        title: 'Deactivate staff member?',
        message: `${user.fullName} will be logged out and their PIN invalidated.`,
        confirmLabel: 'Deactivate',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed || this.isBusy(user.id)) return;
        this.setBusy(user.id, true);
        let deactivated = false;
        this.api
          .deactivateUser(user.id)
          .pipe(
            finalize(() => {
              this.setBusy(user.id, false);
              // Prompt for the new PIN only once this row's guard is released.
              if (deactivated)
                this.resetPin(user, { title: 'Reset PIN?', confirmLabel: 'Reset PIN' });
            }),
          )
          .subscribe({
            next: () => {
              deactivated = true;
              this.staff.update((list) =>
                list.map((u) => (u.id === user.id ? { ...u, isActive: false } : u)),
              );
            },
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Deactivation failed'), { warn: true }),
          });
      });
  }

  reactivateWaiter(user: User): void {
    if (this.isBusy(user.id)) return;
    void this.dialogs
      .confirm({
        title: 'Reactivate staff member?',
        message: `${user.fullName} will be able to sign in again.`,
        confirmLabel: 'Reactivate',
      })
      .then((confirmed) => {
        if (!confirmed || this.isBusy(user.id)) return;
        this.setBusy(user.id, true);
        let reactivated = false;
        this.api
          .reactivateUser(user.id)
          .pipe(
            finalize(() => {
              this.setBusy(user.id, false);
              if (reactivated)
                this.resetPin(user, { title: 'Generate New PIN?', confirmLabel: 'Generate PIN' });
            }),
          )
          .subscribe({
            next: () => {
              reactivated = true;
              this.staff.update((list) =>
                list.map((u) => (u.id === user.id ? { ...u, isActive: true } : u)),
              );
            },
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Reactivation failed'), { warn: true }),
          });
      });
  }

  deleteWaiter(user: User): void {
    if (this.isBusy(user.id)) return;
    void this.dialogs
      .confirm({
        title: 'Delete staff member?',
        message: `Delete ${user.fullName}?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed || this.isBusy(user.id)) return;
        this.setBusy(user.id, true);
        this.api
          .deleteWaiter(user.id)
          .pipe(finalize(() => this.setBusy(user.id, false)))
          .subscribe({
            next: () => this.staff.update((list) => list.filter((u) => u.id !== user.id)),
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Could not delete staff member'), {
                warn: true,
              }),
          });
      });
  }

  private isBusy(id: string): boolean {
    return this.busyIds().has(id);
  }

  private setBusy(id: string, busy: boolean): void {
    this.busyIds.update((ids) => {
      const next = new Set(ids);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}

export { StaffResetPinDialogComponent, isValidStaffPin };
export type { StaffResetPinDialogData };
