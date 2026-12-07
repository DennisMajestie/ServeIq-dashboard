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
import { Observable, Subject, firstValueFrom, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { DialogService } from '../../../ui/dialog.service';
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

  it('filters businesses, computes KPIs, toggles active state, extends subscriptions, and impersonates to /dashboard', () => {
    const adminApi = TestBed.inject(AdminApiService);
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);

    vi.spyOn(adminApi, 'getStats').mockReturnValue(of(sampleStats));
    vi.spyOn(adminApi, 'listBusinesses').mockReturnValue(
      of({ data: sampleBusinesses, meta: { total: 2 } }),
    );
    const toggleSpy = vi
      .spyOn(adminApi, 'toggleBusinessActive')
      .mockReturnValue(of({ ...sampleBusinesses[0], isActive: false }));
    const extendSpy = vi
      .spyOn(adminApi, 'extendSubscription')
      .mockReturnValue(of({ success: true }));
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

    // Toggle active
    fixture.componentInstance.toggleActive(sampleBusinesses[0]);
    expect(toggleSpy).toHaveBeenCalledWith('b-1', false);
    expect(fixture.componentInstance.businesses()[0].isActive).toBe(false);

    // Extend subscription (30 days)
    fixture.componentInstance.extendSubscription(sampleBusinesses[1]);
    expect(extendSpy).toHaveBeenCalledWith('b-2', 30);
    expect(fixture.componentInstance.subStatus(fixture.componentInstance.businesses()[1])).toBe(
      'active',
    );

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
    vi.spyOn(adminApi, 'listBusinesses').mockReturnValue(
      of({ data: sampleBusinesses, meta: { total: 2 } }),
    );
    const listTplSpy = vi
      .spyOn(adminApi, 'listBusinessShiftTemplates')
      .mockReturnValue(of(sampleTemplates));
    const create$ = new Subject<ShiftTemplate>();
    const createTplSpy = vi
      .spyOn(adminApi, 'createBusinessShiftTemplate')
      .mockReturnValue(create$);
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
    const newBtn = Array.from(dialogEl?.querySelectorAll<HTMLElement>('[role="button"]') ?? []).find(
      (b) => b.textContent?.includes('New Shift Template'),
    );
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
});
