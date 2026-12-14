import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CheckoutApiService } from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrencyContextService } from '../../core/currency-context.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { OnlinePaymentsComponent } from './online-payments.component';
import { PaymentAttentionComponent } from './payment-attention.component';

const api = { providers: vi.fn(), saveProvider: vi.fn(), attention: vi.fn(), resolve: vi.fn() };
const toast = vi.fn();
const confirm = vi.fn();
const paystack = (over: object = {}) => ({
  id: 'paystack',
  label: 'Paystack',
  enabled: true,
  mode: 'live',
  hiddenReason: null,
  notifyUrl: 'https://api.test/notify/br-1',
  fields: [{ key: 'secret_key', label: 'Secret key', secret: true, value: '••••ab12' }],
  ...over,
});
const text = (f: ComponentFixture<unknown>) => (f.nativeElement as HTMLElement).textContent ?? '';

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  toast.mockReset();
  confirm.mockReset().mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      { provide: CheckoutApiService, useValue: api },
      { provide: ToastService, useValue: { toast } },
      { provide: DialogService, useValue: { confirm } },
      {
        provide: CurrencyContextService,
        useValue: { formatKobo: (kobo: number) => `₦${(kobo / 100).toFixed(2)}` },
      },
    ],
  });
});

describe('OnlinePaymentsComponent', () => {
  const open = (branchId = 'br-1') => {
    const fixture = TestBed.createComponent(OnlinePaymentsComponent);
    fixture.componentRef.setInput('branchId', branchId);
    fixture.detectChanges();
    return fixture;
  };

  it('shows the saved state and the webhook address, with the key masked', () => {
    api.providers.mockReturnValue(of([paystack()]));
    const fixture = open();
    const host = fixture.nativeElement as HTMLElement;
    expect(api.providers).toHaveBeenCalledWith('br-1');
    expect(text(fixture)).toContain('https://api.test/notify/br-1');
    const key = host.querySelector<HTMLInputElement>('#op-paystack-secret_key');
    expect(key?.type).toBe('password');
    expect(key?.value).toBe('••••ab12');
    expect(host.querySelector('select')?.value).toBe('live');
  });

  it('asks before taking real money, and sends nothing when the answer is no', async () => {
    api.providers.mockReturnValue(of([paystack()]));
    const fixture = open();
    confirm.mockResolvedValueOnce(false);
    await fixture.componentInstance.save(paystack() as any);
    expect(api.saveProvider).not.toHaveBeenCalled();
    expect(fixture.componentInstance.saving()).toBe('');

    api.saveProvider.mockReturnValue(of(paystack()));
    fixture.componentInstance.setKey('paystack', 'secret_key', 'sk_live_new');
    await fixture.componentInstance.save(paystack() as any);
    expect(api.saveProvider).toHaveBeenCalledWith('br-1', 'paystack', {
      enabled: true,
      mode: 'live',
      keys: { secret_key: 'sk_live_new' },
    });
    // The new key is not left readable on the page.
    expect(fixture.componentInstance.drafts()['paystack'].keys['secret_key']).toBe('••••ab12');
  });

  it('saves once however often it is tapped, and shows why it failed', async () => {
    api.providers.mockReturnValue(of([paystack({ mode: 'test' })]));
    const fixture = open();
    const pending = new Subject<any>();
    api.saveProvider.mockReturnValue(pending);
    await fixture.componentInstance.save(paystack() as any);
    await fixture.componentInstance.save(paystack() as any);
    expect(confirm).not.toHaveBeenCalled();
    expect(api.saveProvider).toHaveBeenCalledTimes(1);
    pending.error({ serverMessage: 'This is a live key' });
    expect(toast).toHaveBeenCalledWith('This is a live key', { warn: true });
    expect(fixture.componentInstance.saving()).toBe('');
  });

  it('never shows one branch the keys of another', () => {
    const slow = new Subject<any>();
    api.providers.mockReturnValueOnce(slow).mockReturnValueOnce(of([paystack({ label: 'Lekki' })]));
    const fixture = open();
    fixture.componentRef.setInput('branchId', 'br-2');
    fixture.detectChanges();
    slow.next([paystack({ label: 'Main' })]);
    fixture.detectChanges();
    expect(api.providers).toHaveBeenLastCalledWith('br-2');
    expect(text(fixture)).toContain('Lekki');
    expect(text(fixture)).not.toContain('Main');
  });

  it('offers another try when loading fails', () => {
    api.providers.mockReturnValue(throwError(() => new Error('x')));
    expect(text(open())).toContain('Try again');
  });
});

describe('PaymentAttentionComponent', () => {
  const row = {
    id: 'a-1',
    place: 'Table 5',
    payerName: 'Ada',
    providerLabel: 'OPay',
    reference: 'SVQ1',
    providerReference: null,
    paidAmountKobo: 400000,
    expectedAmountKobo: 500000,
    billPaid: false,
    advice: 'Collect the rest or refund it.',
    at: '2026-12-14T10:00:00Z',
  };
  const open = () => {
    const fixture = TestBed.createComponent(PaymentAttentionComponent);
    fixture.componentRef.setInput('branchId', 'br-1');
    fixture.detectChanges();
    return fixture;
  };

  it('stays out of the way when there is nothing to do', () => {
    api.attention.mockReturnValue(of([]));
    expect(text(open()).trim()).toBe('');
  });

  it('says what arrived, and clears it once someone says what they did', () => {
    api.attention.mockReturnValue(of([row]));
    api.resolve.mockReturnValue(of({ resolved: true }));
    const fixture = open();
    expect(text(fixture)).toContain('₦4000.00');
    expect(text(fixture)).toContain('Collect the rest or refund it.');

    fixture.componentInstance.resolve(row);
    expect(api.resolve).not.toHaveBeenCalled();
    fixture.componentInstance.setNote('a-1', ' Refunded ');
    fixture.componentInstance.resolve(row);
    expect(api.resolve).toHaveBeenCalledWith('br-1', 'a-1', 'Refunded');
    fixture.detectChanges();
    expect(text(fixture).trim()).toBe('');
  });

  it('does not stay quiet when it cannot check', () => {
    api.attention.mockReturnValue(throwError(() => new Error('x')));
    expect(text(open())).toContain('could not check');
  });
});
