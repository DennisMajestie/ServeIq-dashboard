import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  ENVIRONMENT_CONFIG,
  InventoryApiService,
  MenuItem,
  SuppliersApiService,
} from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import {
  InventoryComponent,
  InventoryItemDialogComponent,
  InventoryRestockDialogComponent,
  InventoryTrackingDialogComponent,
} from './inventory.component';

describe('InventoryComponent', () => {
  const item: MenuItem = {
    id: 'i-1',
    branchId: 'br-1',
    name: 'Flour',
    category: 'Ingredients',
    priceKobo: 120000,
    costPriceKobo: 40000,
    isAvailable: true,
    quantityInStock: 2,
    reorderLevel: 5,
    trackStock: true,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const api = TestBed.inject(InventoryApiService);
    const suppliers = TestBed.inject(SuppliersApiService);
    const alerts = vi.spyOn(api, 'getAlerts').mockReturnValue(of([item]));
    const list = vi.spyOn(api, 'list').mockReturnValue(of([item]));
    const supplierList = vi.spyOn(suppliers, 'list').mockReturnValue(of([] as any));
    const restock = vi.spyOn(api, 'restock').mockReturnValue(of(item));
    const update = vi.spyOn(api, 'update').mockReturnValue(of(item));
    return { api, alerts, list, supplierList, restock, update };
  }

  it('loads the full inventory by default and switches to alerts only when filtered', () => {
    const { alerts, list } = stubApis();
    const fixture = TestBed.createComponent(InventoryComponent);
    fixture.detectChanges();

    expect(list).toHaveBeenCalled();
    expect(alerts).not.toHaveBeenCalled();
    expect(fixture.componentInstance.items()).toEqual([item]);
    expect(fixture.componentInstance.lowStock(item)).toBe(true);

    fixture.componentInstance.toggleLowStockOnly();
    expect(alerts).toHaveBeenCalled();
    expect(fixture.componentInstance.lowStockOnly()).toBe(true);

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);
  });

  it('opens the item and restock dialogs', () => {
    stubApis();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(InventoryComponent);
    fixture.detectChanges();

    fixture.componentInstance.openEditModal(item);
    expect(open).toHaveBeenCalledWith(InventoryItemDialogComponent, expect.any(Object));
    fixture.componentInstance.openRestockModal(item);
    expect(open).toHaveBeenCalledWith(InventoryRestockDialogComponent, { item });
  });

  it('opens the tracking dialog after confirmation', async () => {
    stubApis();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(item) } as any);
    const fixture = TestBed.createComponent(InventoryComponent);
    fixture.detectChanges();
    fixture.componentInstance.untracked.set([item]);

    fixture.componentInstance.startTracking(item);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(open).toHaveBeenCalledWith(InventoryTrackingDialogComponent, { item });
  });

  it('sends one delete per item while a delete is in flight (#38)', async () => {
    const { api } = stubApis();
    const pending = new Subject<void>();
    const remove = vi.spyOn(api, 'removeById').mockReturnValue(pending as any);
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    const fixture = TestBed.createComponent(InventoryComponent);
    fixture.detectChanges();

    fixture.componentInstance.deleteItem(item);
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.componentInstance.deleteItem(item);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(remove).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.deletingIds().has(item.id)).toBe(true);
    pending.next();
    pending.complete();
    expect(fixture.componentInstance.deletingIds().has(item.id)).toBe(false);
    expect(fixture.componentInstance.items()).toEqual([]);
  });

  it('toasts when suppliers or items fail to load (#38)', () => {
    const { supplierList, list } = stubApis();
    supplierList.mockReturnValue(throwError(() => ({ serverMessage: 'Suppliers down' })));
    list.mockReturnValue(throwError(() => ({ serverMessage: 'Items down' })));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(InventoryComponent);
    fixture.detectChanges();

    expect(toast).toHaveBeenCalledWith('Suppliers down', { warn: true });
    expect(toast).toHaveBeenCalledWith('Items down', { warn: true });
  });
});

describe('InventoryItemDialogComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryItemDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DialogRef, useValue: { close: vi.fn() } },
        { provide: DIALOG_DATA, useValue: { item: null, suppliers: [] } },
      ],
    }).compileComponents();
  });

  it('sends supplierId as null when no supplier is selected', () => {
    const api = TestBed.inject(InventoryApiService);
    const create = vi.spyOn(api, 'create').mockReturnValue(of({} as any));
    const fixture = TestBed.createComponent(InventoryItemDialogComponent);
    fixture.detectChanges();
    fixture.componentInstance.name.set('Flour');

    fixture.componentInstance.submit(new Event('submit'));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ supplierId: null }),
    );
  });
});

describe('InventoryRestockDialogComponent', () => {
  const item = { id: 'i-1', name: 'Flour' } as MenuItem;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryRestockDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DialogRef, useValue: { close: vi.fn() } },
        { provide: DIALOG_DATA, useValue: { item } },
      ],
    }).compileComponents();
  });

  it('sends one restock while a request is in flight and shows the backend error (#38)', () => {
    const api = TestBed.inject(InventoryApiService);
    const pending = new Subject<MenuItem>();
    const restock = vi.spyOn(api, 'restock').mockReturnValue(pending);
    const fixture = TestBed.createComponent(InventoryRestockDialogComponent);
    fixture.detectChanges();
    fixture.componentInstance.quantity.set('3');

    fixture.componentInstance.submit();
    fixture.componentInstance.submit();
    expect(restock).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.submitting()).toBe(true);

    pending.error({ serverMessage: 'Item is archived' });
    expect(fixture.componentInstance.submitting()).toBe(false);
    expect(fixture.componentInstance.error()).toBe('Item is archived');
  });
});
