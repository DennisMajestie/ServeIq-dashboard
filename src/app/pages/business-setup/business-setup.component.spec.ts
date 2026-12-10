import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import {
  BranchesApiService,
  BusinessApiService,
  ENVIRONMENT_CONFIG,
  UserApiService,
} from '@ombria/shared';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { BranchContextService } from '../../core/branch-context.service';
import { canAccessNavItem, NAV_ITEMS } from '../../core/nav.config';
import { ToastService } from '../../core/toast.service';
import { BusinessSetupComponent } from './business-setup.component';

describe('BusinessSetupComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BusinessSetupComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis(branches: any[] = []) {
    const businessApi = TestBed.inject(BusinessApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const usersApi = TestBed.inject(UserApiService);
    vi.spyOn(businessApi, 'getBusiness').mockReturnValue(
      of({
        id: 'biz-1',
        name: 'Bistro',
        type: 'restaurant',
        country: 'FR',
        currency: 'EUR',
      }),
    );
    vi.spyOn(branchesApi, 'list').mockReturnValue(of(branches));
    return { businessApi, branchesApi, usersApi };
  }

  it('hydrates business profile including country and jumps to step 4 if branches exist', () => {
    stubApis([{ id: 'br-1', name: 'Main', businessId: 'biz-1', address: '1 Rd', phoneNumber: '' }]);
    const fixture = TestBed.createComponent(BusinessSetupComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.name()).toBe('Bistro');
    expect(fixture.componentInstance.country()).toBe('FR');
    expect(fixture.componentInstance.currency()).toBe('EUR');
    expect(fixture.componentInstance.step()).toBe(4);
    fixture.destroy();
  });

  it('walks through business save, branch creation, staff invite and dashboard navigation with guards', () => {
    const { businessApi, branchesApi, usersApi } = stubApis([]);
    const branchContext = TestBed.inject(BranchContextService);
    const toasts = TestBed.inject(ToastService);
    const router = TestBed.inject(Router);
    const updateBusiness = vi
      .spyOn(businessApi, 'updateBusiness')
      .mockReturnValue(of({ id: 'biz-1', name: 'Bistro', type: 'cafe', currency: 'GHS' }));
    const createBranch = vi.spyOn(branchesApi, 'create').mockReturnValue(
      of({ id: 'br-9', name: 'Accra Main', businessId: 'biz-1', address: '10 High St', phoneNumber: '' }),
    );
    const createWaiter = vi
      .spyOn(usersApi, 'createWaiter')
      .mockReturnValue(of({ id: 'u-2', fullName: 'Jane', email: 'j@b.com', role: 'waiter' }));
    const syncSpy = vi.spyOn(branchContext, 'syncFromStorage');
    const toastSpy = vi.spyOn(toasts, 'toast');
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(BusinessSetupComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.onCountry('GH');
    expect(comp.currency()).toBe('GHS');
    comp.type.set('cafe');
    comp.savingBusiness.set(true);
    comp.saveBusiness();
    expect(updateBusiness).not.toHaveBeenCalled();

    comp.savingBusiness.set(false);
    comp.saveBusiness();
    expect(updateBusiness).toHaveBeenCalledWith({
      name: 'Bistro',
      type: 'cafe',
      country: 'GH',
      currency: 'GHS',
    });
    expect(comp.step()).toBe(2);

    comp.createBranch();
    expect(toastSpy).toHaveBeenCalledWith('Branch name and address are required', { warn: true });
    expect(createBranch).not.toHaveBeenCalled();

    comp.branchName.set('Accra Main');
    comp.branchAddress.set('10 High St');
    comp.createBranch();
    expect(localStorage.getItem('branchId')).toBe('br-9');
    expect(localStorage.getItem('branchName')).toBe('Accra Main');
    expect(syncSpy).toHaveBeenCalled();
    expect(comp.step()).toBe(3);

    comp.inviteStaff();
    expect(toastSpy).toHaveBeenCalledWith('Staff name and email are required', { warn: true });
    expect(createWaiter).not.toHaveBeenCalled();

    comp.staffName.set('Jane');
    comp.staffEmail.set('j@b.com');
    comp.inviteStaff();
    expect(createWaiter).toHaveBeenCalledWith({
      fullName: 'Jane',
      email: 'j@b.com',
      role: 'waiter',
      branchId: 'br-9',
    });
    expect(comp.step()).toBe(4);

    comp.goToDashboard();
    expect(navSpy).toHaveBeenCalledWith(['/dashboard']);
    fixture.destroy();
  });

  it('surfaces generic error toasts on mutation failures and matches setup nav role visibility', () => {
    const { businessApi } = stubApis([]);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');
    vi.spyOn(businessApi, 'updateBusiness').mockReturnValue(throwError(() => ({})));

    const fixture = TestBed.createComponent(BusinessSetupComponent);
    fixture.detectChanges();
    fixture.componentInstance.saveBusiness();
    expect(toastSpy).toHaveBeenCalledWith('Failed to save business settings', { warn: true });

    const setupNav = NAV_ITEMS.find((item) => item.id === 'setup')!;
    expect(setupNav.migrated).toBe(true);
    expect(canAccessNavItem(setupNav, { role: 'owner', hasPermission: () => true })).toBe(true);
    expect(canAccessNavItem(setupNav, { role: 'super_admin', hasPermission: () => true })).toBe(
      false,
    );
    expect(
      canAccessNavItem(setupNav, {
        role: 'waiter',
        hasPermission: (p) => p === 'view_business_setup',
      }),
    ).toBe(true);
    expect(canAccessNavItem(setupNav, { role: 'waiter', hasPermission: () => false })).toBe(false);
    fixture.destroy();
  });

  it('surfaces failed business and branch loads with the server message (#55)', () => {
    const { businessApi, branchesApi } = stubApis([]);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    vi.spyOn(businessApi, 'getBusiness').mockReturnValue(
      throwError(() => ({ serverMessage: 'Business not found' })),
    );
    vi.spyOn(branchesApi, 'list').mockReturnValue(
      throwError(() => ({ serverMessage: 'Branch service unavailable' })),
    );

    const fixture = TestBed.createComponent(BusinessSetupComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Business not found', { warn: true });
    expect(toastSpy).toHaveBeenCalledWith('Branch service unavailable', { warn: true });
    expect(fixture.componentInstance.step()).toBe(1);
    fixture.destroy();
  });

  it('tells the user a business name is required instead of returning silently (#55)', () => {
    const { businessApi } = stubApis([]);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const updateBusiness = vi.spyOn(businessApi, 'updateBusiness');
    const fixture = TestBed.createComponent(BusinessSetupComponent);
    fixture.detectChanges();

    fixture.componentInstance.name.set('   ');
    fixture.componentInstance.saveBusiness();

    expect(updateBusiness).not.toHaveBeenCalled();
    expect(toastSpy).toHaveBeenCalledWith('Business name is required', { warn: true });
    expect(fixture.componentInstance.step()).toBe(1);
    fixture.destroy();
  });

  it('shows the server message when save, branch create or invite fail (#55)', () => {
    const { businessApi, branchesApi, usersApi } = stubApis([]);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    vi.spyOn(businessApi, 'updateBusiness').mockReturnValue(
      throwError(() => ({ serverMessage: 'Name already taken' })),
    );
    vi.spyOn(branchesApi, 'create').mockReturnValue(
      throwError(() => ({ serverMessage: 'Branch limit reached for this plan' })),
    );
    vi.spyOn(usersApi, 'createWaiter').mockReturnValue(
      throwError(() => ({ serverMessage: 'Email already in use' })),
    );
    const fixture = TestBed.createComponent(BusinessSetupComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.saveBusiness();
    expect(toastSpy).toHaveBeenCalledWith('Name already taken', { warn: true });
    expect(comp.savingBusiness()).toBe(false);

    comp.branchName.set('Main');
    comp.branchAddress.set('1 Rd');
    comp.createBranch();
    expect(toastSpy).toHaveBeenCalledWith('Branch limit reached for this plan', { warn: true });
    expect(comp.savingBranch()).toBe(false);

    localStorage.setItem('branchId', 'br-1');
    comp.staffName.set('Jane');
    comp.staffEmail.set('j@b.com');
    comp.inviteStaff();
    expect(toastSpy).toHaveBeenCalledWith('Email already in use', { warn: true });
    expect(comp.invitingStaff()).toBe(false);
    fixture.destroy();
  });
});
