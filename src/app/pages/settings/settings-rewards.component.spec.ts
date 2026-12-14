import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RewardsApiService } from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrencyContextService } from '../../core/currency-context.service';
import { SettingsFormService } from './settings-form.service';
import { SettingsRewardsComponent } from './settings-rewards.component';

describe('SettingsRewardsComponent', () => {
  const saveBusiness = vi.fn();
  const business = {
    id: 'b-1',
    rewardsEnabled: true,
    rewardPayerPercent: '10.00',
    rewardPayerMaxKobo: 300000,
    rewardWelcomePercent: '5.00',
    rewardWelcomeMaxKobo: 150000,
    rewardValidDays: 60,
  };

  function open() {
    const fixture = TestBed.createComponent(SettingsRewardsComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    saveBusiness.mockReset();
    TestBed.configureTestingModule({
      imports: [SettingsRewardsComponent],
      providers: [
        {
          provide: SettingsFormService,
          useValue: { business: signal(business), saving: signal(false), saveBusiness },
        },
        {
          provide: RewardsApiService,
          useValue: {
            summary: () => of({ active: 3, used: 2, expired: 1, discountGivenKobo: 70000 }),
          },
        },
        {
          provide: CurrencyContextService,
          useValue: { currency: signal({ symbol: '₦' }), formatKobo: (k: number) => `₦${k / 100}` },
        },
      ],
    });
  });

  it('shows the saved settings in naira and the totals so far', () => {
    const fixture = open();
    expect(fixture.componentInstance.payerPercent()).toBe('10');
    expect(fixture.componentInstance.payerMax()).toBe('3000');
    expect(fixture.nativeElement.textContent).toContain('₦700');
  });

  it('saves limits as kobo', () => {
    const page = open().componentInstance;
    page.payerMax.set('2500.50');
    page.save();
    expect(saveBusiness).toHaveBeenCalledWith(
      expect.objectContaining({ rewardsEnabled: true, rewardPayerMaxKobo: 250050 }),
      expect.any(Function),
    );
  });

  it('refuses values the backend would reject', () => {
    const page = open().componentInstance;
    page.payerPercent.set('101');
    page.save();
    expect(page.error()).toContain('0 to 100');
    page.payerPercent.set('10');
    page.validDays.set('0');
    page.save();
    expect(page.error()).toContain('1 to 365');
    page.validDays.set('60');
    page.payerPercent.set('0');
    page.welcomePercent.set('0');
    page.save();
    expect(page.error()).toContain('at least one discount');
    expect(saveBusiness).not.toHaveBeenCalled();
  });
});
