import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import {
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
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { TableAddItemsDialogComponent } from './table-add-items-dialog.component';
import { TableChoiceDialogComponent } from './table-choice-dialog.component';
import { MergeTab, TableDetailComponent } from './table-detail.component';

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

  it('renders money through app-money and computes subtotal, VAT, service charge and total', () => {
    const api = stubApis();
    api.getAllTabs.mockReturnValue(of([sampleTab]));
    api.getByTab.mockReturnValue(of([sampleOrder]));

    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();

    expect(api.orders.getByTab).toHaveBeenCalledWith('tab-1');
    expect(fixture.componentInstance.orders()).toHaveLength(1);
    expect(fixture.componentInstance.getSubtotal()).toBe(10000);
    expect(fixture.componentInstance.getVat()).toBe(750);
    expect(fixture.componentInstance.getServiceCharge()).toBe(1000);
    expect(fixture.componentInstance.getTotal()).toBe(11750);

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);
    expect(host.textContent).toContain('100.00');
    expect(host.textContent).toContain('117.50');
  });

  it('opens only the add-items dialog from the empty state and never calls createTab', () => {
    const api = stubApis();
    const dialogs = TestBed.inject(DialogService);
    const openSpy = vi.spyOn(dialogs, 'open');
    const createTabSpy = vi.spyOn(api.tabs, 'createTab').mockReturnValue(of(sampleTab));

    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const openTabButton = Array.from(host.querySelectorAll('app-ui-button')).find((button) =>
      button.textContent?.includes('Open New Tab'),
    );
    expect(openTabButton).toBeTruthy();
    openTabButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(openSpy).toHaveBeenCalledWith(TableAddItemsDialogComponent, { tabId: null });
    expect(createTabSpy).not.toHaveBeenCalled();
  });

  it('hides Merge without the merge_tables permission', () => {
    const api = stubApis();
    api.permissions.hasPermission = vi.fn().mockReturnValue(false);
    api.getAllTabs.mockReturnValue(of([sampleTab, candidateTab]));

    const fixture = TestBed.createComponent(TableDetailComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.canMerge()).toBe(false);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).not.toContain('Merge Tables');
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
      button.textContent?.includes('Merge Tables'),
    );
    expect(mergeButton).toBeTruthy();
    expect(mergeButton?.hasAttribute('disabled')).toBe(false);

    fixture.componentInstance.mergeTab();
    expect(openSpy).toHaveBeenCalledWith(TableChoiceDialogComponent, {
      options: [{ value: 'tab-2', label: 'Table 6 — Tunde Waiter' }],
    });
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
});
