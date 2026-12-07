import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { ENVIRONMENT_CONFIG, Tab, TabsApiService } from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { TabsManagementComponent } from './tabs-management.component';

describe('TabsManagementComponent', () => {
  const sampleTabs: (Tab & { table?: { tableNumber?: string }; totalKobo?: number })[] = [
    {
      id: 'tab-101',
      branchId: 'br-1',
      tableId: 'tbl-1',
      partySize: 3,
      customerName: 'Chidi Okafor',
      status: 'open',
      openedAt: new Date('2026-03-01T18:00:00Z'),
      table: { tableNumber: '7' },
      totalKobo: 450000,
    },
    {
      id: 'tab-102',
      branchId: 'br-1',
      tableId: 'abcdefgh1234',
      partySize: 2,
      status: 'paid',
      openedAt: new Date('2026-03-01T16:00:00Z'),
      closedAt: new Date('2026-03-01T17:30:00Z'),
      totalKobo: 0,
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TabsManagementComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('loads tabs, filters by search query, renders money via <app-money>, and navigates to detail', () => {
    const tabsApi = TestBed.inject(TabsApiService);
    const router = TestBed.inject(Router);

    vi.spyOn(tabsApi, 'getAll').mockReturnValue(of(sampleTabs));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(TabsManagementComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Chidi Okafor');
    expect(text).toContain('Table 7');
    expect(text).toContain('4,500.00');
    expect(text).toContain('Table abcdefgh');

    fixture.componentInstance.searchQuery.set('paid');
    expect(fixture.componentInstance.filteredTabs().length).toBe(1);
    expect(fixture.componentInstance.filteredTabs()[0].id).toBe('tab-102');

    fixture.componentInstance.viewTab(sampleTabs[0]);
    expect(navSpy).toHaveBeenCalledWith(['/tabs/detail', 'tab-101']);
  });

  it('surfaces load errors via ToastService and enforces view_tabs guard', async () => {
    const tabsApi = TestBed.inject(TabsApiService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(tabsApi, 'getAll').mockReturnValue(throwError(() => new Error('500')));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(TabsManagementComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoading()).toBe(false);
    expect(toastSpy).toHaveBeenCalledWith('Failed to load tabs', { warn: true });

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_tabs');
    const guard = permissionGuard('view_tabs');
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
        ),
      ),
    ).toBe(true);

    vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
        ),
      ),
    ).toEqual(router.createUrlTree(['/login']));
  });
});
