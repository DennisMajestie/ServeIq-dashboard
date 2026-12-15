import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  AuditApiService,
  AuditLog,
  DepartmentsApiService,
  OrderGroup,
  OrdersApiService,
  ShiftsApiService,
  TablesApiService,
  User,
  UserApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable } from 'rxjs';
import { activityWord } from '../../core/plain-words';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { OrderApproveDialogComponent, OrderApproveResult } from './order-approve-dialog.component';
import { OrderDeclineDialogComponent } from './order-decline-dialog.component';
import { OrderQueueActionsService } from './order-queue-actions.service';
import { OrderQueueCardComponent, OrderQueueTab } from './order-queue-card.component';
import { OrderTimelineDialogComponent } from './order-timeline-dialog.component';

@Component({
  selector: 'app-order-queue',
  imports: [
    DatePipe,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiSkeletonComponent,
    OrderQueueCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Order Queue</h1>
        <p>Approve, track, and fulfill orders.</p>
      </div>
      <div class="oq-head-actions">
        <app-ui-button variant="secondary" (click)="goBack()">Dashboard</app-ui-button>
        <app-ui-button [disabled]="isRefreshing()" [loading]="isRefreshing()" (click)="refreshAll()"
          >Refresh</app-ui-button
        >
      </div>
    </div>

    <section class="stat-row oq-stats" aria-label="Order queue summary">
      <div class="stat">
        <span class="stat__label">Pending</span
        ><strong class="stat__value">{{ pending().length }}</strong>
      </div>
      <div class="stat">
        <span class="stat__label">In Progress</span
        ><strong class="stat__value">{{ preparing().length }}</strong>
      </div>
      <div class="stat">
        <span class="stat__label">Ready to serve</span
        ><strong class="stat__value">{{ ready().length }}</strong>
      </div>
      <div class="stat">
        <span class="stat__label">Longest wait for approval</span
        ><strong class="stat__value">{{ longestWait() }}</strong>
      </div>
      <div class="stat">
        <span class="stat__label">Cash at counter</span
        ><strong class="stat__value">{{ cash().length }}</strong>
      </div>
    </section>

    <div class="oq-widgets">
      <section class="card oq-widget">
        <header class="section-head">
          <strong>Tables</strong> <span class="muted">{{ tables().length }} tables</span>
        </header>
        <div class="oq-table-grid">
          @for (table of tables(); track table.id) {
            <div class="oq-table-cell" [title]="tableTooltip(table)">
              <span>{{ table.tableNumber }}</span>
              <span class="muted">{{ table.capacity }}p</span>
              @if (tableOrderStatus(table); as status) {
                <app-ui-badge [tone]="statusTone(status)">{{ status }}</app-ui-badge>
              }
            </div>
          } @empty {
            <span class="muted">No tables loaded</span>
          }
        </div>
      </section>

      <section class="card oq-widget">
        <header class="section-head"><strong>Current shift</strong></header>
        @if (currentShift(); as shift) {
          <div class="detail-row">
            <span>Opened</span><span>{{ shift.openedAt | date: 'short' }}</span>
          </div>
          <div class="detail-row">
            <span>Duration</span><span>{{ shiftDuration(shift) }}</span>
          </div>
          <div class="detail-row">
            <span>Starting Cash</span>
            <app-money [kobo]="shift.startingCashKobo" />
          </div>
          <div class="detail-row">
            <span>Waiters on duty</span><span>{{ waitersOnDuty().length }}</span>
          </div>
          <div class="avstack oq-avatars">
            @for (waiter of waitersOnDuty().slice(0, 8); track waiter.id) {
              <img [src]="waiter.avatarUrl || avatarUrl(waiter.fullName)" [alt]="waiter.fullName" />
            }
            @if (waitersOnDuty().length > 8) {
              <span>+{{ waitersOnDuty().length - 8 }}</span>
            }
          </div>
        } @else {
          <p class="muted">No active shift</p>
        }
      </section>
    </div>

    <section class="card">
      <nav class="oq-tabs" aria-label="Order queue tabs">
        <span class="oq-tabs__thumb" [style.left.%]="activeIndex() * 25" aria-hidden="true"></span>
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            [class.oq-tab--active]="activeTab() === tab.id"
            (click)="switchTab(tab.id)"
          >
            {{ tab.label }}
            @if (countFor(tab.id)) {
              <app-ui-badge tone="info">{{ countFor(tab.id) }}</app-ui-badge>
            }
          </button>
        }
      </nav>

      @if (loadingFor(activeTab())) {
        <section class="oq-loading" aria-busy="true">
          @for (line of [0, 1, 2]; track line) {
            <app-ui-skeleton height="72px" />
          }
        </section>
      } @else {
        <div class="oq-list">
          @for (group of groupsFor(activeTab()); track group.tabId + group.createdAt) {
            <app-order-queue-card
              [group]="group"
              [tab]="activeTab()"
              [tableLabel]="tableLabel(group)"
              [waiterLabel]="waiterLabel(group)"
              [selfService]="isSelfService(group)"
              [progress]="actions.progressFor(group)"
              [busy]="actions.isProcessingAction()"
              [processingGroup]="actions.isProcessingGroup(group)"
              [cashProcessing]="actions.isConfirmingCash(group.tabId)"
              [cashRemoving]="actions.isRemovingCash(group.tabId)"
              [pickingUp]="actions.isPickingUp(group)"
              [pickupErrors]="actions.pickupFailures()"
              [remainingSeconds]="remainingSeconds(group)"
              [countdown]="formatCountdown(group)"
              (approve)="approve(group)"
              (decline)="decline(group)"
              (timeline)="viewTimeline(group)"
              (pickup)="pickup(group)"
              (letGo)="letItGo(group)"
              (cashConfirm)="confirmCash(group)"
              (cashRemove)="removeCash(group)"
              (retry)="retry(group)"
            />
          } @empty {
            <p class="muted">No orders in this queue.</p>
          }
        </div>
      }
    </section>

    <section class="card oq-activity">
      <header class="section-head"><strong>Your Recent Activity</strong></header>
      @for (log of activityLogs(); track log.id) {
        <div class="detail-row oq-activity-row">
          <app-ui-badge [tone]="activityTone(log)">{{ activityAction(log) }}</app-ui-badge>
          <span class="muted">{{ activityTime(log.createdAt) }}</span>
        </div>
      } @empty {
        <p class="muted">No recent activity logged.</p>
      }
    </section>
  `,
  styles: `
    .oq-head-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .oq-stats {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
    .oq-stats .stat {
      background: var(--card-2);
      border-radius: var(--r-md);
      transition:
        border-color 0.2s var(--ease),
        box-shadow 0.2s var(--ease);
    }
    .oq-stats .stat:hover {
      border-color: var(--accent);
      box-shadow: var(--shadow);
    }
    .oq-stats .stat__value {
      color: var(--ink);
    }
    .oq-widgets {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
      gap: var(--gap);
      margin-bottom: var(--gap);
      align-items: stretch;
    }
    .oq-widget {
      display: grid;
      align-content: start;
      gap: var(--gap);
    }
    .oq-table-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
      gap: 10px;
    }
    .oq-table-cell {
      display: grid;
      justify-items: center;
      gap: 6px;
      min-height: 56px;
      padding: 12px 8px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
      font-size: var(--fs-base);
      font-weight: 600;
      transition:
        border-color 0.2s var(--ease),
        background 0.2s var(--ease);
    }
    .oq-table-cell:hover {
      border-color: var(--accent);
      background: var(--accent-soft);
    }
    .oq-avatars {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 4px;
    }
    .oq-avatars img {
      width: 36px;
      height: 36px;
      border: 2px solid var(--card);
      border-radius: var(--r-full);
      object-fit: cover;
    }
    .oq-avatars img + img {
      margin-left: -8px;
    }
    .oq-widget > p.muted,
    .oq-list > p.muted,
    .oq-activity > p.muted {
      padding: 24px 16px;
      border: 1px dashed var(--line-2);
      border-radius: var(--r-md);
      background: var(--well);
      text-align: center;
    }
    .oq-tabs {
      position: relative;
      display: flex;
      flex-wrap: nowrap;
      gap: 8px;
      margin-bottom: var(--gap);
      padding-bottom: 2px;
    }
    .oq-tabs__thumb {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 25%;
      height: 3px;
      border-radius: var(--r-full);
      background: var(--accent);
      transition: left 0.38s var(--ease);
      pointer-events: none;
    }
    .oq-tabs button {
      flex: 1 1 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 42px;
      padding: 9px 14px;
      border: 1px solid var(--line);
      border-radius: var(--r-full);
      background: var(--well);
      color: var(--muted);
      cursor: pointer;
      font-size: var(--fs-md);
      font-weight: 600;
      transition:
        color 0.2s var(--ease),
        background 0.2s var(--ease),
        border-color 0.2s var(--ease);
    }
    .oq-tabs button:hover {
      color: var(--ink);
      border-color: var(--line-2);
    }
    .oq-tab--active,
    .oq-tab--active:hover {
      color: var(--accent-ink);
      border-color: var(--accent);
      background: var(--accent);
    }
    .oq-loading {
      display: grid;
      gap: 10px;
      padding: var(--gap);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .oq-list {
      display: grid;
      gap: var(--gap);
    }
    .oq-activity {
      margin-top: var(--gap);
    }
    .oq-activity-row {
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--well);
      font-size: var(--fs-md);
    }
    @media (max-width: 900px) {
      .oq-widgets {
        grid-template-columns: 1fr;
      }
      .oq-stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class OrderQueueComponent implements OnInit, OnDestroy {
  private readonly orders = inject(OrdersApiService);
  private readonly departmentsApi = inject(DepartmentsApiService);
  private readonly tablesApi = inject(TablesApiService);
  private readonly shiftsApi = inject(ShiftsApiService);
  private readonly users = inject(UserApiService);
  private readonly auditApi = inject(AuditApiService);
  private readonly toasts = inject(ToastService);
  /** Loads whose current failure streak has already been surfaced (polling repeats every 15 s). */
  private readonly loadErrorNotified = new Set<string>();
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  readonly actions = inject(OrderQueueActionsService);

  readonly tabs: readonly { id: OrderQueueTab; label: string }[] = [
    { id: 'pending', label: 'Pending' },
    { id: 'preparing', label: 'In Progress' },
    { id: 'ready', label: 'Ready to serve' },
    { id: 'cash', label: 'Cash at counter' },
  ];
  readonly activeTab = signal<OrderQueueTab>('pending');
  readonly activeIndex = computed(() =>
    Math.max(
      0,
      this.tabs.findIndex((tab) => tab.id === this.activeTab()),
    ),
  );
  readonly pending = signal<readonly OrderGroup[]>([]);
  readonly preparing = signal<readonly OrderGroup[]>([]);
  readonly ready = signal<readonly OrderGroup[]>([]);
  readonly cash = signal<readonly OrderGroup[]>([]);
  readonly loading = signal<Record<OrderQueueTab, boolean>>({
    pending: false,
    preparing: false,
    ready: false,
    cash: false,
  });
  readonly isRefreshing = signal(false);
  readonly departments = signal<readonly { id: string; name: string }[]>([]);
  readonly tables = signal<
    readonly { id: string; tableNumber: string; capacity: number; status: string }[]
  >([]);
  readonly currentShift = signal<any>(null);
  readonly waiters = signal<readonly User[]>([]);
  readonly currentUser = signal<User | null>(null);
  readonly activityLogs = signal<readonly AuditLog[]>([]);
  /** How long the oldest order still waiting for approval has been there. */
  readonly longestWait = computed(() => {
    const started = this.pending()
      .map((group) => new Date(group.createdAt).getTime())
      .filter((time) => Number.isFinite(time));
    if (!started.length) return '—';
    const minutes = Math.max(0, Math.floor((this.now() - Math.min(...started)) / 60000));
    return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  });
  readonly waitersOnDuty = computed(() => this.waiters().filter((user) => user.isActive !== false));
  private poll: ReturnType<typeof setInterval> | null = null;
  private tick: ReturnType<typeof setInterval> | null = null;
  private now = signal(Date.now());

  ngOnInit(): void {
    this.loadAll();
    this.poll = setInterval(() => {
      this.loadPending();
      this.loadPreparing();
      this.loadReady();
      this.loadCash();
      this.loadTables();
      this.loadShift();
      this.loadActivity();
    }, 15000);
    this.tick = setInterval(() => this.now.set(Date.now()), 1000);
  }

  ngOnDestroy(): void {
    if (this.poll) clearInterval(this.poll);
    if (this.tick) clearInterval(this.tick);
  }

  goBack(): void {
    void this.router.navigate(['/dashboard']);
  }

  refreshAll(): void {
    this.isRefreshing.set(true);
    this.loadAll();
    setTimeout(() => this.isRefreshing.set(false), 1000);
  }

  private loadAll(): void {
    this.loadPending();
    this.loadPreparing();
    this.loadReady();
    this.loadCash();
    this.departmentsApi.getAll().subscribe({
      next: (rows) => {
        this.departments.set(rows ?? []);
        this.loadErrorNotified.delete('departments');
      },
      error: (err: unknown) => {
        this.departments.set([]);
        this.notifyLoadError('departments', err, 'Could not load departments');
      },
    });
    this.loadTables();
    this.loadShift();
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
    this.users.getMe().subscribe({
      next: (user) => {
        this.currentUser.set(user as User);
        this.loadErrorNotified.delete('me');
        this.loadActivity();
      },
      error: (err: unknown) => {
        this.notifyLoadError('me', err, 'Could not load your profile');
        this.loadActivity();
      },
    });
  }

  loadPending(): void {
    this.loadQueue('pending', this.orders.getPending(), 'Could not load pending orders');
  }

  loadPreparing(): void {
    this.loadQueue('preparing', this.orders.getPreparing(), 'Could not load orders in progress');
  }

  loadReady(): void {
    this.loadQueue(
      'ready',
      this.orders.getReadyForPickup(),
      'Could not load orders ready to serve',
    );
  }

  loadCash(): void {
    this.loadQueue('cash', this.orders.getPendingCash(), 'Could not load cash-at-counter requests');
  }

  private loadQueue(tab: OrderQueueTab, request: Observable<OrderGroup[]>, fallback: string): void {
    const target = {
      pending: this.pending,
      preparing: this.preparing,
      ready: this.ready,
      cash: this.cash,
    }[tab];
    this.loading.update((state) => ({ ...state, [tab]: true }));
    request.subscribe({
      next: (rows) => {
        target.set(rows ?? []);
        this.loading.update((state) => ({ ...state, [tab]: false }));
        this.loadErrorNotified.delete(tab);
      },
      error: (err: unknown) => {
        this.loading.update((state) => ({ ...state, [tab]: false }));
        this.notifyLoadError(tab, err, fallback);
      },
    });
  }

  /** Toast a load failure once per failure streak; a later success re-arms it. */
  private notifyLoadError(key: string, err: unknown, fallback: string): void {
    if (this.loadErrorNotified.has(key)) return;
    this.loadErrorNotified.add(key);
    this.toasts.toast(showApiErrorToast(err, fallback), { warn: true });
  }

  loadTables(): void {
    this.tablesApi.getAllTables().subscribe({
      next: (rows) => {
        this.tables.set(rows ?? []);
        this.loadErrorNotified.delete('tables');
      },
      error: (err: unknown) => this.notifyLoadError('tables', err, 'Could not load tables'),
    });
  }

  loadShift(): void {
    this.shiftsApi.getCurrent().subscribe({
      next: (shift) => {
        this.currentShift.set(shift ?? null);
        this.loadErrorNotified.delete('shift');
      },
      error: (err: unknown) => {
        this.currentShift.set(null);
        // 404 means no shift is open, which is a normal state, not a failure.
        if ((err as { statusCode?: number } | null)?.statusCode === 404) return;
        this.notifyLoadError('shift', err, 'Could not load the current shift');
      },
    });
  }

  loadActivity(): void {
    const id = this.currentUser()?.id;
    if (id) {
      this.auditApi.list({ user_id: id, limit: 20 }).subscribe({
        next: (result: any) => {
          this.activityLogs.set(Array.isArray(result) ? result : (result?.data ?? []));
          this.loadErrorNotified.delete('activity');
        },
        error: (err: unknown) => {
          this.activityLogs.set([]);
          this.notifyLoadError('activity', err, 'Could not load recent activity');
        },
      });
      return;
    }
    this.auditApi.recent().subscribe({
      next: (logs) => {
        this.activityLogs.set(logs ?? []);
        this.loadErrorNotified.delete('activity');
      },
      error: (err: unknown) => {
        this.activityLogs.set([]);
        this.notifyLoadError('activity', err, 'Could not load recent activity');
      },
    });
  }

  switchTab(tab: OrderQueueTab): void {
    this.activeTab.set(tab);
    if (tab === 'pending') this.loadPending();
    else if (tab === 'preparing') this.loadPreparing();
    else if (tab === 'ready') this.loadReady();
    else this.loadCash();
  }

  groupsFor(tab: OrderQueueTab): readonly OrderGroup[] {
    if (tab === 'pending') return this.pending();
    if (tab === 'preparing') return this.preparing();
    if (tab === 'ready') return this.ready();
    return this.cash();
  }

  loadingFor(tab: OrderQueueTab): boolean {
    return this.loading()[tab];
  }

  countFor(tab: OrderQueueTab): number {
    return this.groupsFor(tab).length;
  }

  tableLabel(group: OrderGroup): string {
    return group.tabType === 'takeaway' ? 'Takeaway' : group.tableNumber || '—';
  }

  waiterLabel(group: OrderGroup): string {
    return this.isSelfService(group) ? 'Self-service' : group.waiterName || 'Unknown Waiter';
  }

  isSelfService(group: OrderGroup): boolean {
    return !group.waiterId;
  }

  tableOrderStatus(table: { id: string; tableNumber: string }): string | null {
    const groups = [...this.pending(), ...this.preparing(), ...this.ready(), ...this.cash()];
    const match = groups.find(
      (group) => group.tableId === table.id || group.tableNumber === table.tableNumber,
    );
    const status = match?.items[0]?.orderStatus?.toUpperCase();
    if (!status) return null;
    if (status.includes('PENDING')) return 'pending';
    if (status.includes('PREPARING') || status.includes('APPROVED') || status.includes('ASSIGNED'))
      return 'preparing';
    if (status.includes('READY')) return 'ready';
    return status.toLowerCase().replaceAll('_', ' ');
  }

  statusTone(status: string): 'good' | 'bad' | 'info' | 'warn' | 'neutral' {
    if (status === 'ready') return 'good';
    if (status === 'pending') return 'warn';
    if (status === 'preparing') return 'info';
    return 'neutral';
  }

  tableTooltip(table: { id: string; tableNumber: string; status: string }): string {
    const status = this.tableOrderStatus(table);
    return status
      ? `Table ${table.tableNumber} — ${status}`
      : `Table ${table.tableNumber} — ${table.status || 'available'}`;
  }

  shiftDuration(shift: any): string {
    if (!shift.openedAt) return '—';
    const start = new Date(shift.openedAt).getTime();
    const end = shift.closedAt ? new Date(shift.closedAt).getTime() : Date.now();
    return `${Math.floor((end - start) / 3600000)}h ${Math.floor(((end - start) % 3600000) / 60000)}m`;
  }

  avatarUrl(name: string): string {
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'U')}&background=4be277&color=fff&size=32`;
  }

  remainingSeconds(group: OrderGroup): number {
    return group.timerEndsAt
      ? Math.max(0, Math.floor((new Date(group.timerEndsAt).getTime() - this.now()) / 1000))
      : 0;
  }

  formatCountdown(group: OrderGroup): string {
    const seconds = this.remainingSeconds(group);
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }

  approve(group: OrderGroup): void {
    if (this.actions.isProcessingAction() || this.actions.isProcessingGroup(group)) return;
    this.dialogs
      .open(OrderApproveDialogComponent, { departments: this.departments() })
      .closed.subscribe((value) => {
        const result = value as OrderApproveResult | undefined;
        if (!result) return;
        this.actions.isProcessingAction.set(true);
        void this.actions
          .executeSequentially(group, 'approve', () => result as unknown as Record<string, unknown>)
          .finally(() => {
            this.actions.isProcessingAction.set(false);
            this.loadPending();
          });
      });
  }

  decline(group: OrderGroup): void {
    if (this.actions.isProcessingAction() || this.actions.isProcessingGroup(group)) return;
    this.dialogs.open(OrderDeclineDialogComponent, {}).closed.subscribe((value) => {
      const result = value as { declineReason: string } | undefined;
      if (!result) return;
      this.actions.isProcessingAction.set(true);
      void this.actions
        .executeSequentially(group, 'decline', () => result as unknown as Record<string, unknown>)
        .finally(() => {
          this.actions.isProcessingAction.set(false);
          this.loadPending();
        });
    });
  }

  pickup(group: OrderGroup): void {
    this.actions.confirmPickup(group, () => this.loadReady());
  }

  letItGo(group: OrderGroup): void {
    if (this.actions.isProcessingAction() || this.actions.isProcessingGroup(group)) return;
    void this.dialogs
      .confirm({
        title: 'Has the customer collected this order?',
        message: `Mark the self-service takeaway order for ${this.tableLabel(group)} as served/delivered?`,
        confirmLabel: 'Yes, collected',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        void this.actions.executeSequentially(group, 'deliver').finally(() => this.loadReady());
      });
  }

  confirmCash(group: OrderGroup): void {
    this.actions.confirmCash(group, () => {
      this.loadCash();
      this.loadPending();
      this.loadPreparing();
    });
  }

  removeCash(group: OrderGroup): void {
    this.actions.removeCash(group, () => {
      this.loadCash();
      this.loadPending();
    });
  }

  retry(group: OrderGroup): void {
    if (this.actions.isProcessingAction() || this.actions.isProcessingGroup(group)) return;
    this.actions.isProcessingAction.set(true);
    void this.actions.retryGroup(group).finally(() => {
      this.actions.isProcessingAction.set(false);
      this.loadPending();
      this.loadReady();
    });
  }

  viewTimeline(group: OrderGroup): void {
    this.dialogs.open(OrderTimelineDialogComponent, {
      groupId: group.items[0]?.id ?? '',
      tableLabel: this.tableLabel(group),
    });
  }

  activityTone(log: AuditLog): 'good' | 'bad' | 'info' | 'neutral' {
    const action = log.action;
    if (action.includes('approve')) return 'good';
    if (action.includes('decline')) return 'bad';
    if (action.includes('deliver')) return 'info';
    return 'neutral';
  }

  activityAction(log: AuditLog): string {
    return activityWord(log.action);
  }

  activityTime(value: string): string {
    const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return hours < 24
      ? `${hours}h ago`
      : new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}
