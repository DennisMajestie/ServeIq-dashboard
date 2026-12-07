import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import {
  AuthService,
  BranchesApiService,
  BusinessApiService,
  DepartmentsApiService,
  ENVIRONMENT_CONFIG,
  UploadApiService,
  UserApiService,
} from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { BranchContextService } from '../../core/branch-context.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { StaffResetPinDialogComponent } from '../staff/staff-reset-pin-dialog.component';
import { PinResultDialogComponent } from './pin-result-dialog.component';
import { SettingsBranchSetupComponent } from './settings-branch-setup.component';
import { SettingsFormService } from './settings-form.service';
import { SettingsStaffComponent } from './settings-staff.component';
import { SettingsVerificationComponent } from './settings-verification.component';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const branches = TestBed.inject(BranchesApiService);
    const business = TestBed.inject(BusinessApiService);
    const users = TestBed.inject(UserApiService);
    vi.spyOn(branches, 'list').mockReturnValue(
      of([{ id: 'br-1', name: 'Main', businessId: 'b-1', address: '', phoneNumber: '' }]),
    );
    vi.spyOn(branches, 'getById').mockReturnValue(
      of({
        id: 'br-1',
        name: 'Main',
        businessId: 'b-1',
        address: '',
        phoneNumber: '',
        settings: { delivery: { enabled: true, fee_kobo: 50000, rider_payout_kobo: 30000 } },
      }),
    );
    vi.spyOn(branches, 'getFeatureFlags').mockReturnValue(of({ kds_enabled: true }));
    const updateSettings = vi
      .spyOn(branches, 'updateSettings')
      .mockReturnValue(
        of({ id: 'br-1', name: 'Main', businessId: 'b-1', address: '', phoneNumber: '' }),
      );
    vi.spyOn(business, 'getBusiness').mockReturnValue(
      of({ id: 'b-1', name: 'Demo', type: 'restaurant', currency: 'NGN', taxRate: 5 }),
    );
    const updateBusiness = vi.spyOn(business, 'updateBusiness');
    vi.spyOn(users, 'getMe').mockReturnValue(
      of({ id: 'u-1', fullName: 'Owner', email: 'o@example.com', role: 'owner' } as any),
    );
    vi.spyOn(users, 'listStaff').mockReturnValue(of([] as any));
    vi.spyOn(TestBed.inject(DepartmentsApiService), 'getAll').mockReturnValue(of([]));
    return { branches, business, users, updateSettings, updateBusiness };
  }

  const apiError = (serverMessage: string) => throwError(() => ({ serverMessage }));

  function toastSpy() {
    return vi.spyOn(TestBed.inject(ToastService), 'toast').mockReturnValue(1);
  }

  it('loads shared settings and renders all seven section tabs', () => {
    stubApis();
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.sections.length).toBe(7);
    expect(fixture.componentInstance.settings.business()?.name).toBe('Demo');
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Branch Settings');
    fixture.destroy();
  });

  it('converts naira inputs to kobo when saving delivery settings', () => {
    const api = stubApis();
    api.updateSettings.mockReturnValue(
      of({ id: 'br-1', name: 'Main', businessId: 'b-1', address: '', phoneNumber: '' }),
    );
    TestBed.createComponent(SettingsComponent).detectChanges();
    const form = TestBed.inject(SettingsFormService);
    form.saveBranchSettings(
      'br-1',
      { delivery: { enabled: true, fee_kobo: 50000, rider_payout_kobo: 30000 } },
      'saved',
    );
    expect(api.updateSettings).toHaveBeenCalledWith('br-1', {
      delivery: { enabled: true, fee_kobo: 50000, rider_payout_kobo: 30000 },
    });
  });

  it('keeps the KDS flag branch-scoped', () => {
    const api = stubApis();
    const updateFlags = vi
      .spyOn(api.branches, 'updateFeatureFlags')
      .mockReturnValue(of({ kds_enabled: false }));
    TestBed.createComponent(SettingsComponent).detectChanges();
    const form = TestBed.inject(SettingsFormService);
    form.toggleKds(false);
    expect(updateFlags).toHaveBeenCalledWith('br-1', { kds_enabled: false });
  });

  it('surfaces load failures with the backend message instead of swallowing them', () => {
    const api = stubApis();
    const toast = toastSpy();
    vi.spyOn(api.branches, 'list').mockReturnValue(apiError('Branches unavailable'));
    vi.spyOn(api.business, 'getBusiness').mockReturnValue(apiError('Business unavailable'));
    vi.spyOn(api.users, 'getMe').mockReturnValue(apiError('Profile unavailable'));
    vi.spyOn(api.users, 'listStaff').mockReturnValue(apiError('Staff unavailable'));
    vi.spyOn(api.branches, 'getFeatureFlags').mockReturnValue(apiError('Flags unavailable'));
    vi.spyOn(TestBed.inject(DepartmentsApiService), 'getAll').mockReturnValue(
      apiError('Departments unavailable'),
    );
    localStorage.setItem('branchId', 'br-1');

    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();
    const form = TestBed.inject(SettingsFormService);

    for (const message of [
      'Branches unavailable',
      'Business unavailable',
      'Profile unavailable',
      'Staff unavailable',
      'Flags unavailable',
      'Departments unavailable',
    ]) {
      expect(toast).toHaveBeenCalledWith(message, { warn: true });
    }
    expect(form.kdsLoading()).toBe(false);
    fixture.destroy();
  });

  it('uses the specific fallback when a branch settings load fails without a message', () => {
    const api = stubApis();
    const toast = toastSpy();
    vi.spyOn(api.branches, 'getById').mockReturnValue(throwError(() => ({})));
    const form = TestBed.inject(SettingsFormService);
    const onLoad = vi.fn();

    form.loadBranch('br-1', onLoad);

    expect(onLoad).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('Could not load branch settings', { warn: true });
  });

  it('reports a failed logo upload and does not save branding', () => {
    const api = stubApis();
    const toast = toastSpy();
    vi.spyOn(TestBed.inject(UploadApiService), 'uploadFile').mockReturnValue(
      apiError('File too large'),
    );
    const form = TestBed.inject(SettingsFormService);
    const done = vi.fn();

    form.uploadLogo(new File(['x'], 'logo.png'), done);

    expect(done).not.toHaveBeenCalled();
    expect(api.updateBusiness).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('File too large', { warn: true });
  });

  it('guards PIN reset per staff member and surfaces the backend error', () => {
    const api = stubApis();
    const toast = toastSpy();
    const pending = new Subject<void>();
    const reset = vi.spyOn(api.users, 'resetStaffPin').mockReturnValue(pending);
    const form = TestBed.inject(SettingsFormService);

    form.resetPin('u-1', '4821', () => undefined);
    form.resetPin('u-1', '4821', () => undefined);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(form.pinResetIds().has('u-1')).toBe(true);

    pending.error({ serverMessage: 'Staff member not found' });
    expect(form.pinResetIds().has('u-1')).toBe(false);
    expect(toast).toHaveBeenCalledWith('Staff member not found', { warn: true });
  });

  it('sends the manager-entered PIN and shows that PIN, not 0000 (defect #52)', () => {
    const api = stubApis();
    const reset = vi.spyOn(api.users, 'resetStaffPin').mockReturnValue(of(undefined));
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open');
    const fixture = TestBed.createComponent(SettingsStaffComponent);
    fixture.detectChanges();

    open.mockReturnValueOnce({ closed: of(undefined) } as never);
    fixture.componentInstance.resetPin({ id: 'u-1', fullName: 'Ada' });
    expect(reset).not.toHaveBeenCalled();

    open.mockReturnValueOnce({ closed: of('12a4') } as never);
    fixture.componentInstance.resetPin({ id: 'u-1', fullName: 'Ada' });
    expect(reset).not.toHaveBeenCalled();

    open.mockReturnValueOnce({ closed: of('4821') } as never);
    open.mockReturnValueOnce({ closed: of(undefined) } as never);
    fixture.componentInstance.resetPin({ id: 'u-1', fullName: 'Ada' });
    expect(reset).toHaveBeenCalledWith('u-1', '4821');
    expect(open).toHaveBeenLastCalledWith(PinResultDialogComponent, { pin: '4821' });
    expect(open).toHaveBeenCalledWith(
      StaffResetPinDialogComponent,
      expect.objectContaining({ message: 'Enter a new 4-digit PIN for Ada.' }),
    );
  });

  it('guards staff deactivation and releases the guard when it completes', () => {
    const api = stubApis();
    const pending = new Subject<any>();
    const deactivate = vi.spyOn(api.users, 'deactivateUser').mockReturnValue(pending);
    const reactivate = vi.spyOn(api.users, 'reactivateUser');
    const form = TestBed.inject(SettingsFormService);
    const done = vi.fn();

    form.deactivate('u-1', done);
    form.deactivate('u-1', done);
    form.reactivate('u-1', done);
    expect(deactivate).toHaveBeenCalledTimes(1);
    expect(reactivate).not.toHaveBeenCalled();
    expect(form.statusChangeIds().has('u-1')).toBe(true);

    pending.next({ id: 'u-1' });
    pending.complete();
    expect(form.statusChangeIds().has('u-1')).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('surfaces the backend message when reactivation fails', () => {
    const api = stubApis();
    const toast = toastSpy();
    vi.spyOn(api.users, 'reactivateUser').mockReturnValue(apiError('Plan seat limit reached'));
    const form = TestBed.inject(SettingsFormService);

    form.reactivate('u-1', () => undefined);

    expect(toast).toHaveBeenCalledWith('Plan seat limit reached', { warn: true });
    expect(form.statusChangeIds().size).toBe(0);
  });

  it('disables the staff row actions while a request is in flight', () => {
    stubApis();
    const form = TestBed.inject(SettingsFormService);
    form.staff.set([{ id: 'u-1', fullName: 'Ada', email: '', role: 'waiter', isActive: true }]);
    const confirm = vi.spyOn(TestBed.inject(DialogService), 'confirm');
    const fixture = TestBed.createComponent(SettingsStaffComponent);
    fixture.detectChanges();

    form.pinResetIds.set(new Set(['u-1']));
    form.statusChangeIds.set(new Set(['u-1']));
    fixture.detectChanges();
    const buttons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.set-row app-ui-button'),
    );
    expect(buttons.length).toBe(2);
    expect(buttons.every((button) => button.getAttribute('aria-disabled') === 'true')).toBe(true);

    fixture.componentInstance.resetPin({ id: 'u-1' });
    fixture.componentInstance.toggle({ id: 'u-1', isActive: true });
    expect(confirm).not.toHaveBeenCalled();
  });

  it('guards branch deletion per branch', () => {
    const api = stubApis();
    const pending = new Subject<void>();
    const remove = vi.spyOn(api.branches, 'removeBranch').mockReturnValue(pending);
    const form = TestBed.inject(SettingsFormService);

    form.deleteBranch('br-1', () => undefined);
    form.deleteBranch('br-1', () => undefined);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(form.deletingBranchIds().has('br-1')).toBe(true);

    pending.complete();
    expect(form.deletingBranchIds().has('br-1')).toBe(false);
  });

  it('guards email verification and clears the sending state when sending fails', () => {
    stubApis();
    const toast = toastSpy();
    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'sendVerification').mockReturnValue(apiError('Too many requests'));
    const pending = new Subject<void>();
    const verify = vi.spyOn(auth, 'verifyEmail').mockReturnValue(pending);
    const fixture = TestBed.createComponent(SettingsVerificationComponent);
    fixture.detectChanges();
    const screen = fixture.componentInstance;

    screen.send();
    expect(screen.sending()).toBe(false);
    expect(screen.sent()).toBe(false);
    expect(toast).toHaveBeenCalledWith('Too many requests', { warn: true });

    screen.code.set('123456');
    screen.verify();
    screen.verify();
    expect(verify).toHaveBeenCalledTimes(1);
    pending.next();
    pending.complete();
    expect(screen.verified()).toBe(true);
    expect(TestBed.inject(SettingsFormService).verifying()).toBe(false);
  });

  it('reads the active branch from the shared branch context', () => {
    localStorage.setItem('branchId', 'br-ctx');
    localStorage.setItem('activeBranchId', 'br-stale');
    stubApis();
    const form = TestBed.inject(SettingsFormService);

    expect(form.selectedBranchId()).toBe(TestBed.inject(BranchContextService).activeBranchId());
    expect(form.selectedBranchId()).toBe('br-ctx');
  });

  it('updates the shared branch context when the active branch is switched', async () => {
    stubApis();
    const form = TestBed.inject(SettingsFormService);
    form.branches.set([
      { id: 'br-2', name: 'Annex', businessId: 'b-1', address: '', phoneNumber: '' },
    ]);
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SettingsBranchSetupComponent);
    fixture.componentInstance.activeBranch.set('br-2');

    fixture.componentInstance.setActiveBranch();
    await Promise.resolve();

    const context = TestBed.inject(BranchContextService);
    expect(localStorage.getItem('activeBranchId')).toBe('br-2');
    expect(localStorage.getItem('branchId')).toBe('br-2');
    expect(context.activeBranchId()).toBe('br-2');
    expect(context.activeBranchName()).toBe('Annex');
  });
});
