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
import { AdminApiService, AdminRevenue, AdminStats, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { ToastService } from '../../../core/toast.service';
import { RevenueAnalyticsComponent } from './revenue-analytics.component';

describe('RevenueAnalyticsComponent', () => {
  const sampleStats: AdminStats = {
    totalBusinesses: 25,
    activeBusinesses: 20,
    subscriptionActive: 14,
    subscriptionTrialing: 4,
    subscriptionPastDue: 2,
    subscriptionExpired: 3,
    subscriptionCanceled: 2,
    totalBranches: 30,
    totalRevenueKobo: 45000000,
    newBusinessesThisMonth: 5,
    subscriptionBreakdown: [
      { plan: 'pro', count: 12 },
      { plan: 'starter', count: 8 },
    ],
    recentBusinesses: [
      {
        id: 'biz-1',
        name: 'Bistro One',
        slug: 'bistro-one',
        type: 'restaurant',
        email: 'owner@bistro.ng',
        is_active: true,
        subscription_plan: 'pro',
        created_at: '2026-03-01T10:00:00Z',
      },
    ],
  };

  const sampleRevenue: AdminRevenue = {
    mrr: { NGN: 3500000, USD: 25000 },
    recurringSubscribers: 16,
    monthlyRevenue: [
      { month: '2026-02', revenueKobo: 12000000 },
      { month: '2026-03', revenueKobo: 15000000 },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RevenueAnalyticsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('loads stats and 12-month revenue, renders money via <app-money>, and renders charts', () => {
    const adminApi = TestBed.inject(AdminApiService);
    const statsSpy = vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    const revSpy = vi.spyOn(adminApi, 'getRevenue').mockReturnValue(of(sampleRevenue));

    const fixture = TestBed.createComponent(RevenueAnalyticsComponent);
    fixture.detectChanges();

    expect(statsSpy).toHaveBeenCalledTimes(1);
    expect(revSpy).toHaveBeenCalledWith(12);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('450,000.00');
    expect(text).toContain('35,000.00');
    expect(text).toContain('250.00');
    expect(text).toContain('Bistro One');
    expect(fixture.nativeElement.querySelectorAll('app-ui-chart canvas').length).toBe(2);
  });

  it('surfaces stats error via ToastService and enforces superAdminGuard', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(adminApi, 'getStats').mockReturnValue(throwError(() => new Error('Stats error')));
    vi.spyOn(adminApi, 'getRevenue').mockReturnValue(of(sampleRevenue));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(RevenueAnalyticsComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Stats error', { warn: true });

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'isSuperAdmin').mockReturnValue(true);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          superAdminGuard(
            {} as ActivatedRouteSnapshot,
            {} as RouterStateSnapshot,
          ) as Observable<GuardResult>,
        ),
      ),
    ).toBe(true);

    vi.spyOn(permissions, 'isSuperAdmin').mockReturnValue(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          superAdminGuard(
            {} as ActivatedRouteSnapshot,
            {} as RouterStateSnapshot,
          ) as Observable<GuardResult>,
        ),
      ),
    ).toEqual(router.parseUrl('/dashboard'));
  });

  it('surfaces revenue load errors with the backend message (#23)', () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toasts = TestBed.inject(ToastService);
    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'getRevenue').mockReturnValue(
      throwError(() => ({ serverMessage: 'Revenue unavailable' })),
    );
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(RevenueAnalyticsComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Revenue unavailable', { warn: true });
    expect(fixture.componentInstance.isRevenueLoading()).toBe(false);
  });
});
