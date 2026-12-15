import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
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
  TabsApiService,
} from '@ombria/shared';
import { EMPTY, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { TableAddItemsDialogComponent } from './table-add-items-dialog.component';
import { TableBillDialogComponent } from './table-bill-dialog.component';
import { TableChoiceDialogComponent } from './table-choice-dialog.component';
import { TableEditDialogComponent } from './table-edit-dialog.component';
import { MergeTab, TableDetailComponent } from './table-detail.component';
import { TableOpenDialogComponent, TableOpenDialogData } from './table-open-dialog.component';

const sampleTable: Table = {
  id: 't-1',
  branchId: 'br-1',
  tableNumber: '5',
  capacity: 4,
  status: 'occupied',
};

const sampleTab: MergeTab = {
  id: 'tab-1',
  branchId: 'br-1',
  tableId: 't-1',
  partySize: 2,
  status: 'open',
  tabType: 'dine-in',
  openedAt: new Date(),
};

const candidateTab: MergeTab = {
  id: 'tab-2',
  branchId: 'br-1',
  tableId: 't-2',
  partySize: 3,
  status: 'open',
  tabType: 'dine-in',
  openedAt: new Date(),
  table: { tableNumber: '6' },
  waiter: { fullName: 'Tunde Waiter' },
};

const sampleOrder: OrderItem = {
  id: 'o-1',
  tabId: 'tab-1',
  menuItemId: 'm-1',
  menuItemName: 'Pizza',
  priceKobo: 5000,
  quantity: 2,
};

const sampleMenu: MenuItem = {
  id: 'm-1',
  branchId: 'br-1',
  name: 'Pizza',
  category: 'Main Course',
  priceKobo: 5000,
  isAvailable: true,
  quantityInStock: 10,
  reorderLevel: 2,
  trackStock: false,
};

describe('TableDetailComponent', () => {
  function stubApis() {
    const tables = TestBed.inject(TablesApiService);
    const tabs = TestBed.inject(TabsApiService);
    const orders = TestBed.inject(OrdersApiService);
    const menu = TestBed.inject(MenuApiService);
    const business = TestBed.inject(BusinessApiService);
    const permissions = TestBed.inject(PermissionService);

    const getAllTabsSpy = vi.spyOn(tabs, 'getAllTabs').mockReturnValue(of([]));
    const getByTabSpy = vi.spyOn(orders, 'getByTab').mockReturnValue(of([]));
    vi.spyOn(business, 'getBusiness').mockReturnValue(of({ serviceChargePercent: 10 } as Business));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((code) => code === 'merge_tables');
    vi.spyOn(tables, 'getTable').mockReturnValue(of(sampleTable));
    vi.spyOn(menu, 'getAllItems').mockReturnValue(of([sampleMenu]));
    return {
      tables,
      tabs,
      orders,
      menu,
      business,
      permissions,
      getAllTabs: getAllTabsSpy,
      getByTab: getByTabSpy,
    };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableDetailComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 't-1' })) } },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  it('loads the table from the route param and discovers both open-tab calls', () => {
    const api = stubApis();
    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();

    expect(api.tables.getTable).toHaveBeenCalledWith('t-1');
    expect(api.tabs.getAllTabs).toHaveBeenCalledTimes(2);
    expect(api.tabs.getAllTabs).toHaveBeenCalledWith({ status: 'open' });
    expect(fixture.componentInstance.isLoading()).toBe(false);
    expect(fixture.componentInstance.table()?.tableNumber).toBe('5');
  });

  it('drops a closed tab and its orders on reload, but keeps them if the reload fails', () => {
    const api = stubApis();
    const openTab = { ...sampleTab, tableId: 't-1' };
    api.getAllTabs.mockReturnValue(of([openTab]));
    api.getByTab.mockReturnValue(of([sampleOrder]));
    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    expect(page.tab()?.id).toBe(openTab.id);
    expect(page.orders().length).toBe(1);

    api.getAllTabs.mockReturnValue(throwError(() => ({ serverMessage: 'Network down' })));
    page.loadData();
    expect(page.tab()?.id).toBe(openTab.id);
    expect(page.orders().length).toBe(1);

    api.getAllTabs.mockReturnValue(of([]));
    page.loadData();
    expect(page.tab()).toBeNull();
    expect(page.orders()).toEqual([]);
  });

  it('renders money through app-money and computes subtotal, VAT, service charge and total', () => {
    const api = stubApis();
    api.getAllTabs.mockReturnValue(of([sampleTab]));
    api.getByTab.mockReturnValue(of([sampleOrder]));

    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();

    expect(api.orders.getByTab).toHaveBeenCalledWith('tab-1');
    expect(fixture.componentInstance.orders()).toHaveLength(1);

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);
    expect(host.textContent).toContain('100.00');
    expect(host.textContent).toContain('117.50');
  });

  it('opens a real tab for the table, then offers to add items', () => {
    stubApis();
    const dialogs = TestBed.inject(DialogService);
    const openSpy = vi
      .spyOn(dialogs, 'open')
      .mockReturnValueOnce({ closed: of(sampleTab) } as never)
      .mockReturnValue({ closed: of(undefined) } as never);

    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const openTabButton = Array.from(host.querySelectorAll('app-ui-button')).find((button) =>
      button.textContent?.includes('Open New Tab'),
    );
    expect(openTabButton).toBeTruthy();
    openTabButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(openSpy).toHaveBeenNthCalledWith(
      1,
      TableOpenDialogComponent,
      expect.objectContaining({ tableId: 't-1' }),
    );
    expect(openSpy).toHaveBeenNthCalledWith(2, TableAddItemsDialogComponent, { tabId: 'tab-1' });
  });

  it('hides Merge without the merge_tables permission', () => {
    const api = stubApis();
    api.permissions.hasPermission = vi.fn().mockReturnValue(false);
    api.getAllTabs.mockReturnValue(of([sampleTab, candidateTab]));

    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.canMerge()).toBe(false);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).not.toContain('Join with another tab');
  });

  it('offers labelled merge targets only when merge_tables is granted', () => {
    const api = stubApis();
    api.getAllTabs.mockReturnValue(of([sampleTab, candidateTab]));
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const dialogs = TestBed.inject(DialogService);
    const openSpy = vi
      .spyOn(dialogs, 'open')
      .mockReturnValue({ closed: of(undefined) } as ReturnType<typeof dialogs.open>);

    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.canMerge()).toBe(true);
    expect(fixture.componentInstance.openTabs().map((tab) => tab.id)).toEqual(['tab-2']);
    const host = fixture.nativeElement as HTMLElement;
    const mergeButton = Array.from(host.querySelectorAll('app-ui-button')).find((button) =>
      button.textContent?.includes('Join with another tab'),
    );
    expect(mergeButton).toBeTruthy();
    expect(mergeButton?.hasAttribute('disabled')).toBe(false);

    fixture.componentInstance.mergeTab();
    expect(openSpy).toHaveBeenCalledWith(TableChoiceDialogComponent, {
      options: [{ value: 'tab-2', label: 'Table 6 — Tunde Waiter' }],
    });
  });

  describe('load errors (defect #28)', () => {
    function warnToasts() {
      return vi.spyOn(TestBed.inject(ToastService), 'toast');
    }

    it('surfaces a failed table load and clears the skeleton', () => {
      const api = stubApis();
      const toastSpy = warnToasts();
      vi.mocked(api.tables.getTable).mockReturnValue(throwError(() => ({})));

      const fixture = TestBed.createComponent(TableDetailComponent);
      fixture.detectChanges();

      expect(toastSpy).toHaveBeenCalledWith('Could not load this table', { warn: true });
      expect(fixture.componentInstance.isLoading()).toBe(false);
    });

    it('surfaces failed open-tab loads (both calls) and clears the skeleton', () => {
      const api = stubApis();
      const toastSpy = warnToasts();
      api.getAllTabs.mockReturnValue(throwError(() => ({})));

      const fixture = TestBed.createComponent(TableDetailComponent);
      fixture.detectChanges();

      expect(toastSpy).toHaveBeenCalledWith('Could not load the open tab for this table', {
        warn: true,
      });
      expect(toastSpy).toHaveBeenCalledWith('Could not load open tabs', { warn: true });
      expect(fixture.componentInstance.isLoading()).toBe(false);
    });

    it('surfaces a failed order load with the server message and clears the skeleton', () => {
      const api = stubApis();
      const toastSpy = warnToasts();
      api.getAllTabs.mockReturnValue(of([sampleTab]));
      api.getByTab.mockReturnValue(throwError(() => ({ serverMessage: 'Orders service down' })));

      const fixture = TestBed.createComponent(TableDetailComponent);
      fixture.detectChanges();

      expect(toastSpy).toHaveBeenCalledWith('Orders service down', { warn: true });
      expect(fixture.componentInstance.orders()).toEqual([]);
      expect(fixture.componentInstance.isLoading()).toBe(false);
    });

    it('clears the skeleton when the order load completes without emitting', () => {
      const api = stubApis();
      api.getAllTabs.mockReturnValue(of([sampleTab]));
      api.getByTab.mockReturnValue(EMPTY);

      const fixture = TestBed.createComponent(TableDetailComponent);
      fixture.detectChanges();

      expect(fixture.componentInstance.isLoading()).toBe(false);
    });

    it('surfaces a failed business settings load and keeps the default service charge', () => {
      const api = stubApis();
      const toastSpy = warnToasts();
      vi.mocked(api.business.getBusiness).mockReturnValue(throwError(() => ({})));

      const fixture = TestBed.createComponent(TableDetailComponent);
      fixture.detectChanges();

      expect(toastSpy).toHaveBeenCalledWith('Could not load business settings', { warn: true });
      expect(fixture.componentInstance.serviceChargePercent()).toBe(10);
    });
  });

  describe('double-submit guards (defect #28)', () => {
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    function findButton(host: HTMLElement, text: string): Element | undefined {
      return Array.from(host.querySelectorAll('app-ui-button')).find((button) =>
        button.textContent?.includes(text),
      );
    }

    function createWithTab() {
      const api = stubApis();
      api.getAllTabs.mockReturnValue(of([sampleTab, candidateTab]));
      api.getByTab.mockReturnValue(of([sampleOrder]));
      const router = TestBed.inject(Router);
      vi.spyOn(router, 'navigate').mockResolvedValue(true);
      const fixture = TestBed.createComponent(TableDetailComponent);
      fixture.detectChanges();
      return { api, fixture, component: fixture.componentInstance };
    }

    it('removes an item once on a double click and releases the row afterwards', async () => {
      const { api, component } = createWithTab();
      vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
      const delete$ = new Subject<void>();
      const deleteSpy = vi.spyOn(api.orders, 'deleteItem').mockReturnValue(delete$);

      component.removeOrderItem(sampleOrder);
      component.removeOrderItem(sampleOrder);
      await flush();
      component.removeOrderItem(sampleOrder);
      await flush();

      expect(deleteSpy).toHaveBeenCalledTimes(1);
      expect(component.removingIds().has('o-1')).toBe(true);

      delete$.complete();
      expect(component.removingIds().has('o-1')).toBe(false);
    });

    it('surfaces a failed remove with the API message', async () => {
      const { api, component } = createWithTab();
      vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
      vi.spyOn(api.orders, 'deleteItem').mockReturnValue(throwError(() => ({})));
      const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

      component.removeOrderItem(sampleOrder);
      await flush();

      expect(toastSpy).toHaveBeenCalledWith('Could not remove the item', { warn: true });
      expect(component.removingIds().size).toBe(0);
      expect(component.orders()).toHaveLength(1);
    });

    it('makes the bill once on a double click and disables Make Bill meanwhile', () => {
      const { api, fixture, component } = createWithTab();
      const bills = TestBed.inject(BillsApiService);
      const generate$ = new Subject<Bill>();
      const generateSpy = vi.spyOn(bills, 'generate').mockReturnValue(generate$);
      const closeSpy = vi.spyOn(api.tabs, 'closeTab').mockReturnValue(of(sampleTab));

      component.closeTab();
      component.closeTab();
      fixture.detectChanges();

      expect(generateSpy).toHaveBeenCalledTimes(1);
      expect(findButton(fixture.nativeElement, 'Make Bill')?.hasAttribute('disabled')).toBe(true);

      // A response that completes without emitting must not leave the lock held.
      generate$.complete();
      fixture.detectChanges();
      expect(closeSpy).not.toHaveBeenCalled();
      expect(component.closingTab()).toBe(false);
      expect(findButton(fixture.nativeElement, 'Make Bill')?.hasAttribute('disabled')).toBe(false);
    });

    it('shows the bill and leaves closing the tab to the payment', () => {
      const { api, component } = createWithTab();
      vi.spyOn(TestBed.inject(BillsApiService), 'generate').mockReturnValue(
        of({ id: 'b-1', subtotalKobo: 10000, totalKobo: 11750 } as Bill),
      );
      const closeSpy = vi.spyOn(api.tabs, 'closeTab');
      const open = vi
        .spyOn(TestBed.inject(DialogService), 'open')
        .mockReturnValue({ closed: of(false) } as ReturnType<DialogService['open']>);

      component.closeTab();
      expect(open).toHaveBeenCalledWith(
        TableBillDialogComponent,
        expect.objectContaining({ totalKobo: 11750 }),
      );
      expect(closeSpy).not.toHaveBeenCalled();
      expect(component.closingTab()).toBe(false);
    });

    it('still shows a billed, unpaid tab, with the discount on its bill', () => {
      const api = stubApis();
      api.getAllTabs.mockReturnValue(of([{ ...sampleTab, status: 'billed' } as MergeTab]));
      api.getByTab.mockReturnValue(of([sampleOrder]));
      vi.spyOn(TestBed.inject(BillsApiService), 'getByTab').mockReturnValue(
        of({ id: 'b-1', discountKobo: 1000 } as Bill),
      );
      const fixture = TestBed.createComponent(TableDetailComponent);
      fixture.detectChanges();

      expect(api.getAllTabs).toHaveBeenCalledWith({ status: 'open,billed' });
      expect(fixture.componentInstance.tab()?.id).toBe('tab-1');
      expect(fixture.componentInstance.totalAmount()).toBe(10750);
      expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('No Open Tab');
    });

    it('surfaces a failed bill generation without closing the tab', () => {
      const { api, component } = createWithTab();
      vi.spyOn(TestBed.inject(BillsApiService), 'generate').mockReturnValue(throwError(() => ({})));
      const closeSpy = vi.spyOn(api.tabs, 'closeTab');
      const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

      component.closeTab();

      expect(toastSpy).toHaveBeenCalledWith('Could not make the bill', { warn: true });
      expect(closeSpy).not.toHaveBeenCalled();
      expect(component.closingTab()).toBe(false);
    });

    it('voids once on a double click and disables Cancel tab meanwhile', async () => {
      const { api, fixture, component } = createWithTab();
      vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({
        closed: of('Customer walked out'),
      } as ReturnType<DialogService['open']>);
      const void$ = new Subject<typeof sampleTab>();
      const voidSpy = vi.spyOn(api.tabs, 'voidTab').mockReturnValue(void$);

      component.voidTab();
      component.voidTab();
      await flush();
      component.voidTab();
      fixture.detectChanges();

      expect(voidSpy).toHaveBeenCalledTimes(1);
      expect(voidSpy).toHaveBeenCalledWith(sampleTab.id, 'Customer walked out');
      expect(findButton(fixture.nativeElement, 'Cancel tab')?.hasAttribute('disabled')).toBe(true);

      void$.error({});
      expect(component.voidingTab()).toBe(false);
    });

    it('merges once on a double click and disables joining meanwhile', () => {
      const { api, fixture, component } = createWithTab();
      vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({
        closed: of('tab-2'),
      } as ReturnType<DialogService['open']>);
      const merge$ = new Subject<typeof sampleTab>();
      const mergeSpy = vi.spyOn(api.tabs, 'mergeTab').mockReturnValue(merge$);
      const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

      component.mergeTab();
      component.mergeTab();
      fixture.detectChanges();

      expect(mergeSpy).toHaveBeenCalledTimes(1);
      expect(mergeSpy).toHaveBeenCalledWith('tab-1', 'tab-2');
      expect(
        findButton(fixture.nativeElement, 'Join with another tab')?.hasAttribute('disabled'),
      ).toBe(true);

      merge$.error({});
      expect(toastSpy).toHaveBeenCalledWith('Could not join the tabs', { warn: true });
      expect(component.mergingTab()).toBe(false);
    });
  });
});

