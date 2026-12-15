import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  AuthService,
  RealtimeSocketService,
  Table,
  TablesApiService,
  User,
  UserApiService,
  WaiterCallDto,
  WaiterCallEvent,
  WaiterCallsApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

const CALL_EVENTS: readonly WaiterCallEvent[] = [
  'waiter.request.created',
  'waiter.request.queued',
  'waiter.request.assigned',
  'waiter.request.accepted',
  'waiter.request.arrived',
  'waiter.request.resolved',
  'waiter.request.cancelled',
];

@Component({
  selector: 'app-waiter-calls',
  imports: [
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Waiter Calls</h1>
        <p>Live calls from tables and the waiting queue.</p>
      </div>
      <app-ui-button
        variant="secondary"
        [disabled]="isRefreshing()"
        [loading]="isRefreshing()"
        (click)="refresh(true)"
        >Refresh</app-ui-button
      >
    </div>

    <section class="stat-row awc-summary" aria-label="Waiter call summary">
      <div class="stat">
        <span class="stat__label">Active</span
        ><strong class="stat__value">{{ active().length }}</strong>
      </div>
      <div class="stat">
        <span class="stat__label">Queued</span
        ><strong class="stat__value">{{ queue().length }}</strong>
      </div>
      <div class="stat">
        <span class="stat__label">Total</span><strong class="stat__value">{{ total() }}</strong>
      </div>
    </section>

    @if (loading()) {
      <section class="card awc-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="56px" />
        }
      </section>
    } @else {
      <div class="awc-sections">
        <section class="card awc-card">
          <header class="section-head">
            <strong>Active Calls</strong>
            <app-ui-badge tone="good" [dot]="true">Live</app-ui-badge>
          </header>
          @for (call of active(); track call.id) {
            <div class="awc-row" [class.awc-row--resolved]="!isActionable(call.status)">
              <span
                ><strong>{{ tableLabel(call) }}</strong>
                <span class="muted">{{ formatTime(call.createdAt) }}</span></span
              >
              <span>{{ waiterName(call) }}</span>
              <app-ui-badge [tone]="call.status === 'resolved' ? 'good' : 'info'">{{
                call.status
              }}</app-ui-badge>
              @if (isActionable(call.status)) {
                <div class="row-actions awc-actions">
                  <app-ui-button
                    size="sm"
                    variant="success"
                    icon="check"
                    [disabled]="busyId() === call.id"
                    [loading]="busyId() === call.id"
                    (click)="resolveCall(call)"
                    >Resolve</app-ui-button
                  >
                  <app-ui-button
                    size="sm"
                    variant="secondary"
                    icon="user"
                    [disabled]="busyId() === call.id"
                    (click)="openReassign(call)"
                    >Reassign</app-ui-button
                  >
                  <app-ui-button
                    size="sm"
                    variant="danger"
                    icon="close"
                    [disabled]="busyId() === call.id"
                    [loading]="busyId() === call.id"
                    (click)="cancelCall(call)"
                    >Cancel</app-ui-button
                  >
                </div>
              }
              @if (reassigningId() === call.id) {
                <div class="awc-picker">
                  <app-ui-select
                    [options]="waiterOptions()"
                    [value]="selectedWaiterId()"
                    (valueChange)="selectedWaiterId.set($event)"
                  />
                  <app-ui-button
                    size="sm"
                    icon="check"
                    [disabled]="!selectedWaiterId() || busyId() === call.id"
                    [loading]="busyId() === call.id"
                    (click)="confirmReassign(call)"
                    >Confirm</app-ui-button
                  >
                  <app-ui-button
                    size="sm"
                    variant="secondary"
                    icon="close"
                    (click)="reassigningId.set('')"
                    >Close</app-ui-button
                  >
                </div>
              }
            </div>
          } @empty {
            <app-ui-empty-state title="No active calls" />
          }
        </section>

        <section class="card awc-card">
          <header class="section-head"><strong>Queue</strong></header>
          @for (call of queue(); track call.id) {
            <div class="awc-row">
              <span
                ><strong>{{ tableLabel(call) }}</strong>
                <span class="muted">{{ formatTime(call.createdAt) }}</span></span
              >
              <app-ui-badge tone="warn">Queued</app-ui-badge>
              <div class="row-actions awc-actions">
                <app-ui-button
                  size="sm"
                  variant="secondary"
                  icon="user"
                  [disabled]="busyId() === call.id"
                  (click)="openReassign(call)"
                  >Assign to</app-ui-button
                >
                <app-ui-button
                  size="sm"
                  variant="ghost"
                  [disabled]="busyId() === call.id"
                  [loading]="busyId() === call.id"
                  (click)="cancelCall(call)"
                  >Cancel</app-ui-button
                >
              </div>
              @if (reassigningId() === call.id) {
                <div class="awc-picker">
                  <app-ui-select
                    [options]="waiterOptions()"
                    [value]="selectedWaiterId()"
                    (valueChange)="selectedWaiterId.set($event)"
                  />
                  <app-ui-button
                    size="sm"
                    icon="check"
                    [disabled]="!selectedWaiterId() || busyId() === call.id"
                    [loading]="busyId() === call.id"
                    (click)="confirmReassign(call)"
                    >Confirm</app-ui-button
                  >
                  <app-ui-button
                    size="sm"
                    variant="secondary"
                    icon="close"
                    (click)="reassigningId.set('')"
                    >Close</app-ui-button
                  >
                </div>
              }
            </div>
          } @empty {
            <app-ui-empty-state title="No one is waiting" />
          }
        </section>
      </div>
    }
  `,
  styles: `
    .awc-summary {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .awc-sections {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--gap);
      align-items: start;
    }
    .awc-card {
      display: grid;
      align-content: start;
      min-height: 220px;
      gap: 6px;
    }
    .awc-loading {
      display: grid;
      gap: 10px;
      padding: var(--gap);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .awc-row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) 1fr auto auto;
      gap: 14px;
      align-items: center;
      padding: 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--well);
      transition:
        border-color 0.2s var(--ease),
        background 0.2s var(--ease);
    }
    .awc-row + .awc-row {
      margin-top: 8px;
    }
    .awc-row:hover {
      border-color: var(--line-2);
    }
    .awc-row--resolved {
      opacity: 0.6;
    }
    .awc-actions {
      justify-content: flex-start;
      gap: 8px;
    }
    .awc-actions app-ui-button,
    .awc-picker app-ui-button {
      min-height: 34px;
    }
    .awc-picker {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
      margin-top: 4px;
      padding: 10px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--card);
    }
    .awc-card app-ui-empty-state {
      display: block;
      margin: 12px 0;
      padding: 16px;
      border: 1px dashed var(--line-2);
      border-radius: var(--r-md);
      background: var(--well);
    }
    @media (max-width: 900px) {
      .awc-sections {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 760px) {
      .awc-row {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class WaiterCallsComponent implements OnInit, OnDestroy {
  private readonly api = inject(WaiterCallsApiService);
  private readonly sockets = inject(RealtimeSocketService);
  private readonly auth = inject(AuthService);
  private readonly users = inject(UserApiService);
  private readonly tablesApi = inject(TablesApiService);
  private readonly toasts = inject(ToastService);
  /** Loads whose current failure streak has already been surfaced (polling repeats every 10 s). */
  private readonly loadErrorNotified = new Set<string>();

  readonly active = signal<readonly WaiterCallDto[]>([]);
  readonly queue = signal<readonly WaiterCallDto[]>([]);
  readonly tables = signal<readonly Table[]>([]);
  readonly waiters = signal<readonly User[]>([]);
  readonly loading = signal(true);
  readonly isRefreshing = signal(false);
  readonly busyId = signal('');
  readonly reassigningId = signal('');
  readonly selectedWaiterId = signal('');
  readonly total = computed(() => this.active().length + this.queue().length);
  readonly waiterOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: 'Select a waiter' },
    ...this.waiters().map((w) => ({ value: w.id, label: w.fullName })),
  ]);
  private poll: ReturnType<typeof setInterval> | null = null;
  private socket: { off: (event: string, handler: () => void) => void } | null = null;
  private readonly onEvent = () => this.refresh();

  ngOnInit(): void {
    void this.sockets.connect(this.auth.getToken() ?? '').then((socket) => {
      this.socket = socket;
      for (const event of CALL_EVENTS) socket.on(event, this.onEvent);
    });
    this.loadTableLabels();
    this.loadWaiters();
    this.refresh();
    this.poll = setInterval(() => this.refresh(), 10000);
  }

  ngOnDestroy(): void {
    if (this.poll) clearInterval(this.poll);
    for (const event of CALL_EVENTS) this.socket?.off(event, this.onEvent);
  }

  loadTableLabels(): void {
    this.tablesApi.getAllTables().subscribe({
      next: (rows) => {
        this.tables.set(rows ?? []);
        this.loadErrorNotified.delete('tables');
      },
      error: (err: unknown) => this.notifyLoadError('tables', err, 'Could not load tables'),
    });
  }

  loadWaiters(): void {
    this.users.listWaiters().subscribe({
      next: (rows) => {
        this.waiters.set(rows ?? []);
        this.loadErrorNotified.delete('waiters');
      },
      error: (err: unknown) => {
        this.waiters.set([]);
        this.notifyLoadError('waiters', err, 'Could not load waiters');
      },
    });
  }

  refresh(withSpinner = false): void {
    if (withSpinner && this.isRefreshing()) return;
    if (withSpinner) this.isRefreshing.set(true);
    const finish = () => {
      if (withSpinner) this.isRefreshing.set(false);
    };
    this.api.getActive().subscribe({
      next: (rows) => {
        this.active.set(rows ?? []);
        this.loading.set(false);
        this.loadErrorNotified.delete('active');
        finish();
      },
      error: (err: unknown) => {
        this.loading.set(false);
        finish();
        this.notifyLoadError('active', err, 'Could not load active waiter calls');
      },
    });
    this.api.getQueue().subscribe({
      next: (rows) => {
        this.queue.set(rows ?? []);
        this.loadErrorNotified.delete('queue');
      },
      error: (err: unknown) =>
        this.notifyLoadError('queue', err, 'Could not load the waiter call queue'),
    });
  }

  /** Toast a load failure once per failure streak; a later success re-arms it. */
  private notifyLoadError(key: string, err: unknown, fallback: string): void {
    if (this.loadErrorNotified.has(key)) return;
    this.loadErrorNotified.add(key);
    this.toasts.toast(showApiErrorToast(err, fallback), { warn: true });
  }

  isActionable(status: WaiterCallDto['status']): boolean {
    return (
      status === 'pending' || status === 'queued' || status === 'accepted' || status === 'arrived'
    );
  }

  tableLabel(call: WaiterCallDto): string {
    const table = this.tables().find((t) => t.id === call.tableId);
    return table?.label || table?.tableNumber || `Table ${call.tableId.slice(0, 8)}`;
  }

  waiterName(call: WaiterCallDto): string {
    const id = (call.assignedWaiter as any)?.id ?? (call.assignedWaiter as any)?.waiterId;
    return this.waiters().find((w) => w.id === id)?.fullName || '—';
  }

  formatTime(value?: string): string {
    return value
      ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
  }

  resolveCall(call: WaiterCallDto): void {
    if (this.busyId()) return;
    this.busyId.set(call.id);
    this.api
      .resolve(call.id)
      .pipe(finalize(() => this.busyId.set('')))
      .subscribe({
        next: () => this.refresh(),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not resolve this call'), { warn: true }),
      });
  }

  cancelCall(call: WaiterCallDto): void {
    if (this.busyId()) return;
    this.busyId.set(call.id);
    this.api
      .cancel(call.id)
      .pipe(finalize(() => this.busyId.set('')))
      .subscribe({
        next: () => this.refresh(),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not cancel this call'), { warn: true }),
      });
  }

  openReassign(call: WaiterCallDto): void {
    this.reassigningId.set(call.id);
    this.selectedWaiterId.set((call.assignedWaiter as any)?.id ?? '');
  }

  confirmReassign(call: WaiterCallDto): void {
    const waiterId = this.selectedWaiterId();
    if (!waiterId || this.busyId()) return;
    this.busyId.set(call.id);
    this.api
      .reassign(call.id, waiterId)
      .pipe(finalize(() => this.busyId.set('')))
      .subscribe({
        next: () => {
          this.reassigningId.set('');
          this.refresh();
        },
        error: (err: unknown) => {
          this.reassigningId.set('');
          this.toasts.toast(showApiErrorToast(err, 'Could not reassign this call'), {
            warn: true,
          });
        },
      });
  }
}
