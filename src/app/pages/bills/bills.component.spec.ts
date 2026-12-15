import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import {
  Bill,
  BillsApiService,
  Business,
  BusinessApiService,
  ENVIRONMENT_CONFIG,
  MenuApiService,
  OrdersApiService,
  ReportsApiService,
  SalesEntry,
  Tab,
  Table,
  TablesApiService,
  TabsApiService,
  User,
  UserApiService,
} from '@ombria/shared';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { BillReceiptDialogComponent } from './bill-receipt-dialog.component';
import { BillsComponent } from './bills.component';

describe('BillsComponent', () => {
  const tab: Tab = {
    id: 'tab-1',
    tableId: 'tbl-1',
    waiterId: 'w-1',
    status: 'open',
    openedAt: new Date('2026-01-01T00:00:00Z'),
  } as Tab;

  const bill: Bill = {
    id: 'bill-1',
    tabId: 'tab-1',
    subtotalKobo: 100000,
    serviceChargeKobo: 7500,
    serviceChargePercent: 7.5,
    discountKobo: 0,
    totalKobo: 107500,
    createdAt: new Date('2026-01-02T00:00:00Z'),
    paidAt: new Date('2026-01-02T01:00:00Z'),
    orderItems: [{ id: 'o-1', menuItemName: 'Jollof', quantity: 2, priceKobo: 50000 }],
  } as Bill;

  let tick: () => void;
  let queryParams: Record<string, string>;

  beforeEach(async () => {
    queryParams = {};
    await TestBed.configureTestingModule({
      imports: [BillsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        {
          provide: ActivatedRoute,
          useFactory: () => ({ snapshot: { queryParamMap: convertToParamMap(queryParams) } }),
        },
      ],
    }).compileComponents();
    tick = () => TestBed.inject(ApplicationRef).tick();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  function stubApis() {
    const tabs = TestBed.inject(TabsApiService);
    const users = TestBed.inject(UserApiService);
    const reports = TestBed.inject(ReportsApiService);
    const menu = TestBed.inject(MenuApiService);
    const bills = TestBed.inject(BillsApiService);
    const orders = TestBed.inject(OrdersApiService);
    vi.spyOn(TestBed.inject(TablesApiService), 'getAllTables').mockReturnValue(
      of([{ id: 'tbl-1', tableNumber: '7' }] as Table[]),
    );
    vi.spyOn(TestBed.inject(BusinessApiService), 'getBusiness').mockReturnValue(
      of({ serviceChargePercent: 5, taxRate: 7.5 } as Business),
    );
    const allTabs = vi.spyOn(tabs, 'getAllTabsUnpaginated').mockReturnValue(of([tab] as Tab[]));
    const waiters = vi
      .spyOn(users, 'listWaiters')
      .mockReturnValue(of([{ id: 'w-1', fullName: 'Ada' }] as User[]));
    const waiterList = vi
      .spyOn(tabs, 'getWaiterList')
      .mockReturnValue(of([{ id: 'w-1', fullName: 'Ada', role: 'waiter' }]));
    const sales = vi.spyOn(reports, 'getSales').mockReturnValue(of([] as SalesEntry[]));
    const items = vi.spyOn(menu, 'getAllItems').mockReturnValue(of([]));
    const byTab = vi.spyOn(bills, 'getByTab').mockReturnValue(of(bill));
    const byOrders = vi.spyOn(orders, 'getByTab').mockReturnValue(of(bill.orderItems!));
    return {
      tabs,
      users,
      reports,
      menu,
      bills,
      orders,
      allTabs,
      waiters,
      waiterList,
      sales,
      items,
      byTab,
      byOrders,
    };
  }

  async function settle() {
    const fixture = TestBed.createComponent(BillsComponent);
    fixture.detectChanges();
    await Promise.resolve();
    tick();
    return fixture;
  }

  it('fires the unscoped loaders and renders receipts through app-money', async () => {
    const api = stubApis();
    const fixture = await settle();

    expect(api.allTabs).toHaveBeenCalledTimes(1);
    expect(api.allTabs).toHaveBeenCalledWith();
    expect(api.waiters).toHaveBeenCalledWith();
    expect(api.waiterList).toHaveBeenCalledWith();
    expect(api.sales).toHaveBeenCalledWith();
    expect(api.items).toHaveBeenCalledWith();
    expect(api.byTab).toHaveBeenCalledWith('tab-1');
    expect(fixture.componentInstance.allBills().length).toBe(1);
    expect(fixture.componentInstance.allBills()[0].source).toBe('receipt');
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('app-money').length,
    ).toBeGreaterThan(0);
  });

  it('builds a client-side estimate when no receipt exists and never calls generate', async () => {
    const api = stubApis();
    api.byTab.mockReturnValue(of(null));
    const generate = vi.spyOn(api.bills, 'generate');
    const fixture = await settle();

    const entry = fixture.componentInstance.allBills()[0];
    expect(entry.source).toBe('computed');
    expect(entry.bill.subtotalKobo).toBe(100000);
    expect(entry.bill.serviceChargeKobo).toBe(5000);
    expect(entry.bill.taxKobo).toBe(7500);
    expect(entry.bill.totalKobo).toBe(112500);
    expect(fixture.componentInstance.sourceLabel(entry)).toBe('Estimate');
    expect(generate).not.toHaveBeenCalled();
  });

  it('filters and sorts by total descending by default', async () => {
    stubApis();
    const fixture = await settle();

    expect(fixture.componentInstance.sortField()).toBe('total');
    expect(fixture.componentInstance.sortDir()).toBe('desc');
    fixture.componentInstance.onSearch('tab-1');
    expect(fixture.componentInstance.filteredSortedBills()).toHaveLength(1);
    fixture.componentInstance.onSearch('missing');
    expect(fixture.componentInstance.filteredSortedBills()).toHaveLength(0);
    fixture.componentInstance.clearSearch();
    fixture.componentInstance.onStatus('pending');
    expect(fixture.componentInstance.filteredSortedBills()).toHaveLength(0);
  });

  it('opens a CDK receipt dialog from View Details', async () => {
    stubApis();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open');
    const fixture = await settle();

    fixture.componentInstance.viewReceipt(fixture.componentInstance.allBills()[0]);
    expect(open).toHaveBeenCalledWith(
      BillReceiptDialogComponent,
      expect.objectContaining({ source: 'receipt' }),
    );
  });

  it('shows a load error instead of "No bills found." when the tab list fails (#33)', async () => {
    const api = stubApis();
    api.allTabs.mockReturnValue(throwError(() => ({ serverMessage: 'Tabs service down' })));
    const fixture = await settle();
    fixture.detectChanges();
    expect(fixture.componentInstance.allBills()).toEqual([]);
    expect(fixture.componentInstance.loadError()).toBe('Tabs service down');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Could not load bills');
    expect(text).toContain('Tabs service down');
    expect(text).not.toContain('No bills found.');
  });

  it('keeps the fallbacks but toasts failed auxiliary loads and per-tab order lookups (#33)', async () => {
    const api = stubApis();
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    api.sales.mockReturnValue(throwError(() => ({ serverMessage: 'Sales report unavailable' })));
    api.byOrders.mockReturnValue(throwError(() => ({ serverMessage: 'Orders unavailable' })));
    const fixture = await settle();

    expect(fixture.componentInstance.loadError()).toBeNull();
    // Receipt still listed without its items (same fallback as before).
    expect(fixture.componentInstance.allBills().length).toBe(1);
    expect(fixture.componentInstance.allBills()[0].bill.orderItems).toEqual(bill.orderItems);
    expect(toastSpy).toHaveBeenCalledWith('Sales report unavailable', { warn: true });
    expect(toastSpy).toHaveBeenCalledWith('Orders unavailable', { warn: true });
  });

  it('names the failed loads and counts the failed tabs when the backend gives no message (#33)', async () => {
    const api = stubApis();
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    api.waiters.mockReturnValue(throwError(() => ({})));
    api.items.mockReturnValue(throwError(() => ({})));
    api.byTab.mockReturnValue(of(null));
    api.byOrders.mockReturnValue(throwError(() => ({})));
    const fixture = await settle();

    // A tab whose orders cannot be loaded has no bill to show (same fallback as before).
    expect(fixture.componentInstance.allBills()).toEqual([]);
    expect(toastSpy).toHaveBeenCalledWith('Could not load waiters, menu items.', { warn: true });
    expect(toastSpy).toHaveBeenCalledWith(
      'Could not load orders for 1 tab. Some bills may be missing or incomplete.',
      { warn: true },
    );
  });

  it('shows table numbers, skips cancelled tabs and opens the bill named in the link', async () => {
    queryParams = { tab: 'tab-1' };
    const api = stubApis();
    api.allTabs.mockReturnValue(of([tab, { ...tab, id: 'tab-2', status: 'voided' }] as Tab[]));
    const open = vi.spyOn(TestBed.inject(DialogService), 'open');
    const fixture = await settle();
    fixture.detectChanges();

    expect(fixture.componentInstance.allBills().map((e) => e.tab.id)).toEqual(['tab-1']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Table 7');
    expect(open).toHaveBeenCalledWith(
      BillReceiptDialogComponent,
      expect.objectContaining({ tableNumber: '7' }),
    );
  });
});