describe('TableEditDialogComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableEditDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DialogRef, useValue: { close: vi.fn() } },
        { provide: DIALOG_DATA, useValue: { tableId: 't-1', tableNumber: '5', capacity: 4 } },
      ],
    }).compileComponents();
  });

  it('saves once on a double click and disables Save meanwhile', () => {
    const tables = TestBed.inject(TablesApiService);
    const update$ = new Subject<Table>();
    const updateSpy = vi.spyOn(tables, 'updateTable').mockReturnValue(update$);

    const fixture = TestBed.createComponent(TableEditDialogComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.submit(new Event('submit'));
    component.submit(new Event('submit'));
    fixture.detectChanges();

    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith('t-1', { tableNumber: '5', capacity: 4 });
    const save = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('app-ui-button'),
    ).find((button) => button.textContent?.includes('Save'));
    expect(save?.hasAttribute('disabled')).toBe(true);

    update$.next(sampleTable);
    update$.complete();
    expect(component.saving()).toBe(false);
    expect(TestBed.inject(DialogRef).close).toHaveBeenCalledWith(sampleTable);
  });

  it('surfaces a failed save and releases the lock', () => {
    const tables = TestBed.inject(TablesApiService);
    vi.spyOn(tables, 'updateTable').mockReturnValue(
      throwError(() => ({ serverMessage: 'Table number already in use' })),
    );
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    const fixture = TestBed.createComponent(TableEditDialogComponent);
    fixture.detectChanges();
    fixture.componentInstance.submit(new Event('submit'));

    expect(toastSpy).toHaveBeenCalledWith('Table number already in use', { warn: true });
    expect(fixture.componentInstance.saving()).toBe(false);
  });
});

