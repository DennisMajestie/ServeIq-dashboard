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
import { BranchKPI, BranchesApiService, BusinessKPIs, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { BranchAnalyticsComponent } from './branch-analytics.component';

describe('BranchAnalyticsComponent', () => {
  const kpi = (over: Partial<BranchKPI>): BranchKPI => ({
    branchId: 'br-1',
    branchName: 'Victoria Island',
    totalRevenue: 500000,
    totalOrders: 4,
    avgTicket: 125000,
    tableVelocity: 35,
    activeTables: 5,
    openTabs: 3,
    rank: 1,
    ...over,
  });
  // The quieter branch comes first, so the page has to do the ranking.
  const sampleKpis = {
    branchComparison: [
      kpi({ branchId: 'br-2', branchName: 'Lekki Phase 1', totalRevenue: 200000, totalOrders: 1 }),
      kpi({}),
    ],
    trends: [
      {
        date: '2026-03-01',
        branches: [
          { branchId: 'br-1', revenue: 500000 },
          { branchId: 'br-2', revenue: 200000 },
        ],
      },
    ],
  } as unknown as BusinessKPIs;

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

  it("shows each branch's own sales, adds them up once, and exports them", async () => {
    const kpisSpy = vi
      .spyOn(TestBed.inject(BranchesApiService), 'getBusinessKPIs')
      .mockReturnValue(of(sampleKpis));

    const fixture = TestBed.createComponent(BranchAnalyticsComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    expect(kpisSpy).toHaveBeenCalledWith(page.dateFrom(), page.dateTo());
    expect(page.branchKPIs().map((k) => [k.branchId, k.totalRevenue, k.rank])).toEqual([
      ['br-1', 500000, 1],
      ['br-2', 200000, 2],
    ]);
    expect(page.totalRevenueAll()).toBe(700000);
    expect(page.trendDatasets().map((d) => d.data)).toEqual([[5000], [2000]]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('7,000.00');
    expect(text).toContain('Lekki Phase 1');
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
      'Branch,Sales,Paid bills,Average bill,Minutes per table,Tables in use now,Open tabs now',
    );
    expect(csvText).toContain('Victoria Island');
    expect(csvText).toContain('5,000.00');

    vi.restoreAllMocks();
  });

  it('says when the figures could not load, and enforces view_branch_analytics guard', async () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(branchesApi, 'getBusinessKPIs').mockReturnValue(
      throwError(() => ({ serverMessage: 'Figures are down' })),
    );

    const fixture = TestBed.createComponent(BranchAnalyticsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoading()).toBe(false);
    expect(fixture.componentInstance.branchKPIs()).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Figures are down');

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

  it('ignores a slow answer for dates that are no longer selected', () => {
    const first$ = new Subject<BusinessKPIs>();
    const second$ = new Subject<BusinessKPIs>();
    vi.spyOn(TestBed.inject(BranchesApiService), 'getBusinessKPIs')
      .mockReturnValueOnce(first$)
      .mockReturnValueOnce(second$);
    const fixture = TestBed.createComponent(BranchAnalyticsComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.setRange('weekly');

    second$.next({ ...sampleKpis, branchComparison: [kpi({})] });
    first$.next(sampleKpis);
    expect(page.branchKPIs()).toHaveLength(1);
  });
});
