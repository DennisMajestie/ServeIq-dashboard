import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
  type WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BranchesApiService,
  CreateWaiterRequest,
  UploadApiService,
  User,
  UserApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize, interval } from 'rxjs';
import {
  StaffResetPinDialogComponent,
  type StaffResetPinDialogData,
  isValidStaffPin,
} from './staff-reset-pin-dialog.component';
import { PermissionDirective } from '../../core/permission.directive';
import { StaffCompetitionService, type ArenaRole } from '../../core/staff-competition.service';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { DialogService } from '../../ui/dialog.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiChartComponent, UiChartDataset } from '../../ui/chart.component';
import { IconName, UiIconComponent } from '../../ui/icon.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { UiFileUploadComponent } from '../../ui/file-upload.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';

export interface StaffDialogData {
  readonly user: User | null;
}

const ROLE_OPTIONS: readonly UiOption[] = [
  { value: 'waiter', label: 'Waiter' },
  { value: 'supervisor', label: 'Supervisor' },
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
      gap: 14px;
      min-width: min(420px, 84vw);
    }
    .stf-error {
      margin: 0;
      padding: 9px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .stf-hint {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--well);
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .stf-avatar {
      width: 96px;
      max-height: 96px;
      object-fit: cover;
      border-radius: var(--r-full);
      box-shadow:
        0 0 0 3px var(--card),
        var(--shadow);
    }
    .stf-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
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
  private readonly dialogs = inject(DialogService);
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
          const pin = (user as User & { pin?: string }).pin;
          if (pin) this.dialogs.open(StaffPinDialogComponent, { pin });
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
      margin: 0;
      padding: 14px 18px;
      border-radius: var(--r-md);
      background: var(--accent-soft);
      color: var(--muted);
      font-size: var(--fs-md);
      text-align: center;
    }
    strong {
      color: var(--accent-text);
      font-family: var(--font-mono, monospace);
      font-size: var(--fs-2xl);
      letter-spacing: 0.12em;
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
    UiChartComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiInputComponent,
    MoneyComponent,
    UiSkeletonComponent,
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

    <div class="stf-overview">
      <div class="stf-main">
        <section class="card stf-block">
          <header class="section-head">
            <h2>Today's leaders</h2>
            <app-ui-badge tone="info" [dot]="true">Today</app-ui-badge>
          </header>
          <div class="seg seg--accent arena-tabs" role="group" aria-label="Choose a role">
            @for (arena of arenaTabs; track arena.id) {
              <button
                type="button"
                [attr.aria-pressed]="competition.role() === arena.id"
                (click)="competition.setRole(arena.id)"
              >
                <app-ui-icon [name]="arena.icon" [size]="15" /> {{ arena.label }}
              </button>
            }
          </div>
          @if (competition.loading()) {
            <div class="arena-podium" aria-busy="true">
              @for (slot of [0, 1, 2]; track slot) {
                <app-ui-skeleton height="118px" />
              }
            </div>
          } @else {
            <div class="arena-podium">
              @for (entry of competition.entries().slice(0, 3); track entry.id; let i = $index) {
                <article class="arena-podium__card" [class.arena-podium__card--first]="i === 0">
                  <span class="arena-podium__mark" aria-hidden="true">
                    <app-ui-icon
                      [name]="i === 0 ? 'trophy' : i === 1 ? 'medal' : 'star'"
                      [size]="22"
                    />
                  </span>
                  <span class="av av--sm" aria-hidden="true">
                    @if (entry.avatarUrl) {
                      <img [src]="entry.avatarUrl" [alt]="entry.name" />
                    } @else {
                      {{ initialsOf(entry.name) }}
                    }
                  </span>
                  <strong>{{ entry.name }}</strong>
                  <small class="muted">{{ entry.detail }}</small>
                  <span class="arena-podium__score">
                    {{ entry.value }}{{ competition.role() === 'waiter' ? '%' : '' }}
                    @if (entry.movement > 0) {
                      <app-ui-icon name="arrowUp" [size]="14" />
                    } @else if (entry.movement < 0) {
                      <app-ui-icon name="arrowDown" [size]="14" />
                    }
                  </span>
                  @if (entry.moneyKobo !== undefined && entry.moneyKobo !== null) {
                    <span class="arena-podium__money"><app-money [kobo]="entry.moneyKobo" /></span>
                  }
                  <span class="meter"
                    ><i
                      [style.width.%]="(entry.value / (competition.entries()[0]?.value || 1)) * 100"
                    ></i
                  ></span>
                </article>
              } @empty {
                <app-ui-empty-state
                  title="No results yet"
                  message="Nothing recorded for this role today."
                />
              }
            </div>
            @if (competition.entries().length > 3) {
              <div class="arena-rest">
                @for (entry of competition.entries().slice(3); track entry.id) {
                  <div class="arena-rest__row">
                    <span class="arena-rest__rank">#{{ entry.rank }}</span>
                    <span class="arena-rest__name">{{ entry.name }}</span>
                    <span class="muted">{{ entry.detail }}</span>
                    <strong
                      >{{ entry.value }}{{ competition.role() === 'waiter' ? '%' : '' }}</strong
                    >
                  </div>
                }
              </div>
            }
          }
        </section>

        <section class="card stf-block">
          <header class="section-head"><h2>Staff list</h2></header>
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
                      <app-ui-badge
                        [dot]="true"
                        [tone]="user.isActive === false ? 'bad' : 'good'"
                        >{{ user.isActive === false ? 'Inactive' : 'Active' }}</app-ui-badge
                      >
                    </td>
                    <td>
                      <div class="row-actions">
                        <app-ui-button
                          *appPermission="'edit_staff'"
                          class="icon-action"
                          icon="edit"
                          variant="secondary"
                          size="sm"
                          title="Edit"
                          aria-label="Edit"
                          (click)="openEditWaiter(user)"
                        ></app-ui-button>
                        <app-ui-button
                          *appPermission="'reset_password'"
                          class="icon-action"
                          icon="key"
                          variant="warning"
                          size="sm"
                          title="Reset PIN"
                          aria-label="Reset PIN"
                          [disabled]="busyIds().has(user.id)"
                          [loading]="resettingIds().has(user.id)"
                          (click)="resetPin(user)"
                        ></app-ui-button>
                        <app-ui-button
                          *appPermission="'edit_staff'"
                          class="icon-action"
                          [icon]="user.isActive === false ? 'refresh' : 'power'"
                          [variant]="user.isActive === false ? 'success' : 'danger'"
                          size="sm"
                          [title]="user.isActive === false ? 'Reactivate' : 'Deactivate'"
                          [attr.aria-label]="user.isActive === false ? 'Reactivate' : 'Deactivate'"
                          [disabled]="busyIds().has(user.id)"
                          [loading]="togglingIds().has(user.id)"
                          (click)="toggleStatus(user)"
                        ></app-ui-button>
                        <app-ui-button
                          *appPermission="'delete_staff'"
                          class="icon-action"
                          icon="trash"
                          variant="danger"
                          size="sm"
                          title="Delete"
                          aria-label="Delete"
                          [disabled]="busyIds().has(user.id)"
                          [loading]="deletingIds().has(user.id)"
                          (click)="deleteWaiter(user)"
                        ></app-ui-button>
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
      </div>

      <aside class="stf-side">
        <section class="card stf-block">
          <header class="section-head">
            <h2>Staff accounts</h2>
            <app-ui-badge tone="good" [dot]="true">{{ activeCount() }} Active</app-ui-badge>
          </header>
          @for (user of dutyStaff(); track user.id) {
            <div class="stf-duty-row">
              <span class="av av--sm" aria-hidden="true">{{ initialsOf(user.fullName) }}</span>
              <span class="stf-duty__text">
                <strong>{{ user.fullName }}</strong>
                <small class="muted">{{ user.role || 'Staff' }}</small>
              </span>
              <app-ui-badge [tone]="user.isActive === false ? 'bad' : 'good'">{{
                user.isActive === false ? 'Inactive' : 'Active'
              }}</app-ui-badge>
            </div>
          }
          <app-ui-button variant="secondary" size="sm" (click)="showAllDuty.set(!showAllDuty())">
            {{ showAllDuty() ? 'Show active only' : 'Show everyone' }}
          </app-ui-button>
        </section>

        <section class="card stf-block">
          <header class="section-head"><h2>Staff by role</h2></header>
          @if (roleLabels().length) {
            <app-ui-chart
              type="bar"
              [labels]="roleLabels()"
              [datasets]="roleDatasets()"
              [showAxes]="false"
              height="180px"
              ariaLabel="Active staff by role"
            />
          }
          <div class="stf-shift-foot">
            <span>Active accounts</span>
            <strong>{{ activeCount() }}</strong>
          </div>
        </section>
      </aside>
    </div>
  `,
  styles: `
    .stf-head {
      display: flex;
      gap: 10px;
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
      padding: 4px 10px;
      border-radius: var(--r-full);
      background: var(--well);
      color: var(--ink-2);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .stf-overview {
      display: grid;
      grid-template-columns: minmax(0, 1.7fr) minmax(280px, 1fr);
      gap: var(--gap);
      align-items: start;
    }
    .stf-main,
    .stf-side {
      display: grid;
      gap: var(--gap);
      min-width: 0;
    }
    .stf-block {
      padding: var(--pad);
      box-shadow: var(--shadow-sm);
    }
    .stf-block h2 {
      margin: 0;
      font-size: var(--fs-lg);
      font-weight: 700;
    }
    .arena-tabs {
      margin: 16px 0;
    }
    .arena-podium {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--gap);
    }
    .arena-podium__card {
      display: grid;
      justify-items: center;
      gap: 8px;
      padding: 18px 12px;
      text-align: center;
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      background: var(--card);
      box-shadow: var(--shadow-sm);
      transition:
        box-shadow 0.18s var(--ease),
        transform 0.18s var(--ease);
    }
    .arena-podium__card:hover {
      box-shadow: var(--shadow);
      transform: translateY(-2px);
    }
    .arena-podium__card--first {
      border-color: var(--accent);
      box-shadow:
        0 8px 20px -14px var(--accent),
        var(--shadow-sm);
    }
    .arena-podium__mark {
      display: grid;
      place-items: center;
      width: 38px;
      height: 38px;
      border-radius: var(--r-full);
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    .arena-podium__card .av {
      background: var(--accent-soft);
      color: var(--accent-text);
      box-shadow: inset 0 0 0 1px var(--line);
    }
    .arena-podium__score {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--ink);
    }
    .arena-podium__money {
      color: var(--muted);
      font-size: var(--fs-xs);
    }
    .arena-podium__card .meter {
      width: 100%;
      margin-top: 6px;
    }
    .arena-rest {
      display: grid;
      gap: 2px;
      margin-top: 14px;
    }
    .arena-rest__row {
      display: grid;
      grid-template-columns: 36px minmax(0, 1fr) auto auto;
      align-items: center;
      gap: 10px;
      padding: 10px 8px;
      border-bottom: 1px solid var(--line);
      border-radius: var(--r-sm);
    }
    .arena-rest__rank {
      color: var(--accent-text);
      font-size: var(--fs-xs);
      font-weight: 700;
    }
    .arena-rest__name {
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .stf-duty-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 0;
      border-bottom: 1px solid var(--line);
    }
    .stf-duty-row .av {
      background: var(--accent-soft);
      color: var(--accent-text);
      box-shadow: inset 0 0 0 1px var(--line);
    }
    .stf-duty__text {
      display: grid;
      gap: 2px;
      flex: 1;
      min-width: 0;
    }
    .stf-shift-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;
      border-radius: var(--r-md);
      background: var(--brand-soft);
      color: var(--accent-text);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    @media (max-width: 720px) {
      .arena-podium {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 1100px) {
      .stf-overview {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class StaffComponent implements OnInit {
  private readonly api = inject(UserApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly competition = inject(StaffCompetitionService);
  readonly arenaTabs: readonly { id: ArenaRole; label: string; icon: IconName }[] = [
    { id: 'waiter', label: 'Waiters', icon: 'card' },
    { id: 'rider', label: 'Riders', icon: 'grid' },
    { id: 'chef', label: 'Chefs', icon: 'check' },
  ];
  readonly search = signal('');
  readonly staff = signal<readonly User[]>([]);
  readonly isLoading = signal(true);
  /** Set when the staff list fails to load, so a failure is not shown as "No staff members" (#42). */
  readonly loadError = signal<string | null>(null);
  /** Staff ids with a PIN reset in flight. */
  readonly resettingIds = signal<ReadonlySet<string>>(new Set<string>());
  /** Staff ids with a deactivate or reactivate in flight. */
  readonly togglingIds = signal<ReadonlySet<string>>(new Set<string>());
  /** Staff ids with a delete in flight. */
  readonly deletingIds = signal<ReadonlySet<string>>(new Set<string>());
  /**
   * Staff ids with any reset PIN, deactivate, reactivate or delete in flight (#42).
   * A row with one action in flight blocks every other action on that row.
   */
  readonly busyIds = computed<ReadonlySet<string>>(
    () => new Set([...this.resettingIds(), ...this.togglingIds(), ...this.deletingIds()]),
  );
  readonly showAllDuty = signal(false);
  readonly activeStaff = computed(() => this.staff().filter((user) => user.isActive !== false));
  readonly activeCount = computed(() => this.activeStaff().length);
  readonly dutyStaff = computed(() =>
    this.showAllDuty() ? this.staff() : this.activeStaff().slice(0, 5),
  );
  readonly roleLabels = computed(() => [
    ...new Set(this.staff().map((user) => user.role || 'Staff')),
  ]);
  readonly roleDatasets = computed<readonly UiChartDataset[]>(() => [
    {
      label: 'Active',
      data: this.roleLabels().map(
        (role) =>
          this.staff().filter((user) => (user.role || 'Staff') === role && user.isActive !== false)
            .length,
      ),
      colorToken: '--c2',
    },
  ]);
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

  initialsOf(name: string | undefined): string {
    const parts = (name || 'Staff').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'ST';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  ngOnInit(): void {
    this.loadStaff();
    this.competition.load();
    interval(30000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.competition.load());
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
   * Confirms the reset; the backend generates a new 4-digit PIN and returns it.
   */
  resetPin(
    user: User,
    prompt: { title: string; confirmLabel: string } = {
      title: 'Reset PIN?',
      confirmLabel: 'Reset PIN',
    },
  ): void {
    if (this.isBusy(user.id)) return;
    void this.dialogs
      .confirm({
        ...prompt,
        message: `A new 4-digit PIN will be generated for ${user.fullName}.`,
        tone: 'primary',
      })
      .then((confirmed) => {
        if (!confirmed || this.isBusy(user.id)) return;
        this.setBusy(this.resettingIds, user.id, true);
        this.api
          .resetStaffPin(user.id, '')
          .pipe(finalize(() => this.setBusy(this.resettingIds, user.id, false)))
          .subscribe({
            next: (response) => {
              const pin = response?.pin;
              if (!pin) {
                this.toasts.toast('PIN reset, but no PIN was returned', { warn: true });
                return;
              }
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
        this.setBusy(this.togglingIds, user.id, true);
        let deactivated = false;
        this.api
          .deactivateUser(user.id)
          .pipe(
            finalize(() => {
              this.setBusy(this.togglingIds, user.id, false);
              // Offer the backend-generated PIN only once this row's guard is released.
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
        this.setBusy(this.togglingIds, user.id, true);
        let reactivated = false;
        this.api
          .reactivateUser(user.id)
          .pipe(
            finalize(() => {
              this.setBusy(this.togglingIds, user.id, false);
              // Offer the backend-generated PIN only once this row's guard is released.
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
        this.setBusy(this.deletingIds, user.id, true);
        this.api
          .deleteWaiter(user.id)
          .pipe(finalize(() => this.setBusy(this.deletingIds, user.id, false)))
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

  private setBusy(ids: WritableSignal<ReadonlySet<string>>, id: string, busy: boolean): void {
    ids.update((current) => {
      const next = new Set(current);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}

export { StaffResetPinDialogComponent, isValidStaffPin };
export type { StaffResetPinDialogData };
