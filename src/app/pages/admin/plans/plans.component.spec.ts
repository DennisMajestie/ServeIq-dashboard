import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { AdminPlan, ENVIRONMENT_CONFIG, SubscriptionsApiService } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { ToastService } from '../../../core/toast.service';
import { DialogService } from '../../../ui/dialog.service';
import { PlansComponent } from './plans.component';

describe('PlansComponent', () => {
  let tick: () => void;

  const samplePlans: AdminPlan[] = [
    {
      id: 'plan-1',
      name: 'Pro',
      price: 3500000,
      currency: 'NGN',
      billingInterval: 'monthly',
      features: { maxTables: 20, maxWaiters: 15, reportingEnabled: true },
      isActive: true,
      paystackPlanCode: 'PLN_pro',
    },
    {
      id: 'plan-free',
      name: 'Starter',
      price: 0,
      currency: 'USD',
      billingInterval: 'yearly',
      features: { maxTables: 5, maxWaiters: 2, reportingEnabled: false },
      isActive: false,
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlansComponent],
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

  it('loads plans with <app-money>, creates via CDK dialog with double-submit guard, edits, toggles, and deletes', async () => {
    const subApi = TestBed.inject(SubscriptionsApiService);
    const dialogs = TestBed.inject(DialogService);
    const create$ = new Subject<AdminPlan>();

    const listSpy = vi.spyOn(subApi, 'getAllPlans').mockReturnValue(of(samplePlans));
    const createSpy = vi.spyOn(subApi, 'createPlan').mockReturnValue(create$);
    const updateSpy = vi.spyOn(subApi, 'updatePlan').mockReturnValue(of(samplePlans[0]));
    const toggleSpy = vi.spyOn(subApi, 'togglePlanActive').mockReturnValue(of(samplePlans[0]));
    const deleteSpy = vi.spyOn(subApi, 'deletePlan').mockReturnValue(of({ success: true }));

    const fixture = TestBed.createComponent(PlansComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('35,000.00');
    expect(text).not.toContain('35,000.00 NGN');
    expect(text).toContain('Free · USD');
    expect(text).toContain('20 tables · 15 staff · reports');

    // Open create dialog & validate
    fixture.componentInstance.openCreate();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const createDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const saveBtn = createDialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    saveBtn?.click();
    tick();
    expect(createDialog?.textContent).toContain('Plan name is required');

    const nameInput = createDialog?.querySelector<HTMLInputElement>('#plan-name input');
    const priceInput = createDialog?.querySelector<HTMLInputElement>('#plan-price input');
    if (nameInput && priceInput) {
      nameInput.value = 'Enterprise';
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      priceInput.value = '500';
      priceInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    saveBtn?.click();
    saveBtn?.click();
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith({
      name: 'Enterprise',
      price: 50000,
      currency: 'NGN',
      billing_interval: 'monthly',
      features: { maxTables: 0, maxWaiters: 0, reportingEnabled: true },
      is_active: true,
      paystack_plan_code: undefined,
    });

    create$.next(samplePlans[0]);
    create$.complete();
    tick();
    expect(listSpy).toHaveBeenCalledTimes(2);

    // Edit preserves existing payload without is_active
    fixture.componentInstance.edit(samplePlans[0]);
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();
    const editDialog = document.querySelector('.ui-dialog[role="dialog"]');
    editDialog?.querySelectorAll<HTMLElement>('[role="button"]')[1]?.click();
    tick();
    expect(updateSpy).toHaveBeenCalledWith('plan-1', {
      name: 'Pro',
      price: 3500000,
      currency: 'NGN',
      billing_interval: 'monthly',
      features: { maxTables: 20, maxWaiters: 15, reportingEnabled: true },
      paystack_plan_code: 'PLN_pro',
    });

    // Toggle and delete
    fixture.componentInstance.toggleActive(samplePlans[0]);
    expect(toggleSpy).toHaveBeenCalledWith('plan-1');

    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.remove(samplePlans[0]);
    expect(deleteSpy).toHaveBeenCalledWith('plan-1');
  });

  it('renders a non-NGN plan price once, without appending the currency code', () => {
    vi.spyOn(TestBed.inject(SubscriptionsApiService), 'getAllPlans').mockReturnValue(
      of([{ ...samplePlans[0], currency: 'EUR' }]),
    );

    const fixture = TestBed.createComponent(PlansComponent);
    fixture.detectChanges();

    const priceCell = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('td.num');
    expect(priceCell?.textContent).toContain('€');
    expect(priceCell?.textContent).not.toContain('EUR');
  });

  it('surfaces a load error and guards concurrent toggle/delete per plan', async () => {
    const subApi = TestBed.inject(SubscriptionsApiService);
    const dialogs = TestBed.inject(DialogService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    vi.spyOn(subApi, 'getAllPlans').mockReturnValue(throwError(() => ({ status: 500 })));
    const toggleSubject = new Subject<AdminPlan>();
    const toggleSpy = vi
      .spyOn(subApi, 'togglePlanActive')
      .mockReturnValue(toggleSubject.asObservable());
    const deleteSubject = new Subject<{ success: boolean }>();
    const deleteSpy = vi.spyOn(subApi, 'deletePlan').mockReturnValue(deleteSubject.asObservable());

    const fixture = TestBed.createComponent(PlansComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const loadMessages = toastSpy.mock.calls.map((call) => call[0]);
    expect(loadMessages).toContain('Failed to load plans');
    expect(fixture.componentInstance.isLoading()).toBe(false);

    // Double toggle for the same plan only fires once while in-flight.
    fixture.componentInstance.toggleActive(samplePlans[0]);
    fixture.componentInstance.toggleActive(samplePlans[0]);
    expect(toggleSpy).toHaveBeenCalledTimes(1);
    toggleSubject.next(samplePlans[0]);
    toggleSubject.complete();
    fixture.componentInstance.toggleActive(samplePlans[0]);
    expect(toggleSpy).toHaveBeenCalledTimes(2);

    // Double delete for the same plan only fires the request once.
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const first = fixture.componentInstance.remove(samplePlans[0]);
    const second = fixture.componentInstance.remove(samplePlans[0]);
    await new Promise((r) => setTimeout(r, 0));
    expect(deleteSpy).toHaveBeenCalledTimes(1);
    deleteSubject.next({ success: true });
    deleteSubject.complete();
    await Promise.all([first, second]);
    expect(deleteSpy).toHaveBeenCalledTimes(1);
  });

  it('surfaces mutation errors and enforces superAdminGuard', async () => {
    const subApi = TestBed.inject(SubscriptionsApiService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);

    vi.spyOn(subApi, 'getAllPlans').mockReturnValue(of(samplePlans));
    vi.spyOn(subApi, 'togglePlanActive').mockReturnValue(throwError(() => new Error('500')));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(PlansComponent);
    fixture.detectChanges();
    fixture.componentInstance.toggleActive(samplePlans[0]);
    expect(toastSpy).toHaveBeenCalledWith('Update Failed', { warn: true });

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
  });
});
