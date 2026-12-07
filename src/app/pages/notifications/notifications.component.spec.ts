import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { ENVIRONMENT_CONFIG, Notification, NotificationsApiService } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { NotificationsComponent } from './notifications.component';

describe('NotificationsComponent', () => {
  const sampleNotifications: Notification[] = [
    {
      id: 'n-1',
      branchId: 'br-1',
      title: 'Low stock',
      message: 'Rice is running low',
      type: 'low_stock',
      isRead: false,
      createdAt: new Date('2026-03-01T10:00:00Z'),
    },
    {
      id: 'n-2',
      branchId: 'br-1',
      title: 'Payment received',
      message: 'Bill settled',
      type: 'payment',
      isRead: true,
      createdAt: new Date('2026-03-01T09:00:00Z'),
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('loads notifications, marks single read, and confirms markAllRead via CDK dialog', async () => {
    const api = TestBed.inject(NotificationsApiService);
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(api, 'list').mockReturnValue(of(sampleNotifications));
    const readSpy = vi
      .spyOn(api, 'markRead')
      .mockReturnValue(of({ ...sampleNotifications[0], isRead: true }));
    const readAllSpy = vi.spyOn(api, 'markAllRead').mockReturnValue(of(undefined));

    const fixture = TestBed.createComponent(NotificationsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.unreadCount()).toBe(1);
    expect(fixture.componentInstance.iconFor('low_stock')).toBe('alert');
    expect(fixture.componentInstance.iconFor('shift_reminder')).toBe('clock');
    expect(fixture.componentInstance.iconFor('payment')).toBe('card');

    fixture.componentInstance.markRead('n-1');
    expect(readSpy).toHaveBeenCalledWith('n-1');
    expect(fixture.componentInstance.unreadCount()).toBe(0);

    // Reset one unread to test markAllRead
    fixture.componentInstance.notifications.set(sampleNotifications);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.markAllRead();
    expect(readAllSpy).toHaveBeenCalled();
    expect(fixture.componentInstance.unreadCount()).toBe(0);
  });

  it('enforces view_notifications permission guard', async () => {
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_notifications');
    const guard = permissionGuard('view_notifications');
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

  it('surfaces load/mark errors and guards a concurrent markRead', async () => {
    const api = TestBed.inject(NotificationsApiService);
    const dialogs = TestBed.inject(DialogService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    vi.spyOn(api, 'list').mockReturnValue(throwError(() => ({ status: 500 })));

    const fixture = TestBed.createComponent(NotificationsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(toastSpy.mock.calls.map((call) => call[0])).toContain('Failed to load notifications');

    // A second concurrent markRead for the same notification is ignored; the
    // failure is surfaced instead of swallowed.
    toastSpy.mockClear();
    const read$ = new Subject<Notification>();
    const readSpy = vi.spyOn(api, 'markRead').mockReturnValue(read$);
    fixture.componentInstance.markRead('n-1');
    fixture.componentInstance.markRead('n-1');
    expect(readSpy).toHaveBeenCalledTimes(1);
    read$.error({ status: 500 });
    expect(toastSpy.mock.calls.map((call) => call[0])).toContain(
      'Could not mark notification as read',
    );

    // markAllRead failure is surfaced.
    toastSpy.mockClear();
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    vi.spyOn(api, 'markAllRead').mockReturnValue(throwError(() => ({ status: 500 })));
    await fixture.componentInstance.markAllRead();
    expect(toastSpy.mock.calls.map((call) => call[0])).toContain('Could not mark all as read');
  });
});
