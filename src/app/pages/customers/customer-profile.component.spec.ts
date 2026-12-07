import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import {
  CustomerProfile,
  CustomerSource,
  CustomerStatus,
  CustomersApiService,
  ENVIRONMENT_CONFIG,
} from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { PermissionService } from '../../core/permission.service';
import { CustomerProfileComponent } from './customer-profile.component';

describe('CustomerProfileComponent', () => {
  const sampleProfile: CustomerProfile = {
    customer: {
      id: 'c-1',
      businessId: 'b-1',
      originBranchId: 'br-1',
      fullName: 'Ada Okafor',
      phoneNumber: '+2348012345678',
      phoneLast4: '5678',
      customerCode: 'CU-1',
      referralCode: 'REF-1',
      status: CustomerStatus.ACTIVE,
      source: CustomerSource.QR,
      registeredAt: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-01T00:00:00Z',
    },
    consent: { marketingConsent: true, source: CustomerSource.QR },
    stats: {
      totalVisits: 2,
      totalSpendKobo: 100000,
      lastVisitAt: '2026-02-01T00:00:00Z',
      pointsBalance: 40,
      availableRewards: 1,
    },
    visits: [
      {
        id: 'v-1',
        branchId: 'br-1',
        customerId: 'c-1',
        billId: 'bill-1',
        visitedAt: '2026-02-01T00:00:00Z',
        orderCount: 3,
        subtotalKobo: 45000,
        totalKobo: 50000,
      },
    ],
    bills: [
      {
        id: 'bill-1',
        tabId: 'tab-1',
        branchId: 'br-1',
        subtotalKobo: 45000,
        serviceChargeKobo: 0,
        serviceChargePercent: 0,
        discountKobo: 0,
        totalKobo: 50000,
        paymentStatus: 'paid',
        createdAt: new Date('2026-02-01T00:00:00Z'),
      },
    ],
    activity: [{ type: 'order', at: '2026-02-01T00:00:00Z', branchId: 'br-1', totalKobo: 50000 }],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerProfileComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'c-1' }) } },
        },
      ],
    }).compileComponents();
  });

  function stubApi() {
    const api = TestBed.inject(CustomersApiService);
    const permissions = TestBed.inject(PermissionService);
    vi.spyOn(permissions, 'hasPermission').mockReturnValue(true);
    const getSpy = vi.spyOn(api, 'getProfile').mockReturnValue(of(sampleProfile));
    const updateSpy = vi.spyOn(api, 'update').mockReturnValue(of(sampleProfile));
    const consentSpy = vi.spyOn(api, 'setConsent').mockReturnValue(of(sampleProfile));
    return { api, permissions, getSpy, updateSpy, consentSpy };
  }

  it('loads the profile from route id, renders money via app-money, and switches tabs including timeline', async () => {
    const { getSpy } = stubApi();
    const fixture = TestBed.createComponent(CustomerProfileComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getSpy).toHaveBeenCalledWith('c-1');
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Ada Okafor');
    expect(host.textContent).toContain('1,000.00');

    // Switch to Activity tab and verify timeline renders
    const tabs = host.querySelectorAll<HTMLButtonElement>('button[role="tab"]');
    expect(tabs.length).toBe(4);
    tabs[3].click();
    fixture.detectChanges();
    expect(host.querySelector('app-ui-timeline')?.textContent).toContain('order');
    expect(host.querySelector('app-ui-timeline')?.textContent).toContain('500.00');
  });

  it('shows an error when the profile cannot be loaded', async () => {
    const { getSpy } = stubApi();
    getSpy.mockReturnValue(throwError(() => new Error('boom')));

    const fixture = TestBed.createComponent(CustomerProfileComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.error()).toBe('boom');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('boom');
  });

  it('saves profile edits, toggles marketing consent, and navigates back to /customers', async () => {
    const { updateSpy, consentSpy } = stubApi();
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(CustomerProfileComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    await fixture.componentInstance.toggleConsent();
    expect(consentSpy).toHaveBeenCalledWith('c-1', { marketingConsent: false });

    fixture.componentInstance.startEditing();
    fixture.componentInstance.editName.set('Ada Nwosu');
    const update$ = new Subject<CustomerProfile>();
    updateSpy.mockReturnValueOnce(update$);
    const savePromise = fixture.componentInstance.saveProfile();
    await fixture.componentInstance.saveProfile();
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith('c-1', { fullName: 'Ada Nwosu', email: undefined });
    update$.next(sampleProfile);
    update$.complete();
    await savePromise;
    expect(fixture.componentInstance.editing()).toBe(false);
    expect(fixture.componentInstance.savingProfile()).toBe(false);

    fixture.componentInstance.goBack();
    expect(navSpy).toHaveBeenCalledWith(['/customers']);
  });

  it('hides edit button and disables consent toggle without manage_customers permission', async () => {
    const { permissions } = stubApi();
    vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);

    const fixture = TestBed.createComponent(CustomerProfileComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).not.toContain('Edit profile');
    const consentInput = host.querySelector<HTMLInputElement>('#marketing-consent input');
    expect(consentInput?.disabled).toBe(true);
  });
});
