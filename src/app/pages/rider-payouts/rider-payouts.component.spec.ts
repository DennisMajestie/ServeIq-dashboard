import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  ENVIRONMENT_CONFIG,
  PayoutBatch,
  PayoutBatchStatus,
  PayoutProvider,
  RiderPendingPayout,
  RidersApiService,
} from '@ombria/shared';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { DialogService } from '../../ui/dialog.service';
import { RiderPayoutActionsService } from './rider-payout-actions.service';
import {
  RiderPayoutDetailDialogComponent,
  RiderPayoutDetailDialogData,
} from './rider-payout-detail-dialog.component';
import { RiderPayoutsComponent } from './rider-payouts.component';

describe('RiderPayoutsComponent', () => {
  const pending: RiderPendingPayout = {
    riderId: 'r-1',
    riderName: 'Tunde',
    pendingDeliveries: 3,
    totalPayoutKobo: 450000,
  };

  const batch: PayoutBatch = {
    id: 'b-1',
    businessId: 'biz-1',
    riderId: 'r-1',
    provider: PayoutProvider.MANUAL,
    providerBatchId: null,
    totalKobo: 450000,
    status: PayoutBatchStatus.PENDING,
    failureReason: null,
    createdBy: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RiderPayoutsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  function stubApi() {
    const api = TestBed.inject(RidersApiService);
    const list = vi.spyOn(api, 'getPendingPayouts').mockReturnValue(of([pending]));
    vi.spyOn(api, 'getRiderPendingPayouts').mockReturnValue(
      of({ deliveries: [], totalPayoutKobo: 0 }),
    );
    vi.spyOn(api, 'getRiderLedger').mockReturnValue(of([]));
    vi.spyOn(api, 'getRiderPayoutBatches').mockReturnValue(of([batch]));
    const process = vi
      .spyOn(api, 'processRiderPayout')
      .mockReturnValue(of({ batch, deliveriesPaid: 3, totalKobo: 450000 }));
    const complete = vi.spyOn(api, 'completePayoutBatch').mockReturnValue(of(batch));
    return { api, list, process, complete };
  }

  it('loads pending payouts without a branch argument and renders money via app-money', () => {
    const api = stubApi();
    const fixture = TestBed.createComponent(RiderPayoutsComponent);
    fixture.detectChanges();

    expect(api.list).toHaveBeenCalledWith();
    expect(fixture.componentInstance.pending()).toEqual([pending]);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);
    expect(host.textContent).toContain('4,500.00');
    expect(host.textContent).toContain('1,500.00');
    expect(fixture.componentInstance.averagePayoutKobo(pending)).toBe(150000);
  });

  it('processes a payout with the selected provider and reference, once', () => {
    const api = stubApi();
    const inFlight = new Subject<{
      batch: PayoutBatch;
      deliveriesPaid: number;
      totalKobo: number;
    }>();
    api.process.mockReturnValue(inFlight.asObservable());
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockReturnValue({
      closed: of({ provider: PayoutProvider.PAYSTACK, providerBatchId: 'ref-1' }),
    } as any);
    TestBed.createComponent(RiderPayoutsComponent).detectChanges();
    const actions = TestBed.inject(RiderPayoutActionsService);

    actions.process(pending, () => undefined);
    actions.process(pending, () => undefined);
    expect(api.process).toHaveBeenCalledTimes(1);
    expect(api.process).toHaveBeenCalledWith('r-1', {
      provider: PayoutProvider.PAYSTACK,
      providerBatchId: 'ref-1',
    });
    inFlight.next({ batch, deliveriesPaid: 3, totalKobo: 450000 });
    inFlight.complete();
  });

  it('opens the detail dialog with a change callback', () => {
    stubApi();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open');
    const fixture = TestBed.createComponent(RiderPayoutsComponent);
    fixture.detectChanges();

    fixture.componentInstance.viewDetails(pending);
    expect(open).toHaveBeenCalledWith(
      RiderPayoutDetailDialogComponent,
      expect.objectContaining<RiderPayoutDetailDialogData>({ rider: pending }),
    );
  });

  it('has no in-flight guard on Mark Completed', () => {
    const api = stubApi();
    const actions = TestBed.inject(RiderPayoutActionsService);
    const fixture = TestBed.createComponent(RiderPayoutsComponent);
    fixture.detectChanges();

    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of('batch-ref') } as any);

    actions.complete(batch, () => undefined);
    expect(api.complete).toHaveBeenCalledWith('b-1', { providerBatchId: 'batch-ref' });
    api.complete.mockClear();
    actions.complete(batch, () => undefined);
    expect(api.complete).toHaveBeenCalledTimes(1);
  });
});
