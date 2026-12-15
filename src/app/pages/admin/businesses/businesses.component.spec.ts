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
  AdminApiService,
  AdminBusiness,
  AdminStats,
  AuthService,
  ENVIRONMENT_CONFIG,
  ShiftTemplate,
} from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { ToastService } from '../../../core/toast.service';
import { DialogService } from '../../../ui/dialog.service';
import { BusinessShiftTemplatesDialogComponent } from './business-shift-templates-dialog.component';
import { BusinessesComponent } from './businesses.component';

describe('BusinessesComponent', () => {
  let tick: () => void;

  const sampleStats: AdminStats = {
    totalBusinesses: 2,
    activeBusinesses: 1,
    totalBranches: 2,
  };

  const sampleBusinesses: AdminBusiness[] = [
    {
      id: 'b-1',
      name: 'Lagoon Grill',
      slug: 'lagoon-grill',
      email: 'lagoon@example.com',
      type: 'restaurant',
      currency: 'NGN',
      subscription_plan: 'Pro',
      subscription_status: 'active',
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      subscriptionPlan: 'Pro',
      subscriptionStatus: 'active',
      isActive: true,
      owner: { id: 'u-1', fullName: 'Ada Obi' },
      branches: [{ id: 'br-1', name: 'Main' }],
    },
    {
      id: 'b-2',
      name: 'Night Owl Bar',
      slug: 'night-owl-bar',
      email: 'owl@example.com',
      type: 'bar',
      currency: 'NGN',
      subscription_plan: 'Starter',
      subscription_status: 'expired',
      is_active: false,
      created_at: '2026-01-02T00:00:00Z',
      subscriptionPlan: 'Starter',
      subscriptionStatus: 'expired',
      isActive: false,
      owner: { id: 'u-2', fullName: 'Chidi Eze' },
      branches: [],
    },
  ];

  const sampleTemplates: ShiftTemplate[] = [
    {
      id: 'tpl-1',
      branchId: 'br-1',
      name: 'Morning Shift',
      type: 'morning',
      scheduledStartTime: '07:00',
      scheduledEndTime: '15:00',
      daysOfWeek: [1, 2, 3, 4, 5],
      color: '#22c55e',
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BusinessesComponent],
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
    vi.restoreAllMocks();
  });

  it('filters businesses, computes KPIs, toggles active state, and impersonates to /dashboard', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);

    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listAllBusinesses').mockReturnValue(of(sampleBusinesses));
    const toggleSpy = vi
      .spyOn(adminApi, 'toggleBusinessActive')
      .mockReturnValue(of({ ...sampleBusinesses[0], isActive: false }));
    const impersonateSpy = vi.spyOn(auth, 'impersonate').mockReturnValue(of({ token: 'imp-1' }));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(BusinessesComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.activeSubscriptions()).toBe(1);
    expect(fixture.componentInstance.expiredSubscriptions()).toBe(1);
    expect(fixture.componentInstance.planBreakdown()).toBe('Pro: 1 · Starter: 1');

    // Subscription filter
    fixture.componentInstance.subFilter.set('expired');
    expect(fixture.componentInstance.filteredBusinesses().map((b) => b.id)).toEqual(['b-2']);
    fixture.componentInstance.subFilter.set('all');

    // Toggle active, after confirming
    const confirm = vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(false);
    await fixture.componentInstance.toggleActive(sampleBusinesses[0]);
    expect(toggleSpy).not.toHaveBeenCalled();
    confirm.mockResolvedValue(true);
    await fixture.componentInstance.toggleActive(sampleBusinesses[0]);
    expect(toggleSpy).toHaveBeenCalledWith('b-1', false);
    expect(fixture.componentInstance.businesses()[0].isActive).toBe(false);

    // Impersonate
    fixture.componentInstance.openDashboard(sampleBusinesses[0]);
    expect(impersonateSpy).toHaveBeenCalledWith('b-1', 'br-1', 'Lagoon Grill');
    expect(navSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  it('opens BusinessShiftTemplatesDialogComponent to list, create with double-submit guard, and delete templates, plus enforces superAdminGuard', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const dialogs = TestBed.inject(DialogService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listAllBusinesses').mockReturnValue(of(sampleBusinesses));
    const listTplSpy = vi
      .spyOn(adminApi, 'listBusinessShiftTemplates')
      .mockReturnValue(of(sampleTemplates));
    const create$ = new Subject<ShiftTemplate>();
    const createTplSpy = vi.spyOn(adminApi, 'createBusinessShiftTemplate').mockReturnValue(create$);
    const deleteTplSpy = vi
      .spyOn(adminApi, 'deleteBusinessShiftTemplate')
      .mockReturnValue(of({ success: true }));
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(BusinessesComponent);
    fixture.detectChanges();

    fixture.componentInstance.openShiftTemplates(sampleBusinesses[0]);
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialogEl = document.querySelector('.ui-dialog[role="dialog"]');
    expect(dialogEl?.textContent).toContain('Morning Shift');
    expect(listTplSpy).toHaveBeenCalledWith('b-1');

    // Open "+ New Shift Template"
    const newBtn = Array.from(
      dialogEl?.querySelectorAll<HTMLElement>('[role="button"]') ?? [],
    ).find((b) => b.textContent?.includes('New Shift Template'));
    newBtn?.click();
    tick();

    const nameInput = dialogEl?.querySelector<HTMLInputElement>('#tpl-name input');
    if (nameInput) {
      nameInput.value = 'Weekend Shift';
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    const createBtn = Array.from(
      dialogEl?.querySelectorAll<HTMLElement>('[role="button"]') ?? [],
    ).find((b) => b.textContent?.trim() === 'Create');
    createBtn?.click();
    createBtn?.click();
    expect(createTplSpy).toHaveBeenCalledTimes(1);

    create$.next(sampleTemplates[0]);
    create$.complete();
    tick();
    expect(listTplSpy).toHaveBeenCalledTimes(2);

    const deleteBtn = Array.from(
      dialogEl?.querySelectorAll<HTMLElement>('[role="button"]') ?? [],
    ).find((b) => b.textContent?.trim() === 'Delete');
    deleteBtn?.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(deleteTplSpy).toHaveBeenCalledWith('b-1', 'tpl-1');

    // superAdminGuard verification
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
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
    ).toEqual(router.createUrlTree(['/dashboard']));
  });

  it('toasts backend messages when stats or businesses fail to load (#61)', () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    vi.spyOn(adminApi, 'getStats').mockReturnValue(
      throwError(() => ({ serverMessage: 'Stats down' })),
    );
    vi.spyOn(adminApi, 'listAllBusinesses').mockReturnValue(
      throwError(() => ({ serverMessage: 'List down' })),
    );

    const fixture = TestBed.createComponent(BusinessesComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Stats down', { warn: true });
    expect(toastSpy).toHaveBeenCalledWith('List down', { warn: true });
    expect(fixture.componentInstance.isLoading()).toBe(false);
  });

  it('guards toggle, log out and impersonate against double clicks and toasts their errors (#61)', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const auth = TestBed.inject(AuthService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listAllBusinesses').mockReturnValue(of(sampleBusinesses));
    const toggle$ = new Subject<AdminBusiness>();
    const toggleSpy = vi.spyOn(adminApi, 'toggleBusinessActive').mockReturnValue(toggle$);
    const logout$ = new Subject<unknown>();
    const logoutSpy = vi.spyOn(adminApi, 'forceLogoutBusiness').mockReturnValue(logout$);
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    const impersonate$ = new Subject<unknown>();
    const impersonateSpy = vi.spyOn(auth, 'impersonate').mockReturnValue(impersonate$);

    const fixture = TestBed.createComponent(BusinessesComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;

    await Promise.all([
      cmp.toggleActive(sampleBusinesses[0]),
      cmp.toggleActive(sampleBusinesses[0]),
    ]);
    expect(toggleSpy).toHaveBeenCalledTimes(1);
    expect(cmp.togglingIds().has('b-1')).toBe(true);
    // A different row is not blocked.
    await cmp.toggleActive(sampleBusinesses[1]);
    expect(toggleSpy).toHaveBeenCalledTimes(2);
    toggle$.error({ serverMessage: 'Cannot deactivate' });
    expect(cmp.togglingIds().size).toBe(0);
    expect(toastSpy).toHaveBeenCalledWith('Cannot deactivate', { warn: true });

    await Promise.all([
      cmp.logOutEveryone(sampleBusinesses[1]),
      cmp.logOutEveryone(sampleBusinesses[1]),
    ]);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    logout$.error({ serverMessage: 'Log out refused' });
    expect(cmp.loggingOutIds().size).toBe(0);
    expect(toastSpy).toHaveBeenCalledWith('Log out refused', { warn: true });

    cmp.openDashboard(sampleBusinesses[0]);
    cmp.openDashboard(sampleBusinesses[1]);
    expect(impersonateSpy).toHaveBeenCalledTimes(1);
    impersonate$.error({ serverMessage: 'Impersonation denied' });
    expect(cmp.impersonatingId()).toBeNull();
    expect(toastSpy).toHaveBeenCalledWith('Impersonation denied', { warn: true });
    cmp.openDashboard(sampleBusinesses[1]);
    expect(impersonateSpy).toHaveBeenCalledTimes(2);
  });

  it('shift templates dialog guards delete and surfaces backend messages (#61)', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const dialogs = TestBed.inject(DialogService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listAllBusinesses').mockReturnValue(of(sampleBusinesses));
    const listTplSpy = vi
      .spyOn(adminApi, 'listBusinessShiftTemplates')
      .mockReturnValueOnce(throwError(() => ({ serverMessage: 'Templates down' })))
      .mockReturnValue(of(sampleTemplates));
    const delete$ = new Subject<{ success: boolean }>();
    const deleteSpy = vi.spyOn(adminApi, 'deleteBusinessShiftTemplate').mockReturnValue(delete$);
    vi.spyOn(adminApi, 'createBusinessShiftTemplate').mockReturnValue(
      throwError(() => ({ serverMessage: 'Name already used' })),
    );
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(BusinessesComponent);
    fixture.detectChanges();
    fixture.componentInstance.openShiftTemplates(sampleBusinesses[0]);
    tick();

    const dialog = TestBed.inject(Dialog).openDialogs[0]
      .componentInstance as BusinessShiftTemplatesDialogComponent;
    expect(toastSpy).toHaveBeenCalledWith('Templates down', { warn: true });

    dialog.loadTemplates();
    expect(listTplSpy).toHaveBeenCalledTimes(2);

    await dialog.deleteTemplate(sampleTemplates[0]);
    await dialog.deleteTemplate(sampleTemplates[0]);
    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(dialog.deletingIds().has('tpl-1')).toBe(true);
    delete$.error({ serverMessage: 'Template in use' });
    expect(dialog.deletingIds().size).toBe(0);
    expect(toastSpy).toHaveBeenCalledWith('Template in use', { warn: true });

    dialog.newTemplate();
    dialog.name.set('Weekend Shift');
    dialog.saveTemplate();
    expect(toastSpy).toHaveBeenCalledWith('Name already used', { warn: true });
    expect(dialog.isSaving()).toBe(false);
  });

  it('searches and pages through every business, not only the first 20', () => {
    const adminApi = TestBed.inject(AdminApiService);
    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listAllBusinesses').mockReturnValue(
      of(
        Array.from({ length: 45 }, (_, i) => ({
          ...sampleBusinesses[0],
          id: `b-${i + 1}`,
          name: `Kitchen ${i + 1}`,
        })),
      ),
    );
    const fixture = TestBed.createComponent(BusinessesComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance;
    const rows = () => (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr').length;

    expect(rows()).toBe(20);
    cmp.page.set(3);
    fixture.detectChanges();
    expect(rows()).toBe(5);

    cmp.setSearch('kitchen 45');
    fixture.detectChanges();
    expect(cmp.pageMeta().page).toBe(1);
    expect(cmp.pageRows().map((b) => b.id)).toEqual(['b-45']);
  });

  it('does not offer to lock out the business the platform admin belongs to', () => {
    localStorage.setItem('businessId', 'b-1');
    const adminApi = TestBed.inject(AdminApiService);
    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listAllBusinesses').mockReturnValue(of(sampleBusinesses));
    const fixture = TestBed.createComponent(BusinessesComponent);
    fixture.detectChanges();
    localStorage.removeItem('businessId');

    const [own, other] = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'),
    ).map((row) => row.textContent);
    expect(own).not.toContain('Deactivate');
    expect(own).not.toContain('Log out everyone');
    expect(other).toContain('Log out everyone');
  });
});
