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
import { AdminApiService, AdminAuditLog, AdminBusiness, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { ToastService } from '../../../core/toast.service';
import { AuditLogsComponent } from './audit-logs.component';

describe('AuditLogsComponent', () => {
  let tick: () => void;

  const sampleLog: AdminAuditLog = {
    id: 'log-1',
    branchId: 'br-1',
    businessName: 'Bistro',
    branchName: 'Main',
    userName: 'Ada Owner',
    userRole: 'owner',
    action: 'order.approve',
    entityType: 'order',
    entityId: 'ord-12345678',
    payload: { total: 5000 },
    createdAt: '2026-03-01T12:00:00Z',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuditLogsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
    vi.spyOn(TestBed.inject(AdminApiService), 'listAllBusinesses').mockReturnValue(
      of([{ id: 'b-1', name: 'Bistro' } as AdminBusiness]),
    );
    tick = () => TestBed.inject(ApplicationRef).tick();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  it('sends identical snake_case query parameters, supports reset/pagination, and opens payload CDK dialog', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const logsSpy = vi.spyOn(adminApi, 'getAdminAuditLogs').mockReturnValue(
      of({
        data: [sampleLog],
        meta: { total: 100, page: 1, limit: 50, totalPages: 2 },
      }),
    );

    const fixture = TestBed.createComponent(AuditLogsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(logsSpy).toHaveBeenCalledWith({ page: 1, limit: 50 });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('order.approve');

    // Filters
    fixture.componentInstance.action.set('order.approve');
    fixture.componentInstance.entityType.set('order');
    fixture.componentInstance.dateFrom.set('2026-03-01');
    fixture.componentInstance.dateTo.set('2026-03-10');
    fixture.componentInstance.apply();

    expect(logsSpy).toHaveBeenLastCalledWith({
      page: 1,
      limit: 50,
      action: 'order.approve',
      entity_type: 'order',
      date_from: '2026-03-01',
      date_to: '2026-03-10',
    });

    // Pagination
    fixture.componentInstance.changePage(2);
    expect(logsSpy).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, limit: 50 }));

    // Reset
    fixture.componentInstance.reset();
    expect(logsSpy).toHaveBeenLastCalledWith({ page: 1, limit: 50 });

    // Inspect payload in CDK dialog
    fixture.componentInstance.inspect(sampleLog);
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();
    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    expect(dialog?.textContent).toContain('Audit Payload');
    expect(dialog?.textContent).toContain('"total": 5000');
  });

  it('filters by business and by a person clicked in the list, and clears both', () => {
    const logsSpy = vi.spyOn(TestBed.inject(AdminApiService), 'getAdminAuditLogs').mockReturnValue(
      of({
        data: [{ ...sampleLog, userId: 'u-1' }],
        meta: { total: 1, page: 1, limit: 50, totalPages: 1 },
      }),
    );
    const fixture = TestBed.createComponent(AuditLogsComponent);
    fixture.detectChanges();
    fixture.componentInstance.onBusinessChange('b-1');
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.person-link')?.click();
    expect(logsSpy).toHaveBeenLastCalledWith({
      page: 1,
      limit: 50,
      business_id: 'b-1',
      user_id: 'u-1',
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Showing only what Ada Owner did.',
    );
    fixture.componentInstance.reset();
    expect(logsSpy).toHaveBeenLastCalledWith({ page: 1, limit: 50 });
  });

  it('surfaces a toast when the audit logs fail to load', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    vi.spyOn(adminApi, 'getAdminAuditLogs').mockReturnValue(throwError(() => ({ status: 500 })));

    const fixture = TestBed.createComponent(AuditLogsComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const messages = toastSpy.mock.calls.map((call) => call[0]);
    expect(messages).toContain('Failed to load audit logs');
    expect(fixture.componentInstance.isLoading()).toBe(false);
  });

  it('enforces superAdminGuard on /admin/audit-logs', async () => {
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);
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
