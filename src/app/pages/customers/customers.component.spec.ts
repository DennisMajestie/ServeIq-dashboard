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
import {
  BranchesApiService,
  Customer,
  CustomerSource,
  CustomerStatus,
  CustomersApiService,
  ENVIRONMENT_CONFIG,
} from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { CustomersComponent } from './customers.component';

describe('CustomersComponent', () => {
  let tick: () => void;

  const sampleCustomer: Customer = {
    id: 'c-1',
    businessId: 'b-1',
    originBranchId: 'br-1',
    fullName: 'Ada Okafor',
    phoneNumber: '+2348012345678',
    phoneLast4: '5678',
    customerCode: 'CU-1',
    referralCode: 'REF-1',
    status: CustomerStatus.ACTIVE,
    source: CustomerSource.QR,
    totalVisits: 3,
    totalSpendKobo: 10000,
    pointsBalance: 25,
    availableRewards: 1,
    registeredAt: '2026-01-01T00:00:00Z',
    createdAt: '2026-01-01T00:00:00Z',
  };

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('branchId', 'br-1');

    await TestBed.configureTestingModule({
      imports: [CustomersComponent],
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

  it('loads branch-scoped customers, sends search/status/page params, renders money, and navigates to profile', async () => {
    const api = TestBed.inject(CustomersApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(permissions, 'hasPermission').mockReturnValue(true);
    vi.spyOn(branchesApi, 'list').mockReturnValue(of([]));
    const listSpy = vi.spyOn(api, 'list').mockReturnValue(
      of({
        data: [sampleCustomer],
        meta: { total: 40, page: 1, limit: 20, totalPages: 2 },
      }),
    );
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(CustomersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 20, branchId: 'br-1' }),
    );
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Ada Okafor');
    expect(host.textContent).toContain('100.00');

    fixture.componentInstance.onSearchValue('Ada');
    fixture.componentInstance.onStatusValue('active');
    expect(listSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, limit: 20, search: 'Ada', status: 'active' }),
    );

    fixture.componentInstance.changePage(1);
    await fixture.whenStable();
    expect(fixture.componentInstance.page()).toBe(2);
    expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));

    fixture.componentInstance.openProfile(sampleCustomer);
    expect(navSpy).toHaveBeenCalledWith(['/customers', 'c-1']);
  });

  it('registers customer via CDK dialog with double-submit guard and hides button without manage_customers', async () => {
    const api = TestBed.inject(CustomersApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const permissions = TestBed.inject(PermissionService);
    const create$ = new Subject<never>();

    vi.spyOn(branchesApi, 'list').mockReturnValue(of([]));
    vi.spyOn(api, 'list').mockReturnValue(
      of({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } }),
    );
    const createSpy = vi.spyOn(api, 'create').mockReturnValue(create$);
    const permSpy = vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);

    const fixture = TestBed.createComponent(CustomersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Register Customer');

    permSpy.mockReturnValue(true);
    fixture.componentInstance.register();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    const btn = dialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    btn?.click();
    tick();
    expect(dialog?.textContent).toContain('Name and phone are required');
    expect(createSpy).not.toHaveBeenCalled();

    const nameEl = dialog?.querySelector<HTMLInputElement>('#cw-name input');
    const phoneEl = dialog?.querySelector<HTMLInputElement>('#cw-phone input');
    if (nameEl && phoneEl) {
      nameEl.value = 'Chidi Nwosu';
      nameEl.dispatchEvent(new Event('input', { bubbles: true }));
      phoneEl.value = '+2348099999999';
      phoneEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    btn?.click();
    btn?.click();
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith({
      fullName: 'Chidi Nwosu',
      phoneNumber: '+2348099999999',
      email: undefined,
      marketingConsent: false,
    });
  });

  it('surfaces load error via toast and enforces view_customers guard', async () => {
    const api = TestBed.inject(CustomersApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(branchesApi, 'list').mockReturnValue(of([]));
    vi.spyOn(api, 'list').mockReturnValue(throwError(() => ({ serverMessage: 'Load failed' })));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(CustomersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(toastSpy).toHaveBeenCalledWith('Load failed', { warn: true });

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_customers');
    const guard = permissionGuard('view_customers');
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

  it('surfaces a toast when the branches list fails to load', async () => {
    const api = TestBed.inject(CustomersApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const toasts = TestBed.inject(ToastService);

    vi.spyOn(branchesApi, 'list').mockReturnValue(throwError(() => ({ status: 500 })));
    vi.spyOn(api, 'list').mockReturnValue(
      of({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } }),
    );
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(CustomersComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(toastSpy.mock.calls.map((call) => call[0])).toContain('Failed to load branches');
  });
});
