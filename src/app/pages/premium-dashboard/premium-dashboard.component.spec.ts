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
  DashboardStats,
  ENVIRONMENT_CONFIG,
  PeakHoursEntry,
  ReportsApiService,
  Shift,
  ShiftsApiService,
  Tab,
  TabsApiService,
} from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { getNavItemsForContext } from '../../core/nav.config';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { PremiumDashboardComponent } from './premium-dashboard.component';

describe('PremiumDashboardComponent', () => {
  const sampleStats: DashboardStats = {
    realTimeSales: 450000,
    activeTables: 4,
    totalTables: 10,
    openTabs: 2,
    dailyRevenue: 450000,
    todayTabsCount: 6,
    waiterPerformance: [
      {
        waiter: { id: 'w-1', fullName: 'Ada Obi', email: 'ada@bistro.ng' },
        tabsCount: 4,
        revenueKobo: 250000,
      },
      {
        waiter: { id: 'w-2', fullName: 'Bola Taiwo', email: 'bola@bistro.ng' },
        tabsCount: 2,
        revenueKobo: 200000,
      },
    ],
    recentOrders: [],
  };

  const samplePeakHours: PeakHoursEntry[] = [
    { hour: 12, orderCount: 4, revenueKobo: 200000 },
    { hour: 19, orderCount: 8, revenueKobo: 500000 },
  ];

  const sampleEfficiency = [{ hour: 19, totalCovers: 12, avgDurationMinutes: 30 }];

  const sampleTabs: Tab[] = [
    {
      id: 'tab-12345678',
      branchId: 'br-1',
      tableId: 'tbl-9999',
      partySize: 2,
      waiterId: 'w-1',
      status: 'paid',
      openedAt: new Date('2026-03-01T12:00:00Z'),
      closedAt: new Date('2026-03-01T13:00:00Z'),
      orderItems: [
        {
          id: 'oi-1',
          tabId: 'tab-12345678',
          menuItemId: 'm-1',
          menuItemName: 'Jollof Rice',
          quantity: 2,
          priceKobo: 125000,
        },
      ],
    },
  ];

  const sampleShift: Shift = {
    id: 'sh-1',
    branchId: 'br-1',
    assignedStaffIds: [],
    status: 'open',
    shiftType: 'morning',
    scheduledStartTime: '08:00',
    scheduledEndTime: '16:00',
    startingCashKobo: 0,
    openedAt: new Date('2026-03-01T09:15:00Z'),
    createdAt: new Date('2026-03-01T09:15:00Z'),
    updatedAt: new Date('2026-03-01T09:15:00Z'),
  };

  beforeEach(async () => {
    localStorage.setItem('businessName', 'Ombria Bistro');
    await TestBed.configureTestingModule({
      imports: [PremiumDashboardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.removeItem('businessName');
    vi.restoreAllMocks();
  });

  it('hydrates KPIs, Chart.js datasets, recent events with <app-money>, staff avatars, and open shift badge', () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const reportsApi = TestBed.inject(ReportsApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const shiftsApi = TestBed.inject(ShiftsApiService);

    vi.spyOn(branchesApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(of(samplePeakHours));
    vi.spyOn(reportsApi, 'getPeakEfficiency').mockReturnValue(of(sampleEfficiency));
    vi.spyOn(tabsApi, 'getAllTabsUnpaginated').mockReturnValue(of(sampleTabs));
    vi.spyOn(shiftsApi, 'getCurrent').mockReturnValue(of(sampleShift));

    const fixture = TestBed.createComponent(PremiumDashboardComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.dataUnavailable()).toBe(false);
    expect(comp.totalRevenueKobo()).toBe(450000);
    expect(comp.staffOnline()).toBe(2);
    expect(comp.avgTurnaround()).toBe(30);
    expect(comp.shiftOpen()).toBe(true);
    expect(comp.shiftText()).toContain('Shift open since');
    expect(comp.recentEvents().length).toBe(1);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Ombria Bistro Admin');
    expect(text).toContain('4,500.00');
    expect(text).toContain('2,500.00');
    expect(text).toContain('#TAB-1234');
    expect(fixture.nativeElement.querySelectorAll('app-ui-chart canvas').length).toBe(2);
  });

  it('shows unavailable notice without mock fallback when all endpoints fail and enforces view_premium_dashboard guard', async () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const reportsApi = TestBed.inject(ReportsApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const shiftsApi = TestBed.inject(ShiftsApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(branchesApi, 'getStats').mockReturnValue(throwError(() => new Error('500')));
    vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(throwError(() => new Error('500')));
    vi.spyOn(reportsApi, 'getPeakEfficiency').mockReturnValue(throwError(() => new Error('500')));
    vi.spyOn(tabsApi, 'getAllTabsUnpaginated').mockReturnValue(throwError(() => new Error('500')));
    vi.spyOn(shiftsApi, 'getCurrent').mockReturnValue(throwError(() => new Error('500')));

    const fixture = TestBed.createComponent(PremiumDashboardComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.dataUnavailable()).toBe(true);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('We could not load your figures');
    expect(text).not.toContain('₦1.2M');
    expect(text).not.toContain('#TX_8829');

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation(
      (c) => c === 'view_premium_dashboard',
    );
    const guard = permissionGuard('view_premium_dashboard');
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
        ),
      ),
    ).toBe(true);

    vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
        ),
      ),
    ).toEqual(router.createUrlTree(['/login']));

    // Sidebar excludes inSidebar: false, while non-sidebar context includes it for allowed permission
    const allAllowed = getNavItemsForContext({
      role: 'owner',
      hasPermission: (c) => c === 'view_premium_dashboard',
    });
    expect(allAllowed.some((i) => i.id === 'premium-dashboard')).toBe(true);
  });

  it('keeps partial data on failure and toasts the first backend message once (#63)', () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const reportsApi = TestBed.inject(ReportsApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const shiftsApi = TestBed.inject(ShiftsApiService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    vi.spyOn(branchesApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(
      throwError(() => ({ serverMessage: 'Peak hours down' })),
    );
    vi.spyOn(reportsApi, 'getPeakEfficiency').mockReturnValue(
      throwError(() => ({ serverMessage: 'Efficiency down' })),
    );
    vi.spyOn(tabsApi, 'getAllTabsUnpaginated').mockReturnValue(of(sampleTabs));
    vi.spyOn(shiftsApi, 'getCurrent').mockReturnValue(of(sampleShift));

    const fixture = TestBed.createComponent(PremiumDashboardComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.dataUnavailable()).toBe(false);
    expect(fixture.componentInstance.totalRevenueKobo()).toBe(450000);
    expect(toastSpy).toHaveBeenCalledTimes(1);
    expect(toastSpy).toHaveBeenCalledWith('Peak hours down', { warn: true });
  });

  it('treats a 404 current shift as no open shift without toasting (#63)', () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const reportsApi = TestBed.inject(ReportsApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const shiftsApi = TestBed.inject(ShiftsApiService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    vi.spyOn(branchesApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(of(samplePeakHours));
    vi.spyOn(reportsApi, 'getPeakEfficiency').mockReturnValue(of(sampleEfficiency));
    vi.spyOn(tabsApi, 'getAllTabsUnpaginated').mockReturnValue(of(sampleTabs));
    vi.spyOn(shiftsApi, 'getCurrent').mockReturnValue(
      throwError(() => ({ statusCode: 404, serverMessage: 'No open shift' })),
    );

    const fixture = TestBed.createComponent(PremiumDashboardComponent);
    fixture.detectChanges();

    expect(toastSpy).not.toHaveBeenCalled();
  });

  it('opens the page each button names', () => {
    vi.spyOn(TestBed.inject(BranchesApiService), 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(TestBed.inject(ReportsApiService), 'getPeakHours').mockReturnValue(of([]));
    vi.spyOn(TestBed.inject(ReportsApiService), 'getPeakEfficiency').mockReturnValue(of([]));
    vi.spyOn(TestBed.inject(TabsApiService), 'getAllTabsUnpaginated').mockReturnValue(of([]));
    vi.spyOn(TestBed.inject(ShiftsApiService), 'getCurrent').mockReturnValue(of(sampleShift));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(PremiumDashboardComponent);
    fixture.detectChanges();

    for (const [label, path] of [
      ['New Order', '/tables'],
      ['View all tabs', '/tabs'],
      ['View reports', '/reports'],
    ]) {
      const button = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('app-ui-button'),
      ).find((el) => el.textContent?.includes(label));
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(navigate).toHaveBeenLastCalledWith([path]);
    }
  });
});
