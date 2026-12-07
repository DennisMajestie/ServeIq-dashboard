import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  DeliveryJob,
  DeliveriesApiService,
  ENVIRONMENT_CONFIG,
  RidersApiService,
} from '@ombria/shared';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { DeliveryBoardComponent } from './delivery-board.component';

describe('DeliveryBoardComponent', () => {
  const job: DeliveryJob = {
    id: 'd-1',
    tabId: 'tab-1',
    branchId: 'br-1',
    status: 'pending',
    feeKobo: 100000,
    payoutKobo: 70000,
    createdAt: new Date().toISOString(),
    customerName: 'Ada',
    deliveryDetails: { address: '1 Main Street', phone: '+2348012345678', notes: 'Ring bell' },
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DeliveryBoardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const api = TestBed.inject(DeliveriesApiService);
    const riders = TestBed.inject(RidersApiService);
    const available = vi.spyOn(api, 'available').mockReturnValue(of([job]));
    const accept = vi.spyOn(api, 'accept').mockReturnValue(of(job));
    const deliver = vi.spyOn(api, 'deliver').mockReturnValue(of(job));
    const toggle = vi
      .spyOn(riders, 'toggleOnline')
      .mockReturnValue(of({ riderId: 'r-1', isOnline: true }));
    return { api, riders, available, accept, deliver, toggle };
  }

  it('loads unscoped available jobs and renders money via app-money', () => {
    stubApis();
    const fixture = TestBed.createComponent(DeliveryBoardComponent);
    fixture.detectChanges();
    fixture.destroy();

    expect(fixture.componentInstance.availableJobs()).toEqual([job]);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);
    expect(host.textContent).toContain('700.00');
  });

  it('guards accept until the request completes', () => {
    const api = stubApis();
    const pending = new Subject<DeliveryJob>();
    api.accept.mockReturnValue(pending.asObservable());
    const fixture = TestBed.createComponent(DeliveryBoardComponent);
    fixture.detectChanges();

    fixture.componentInstance.accept(job);
    fixture.componentInstance.accept(job);
    expect(api.accept).toHaveBeenCalledTimes(1);
    pending.next(job);
    pending.complete();
    expect(fixture.componentInstance.accepting()).toBe('');
  });

  it('marks handed over and maps delivery statuses', () => {
    const api = stubApis();
    const fixture = TestBed.createComponent(DeliveryBoardComponent);
    fixture.detectChanges();

    fixture.componentInstance.deliver(job);
    expect(api.deliver).toHaveBeenCalledWith('d-1');
    expect(fixture.componentInstance.statusLabel('out_for_delivery')).toBe('Out for delivery');
    expect(fixture.componentInstance.statusLabel('handed_over')).toBe('Awaiting confirmation');
  });

  it('guards the online toggle until in-flight finishes and persists its result', () => {
    const api = stubApis();
    const pending = new Subject<{ riderId: string; isOnline: boolean }>();
    api.toggle.mockReturnValue(pending.asObservable());
    const toasts = TestBed.inject(ToastService);
    vi.spyOn(toasts, 'toast');
    const fixture = TestBed.createComponent(DeliveryBoardComponent);
    fixture.detectChanges();

    fixture.componentInstance.toggleOnline();
    fixture.componentInstance.toggleOnline();
    expect(api.toggle).toHaveBeenCalledTimes(1);
    pending.next({ riderId: 'r-1', isOnline: true });
    pending.complete();
    expect(localStorage.getItem('rider_online')).toBe('true');
    expect(fixture.componentInstance.togglingOnline()).toBe(false);
  });
});
