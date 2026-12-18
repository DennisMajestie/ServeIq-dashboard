import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionService } from './permission.service';
import { superAdminGuard } from './super-admin.guard';

describe('superAdminGuard', () => {
  const snapshot = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  let isSuperAdmin: ReturnType<typeof vi.fn<() => boolean>>;

  const runGuard = () =>
    TestBed.runInInjectionContext(
      () => firstValueFrom(superAdminGuard(snapshot, state) as Observable<GuardResult>),
    );

  beforeEach(() => {
    isSuperAdmin = vi.fn(() => true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PermissionService,
          useValue: {
            loadPermissions: () => of({ permissions: [] }),
            isSuperAdmin,
          },
        },
      ],
    });
  });

  it('allows a super admin', async () => {
    await expect(runGuard()).resolves.toBe(true);
    expect(isSuperAdmin).toHaveBeenCalled();
  });

  it('redirects owners and managers to the dashboard', async () => {
    isSuperAdmin.mockReturnValue(false);
    const router = TestBed.inject(Router);

    await expect(runGuard()).resolves.toEqual(router.parseUrl('/dashboard'));
  });
});
