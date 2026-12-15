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
import { AdminApiService, AdminBusiness, AdminStats, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { getNavItemsForContext } from '../../../core/nav.config';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { ToastService } from '../../../core/toast.service';
import { AdminDashboardComponent } from './admin-dashboard.component';

describe('AdminDashboardComponent', () => {
  const sampleStats: AdminStats = {
    totalBusinesses: 24,
    activeBusinesses: 21,
    totalBranches: 42,
    subscriptionBreakdown: [
      { plan: 'free_trial', count: 1 },
      { plan: 'Pro', count: 3 },
    ],
  };

  const sampleBusinesses: AdminBusiness[] = [
    {
      id: 'b-1',
      name: 'Lagoon Kitchen',
      slug: 'lagoon-kitchen',
      email: 'ops@lagoon.ng',
      type: 'restaurant',
      currency: 'NGN',
      subscription_plan: 'Pro',
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      isActive: true,
      branches: [{ id: 'br-1', name: 'Victoria Island' }],
    },
    {
      id: 'b-2',
      name: 'Bistro Nine',
      slug: 'bistro-nine',
      email: 'ops@bistronine.ng',
      type: 'bar',
      currency: 'NGN',
      subscription_plan: 'Starter',
      is_active: false,
      created_at: '2026-01-02T00:00:00Z',
      isActive: false,
      branches: [],
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
    const adminApi = TestBed.inject(AdminApiService);
    vi.spyOn(adminApi, 'listWebhookEvents').mockReturnValue(
      of([
        {
          id: 'e-1',
          provider: 'checkout-opay',
          amountKobo: 150000,
          signatureStatus: 'verified',
          outcome: 'settled',
          httpStatus: 200,
          createdAt: '2026-12-14T10:00:00Z',
        },
      ]),
    );
    vi.spyOn(adminApi, 'getSystemHealth').mockReturnValue(
      of({
        status: 'healthy',
        timestamp: '2026-12-14T10:00:00Z',
        database: { connected: true, latencyMs: 7 },
        syncQueue: { failed: 2 },
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows only real figures: stats, plans, payment notifications and health', () => {
    const adminApi = TestBed.inject(AdminApiService);
    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    const list = vi
      .spyOn(adminApi, 'listBusinesses')
      .mockReturnValue(of({ data: sampleBusinesses, total: 24 }));

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();

    expect(list).toHaveBeenCalledWith(1, 5);
    expect(fixture.componentInstance.plans()).toEqual([
      { name: 'Pro', count: 3, percent: 75 },
      { name: 'Free trial', count: 1, percent: 25 },
    ]);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    for (const real of ['24', '21', '42', 'Lagoon Kitchen', 'OPay online payment', 'Bill paid'])
      expect(text).toContain(real);
    expect(text).toContain('Healthy');
    expect(text).toContain('7 ms');
    for (const fake of ['99.98%', '124ms', '40% / 45% / 15%', '92.4k', 'LIVE MONITOR'])
      expect(text).not.toContain(fake);
  });

  it('says so when payment notifications or health cannot load', () => {
    const adminApi = TestBed.inject(AdminApiService);
    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listBusinesses').mockReturnValue(of({ data: [] }));
    vi.spyOn(adminApi, 'listWebhookEvents').mockReturnValue(
      throwError(() => ({ serverMessage: 'Notifications down' })),
    );
    vi.spyOn(adminApi, 'getSystemHealth').mockReturnValue(
      throwError(() => ({ serverMessage: 'Health down' })),
    );
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Notifications down');
    expect(text).toContain('Health down');
  });

  it('handles business list errors without getting stuck loading and restricts route/nav to super_admin', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listBusinesses').mockReturnValue(throwError(() => new Error('500')));

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.recentBusinesses()).toEqual([]);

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
    ).toEqual(router.createUrlTree(['/dashboard']));

    const ownerNav = getNavItemsForContext({
      role: 'owner',
      hasPermission: () => true,
    });
    expect(ownerNav.some((i) => i.id === 'admin-dashboard')).toBe(false);

    const adminNav = getNavItemsForContext({
      role: 'super_admin',
      hasPermission: () => true,
    });
    expect(adminNav.some((i) => i.id === 'admin-dashboard')).toBe(true);
  });

  it('toasts backend messages when stats or the business list fail to load (#60)', () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    vi.spyOn(adminApi, 'getStats').mockReturnValue(
      throwError(() => ({ serverMessage: 'Stats down' })),
    );
    vi.spyOn(adminApi, 'listBusinesses').mockReturnValue(
      throwError(() => ({ serverMessage: 'Businesses down' })),
    );

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Stats down', { warn: true });
    expect(toastSpy).toHaveBeenCalledWith('Businesses down', { warn: true });
    expect(fixture.componentInstance.loading()).toBe(false);
    fixture.destroy();
  });
});
