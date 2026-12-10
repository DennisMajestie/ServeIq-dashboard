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
  Branch,
  BranchesApiService,
  DashboardStats,
  ENVIRONMENT_CONFIG,
  ReportsApiService,
  SalesEntry,
} from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { BranchAnalyticsComponent } from './branch-analytics.component';

describe('BranchAnalyticsComponent', () => {
  const sampleBranches: Branch[] = [
    {
      id: 'br-1',
      businessId: 'biz-1',
      name: 'Victoria Island',
      address: '10 Adeola Odeku',
      phoneNumber: '+2348011111111',
    },
    {
      id: 'br-2',
      businessId: 'biz-1',
      name: 'Lekki Phase 1',
      address: '22 Admiralty Way',
      phoneNumber: '+2348022222222',
    },
  ];

  const sampleStats: DashboardStats = {
    realTimeSales: 500000,
    activeTables: 5,
    totalTables: 10,
    openTabs: 3,
    dailyRevenue: 500000,
    todayTabsCount: 4,
    waiterPerformance: [],
    recentOrders: [],
  };

  const sampleSales: SalesEntry[] = [
    { date: '2026-03-01', revenueKobo: 500000, orderCount: 4, paymentMethod: 'card' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BranchAnalyticsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('keeps exact branch params (peakHours/velocity scoped, stats/sales unscoped), charts trends, and exports CSV', async () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const reportsApi = TestBed.inject(ReportsApiService);

    vi.spyOn(branchesApi, 'list').mockReturnValue(of(sampleBranches));
    const statsSpy = vi.spyOn(branchesApi, 'getStats').mockReturnValue(of(sampleStats));
    const salesSpy = vi.spyOn(reportsApi, 'getSales').mockReturnValue(of(sampleSales));
    const peakSpy = vi
      .spyOn(reportsApi, 'getPeakHours')
      .mockReturnValue(of([{ hour: 12, orderCount: 3, revenueKobo: 200000 }]));
    const velocitySpy = vi.spyOn(reportsApi, 'getTableVelocity').mockImplementation((branchId) =>
      of([
        {
          tableId: 't-1',
          tableNumber: '1',
          avgDurationMinutes: branchId === 'br-1' ? 35 : 50,
          totalCovers: 12,
        },
      ]),
    );

    const fixture = TestBed.createComponent(BranchAnalyticsComponent);
    fixture.detectChanges();

    const df = fixture.componentInstance.dateFrom();
    const dt = fixture.componentInstance.dateTo();
    expect(statsSpy).toHaveBeenCalledTimes(2);
    expect(salesSpy).toHaveBeenCalledWith(df, dt);
    expect(peakSpy).toHaveBeenCalledWith('br-1', df, dt);
    expect(peakSpy).toHaveBeenCalledWith('br-2', df, dt);
    expect(velocitySpy).toHaveBeenCalledWith('br-1', df, dt);
    expect(velocitySpy).toHaveBeenCalledWith('br-2', df, dt);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Victoria Island');
    expect(text).toContain('Lekki Phase 1');
    expect(text).toContain('10,000.00');
    expect(text).toContain('35 min');
    expect(fixture.nativeElement.querySelector('app-ui-chart canvas')).toBeTruthy();

    let capturedBlob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj) => {
      capturedBlob = obj as Blob;
      return 'blob:ba';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    fixture.componentInstance.exportComparison();
    const csvText = await capturedBlob!.text();
    expect(csvText).toContain(
      'Branch,Revenue,Orders,Avg Ticket,Table Turnover (min),Active Tables,Open Tabs',
    );
    expect(csvText).toContain('Victoria Island');
    expect(csvText).toContain('5,000.00');

    vi.restoreAllMocks();
  });

  it('handles branch list errors gracefully and enforces view_branch_analytics guard', async () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(branchesApi, 'list').mockReturnValue(throwError(() => new Error('500')));

    const fixture = TestBed.createComponent(BranchAnalyticsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoading()).toBe(false);
    expect(fixture.componentInstance.branchKPIs()).toEqual([]);

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_branch_analytics');
    const guard = permissionGuard('view_branch_analytics');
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

  it('labels business-wide figures and reports failed parts per branch (#22)', () => {
    const reportsApi = TestBed.inject(ReportsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    vi.spyOn(branchesApi, 'list').mockReturnValue(of(sampleBranches));
    vi.spyOn(branchesApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(reportsApi, 'getSales').mockReturnValue(of(sampleSales));
    vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(of([]));
    vi.spyOn(reportsApi, 'getTableVelocity').mockImplementation((branchId) =>
      branchId === 'br-2' ? throwError(() => ({ serverMessage: 'Velocity down' })) : of([]),
    );

    const fixture = TestBed.createComponent(BranchAnalyticsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.failedParts()).toEqual(['table turnover (Lekki Phase 1)']);
    expect(toast).toHaveBeenCalledWith('Velocity down', { warn: true });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('business-wide totals');
    expect(text).toContain('Only table turnover is measured');
  });
});
