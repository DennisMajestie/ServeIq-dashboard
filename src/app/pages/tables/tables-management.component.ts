import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  Reservation,
  ReservationsApiService,
  Tab,
  Table,
  TableStatus,
  TablesApiService,
  TabsApiService,
  User,
  UserApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, catchError, finalize, forkJoin, of } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { BadgeTone, UiBadgeComponent } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { TableQrDialogComponent } from './table-qr-dialog.component';

export interface TableDialogData {
  readonly table: Table | null;
}

@Component({
  selector: 'app-table-dialog',
  imports: [
    UiButtonComponent,
    UiCheckboxComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog
      [centered]="true"
      [title]="isEdit ? 'Edit Table ' + data.table!.tableNumber : 'Add New Table'"
    >
      <form class="tbl-form" (submit)="submit($event)">
        @if (error()) {
          <p class="tbl-error" role="alert">{{ error() }}</p>
        }

        @if (!isEdit) {
          <app-ui-form-field label="">
            <app-ui-input
              id="tbl-number"
              type="number"
              placeholder="Table number"
              aria-label="Table number"
              [value]="tableNumber()"
              (valueChange)="tableNumber.set($event)"
            />
          </app-ui-form-field>
        }

        <app-ui-form-field label="">
          <app-ui-input
            id="tbl-capacity"
            type="number"
            placeholder="Capacity (seats)"
            aria-label="Capacity (seats)"
            [value]="capacity()"
            (valueChange)="capacity.set($event)"
          />
        </app-ui-form-field>

        <app-ui-checkbox id="tbl-vip" label="VIP Table" [(checked)]="isVip" />

        <div class="tbl-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button
            variant="brand"
            [disabled]="submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            {{ submitting() ? 'Saving...' : isEdit ? 'Save' : 'Create' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .tbl-form {
      display: grid;
      gap: 14px;
      min-width: min(360px, 84vw);
      justify-items: center;
    }
    .tbl-form app-ui-form-field {
      width: 100%;
    }
    .tbl-form app-ui-input {
      --input-bg: var(--well);
    }
    .tbl-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .tbl-actions {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin-top: 8px;
      width: 100%;
    }
  `,
})
export class TableDialogComponent {
  private readonly ref = inject(DialogRef<Table | undefined>);
  readonly data = inject<TableDialogData>(DIALOG_DATA, { optional: true }) ?? { table: null };
  private readonly tableService = inject(TablesApiService);

  readonly isEdit = !!this.data.table;
  readonly tableNumber = signal(this.data.table?.tableNumber ?? '');
  readonly capacity = signal(this.data.table ? String(this.data.table.capacity) : '');
  readonly isVip = signal(!!this.data.table?.isVip);
  readonly error = signal('');
  readonly submitting = signal(false);

  close(table: Table | undefined): void {
    this.ref.close(table);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;

    if (this.data.table) {
      this.submitting.set(true);
      this.error.set('');
      this.tableService
        .updateTable(this.data.table.id, {
          capacity: Number(this.capacity()),
          isVip: this.isVip(),
        })
        .pipe(finalize(() => this.submitting.set(false)))
        .subscribe({
          next: (updated) => this.ref.close(updated),
          error: (err: unknown) =>
            this.error.set(showApiErrorToast(err, 'Could not update table.')),
        });
      return;
    }

    const branchId = localStorage.getItem('branchId') || localStorage.getItem('businessId') || '';
    if (!branchId || branchId === 'undefined') {
      this.error.set('Create a branch in Business Setup or Settings first.');
      return;
    }

    this.submitting.set(true);
    this.error.set('');
    this.tableService
      .createTable({
        tableNumber: this.tableNumber(),
        capacity: Number(this.capacity()),
        branchId,
        isVip: this.isVip(),
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (created) => this.ref.close(created),
        error: (err: unknown) => this.error.set(showApiErrorToast(err, 'Could not create table.')),
      });
  }
}

type TableFilter = 'all' | 'available' | 'occupied' | 'reserved' | 'inactive' | 'vip';

@Component({
  selector: 'app-table-management',
  imports: [
    UiAlertComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Floor Management</h1>
        <p>Manage your floor plan and table assignments</p>
      </div>
      <div class="phead__actions">
        <div class="tbl-eff card">
          <span class="muted">Total Efficiency</span>
          <strong class="num">{{ totalEfficiency() }}%</strong>
        </div>
        @if (tables().length) {
          <app-ui-button variant="secondary" icon="grid" (click)="showQrCodes(tables())"
            >QR Codes</app-ui-button
          >
        }
        <app-ui-button (click)="addNewTable()">
          <app-ui-icon name="plus" [size]="16" />
          Add Table
        </app-ui-button>
      </div>
    </div>

    <div class="chips tbl-filters" role="group" aria-label="Filter tables">
      @for (f of filters; track f.id) {
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="statusFilter() === f.id"
          (click)="statusFilter.set(f.id)"
        >
          {{ f.label }}
        </button>
      }
    </div>

    @if (isLoading()) {
      <section class="card tbl-loading" aria-busy="true">
        @for (item of [0, 1, 2, 3]; track item) {
          <app-ui-skeleton height="64px" />
        }
      </section>
    } @else if (loadError(); as message) {
      <app-ui-alert tone="bad" title="Could not load tables">
        {{ message }} Refresh the page to try again.
      </app-ui-alert>
    } @else {
      <div class="tbl-overview">
        <section class="card tbl-hall">
          <div class="tbl-hall__head">
            <h2>Main Dining Hall</h2>
            <app-ui-badge tone="info">Live</app-ui-badge>
          </div>
          <div class="tbl-hall__stats">
            <div>
              <span class="kpi__label">Active Covers</span>
              <strong class="kpi__value num">
                {{ activeCovers() }} <span class="muted">/ {{ totalCovers() }}</span>
              </strong>
            </div>
            <div>
              <span class="kpi__label">Est. Wait Time</span>
              <strong class="kpi__value num">{{ estimatedWaitTime() }} min</strong>
            </div>
          </div>
          <div class="summary-strip">
            @for (stat of summaryStats(); track stat.label) {
              <div class="summary-chip">
                <span class="muted">{{ stat.label }}</span>
                <strong class="num">{{ stat.value }}</strong>
              </div>
            }
          </div>
        </section>

        <section class="card tbl-activity">
          <h2>Real-time Activity</h2>
          @if (recentActivity().length === 0) {
            <app-ui-empty-state icon="grid" title="No tables configured yet" />
          } @else {
            <div class="activity-list">
              @for (table of recentActivity(); track table.id) {
                <button type="button" class="activity-row" (click)="openTable(table)">
                  <div>
                    <strong
                      >{{ formatNumber(table.tableNumber) }} —
                      {{ statusTitle(table.status) }}</strong
                    >
                    <small class="muted">
                      {{ table.capacity }} seats
                      @if (getWaiterForTable(table.id)) {
                        · {{ getWaiterForTable(table.id) }}
                      }
                    </small>
                  </div>
                  <app-ui-badge [tone]="statusTone(table.status)">
                    {{ statusTitle(table.status) }}
                  </app-ui-badge>
                </button>
              }
            </div>
          }
        </section>
      </div>

      @if (tables().length === 0) {
        <section class="card">
          <app-ui-empty-state
            icon="grid"
            title="No tables yet"
            hint="Add your first table to start managing your floor."
          />
          <div class="empty-cta">
            <app-ui-button (click)="addNewTable()">Add Your First Table</app-ui-button>
          </div>
        </section>
      } @else if (filteredTables().length === 0) {
        <section class="card">
          <app-ui-empty-state
            icon="search"
            [title]="'No ' + statusFilter() + ' tables'"
            hint="No tables match the current filter."
          />
        </section>
      } @else {
        <div class="tables-grid">
          @for (table of filteredTables(); track table.id) {
            <article class="card table-card" (click)="openTable(table)">
              <div class="table-card__head">
                <strong class="table-num num">{{ formatNumber(table.tableNumber) }}</strong>
                <div class="table-badges">
                  @if (table.isVip) {
                    <app-ui-badge tone="warn">VIP</app-ui-badge>
                  }
                  <app-ui-badge [tone]="statusTone(displayStatus(table))">
                    {{ statusTitle(displayStatus(table)) }}
                  </app-ui-badge>
                </div>
              </div>

              @if (isReservedNow(table)) {
                <p class="res-hold">
                  Reserved ·
                  {{ formatReservationTime(reservationForTable(table)?.reservationTime ?? '') }} ·
                  {{ reservationForTable(table)?.customerName }}
                </p>
              }

              <div class="table-meta muted">
                <span>{{ table.capacity }} Seats</span>
                @if (getWaiterForTable(table.id)) {
                  <span>{{ getWaiterForTable(table.id) }}</span>
                }
              </div>

              <div class="row-actions table-actions">
                <app-ui-button
                  variant="ghost"
                  size="sm"
                  aria-label="Set Available"
                  [disabled]="pendingIds().has(table.id)"
                  [loading]="pendingIds().has(table.id)"
                  (click)="$event.stopPropagation(); updateTableStatus(table, 'available')"
                >
                  <app-ui-icon name="check" [size]="14" />
                </app-ui-button>
                <app-ui-button
                  variant="ghost"
                  size="sm"
                  aria-label="Set Occupied"
                  [disabled]="pendingIds().has(table.id)"
                  [loading]="pendingIds().has(table.id)"
                  (click)="$event.stopPropagation(); updateTableStatus(table, 'occupied')"
                >
                  <app-ui-icon name="user" [size]="14" />
                </app-ui-button>
                <app-ui-button
                  variant="ghost"
                  size="sm"
                  aria-label="Set Reserved"
                  [disabled]="pendingIds().has(table.id)"
                  [loading]="pendingIds().has(table.id)"
                  (click)="$event.stopPropagation(); updateTableStatus(table, 'reserved')"
                >
                  <app-ui-icon name="clock" [size]="14" />
                </app-ui-button>
                <app-ui-button
                  variant="ghost"
                  size="sm"
                  aria-label="Show table QR code"
                  (click)="$event.stopPropagation(); showQrCodes([table])"
                >
                  <app-ui-icon name="grid" [size]="14" />
                </app-ui-button>
                <app-ui-button
                  variant="danger"
                  size="sm"
                  aria-label="Delete table"
                  [disabled]="pendingIds().has(table.id)"
                  [loading]="pendingIds().has(table.id)"
                  (click)="$event.stopPropagation(); deleteTable(table)"
                >
                  <app-ui-icon name="trash" [size]="14" />
                </app-ui-button>
              </div>
            </article>
          }
        </div>
      }
    }
  `,
  styles: `
    .phead h1 {
      color: var(--ink);
    }
    .phead p {
      color: var(--muted);
    }
    .tbl-eff {
      display: grid;
      gap: 2px;
      padding: 8px 14px;
      border-radius: var(--r-md);
      font-size: var(--fs-sm);
      text-align: center;
    }
    .tbl-eff strong {
      color: var(--accent);
      font-size: var(--fs-lg);
    }
    .tbl-filters {
      margin-bottom: var(--gap);
    }
    .chip[aria-pressed='true'] {
      background: var(--accent);
      color: var(--accent-ink);
      box-shadow: var(--shadow-sm);
    }
    .tbl-loading {
      display: grid;
      gap: 10px;
    }
    .tbl-overview {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      gap: var(--gap);
      margin-bottom: 16px;
    }
    .tbl-hall {
      display: grid;
      gap: 16px;
    }
    .tbl-hall__head {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .tbl-hall__head h2,
    .tbl-activity h2 {
      margin: 0;
      font-size: var(--fs-lg);
    }
    .tbl-hall__stats {
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
    }
    .tbl-hall__stats div {
      display: grid;
      gap: 4px;
    }
    .summary-strip {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
      gap: 8px;
    }
    .summary-chip {
      padding: 10px 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card-2);
      display: grid;
      gap: 2px;
      font-size: var(--fs-sm);
    }
    .summary-chip strong {
      color: var(--ink);
      font-size: var(--fs-lg);
    }
    .activity-list {
      display: grid;
      gap: 8px;
      margin-top: 12px;
    }
    .activity-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card-2);
      color: var(--ink);
      text-align: left;
      cursor: pointer;
    }
    .activity-row:hover {
      border-color: var(--line-2);
      box-shadow: var(--shadow-sm);
    }
    .activity-row div {
      display: grid;
      gap: 2px;
    }
    .tables-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
      gap: var(--gap);
    }
    .table-card {
      display: grid;
      gap: 12px;
      padding: var(--pad);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
      cursor: pointer;
    }
    .table-card:hover {
      border-color: var(--line-2);
      box-shadow: var(--shadow);
    }
    .table-card__head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
    }
    .table-num {
      font-size: var(--fs-2xl);
      font-weight: 700;
      line-height: 1;
      color: var(--ink);
    }
    .table-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      justify-content: flex-end;
    }
    .res-hold {
      margin: 0;
      padding: 6px 8px;
      border-radius: var(--r-sm);
      background: var(--warn-soft);
      color: var(--warn);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .table-meta {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--fs-sm);
    }
    .table-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding-top: 8px;
      border-top: 1px solid var(--line);
    }
    .empty-cta {
      display: flex;
      justify-content: center;
      margin-top: 12px;
    }
    @media (max-width: 960px) {
      .tbl-overview {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class TablesManagementComponent implements OnInit, OnDestroy {
  private readonly tableService = inject(TablesApiService);
  private readonly tabsApi = inject(TabsApiService);
  private readonly userApi = inject(UserApiService);
  private readonly reservationsApi = inject(ReservationsApiService);
  private readonly router = inject(Router);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly filters: readonly { id: TableFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'available', label: 'Available' },
    { id: 'occupied', label: 'Occupied' },
    { id: 'reserved', label: 'Reserved' },
    { id: 'inactive', label: 'Out of Service' },
    { id: 'vip', label: 'VIP' },
  ];

  readonly isLoading = signal(true);
  /** Set when the table list fails to load, so a failure is not shown as "No tables yet" (#26). */
  readonly loadError = signal<string | null>(null);
  /** Tables with a status change or delete in flight (#26 double-click guard). */
  readonly pendingIds = signal<ReadonlySet<string>>(new Set());
  /** True while reservation polling is failing, so the error is toasted once per streak. */
  private reservationsFailing = false;
  readonly tables = signal<Table[]>([]);
  readonly activeTabs = signal<Map<string, Tab>>(new Map());
  readonly waiterMap = signal<Record<string, string>>({});
  readonly statusFilter = signal<TableFilter>('all');
  readonly activeReservations = signal<Reservation[]>([]);
  readonly nowTick = signal(Date.now());

  readonly reservationHoldMinutes = 15;
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  readonly reservedByTableId = computed<Map<string, Reservation>>(() => {
    const now = this.nowTick();
    const holdMs = this.reservationHoldMinutes * 60 * 1000;
    const map = new Map<string, Reservation>();
    for (const r of this.activeReservations()) {
      if (r.status !== 'pending' && r.status !== 'confirmed') continue;
      if (!r.tableId) continue;
      const start = new Date(r.reservationTime).getTime();
      if (Number.isNaN(start)) continue;
      const end = start + (r.durationMinutes || 90) * 60 * 1000;
      if (now >= start - holdMs && now <= end) {
        map.set(r.tableId, r);
      }
    }
    return map;
  });

  readonly summaryStats = computed(() => {
    const t = this.tables();
    const occupied = t.filter((x) => x.status === 'occupied').length;
    const available = t.filter((x) => x.status === 'available' && !this.isReservedNow(x)).length;
    const reserved = t.filter((x) => this.displayStatus(x) === 'reserved').length;
    const inactive = t.filter((x) => x.status === 'inactive').length;
    const vip = t.filter((x) => x.isVip).length;
    const totalSeats = t.reduce((acc, curr) => acc + (curr.capacity || 0), 0);
    return [
      { label: 'Available', value: `${available} Tables` },
      { label: 'Occupied', value: `${occupied} Tables` },
      { label: 'Reserved', value: `${reserved} Tables` },
      { label: 'Out of Service', value: `${inactive} Tables` },
      { label: 'VIP', value: `${vip} Tables` },
      { label: 'Total Capacity', value: `${totalSeats} Seats` },
    ];
  });

  readonly filteredTables = computed(() => {
    const f = this.statusFilter();
    if (f === 'all') return this.tables();
    if (f === 'vip') return this.tables().filter((t) => t.isVip);
    if (f === 'reserved') return this.tables().filter((t) => this.displayStatus(t) === 'reserved');
    if (f === 'available') {
      return this.tables().filter((t) => t.status === 'available' && !this.isReservedNow(t));
    }
    return this.tables().filter((t) => t.status === f);
  });

  readonly totalEfficiency = computed(() => {
    const t = this.tables();
    if (!t.length) return 0;
    const occupied = t.filter((x) => x.status === 'occupied').length;
    return Math.min(100, Math.round((occupied / t.length) * 85 + 15));
  });

  readonly activeCovers = computed(() =>
    this.tables()
      .filter((t) => t.status === 'occupied')
      .reduce((s, t) => s + (t.capacity || 0), 0),
  );

  readonly totalCovers = computed(() => this.tables().reduce((s, t) => s + (t.capacity || 0), 0));

  readonly estimatedWaitTime = computed(() => {
    const occupied = this.tables().filter((t) => t.status === 'occupied').length;
    if (occupied === 0) return 0;
    return Math.max(5, Math.round(occupied * 3.5));
  });

  readonly recentActivity = computed(() => this.tables().slice(0, 3));

  ngOnInit(): void {
    const failed: { part: string; err: unknown }[] = [];
    const orFallback = <T>(source: Observable<T>, part: string, fallback: T): Observable<T> =>
      source.pipe(
        catchError((err: unknown) => {
          failed.push({ part, err });
          return of(fallback);
        }),
      );

    forkJoin({
      tables: orFallback(this.tableService.getAllTables(), 'tables', [] as Table[]),
      tabs: orFallback(this.tabsApi.getAllTabs({ status: 'open' }), 'open tabs', [] as Tab[]),
      waiters: orFallback(this.userApi.listWaiters(), 'waiters', [] as User[]),
    }).subscribe(({ tables, tabs, waiters }) => {
      const tablesFailure = failed.find((f) => f.part === 'tables');
      if (tablesFailure) {
        this.loadError.set(showApiErrorToast(tablesFailure.err, 'The server did not respond.'));
      }
      const others = failed.filter((f) => f.part !== 'tables');
      if (others.length) {
        this.toasts.toast(
          showApiErrorToast(
            others[0].err,
            `Could not load ${others.map((f) => f.part).join(' and ')}.`,
          ),
          { warn: true },
        );
      }

      this.tables.set((Array.isArray(tables) ? tables : []).filter((t) => !t.isVirtual));

      const wm: Record<string, string> = {};
      (waiters as User[]).forEach((w) => {
        wm[w.id] = w.fullName;
      });
      this.waiterMap.set(wm);

      const tabMap = new Map<string, Tab>();
      const openTabs = (tabs as Tab[]).filter((t) => t.status === 'open');
      openTabs.forEach((t) => tabMap.set(t.tableId, t));
      this.activeTabs.set(tabMap);

      this.isLoading.set(false);
    });

    this.loadReservations();
    this.refreshTimer = setInterval(() => {
      this.nowTick.set(Date.now());
      this.loadReservations();
    }, 60 * 1000);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  isReservedNow(table: Table): boolean {
    return !!this.reservedByTableId().get(table.id);
  }

  reservationForTable(table: Table): Reservation | null {
    return this.reservedByTableId().get(table.id) || null;
  }

  displayStatus(table: Table): TableStatus {
    if (table.status === 'available' && this.isReservedNow(table)) return 'reserved';
    return table.status;
  }

  formatReservationTime(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  formatNumber(num: string | number): string {
    return String(num).padStart(2, '0');
  }

  statusTitle(status: string): string {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  statusTone(status: string): BadgeTone {
    switch (status) {
      case 'available':
        return 'good';
      case 'occupied':
        return 'info';
      case 'reserved':
        return 'warn';
      case 'inactive':
        return 'bad';
      default:
        return 'neutral';
    }
  }

  getWaiterForTable(tableId: string): string {
    const tab = this.activeTabs().get(tableId);
    if (!tab?.waiterId) return '';
    return this.waiterMap()[tab.waiterId] || '';
  }

  openTable(table: Table): void {
    if (table.status === 'occupied') {
      void this.router.navigate(['/tables', table.id]);
      return;
    }
    this.editTable(table);
  }

  showQrCodes(tables: readonly Table[]): void {
    this.dialogs.open(TableQrDialogComponent, { tables });
  }

  addNewTable(): void {
    const ref = this.dialogs.open(TableDialogComponent, { table: null });
    ref.closed.subscribe((created) => {
      const table = created as Table | undefined;
      if (table) this.tables.update((ts) => [...ts, table]);
    });
  }

  editTable(table: Table): void {
    const ref = this.dialogs.open(TableDialogComponent, { table });
    ref.closed.subscribe((updated) => {
      const nextTable = updated as Table | undefined;
      if (nextTable) {
        this.tables.update((ts) => ts.map((t) => (t.id === nextTable.id ? nextTable : t)));
      }
    });
  }

  updateTableStatus(table: Table, newStatus: 'available' | 'occupied' | 'reserved'): void {
    if (this.pendingIds().has(table.id)) return;
    const originalStatus = table.status;
    table.status = newStatus;
    this.tables.set([...this.tables()]);

    this.setPending(table.id, true);
    this.tableService
      .updateTableStatus(table.id, newStatus)
      .pipe(finalize(() => this.setPending(table.id, false)))
      .subscribe({
        error: (err: unknown) => {
          table.status = originalStatus;
          this.tables.set([...this.tables()]);
          this.toasts.toast(showApiErrorToast(err, 'Could not update table status.'), {
            warn: true,
          });
        },
      });
  }

  async deleteTable(table: Table): Promise<void> {
    if (this.pendingIds().has(table.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Delete Table?',
      message: `Remove Table ${table.tableNumber} permanently?`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed || this.pendingIds().has(table.id)) return;

    this.setPending(table.id, true);
    this.tableService
      .deleteTable(table.id)
      .pipe(finalize(() => this.setPending(table.id, false)))
      .subscribe({
        next: () => this.tables.update((ts) => ts.filter((t) => t.id !== table.id)),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not delete table.'), { warn: true }),
      });
  }

  private setPending(id: string, pending: boolean): void {
    this.pendingIds.update((ids) => {
      const next = new Set(ids);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  private loadReservations(): void {
    let branchId: string | undefined;
    try {
      branchId = localStorage.getItem('branchId') || undefined;
    } catch {
      branchId = undefined;
    }
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date();
    to.setHours(23, 59, 59, 999);
    this.reservationsApi
      .list({ branchId, from: from.toISOString(), to: to.toISOString(), limit: 100 })
      .subscribe({
        next: (res) => {
          this.reservationsFailing = false;
          this.activeReservations.set(Array.isArray(res) ? res : []);
        },
        error: (err: unknown) => {
          // Same fallback as before (no holds shown); toast once per failure streak (polled every minute).
          this.activeReservations.set([]);
          if (this.reservationsFailing) return;
          this.reservationsFailing = true;
          this.toasts.toast(showApiErrorToast(err, 'Could not load reservations.'), {
            warn: true,
          });
        },
      });
  }
}
