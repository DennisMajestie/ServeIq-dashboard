import { Injectable, inject, signal } from '@angular/core';
import {
  BranchesApiService,
  ChefHistoryEntry,
  DashboardStats,
  DeliveriesApiService,
  DeliveryJob,
  OrdersApiService,
  RiderPendingPayout,
  RidersApiService,
  User,
  UserApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { BranchContextService } from './branch-context.service';
import { ToastService } from './toast.service';

export type ArenaRole = 'waiter' | 'rider' | 'chef';

export interface ArenaEntry {
  readonly id: string;
  readonly name: string;
  readonly avatarUrl?: string;
  readonly rank: number;
  readonly value: number;
  readonly detail: string;
  readonly moneyKobo?: number;
  readonly movement: number;
}

export interface RankedRow {
  readonly id: string;
  readonly name: string;
  readonly avatarUrl?: string;
  readonly value: number;
  readonly detail: string;
  readonly moneyKobo?: number;
}

export function rankArenaRows(rows: readonly RankedRow[]): readonly ArenaEntry[] {
  return [...rows]
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .map((row) => ({ ...row, rank: 0, movement: 0 }))
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

function isToday(value?: string | null): boolean {
  if (!value) return false;
  const date = new Date(value);
  const today = new Date();
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

@Injectable({ providedIn: 'root' })
export class StaffCompetitionService {
  private readonly branchesApi = inject(BranchesApiService);
  private readonly usersApi = inject(UserApiService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly deliveriesApi = inject(DeliveriesApiService);
  private readonly ridersApi = inject(RidersApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly toasts = inject(ToastService);

  readonly role = signal<ArenaRole>('waiter');
  readonly entries = signal<readonly ArenaEntry[]>([]);
  readonly loading = signal(false);
  readonly previousRanks: Record<ArenaRole, Record<string, number>> = {
    waiter: {},
    rider: {},
    chef: {},
  };

  setRole(role: ArenaRole): void {
    if (this.role() === role) return;
    this.role.set(role);
    this.load();
  }

  /** Reuse stats already fetched by the dashboard; no duplicate HTTP call. */
  primeFromStats(stats: DashboardStats | null): void {
    if (this.role() !== 'waiter') return;
    this.loading.set(false);
    this.apply('waiter', this.waiterRows(stats?.waiterPerformance ?? []));
  }

  load(): void {
    const role = this.role();
    this.loading.set(true);
    const request =
      role === 'waiter'
        ? this.loadWaiters()
        : role === 'rider'
          ? this.loadRiders()
          : this.loadChefs();
    request.subscribe({
      next: (rows) => this.apply(role, rows),
      error: (error) => {
        this.loading.set(false);
        this.toasts.toast(showApiErrorToast(error, 'Could not load the leaderboard'), {
          warn: true,
        });
      },
    });
  }

  private apply(role: ArenaRole, rows: readonly RankedRow[]): void {
    const ranked = rankArenaRows(rows);
    const previous = this.previousRanks[role];
    const withMovement = ranked.map((entry) => ({
      ...entry,
      movement: previous[entry.id] ? previous[entry.id] - entry.rank : 0,
    }));
    const leader = withMovement[0];
    if (leader && previous[leader.id] && previous[leader.id] !== 1) {
      this.toasts.toast(`New ${role} leader: ${leader.name}`);
    }
    this.previousRanks[role] = Object.fromEntries(
      withMovement.map((entry) => [entry.id, entry.rank]),
    );
    this.entries.set(withMovement);
    this.loading.set(false);
  }

  private waiterRows(
    performance: NonNullable<DashboardStats['waiterPerformance']>,
    staff?: readonly User[],
  ): readonly RankedRow[] {
    const allowed = staff
      ? new Set(staff.filter((user) => user.role === 'waiter').map((user) => user.id))
      : null;
    const rows = allowed ? performance.filter((entry) => allowed.has(entry.waiter.id)) : performance;
    const total = rows.reduce((sum, entry) => sum + (entry.revenueKobo || 0), 0);
    if (total <= 0) return [];
    return rows.map((entry) => ({
      id: entry.waiter.id,
      name: entry.waiter.fullName,
      avatarUrl: entry.waiter.avatarUrl,
      value: Math.round(((entry.revenueKobo || 0) / total) * 100),
      detail: `${entry.tabsCount || 0} tabs today`,
      moneyKobo: entry.revenueKobo,
    }));
  }

  private loadWaiters(): Observable<readonly RankedRow[]> {
    return forkJoin({
      stats: this.branchesApi.getStats().pipe(
        catchError((error) => {
          this.toasts.toast(showApiErrorToast(error, 'Could not load staff performance'), {
            warn: true,
          });
          return of(null);
        }),
      ),
      staff: this.usersApi.listStaff().pipe(catchError(() => of([] as User[]))),
    }).pipe(map(({ stats, staff }) => this.waiterRows(stats?.waiterPerformance ?? [], staff)));
  }

  private loadRiders(): Observable<readonly RankedRow[]> {
    const branchId = this.branchContext.activeBranchId();
    return forkJoin({
      jobs: this.deliveriesApi.listByBranch(branchId, 'delivered').pipe(
        catchError((error) => {
          this.toasts.toast(showApiErrorToast(error, 'Could not load deliveries'), { warn: true });
          return of([] as DeliveryJob[]);
        }),
      ),
      payouts: this.ridersApi.getPendingPayouts(branchId).pipe(
        catchError(() => of([] as RiderPendingPayout[])),
      ),
    }).pipe(
      map(({ jobs, payouts }) => {
        const payoutByRider = new Map(payouts.map((payout) => [payout.riderId, payout]));
        const byRider = new Map<string, DeliveryJob[]>();
        for (const job of jobs.filter((item) => isToday(item.deliveredAt))) {
          const id = job.riderUserId;
          if (!id) continue;
          const list = byRider.get(id) ?? [];
          list.push(job);
          byRider.set(id, list);
        }
        return [...byRider].map(([id, list]) => {
          const responses = list
            .filter((job) => job.acceptedAt && job.createdAt)
            .map(
              (job) =>
                (new Date(job.acceptedAt as string).getTime() -
                  new Date(job.createdAt).getTime()) /
                1000,
            )
            .filter((seconds) => seconds >= 0);
          const average = responses.length
            ? Math.round(responses.reduce((sum, value) => sum + value, 0) / responses.length)
            : 0;
          return {
            id,
            name: list[0].riderName || id.slice(0, 8),
            value: list.length,
            detail: `${list.length} delivered · ${average}s response`,
            moneyKobo: payoutByRider.get(id)?.totalPayoutKobo,
          };
        });
      }),
    );
  }

  private loadChefs(): Observable<readonly RankedRow[]> {
    return this.usersApi.listStaff().pipe(
      catchError((error) => {
        this.toasts.toast(showApiErrorToast(error, 'Could not load staff'), { warn: true });
        return of([] as User[]);
      }),
      switchMap((staff) => {
        const chefs = staff.filter((user) => user.role === 'chef');
        return forkJoin(
          chefs.map((chef) =>
            this.ordersApi
              .getChefHistory({ chef_id: chef.id, per_page: 100 })
              .pipe(catchError(() => of([] as ChefHistoryEntry[]))),
          ),
        ).pipe(
          map((lists) => {
            const byName = new Map(chefs.map((chef) => [chef.fullName, chef]));
            const rows = new Map<string, { count: number; prep: number[] }>();
            for (const entry of lists.flat().filter((item) => isToday(item.createdAt))) {
              const key = entry.chefName || '';
              const current = rows.get(key) ?? { count: 0, prep: [] };
              current.count += 1;
              if (typeof entry.prepSeconds === 'number') current.prep.push(entry.prepSeconds);
              rows.set(key, current);
            }
            return [...rows].map(([name, value]) => {
              const chef = byName.get(name);
              const avg = value.prep.length
                ? Math.round(value.prep.reduce((sum, seconds) => sum + seconds, 0) / value.prep.length)
                : 0;
              return {
                id: chef?.id || name,
                name,
                avatarUrl: chef?.avatarUrl,
                value: value.count,
                detail: `${value.count} items · ${avg}s avg prep`,
              };
            });
          }),
        );
      }),
    );
  }
}
