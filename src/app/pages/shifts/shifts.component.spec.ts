import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, Shift, ShiftsApiService, User, UserApiService } from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import {
  ShiftCloseDialogComponent,
  ShiftOpenDialogComponent,
  ShiftTemplateListDialogComponent,
  ShiftsComponent,
} from './shifts.component';

describe('ShiftsComponent', () => {
  const shift: Shift = {
    id: 's-1',
    branchId: 'br-1',
    assignedStaffIds: ['u-1'],
    assignedStaff: [{ id: 'u-1', fullName: 'Ada', role: 'waiter' }],
    openedAt: new Date('2026-01-01T08:00:00Z'),
    scheduledStartTime: '07:00',
    scheduledEndTime: '15:00',
    startingCashKobo: 100000,
    expectedCashKobo: 150000,
    note: 'Handover note',
    status: 'open',
    shiftType: 'morning',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShiftsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const api = TestBed.inject(ShiftsApiService);
    const users = TestBed.inject(UserApiService);
    const staff = vi.spyOn(users, 'listWaiters').mockReturnValue(of([] as User[]));
    const templates = vi.spyOn(api, 'listTemplates').mockReturnValue(of([]));
    const list = vi.spyOn(api, 'list').mockReturnValue(of([shift]));
    const current = vi.spyOn(api, 'getCurrent').mockReturnValue(of(shift));
    const open = vi.spyOn(api, 'open').mockReturnValue(of(shift));
    const close = vi.spyOn(api, 'close').mockReturnValue(of(shift));
    const report = vi.spyOn(api, 'getShiftReport');
    return { api, users, staff, templates, list, current, open, close, report };
  }

  it('loads staff, templates, shifts and the unscoped current shift', () => {
    stubApis();
    const fixture = TestBed.createComponent(ShiftsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.currentShift()).toEqual(shift);
    expect(fixture.componentInstance.shifts()).toEqual([shift]);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);
  });

  it('opens a shift through the CDK dialog with converted starting cash', () => {
    stubApis();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockReturnValue({
      closed: of({
        scheduledStartTime: '07:00',
        scheduledEndTime: '15:00',
        starting_cash_kobo: 500000,
      }),
    } as any);
    const fixture = TestBed.createComponent(ShiftsComponent);
    fixture.detectChanges();

    fixture.componentInstance.openManual();
    expect(dialogs.open).toHaveBeenCalledWith(ShiftOpenDialogComponent, expect.any(Object));
  });

  it('closes a shift with a converted cash payload', async () => {
    const api = stubApis();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    vi.spyOn(dialogs, 'open').mockReturnValue({
      closed: of({ actual_cash_kobo: 160000 }),
    } as any);
    const fixture = TestBed.createComponent(ShiftsComponent);
    fixture.detectChanges();

    fixture.componentInstance.showCloseModal(shift);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(api.close).toHaveBeenCalledWith('s-1', { actual_cash_kobo: 160000 });
    expect(dialogs.open).toHaveBeenCalledWith(ShiftCloseDialogComponent, { shift });
  });

  it('refuses a report for an open shift', () => {
    const api = stubApis();
    const fixture = TestBed.createComponent(ShiftsComponent);
    fixture.detectChanges();

    fixture.componentInstance.viewShiftReport(shift);
    expect(api.report).not.toHaveBeenCalled();
  });

  it('surfaces failed staff, template and current-shift loads with the server message (#43)', () => {
    const api = stubApis();
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    api.staff.mockReturnValue(throwError(() => ({ serverMessage: 'Staff unavailable' })));
    api.templates.mockReturnValue(throwError(() => ({ serverMessage: 'Templates unavailable' })));
    api.current.mockReturnValue(throwError(() => ({ serverMessage: 'Shift service down' })));
    const fixture = TestBed.createComponent(ShiftsComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Staff unavailable', { warn: true });
    expect(toastSpy).toHaveBeenCalledWith('Templates unavailable', { warn: true });
    expect(toastSpy).toHaveBeenCalledWith('Shift service down', { warn: true });
    expect(fixture.componentInstance.currentShift()).toBeNull();
  });

  it('treats a 404 current shift as "no shift open", without a toast (#43)', () => {
    const api = stubApis();
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    api.current.mockReturnValue(throwError(() => ({ statusCode: 404, serverMessage: 'Not found' })));
    const fixture = TestBed.createComponent(ShiftsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.currentShift()).toBeNull();
    expect(toastSpy).not.toHaveBeenCalled();
  });

  it('shows an error row instead of "No shifts found" when the list fails (#43)', () => {
    const api = stubApis();
    api.list.mockReturnValue(throwError(() => ({ serverMessage: 'Shift list unavailable' })));
    const fixture = TestBed.createComponent(ShiftsComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.loadError()).toBe('Shift list unavailable');
    expect(text).toContain('Shift list unavailable');
    expect(text).not.toContain('No shifts found.');
  });

  it('shows the server message when start, close or report fail (#43)', async () => {
    const api = stubApis();
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    api.open.mockReturnValue(throwError(() => ({ serverMessage: 'A shift is already open' })));
    api.close.mockReturnValue(throwError(() => ({ serverMessage: 'Shift already closed' })));
    api.report.mockReturnValue(throwError(() => ({ serverMessage: 'Report not ready' })));
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockReturnValue({
      closed: of({ actual_cash_kobo: 150000 }),
    } as any);
    const fixture = TestBed.createComponent(ShiftsComponent);
    fixture.detectChanges();

    fixture.componentInstance.openScheduledShift({ ...shift, status: 'scheduled' });
    expect(toastSpy).toHaveBeenCalledWith('A shift is already open', { warn: true });

    fixture.componentInstance.showCloseModal(shift);
    expect(toastSpy).toHaveBeenCalledWith('Shift already closed', { warn: true });

    fixture.componentInstance.viewShiftReport({ ...shift, status: 'closed' });
    expect(toastSpy).toHaveBeenCalledWith('Report not ready', { warn: true });
  });

  it('blocks a second template delete while the first is in flight and shows the server message (#43)', async () => {
    const template = {
      id: 't-1',
      name: 'Morning',
      type: 'morning',
      scheduledStartTime: '07:00',
      scheduledEndTime: '15:00',
    } as any;
    const close = vi.fn();
    TestBed.overrideProvider(DIALOG_DATA, { useValue: { templates: [template] } });
    TestBed.overrideProvider(DialogRef, { useValue: { close } });
    const api = stubApis();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const pending = new Subject<void>();
    const remove = vi.spyOn(api.api, 'deleteTemplate').mockReturnValue(pending as any);
    const fixture = TestBed.createComponent(ShiftTemplateListDialogComponent);
    fixture.detectChanges();
    const dialog = fixture.componentInstance;

    dialog.remove(template);
    await Promise.resolve();
    dialog.remove(template);
    await Promise.resolve();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(dialog.deletingIds().has('t-1')).toBe(true);

    pending.error({ serverMessage: 'Template is in use' });
    expect(toastSpy).toHaveBeenCalledWith('Template is in use', { warn: true });
    expect(dialog.deletingIds().has('t-1')).toBe(false);
    expect(close).not.toHaveBeenCalled();
  });
});
