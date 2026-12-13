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
  Reservation,
  ReservationSource,
  ReservationStatus,
  ReservationsApiService,
  WalkinReservationRequest,
  showApiErrorToast,
} from '@ombria/shared';
import { firstValueFrom } from 'rxjs';
import { BranchContextService } from '../../core/branch-context.service';
import { ToastService } from '../../core/toast.service';
import { BadgeTone, UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-cancel-reservation-dialog',
  imports: [UiDialogComponent, UiFormFieldComponent, UiInputComponent, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Cancel reservation">
      <form class="res-form" (submit)="submit($event)" novalidate>
        @if (error()) {
          <p class="res-error" role="alert">{{ error() }}</p>
        }
        <app-ui-form-field label="Cancellation reason" for="cancel-reason" [required]="true">
          <app-ui-input
            id="cancel-reason"
            placeholder="Reason (required)"
            [value]="reason()"
            (valueChange)="reason.set($event)"
          />
        </app-ui-form-field>
        <div dialog-actions class="res-actions">
          <app-ui-button variant="secondary" type="button" (click)="close()">Back</app-ui-button>
          <app-ui-button variant="danger" type="button" (click)="submit($event)">
            Cancel Booking
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .res-form {
      display: grid;
      gap: 14px;
      min-width: min(360px, 84vw);
    }
    .res-error {
      margin: 0;
      padding: 9px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .res-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class CancelReservationDialogComponent {
  private readonly ref = inject(DialogRef<string | undefined>);
  protected readonly _data = inject<Record<string, never>>(DIALOG_DATA, { optional: true });

  readonly reason = signal('');
  readonly error = signal('');

  close(): void {
    this.ref.close();
  }

  submit(event: Event): void {
    event.preventDefault();
    const val = this.reason().trim();
    if (!val) {
      this.error.set('Reason required');
      return;
    }
    this.ref.close(val);
  }
}

@Component({
  selector: 'app-walkin-dialog',
  imports: [UiDialogComponent, UiFormFieldComponent, UiInputComponent, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="New Walk-in">
      <form class="res-form" (submit)="submit($event)" novalidate>
        @if (error()) {
          <p class="res-error" role="alert">{{ error() }}</p>
        }

        <app-ui-form-field label="Customer name" for="walkin-name" [required]="true">
          <app-ui-input
            id="walkin-name"
            placeholder="Customer name"
            [value]="name()"
            [disabled]="submitting()"
            (valueChange)="name.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Phone number" for="walkin-phone" [required]="true">
          <app-ui-input
            id="walkin-phone"
            type="tel"
            placeholder="Phone number"
            [value]="phone()"
            [disabled]="submitting()"
            (valueChange)="phone.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Party size" for="walkin-size">
          <app-ui-input
            id="walkin-size"
            type="number"
            placeholder="2"
            [value]="partySize()"
            [disabled]="submitting()"
            (valueChange)="partySize.set($event)"
          />
        </app-ui-form-field>

        <div dialog-actions class="res-actions">
          <app-ui-button variant="secondary" type="button" (click)="close()">Cancel</app-ui-button>
          <app-ui-button
            type="button"
            [disabled]="submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            {{ submitting() ? 'Seating...' : 'Seat Walk-in' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .res-form {
      display: grid;
      gap: 14px;
      min-width: min(380px, 84vw);
    }
    .res-error {
      margin: 0;
      padding: 9px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .res-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class WalkinDialogComponent {
  private readonly ref = inject(DialogRef<boolean | undefined>);
  private readonly api = inject(ReservationsApiService);
  protected readonly _data = inject<Record<string, never>>(DIALOG_DATA, { optional: true });

  readonly name = signal('');
  readonly phone = signal('');
  readonly partySize = signal('2');
  readonly error = signal('');
  readonly submitting = signal(false);

  close(): void {
    this.ref.close(false);
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.submitting()) return;
    const customerName = this.name().trim();
    const customerPhone = this.phone().trim();
    const size = Math.max(1, Math.min(20, Number(this.partySize() || 2)));

    if (!customerName) {
      this.error.set('Customer name is required');
      return;
    }
    if (!customerPhone) {
      this.error.set('Phone number is required');
      return;
    }

    this.submitting.set(true);
    this.error.set('');
    const payload: WalkinReservationRequest = {
      customerName,
      customerPhone,
      partySize: size,
    };

    try {
      await firstValueFrom(this.api.createWalkin(payload));
      this.submitting.set(false);
      this.ref.close(true);
    } catch (err: unknown) {
      this.submitting.set(false);
      const e = err as { serverMessage?: string; error?: { message?: string }; message?: string };
      this.error.set(
        e?.serverMessage || e?.error?.message || e?.message || 'Could not create walk-in',
      );
    }
  }
}

const STATUS_OPTIONS: readonly { label: string; value: ReservationStatus | '' }[] = [
  { label: 'All', value: '' },
  { label: 'Pending', value: ReservationStatus.PENDING },
  { label: 'Confirmed', value: ReservationStatus.CONFIRMED },
  { label: 'Seated', value: ReservationStatus.SEATED },
  { label: 'Completed', value: ReservationStatus.COMPLETED },
  { label: 'Cancelled', value: ReservationStatus.CANCELLED },
  { label: 'No-show', value: ReservationStatus.NO_SHOW },
];

@Component({
  selector: 'app-reservations',
  imports: [
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiInputComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Reservations</h1>
        <p>Manage table bookings and walk-ins</p>
      </div>
      <div class="phead__actions">
        <div class="res-branch">
          <label class="sr" for="res-branch">Branch</label>
          <app-ui-select
            id="res-branch"
            [options]="branchOptions()"
            [value]="branchId()"
            (valueChange)="onBranchValue($event)"
          />
        </div>
        <app-ui-button
          variant="secondary"
          [disabled]="remindersSending()"
          [loading]="remindersSending()"
          (click)="sendReminders()"
        >
          Send Reminders
        </app-ui-button>
        <app-ui-button (click)="openWalkinForm()">
          <app-ui-icon name="plus" [size]="16" />
          New Walk-in
        </app-ui-button>
      </div>
    </div>

    <div class="summary-grid">
      <article class="kpi kpi--1">
        <span class="kpi__label">Pending</span>
        <strong class="kpi__value num">{{ summary().pending }}</strong>
      </article>
      <article class="kpi kpi--2">
        <span class="kpi__label">Upcoming</span>
        <strong class="kpi__value num">{{ summary().upcoming }}</strong>
      </article>
      <article class="kpi kpi--3">
        <span class="kpi__label">Seated</span>
        <strong class="kpi__value num">{{ summary().seated }}</strong>
      </article>
      <article class="kpi kpi--4">
        <span class="kpi__label">Completed</span>
        <strong class="kpi__value num">{{ summary().completed }}</strong>
      </article>
      <article class="kpi">
        <span class="kpi__label">Walk-ins</span>
        <strong class="kpi__value num">{{ summary().walkins }}</strong>
      </article>
    </div>

    <div class="res-filters">
      <div class="chips" role="group" aria-label="Filter by reservation status">
        @for (opt of statusOptions; track opt.label) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="statusFilter() === opt.value"
            (click)="statusFilter.set(opt.value)"
          >
            {{ opt.label }}
          </button>
        }
      </div>
      <div class="res-search">
        <label class="sr" for="res-search">Search reservations</label>
        <app-ui-input
          id="res-search"
          type="search"
          placeholder="Search name, phone, code, description..."
          [value]="searchTerm()"
          (valueChange)="searchTerm.set($event)"
        />
      </div>
    </div>

    <section class="card">
      @if (isLoading()) {
        <div class="res-loading" aria-busy="true">
          @for (item of [0, 1, 2, 3]; track item) {
            <app-ui-skeleton height="36px" />
          }
        </div>
      } @else if (filteredReservations().length === 0) {
        <app-ui-empty-state icon="clock" title="No reservations match your filters" />
      } @else {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Guest</th>
                <th>Party</th>
                <th>Reserved</th>
                <th>Table</th>
                <th>Source</th>
                <th>Description</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (r of filteredReservations(); track r.id) {
                <tr>
                  <td>
                    <div class="guest-cell">
                      <strong>{{ r.customerName }}</strong>
                      <small class="muted">
                        {{ r.customerPhone }}
                        @if (r.confirmationCode) {
                          · {{ r.confirmationCode }}
                        }
                      </small>
                    </div>
                  </td>
                  <td>
                    <app-ui-badge tone="neutral">{{ r.partySize }} seats</app-ui-badge>
                  </td>
                  <td>
                    <div class="guest-cell">
                      <span>{{ formatDateTime(r.reservationTime) }}</span>
                      <small class="muted">{{ r.durationMinutes }} min</small>
                    </div>
                  </td>
                  <td>{{ r.tableNumber || '—' }}</td>
                  <td>
                    <app-ui-badge
                      [tone]="r.source === ReservationSource.WALKIN ? 'info' : 'neutral'"
                    >
                      {{ r.source }}
                    </app-ui-badge>
                  </td>
                  <td>{{ r.specialRequests || '—' }}</td>
                  <td>
                    <app-ui-badge [tone]="statusTone(r.status)">
                      {{ statusLabel(r.status) }}
                    </app-ui-badge>
                  </td>
                  <td>
                    <div class="row-actions">
                      @if (
                        r.status === ReservationStatus.PENDING ||
                        r.status === ReservationStatus.CONFIRMED
                      ) {
                        <app-ui-button
                          class="icon-action"
                          variant="success"
                          icon="clock"
                          size="sm"
                          title="Confirm"
                          aria-label="Confirm"
                          [disabled]="busyIds().has(r.id)"
                          [loading]="busyIds().has(r.id)"
                          (click)="confirmReservation(r)"
                        ></app-ui-button>
                        <app-ui-button
                          class="icon-action"
                          variant="info"
                          icon="user"
                          size="sm"
                          title="Seat"
                          aria-label="Seat"
                          [disabled]="busyIds().has(r.id)"
                          [loading]="busyIds().has(r.id)"
                          (click)="seatReservation(r)"
                        ></app-ui-button>
                      }
                      @if (
                        r.status !== ReservationStatus.CANCELLED &&
                        r.status !== ReservationStatus.NO_SHOW &&
                        r.status !== ReservationStatus.COMPLETED
                      ) {
                        <app-ui-button
                          class="icon-action"
                          variant="warning"
                          icon="ban"
                          size="sm"
                          title="No-show"
                          aria-label="No-show"
                          [disabled]="busyIds().has(r.id)"
                          [loading]="busyIds().has(r.id)"
                          (click)="markNoShow(r)"
                        ></app-ui-button>
                        <app-ui-button
                          class="icon-action"
                          variant="danger"
                          icon="close"
                          size="sm"
                          title="Cancel"
                          aria-label="Cancel"
                          [disabled]="busyIds().has(r.id)"
                          [loading]="busyIds().has(r.id)"
                          (click)="cancelReservation(r)"
                        ></app-ui-button>
                      }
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
    .res-branch {
      min-width: 170px;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: var(--gap);
      margin-bottom: 16px;
    }
    .res-filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    .chip[aria-pressed='true'] {
      background: var(--accent);
      color: var(--accent-ink);
    }
    .res-search {
      min-width: 240px;
      flex: 0 320px;
    }
    .res-loading {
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
    .guest-cell {
      display: grid;
      gap: 2px;
    }
    .row-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    @media (max-width: 1000px) {
      .summary-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class ReservationsComponent implements OnInit {
  private readonly reservationsApi = inject(ReservationsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly branchContext = inject(BranchContextService);

  readonly statusOptions = STATUS_OPTIONS;
  readonly ReservationStatus = ReservationStatus;
  readonly ReservationSource = ReservationSource;

  readonly branchId = signal('');
  readonly branches = signal<Branch[]>([]);
  readonly reservations = signal<Reservation[]>([]);
  readonly isLoading = signal(false);
  readonly statusFilter = signal<ReservationStatus | ''>('');
  readonly searchTerm = signal('');
  readonly summary = signal({
    upcoming: 0,
    seated: 0,
    completed: 0,
    pending: 0,
    walkins: 0,
  });

  readonly branchOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: 'All branches' },
    ...this.branches().map((b) => ({ value: b.id, label: b.name })),
  ]);

  readonly filteredReservations = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    return this.reservations().filter((r) => {
      const matchesStatus = !this.statusFilter() || r.status === this.statusFilter();
      const matchesSearch =
        !search ||
        r.customerName.toLowerCase().includes(search) ||
        (r.customerPhone || '').toLowerCase().includes(search) ||
        (r.confirmationCode || '').toLowerCase().includes(search) ||
        (r.specialRequests || '').toLowerCase().includes(search);
      return matchesStatus && matchesSearch;
    });
  });

  private initialized = false;
  private lastShellBranch = '';
  readonly busyIds = signal<ReadonlySet<string>>(new Set());
  readonly remindersSending = signal(false);

  constructor() {
    effect(() => {
      const next = this.branchContext.activeBranchId();
      if (!this.initialized || next === this.lastShellBranch) return;
      this.lastShellBranch = next;
      this.branchId.set(next);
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

  async load(): Promise<void> {
    this.isLoading.set(true);
    try {
      const branch = this.branchId() || undefined;
      const [reservations, summary] = await Promise.all([
        firstValueFrom(this.reservationsApi.list({ branchId: branch })),
        firstValueFrom(this.reservationsApi.getTodaySummary(branch)),
      ]);
      this.reservations.set(reservations ?? []);
      if (summary) this.summary.set(summary);
    } catch {
      this.toasts.toast('Load failed', { warn: true });
    } finally {
      this.isLoading.set(false);
    }
  }

  onBranchValue(value: string): void {
    this.branchId.set(value);
    void this.load();
  }

  statusTone(status: ReservationStatus): BadgeTone {
    switch (status) {
      case ReservationStatus.PENDING:
        return 'warn';
      case ReservationStatus.CONFIRMED:
        return 'warn';
      case ReservationStatus.SEATED:
      case ReservationStatus.COMPLETED:
        return 'good';
      case ReservationStatus.CANCELLED:
        return 'bad';
      case ReservationStatus.NO_SHOW:
        return 'neutral';
      default:
        return 'neutral';
    }
  }

  statusLabel(status: ReservationStatus): string {
    return status.replace('_', ' ');
  }

  formatDateTime(iso: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  async confirmReservation(r: Reservation): Promise<void> {
    const confirmed = await this.dialogs.confirm({
      title: 'Confirm reservation',
      message: `Confirm booking for ${r.customerName}?`,
      confirmLabel: 'Confirm',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;
    await this.updateStatus(r, ReservationStatus.CONFIRMED);
  }

  cancelReservation(r: Reservation): void {
    const ref = this.dialogs.open(CancelReservationDialogComponent, {});
    ref.closed.subscribe((reason) => {
      if (typeof reason !== 'string' || !reason) return;
      void this.updateStatus(r, ReservationStatus.CANCELLED, reason);
    });
  }

  async markNoShow(r: Reservation): Promise<void> {
    const confirmed = await this.dialogs.confirm({
      title: 'Mark as no-show?',
      message: `Mark ${r.customerName}'s booking as no-show`,
      confirmLabel: 'Yes',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    await this.updateStatus(r, ReservationStatus.NO_SHOW);
  }

  async seatReservation(r: Reservation): Promise<void> {
    if (this.busyIds().has(r.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Seat guest',
      message: `Seat ${r.customerName} now? This opens a tab for their table.`,
      confirmLabel: 'Seat Now',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;
    if (this.busyIds().has(r.id)) return;
    this.busyIds.update((s) => new Set(s).add(r.id));
    try {
      await firstValueFrom(this.reservationsApi.seat(r.id));
      this.toasts.toast('Guest seated — A tab has been opened');
      void this.load();
    } catch (err: unknown) {
      this.toasts.toast(showApiErrorToast(err, 'Could not seat guest'), { warn: true });
    } finally {
      this.clearBusy(r.id);
    }
  }

  private async updateStatus(
    r: Reservation,
    status: ReservationStatus,
    reason?: string,
  ): Promise<void> {
    // Guard against concurrent status changes for the same reservation.
    if (this.busyIds().has(r.id)) return;
    this.busyIds.update((s) => new Set(s).add(r.id));
    try {
      await firstValueFrom(
        this.reservationsApi.update(r.id, { status, cancellationReason: reason }),
      );
      this.toasts.toast('Updated');
      void this.load();
    } catch (err: unknown) {
      this.toasts.toast(showApiErrorToast(err, 'Update failed'), { warn: true });
    } finally {
      this.clearBusy(r.id);
    }
  }

  private clearBusy(id: string): void {
    this.busyIds.update((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  }

  openWalkinForm(): void {
    const ref = this.dialogs.open(WalkinDialogComponent, {});
    ref.closed.subscribe((seated) => {
      if (!seated) return;
      this.toasts.toast('Walk-in seated — A tab has been opened');
      void this.load();
    });
  }

  async sendReminders(): Promise<void> {
    if (this.remindersSending()) return;
    this.remindersSending.set(true);
    try {
      const res = await firstValueFrom(this.reservationsApi.sendReminders());
      this.toasts.toast(`Reminders sent — ${res?.sent ?? 0} notification(s)`);
    } catch (err: unknown) {
      this.toasts.toast(showApiErrorToast(err, 'Could not send reminders'), { warn: true });
    } finally {
      this.remindersSending.set(false);
    }
  }
}
