import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  BranchesApiService,
  ENVIRONMENT_CONFIG,
  UploadApiService,
  User,
  UserApiService,
} from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import {
  StaffComponent,
  StaffDialogComponent,
  StaffPinDialogComponent,
  StaffResetPinDialogComponent,
  isValidStaffPin,
} from './staff.component';

describe('StaffComponent', () => {
  const user: User = {
    id: 'u-1',
    fullName: 'Ada',
    email: 'ada@example.com',
    role: 'waiter',
    isActive: true,
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [StaffComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApi() {
    const api = TestBed.inject(UserApiService);
    const list = vi.spyOn(api, 'listStaff').mockReturnValue(of([user]));
    const create = vi.spyOn(api, 'createWaiter').mockReturnValue(of(user));
    const pin = vi.spyOn(api, 'resetStaffPin').mockReturnValue(of({ pin: '4821' }));
    return { api, list, create, pin };
  }

  it('loads staff unscoped and filters by name', () => {
    stubApi();
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.staff()).toEqual([user]);
    fixture.componentInstance.search.set('missing');
    expect(fixture.componentInstance.filteredWaiters()).toEqual([]);
  });

  it('opens the create dialog without submitting immediately', () => {
    stubApi();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    fixture.componentInstance.openAddStaffModal();
    expect(open).toHaveBeenCalledWith(StaffDialogComponent, { user: null });
  });

  it('shows the backend-generated PIN after a confirmed reset', async () => {
    const api = stubApi();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    fixture.componentInstance.resetPin(user);
    await Promise.resolve();
    await Promise.resolve();

    expect(api.pin).toHaveBeenCalledWith('u-1', '');
    expect(open).toHaveBeenCalledWith(StaffPinDialogComponent, { pin: '4821' });
    expect(fixture.componentInstance.staff()[0].pin).toBe('4821');
  });

  it('does not reset the PIN when the confirmation is cancelled', async () => {
    const api = stubApi();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(false);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    fixture.componentInstance.resetPin(user);
    await Promise.resolve();

    expect(api.pin).not.toHaveBeenCalled();
  });

  it('generates a new PIN after deactivation instead of using a fixed value', async () => {
    const api = stubApi();
    api.pin.mockReturnValue(of({ pin: '0902' }));
    vi.spyOn(api.api, 'deactivateUser').mockReturnValue(of({ ...user, isActive: false }));
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    fixture.componentInstance.deactivateWaiter(user);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(dialogs.confirm).toHaveBeenCalledTimes(2);
    expect(api.pin).toHaveBeenCalledWith('u-1', '');
    expect(open).toHaveBeenCalledWith(StaffPinDialogComponent, { pin: '0902' });
  });

  it('accepts only exactly four digits as a PIN', () => {
    expect(isValidStaffPin('0123')).toBe(true);
    expect(isValidStaffPin('123')).toBe(false);
    expect(isValidStaffPin('12345')).toBe(false);
    expect(isValidStaffPin('12a4')).toBe(false);
    expect(isValidStaffPin('')).toBe(false);
  });

  it('keeps the reset confirmation disabled until a valid PIN is entered', () => {
    const close = vi.fn();
    TestBed.overrideProvider(DIALOG_DATA, {
      useValue: { title: 'Reset PIN?', message: 'Enter a PIN', confirmLabel: 'Reset PIN' },
    });
    TestBed.overrideProvider(DialogRef, { useValue: { close } });
    const fixture = TestBed.createComponent(StaffResetPinDialogComponent);
    fixture.detectChanges();
    const dialog = fixture.componentInstance;
    const event = new Event('submit');

    expect(dialog.valid()).toBe(false);
    dialog.pin.set('12');
    expect(dialog.pinError()).toBe('PIN must be exactly 4 digits.');
    dialog.submit(event);
    expect(close).not.toHaveBeenCalled();

    dialog.pin.set('5678');
    expect(dialog.valid()).toBe(true);
    expect(dialog.pinError()).toBe('');
    dialog.submit(event);
    expect(close).toHaveBeenCalledWith('5678');
  });

  it('hides staff actions without the matching permission', () => {
    stubApi();
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).not.toContain('Add Staff');
  });

  it('shows an error row instead of "No staff members" when the list fails (#42)', () => {
    const api = stubApi();
    api.list.mockReturnValue(throwError(() => ({ serverMessage: 'Staff service unavailable' })));
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.loadError()).toBe('Staff service unavailable');
    expect(text).toContain('Staff service unavailable');
    expect(text).not.toContain('No staff members.');
  });

  it('toasts the server message when branch stats fail to load (#42)', () => {
    stubApi();
    vi.spyOn(TestBed.inject(BranchesApiService), 'getStats').mockReturnValue(
      throwError(() => ({ serverMessage: 'Stats unavailable' })),
    );
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Stats unavailable', { warn: true });
  });

  it('shows the server message when reset PIN, deactivate, reactivate or delete fail (#42)', async () => {
    const api = stubApi();
    api.pin.mockReturnValue(throwError(() => ({ serverMessage: 'PIN already in use' })));
    vi.spyOn(api.api, 'deactivateUser').mockReturnValue(
      throwError(() => ({ serverMessage: 'Cannot deactivate the owner' })),
    );
    vi.spyOn(api.api, 'reactivateUser').mockReturnValue(
      throwError(() => ({ serverMessage: 'Staff limit reached' })),
    );
    vi.spyOn(api.api, 'deleteWaiter').mockReturnValue(
      throwError(() => ({ serverMessage: 'Staff has open tabs' })),
    );
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of('4821') } as any);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    comp.resetPin(user);
    await flush();
    expect(toastSpy).toHaveBeenCalledWith('PIN already in use', { warn: true });
    comp.deactivateWaiter(user);
    await flush();
    expect(toastSpy).toHaveBeenCalledWith('Cannot deactivate the owner', { warn: true });
    comp.reactivateWaiter({ ...user, isActive: false });
    await flush();
    expect(toastSpy).toHaveBeenCalledWith('Staff limit reached', { warn: true });
    comp.deleteWaiter(user);
    await flush();
    expect(toastSpy).toHaveBeenCalledWith('Staff has open tabs', { warn: true });
    expect(comp.busyIds().size).toBe(0);
  });

  it('blocks a second delete or status change on a row while one is in flight (#42)', async () => {
    const api = stubApi();
    const pending = new Subject<void>();
    const remove = vi.spyOn(api.api, 'deleteWaiter').mockReturnValue(pending as any);
    const deactivate = vi.spyOn(api.api, 'deactivateUser');
    const dialogs = TestBed.inject(DialogService);
    const confirm = vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    comp.deleteWaiter(user);
    await flush();
    comp.deleteWaiter(user);
    comp.deactivateWaiter(user);
    comp.resetPin(user);
    await flush();

    expect(remove).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(deactivate).not.toHaveBeenCalled();
    expect(api.pin).not.toHaveBeenCalled();
    expect(comp.busyIds().has('u-1')).toBe(true);

    pending.next();
    pending.complete();
    expect(comp.busyIds().has('u-1')).toBe(false);
    expect(comp.staff()).toEqual([]);
  });

  it('blocks a second PIN reset while the first is in flight (#42)', async () => {
    const api = stubApi();
    const pending = new Subject<{ pin?: string }>();
    api.pin.mockReturnValue(pending);
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    fixture.componentInstance.resetPin(user);
    fixture.componentInstance.resetPin(user);
    await flush();
    expect(api.pin).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.busyIds().has('u-1')).toBe(true);
    fixture.componentInstance.resetPin(user);
    await flush();
    expect(api.pin).toHaveBeenCalledTimes(1);

    pending.next({ pin: '4821' });
    pending.complete();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(StaffPinDialogComponent, { pin: '4821' });
    expect(fixture.componentInstance.busyIds().has('u-1')).toBe(false);
  });

  it('warns when the avatar upload fails and still saves without the photo (#42)', () => {
    TestBed.overrideProvider(DIALOG_DATA, { useValue: { user } });
    TestBed.overrideProvider(DialogRef, { useValue: { close: vi.fn() } });
    const api = TestBed.inject(UserApiService);
    const update = vi.spyOn(api, 'updateUser').mockReturnValue(of(user));
    vi.spyOn(TestBed.inject(UploadApiService), 'uploadFile').mockReturnValue(
      throwError(() => ({ serverMessage: 'File too large' })),
    );
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(StaffDialogComponent);
    const dialog = fixture.componentInstance;
    (dialog as unknown as { avatarFile: File }).avatarFile = new File(['x'], 'a.png');

    dialog.submit(new Event('submit'));

    expect(toastSpy).toHaveBeenCalledWith(
      'Photo upload failed: File too large. Saving without a photo.',
      { warn: true },
    );
    expect(update).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({ fullName: 'Ada', avatar_url: undefined }),
    );
  });

  it('shows the server message when an update fails (#42)', () => {
    TestBed.overrideProvider(DIALOG_DATA, { useValue: { user } });
    TestBed.overrideProvider(DialogRef, { useValue: { close: vi.fn() } });
    const api = TestBed.inject(UserApiService);
    vi.spyOn(api, 'updateUser').mockReturnValue(
      throwError(() => ({ serverMessage: 'Email already in use' })),
    );
    const fixture = TestBed.createComponent(StaffDialogComponent);

    fixture.componentInstance.submit(new Event('submit'));

    expect(fixture.componentInstance.error()).toBe('Email already in use');
    expect(fixture.componentInstance.submitting()).toBe(false);
  });
});
