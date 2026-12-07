import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, User, UserApiService } from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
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
    const pin = vi.spyOn(api, 'resetStaffPin').mockReturnValue(of(void 0));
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

  it('sends the PIN the manager entered in the reset confirmation, never a hardcoded value', () => {
    const api = stubApi();
    const dialogs = TestBed.inject(DialogService);
    const open = vi
      .spyOn(dialogs, 'open')
      .mockImplementation(((component: unknown) =>
        component === StaffResetPinDialogComponent
          ? { closed: of('4821') }
          : { closed: of(undefined) }) as any);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    fixture.componentInstance.resetPin(user);

    expect(open).toHaveBeenCalledWith(
      StaffResetPinDialogComponent,
      expect.objectContaining({ title: 'Reset PIN?', confirmLabel: 'Reset PIN' }),
    );
    expect(api.pin).toHaveBeenCalledWith('u-1', '4821');
    expect(api.pin).not.toHaveBeenCalledWith('u-1', '1234');
    expect(open).toHaveBeenCalledWith(StaffPinDialogComponent, { pin: '4821' });
  });

  it('does not reset the PIN when the confirmation is cancelled', () => {
    const api = stubApi();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    fixture.componentInstance.resetPin(user);
    expect(api.pin).not.toHaveBeenCalled();
  });

  it('asks for the new PIN after deactivation instead of using a fixed value', async () => {
    const api = stubApi();
    vi.spyOn(api.api, 'deactivateUser').mockReturnValue(of({ ...user, isActive: false }));
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const open = vi
      .spyOn(dialogs, 'open')
      .mockImplementation(((component: unknown) =>
        component === StaffResetPinDialogComponent
          ? { closed: of('0902') }
          : { closed: of(undefined) }) as any);
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    fixture.componentInstance.deactivateWaiter(user);
    await Promise.resolve();
    await Promise.resolve();

    expect(dialogs.confirm).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(
      StaffResetPinDialogComponent,
      expect.objectContaining({ title: 'Reset PIN?' }),
    );
    expect(api.pin).toHaveBeenCalledWith('u-1', '0902');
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
});
