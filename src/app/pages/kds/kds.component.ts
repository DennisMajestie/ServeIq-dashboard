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
  AuthService,
  BranchesApiService,
  KitchenCrewMember,
  OrderGroup,
  OrderGroupItem,
  OrdersApiService,
  RealtimeSocketService,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, finalize, tap } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-kds-prep-time-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog
      [title]="data.count === 1 ? 'Start preparing' : 'Claim ' + data.count + ' items'"
    >
      <div class="kds-presets">
        @for (minutes of presets; track minutes) {
          <app-ui-button size="sm" variant="secondary" (click)="confirm(minutes)"
            >{{ minutes }} min</app-ui-button
          >
        }
      </div>
      <app-ui-form-field label="Custom minutes (1-120)" for="kds-minutes">
        <app-ui-input
          id="kds-minutes"
          type="number"
          [value]="minutes()"
          (valueChange)="minutes.set($event)"
        />
      </app-ui-form-field>
      @if (error()) {
        <p class="kds-error" role="alert">{{ error() }}</p>
      }
      <div dialog-actions class="kds-actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button (click)="submit()">Start timer</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .kds-presets {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 10px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .kds-presets app-ui-button {
      min-height: 34px;
    }
    .kds-error {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .kds-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class KdsPrepTimeDialogComponent {
  readonly data = inject<{ count: number }>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<number | undefined>);
  readonly presets = [5, 10, 15, 25];
  readonly minutes = signal('10');
  readonly error = signal('');

  close(seconds: number | undefined): void {
    this.ref.close(seconds);
  }

  confirm(minutes: number): void {
    this.close(Math.round(minutes * 60));
  }

  submit(): void {
    const minutes = Number(this.minutes());
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 120) {
      this.error.set('Choose between 1 and 120 minutes');
      return;
    }
    this.confirm(minutes);
  }
}

interface Station {
  readonly name: string;
  readonly groups: readonly OrderGroup[];
}

interface DoneItem {
  readonly name: string;
  readonly tableNumber: string;
  readonly finishedAt: Date;
}

