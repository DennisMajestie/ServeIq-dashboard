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
import {
  Business,
  BusinessApiService,
  ENVIRONMENT_CONFIG,
  InitializeSubscriptionResponse,
  Subscription,
  SubscriptionPlan,
} from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { SubscriptionService } from '../../core/subscription.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { BillingComponent } from './billing.component';

describe('BillingComponent', () => {
  const sampleBusiness: Business = {
    id: 'biz-1',
    name: 'Ombria Bistro',
    type: 'restaurant',
    currency: 'NGN',
  };

  const freePlan: SubscriptionPlan = {
    id: 'plan-free',
    name: 'Starter',
    price: 0,
    currency: 'NGN',
    billingInterval: 'monthly',
    features: { maxTables: 5, maxWaiters: 2, reportingEnabled: false },
    isActive: true,
  };

  const pastDueSub: Subscription = {
    id: 'sub-1',
    branchId: 'br-1',
    planId: 'plan-pro',
    status: 'past_due',
    trialEndsAt: null,
    currentPeriodStart: '2026-01-01T00:00:00Z',
    currentPeriodEnd: '2026-02-01T00:00:00Z',
    gracePeriodEndsAt: null,
    canceledAt: null,
    plan: {
      id: 'plan-pro',
      name: 'Pro',
      price: 3500000,
      currency: 'NGN',
      billingInterval: 'monthly',
      features: { maxTables: 20, maxWaiters: 15, reportingEnabled: true },
      isActive: true,
    },
  };

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BillingComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('loads plans with NGN Pro/Enterprise fallbacks, renders money via <app-money>, and initializes paid plans with double-submit guard', () => {
    const businessApi = TestBed.inject(BusinessApiService);
    const subService = TestBed.inject(SubscriptionService);

    vi.spyOn(businessApi, 'getBusiness').mockReturnValue(of(sampleBusiness));
    vi.spyOn(subService, 'load').mockImplementation(() => {
      subService.subscription.set(null);
      subService.loading.set(false);
    });
    vi.spyOn(subService, 'loadPlans').mockImplementation(() => {
      subService.plans.set([freePlan]);
      subService.plansLoading.set(false);
    });

    const init$ = new Subject<InitializeSubscriptionResponse>();
    const initSpy = vi.spyOn(subService, 'initializePlan').mockReturnValue(init$);

    const fixture = TestBed.createComponent(BillingComponent);
    const redirectSpy = vi
      .spyOn(fixture.componentInstance as unknown as { redirectToAuthorization: (u: string) => void }, 'redirectToAuthorization')
      .mockImplementation(() => undefined);
    fixture.detectChanges();

    const filtered = fixture.componentInstance.filteredPlans();
    expect(filtered.map((p) => p.name)).toEqual(['Starter', 'Pro', 'Enterprise']);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('35,000.00');
    expect(text).toContain('100,000.00');
    expect(text).toContain('Start Free');

    // Paid plan double-submit guard
    const proPlan = filtered.find((p) => p.name === 'Pro')!;
    fixture.componentInstance.selectPlan(proPlan);
    fixture.componentInstance.selectPlan(proPlan);
    expect(initSpy).toHaveBeenCalledTimes(1);
    expect(initSpy).toHaveBeenCalledWith(
      'fallback-pro-NGN',
      `${window.location.origin}/payment-success`,
    );

    init$.next({
      authorizationUrl: 'https://paystack.example/auth',
      reference: 'ref-123',
      accessCode: 'acc-1',
    });
    init$.complete();

    expect(sessionStorage.getItem('serveiq_subscription_ref')).toBe('ref-123');
    expect(redirectSpy).toHaveBeenCalledWith('https://paystack.example/auth');
    expect(fixture.componentInstance.isProcessing()).toBe(false);
  });

  it('activates free plans, supports overdue/retry/cancel via DialogService, and enforces view_billing guard', async () => {
    const businessApi = TestBed.inject(BusinessApiService);
    const subService = TestBed.inject(SubscriptionService);
    const dialogs = TestBed.inject(DialogService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(businessApi, 'getBusiness').mockReturnValue(of(sampleBusiness));
    const loadSpy = vi.spyOn(subService, 'load').mockImplementation(() => {
      subService.subscription.set(pastDueSub);
      subService.loading.set(false);
    });
    vi.spyOn(subService, 'loadPlans').mockImplementation(() => {
      subService.plans.set([freePlan]);
      subService.plansLoading.set(false);
    });

    const fixture = TestBed.createComponent(BillingComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Retry Payment');

    // Cancel subscription confirm flow
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const cancelSpy = vi.spyOn(subService, 'cancel').mockReturnValue(of(pastDueSub));
    const toastSpy = vi.spyOn(toasts, 'toast');

    await fixture.componentInstance.cancelSubscription();
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(toastSpy).toHaveBeenCalledWith('Subscription canceled');
    expect(loadSpy).toHaveBeenCalledTimes(2);

    // Free plan error surfacing
    vi.spyOn(subService, 'initializePlan').mockReturnValue(throwError(() => ({})));
    fixture.componentInstance.selectPlan(freePlan);
    expect(toastSpy).toHaveBeenCalledWith('Failed to activate plan', { warn: true });

    // Role / permission guard
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_billing');
    const guard = permissionGuard('view_billing');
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

  function stubBilling(sub: Subscription | null = null) {
    const businessApi = TestBed.inject(BusinessApiService);
    const subService = TestBed.inject(SubscriptionService);
    const toasts = TestBed.inject(ToastService);
    vi.spyOn(subService, 'load').mockImplementation(() => {
      subService.subscription.set(sub);
      subService.loading.set(false);
    });
    vi.spyOn(subService, 'loadPlans').mockImplementation(() => {
      subService.plans.set([freePlan]);
      subService.plansLoading.set(false);
    });
    const toastSpy = vi.spyOn(toasts, 'toast');
    return { businessApi, subService, toastSpy };
  }

  it('surfaces a failed business load with the server message (#59)', () => {
    const { businessApi, toastSpy } = stubBilling();
    vi.spyOn(businessApi, 'getBusiness').mockReturnValue(
      throwError(() => ({ serverMessage: 'Business not found' })),
    );
    const fixture = TestBed.createComponent(BillingComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.businessLoading()).toBe(false);
    expect(toastSpy).toHaveBeenCalledWith('Business not found', { warn: true });
  });

  it('shows the server message when plan activation, payment or cancel fail (#59)', async () => {
    const { businessApi, subService, toastSpy } = stubBilling();
    vi.spyOn(businessApi, 'getBusiness').mockReturnValue(of(sampleBusiness));
    const fixture = TestBed.createComponent(BillingComponent);
    fixture.detectChanges();

    const init = vi
      .spyOn(subService, 'initializePlan')
      .mockReturnValue(throwError(() => ({ serverMessage: 'Plan is inactive' })));
    fixture.componentInstance.selectPlan(freePlan);
    expect(toastSpy).toHaveBeenCalledWith('Plan is inactive', { warn: true });

    init.mockReturnValue(throwError(() => ({ serverMessage: 'Paystack is unavailable' })));
    fixture.componentInstance.selectPlan(pastDueSub.plan!);
    expect(toastSpy).toHaveBeenCalledWith('Paystack is unavailable', { warn: true });

    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    vi.spyOn(subService, 'cancel').mockReturnValue(
      throwError(() => ({ serverMessage: 'No active subscription' })),
    );
    await fixture.componentInstance.cancelSubscription();
    expect(toastSpy).toHaveBeenCalledWith('No active subscription', { warn: true });
    expect(fixture.componentInstance.isCancelling()).toBe(false);
  });

  it('blocks a second cancel while the first is in flight (#59)', async () => {
    const { businessApi, subService } = stubBilling();
    vi.spyOn(businessApi, 'getBusiness').mockReturnValue(of(sampleBusiness));
    const confirm = vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    const cancel$ = new Subject<Subscription>();
    const cancel = vi.spyOn(subService, 'cancel').mockReturnValue(cancel$);
    const fixture = TestBed.createComponent(BillingComponent);
    fixture.detectChanges();

    // Second click lands while the confirmation is still open.
    await Promise.all([
      fixture.componentInstance.cancelSubscription(),
      fixture.componentInstance.cancelSubscription(),
    ]);
    // Third click lands while the cancel request is pending.
    await fixture.componentInstance.cancelSubscription();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.isCancelling()).toBe(true);

    cancel$.next(pastDueSub);
    cancel$.complete();
    expect(fixture.componentInstance.isCancelling()).toBe(false);
  });

  it('releases the cancel guard when the confirmation is dismissed (#59)', async () => {
    const { businessApi, subService } = stubBilling();
    vi.spyOn(businessApi, 'getBusiness').mockReturnValue(of(sampleBusiness));
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(false);
    const cancel = vi.spyOn(subService, 'cancel');
    const fixture = TestBed.createComponent(BillingComponent);
    fixture.detectChanges();

    await fixture.componentInstance.cancelSubscription();
    expect(cancel).not.toHaveBeenCalled();
    expect(fixture.componentInstance.isCancelling()).toBe(false);
  });
});
