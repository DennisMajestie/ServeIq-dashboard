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
  ENVIRONMENT_CONFIG,
  Reservation,
  ReservationSource,
  ReservationStatus,
  ReservationsApiService,
} from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { ReservationsComponent } from './reservations.component';

describe('ReservationsComponent', () => {
  let tick: () => void;

  const sampleReservation: Reservation = {
    id: 'res-1',
    businessId: 'biz-1',
    branchId: 'br-1',
    tableId: null,
    tableNumber: null,
    customerName: 'Ngozi Eze',
    customerPhone: '+2348011112222',
    customerEmail: null,
    partySize: 4,
    reservationTime: '2026-03-01T19:00:00Z',
    durationMinutes: 90,
    endTime: '2026-03-01T20:30:00Z',
    status: ReservationStatus.PENDING,
    specialRequests: null,
    source: ReservationSource.PUBLIC,
    confirmationCode: 'RES-99',
    createdAt: '2026-03-01T10:00:00Z',
    updatedAt: '2026-03-01T10:00:00Z',
  };

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('branchId', 'br-1');

    await TestBed.configureTestingModule({
      imports: [ReservationsComponent],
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

  it('loads branch-scoped reservations + summary, filters by status/search, and runs status transitions', async () => {
    const api = TestBed.inject(ReservationsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const dialogs = TestBed.inject(DialogService);

    vi.spyOn(branchesApi, 'list').mockReturnValue(of([]));
    const listSpy = vi.spyOn(api, 'list').mockReturnValue(of([sampleReservation]));
    const summarySpy = vi
      .spyOn(api, 'getTodaySummary')
      .mockReturnValue(of({ upcoming: 2, seated: 1, completed: 3, pending: 1, walkins: 1 }));
    const updateSpy = vi
      .spyOn(api, 'update')
      .mockReturnValue(of({ ...sampleReservation, status: ReservationStatus.CONFIRMED }));
    const seatSpy = vi
      .spyOn(api, 'seat')
      .mockReturnValue(of({ ...sampleReservation, status: ReservationStatus.SEATED }));

    const fixture = TestBed.createComponent(ReservationsComponent);
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    expect(listSpy).toHaveBeenCalledWith({ branchId: 'br-1' });
    expect(summarySpy).toHaveBeenCalledWith('br-1');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Ngozi Eze');

    fixture.componentInstance.searchTerm.set('RES-99');
    expect(fixture.componentInstance.filteredReservations().length).toBe(1);
    fixture.componentInstance.statusFilter.set(ReservationStatus.SEATED);
    expect(fixture.componentInstance.filteredReservations().length).toBe(0);
    fixture.componentInstance.statusFilter.set('');

    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.confirmReservation(sampleReservation);
    expect(updateSpy).toHaveBeenCalledWith('res-1', {
      status: ReservationStatus.CONFIRMED,
      cancellationReason: undefined,
    });

    await fixture.componentInstance.seatReservation(sampleReservation);
    expect(seatSpy).toHaveBeenCalledWith('res-1');
  });

  it('validates cancel reason and creates walk-in via CDK dialog with double-submit guard', async () => {
    const api = TestBed.inject(ReservationsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const walkin$ = new Subject<Reservation>();

    vi.spyOn(branchesApi, 'list').mockReturnValue(of([]));
    vi.spyOn(api, 'list').mockReturnValue(of([sampleReservation]));
    vi.spyOn(api, 'getTodaySummary').mockReturnValue(
      of({ upcoming: 0, seated: 0, completed: 0, pending: 1, walkins: 0 }),
    );
    const walkinSpy = vi.spyOn(api, 'createWalkin').mockReturnValue(walkin$);
    const updateSpy = vi
      .spyOn(api, 'update')
      .mockReturnValue(of({ ...sampleReservation, status: ReservationStatus.CANCELLED }));

    const fixture = TestBed.createComponent(ReservationsComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    // Cancel requires reason
    fixture.componentInstance.cancelReservation(sampleReservation);
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const cancelDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const cancelSubmit = cancelDialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    cancelSubmit?.click();
    tick();
    expect(cancelDialog?.textContent).toContain('Reason required');
    expect(updateSpy).not.toHaveBeenCalled();

    const reasonInput = cancelDialog?.querySelector<HTMLInputElement>('#cancel-reason input');
    if (reasonInput) {
      reasonInput.value = 'Guest called to cancel';
      reasonInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();
    cancelSubmit?.click();
    await fixture.whenStable();
    expect(updateSpy).toHaveBeenCalledWith('res-1', {
      status: ReservationStatus.CANCELLED,
      cancellationReason: 'Guest called to cancel',
    });

    // Walk-in dialog
    fixture.componentInstance.openWalkinForm();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const walkinDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const walkinBtn = walkinDialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    const nameInput = walkinDialog?.querySelector<HTMLInputElement>('#walkin-name input');
    const phoneInput = walkinDialog?.querySelector<HTMLInputElement>('#walkin-phone input');
    if (nameInput && phoneInput) {
      nameInput.value = 'Kemi';
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      phoneInput.value = '0802';
      phoneInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    walkinBtn?.click();
    walkinBtn?.click();
    expect(walkinSpy).toHaveBeenCalledTimes(1);
    expect(walkinSpy).toHaveBeenCalledWith({
      customerName: 'Kemi',
      customerPhone: '0802',
      partySize: 2,
    });
  });

  it('surfaces load errors and enforces manage_reservations guard', async () => {
    const api = TestBed.inject(ReservationsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(branchesApi, 'list').mockReturnValue(of([]));
    vi.spyOn(api, 'list').mockReturnValue(throwError(() => new Error('500')));
    vi.spyOn(api, 'getTodaySummary').mockReturnValue(
      of({ upcoming: 0, seated: 0, completed: 0, pending: 0, walkins: 0 }),
    );
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(ReservationsComponent);
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
    tick();
    expect(toastSpy).toHaveBeenCalledWith('Load failed', { warn: true });

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'manage_reservations');
    const guard = permissionGuard('manage_reservations');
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

  it('surfaces the branches load error and guards repeated status/reminder actions', async () => {
    const api = TestBed.inject(ReservationsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const dialogs = TestBed.inject(DialogService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    vi.spyOn(branchesApi, 'list').mockReturnValue(throwError(() => ({ status: 500 })));
    vi.spyOn(api, 'list').mockReturnValue(of([sampleReservation]));
    vi.spyOn(api, 'getTodaySummary').mockReturnValue(
      of({ upcoming: 0, seated: 0, completed: 0, pending: 1, walkins: 0 }),
    );

    const fixture = TestBed.createComponent(ReservationsComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(toastSpy.mock.calls.map((call) => call[0])).toContain('Failed to load branches');

    // A second concurrent status change for the same reservation is ignored.
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const update$ = new Subject<Reservation>();
    const updateSpy = vi.spyOn(api, 'update').mockReturnValue(update$);
    const cmp = fixture.componentInstance;
    const first = cmp.confirmReservation(sampleReservation);
    const second = cmp.confirmReservation(sampleReservation);
    // Let both confirm() promises resolve so the second reaches the guard.
    await Promise.resolve();
    await Promise.resolve();
    expect(updateSpy).toHaveBeenCalledTimes(1);

    update$.next({ ...sampleReservation, status: ReservationStatus.CONFIRMED });
    update$.complete();
    await Promise.all([first, second]);

    // sendReminders is guarded against a double send.
    const reminders$ = new Subject<{ sent: number }>();
    const remindersSpy = vi.spyOn(api, 'sendReminders').mockReturnValue(reminders$);
    void cmp.sendReminders();
    void cmp.sendReminders();
    expect(remindersSpy).toHaveBeenCalledTimes(1);
    reminders$.next({ sent: 2 });
    reminders$.complete();
  });
});
