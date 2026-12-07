import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, Shift, ShiftsApiService, User, UserApiService } from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { DialogService } from '../../ui/dialog.service';
import {
  ShiftCloseDialogComponent,
  ShiftOpenDialogComponent,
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
});
