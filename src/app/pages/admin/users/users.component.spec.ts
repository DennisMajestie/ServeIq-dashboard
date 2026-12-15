import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminApiService, AdminBusiness, AdminUser } from '@ombria/shared';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '../../../core/toast.service';
import { DialogService } from '../../../ui/dialog.service';
import { UsersComponent } from './users.component';

describe('UsersComponent', () => {
  const ada: AdminUser = {
    id: 'u-1',
    fullName: 'Ada Obi',
    email: 'ada@example.test',
    role: 'waiter',
    businessId: 'b-1',
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
  };
  const api = {
    searchUsers: vi.fn(),
    listAllBusinesses: () => of([{ id: 'b-1', name: 'Bistro' } as AdminBusiness]),
    setUserActive: vi.fn(),
    forceLogoutUser: vi.fn(),
  };
  const dialogs = { confirm: vi.fn() };
  const toasts = { toast: vi.fn() };

  const create = () => {
    const fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    api.searchUsers.mockReturnValue(of([ada]));
    api.setUserActive.mockReturnValue(of({}));
    api.forceLogoutUser.mockReturnValue(of({}));
    dialogs.confirm.mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        provideRouter([]),
        { provide: AdminApiService, useValue: api },
        { provide: DialogService, useValue: dialogs },
        { provide: ToastService, useValue: toasts },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('searches once after typing stops', () => {
    const cmp = create().componentInstance;
    cmp.setText('a');
    cmp.setText('ada ');
    expect(api.searchUsers).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(400);
    expect(api.searchUsers).toHaveBeenCalledTimes(2);
    expect(api.searchUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'ada', limit: 100 }),
    );
  });

  it('turns an account off only after confirming', async () => {
    const cmp = create().componentInstance;
    dialogs.confirm.mockResolvedValueOnce(false);
    await cmp.toggle(ada);
    expect(api.setUserActive).not.toHaveBeenCalled();
    expect(cmp.busyIds().size).toBe(0);

    await cmp.toggle(ada);
    expect(api.setUserActive).toHaveBeenCalledWith('u-1', false);
    expect(cmp.users()[0].isActive).toBe(false);
  });

  it('logs out once, and shows the server message when it fails', async () => {
    const cmp = create().componentInstance;
    api.forceLogoutUser.mockReturnValueOnce(NEVER);
    await Promise.all([cmp.logOut(ada), cmp.logOut(ada)]);
    expect(api.forceLogoutUser).toHaveBeenCalledTimes(1);

    api.forceLogoutUser.mockReturnValueOnce(throwError(() => ({ serverMessage: 'Not found' })));
    await cmp.logOut({ ...ada, id: 'u-2' });
    expect(toasts.toast).toHaveBeenCalledWith('Not found', { warn: true });
  });

  it('never offers to turn off a platform admin', () => {
    api.searchUsers.mockReturnValue(of([{ ...ada, role: 'superadmin' }]));
    const text = (create().nativeElement as HTMLElement).querySelector('tbody')?.textContent;
    expect(text).toContain('Platform admin');
    expect(text).not.toContain('Turn off');
    expect(text).not.toContain('Log out');
  });
});
