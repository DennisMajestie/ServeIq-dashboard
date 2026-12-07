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
import { AdminApiService, AdminFeedback, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { ToastService } from '../../../core/toast.service';
import { AdminFeedbackComponent } from './admin-feedback.component';

describe('AdminFeedbackComponent', () => {
  let tick: () => void;

  const sampleFeedback: AdminFeedback = {
    id: 'fb-1',
    business_id: 'biz-1',
    branch_id: 'br-1',
    category: 'bug',
    message: 'Receipt printer skips header line',
    url: 'https://serveiqhq.com/bills',
    status: 'open',
    admin_notes: 'Reproduced on thermal 80mm',
    created_at: '2026-03-01T10:00:00Z',
    updated_at: '2026-03-01T10:00:00Z',
    user: { id: 'u-1', full_name: 'Kemi Ade', email: 'kemi@bistro.ng' },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminFeedbackComponent],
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
  });

  it('loads paginated feedback, applies status filter, paginates, and resolves via detail CDK dialog', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const listSpy = vi.spyOn(adminApi, 'getAdminFeedback').mockReturnValue(
      of({
        data: [sampleFeedback],
        meta: { total: 100, page: 1, limit: 50, totalPages: 2 },
      }),
    );
    const statusSpy = vi
      .spyOn(adminApi, 'updateFeedbackStatus')
      .mockReturnValue(of({ ...sampleFeedback, status: 'resolved' }));

    const fixture = TestBed.createComponent(AdminFeedbackComponent);
    fixture.detectChanges();

    expect(listSpy).toHaveBeenCalledWith({ page: 1, limit: 50 });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Receipt printer skips header line',
    );

    fixture.componentInstance.onStatusChange('open');
    expect(listSpy).toHaveBeenLastCalledWith({ page: 1, limit: 50, status: 'open' });

    fixture.componentInstance.changePage(2);
    expect(listSpy).toHaveBeenLastCalledWith({ page: 2, limit: 50, status: 'open' });

    fixture.componentInstance.inspect(sampleFeedback);
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    expect(dialog?.textContent).toContain('Feedback Detail');
    expect(dialog?.textContent).toContain('Reproduced on thermal 80mm');
    const resolveBtn = dialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    resolveBtn?.click();
    tick();

    expect(statusSpy).toHaveBeenCalledWith('fb-1', 'resolved');
    expect(fixture.componentInstance.items()[0].status).toBe('resolved');
  });

  it('surfaces a load error and guards a concurrent setStatus', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    vi.spyOn(adminApi, 'getAdminFeedback').mockReturnValue(throwError(() => ({ status: 500 })));
    const statusSubject = new Subject<AdminFeedback>();
    const statusSpy = vi
      .spyOn(adminApi, 'updateFeedbackStatus')
      .mockReturnValue(statusSubject.asObservable());

    const fixture = TestBed.createComponent(AdminFeedbackComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const loadMessages = toastSpy.mock.calls.map((call) => call[0]);
    expect(loadMessages).toContain('Failed to load feedback');
    expect(fixture.componentInstance.isLoading()).toBe(false);

    // Double setStatus for the same item only fires once while in-flight.
    fixture.componentInstance.setStatus(sampleFeedback, 'resolved');
    fixture.componentInstance.setStatus(sampleFeedback, 'resolved');
    expect(statusSpy).toHaveBeenCalledTimes(1);

    statusSubject.next({ ...sampleFeedback, status: 'resolved' });
    statusSubject.complete();
    fixture.componentInstance.setStatus(sampleFeedback, 'resolved');
    expect(statusSpy).toHaveBeenCalledTimes(2);
  });

  it('surfaces update status error toast and enforces superAdminGuard', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(adminApi, 'getAdminFeedback').mockReturnValue(
      of({ data: [sampleFeedback], meta: { total: 1, page: 1, limit: 50, totalPages: 1 } }),
    );
    vi.spyOn(adminApi, 'updateFeedbackStatus').mockReturnValue(throwError(() => new Error('500')));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(AdminFeedbackComponent);
    fixture.detectChanges();
    fixture.componentInstance.setStatus(sampleFeedback, 'resolved');
    expect(toastSpy).toHaveBeenCalledWith('Could not update feedback status. Please try again.', {
      warn: true,
    });

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'isSuperAdmin').mockReturnValue(true);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          superAdminGuard(
            {} as ActivatedRouteSnapshot,
            {} as RouterStateSnapshot,
          ) as Observable<GuardResult>,
        ),
      ),
    ).toBe(true);

    vi.spyOn(permissions, 'isSuperAdmin').mockReturnValue(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          superAdminGuard(
            {} as ActivatedRouteSnapshot,
            {} as RouterStateSnapshot,
          ) as Observable<GuardResult>,
        ),
      ),
    ).toEqual(router.parseUrl('/dashboard'));
  });
});