@Component({
  selector: 'app-kds',
  imports: [
    UiAlertComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Kitchen Display</h1>
        <p>Live orders by station and items ready for pickup.</p>
      </div>
      <div class="kds-head">
        @if (kdsEnabled()) {
          <app-ui-badge tone="good" [dot]="true">Live</app-ui-badge>
        }
        <app-ui-button variant="ghost" (click)="toggleMute()">
          {{ muted() ? 'Unmute' : 'Mute' }}
        </app-ui-button>
        <app-ui-button variant="secondary" (click)="goBack()">Back</app-ui-button>
      </div>
    </div>

    @if (!kdsEnabled()) {
      <app-ui-alert tone="warn" icon="ban" title="Kitchen display is off">
        Kitchen display is disabled for this branch.
      </app-ui-alert>
    }

    <section class="card kds-crew">
      @for (member of crew(); track member.id) {
        <app-ui-badge [tone]="member.isAvailable ? 'good' : 'warn'">
          {{ member.fullName }} ·
          {{ member.isAvailable ? 'Available' : member.activeOrders + ' active' }}
        </app-ui-badge>
      }
    </section>

    @if (isLoading()) {
      <section class="card kds-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="72px" />
        }
      </section>
    } @else {
      <div class="kds-grid">
        <section class="card kds-stations">
          <header><strong>Preparing</strong></header>
          @for (station of stations(); track station.name) {
            <article class="kds-station" [class.kds-station--urgent]="hasUrgent(station)">
              <header class="kds-station__head section-head">
                <strong>{{ station.name }}</strong>
                <span class="muted">{{ itemCount(station) }} items</span>
                @if (anyAcceptable(station)) {
                  <app-ui-button
                    size="sm"
                    variant="secondary"
                    [disabled]="busyStations().has(station.name)"
                    [loading]="busyStations().get(station.name) === 'accept'"
                    (click)="acceptAllStation(station)"
                    >Accept All</app-ui-button
                  >
                }
                @if (anyBumpable(station)) {
                  <app-ui-button
                    size="sm"
                    [disabled]="busyStations().has(station.name)"
                    [loading]="busyStations().get(station.name) === 'bump'"
                    (click)="bumpAllStation(station)"
                    >All done</app-ui-button
                  >
                }
              </header>
              @for (group of station.groups; track group.tabId) {
                <div class="kds-order">
                  <div class="kds-order__head">
                    <strong>Table {{ group.tableNumber }}</strong>
                    <app-ui-badge [tone]="statusTone(group)">{{ statusLabel(group) }}</app-ui-badge>
                    <span class="muted">{{ formatTime(group.createdAt) }}</span>
                    @if (groupTimer(group)) {
                      <span
                        class="kds-timer"
                        [class.kds-timer--urgent]="groupTimer(group) <= 120"
                        >{{ formatCountdown(groupTimer(group)) }}</span
                      >
                    }
                  </div>
                  @for (item of group.items; track item.id) {
                    <div class="kds-item">
                      <span>{{ item.quantity }}x {{ item.menuItemName }}</span>
                      @if (item.notes) {
                        <span class="muted">{{ item.notes }}</span>
                      }
                      @if (canAccept(item)) {
                        <app-ui-button
                          size="sm"
                          variant="secondary"
                          [disabled]="busyItemIds().has(item.id)"
                          [loading]="busyItemIds().has(item.id)"
                          (click)="acceptItem(item)"
                          >Accept</app-ui-button
                        >
                      }
                      @if (canBump(item)) {
                        <app-ui-button
                          size="sm"
                          [disabled]="busyItemIds().has(item.id)"
                          [loading]="busyItemIds().has(item.id)"
                          (click)="bumpItem(item)"
                          >Done</app-ui-button
                        >
                      }
                      @if (remainingSeconds(item)) {
                        <span
                          class="kds-timer"
                          [class.kds-timer--urgent]="remainingSeconds(item) <= 120"
                        >
                          {{ formatCountdown(remainingSeconds(item)) }}
                        </span>
                      }
                    </div>
                  }
                </div>
              }
            </article>
          } @empty {
            <app-ui-empty-state title="No preparing orders" />
          }
        </section>

        <aside class="card kds-ready">
          <header class="section-head">
            <strong>Ready for pickup ({{ readyCount() }})</strong>
          </header>
          @for (group of ready(); track group.tabId) {
            <div class="kds-order">
              <strong>Table {{ group.tableNumber }}</strong>
              @for (item of group.items; track item.id) {
                <div class="kds-item">{{ item.quantity }}x {{ item.menuItemName }}</div>
              }
            </div>
          } @empty {
            <p class="muted">No items ready.</p>
          }
          @if (done().length) {
            <header class="kds-done-head"><strong>Recently served</strong></header>
            @for (entry of done(); track entry.finishedAt.toISOString() + entry.name) {
              <div class="kds-item">
                <span>{{ entry.name }} · Table {{ entry.tableNumber }}</span>
                <span class="muted">{{ formatTime(entry.finishedAt.toISOString()) }}</span>
              </div>
            }
          }
        </aside>
      </div>
    }
  `,
  styles: `
    .kds-head {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .kds-crew {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      padding: var(--gap);
      background: var(--well);
    }
    .kds-loading {
      display: grid;
      gap: 10px;
      padding: var(--gap);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .kds-grid {
      display: grid;
      grid-template-columns: minmax(0, 3fr) minmax(260px, 1fr);
      gap: var(--gap);
      align-items: start;
    }
    .kds-station {
      margin-bottom: var(--gap);
      padding: 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card-2);
    }
    .kds-station--urgent {
      border-left: 3px solid var(--bad);
      background: var(--bad-soft);
    }
    .kds-station__head,
    .kds-order__head,
    .kds-item {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .kds-order {
      display: grid;
      gap: 8px;
      padding: 10px 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--card);
    }
    .kds-order + .kds-order {
      margin-top: 8px;
    }
    .kds-item {
      padding: 6px 8px;
      border-radius: var(--r-sm);
      background: var(--well);
      font-size: var(--fs-sm);
    }
    .kds-item app-ui-button {
      min-height: 32px;
    }
    .kds-timer {
      display: inline-flex;
      align-items: center;
      min-height: 26px;
      padding: 0 10px;
      border-radius: var(--r-full);
      background: var(--well);
      color: var(--ink);
      font-family: var(--font-mono, monospace);
      font-variant-numeric: tabular-nums;
      font-size: var(--fs-xs);
      font-weight: 700;
      transition:
        background 0.2s var(--ease),
        color 0.2s var(--ease);
    }
    .kds-item .kds-timer {
      background: var(--card);
    }
    .kds-timer--urgent,
    .kds-item .kds-timer--urgent {
      background: var(--bad-soft);
      color: var(--bad);
    }
    .kds-ready {
      display: grid;
      gap: 8px;
      align-content: start;
    }
    .kds-ready .kds-order {
      background: var(--well);
    }
    .kds-ready > p.muted {
      padding: 18px 12px;
      border: 1px dashed var(--line-2);
      border-radius: var(--r-sm);
      text-align: center;
    }
    .kds-stations app-ui-empty-state {
      display: block;
      margin: 12px 0;
      padding: 16px;
      border: 1px dashed var(--line-2);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .kds-done-head {
      margin-top: var(--gap);
    }
    @media (max-width: 900px) {
      .kds-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class KdsComponent implements OnInit, OnDestroy {
  private readonly api = inject(OrdersApiService);
  private readonly auth = inject(AuthService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly sockets = inject(RealtimeSocketService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  /** Loads whose current failure streak has already been surfaced (polling repeats every 15 s). */
  private readonly loadErrorNotified = new Set<string>();

  /** Order item ids with an Accept or Bump in flight (including the prep-time dialog). */
  readonly busyItemIds = signal<ReadonlySet<string>>(new Set());
  /** Station names with an Accept All or Bump All chain in flight, and which of the two. */
  readonly busyStations = signal<ReadonlyMap<string, 'accept' | 'bump'>>(new Map());

  readonly preparing = signal<readonly OrderGroup[]>([]);
  readonly ready = signal<readonly OrderGroup[]>([]);
  readonly crew = signal<readonly KitchenCrewMember[]>([]);
  readonly done = signal<readonly DoneItem[]>([]);
  readonly isLoading = signal(true);
  readonly now = signal(Date.now());
  readonly muted = signal(localStorage.getItem('kds_muted') === 'true');
  readonly kdsEnabled = signal(true);
  readonly activeChefId = signal('');
  private branchId = localStorage.getItem('branchId') || '';
  private poll: ReturnType<typeof setInterval> | null = null;
  private tick: ReturnType<typeof setInterval> | null = null;
  private socket: {
    on: (event: string, handler: () => void) => void;
    off: (event: string, handler: () => void) => void;
    emit: (event: string, payload: unknown) => void;
  } | null = null;
  private audioContext: AudioContext | null = null;
  private lastBeep = 0;

  readonly stations = computed<readonly Station[]>(() => {
    const stations = new Map<string, OrderGroup[]>();
    for (const group of this.preparing()) {
      const name = group.departmentName?.trim() || 'Unassigned';
      const list = stations.get(name) ?? [];
      list.push(group);
      stations.set(name, list);
    }
    return [...stations].map(([name, groups]) => ({ name, groups }));
  });
  readonly readyCount = computed(() =>
    this.ready().reduce((sum, group) => sum + this.groupItemCount(group), 0),
  );

  ngOnInit(): void {
    this.loadActiveChef();
    this.loadAll();
    this.loadFeatureFlag();
    this.poll = setInterval(() => this.loadAll(), 15000);
    this.tick = setInterval(() => this.now.set(Date.now()), 1000);
    void this.connectRealtime();
  }

  ngOnDestroy(): void {
    if (this.poll) clearInterval(this.poll);
    if (this.tick) clearInterval(this.tick);
    for (const event of ['order:created', 'order:updated', 'order:status']) {
      this.socket?.off(event, this.onOrderEvent);
    }
    this.sockets.disconnect();
  }

  private readonly onOrderEvent = () => {
    this.loadPreparing();
    this.loadReady();
  };

  loadActiveChef(): void {
    this.auth.getMe().subscribe({
      next: (me: any) => {
        this.activeChefId.set(me.id ?? '');
        if (me.branchId) this.branchId = me.branchId;
      },
      error: (err: unknown) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load your profile'), { warn: true }),
    });
  }

  loadFeatureFlag(): void {
    this.branchesApi.getFeatureFlags(this.branchId).subscribe({
      next: (flags) => this.kdsEnabled.set(flags['kds_enabled'] !== false),
      error: (err: unknown) => {
        this.kdsEnabled.set(false);
        this.toasts.toast(
          showApiErrorToast(err, 'Could not load the kitchen display setting for this branch'),
          { warn: true },
        );
      },
    });
  }

  loadAll(): void {
    this.loadPreparing();
    this.loadReady();
    this.api.getKitchenCrew().subscribe({
      next: (rows) => {
        this.crew.set(rows ?? []);
        this.loadErrorNotified.delete('crew');
      },
      error: (err: unknown) => this.notifyLoadError('crew', err, 'Could not load the kitchen crew'),
    });
  }

  loadPreparing(): void {
    this.api.getPreparing().subscribe({
      next: (rows) => {
        this.preparing.set(rows ?? []);
        this.isLoading.set(false);
        this.loadErrorNotified.delete('preparing');
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        this.notifyLoadError('preparing', err, 'Could not load orders being prepared');
      },
    });
  }

  loadReady(): void {
    this.api.getReadyForPickup().subscribe({
      next: (rows) => {
        this.ready.set(rows ?? []);
        this.loadErrorNotified.delete('ready');
      },
      error: (err: unknown) =>
        this.notifyLoadError('ready', err, 'Could not load orders ready for pickup'),
    });
  }

  /** Toast a load failure once per failure streak; a later success re-arms it. */
  private notifyLoadError(key: string, err: unknown, fallback: string): void {
    if (this.loadErrorNotified.has(key)) return;
    this.loadErrorNotified.add(key);
    this.toasts.toast(showApiErrorToast(err, fallback), { warn: true });
  }

  private async connectRealtime(): Promise<void> {
    try {
      const socket = await this.sockets.connect(this.auth.getToken() ?? '');
      this.socket = socket;
      socket.emit('subscribe:orders', { branchId: this.branchId });
      socket.on('order:created', this.onOrderEvent);
      socket.on('order:updated', this.onOrderEvent);
      socket.on('order:status', (payload: any) => {
        if (payload?.status === 'assigned_to_department') this.beep();
        this.onOrderEvent();
      });
    } catch {
      this.socket = null;
    }
  }

  goBack(): void {
    void this.router.navigate(['/dashboard']);
  }

  toggleMute(): void {
    this.muted.update((value) => !value);
    localStorage.setItem('kds_muted', String(this.muted()));
  }

  private beep(): void {
    if (this.muted()) return;
    const now = Date.now();
    if (now - this.lastBeep < 2000) return;
    this.lastBeep = now;
    const context = (this.audioContext ??= new AudioContext());
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.6);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.6);
  }

  canAccept(item: OrderGroupItem): boolean {
    return item.orderStatus === 'assigned_to_department';
  }

  canBump(item: OrderGroupItem): boolean {
    return (
      item.orderStatus === 'preparing' ||
      item.orderStatus === 'assigned_to_department' ||
      item.orderStatus === 'approved'
    );
  }

  anyAcceptable(station: Station): boolean {
    return station.groups.some((group) => group.items.some((item) => this.canAccept(item)));
  }

  anyBumpable(station: Station): boolean {
    return station.groups.some((group) => group.items.some((item) => this.canBump(item)));
  }

  itemCount(station: Station): number {
    return station.groups.reduce((sum, group) => sum + this.groupItemCount(group), 0);
  }

  private groupItemCount(group: OrderGroup): number {
    return group.items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  }

  hasUrgent(station: Station): boolean {
    return station.groups.some((group) => {
      const groupSeconds = this.groupTimer(group);
      return (
        (groupSeconds > 0 && groupSeconds <= 120) ||
        group.items.some(
          (item) => this.remainingSeconds(item) <= 120 && this.remainingSeconds(item) > 0,
        )
      );
    });
  }

  statusLabel(group: OrderGroup): string {
    const status = group.items[0]?.orderStatus;
    if (status === 'preparing') return 'Preparing';
    if (status === 'assigned_to_department') return 'Sent to kitchen';
    if (status === 'approved') return 'Approved';
    return 'New';
  }

  statusTone(group: OrderGroup): 'good' | 'info' | 'warn' | 'neutral' {
    const status = group.items[0]?.orderStatus;
    if (status === 'preparing') return 'info';
    if (status === 'assigned_to_department') return 'warn';
    if (status === 'approved') return 'good';
    return 'neutral';
  }

  groupTimer(group: OrderGroup): number {
    if (!group.timerEndsAt) return 0;
    return Math.max(
      0,
      Math.floor((new Date(group.timerEndsAt as string).getTime() - this.now()) / 1000),
    );
  }

  remainingSeconds(item: OrderGroupItem): number {
    if (!item.timerEndsAt) return 0;
    return Math.max(0, Math.floor((new Date(item.timerEndsAt).getTime() - this.now()) / 1000));
  }

  formatCountdown(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  formatTime(value: string): string {
    return new Date(value).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }

  private promptPrepTime(count: number): Promise<number | undefined> {
    return new Promise((resolve) => {
      this.dialogs
        .open(KdsPrepTimeDialogComponent, { count })
        .closed.subscribe((seconds) => resolve(typeof seconds === 'number' ? seconds : undefined));
    });
  }

  acceptItem(item: OrderGroupItem): void {
    if (this.busyItemIds().has(item.id)) return;
    this.setItemsBusy([item.id], true);
    void this.promptPrepTime(1).then((seconds) => {
      if (seconds == null) {
        this.setItemsBusy([item.id], false);
        return;
      }
      this.api
        .acceptOrder(item.id, { estimatedPreparationTimeSeconds: seconds })
        .pipe(finalize(() => this.setItemsBusy([item.id], false)))
        .subscribe({
          next: () => this.refreshAll(),
          error: (err: unknown) => {
            this.toasts.toast(showApiErrorToast(err, 'Could not accept this item'), {
              warn: true,
            });
            this.loadAll();
          },
        });
    });
  }

  acceptAllStation(station: Station): void {
    if (this.busyStations().has(station.name)) return;
    const items = station.groups.flatMap((group) =>
      group.items.filter((item) => this.canAccept(item) && !this.busyItemIds().has(item.id)),
    );
    if (!items.length) return;
    this.setStationBusy(station.name, 'accept');
    this.setItemsBusy(
      items.map((item) => item.id),
      true,
    );
    void this.promptPrepTime(items.length).then((seconds) => {
      if (seconds == null) {
        this.setItemsBusy(
          items.map((item) => item.id),
          false,
        );
        this.setStationBusy(station.name, false);
        return;
      }
      this.executeBatched(
        station.name,
        'accept',
        items.map((item) => ({
          item,
          call: () => this.api.acceptOrder(item.id, { estimatedPreparationTimeSeconds: seconds }),
        })),
      );
    });
  }

  bumpItem(item: OrderGroupItem): void {
    if (this.busyItemIds().has(item.id)) return;
    const group = this.preparing().find((candidate) =>
      candidate.items.some((i) => i.id === item.id),
    );
    this.setItemsBusy([item.id], true);
    this.api
      .bumpOrder(item.id)
      .pipe(finalize(() => this.setItemsBusy([item.id], false)))
      .subscribe({
        next: () => {
          this.addDone(item, group?.tableNumber ?? '');
          this.refreshAll();
        },
        error: (err: unknown) => {
          this.toasts.toast(showApiErrorToast(err, 'Could not mark this item as done'), {
            warn: true,
          });
          this.loadAll();
        },
      });
  }

  bumpAllStation(station: Station): void {
    if (this.busyStations().has(station.name)) return;
    const items = station.groups.flatMap((group) =>
      group.items.filter((item) => this.canBump(item) && !this.busyItemIds().has(item.id)),
    );
    if (!items.length) return;
    this.setStationBusy(station.name, 'bump');
    this.setItemsBusy(
      items.map((item) => item.id),
      true,
    );
    this.executeBatched(
      station.name,
      'bump',
      items.map((item) => {
        const group = this.preparing().find((candidate) =>
          candidate.items.some((i) => i.id === item.id),
        );
        return {
          item,
          call: () =>
            this.api
              .bumpOrder(item.id)
              .pipe(tap(() => this.addDone(item, group?.tableNumber ?? ''))),
        };
      }),
    );
  }

  /**
   * Runs the calls one after another. A failed call does not stop the chain (unchanged); failures
   * are collected and reported in one toast once the chain finishes.
   */
  private executeBatched(
    stationName: string,
    action: 'accept' | 'bump',
    calls: readonly { item: OrderGroupItem; call: () => Observable<unknown> }[],
  ): void {
    const failures: string[] = [];
    const run = (index: number): void => {
      if (index >= calls.length) {
        this.setStationBusy(stationName, false);
        if (failures.length) {
          const verb = action === 'accept' ? 'accepted' : 'marked as done';
          this.toasts.toast(
            `${failures.length} of ${calls.length} items could not be ${verb} (${failures.join('; ')})`,
            { warn: true },
          );
        }
        this.refreshAll();
        return;
      }
      const { item, call } = calls[index];
      call()
        .pipe(finalize(() => this.setItemsBusy([item.id], false)))
        .subscribe({
          complete: () => run(index + 1),
          error: (err: unknown) => {
            failures.push(
              `${item.menuItemName}: ${showApiErrorToast(err, action === 'accept' ? 'Could not accept it' : 'Could not mark it as done')}`,
            );
            run(index + 1);
          },
        });
    };
    run(0);
  }

  private setItemsBusy(ids: readonly string[], busy: boolean): void {
    this.busyItemIds.update((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (busy) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  /** Marks a station's Accept All / Bump All chain as running, or idle when `action` is false. */
  private setStationBusy(name: string, action: 'accept' | 'bump' | false): void {
    this.busyStations.update((current) => {
      const next = new Map(current);
      if (action) next.set(name, action);
      else next.delete(name);
      return next;
    });
  }

  private addDone(item: OrderGroupItem, tableNumber: string): void {
    this.done.update((list) =>
      [{ name: item.menuItemName, tableNumber, finishedAt: new Date() }, ...list].slice(0, 12),
    );
  }

  private refreshAll(): void {
    this.loadAll();
  }
}
