import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, User, UserApiService } from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { DialogService } from '../../ui/dialog.service';
import { StaffComponent, StaffDialogComponent } from './staff.component';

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

  it('resets the PIN with the legacy hardcoded value and has no in-flight guard', () => {
    const api = stubApi();
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();

    fixture.componentInstance.resetPin(user);
    fixture.componentInstance.resetPin(user);
    expect(api.pin).toHaveBeenCalledTimes(2);
    expect(api.pin).toHaveBeenCalledWith('u-1', '1234');
  });

  it('hides staff actions without the matching permission', () => {
    stubApi();
    const fixture = TestBed.createComponent(StaffComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).not.toContain('Add Staff');
  });
});
