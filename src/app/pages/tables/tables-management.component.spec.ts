import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import {
  ENVIRONMENT_CONFIG,
  ReservationsApiService,
  Tab,
  Table,
  TablesApiService,
  TabsApiService,
  UserApiService,
} from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { TablesManagementComponent } from './tables-management.component';

describe('TablesManagementComponent', () => {
  let tick: () => void;

  const availableTable: Table = {
    id: 'tbl-1',
    branchId: 'br-1',
    tableNumber: '1',
    capacity: 4,
    status: 'available',
    isVip: false,
  };

  const occupiedTable: Table = {
    id: 'tbl-2',
    branchId: 'br-1',
    tableNumber: '2',
    capacity: 6,
    status: 'occupied',
    isVip: true,
  };

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('businessId', 'biz-fallback');

    await TestBed.configureTestingModule({
      imports: [TablesManagementComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
    tick = () => TestBed.inject(ApplicationRef).tick();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
    localStorage.clear();
  });

  it('loads tables, filters virtual/status, reproduces businessId fallback on create, and handles status/delete/nav', async () => {
    const tablesApi = TestBed.inject(TablesApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const userApi = TestBed.inject(UserApiService);
    const resApi = TestBed.inject(ReservationsApiService);
    const dialogs = TestBed.inject(DialogService);
    const toasts = TestBed.inject(ToastService);
    const router = TestBed.inject(Router);
    const create$ = new Subject<Table>();

    vi.spyOn(tablesApi, 'getAllTables').mockReturnValue(
      of([availableTable, occupiedTable, { ...availableTable, id: 'tbl-v', isVirtual: true }]),
    );
    vi.spyOn(tabsApi, 'getAllTabs').mockReturnValue(
      of([
        {
          id: 'tab-1',
          branchId: 'br-1',
          tableId: 'tbl-2',
          partySize: 4,
          status: 'open',
          waiterId: 'w-1',
          openedAt: new Date(),
        } as Tab,
      ]),
    );
    vi.spyOn(userApi, 'listWaiters').mockReturnValue(
      of([{ id: 'w-1', email: 'w@b.com', fullName: 'Tunde Waiter', role: 'waiter' } as never]),
    );
    vi.spyOn(resApi, 'list').mockReturnValue(of([]));

    const createSpy = vi.spyOn(tablesApi, 'createTable').mockReturnValue(create$);
    const statusSpy = vi
      .spyOn(tablesApi, 'updateTableStatus')
      .mockReturnValue(throwError(() => ({ error: { message: 'Tab still open' } })));
    const deleteSpy = vi.spyOn(tablesApi, 'deleteTable').mockReturnValue(of(undefined));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(TablesManagementComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.tables().length).toBe(2);
    expect(fixture.componentInstance.getWaiterForTable('tbl-2')).toBe('Tunde Waiter');

    // Occupied table opens detail route
    fixture.componentInstance.openTable(occupiedTable);
    expect(navSpy).toHaveBeenCalledWith(['/tables', 'tbl-2']);

    // Create reproduces businessId fallback when branchId is absent, with double-submit guard
    fixture.componentInstance.addNewTable();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    const numInput = dialog?.querySelector<HTMLInputElement>('#tbl-number input');
    const capInput = dialog?.querySelector<HTMLInputElement>('#tbl-capacity input');
    if (numInput && capInput) {
      numInput.value = '5';
      numInput.dispatchEvent(new Event('input', { bubbles: true }));
      capInput.value = '4';
      capInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    const createBtn = dialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    createBtn?.click();
    createBtn?.click();
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith({
      tableNumber: '5',
      capacity: 4,
      branchId: 'biz-fallback',
      isVip: false,
    });

    create$.next({ ...availableTable, id: 'tbl-5', tableNumber: '5' });
    create$.complete();
    tick();
    expect(fixture.componentInstance.tables().length).toBe(3);

    // Status update failure reverts optimistic status and toasts
    fixture.componentInstance.updateTableStatus(availableTable, 'occupied');
    expect(statusSpy).toHaveBeenCalledWith('tbl-1', 'occupied');
    expect(availableTable.status).toBe('available');
    expect(toastSpy).toHaveBeenCalledWith('Tab still open', { warn: true });

    // Delete table
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.deleteTable(availableTable);
    expect(deleteSpy).toHaveBeenCalledWith('tbl-1');
    fixture.destroy();
  });

  it('enforces open_table guard', async () => {
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'open_table');
    const guard = permissionGuard('open_table');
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
