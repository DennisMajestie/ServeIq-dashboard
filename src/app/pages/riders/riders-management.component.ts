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
import {
  Branch,
  BranchesApiService,
  CreateRiderRequest,
  Rider,
  RidersApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { BranchContextService } from '../../core/branch-context.service';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

export interface RiderCreateDialogData {
  readonly branches: readonly Branch[];
  readonly defaultBranchId: string;
}

export interface RiderEditDialogData {
  readonly rider: Rider;
  readonly branches: readonly Branch[];
}

@Component({
  selector: 'app-rider-create-dialog',
  imports: [
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
    UiButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Add Delivery Rider">
      <form class="rider-form" (submit)="submit($event)" novalidate>
        <p class="rider-sub">
          The rider logs into the deliveries board with this email and password.
        </p>

        @if (formError()) {
          <p class="rider-error" role="alert">{{ formError() }}</p>
        }

        <app-ui-form-field label="Full name" for="rider-name" [required]="true">
          <app-ui-input
            id="rider-name"
            placeholder="e.g. Tunde Okafor"
            [value]="fullName()"
            [disabled]="submitting()"
            (valueChange)="fullName.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Email" for="rider-email" [required]="true">
          <app-ui-input
            id="rider-email"
            type="email"
            placeholder="rider@example.com"
            [value]="email()"
            [disabled]="submitting()"
            (valueChange)="email.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Password" for="rider-password" [required]="true">
          <app-ui-input
            id="rider-password"
            placeholder="Temporary login password"
            [value]="password()"
            [disabled]="submitting()"
            (valueChange)="password.set($event)"
          />
        </app-ui-form-field>

        <div class="rider-row">
          <app-ui-form-field label="Phone" for="rider-phone">
            <app-ui-input
              id="rider-phone"
              type="tel"
              placeholder="0801 234 5678"
              [value]="phone()"
              [disabled]="submitting()"
              (valueChange)="phone.set($event)"
            />
          </app-ui-form-field>

          <app-ui-form-field label="Vehicle" for="rider-vehicle">
            <app-ui-input
              id="rider-vehicle"
              placeholder="Motorcycle, Car..."
              [value]="vehicle()"
              [disabled]="submitting()"
              (valueChange)="vehicle.set($event)"
            />
          </app-ui-form-field>
        </div>

        <app-ui-form-field label="Branch" for="rider-branch" [required]="true">
          <app-ui-select
            id="rider-branch"
            [options]="branchOptions"
            [value]="branchId()"
            [disabled]="submitting()"
            (valueChange)="branchId.set($event)"
          />
        </app-ui-form-field>

        <div dialog-actions class="rider-actions">
          <app-ui-button variant="secondary" type="button" (click)="close()">Cancel</app-ui-button>
          <app-ui-button
            type="button"
            [disabled]="submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            {{ submitting() ? 'Creating...' : 'Add Rider' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .rider-form {
      display: grid;
      gap: 14px;
      min-width: min(440px, 84vw);
    }
    .rider-sub {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--well);
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .rider-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .rider-error {
      margin: 0;
      padding: 9px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .rider-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 520px) {
      .rider-row {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class RiderCreateDialogComponent {
  private readonly data = inject<RiderCreateDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<Rider | undefined>);
  private readonly ridersApi = inject(RidersApiService);
  private readonly toasts = inject(ToastService);

  readonly branchOptions: readonly UiOption[] = this.data.branches.map((b) => ({
    value: b.id,
    label: b.name,
  }));

  readonly fullName = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly phone = signal('');
  readonly vehicle = signal('');
  readonly branchId = signal(this.data.defaultBranchId);
  readonly formError = signal('');
  readonly submitting = signal(false);

  close(): void {
    this.ref.close();
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    const fullName = this.fullName().trim();
    const email = this.email().trim();
    const password = this.password();
    const branchId = this.branchId();
    if (!fullName || !email || !password || !branchId) {
      this.formError.set('Full name, email, password and branch are required.');
      return;
    }

    this.submitting.set(true);
    this.formError.set('');
    const payload: CreateRiderRequest = {
      fullName,
      email,
      password,
      branchId,
    };
    if (this.phone().trim()) payload.phone = this.phone().trim();
    if (this.vehicle().trim()) payload.vehicle = this.vehicle().trim();

    this.ridersApi.create(payload).subscribe({
      next: (rider) => {
        this.submitting.set(false);
        this.toasts.toast(`${rider.fullName || fullName} (${email}) created`);
        this.ref.close(rider);
      },
      error: (err) => {
        this.submitting.set(false);
        const msg = err?.serverMessage || err?.error?.message || 'Failed to create rider';
        this.formError.set(msg);
      },
    });
  }
}

@Component({
  selector: 'app-rider-edit-dialog',
  imports: [
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
    UiButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Edit ' + (riderName || 'Rider')">
      <form class="rider-form" (submit)="submit($event)" novalidate>
        @if (formError()) {
          <p class="rider-error" role="alert">{{ formError() }}</p>
        }

        <app-ui-form-field label="Vehicle" for="edit-rider-vehicle">
          <app-ui-input
            id="edit-rider-vehicle"
            placeholder="e.g. Motorcycle, Bicycle..."
            [value]="vehicle()"
            [disabled]="submitting()"
            (valueChange)="vehicle.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Branch" for="edit-rider-branch">
          <app-ui-select
            id="edit-rider-branch"
            [options]="branchOptions"
            [value]="branchId()"
            [disabled]="submitting()"
            (valueChange)="branchId.set($event)"
          />
        </app-ui-form-field>

        <div dialog-actions class="rider-actions">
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
    .rider-form {
      display: grid;
      gap: 14px;
      min-width: min(380px, 84vw);
    }
    .rider-error {
      margin: 0;
      padding: 9px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .rider-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class RiderEditDialogComponent {
  private readonly data = inject<RiderEditDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<Rider | undefined>);
  private readonly ridersApi = inject(RidersApiService);

  readonly riderName = this.data.rider.fullName;
  readonly branchOptions: readonly UiOption[] = this.data.branches.map((b) => ({
    value: b.id,
    label: b.name,
  }));

  readonly vehicle = signal(this.data.rider.vehicle ?? '');
  readonly branchId = signal(this.data.rider.branchId ?? '');
  readonly formError = signal('');
  readonly submitting = signal(false);

  close(): void {
    this.ref.close();
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    this.submitting.set(true);
    this.formError.set('');

    this.ridersApi
      .update(this.data.rider.id, {
        vehicle: this.vehicle().trim() || undefined,
        branchId: this.branchId(),
      })
      .subscribe({
        next: (updated) => {
          this.submitting.set(false);
          this.ref.close(updated);
        },
        error: () => {
          this.submitting.set(false);
          this.formError.set('Update Failed');
        },
      });
  }
}

@Component({
  selector: 'app-riders-management',
  imports: [
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiInputComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Delivery Riders</h1>
        <p>Manage dispatch riders who deliver takeaway orders.</p>
      </div>
      <div class="phead__actions">
        <app-ui-badge tone="neutral">{{ riders().length }} riders</app-ui-badge>
        <app-ui-badge tone="good" [dot]="true">{{ onlineCount() }} online</app-ui-badge>
        <app-ui-button [disabled]="isLoading()" (click)="openAddModal()">
          <app-ui-icon name="plus" [size]="16" />
          Add Rider
        </app-ui-button>
      </div>
    </div>

    <div class="rider-search">
      <app-ui-input
        id="rider-search"
        type="search"
        placeholder="Search riders by name or email..."
        [value]="searchQuery()"
        (valueChange)="searchQuery.set($event)"
      />
    </div>

    @if (isLoading()) {
      <div class="riders-grid" aria-busy="true">
        @for (item of [0, 1, 2]; track item) {
          <section class="card">
            <app-ui-skeleton width="160px" height="20px" />
            <app-ui-skeleton height="56px" />
          </section>
        }
      </div>
    } @else if (filteredRiders().length === 0) {
      <section class="card">
        <app-ui-empty-state
          title="No riders yet"
          message="Add riders so dispatch orders can be delivered to your customers."
        >
          <app-ui-button (click)="openAddModal()">Add your first rider</app-ui-button>
        </app-ui-empty-state>
      </section>
    } @else {
      <div class="riders-grid">
        @for (rider of filteredRiders(); track rider.id) {
          <article class="card rider-card" [class.rider-card--inactive]="!rider.isActive">
            <div class="rider-card__top">
              <span class="av" aria-hidden="true">
                @if (rider.avatarUrl) {
                  <img [src]="rider.avatarUrl" [alt]="rider.fullName || 'Rider'" />
                } @else {
                  {{ getInitials(rider.fullName) }}
                }
              </span>
              <div class="rider-card__meta">
                <h2>{{ rider.fullName || 'Unnamed Rider' }}</h2>
                <small class="muted">{{ rider.email || '—' }}</small>
              </div>
              <button
                type="button"
                class="online-toggle"
                [disabled]="busyIds().has(rider.id)"
                [title]="rider.isOnline ? 'Go offline' : 'Go online'"
                (click)="toggleOnline(rider)"
              >
                @if (busyIds().has(rider.id)) {
                  <span class="online-toggle__spinner" aria-hidden="true"></span>
                }
                <app-ui-badge [tone]="rider.isOnline ? 'good' : 'neutral'" [dot]="true">
                  {{ rider.isOnline ? 'Online' : 'Offline' }}
                </app-ui-badge>
              </button>
            </div>

            @if (rider.phone || rider.vehicle) {
              <div class="rider-card__details">
                @if (rider.phone) {
                  <span>{{ rider.phone }}</span>
                }
                @if (rider.vehicle) {
                  <span>{{ rider.vehicle }}</span>
                }
              </div>
            }

            <div class="rider-card__foot">
              <span class="muted">{{ branchName(rider.branchId) }}</span>
              <div class="row-actions rider-card__actions">
                <app-ui-button variant="secondary" icon="edit" size="sm" (click)="editRider(rider)">
                  Edit
                </app-ui-button>
                <app-ui-button
                  [variant]="rider.isActive ? 'danger' : 'success'"
                  [icon]="rider.isActive ? 'power' : 'refresh'"
                  size="sm"
                  [disabled]="busyIds().has(rider.id)"
                  [loading]="busyIds().has(rider.id)"
                  (click)="toggleActive(rider)"
                >
                  {{ rider.isActive ? 'Deactivate' : 'Activate' }}
                </app-ui-button>
                <app-ui-button
                  variant="danger"
                  icon="trash"
                  size="sm"
                  [disabled]="busyIds().has(rider.id)"
                  [loading]="busyIds().has(rider.id)"
                  (click)="deleteRider(rider)"
                >
                  Delete
                </app-ui-button>
              </div>
            </div>
          </article>
        }
      </div>
    }
  `,
  styles: `
    .rider-search {
      max-width: 380px;
      margin-bottom: var(--gap);
    }
    .riders-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: var(--gap);
    }
    .rider-card {
      display: grid;
      gap: 14px;
      align-content: start;
      box-shadow: var(--shadow-sm);
      transition: box-shadow 0.18s var(--ease), transform 0.18s var(--ease);
    }
    .rider-card:hover {
      box-shadow: var(--shadow);
      transform: translateY(-2px);
    }
    .rider-card--inactive {
      opacity: 0.7;
    }
    .rider-card__top {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .rider-card__top .av {
      width: 46px;
      height: 46px;
      font-size: var(--fs-lg);
      background: var(--accent-soft);
      color: var(--accent-text);
      box-shadow: inset 0 0 0 1px var(--line);
    }
    .rider-card__meta {
      flex: 1;
      min-width: 0;
    }
    .rider-card__meta h2 {
      margin: 0;
      font-size: var(--fs-lg);
      color: var(--ink);
    }
    .online-toggle {
      background: transparent;
      border: 0;
      padding: 0;
      cursor: pointer;
    }
    .online-toggle__spinner {
      display: inline-block;
      width: 12px;
      height: 12px;
      margin-right: 6px;
      vertical-align: middle;
      border-radius: 50%;
      border: 2px solid currentColor;
      border-right-color: transparent;
      animation: rider-spin 0.7s linear infinite;
    }
    @keyframes rider-spin {
      to {
        transform: rotate(360deg);
      }
    }
    .rider-card__details {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .rider-card__details span {
      padding: 4px 10px;
      border-radius: var(--r-full);
      background: var(--well);
    }
    .rider-card__foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .rider-card__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  `,
})
export class RidersManagementComponent implements OnInit {
  private readonly ridersApi = inject(RidersApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly branchContext = inject(BranchContextService);

  readonly riders = signal<Rider[]>([]);
  readonly branches = signal<Branch[]>([]);
  readonly isLoading = signal(true);
  readonly searchQuery = signal('');

  readonly filteredRiders = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const data = this.riders();
    if (!Array.isArray(data)) return [];
    return q
      ? data.filter((r) => {
          const name = (r.fullName || '').toLowerCase();
          const email = (r.email || '').toLowerCase();
          return name.includes(q) || email.includes(q);
        })
      : data;
  });

  readonly onlineCount = computed(
    () => this.riders().filter((r) => r.isOnline && r.isActive).length,
  );

  private initialized = false;
  private lastBranchId = '';
  readonly busyIds = signal<ReadonlySet<string>>(new Set());

  constructor() {
    effect(() => {
      const next = this.branchContext.activeBranchId();
      if (!this.initialized || next === this.lastBranchId) return;
      this.lastBranchId = next;
      this.loadRiders();
    });
  }

  ngOnInit(): void {
    this.initialized = true;
    this.lastBranchId = this.readBranchId();
    this.branchesApi.list().subscribe({
      next: (b) => this.branches.set(Array.isArray(b) ? b : []),
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Failed to load branches'), { warn: true }),
    });
    this.loadRiders();
  }

  private readBranchId(): string {
    try {
      return localStorage.getItem('branchId') || localStorage.getItem('activeBranchId') || '';
    } catch {
      return '';
    }
  }

  loadRiders(): void {
    this.isLoading.set(true);
    const branchId = this.readBranchId();
    this.ridersApi.list(branchId && branchId !== 'undefined' ? branchId : undefined).subscribe({
      next: (riders) => {
        this.riders.set(Array.isArray(riders) ? riders : []);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to load riders'), { warn: true });
      },
    });
  }

  openAddModal(): void {
    const ref = this.dialogs.open<RiderCreateDialogComponent, RiderCreateDialogData>(
      RiderCreateDialogComponent,
      {
        branches: this.branches(),
        defaultBranchId: this.branches()[0]?.id || this.readBranchId(),
      },
    );
    ref.closed.subscribe((created) => {
      if (created) this.loadRiders();
    });
  }

  toggleOnline(rider: Rider): void {
    // Guard against concurrent toggles for the same rider (double-click).
    if (this.busyIds().has(rider.id)) return;
    this.busyIds.update((s) => new Set(s).add(rider.id));
    const next = !rider.isOnline;
    this.ridersApi
      .update(rider.id, { isOnline: next })
      .pipe(finalize(() => this.clearBusy(rider.id)))
      .subscribe({
        next: () => this.loadRiders(),
        error: (err) => {
          this.toasts.toast(showApiErrorToast(err, 'Could not update rider'), { warn: true });
        },
      });
  }

  editRider(rider: Rider): void {
    const ref = this.dialogs.open<RiderEditDialogComponent, RiderEditDialogData>(
      RiderEditDialogComponent,
      {
        rider,
        branches: this.branches(),
      },
    );
    ref.closed.subscribe((updated) => {
      if (!updated) return;
      this.toasts.toast('Rider Updated');
      this.loadRiders();
    });
  }

  async toggleActive(rider: Rider): Promise<void> {
    const activating = !rider.isActive;
    const confirmed = await this.dialogs.confirm({
      title: activating ? 'Activate rider?' : 'Deactivate rider?',
      message: activating
        ? `${rider.fullName || 'This rider'} will regain access to the deliveries board.`
        : `${rider.fullName || 'This rider'} will be logged out immediately and lose access.`,
      confirmLabel: activating ? 'Activate' : 'Deactivate',
      cancelLabel: 'Cancel',
      tone: activating ? 'primary' : 'danger',
    });
    if (!confirmed) return;

    if (this.busyIds().has(rider.id)) return;
    this.busyIds.update((s) => new Set(s).add(rider.id));
    this.ridersApi
      .update(rider.id, { isActive: activating })
      .pipe(finalize(() => this.clearBusy(rider.id)))
      .subscribe({
        next: () => {
          this.toasts.toast(`Rider ${activating ? 'Activated' : 'Deactivated'}`);
          this.loadRiders();
        },
        error: (err) => {
          const msg = err?.serverMessage || err?.error?.message || 'Could not update rider';
          this.toasts.toast(msg, { warn: true });
        },
      });
  }

  async deleteRider(rider: Rider): Promise<void> {
    const confirmed = await this.dialogs.confirm({
      title: 'Delete Rider?',
      message: `Permanently remove ${rider.fullName || 'this rider'}? Their account will be deactivated.`,
      confirmLabel: 'Yes, delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;

    if (this.busyIds().has(rider.id)) return;
    this.busyIds.update((s) => new Set(s).add(rider.id));
    this.ridersApi
      .remove(rider.id)
      .pipe(finalize(() => this.clearBusy(rider.id)))
      .subscribe({
        next: () => {
          this.riders.update((rs) => rs.filter((r) => r.id !== rider.id));
          this.toasts.toast('Rider Removed');
        },
        error: (err) => {
          const msg = err?.serverMessage || err?.error?.message || 'Failed to delete rider';
          this.toasts.toast(msg, { warn: true });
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

  getInitials(name: string | null | undefined): string {
    if (!name) return '?';
    return name
      .split(' ')
      .filter((n) => !!n)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

  branchName(branchId: string): string {
    return this.branches().find((b) => b.id === branchId)?.name || '—';
  }
}