describe('TableOpenDialogComponent', () => {
  it('asks for the guests and opens one tab on the table', async () => {
    const close = vi.fn();
    await TestBed.configureTestingModule({
      imports: [TableOpenDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DialogRef, useValue: { close } },
        {
          provide: DIALOG_DATA,
          useValue: { tableId: 't-1', tableNumber: '5' } satisfies TableOpenDialogData,
        },
      ],
    }).compileComponents();
    const create$ = new Subject<typeof sampleTab>();
    const create = vi.spyOn(TestBed.inject(TabsApiService), 'createTab').mockReturnValue(create$);
    const fixture = TestBed.createComponent(TableOpenDialogComponent);
    fixture.detectChanges();
    const dialog = fixture.componentInstance;

    for (const bad of ['', '0', '1.5']) {
      dialog.guests.set(bad);
      dialog.submit(new Event('submit'));
      expect(dialog.error()).toBe('Enter 1 or more guests');
    }
    expect(create).not.toHaveBeenCalled();

    dialog.guests.set('3');
    dialog.submit(new Event('submit'));
    dialog.submit(new Event('submit'));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ tableId: 't-1', partySize: 3 });
    create$.next(sampleTab);
    create$.complete();
    expect(close).toHaveBeenCalledWith(sampleTab);
  });
});

