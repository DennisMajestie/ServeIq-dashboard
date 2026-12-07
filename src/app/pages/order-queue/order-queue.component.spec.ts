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
import { Observable, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { DialogService } from '../../ui/dialog.service';
import { OrderApproveDialogComponent } from './order-approve-dialog.component';
import { OrderQueueActionsService } from './order-queue-actions.service';
import { OrderQueueComponent } from './order-queue.component';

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
      'Approved order',
    );
    fixture.destroy();
  });
});
