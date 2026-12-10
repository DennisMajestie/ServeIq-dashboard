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
  SalesEntry,
  TopItemEntry,
} from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { AnalyticsComponent } from './analytics.component';

describe('AnalyticsComponent', () => {
  const sampleStats: DashboardStats = {
    realTimeSales: 1250000,
    activeTables: 6,
    totalTables: 12,
    openTabs: 4,
    dailyRevenue: 1250000,
    todayTabsCount: 10,
    waiterPerformance: [
      {
        waiter: { id: 'w-1', fullName: 'Ada Obi', email: 'ada@bistro.ng' },
        tabsCount: 8,
        revenueKobo: 400000,
      },
    ],
    recentOrders: [],
  };

  const sampleSales: SalesEntry[] = [
    { date: '2026-03-01', revenueKobo: 1250000, orderCount: 5, paymentMethod: 'card' },
  ];

  const sampleTopItems: TopItemEntry[] = [
    {
      menuItemId: 'm-1',
      name: 'Jollof Rice',
      category: 'Mains',
      quantitySold: 20,
      revenueKobo: 800000,
    },
    { menuItemId: 'm-2', name: 'Suya', category: 'Grill', quantitySold: 10, revenueKobo: 200000 },
  ];

  const samplePeakHours: PeakHoursEntry[] = [
    { hour: 12, orderCount: 4, revenueKobo: 500000 },
    { hour: 19, orderCount: 9, revenueKobo: 750000 },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalyticsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('loads metrics, renders money via <app-money>, charts peak hours, and exports identical CSV', async () => {
    const reportsApi = TestBed.inject(ReportsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);

    vi.spyOn(branchesApi, 'getStats').mockReturnValue(of(sampleStats));
    const salesSpy = vi.spyOn(reportsApi, 'getSales').mockReturnValue(of(sampleSales));
    const itemsSpy = vi.spyOn(reportsApi, 'getTopItems').mockReturnValue(of(sampleTopItems));
    const peakSpy = vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(of(samplePeakHours));

    const fixture = TestBed.createComponent(AnalyticsComponent);
    fixture.detectChanges();

    const df = fixture.componentInstance.dateFrom();
    const dt = fixture.componentInstance.dateTo();
    expect(salesSpy).toHaveBeenCalledWith(df, dt);
    expect(itemsSpy).toHaveBeenCalledWith(df, dt);
    expect(peakSpy).toHaveBeenCalledWith(undefined, df, dt);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('12,500.00');
    expect(text).toContain('2,500.00');
    expect(text).toContain('Jollof Rice');
    expect(text).toContain('80%');
    expect(text).toContain('Ada Obi');
    expect(fixture.nativeElement.querySelector('app-ui-chart canvas')).toBeTruthy();

    // CSV export check
    let capturedBlob: Blob | undefined;
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation((obj) => {
      capturedBlob = obj as Blob;
      return 'blob:mock';
    });
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    fixture.componentInstance.exportReport();
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock');
    const csvText = await capturedBlob!.text();
    expect(csvText).toBe('Hour,Orders,Revenue (NGN)\n12:00,4,5000.00\n19:00,9,7500.00');

    vi.restoreAllMocks();
  });

  it('shows unavailable state without mock data when calls fail, and enforces view_analytics guard', async () => {
    const reportsApi = TestBed.inject(ReportsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(branchesApi, 'getStats').mockReturnValue(throwError(() => new Error('500')));
    vi.spyOn(reportsApi, 'getSales').mockReturnValue(throwError(() => new Error('500')));
    vi.spyOn(reportsApi, 'getTopItems').mockReturnValue(of([]));
    vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(of([]));

    const fixture = TestBed.createComponent(AnalyticsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.dataUnavailable()).toBe(true);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Unable to load live data');
    expect(text).not.toContain('Sarah Miller');

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_analytics');
    const guard = permissionGuard('view_analytics');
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
  });

  it('names the parts that failed and toasts the backend message (#21)', () => {
    const reportsApi = TestBed.inject(ReportsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    vi.spyOn(branchesApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(reportsApi, 'getSales').mockReturnValue(
      throwError(() => ({ serverMessage: 'Sales unavailable' })),
    );
    vi.spyOn(reportsApi, 'getTopItems').mockReturnValue(of(sampleTopItems));
    vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(of(samplePeakHours));

    const fixture = TestBed.createComponent(AnalyticsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.failedParts()).toEqual(['sales']);
    expect(toast).toHaveBeenCalledWith('Sales unavailable', { warn: true });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Some figures could not be loaded (sales)');
  });
});
