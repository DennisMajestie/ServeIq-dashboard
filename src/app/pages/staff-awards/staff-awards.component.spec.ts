import { TestBed } from '@angular/core/testing';
import { AwardMonth, StaffAwardsApiService } from '@ombria/shared';
import { of, throwError } from 'rxjs';
import { signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BranchContextService } from '../../core/branch-context.service';
import { CurrencyContextService } from '../../core/currency-context.service';
import { canAccessNavItem, NAV_ITEMS } from '../../core/nav.config';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { lastMonths, StaffAwardsComponent } from './staff-awards.component';

describe('StaffAwardsComponent', () => {
  const person = (name: string, score: number, qualified = true) => ({
    userId: name.toLowerCase(),
    name,
    avatarUrl: null,
    score,
    days: qualified ? 12 : 3,
    qualified,
    measures: [
      { measure: 'rating' as const, points: 24, outOf: 30, value: 4.8, basedOn: 12 },
      { measure: 'sales' as const, points: 25, outOf: 25, value: 1234500, basedOn: 12 },
      { measure: 'speed' as const, points: 0, outOf: 0, value: null, basedOn: 0 },
    ],
  });
  const view = (over: Partial<AwardMonth> = {}): AwardMonth => ({
    branchName: 'Ikeja',
    month: '2026-11',
    currentMonth: '2026-12',
    finished: true,
    settings: {
      waiter: { rating: 30, speed: 30, sales: 25, reliability: 15 },
      chef: { onTime: 50, dishes: 30, reliability: 20 },
      minDays: 10,
      callMinutes: 2,
      serveMinutes: 5,
      shareWithStaff: false,
    },
    waiter: [person('Ada', 88.1), person('Bola', 70), person('New', 90, false)],
    chef: [],
    winners: [],
    ...over,
  });
  const api = {
    getMonth: vi.fn(),
    getHistory: vi.fn(),
    saveSettings: vi.fn(),
    confirm: vi.fn(),
  };
  const toast = vi.fn();
  const agree = vi.fn();
  const branchId = signal('b1');
  let owner = true;

  const open = () => {
    const fixture = TestBed.createComponent(StaffAwardsComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      el,
      page: fixture.componentInstance,
      text: () => {
        fixture.detectChanges();
        return el.textContent!.replace(/\s+/g, ' ');
      },
      type: (id: string, value: string) => {
        const input = el.querySelector<HTMLInputElement>(`input[id="${id}"]`)!;
        input.value = value;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      },
      press: (label: string) => {
        const button = [...el.querySelectorAll<HTMLElement>('app-ui-button')].find((b) =>
          b.textContent!.includes(label),
        )!;
        button.click();
        fixture.detectChanges();
      },
    };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    owner = true;
    branchId.set('b1');
    api.getMonth.mockReturnValue(of(view()));
    api.getHistory.mockReturnValue(of([]));
    agree.mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: StaffAwardsApiService, useValue: api },
        { provide: BranchContextService, useValue: { activeBranchId: branchId } },
        { provide: PermissionService, useValue: { isOwner: () => owner } },
        { provide: ToastService, useValue: { toast } },
        { provide: DialogService, useValue: { confirm: agree } },
        {
          provide: CurrencyContextService,
          useValue: { formatKobo: (k: number) => `N${k / 100}`, formatAmount: String },
        },
      ],
    });
  });

  it('suggests the best person who qualifies and explains the points', () => {
    const text = open().text();
    expect(text).toContain('Showing Ikeja.');
    expect(text).toContain('Suggested winner');
    expect(text).toContain('4.8 stars from 12 ratings');
    expect(text).toContain('N12345 a day');
    expect(text).toContain('Nothing recorded yet, so it is not counted');
    expect(text).toContain('3 of 10 days needed to win');
  });

  it('confirms a winner only after the owner agrees', async () => {
    api.confirm.mockReturnValue(of([]));
    const { page } = open();
    agree.mockResolvedValueOnce(false);
    await page.confirm(view().waiter[0]);
    expect(api.confirm).not.toHaveBeenCalled();
    await page.confirm(view().waiter[0]);
    expect(api.confirm).toHaveBeenCalledWith('b1', {
      month: '2026-11',
      role: 'waiter',
      userId: 'ada',
    });
  });

  it('offers no confirming while the month is running, or to a manager', () => {
    api.getMonth.mockReturnValue(of(view({ finished: false })));
    expect(open().text()).not.toContain('Confirm Ada');

    owner = false;
    api.getMonth.mockReturnValue(of(view()));
    const text = open().text();
    expect(text).not.toContain('Confirm Ada');
    expect(text).toContain('Only the owner can change these');
  });

  it('saves new points only when they add up to 100', () => {
    api.saveSettings.mockReturnValue(of(view().settings));
    const { type, press, text } = open();
    type('waiter.sales', '35');
    expect(text()).toContain('Waiter points add up to 110. Remove 10 to make 100.');
    press('Save points');
    expect(api.saveSettings).not.toHaveBeenCalled();
    type('waiter.rating', '20');
    press('Save points');
    expect(api.saveSettings).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ waiter: { rating: 20, speed: 30, sales: 35, reliability: 15 } }),
    );
    expect(api.getMonth).toHaveBeenCalledTimes(2);
  });

  it('refuses empty and out-of-range numbers', () => {
    const { type, text } = open();
    type('minDays', '');
    expect(text()).toContain('Days worked to qualify: enter a whole number from 1 to 31.');
    type('minDays', '40');
    expect(text()).toContain('from 1 to 31');
  });

  it('loads again for another branch or month', () => {
    const { fixture, page } = open();
    branchId.set('b2');
    fixture.detectChanges();
    expect(api.getMonth).toHaveBeenLastCalledWith('b2', '');
    page.month.set('2026-10');
    fixture.detectChanges();
    expect(api.getMonth).toHaveBeenLastCalledWith('b2', '2026-10');
    expect(api.getHistory).toHaveBeenCalledTimes(2);
  });

  it('says so when scores cannot load', () => {
    api.getMonth.mockReturnValue(throwError(() => ({ serverMessage: 'Server is busy' })));
    expect(open().text()).toContain('Could not load scores');
    expect(toast).toHaveBeenCalled();
  });

  it('lists months across a new year', () => {
    expect(lastMonths('2026-02', 3)).toEqual(['2026-02', '2026-01', '2025-12']);
  });

  it('is in the menu for owners and managers only', () => {
    const item = NAV_ITEMS.find((i) => i.id === 'staff-awards')!;
    const can = (role: string) => canAccessNavItem(item, { role, hasPermission: () => true });
    expect(['owner', 'manager', 'supervisor', 'super_admin'].map(can)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});
