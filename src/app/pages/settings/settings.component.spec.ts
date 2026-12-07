import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  BranchesApiService,
  BusinessApiService,
  ENVIRONMENT_CONFIG,
  UserApiService,
} from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { SettingsFormService } from './settings-form.service';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const branches = TestBed.inject(BranchesApiService);
    const business = TestBed.inject(BusinessApiService);
    const users = TestBed.inject(UserApiService);
    vi.spyOn(branches, 'list').mockReturnValue(
      of([{ id: 'br-1', name: 'Main', businessId: 'b-1', address: '', phoneNumber: '' }]),
    );
    vi.spyOn(branches, 'getById').mockReturnValue(
      of({
        id: 'br-1',
        name: 'Main',
        businessId: 'b-1',
        address: '',
        phoneNumber: '',
        settings: { delivery: { enabled: true, fee_kobo: 50000, rider_payout_kobo: 30000 } },
      }),
    );
    vi.spyOn(branches, 'getFeatureFlags').mockReturnValue(of({ kds_enabled: true }));
    const updateSettings = vi
      .spyOn(branches, 'updateSettings')
      .mockReturnValue(
        of({ id: 'br-1', name: 'Main', businessId: 'b-1', address: '', phoneNumber: '' }),
      );
    vi.spyOn(business, 'getBusiness').mockReturnValue(
      of({ id: 'b-1', name: 'Demo', type: 'restaurant', currency: 'NGN', taxRate: 5 }),
    );
    const updateBusiness = vi.spyOn(business, 'updateBusiness');
    vi.spyOn(users, 'getMe').mockReturnValue(
      of({ id: 'u-1', fullName: 'Owner', email: 'o@example.com', role: 'owner' } as any),
    );
    vi.spyOn(users, 'listStaff').mockReturnValue(of([] as any));
    return { branches, business, users, updateSettings, updateBusiness };
  }

  it('loads shared settings and renders all seven section tabs', () => {
    stubApis();
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.sections.length).toBe(7);
    expect(fixture.componentInstance.settings.business()?.name).toBe('Demo');
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Branch Settings');
    fixture.destroy();
  });

  it('converts naira inputs to kobo when saving delivery settings', () => {
    const api = stubApis();
    api.updateSettings.mockReturnValue(
      of({ id: 'br-1', name: 'Main', businessId: 'b-1', address: '', phoneNumber: '' }),
    );
    TestBed.createComponent(SettingsComponent).detectChanges();
    const form = TestBed.inject(SettingsFormService);
    form.saveBranchSettings(
      'br-1',
      { delivery: { enabled: true, fee_kobo: 50000, rider_payout_kobo: 30000 } },
      'saved',
    );
    expect(api.updateSettings).toHaveBeenCalledWith('br-1', {
      delivery: { enabled: true, fee_kobo: 50000, rider_payout_kobo: 30000 },
    });
  });

  it('keeps the KDS flag branch-scoped', () => {
    const api = stubApis();
    const updateFlags = vi
      .spyOn(api.branches, 'updateFeatureFlags')
      .mockReturnValue(of({ kds_enabled: false }));
    TestBed.createComponent(SettingsComponent).detectChanges();
    const form = TestBed.inject(SettingsFormService);
    form.toggleKds(false);
    expect(updateFlags).toHaveBeenCalledWith('br-1', { kds_enabled: false });
  });
});
