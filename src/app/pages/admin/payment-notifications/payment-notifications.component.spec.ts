import { TestBed } from '@angular/core/testing';
import { AdminApiService, AdminBusiness, AdminWebhookEvent } from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrencyContextService } from '../../../core/currency-context.service';
import { PaymentNotificationsComponent } from './payment-notifications.component';
import { outcomeOf, providerName } from './webhook-labels';

describe('PaymentNotificationsComponent', () => {
  const event = (n: number): AdminWebhookEvent => ({
    id: `e-${n}`,
    provider: 'checkout-paystack',
    branchId: 'br-1',
    reference: `REF-${n}`,
    amountKobo: 150000,
    signatureStatus: 'verified',
    outcome: 'amount_mismatch',
    httpStatus: 200,
    createdAt: '2026-12-14T10:00:00.123Z',
  });
  const health = {
    provider: 'moniepoint',
    total: 9,
    settled: 4,
    invalidSignature: 2,
    unverifiable: 0,
    amountMismatch: 1,
    noBill: 0,
    errors: 0,
  };
  const api = {
    listWebhookEvents: vi.fn(),
    getWebhookHealth: vi.fn(),
    listAllBusinesses: () =>
      of([
        { id: 'b-1', name: 'Bistro', branches: [{ id: 'br-1', name: 'Main' }] } as AdminBusiness,
      ]),
  };
  const create = () => {
    const fixture = TestBed.createComponent(PaymentNotificationsComponent);
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    api.listWebhookEvents.mockReturnValue(of([event(1)]));
    api.getWebhookHealth.mockReturnValue(of([health]));
    TestBed.configureTestingModule({
      imports: [PaymentNotificationsComponent],
      providers: [
        { provide: AdminApiService, useValue: api },
        {
          provide: CurrencyContextService,
          useValue: { formatKobo: (k: number) => `NGN ${k / 100}` },
        },
      ],
    });
  });

  it('shows provider health and each message in plain words', () => {
    const text = (create().nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('3 problems');
    expect(text).toContain('2 not genuine, 1 wrong amount');
    expect(text).toContain('Paystack online payment');
    expect(text).toContain('Bistro, Main');
    expect(text).toContain('Wrong amount');
  });

  it('loads older ones without repeating any', () => {
    api.listWebhookEvents.mockReturnValueOnce(
      of(Array.from({ length: 50 }, (_, i) => event(i + 1))),
    );
    const cmp = create().componentInstance;
    expect(cmp.hasMore()).toBe(true);
    api.listWebhookEvents.mockReturnValueOnce(of([event(50), event(51)]));
    cmp.loadOlder();
    expect(api.listWebhookEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ before: '2026-12-14T10:00:00.124Z' }),
    );
    expect(cmp.events().length).toBe(51);
    expect(cmp.hasMore()).toBe(false);
  });

  it('keeps the newest filter when an older request answers late', () => {
    const cmp = create().componentInstance;
    const slow = new Subject<AdminWebhookEvent[]>();
    api.listWebhookEvents.mockReturnValueOnce(slow).mockReturnValueOnce(of([event(7)]));
    cmp.reload();
    cmp.reload();
    slow.next([event(1)]);
    expect(cmp.events().map((e) => e.id)).toEqual(['e-7']);
  });

  it('shows an error instead of an empty list', () => {
    api.listWebhookEvents.mockReturnValue(throwError(() => ({ serverMessage: 'Ledger down' })));
    const text = (create().nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Ledger down');
    expect(text).not.toContain('Nothing matches');
  });

  it('falls back to the raw name for anything new', () => {
    expect(providerName('checkout-newpay')).toBe('newpay online payment');
    expect(outcomeOf('brand_new').label).toBe('brand_new');
  });
});
