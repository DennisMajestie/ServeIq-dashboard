import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AuditApiService,
  BillsApiService,
  DepartmentsApiService,
  ENVIRONMENT_CONFIG,
  OrderGroup,
  OrdersApiService,
  ShiftsApiService,
  TablesApiService,
  User,
  UserApiService,
} from '@ombria/shared';
import { Observable, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { OrderApproveDialogComponent } from './order-approve-dialog.component';
import { OrderQueueActionsService } from './order-queue-actions.service';
import { OrderQueueComponent } from './order-queue.component';
import { OrderTimelineDialogComponent } from './order-timeline-dialog.component';

describe('OrderQueueComponent', () => {
  const group: OrderGroup = {
    tabId: 'tab-1',
    createdAt: new Date().toISOString(),
    tableId: 't-1',
    tableNumber: '5',
    waiterId: 'w-1',
    waiterName: 'Ada',
    totalKobo: 100000,
    items: [
      {
        id: 'o-1',
        menuItemId: 'm-1',
        menuItemName: 'Jollof',
        quantity: 2,
        unitPriceKobo: 50000,
        subtotalKobo: 100000,
        orderStatus: 'PENDING_SUPERVISOR_APPROVAL',
      },
    ],
  };

  const apiError = (message: string) => ({
    message: 'Server Error 400: Bad Request',
    statusCode: 400,
    serverMessage: message,
    timestamp: new Date().toISOString(),
  });

  function readyGroup(tabId = 'tab-9'): OrderGroup {
    return {
      ...group,
      tabId,
      items: ['o-1', 'o-2', 'o-3'].map((id, index) => ({
        ...group.items[0],
        id: `${tabId}-${id}`,
        menuItemName: ['Jollof', 'Suya', 'Chapman'][index],
        orderStatus: 'READY',
        _actionDone: false,
      })),
    };
  }

  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderQueueComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const orders = TestBed.inject(OrdersApiService);
    const departments = TestBed.inject(DepartmentsApiService);
    const tables = TestBed.inject(TablesApiService);
    const shifts = TestBed.inject(ShiftsApiService);
    const users = TestBed.inject(UserApiService);
    const audit = TestBed.inject(AuditApiService);
    const bills = TestBed.inject(BillsApiService);
    const pending = vi.spyOn(orders, 'getPending').mockReturnValue(of([group]));
    const preparing = vi.spyOn(orders, 'getPreparing').mockReturnValue(of([]));
    const ready = vi.spyOn(orders, 'getReadyForPickup').mockReturnValue(of([]));
    const cash = vi.spyOn(orders, 'getPendingCash').mockReturnValue(of([]));
    const approve = vi.spyOn(orders, 'approveOrder').mockReturnValue(of(group.items[0] as any));
    const decline = vi.spyOn(orders, 'declineOrder').mockReturnValue(of(group.items[0] as any));
    vi.spyOn(departments, 'getAll').mockReturnValue(of([]));
    vi.spyOn(tables, 'getAllTables').mockReturnValue(of([]));
    vi.spyOn(shifts, 'getCurrent').mockReturnValue(of(null as any));
    vi.spyOn(users, 'listWaiters').mockReturnValue(of([] as User[]));
    vi.spyOn(users, 'getMe').mockReturnValue(of({ id: 'u-1' } as any));
    vi.spyOn(audit, 'list').mockReturnValue(of({ data: [] } as any));
    vi.spyOn(audit, 'recent').mockReturnValue(of([]));
    const confirmCash = vi.spyOn(bills, 'confirmCash');
    const removeCash = vi.spyOn(bills, 'removeCashRequest');
    return {
      orders,
      departments,
      tables,
      shifts,
      users,
      audit,
      bills,
      pending,
      preparing,
      ready,
      cash,
      approve,
      decline,
      confirmCash,
      removeCash,
    };
  }

  it('loads all four unscoped queues plus widgets', () => {
    stubApis();
    const fixture = TestBed.createComponent(OrderQueueComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Order Queue');
    expect(fixture.componentInstance.pending()).toEqual([group]);
    fixture.destroy();
  });

  it('switches tabs and reports counts', () => {
    stubApis();
    const fixture = TestBed.createComponent(OrderQueueComponent);
    fixture.detectChanges();
    fixture.componentInstance.switchTab('cash');
    expect(fixture.componentInstance.activeTab()).toBe('cash');
    expect(fixture.componentInstance.countFor('pending')).toBe(1);
    fixture.destroy();
  });

  it('opens the CDK approve dialog with the departments', () => {
    stubApis();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(OrderQueueComponent);
    fixture.detectChanges();
    fixture.componentInstance.approve(group);
    expect(open).toHaveBeenCalledWith(OrderApproveDialogComponent, { departments: [] });
    fixture.destroy();
  });

  it('guards the group while its sequential action is running', async () => {
    const api = stubApis();
    const actions = TestBed.inject(OrderQueueActionsService);
    api.approve.mockImplementation(
      () =>
        new Observable((subscriber) => {
          setTimeout(() => {
            subscriber.next(group.items[0] as any);
            subscriber.complete();
          }, 10);
        }),
    );
    const first = actions.executeSequentially(group, 'approve', () => ({ department: 'd-1' }));
    await actions.executeSequentially(group, 'approve', () => ({ department: 'd-1' }));
    expect(api.approve).toHaveBeenCalledTimes(1);
    await first;
    expect(actions.isProcessingGroup(group)).toBe(false);
  });

  it('shows the expected cash amount in the confirm dialog', async () => {
    const api = stubApis();
    api.confirmCash.mockReturnValue(of({} as any));
    const dialogs = TestBed.inject(DialogService);
    const confirm = vi.spyOn(dialogs, 'confirm').mockResolvedValue(false);
    const actions = TestBed.inject(OrderQueueActionsService);

    actions.confirmCash(group, () => undefined);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('Expected amount:') }),
    );
    expect(confirm.mock.calls[0][0].message).toContain('1,000.00');
  });

  it('maps status labels and activity actions', () => {
    stubApis();
    const fixture = TestBed.createComponent(OrderQueueComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.tableOrderStatus({ id: 't-1', tableNumber: '5' })).toBe(
      'pending',
    );
    expect(fixture.componentInstance.activityAction({ action: 'order.approve' } as any)).toBe(
      'Approved an order',
    );
    fixture.destroy();
  });

  it('surfaces the backend message when a sequential approve fails', async () => {
    const api = stubApis();
    api.approve.mockReturnValue(throwError(() => apiError('Department is closed')));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const actions = TestBed.inject(OrderQueueActionsService);
    const target = {
      ...group,
      items: group.items.map((item) => ({ ...item, _actionDone: false })),
    };

    await actions.executeSequentially(target, 'approve', () => ({ department: 'd-1' }));

    expect(actions.groupProgress()).toEqual(
      expect.objectContaining({ failed: true, errorMessage: 'Department is closed' }),
    );
    expect(toast).toHaveBeenCalledWith('Department is closed', { warn: true });
    expect(actions.isProcessingGroup(target)).toBe(false);
  });

  it('surfaces a queue load error once per failure streak', () => {
    const api = stubApis();
    api.ready.mockReturnValue(throwError(() => apiError('Branch not found')));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(OrderQueueComponent);
    fixture.detectChanges();
    fixture.componentInstance.loadReady();

    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Branch not found', { warn: true });
    expect(fixture.componentInstance.loadingFor('ready')).toBe(false);
    fixture.destroy();
  });

  it('surfaces auxiliary load errors once each, but not a 404 for no open shift', () => {
    const api = stubApis();
    vi.spyOn(api.departments, 'getAll').mockReturnValue(throwError(() => apiError('Depts down')));
    vi.spyOn(api.users, 'listWaiters').mockReturnValue(throwError(() => apiError('Waiters down')));
    vi.spyOn(api.tables, 'getAllTables').mockReturnValue(throwError(() => apiError('Tables down')));
    vi.spyOn(api.shifts, 'getCurrent').mockReturnValue(
      throwError(() => ({ ...apiError('No open shift'), statusCode: 404 })),
    );
    vi.spyOn(api.audit, 'list').mockReturnValue(throwError(() => apiError('Audit down')));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(OrderQueueComponent);
    fixture.detectChanges();

    const messages = toast.mock.calls.map((call) => call[0]);
    expect(messages).toEqual(
      expect.arrayContaining(['Depts down', 'Waiters down', 'Tables down', 'Audit down']),
    );
    expect(messages).not.toContain('No open shift');
    expect(fixture.componentInstance.departments()).toEqual([]);

    // Polling the same failing load again does not repeat the toast.
    const before = toast.mock.calls.length;
    fixture.componentInstance.loadTables();
    fixture.componentInstance.loadActivity();
    expect(toast.mock.calls.length).toBe(before);

    // A non-404 shift failure is surfaced.
    vi.spyOn(api.shifts, 'getCurrent').mockReturnValue(throwError(() => apiError('Shift down')));
    fixture.componentInstance.loadShift();
    expect(toast).toHaveBeenLastCalledWith('Shift down', { warn: true });
    fixture.destroy();
  });

  it('reports partial pickup failures, keeps successes and retries only the failed items', async () => {
    const api = stubApis();
    const target = readyGroup();
    const pickup = vi
      .spyOn(api.orders, 'confirmPickup')
      .mockImplementation((id: string) =>
        id === 'tab-9-o-2' ? throwError(() => apiError('Order is not ready')) : of({} as any),
      );
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const actions = TestBed.inject(OrderQueueActionsService);
    const onDone = vi.fn();

    actions.confirmPickup(target, onDone);
    await flush();

    expect(pickup.mock.calls.map(([id]) => id)).toEqual(['tab-9-o-1', 'tab-9-o-2', 'tab-9-o-3']);
    expect(target.items.map((item) => !!item._actionDone)).toEqual([true, false, true]);
    expect(actions.pickupFailures().get('tab-9-o-2')).toBe('Order is not ready');
    expect(actions.isPickingUp(target)).toBe(false);
    expect(toast).toHaveBeenCalledWith(
      expect.stringContaining('Pickup not confirmed for 1 of 3 items (Suya: Order is not ready)'),
      { warn: true },
    );
    expect(onDone).toHaveBeenCalledTimes(1);

    pickup.mockClear();
    pickup.mockReturnValue(of({} as any));
    actions.confirmPickup(target, onDone);
    await flush();

    expect(pickup.mock.calls.map(([id]) => id)).toEqual(['tab-9-o-2']);
    expect(target.items.every((item) => item._actionDone)).toBe(true);
    expect(actions.pickupFailures().size).toBe(0);
  });

  it('fires one pickup request per item on double click', async () => {
    const api = stubApis();
    const target = readyGroup('tab-8');
    const pending = new Subject<any>();
    const pickup = vi.spyOn(api.orders, 'confirmPickup').mockReturnValue(pending.asObservable());
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    const actions = TestBed.inject(OrderQueueActionsService);

    actions.confirmPickup(target, () => undefined);
    actions.confirmPickup(target, () => undefined);
    await flush();
    actions.confirmPickup(target, () => undefined);
    await flush();

    expect(pickup).toHaveBeenCalledTimes(3);
    expect(actions.isPickingUp(target)).toBe(true);
    pending.next({});
    pending.complete();
    expect(actions.isPickingUp(target)).toBe(false);
  });

  it('guards cash confirm and remove per row instead of across the tab', async () => {
    const api = stubApis();
    const first = new Subject<any>();
    api.confirmCash.mockImplementation((tabId: string) =>
      tabId === 'tab-1' ? first.asObservable() : of({} as any),
    );
    api.removeCash.mockReturnValue(throwError(() => apiError('Cash request already settled')));
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const actions = TestBed.inject(OrderQueueActionsService);
    const other = { ...group, tabId: 'tab-2' };

    actions.confirmCash(group, () => undefined);
    await flush();
    actions.confirmCash(group, () => undefined);
    actions.removeCash(group, () => undefined);
    actions.confirmCash(other, () => undefined);
    await flush();

    expect(api.confirmCash.mock.calls.map(([tabId]) => tabId)).toEqual(['tab-1', 'tab-2']);
    expect(api.removeCash).not.toHaveBeenCalled();
    expect(actions.isConfirmingCash('tab-1')).toBe(true);
    expect(actions.isConfirmingCash('tab-2')).toBe(false);

    first.error(apiError('Bill already paid'));
    expect(actions.isConfirmingCash('tab-1')).toBe(false);
    expect(toast).toHaveBeenCalledWith('Bill already paid', { warn: true });

    actions.removeCash(other, () => undefined);
    await flush();
    expect(toast).toHaveBeenCalledWith('Cash request already settled', { warn: true });
    expect(actions.isRemovingCash('tab-2')).toBe(false);
  });

  it('shows what went wrong on the card and retries only the items left', async () => {
    const api = stubApis();
    const target: OrderGroup = {
      ...group,
      items: ['a', 'b'].map((id) => ({ ...group.items[0], id, _actionDone: false })),
    };
    api.approve
      .mockReturnValueOnce(of(target.items[0] as any))
      .mockReturnValueOnce(throwError(() => apiError('Suya is sold out')));
    const actions = TestBed.inject(OrderQueueActionsService);
    const body = () => ({ preparationTimeMinutes: 10 });

    await actions.executeSequentially(target, 'approve', body);
    expect(actions.progressFor(target)).toEqual(
      expect.objectContaining({ failed: true, completed: 1, errorMessage: 'Suya is sold out' }),
    );

    api.approve.mockClear();
    await actions.retryGroup(target);
    expect(api.approve).toHaveBeenCalledTimes(1);
    expect(api.approve).toHaveBeenCalledWith('b', { preparationTimeMinutes: 10 });
    expect(actions.progressFor(target)).toBeNull();
  });

  it('renders failed pickups on the card with a retry action', () => {
    const api = stubApis();
    const target = readyGroup('tab-7');
    api.ready.mockReturnValue(of([target]));
    const actions = TestBed.inject(OrderQueueActionsService);
    actions.pickupFailures.set(new Map([['tab-7-o-3', 'Waiter not on shift']]));
    const fixture = TestBed.createComponent(OrderQueueComponent);
    fixture.detectChanges();
    fixture.componentInstance.switchTab('ready');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Pickup not confirmed for 1 of 3 items');
    expect(host.textContent).toContain('Chapman — Waiter not on shift');
    expect(host.textContent).toContain('Try again');
    fixture.destroy();
  });

  it('re-arms the departments load error after a successful refresh', () => {
    const api = stubApis();
    const getAll = vi
      .mocked(api.departments.getAll)
      .mockReturnValue(throwError(() => apiError('Departments down')));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(OrderQueueComponent);
    fixture.detectChanges();
    fixture.componentInstance.refreshAll();
    expect(toast.mock.calls.filter((c) => c[0] === 'Departments down').length).toBe(1);

    getAll.mockReturnValue(of([]));
    fixture.componentInstance.refreshAll();
    getAll.mockReturnValue(throwError(() => apiError('Departments down')));
    fixture.componentInstance.refreshAll();
    expect(toast.mock.calls.filter((c) => c[0] === 'Departments down').length).toBe(2);
    fixture.destroy();
  });

  it('shows the backend message when the order timeline fails to load', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [OrderTimelineDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DIALOG_DATA, useValue: { groupId: 'o-1', tableLabel: '5' } },
        { provide: DialogRef, useValue: { close: vi.fn() } },
      ],
    }).compileComponents();
    const audit = TestBed.inject(AuditApiService);
    vi.spyOn(audit, 'list').mockReturnValue(throwError(() => apiError('Audit log unavailable')));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(OrderTimelineDialogComponent);
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(toast).toHaveBeenCalledWith('Audit log unavailable', { warn: true });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Audit log unavailable');
  });
});
