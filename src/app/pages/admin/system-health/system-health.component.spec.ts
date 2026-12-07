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
import { AdminApiService, AdminSystemHealth, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { ToastService } from '../../../core/toast.service';
import { SystemHealthComponent } from './system-health.component';

describe('SystemHealthComponent', () => {
  const sampleHealth: AdminSystemHealth = {
    status: 'healthy',
    timestamp: '2026-03-01T12:00:00Z',
    uptimeSeconds: 90061,
    database: { connected: true, latencyMs: 14 },
    environment: 'production',
    nodeVersion: 'v22.0.0',
    process: { memoryUsedMb: 128, memoryHeapUsedMb: 64, cpuCores: 4 },
    syncQueue: { pending: 2, failed: 0, total: 15 },
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [SystemHealthComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads health status, formats uptime/latency, and polls every 30s without silent error toast', () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toasts = TestBed.inject(ToastService);

    const healthSpy = vi.spyOn(adminApi, 'getSystemHealth').mockReturnValue(of(sampleHealth));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(SystemHealthComponent);
    fixture.detectChanges();

    expect(healthSpy).toHaveBeenCalledTimes(1);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Healthy');
    expect(text).toContain('Connected');
    expect(text).toContain('14 ms');
    expect(text).toContain('1d 1h 1m');
    expect(text).toContain('2 pending');

    // Silent background poll tick should not toast on failure
    healthSpy.mockReturnValue(throwError(() => new Error('timeout')));
    vi.advanceTimersByTime(30000);
    expect(healthSpy).toHaveBeenCalledTimes(2);
    expect(toastSpy).not.toHaveBeenCalled();

    // Manual refresh failure does toast
    fixture.componentInstance.load();
    expect(toastSpy).toHaveBeenCalledWith('timeout', { warn: true });
    fixture.destroy();
  });

  it('enforces superAdminGuard on /admin/system-health', async () => {
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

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
});