describe('TableAddItemsDialogComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableAddItemsDialogComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DialogRef, useValue: { close: vi.fn() } },
        { provide: DIALOG_DATA, useValue: { tabId: 'tab-1' } },
      ],
    }).compileComponents();
  });

  it('guards add-items double submit and posts the normalized payload once', () => {
    const menu = TestBed.inject(MenuApiService);
    const orders = TestBed.inject(OrdersApiService);
    const toasts = TestBed.inject(ToastService);
    vi.spyOn(menu, 'getAllItems').mockReturnValue(of([sampleMenu]));
    const add$ = new Subject<OrderItem[]>();
    const addSpy = vi.spyOn(orders, 'addItems').mockReturnValue(add$);
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(TableAddItemsDialogComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.addItemToSelection(sampleMenu);
    component.addItemToSelection(sampleMenu);
    expect(component.selectedMenuItems()[0].quantity).toBe(2);

    component.confirmAddItems();
    component.confirmAddItems();

    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(addSpy).toHaveBeenCalledWith('tab-1', [{ menu_item_id: 'm-1', quantity: 2, notes: '' }]);
    expect(component.isAddingItems()).toBe(true);
    fixture.detectChanges();
    const confirmButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('app-ui-button'),
    ).find((button) => button.textContent?.includes('Adding...'));
    expect(confirmButton?.hasAttribute('disabled')).toBe(true);

    add$.next([]);
    add$.complete();
    expect(component.isAddingItems()).toBe(false);
    expect(TestBed.inject(DialogRef).close).toHaveBeenCalledWith(true);
    expect(toastSpy).toHaveBeenCalledWith('Items Added');
  });

  it('does not post when the selection is empty', () => {
    const menu = TestBed.inject(MenuApiService);
    const orders = TestBed.inject(OrdersApiService);
    vi.spyOn(menu, 'getAllItems').mockReturnValue(of([sampleMenu]));
    const addSpy = vi.spyOn(orders, 'addItems').mockReturnValue(of([]));

    const fixture = TestBed.createComponent(TableAddItemsDialogComponent);
    fixture.detectChanges();
    fixture.componentInstance.confirmAddItems();

    expect(addSpy).not.toHaveBeenCalled();
  });
  it('surfaces a failed menu load and clears the menu skeleton', () => {
    const menu = TestBed.inject(MenuApiService);
    vi.spyOn(menu, 'getAllItems').mockReturnValue(throwError(() => ({})));
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');

    const fixture = TestBed.createComponent(TableAddItemsDialogComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Could not load menu items', { warn: true });
    expect(fixture.componentInstance.isLoadingMenu()).toBe(false);
    expect(fixture.componentInstance.menuItems()).toEqual([]);
  });
});
