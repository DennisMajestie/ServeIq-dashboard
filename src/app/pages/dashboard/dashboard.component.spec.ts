import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import {
  BranchesApiService,
  ENVIRONMENT_CONFIG,
  ReportsApiService,
  TablesApiService,
  UserApiService,
} from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('branchId', 'br-1');

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  function stubApis(role: 'owner' | 'super_admin' = 'owner') {
    const userApi = TestBed.inject(UserApiService);
    const branchApi = TestBed.inject(BranchesApiService);
    const reportsApi = TestBed.inject(ReportsApiService);

    vi.spyOn(userApi, 'getMe').mockReturnValue(
      of({ id: 'u1', email: 'a@b.com', fullName: 'Ada Owner', role }),
    );
    vi.spyOn(branchApi, 'getById').mockReturnValue(
      of({
        id: 'br-1',
        businessId: 'biz-1',
        name: 'Victoria Island',
        address: '1 St',
        phoneNumber: '080',
      }),
    );
    const statsSpy = vi.spyOn(branchApi, 'getStats').mockReturnValue(
      of({
        realTimeSales: 450000,
        activeTables: 6,
        totalTables: 12,
        openTabs: 4,
        dailyRevenue: 450000,
        todayTabsCount: 18,
        waiterPerformance: [
          {
            waiter: { id: 'w1', fullName: 'Chidi Obi', email: 'c@b.com', role: 'waiter' },
            orderCount: 12,
            tabsCount: 4,
            revenueKobo: 200000,
          },
        ],
        recentOrders: [
          {
            id: 'ro-1',
            menuItemId: 'm-1',
            menuItemName: 'Jollof Rice',
            priceKobo: 425000,
            quantity: 2,
            subtotalKobo: 850000,
            tabId: 'tab-1',
            createdAt: new Date('2026-03-01T12:00:00Z'),
          },
        ],
      }),
    );
    const peakHoursSpy = vi
      .spyOn(reportsApi, 'getPeakHours')
      .mockReturnValue(of([{ hour: 14, orderCount: 15, revenueKobo: 120000 }]));
    const velocitySpy = vi
      .spyOn(reportsApi, 'getTableVelocity')
      .mockReturnValue(
        of([{ tableId: 't1', tableNumber: '01', avgDurationMinutes: 42.4, totalCovers: 20 }]),
      );
    const effSpy = vi
      .spyOn(reportsApi, 'getPeakEfficiency')
      .mockReturnValue(of([{ hour: 19, totalCovers: 35, avgDurationMinutes: 45 }]));

    return { statsSpy, peakHoursSpy, velocitySpy, effSpy };
  }

  it('uses live table statuses for the Active Tables KPI', async () => {
    stubApis('owner');
    vi.spyOn(TestBed.inject(BranchesApiService), 'getStats').mockReturnValue(
      of({ activeTables: 0, totalTables: 8, openedAt: '', status: 'open' }) as any,
    );
    vi.spyOn(TestBed.inject(TablesApiService), 'getAllTables').mockReturnValue(
      of(
        Array.from({ length: 8 }, (_, index) => ({
          id: `t-${index}`,
          tableNumber: String(index + 1).padStart(2, '0'),
          capacity: 4,
          status: index === 0 ? 'occupied' : 'available',
        })),
      ) as any,
    );

    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const cmp = fixture.componentInstance;
    expect(cmp.activeTables()).toBe(1);
    expect(cmp.totalTables()).toBe(8);
    expect(cmp.occupancyPercent()).toBe(13);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.kpi--2 .kpi__value')?.textContent?.trim()).toBe('1');
    expect(host.textContent).toContain('of 8 · 13% busy');
  });

  it('loads branch-scoped KPIs, renders kobo money values accurately, and computes velocity/occupancy', async () => {
    const { peakHoursSpy, velocitySpy } = stubApis('owner');
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(peakHoursSpy).toHaveBeenCalledWith('br-1');
    expect(velocitySpy).toHaveBeenCalledWith('br-1');

    const cmp = fixture.componentInstance;
    expect(cmp.branchName()).toBe('Victoria Island');
    expect(cmp.avgTableVelocity()).toBe('42m');
    expect(cmp.peakEfficiencyLabel()).toBe('7PM');
    expect(cmp.occupancyPercent()).toBe(50);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Victoria Island');
    expect(text).toContain('4,500.00');
    expect(text).toContain('8,500.00');
    expect(text).toContain('Jollof Rice');
    expect(text).toContain('42m');
    expect(text).toContain('Peak 7PM');
  });

  it('polls every 30 seconds and surfaces 401/general errors on stats', async () => {
    vi.useFakeTimers();
    const { statsSpy } = stubApis('owner');
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    expect(statsSpy).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(30000);
    expect(statsSpy).toHaveBeenCalledTimes(2);

    statsSpy.mockReturnValueOnce(throwError(() => ({ status: 401 })));
    await vi.advanceTimersByTimeAsync(30000);
    fixture.detectChanges();
    expect(fixture.componentInstance.errorMessage()).toBe('Unauthorized. Please login again.');
  });

  it('does not re-show the skeleton on background poll ticks', async () => {
    vi.useFakeTimers();
    stubApis('owner');
    const fixture = TestBed.createComponent(DashboardComponent);
    const cmp = fixture.componentInstance;
    const setSpy = vi.spyOn(cmp.isLoading, 'set');
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    expect(cmp.isLoading()).toBe(false);

    setSpy.mockClear();
    await vi.advanceTimersByTimeAsync(30000);
    fixture.detectChanges();

    expect(setSpy).not.toHaveBeenCalledWith(true);
    expect(cmp.isLoading()).toBe(false);
  });

  it('redirects super_admin to /admin/dashboard and enforces view_dashboard permission guard', async () => {
    stubApis('super_admin');
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    expect(navSpy).toHaveBeenCalledWith(['/admin/dashboard']);

    const permissions = TestBed.inject(PermissionService);
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_dashboard');
    const guard = permissionGuard('view_dashboard');
    const ok = await TestBed.runInInjectionContext(() =>
      firstValueFrom(
        guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
      ),
    );
    expect(ok).toBe(true);

    vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);
    const blocked = await TestBed.runInInjectionContext(() =>
      firstValueFrom(
        guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
      ),
    );
    expect(blocked).toEqual(router.createUrlTree(['/login']));
  });

  it('surfaces a toast when the reports loaders fail instead of swallowing the error', async () => {
    const { peakHoursSpy, velocitySpy, effSpy } = stubApis('owner');
    peakHoursSpy.mockReturnValue(throwError(() => ({ status: 500 })));
    velocitySpy.mockReturnValue(throwError(() => ({ status: 500 })));
    effSpy.mockReturnValue(throwError(() => ({ status: 500 })));

    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(toastSpy).toHaveBeenCalledTimes(3);
    const messages = toastSpy.mock.calls.map((call) => call[0]);
    expect(messages).toContain('Failed to load peak hours.');
    expect(messages).toContain('Failed to load table velocity.');
    expect(messages).toContain('Failed to load peak efficiency.');
  });
});
