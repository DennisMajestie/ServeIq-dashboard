import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import {
  AuthService,
  BranchesApiService,
  ENVIRONMENT_CONFIG,
  NotificationsApiService,
  SubscriptionsApiService,
  TablesApiService,
  TabsApiService,
  UserApiService,
} from '@ombria/shared';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { BranchContextService } from '../core/branch-context.service';
import { PermissionService } from '../core/permission.service';
import { UiService } from '../core/ui.service';
import { DialogService } from '../ui/dialog.service';
import { ShellComponent } from './shell.component';

describe('ShellComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('userRole', 'owner');

    await TestBed.configureTestingModule({
      imports: [ShellComponent],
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
    localStorage.clear();
    vi.useRealTimers();
  });

  function stubApis(
    options: {
      role?: string;
      permissions?: string[];
      unreadNotifications?: boolean;
      subscriptionStatus?: 'trialing' | 'past_due' | 'expired' | 'canceled' | 'active';
    } = {},
  ) {
    const role = options.role ?? 'owner';
    const permissions = options.permissions ?? ['view_dashboard', 'view_notifications'];
    localStorage.setItem('userRole', role);

    const auth = TestBed.inject(AuthService);
    const userApi = TestBed.inject(UserApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const notificationsApi = TestBed.inject(NotificationsApiService);
    const subsApi = TestBed.inject(SubscriptionsApiService);

    vi.spyOn(auth, 'getMe').mockReturnValue(
      of({
        id: 'u1',
        email: 'owner@serveiq.io',
        fullName: 'Ada Owner',
        role,
        roleName: role,
        role_id: null,
        businessId: 'biz-1',
        branchId: 'br-1',
        businessName: 'Bistro',
        branchName: 'Main',
        isActive: true,
        permissions,
      }),
    );
    vi.spyOn(userApi, 'getMe').mockReturnValue(
      of({
        id: 'u1',
        email: 'owner@serveiq.io',
        fullName: 'Ada Owner',
        role: role as 'owner',
      }),
    );
    vi.spyOn(branchesApi, 'list').mockReturnValue(
      of([
        { id: 'br-1', businessId: 'biz-1', name: 'Main Branch', address: '1 St', phoneNumber: '1' },
        { id: 'br-2', businessId: 'biz-1', name: 'Lekki', address: '2 St', phoneNumber: '2' },
      ]),
    );
    const notifSpy = vi.spyOn(notificationsApi, 'list').mockReturnValue(
      of(
        options.unreadNotifications
          ? [
              {
                id: 'n1',
                branchId: 'br-1',
                title: 'New order',
                message: 'Order #1',
                type: 'order_ready',
                isRead: false,
                createdAt: new Date(),
              },
            ]
          : [],
      ),
    );
    vi.spyOn(subsApi, 'getCurrent').mockReturnValue(
      of({
        id: 'sub-1',
        branchId: 'br-1',
        planId: 'plan-1',
        status: options.subscriptionStatus ?? 'trialing',
        trialEndsAt: new Date(Date.now() + 3 * 86400000).toISOString(),
        currentPeriodStart: null,
        currentPeriodEnd: new Date(Date.now() + 10 * 86400000).toISOString(),
        gracePeriodEndsAt: new Date(Date.now() + 2 * 86400000).toISOString(),
        canceledAt: null,
        plan: null,
      }),
    );

    return { notifSpy, auth };
  }

  it('renders shell parts, toggles rail, switches branches, and persists selection', async () => {
    stubApis({ unreadNotifications: true });
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('app-sidebar')).toBeTruthy();
    expect(host.querySelector('app-header')).toBeTruthy();
    expect(host.querySelector('app-mobile-tabbar')).toBeTruthy();
    expect(host.querySelector('app-subscription-banner')?.textContent).toContain('Free trial');
    expect(host.querySelector('app-feedback-widget')).toBeTruthy();
    expect(host.querySelector('router-outlet')).toBeTruthy();
    expect(host.querySelector('.ibtn__badge')).toBeTruthy();
    expect(host.querySelector('app-sidebar .side__count--notify')?.textContent?.trim()).toBe('1');

    const before = fixture.componentInstance.rail();
    fixture.componentInstance.toggleRail();
    fixture.detectChanges();
    expect(fixture.componentInstance.rail()).toBe(!before);
    expect(document.documentElement.classList.contains('is-rail')).toBe(
      fixture.componentInstance.rail(),
    );

    const select = host.querySelector<HTMLSelectElement>('#header-branch-select');
    expect(select).toBeTruthy();
    if (select) {
      select.value = 'br-2';
      select.dispatchEvent(new Event('change'));
    }
    fixture.detectChanges();
    expect(TestBed.inject(BranchContextService).activeBranchId()).toBe('br-2');
    expect(localStorage.getItem('branchId')).toBe('br-2');
    expect(localStorage.getItem('branchName')).toBe('Lekki');
    expect(localStorage.getItem('activeBranchId')).toBe('br-2');
  });

  it('polls notifications every 30 seconds', async () => {
    vi.useFakeTimers();
    const { notifSpy } = stubApis();

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    expect(notifSpy).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(30000);
    expect(notifSpy).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(30000);
    expect(notifSpy).toHaveBeenCalledTimes(3);
  });

  it('wires command palette to filtered pages and shared entity search', async () => {
    vi.useFakeTimers();
    stubApis();
    const tablesApi = TestBed.inject(TablesApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const userApi = TestBed.inject(UserApiService);
    vi.spyOn(tablesApi, 'getAllTables').mockReturnValue(
      of([
        {
          id: 't1',
          branchId: 'br-1',
          tableNumber: '10',
          capacity: 4,
          label: 'VIP Terrace',
          status: 'available',
        },
      ]),
    );
    vi.spyOn(tabsApi, 'getAllTabsUnpaginated').mockReturnValue(of([]));
    vi.spyOn(userApi, 'listWaiters').mockReturnValue(of([]));

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    const ui = TestBed.inject(UiService);
    ui.togglePalette(true);
    fixture.detectChanges();

    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '.finder input',
    );
    expect(input).toBeTruthy();
    if (input) {
      input.value = 'terrace';
      input.dispatchEvent(new Event('input'));
    }
    await vi.advanceTimersByTimeAsync(300);
    fixture.detectChanges();

    const finderText = (fixture.nativeElement as HTMLElement).querySelector('.finder')?.textContent;
    expect(finderText).toContain('VIP Terrace');
  });

  it('hides subscription banner and branch switcher for super_admin and handles impersonation + logout', async () => {
    localStorage.setItem('impersonating', 'Jollof House');
    const { auth } = stubApis({ role: 'super_admin' });
    const stopSpy = vi.spyOn(auth, 'stopImpersonating');
    const logoutSpy = vi.spyOn(auth, 'logout').mockImplementation(() => undefined);
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.sub-banner')).toBeNull();
    expect(host.querySelector('#header-branch-select')).toBeNull();
    expect(host.querySelector('.impersonation-banner')?.textContent).toContain('Jollof House');

    host.querySelector<HTMLButtonElement>('.back-to-admin-btn')?.click();
    fixture.detectChanges();
    expect(stopSpy).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/admin/dashboard']);

    await fixture.componentInstance.logout();
    expect(logoutSpy).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/login']);

    // Ensure PermissionService isn't holding stale state
    TestBed.inject(PermissionService).refresh();
  });

  it('refreshes the profile to super_admin when stopping impersonation', async () => {
    localStorage.setItem('impersonating', 'Jollof House');
    const { auth } = stubApis({ role: 'owner' });
    const userApi = TestBed.inject(UserApiService);
    let impersonating = true;
    vi.spyOn(auth, 'stopImpersonating').mockImplementation(() => {
      impersonating = false;
      localStorage.removeItem('impersonating');
      localStorage.setItem('userRole', 'super_admin');
    });
    vi.spyOn(userApi, 'getMe').mockImplementation(() =>
      of({
        id: 'u1',
        email: 'admin@serveiq.io',
        fullName: impersonating ? 'Ada Owner' : 'Super Admin',
        role: (impersonating ? 'owner' : 'superadmin') as 'owner',
      }),
    );
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.currentRole()).toBe('owner');

    fixture.componentInstance.stopImpersonating();
    fixture.detectChanges();

    expect(fixture.componentInstance.currentRole()).toBe('super_admin');
    expect((fixture.nativeElement as HTMLElement).querySelector('.sub-banner')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('#header-branch-select')).toBeNull();
  });

  it('shows debounced header search results across tables, staff and tabs', async () => {
    vi.useFakeTimers();
    stubApis();
    const tablesApi = TestBed.inject(TablesApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const userApi = TestBed.inject(UserApiService);
    vi.spyOn(tablesApi, 'getAllTables').mockReturnValue(of([]));
    vi.spyOn(tabsApi, 'getAllTabsUnpaginated').mockReturnValue(
      of([
        {
          id: 'tab-abcd1234',
          branchId: 'br-1',
          tableId: 't1',
          partySize: 2,
          status: 'open',
          openedAt: new Date(),
        },
      ]),
    );
    vi.spyOn(userApi, 'listWaiters').mockReturnValue(
      of([
        {
          id: 'w1',
          fullName: 'Chidi Staff',
          email: 'chidi@serveiq.io',
          role: 'waiter',
        },
      ]),
    );

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    const searchInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '.search-input',
    );
    expect(searchInput).toBeTruthy();
    if (searchInput) {
      searchInput.value = 'open';
      searchInput.dispatchEvent(new Event('input'));
    }
    await vi.advanceTimersByTimeAsync(300);
    fixture.detectChanges();

    const dropdown = (fixture.nativeElement as HTMLElement).querySelector('.search-dropdown');
    expect(dropdown?.textContent).toContain('Tab #tab-abcd');
  });

  it('renders subscription banner for past_due, expired, canceled, and active-overdue states', () => {
    const { auth } = stubApis({ subscriptionStatus: 'past_due' });
    expect(auth).toBeTruthy();
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    const subService = fixture.componentInstance.subService;

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.sub-banner--past_due')?.textContent).toContain('Payment failed');

    subService.subscription.set({
      id: 's1',
      branchId: 'br-1',
      planId: 'p1',
      status: 'expired',
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      gracePeriodEndsAt: null,
      canceledAt: null,
      plan: null,
    });
    fixture.detectChanges();
    expect(host.querySelector('.sub-banner--expired')?.textContent).toContain(
      'Subscription expired',
    );

    subService.subscription.set({
      id: 's1',
      branchId: 'br-1',
      planId: 'p1',
      status: 'active',
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: new Date(Date.now() - 86400000).toISOString(),
      gracePeriodEndsAt: null,
      canceledAt: null,
      plan: null,
    });
    fixture.detectChanges();
    expect(host.querySelector('.sub-banner--overdue')?.textContent).toContain(
      'Subscription renewal is overdue',
    );

    subService.subscription.set({
      id: 's1',
      branchId: 'br-1',
      planId: 'p1',
      status: 'canceled',
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: new Date(Date.now() + 86400000 * 5).toISOString(),
      gracePeriodEndsAt: null,
      canceledAt: new Date().toISOString(),
      plan: null,
    });
    fixture.detectChanges();
    expect(host.querySelector('.sub-banner--canceled')?.textContent).toContain('Canceled');
  });
});
