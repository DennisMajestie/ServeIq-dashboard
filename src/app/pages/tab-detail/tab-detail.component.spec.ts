import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import {
  Bill,
  BillsApiService,
  Business,
  BusinessApiService,
  ENVIRONMENT_CONFIG,
  MenuApiService,
  MenuItem,
  OrderItem,
  OrdersApiService,
  Table,
  TablesApiService,
  Tab,
  TabsApiService,
} from '@ombria/shared';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import {
  TabAddItemsDialogComponent,
  TabAddItemsDialogData,
} from './tab-add-items-dialog.component';
import { TabChoiceDialogComponent } from './tab-choice-dialog.component';
import { TabDetailComponent } from './tab-detail.component';

describe('TabDetailComponent', () => {
  const order: OrderItem = {
    id: 'o-1',
    tabId: 'tab-1',
    menuItemId: 'm-1',
    menuItemName: 'Jollof Rice',
    priceKobo: 100000,
    quantity: 2,
    notes: 'No onions',
  };

  const menuItem: MenuItem = {
    id: 'm-1',
    branchId: 'br-1',
    name: 'Jollof Rice',
    category: 'Mains',
    priceKobo: 100000,
    isAvailable: true,
    quantityInStock: 20,
    reorderLevel: 5,
    trackStock: true,
  };

  const availableTable: Table = {
    id: 'tbl-avail',
    branchId: 'br-1',
    tableNumber: '7',
    capacity: 4,
    status: 'available',
  };

  const occupiedTable: Table = {
    id: 'tbl-occupied',
    branchId: 'br-1',
    tableNumber: '8',
    capacity: 6,
    status: 'occupied',
  };

  const sampleTab: Tab = {
    id: 'tab-1',
    branchId: 'br-1',
    tableId: 'tbl-occupied',
    partySize: 2,
    status: 'open',
    openedAt: new Date(),
    trackingCode: 'TRACK-1',
  };

  const otherTab = {
    ...sampleTab,
    id: 'tab-2',
    tableId: 'tbl-2',
    table: { tableNumber: '2' },
    waiter: { fullName: 'Tunde' },
  } as Tab & { table: { tableNumber: string }; waiter: { fullName: string } };

  const bill: Bill = {
    id: 'bill-1',
    tabId: 'tab-1',
    branchId: 'br-1',
    subtotalKobo: 200000,
    serviceChargeKobo: 20000,
    serviceChargePercent: 10,
    discountKobo: 0,
    totalKobo: 235000,
    createdAt: new Date(),
  };

  let dialogDataStub: TabAddItemsDialogData;
  let closeSpy: (value: unknown) => void;

  beforeEach(async () => {
    dialogDataStub = { tabId: 'tab-1', pending: signal(false) };
    closeSpy = vi.fn();
    await TestBed.configureTestingModule({
      imports: [TabDetailComponent, TabAddItemsDialogComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'tab-1' }) } },
        },
        { provide: DIALOG_DATA, useFactory: () => dialogDataStub },
        { provide: DialogRef, useValue: { close: (value: unknown) => closeSpy(value) } },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  function stubLoaders() {
    const businessApi = TestBed.inject(BusinessApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const ordersApi = TestBed.inject(OrdersApiService);
    const tablesApi = TestBed.inject(TablesApiService);
    const permissions = TestBed.inject(PermissionService);

    const businessSpy = vi
      .spyOn(businessApi, 'getBusiness')
      .mockReturnValue(of({ serviceChargePercent: 10, currency: 'NGN' } as Business));
    const getTabSpy = vi.spyOn(tabsApi, 'getTab').mockReturnValue(of(sampleTab));
    const getByTabSpy = vi.spyOn(ordersApi, 'getByTab').mockReturnValue(of([order]));
    const getTablesSpy = vi
      .spyOn(tablesApi, 'getAllTables')
      .mockReturnValue(of([availableTable, occupiedTable]));
    const getAllTabsSpy = vi
      .spyOn(tabsApi, 'getAllTabs')
      .mockReturnValue(
        of([otherTab, sampleTab, { ...sampleTab, id: 'tab-takeaway', tabType: 'takeaway' }]),
      );
    vi.spyOn(permissions, 'hasPermission').mockImplementation((code) => code === 'merge_tables');
    return {
      businessSpy,
      getTabSpy,
      getByTabSpy,
      getTablesSpy,
      getAllTabsSpy,
      tabsApi,
      permissions,
    };
  }

  it('fires all five loaders once, filters client-side lists, and keeps the skeleton forever', async () => {
    const { businessSpy, getTabSpy, getByTabSpy, getTablesSpy, getAllTabsSpy } = stubLoaders();
    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(businessSpy).toHaveBeenCalledTimes(1);
    expect(getTabSpy).toHaveBeenCalledWith('tab-1');
    expect(getByTabSpy).toHaveBeenCalledWith('tab-1');
    expect(getTablesSpy).toHaveBeenCalledTimes(1);
    expect(getAllTabsSpy).toHaveBeenCalledWith({ status: 'open' });

    expect(fixture.componentInstance.tab()?.id).toBe('tab-1');
    expect(fixture.componentInstance.availableTables().map((t) => t.id)).toEqual(['tbl-avail']);
    expect(fixture.componentInstance.openTabs().map((t) => t.id)).toEqual(['tab-2']);
    expect(fixture.componentInstance.serviceChargePercent()).toBe(10);

    expect(fixture.componentInstance.isLoading()).toBe(true);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.td-loading')).not.toBeNull();
    expect(host.querySelector('app-tab-orders-table')).toBeNull();
  });

  it('renders money only through app-money and preserves the stated totals', async () => {
    stubLoaders();
    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.isLoading.set(false);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const values = Array.from(host.querySelectorAll('app-money')).map((el) =>
      (el.textContent ?? '').trim(),
    );
    expect(values.some((v) => v.includes('1,000.00'))).toBe(true);
    expect(values.some((v) => v.includes('2,000.00'))).toBe(true);
    expect(values.some((v) => v.includes('150.00'))).toBe(true);
    expect(values.some((v) => v.includes('200.00'))).toBe(true);
    expect(values.some((v) => v.includes('2,350.00'))).toBe(true);
    expect(host.textContent).toContain('Jollof Rice');
    expect(host.textContent).toContain('No onions');
  });

  it('guards add-items confirm and its trigger against double submit', async () => {
    stubLoaders();
    const menuApi = TestBed.inject(MenuApiService);
    const ordersApi = TestBed.inject(OrdersApiService);
    const toasts = TestBed.inject(ToastService);
    vi.spyOn(menuApi, 'getAllItems').mockReturnValue(of([menuItem]));
    const add$ = new Subject<OrderItem[]>();
    const addSpy = vi.spyOn(ordersApi, 'addItems').mockReturnValue(add$.asObservable());
    const toastSpy = vi.spyOn(toasts, 'toast');

    const dialogFixture = TestBed.createComponent(TabAddItemsDialogComponent);
    dialogFixture.detectChanges();
    const dialog = dialogFixture.componentInstance;
    dialog.addItemToSelection(menuItem);
    dialog.confirmAddItems();
    dialog.confirmAddItems();
    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(addSpy).toHaveBeenCalledWith('tab-1', [{ menu_item_id: 'm-1', quantity: 1, notes: '' }]);
    expect(dialogDataStub.pending()).toBe(true);

    add$.next([]);
    add$.complete();
    expect(closeSpy).toHaveBeenCalledWith(true);
    expect(dialogDataStub.pending()).toBe(false);
    expect(toastSpy).toHaveBeenCalledWith('Items Added');

    const page = TestBed.createComponent(TabDetailComponent);
    page.detectChanges();
    await page.whenStable();
    page.componentInstance.isLoading.set(false);
    page.componentInstance.addItemsPending.set(true);
    page.detectChanges();
    const addButton = Array.from(
      (page.nativeElement as HTMLElement).querySelectorAll('app-ui-button'),
    ).find((el) => (el.textContent ?? '').includes('+ Add Items'));
    expect(addButton?.getAttribute('disabled')).not.toBeNull();
  });

  it('sends the discount payload with reason and does not reload orders', async () => {
    const { getByTabSpy } = stubLoaders();
    const billsApi = TestBed.inject(BillsApiService);
    const applySpy = vi.spyOn(billsApi, 'applyDiscount').mockReturnValue(of(bill));
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.discountKobo.set(5000);
    fixture.componentInstance.discountReason.set('Manager approval');
    fixture.componentInstance.showDiscountInput.set(true);
    fixture.componentInstance.applyDiscountToTab();

    expect(applySpy).toHaveBeenCalledWith('tab-1', {
      discountKobo: 5000,
      reason: 'Manager approval',
    });
    expect(toastSpy).toHaveBeenCalledWith('Discount Applied');
    expect(fixture.componentInstance.showDiscountInput()).toBe(false);
    expect(getByTabSpy).toHaveBeenCalledTimes(1);

    fixture.componentInstance.discountReason.set('');
    fixture.componentInstance.applyDiscountToTab();
    expect(applySpy).toHaveBeenLastCalledWith('tab-1', {
      discountKobo: 5000,
      reason: undefined,
    });
  });

  it('gates merge on merge_tables and on having other open tabs', async () => {
    const { permissions } = stubLoaders();
    const dialogs = TestBed.inject(DialogService);
    const openSpy = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as never);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    const allowed = TestBed.createComponent(TabDetailComponent);
    allowed.detectChanges();
    await allowed.whenStable();
    allowed.componentInstance.isLoading.set(false);
    allowed.componentInstance.openTabs.set([]);
    allowed.detectChanges();
    const allowedHost = allowed.nativeElement as HTMLElement;
    const mergeButton = Array.from(allowedHost.querySelectorAll('app-ui-button')).find(
      (el) => (el.textContent ?? '').trim() === 'Merge',
    );
    expect(allowed.componentInstance.canMerge()).toBe(true);
    expect(mergeButton?.getAttribute('disabled')).not.toBeNull();
    allowed.componentInstance.mergeTab();
    expect(toastSpy).toHaveBeenCalledWith('No other open tabs to merge into');
    expect(openSpy).not.toHaveBeenCalled();

    allowed.componentInstance.openTabs.set([otherTab as never]);
    allowed.componentInstance.mergeTab();
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith(
      TabChoiceDialogComponent,
      expect.objectContaining({
        title: 'Merge Into Tab',
        options: [{ value: 'tab-2', label: 'Table 2 — Tunde' }],
      }),
    );

    vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);
    const denied = TestBed.createComponent(TabDetailComponent);
    denied.detectChanges();
    await denied.whenStable();
    denied.componentInstance.isLoading.set(false);
    denied.detectChanges();
    expect(denied.componentInstance.canMerge()).toBe(false);
    const deniedHost = denied.nativeElement as HTMLElement;
    expect(
      Array.from(deniedHost.querySelectorAll('app-ui-button')).some(
        (el) => (el.textContent ?? '').trim() === 'Merge',
      ),
    ).toBe(false);
    expect(TestBed.inject(Router)).toBeTruthy();
  });
});
