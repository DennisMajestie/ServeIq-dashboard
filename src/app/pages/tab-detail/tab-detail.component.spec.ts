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
import { Subject, of, throwError } from 'rxjs';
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
import { TabCloseDialogComponent } from './tab-close-dialog.component';
import { TabOrderSummaryComponent } from './tab-order-summary.component';
import { TabOrdersTableComponent } from './tab-orders-table.component';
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

  it('fires all five loaders once, filters client-side lists, and clears the skeleton once loaded (defect #30)', async () => {
    const { businessSpy, getTabSpy, getByTabSpy, getTablesSpy, getAllTabsSpy } = stubLoaders();
    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // Once from the page's settings load, once from CurrencyContextService when
    // <app-money> first renders (now that the skeleton clears).
    expect(businessSpy).toHaveBeenCalledTimes(2);
    expect(getTabSpy).toHaveBeenCalledWith('tab-1');
    expect(getByTabSpy).toHaveBeenCalledWith('tab-1');
    expect(getTablesSpy).toHaveBeenCalledTimes(1);
    expect(getAllTabsSpy).toHaveBeenCalledWith({ status: 'open' });

    expect(fixture.componentInstance.tab()?.id).toBe('tab-1');
    expect(fixture.componentInstance.availableTables().map((t) => t.id)).toEqual(['tbl-avail']);
    expect(fixture.componentInstance.openTabs().map((t) => t.id)).toEqual(['tab-2']);
    expect(fixture.componentInstance.serviceChargePercent()).toBe(10);

    expect(fixture.componentInstance.isLoading()).toBe(false);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.td-loading')).toBeNull();
    expect(host.querySelector('app-tab-orders-table')).not.toBeNull();
  });

  it('keeps the skeleton until both the tab and its orders have settled (defect #30)', async () => {
    const { getTabSpy, getByTabSpy } = stubLoaders();
    const tab$ = new Subject<Tab>();
    const orders$ = new Subject<OrderItem[]>();
    getTabSpy.mockReturnValue(tab$);
    getByTabSpy.mockReturnValue(orders$);
    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();

    tab$.next(sampleTab);
    tab$.complete();
    expect(fixture.componentInstance.isLoading()).toBe(true);

    orders$.next([order]);
    orders$.complete();
    expect(fixture.componentInstance.isLoading()).toBe(false);
  });

  it('surfaces load errors and still clears the skeleton (defect #30)', async () => {
    const { getTabSpy, getByTabSpy, getTablesSpy, getAllTabsSpy, businessSpy } = stubLoaders();
    const failure = () =>
      throwError(() => ({ statusCode: 500, serverMessage: 'Tab service down' }));
    getTabSpy.mockReturnValue(failure());
    getByTabSpy.mockReturnValue(failure());
    getTablesSpy.mockReturnValue(failure());
    getAllTabsSpy.mockReturnValue(failure());
    businessSpy.mockReturnValue(failure());
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoading()).toBe(false);
    expect(fixture.componentInstance.orders()).toEqual([]);
    expect(toastSpy).toHaveBeenCalledTimes(5);
    for (const call of toastSpy.mock.calls) {
      expect(call).toEqual(['Tab service down', { warn: true }]);
    }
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

  it('sends the discount payload with reason and reloads the tab and orders (defect #31)', async () => {
    const { getByTabSpy, getTabSpy } = stubLoaders();
    const billsApi = TestBed.inject(BillsApiService);
    const applySpy = vi.spyOn(billsApi, 'applyDiscount').mockReturnValue(of(bill));
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    applySpy.mockReturnValue(of({ ...bill, discountKobo: 5000 }));
    fixture.componentInstance.discountReason.set('Manager approval');
    fixture.componentInstance.showDiscountInput.set(true);
    fixture.componentInstance.applyDiscountToTab(5000);

    expect(applySpy).toHaveBeenCalledWith('tab-1', {
      discountKobo: 5000,
      reason: 'Manager approval',
    });
    expect(toastSpy).toHaveBeenCalledWith('Discount added');
    expect(fixture.componentInstance.showDiscountInput()).toBe(false);
    expect(getByTabSpy).toHaveBeenCalledTimes(2);
    expect(getTabSpy).toHaveBeenCalledTimes(2);

    fixture.componentInstance.discountReason.set('');
    fixture.componentInstance.applyDiscountToTab(5000);
    expect(applySpy).toHaveBeenLastCalledWith('tab-1', {
      discountKobo: 5000,
      reason: undefined,
    });
  });

  it('takes the discount in naira, not kobo', () => {
    const fixture = TestBed.createComponent(TabOrderSummaryComponent);
    const summary = fixture.componentInstance;
    const sent: number[] = [];
    summary.applyDiscount.subscribe((kobo) => sent.push(kobo));
    fixture.detectChanges();

    for (const bad of ['', '-5', 'abc', '0']) {
      summary.amount.set(bad);
      summary.apply();
    }
    expect(sent).toEqual([]);

    summary.amount.set('500');
    summary.apply();
    expect(sent).toEqual([50000]);

    // 0 is only useful when there is a discount to take off.
    fixture.componentRef.setInput('discountKobo', 50000);
    summary.amount.set('0');
    summary.apply();
    expect(sent).toEqual([50000, 0]);
  });

  it('holds a discount given before the bill exists and sends it when the bill is made', async () => {
    stubLoaders();
    const billsApi = TestBed.inject(BillsApiService);
    vi.spyOn(billsApi, 'applyDiscount').mockReturnValue(throwError(() => ({ statusCode: 404 })));
    const generateSpy = vi
      .spyOn(billsApi, 'generate')
      .mockReturnValue(of({ ...bill, discountKobo: 5000 }));
    vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({ closed: of(true) } as never);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.discountReason.set('Food came late');
    page.applyDiscountToTab(5000);

    expect(toastSpy).toHaveBeenCalledWith(
      'Discount saved. It will be on the bill when you make it.',
    );
    expect(page.grandTotal()).toBe(230000);

    page.closeTab();
    expect(generateSpy).toHaveBeenCalledWith(
      'tab-1',
      expect.objectContaining({ discountKobo: 5000, discountReason: 'Food came late' }),
    );
  });

  it("uses the restaurant's own VAT rate and skips items that are not charged", async () => {
    const { businessSpy, getByTabSpy } = stubLoaders();
    businessSpy.mockReturnValue(of({ serviceChargePercent: 0, taxRate: 5 } as Business));
    getByTabSpy.mockReturnValue(
      of([order, { ...order, id: 'o-2', orderStatus: 'declined' } as OrderItem]),
    );
    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.grandTotal()).toBe(210000);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Not charged');
  });

  it('subtracts the discount from the grand total and shows it in the close preview (defect #31)', async () => {
    stubLoaders();
    const dialogs = TestBed.inject(DialogService);
    const openSpy = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(false) } as never);
    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.componentInstance;

    // subtotal 200,000 + VAT 15,000 + 10% service 20,000 = 235,000 kobo
    expect(page.grandTotal()).toBe(235000);
    page.discountKobo.set(5000);
    expect(page.grandTotal()).toBe(230000);
    page.discountKobo.set(999999);
    expect(page.grandTotal()).toBe(0);

    page.discountKobo.set(5000);
    page.closeTab();
    expect(openSpy).toHaveBeenCalledWith(
      TabCloseDialogComponent,
      expect.objectContaining({ kind: 'preview', discountKobo: 5000, totalKobo: 230000 }),
    );
  });

  it('reloads the tab after a transfer and the orders after adding items (regression from #30)', async () => {
    const { getTabSpy, getByTabSpy, tabsApi } = stubLoaders();
    vi.spyOn(tabsApi, 'transferTab').mockReturnValue(of(sampleTab));
    const dialogs = TestBed.inject(DialogService);
    const openSpy = vi.spyOn(dialogs, 'open');
    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    openSpy.mockReturnValue({ closed: of('tbl-avail') } as never);
    fixture.componentInstance.transferTab();
    expect(getTabSpy).toHaveBeenCalledTimes(2);

    openSpy.mockReturnValue({ closed: of(true) } as never);
    fixture.componentInstance.openAddItems();
    expect(getByTabSpy).toHaveBeenCalledTimes(2);
  });

  it('filters add-items by the search box within the selected category (defect #31)', () => {
    const menuApi = TestBed.inject(MenuApiService);
    vi.spyOn(menuApi, 'getAllItems').mockReturnValue(
      of([
        menuItem,
        { ...menuItem, id: 'm-2', name: 'Fried Rice' },
        { ...menuItem, id: 'm-3', name: 'Chapman', category: 'Drinks' },
      ]),
    );
    const dialogFixture = TestBed.createComponent(TabAddItemsDialogComponent);
    dialogFixture.detectChanges();
    const dialog = dialogFixture.componentInstance;

    dialog.searchQuery.set('  RICE ');
    expect(dialog.selectedCategoryItems().map((i) => i.id)).toEqual(['m-1', 'm-2']);
    dialog.selectedCategory.set('Drinks');
    expect(dialog.selectedCategoryItems()).toEqual([]);
    dialog.searchQuery.set('');
    expect(dialog.selectedCategoryItems().map((i) => i.id)).toEqual(['m-3']);
  });

  it('ignores zero, negative and non-numeric quantities typed into the input (defect #31)', () => {
    const table = TestBed.createComponent(TabOrdersTableComponent);
    const emitted: unknown[] = [];
    table.componentInstance.qtyChange.subscribe((c) => emitted.push(c));
    for (const bad of ['0', '-2', '', '1.5']) {
      const input = document.createElement('input');
      input.type = 'number';
      input.value = bad;
      table.componentInstance.onQtyInput({ target: input } as unknown as Event, order);
      expect(input.value).toBe('2');
    }
    expect(emitted).toEqual([]);

    const good = document.createElement('input');
    good.type = 'number';
    good.value = '3';
    table.componentInstance.onQtyInput({ target: good } as unknown as Event, order);
    expect(emitted).toEqual([{ item: order, quantity: 3 }]);
  });

  it('sends the reason entered in the void dialog', async () => {
    const { tabsApi } = stubLoaders();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({
      closed: of('Customer walked out'),
    } as never);
    const voidSpy = vi.spyOn(tabsApi, 'voidTab').mockReturnValue(of(sampleTab));

    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    await fixture.componentInstance.voidTab();

    expect(voidSpy).toHaveBeenCalledWith('tab-1', 'Customer walked out');
    fixture.destroy();
  });

  it('blocks a second tab-level action while one is in flight and shows the backend message (defect #32)', async () => {
    const { tabsApi } = stubLoaders();
    const billsApi = TestBed.inject(BillsApiService);
    const dialogs = TestBed.inject(DialogService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const transfer$ = new Subject<Tab>();
    const transferSpy = vi.spyOn(tabsApi, 'transferTab').mockReturnValue(transfer$);
    const mergeSpy = vi.spyOn(tabsApi, 'mergeTab');
    const voidSpy = vi.spyOn(tabsApi, 'voidTab');
    const applySpy = vi.spyOn(billsApi, 'applyDiscount');
    const confirmSpy = vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const openSpy = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of('tbl-avail') } as never);

    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.componentInstance;

    page.transferTab();
    expect(transferSpy).toHaveBeenCalledTimes(1);
    expect(page.actionPending()).toBe(true);
    openSpy.mockClear();

    page.transferTab();
    page.mergeTab();
    page.closeTab();
    await page.voidTab();
    page.applyDiscountToTab(5000);
    expect(openSpy).not.toHaveBeenCalled();
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(transferSpy).toHaveBeenCalledTimes(1);
    expect(mergeSpy).not.toHaveBeenCalled();
    expect(voidSpy).not.toHaveBeenCalled();
    expect(applySpy).not.toHaveBeenCalled();

    fixture.detectChanges();
    const closeButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('app-ui-button'),
    ).find((el) => (el.textContent ?? '').includes('Make Bill'));
    expect(closeButton?.getAttribute('disabled')).not.toBeNull();

    transfer$.error({ serverMessage: 'Table 7 is already occupied' });
    expect(toastSpy).toHaveBeenCalledWith('Table 7 is already occupied', { warn: true });
    expect(page.actionPending()).toBe(false);
  });

  it('makes the bill once, leaves closing to the payment, and recovers when it fails', async () => {
    const { tabsApi } = stubLoaders();
    const billsApi = TestBed.inject(BillsApiService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const open = vi
      .spyOn(TestBed.inject(DialogService), 'open')
      .mockReturnValue({ closed: of(true) } as never);
    const closeSpy = vi.spyOn(tabsApi, 'closeTab');
    const bill$ = new Subject<Bill>();
    const generateSpy = vi.spyOn(billsApi, 'generate').mockReturnValue(bill$);

    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.componentInstance;

    page.closeTab();
    page.closeTab();
    expect(generateSpy).toHaveBeenCalledTimes(1);
    expect(page.actionPending()).toBe(true);
    bill$.next(bill);
    bill$.complete();
    expect(page.actionPending()).toBe(false);
    expect(open).toHaveBeenLastCalledWith(TabCloseDialogComponent, { kind: 'result', bill });

    generateSpy.mockReturnValue(throwError(() => ({ serverMessage: 'Order not approved yet' })));
    page.closeTab();
    expect(toastSpy).toHaveBeenCalledWith('Order not approved yet', { warn: true });
    expect(page.actionPending()).toBe(false);
    // The backend refuses to close an unpaid tab, so the page must not try.
    expect(closeSpy).not.toHaveBeenCalled();
  });

  it('guards quantity changes and removal per order item (defect #32)', async () => {
    stubLoaders();
    const ordersApi = TestBed.inject(OrdersApiService);
    const dialogs = TestBed.inject(DialogService);
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const update$ = new Subject<OrderItem>();
    const updateSpy = vi.spyOn(ordersApi, 'updateItem').mockReturnValue(update$);
    const deleteSpy = vi.spyOn(ordersApi, 'deleteItem');
    const confirmSpy = vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(TabDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.componentInstance;

    page.updateOrderQuantity(order, 3);
    page.updateOrderQuantity(order, 4);
    await page.removeOrderItem(order);
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith('o-1', { quantity: 3 });
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(deleteSpy).not.toHaveBeenCalled();

    fixture.detectChanges();
    const removeButton = (fixture.nativeElement as HTMLElement).querySelector(
      'app-ui-button[aria-label="Remove item"]',
    );
    expect(removeButton?.getAttribute('disabled')).not.toBeNull();

    update$.error({ serverMessage: 'Item already served' });
    expect(toastSpy).toHaveBeenCalledWith('Item already served', { warn: true });
    expect(page.itemPendingIds().has('o-1')).toBe(false);
  });

  it('shows the menu load error in Add Items instead of an empty category', () => {
    const menuApi = TestBed.inject(MenuApiService);
    vi.spyOn(menuApi, 'getAllItems').mockReturnValue(
      throwError(() => ({ serverMessage: 'Menu service down' })),
    );
    const dialogFixture = TestBed.createComponent(TabAddItemsDialogComponent);
    dialogFixture.detectChanges();
    expect(dialogFixture.componentInstance.menuLoadError()).toBe('Menu service down');
    const text = (dialogFixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Menu service down');
    expect(text).not.toContain('No items in this category');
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
      (el) => (el.textContent ?? '').trim() === 'Join with another tab',
    );
    expect(allowed.componentInstance.canMerge()).toBe(true);
    expect(mergeButton?.getAttribute('disabled')).not.toBeNull();
    allowed.componentInstance.mergeTab();
    expect(toastSpy).toHaveBeenCalledWith('There is no other open tab to join');
    expect(openSpy).not.toHaveBeenCalled();

    allowed.componentInstance.openTabs.set([otherTab as never]);
    allowed.componentInstance.mergeTab();
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith(
      TabChoiceDialogComponent,
      expect.objectContaining({
        title: 'Join with another tab',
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
        (el) => (el.textContent ?? '').trim() === 'Join with another tab',
      ),
    ).toBe(false);
    expect(TestBed.inject(Router)).toBeTruthy();
  });
});
