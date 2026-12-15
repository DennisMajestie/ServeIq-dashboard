import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { AdminApiService, AdminBusiness, AdminPlan, SubscriptionsApiService } from '@ombria/shared';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrencyContextService } from '../../../core/currency-context.service';
import { SubscriptionDialogComponent } from './subscription-dialog.component';

describe('SubscriptionDialogComponent', () => {
  const api = {
    extendSubscription: vi.fn(() => of({})),
    grantSubscription: vi.fn(() => of({})),
    extendGrace: vi.fn(() => of({})),
  };
  const ref = { close: vi.fn() };
  const submit = new Event('submit');

  const create = (over: Partial<AdminBusiness>) => {
    TestBed.configureTestingModule({
      imports: [SubscriptionDialogComponent],
      providers: [
        {
          provide: CurrencyContextService,
          useValue: { formatKobo: (k: number) => `NGN ${k / 100}` },
        },
        { provide: AdminApiService, useValue: api },
        {
          provide: SubscriptionsApiService,
          useValue: {
            getAllPlans: () =>
              of([
                { id: 'p-1', name: 'Pro', price: 3500000, currency: 'NGN', isActive: true },
                { id: 'p-2', name: 'Old', price: 100, currency: 'NGN', isActive: false },
              ] as AdminPlan[]),
          },
        },
        { provide: DialogRef, useValue: ref },
        {
          provide: DIALOG_DATA,
          useValue: {
            business: {
              id: 'b-1',
              name: 'Bistro',
              subscriptionStatus: 'active',
              subscriptionExpiresAt: '2027-06-01T12:00:00Z',
              branches: [{ id: 'br-1', name: 'Main' }],
              ...over,
            },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(SubscriptionDialogComponent);
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it('warns before days from today would cut the time already paid for', () => {
    const fixture = create({});
    const cmp = fixture.componentInstance;
    expect(cmp.shortens()).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('This takes time away');

    cmp.days.set('400');
    expect(cmp.shortens()).toBe(false);
    cmp.submit(submit);
    expect(api.extendSubscription).toHaveBeenCalledWith('b-1', 400);
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('does not warn when the subscription has already ended', () => {
    const cmp = create({ subscriptionStatus: 'expired' }).componentInstance;
    expect(cmp.shortens()).toBe(false);
  });

  it('offers only active plans and grants until the end of the chosen day', () => {
    const cmp = create({}).componentInstance;
    cmp.setMode('plan');
    expect(cmp.planOptions().map((o) => o.value)).toEqual(['p-1']);
    expect(cmp.canSave()).toBe(false);
    cmp.planId.set('p-1');
    cmp.endDate.set('2026-12-01');
    expect(cmp.canSave()).toBe(false);
    cmp.endDate.set('2027-12-31');
    cmp.submit(submit);
    expect(api.grantSubscription).toHaveBeenCalledWith(
      'br-1',
      'p-1',
      new Date('2027-12-31T23:59:59').toISOString(),
    );
  });

  it('makes a business with several branches choose one, and cannot set days alone', () => {
    const cmp = create({
      branches: [
        { id: 'br-1', name: 'Main' },
        { id: 'br-2', name: 'Second' },
      ],
    }).componentInstance;
    expect(cmp.modes.map((m) => m.value)).toEqual(['plan', 'grace']);
    cmp.setMode('grace');
    cmp.days.set('7');
    expect(cmp.canSave()).toBe(false);
    cmp.branchId.set('br-2');
    cmp.submit(submit);
    expect(api.extendGrace).toHaveBeenCalledWith('br-2', 7);
  });

  it('refuses days outside the allowed range and saves once', () => {
    const cmp = create({}).componentInstance;
    for (const bad of ['', '0', '1.5', '3651']) {
      cmp.days.set(bad);
      expect(cmp.canSave()).toBe(false);
    }
    cmp.days.set('3650');
    const pending = new Subject<object>();
    api.extendSubscription.mockReturnValue(pending);
    cmp.submit(submit);
    cmp.submit(submit);
    expect(api.extendSubscription).toHaveBeenCalledTimes(1);
  });
});
