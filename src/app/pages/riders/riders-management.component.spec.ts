import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { BranchesApiService, ENVIRONMENT_CONFIG, Rider, RidersApiService } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { RidersManagementComponent } from './riders-management.component';

describe('RidersManagementComponent', () => {
  let tick: () => void;

  const sampleRider: Rider = {
    id: 'r-1',
    userId: 'u-1',
    branchId: 'br-1',
    businessId: 'biz-1',
    isOnline: true,
    vehicle: 'Motorcycle',
    avatarUrl: null,
    fullName: 'Tunde Okafor',
    email: 'tunde@serveiq.io',
    phone: '08012345678',
    isActive: true,
    createdAt: '2026-02-01T00:00:00Z',
  };

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('branchId', 'br-1');

    await TestBed.configureTestingModule({
      imports: [RidersManagementComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
    tick = () => TestBed.inject(ApplicationRef).tick();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
    localStorage.clear();
  });

  it('loads branch-scoped riders, filters by search, toggles online, creates with double-submit guard, and deletes', async () => {
    const ridersApi = TestBed.inject(RidersApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const dialogs = TestBed.inject(DialogService);
    const create$ = new Subject<Rider>();

    vi.spyOn(branchesApi, 'list').mockReturnValue(
      of([
        {
          id: 'br-1',
          businessId: 'biz-1',
          name: 'Victoria Island',
          address: '1',
          phoneNumber: '1',
        },
      ]),
    );
    const listSpy = vi.spyOn(ridersApi, 'list').mockReturnValue(of([sampleRider]));
    const createSpy = vi.spyOn(ridersApi, 'create').mockReturnValue(create$);
    const updateSpy = vi
      .spyOn(ridersApi, 'update')
      .mockReturnValue(of({ ...sampleRider, isOnline: false }));
    const removeSpy = vi.spyOn(ridersApi, 'remove').mockReturnValue(of({ success: true }));

    const fixture = TestBed.createComponent(RidersManagementComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(listSpy).toHaveBeenCalledWith('br-1');
    expect(fixture.componentInstance.onlineCount()).toBe(1);
    expect(fixture.componentInstance.branchName('br-1')).toBe('Victoria Island');

    // Search filter
    fixture.componentInstance.searchQuery.set('nope');
    expect(fixture.componentInstance.filteredRiders().length).toBe(0);
    fixture.componentInstance.searchQuery.set('tunde');
    expect(fixture.componentInstance.filteredRiders().length).toBe(1);

    // Toggle online
    fixture.componentInstance.toggleOnline(sampleRider);
    expect(updateSpy).toHaveBeenCalledWith('r-1', { isOnline: false });

    // Open Add Rider dialog & test double-submit guard
    fixture.componentInstance.openAddModal();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    const submitBtn = dialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    submitBtn?.click();
    tick();
    expect(dialog?.textContent).toContain('Full name, email, password and branch are required.');
    expect(createSpy).not.toHaveBeenCalled();

    const setInput = (selector: string, val: string) => {
      const el = dialog?.querySelector<HTMLInputElement>(selector);
      if (el) {
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    setInput('#rider-name input', 'Bola Bello');
    setInput('#rider-email input', 'bola@serveiq.io');
    setInput('#rider-password input', 'pass123');
    tick();

    submitBtn?.click();
    submitBtn?.click();
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Bola Bello',
        email: 'bola@serveiq.io',
        password: 'pass123',
        branchId: 'br-1',
      }),
    );

    create$.next({ ...sampleRider, id: 'r-2', fullName: 'Bola Bello' });
    create$.complete();
    tick();

    // Delete rider
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.deleteRider(sampleRider);
    expect(removeSpy).toHaveBeenCalledWith('r-1');
  });

  it('surfaces update errors and enforces manage_riders permission guard', async () => {
    const ridersApi = TestBed.inject(RidersApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const toasts = TestBed.inject(ToastService);
    vi.spyOn(branchesApi, 'list').mockReturnValue(of([]));
    vi.spyOn(ridersApi, 'list').mockReturnValue(of([sampleRider]));
    vi.spyOn(ridersApi, 'update').mockReturnValue(throwError(() => ({ serverMessage: 'Locked' })));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(RidersManagementComponent);
    fixture.detectChanges();
    fixture.componentInstance.toggleOnline(sampleRider);
    expect(toastSpy).toHaveBeenCalledWith('Locked', { warn: true });

    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'manage_riders');
    const guard = permissionGuard('manage_riders');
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

  it('surfaces load errors and blocks a concurrent toggle for the same rider', async () => {
    const ridersApi = TestBed.inject(RidersApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    // Surface the branches + riders load errors instead of swallowing them.
    vi.spyOn(branchesApi, 'list').mockReturnValue(throwError(() => ({ status: 500 })));
    vi.spyOn(ridersApi, 'list').mockReturnValue(throwError(() => ({ status: 500 })));

    const fixture = TestBed.createComponent(RidersManagementComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const messages = toastSpy.mock.calls.map((call) => call[0]);
    expect(messages).toContain('Failed to load branches');
    expect(messages).toContain('Failed to load riders');

    // A second toggle for the same rider while one is in flight is ignored.
    toastSpy.mockClear();
    const update$ = new Subject<Rider>();
    const updateSpy = vi.spyOn(ridersApi, 'update').mockReturnValue(update$);
    const cmp = fixture.componentInstance;
    cmp.toggleOnline(sampleRider);
    cmp.toggleOnline(sampleRider);
    expect(updateSpy).toHaveBeenCalledTimes(1);

    update$.next({ ...sampleRider, isOnline: false });
    update$.complete();
    await fixture.whenStable();

    // Once the first toggle settles, a further toggle is allowed again.
    cmp.toggleOnline(sampleRider);
    expect(updateSpy).toHaveBeenCalledTimes(2);
  });
});
