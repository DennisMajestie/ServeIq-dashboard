import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { SubscriptionService } from '../../core/subscription.service';
import { PaymentSuccessComponent } from './payment-success.component';

describe('PaymentSuccessComponent', () => {
  function setupRoute(params: Record<string, string>) {
    TestBed.configureTestingModule({
      imports: [PaymentSuccessComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(params) } },
        },
      ],
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it('verifies reference from query params, reloads subscription, and redirects after 10s', () => {
    setupRoute({ reference: 'ref-123' });
    sessionStorage.setItem('serveiq_subscription_ref', 'ref-123');
    const subs = TestBed.inject(SubscriptionService);
    const router = TestBed.inject(Router);
    const verifySpy = vi.spyOn(subs, 'verify').mockReturnValue(of({} as any));
    const loadSpy = vi.spyOn(subs, 'load').mockImplementation(() => undefined);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(PaymentSuccessComponent);
    fixture.detectChanges();

    expect(verifySpy).toHaveBeenCalledWith('ref-123');
    expect(sessionStorage.getItem('serveiq_subscription_ref')).toBeNull();
    expect(loadSpy).toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(fixture.componentInstance.seconds()).toBe(9);

    vi.advanceTimersByTime(9000);
    expect(navSpy).toHaveBeenCalledWith(['/dashboard']);
    fixture.destroy();
  });

  it('skips verify when no reference is present and surfaces fallback error on failure', () => {
    setupRoute({});
    const subs = TestBed.inject(SubscriptionService);
    const verifySpy = vi.spyOn(subs, 'verify');

    const fixture = TestBed.createComponent(PaymentSuccessComponent);
    fixture.detectChanges();
    expect(verifySpy).not.toHaveBeenCalled();
    fixture.destroy();

    TestBed.resetTestingModule();
    setupRoute({ trxref: 'trx-9' });
    const subs2 = TestBed.inject(SubscriptionService);
    vi.spyOn(subs2, 'verify').mockReturnValue(
      throwError(() => ({ message: 'Server Error 400', serverMessage: 'Invalid ref', statusCode: 400 })),
    );
    const fixture2 = TestBed.createComponent(PaymentSuccessComponent);
    fixture2.detectChanges();
    expect(fixture2.componentInstance.verifyError()).toBe('Invalid ref');
    fixture2.destroy();
  });

  it('starts the countdown only after verification succeeds and never after a failure (#58)', () => {
    setupRoute({ reference: 'ref-7' });
    const subs = TestBed.inject(SubscriptionService);
    const router = TestBed.inject(Router);
    const verify$ = new Subject<any>();
    vi.spyOn(subs, 'verify').mockReturnValue(verify$);
    vi.spyOn(subs, 'load').mockImplementation(() => undefined);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(PaymentSuccessComponent);
    fixture.detectChanges();
    vi.advanceTimersByTime(15000);
    expect(fixture.componentInstance.seconds()).toBe(10);
    expect(fixture.componentInstance.redirecting()).toBe(false);
    expect(navSpy).not.toHaveBeenCalled();

    verify$.next({});
    verify$.complete();
    expect(fixture.componentInstance.redirecting()).toBe(true);
    vi.advanceTimersByTime(10000);
    expect(navSpy).toHaveBeenCalledWith(['/dashboard']);
    fixture.destroy();

    TestBed.resetTestingModule();
    setupRoute({ reference: 'ref-8' });
    const subs2 = TestBed.inject(SubscriptionService);
    const nav2 = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(subs2, 'verify').mockReturnValue(throwError(() => ({ serverMessage: 'Declined' })));
    const fixture2 = TestBed.createComponent(PaymentSuccessComponent);
    fixture2.detectChanges();
    vi.advanceTimersByTime(15000);
    expect(fixture2.componentInstance.verifyError()).toBe('Declined');
    expect(fixture2.componentInstance.redirecting()).toBe(false);
    expect(nav2).not.toHaveBeenCalled();
    fixture2.destroy();
  });
});
