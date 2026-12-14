import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  BranchesApiService,
  ENVIRONMENT_CONFIG,
  MenuApiService,
  MenuItem,
  UploadApiService,
} from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { MenuItemDialogComponent, MenuManagementComponent } from './menu-management.component';

describe('MenuManagementComponent', () => {
  const item: MenuItem = {
    id: 'm-1',
    branchId: 'br-1',
    name: 'Jollof',
    category: 'Main Course',
    priceKobo: 500000,
    isAvailable: true,
    quantityInStock: 0,
    reorderLevel: 0,
    trackStock: false,
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [MenuManagementComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const api = TestBed.inject(MenuApiService);
    const items = vi.spyOn(api, 'getAllItems').mockReturnValue(of([item]));
    const categories = vi.spyOn(api, 'getCategories').mockReturnValue(of([]));
    const units = vi.spyOn(api, 'getUnits').mockReturnValue(of([]));
    const create = vi.spyOn(api, 'createItem');
    return { api, items, categories, units, create };
  }

  it('loads unscoped menu, categories and units and renders money via app-money', () => {
    stubApis();
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.menuItems()).toEqual([item]);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);
    expect(host.textContent).toContain('5,000.00');
  });

  it('shows a grid of item images by default and toggles to a list', () => {
    stubApis();
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance.view()).toBe('grid');
    expect(host.querySelector('.menu-grid')).not.toBeNull();
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);

    fixture.componentInstance.setView('list');
    fixture.detectChanges();
    expect(host.querySelector('.menu-grid')).toBeNull();
    expect(host.querySelectorAll('.menu-row').length).toBe(1);
    expect(host.querySelectorAll('app-money').length).toBeGreaterThan(0);
    expect(host.textContent).toContain('5,000.00');
  });

  it('resolves relative item images against the configured API URL', () => {
    stubApis();
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.imageSrc({ ...item, imageUrl: '/uploads/x.png' })).toBe(
      `${environment.apiUrl}/uploads/x.png`,
    );
    expect(
      fixture.componentInstance.imageSrc({ ...item, imageUrl: 'https://cdn.test/x.png' }),
    ).toBe('https://cdn.test/x.png');
  });

  it('filters by category locally', () => {
    stubApis();
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();
    fixture.componentInstance.selectCategory('Drinks');
    expect(fixture.componentInstance.menuItems()).toEqual([]);
    fixture.componentInstance.selectCategory('Main Course');
    expect(fixture.componentInstance.menuItems()).toEqual([item]);
  });

  it('edits an item and shows the saved values', () => {
    stubApis();
    const saved = { ...item, description: 'Smoky rice', priceKobo: 550050 };
    const open = vi
      .spyOn(TestBed.inject(DialogService), 'open')
      .mockReturnValue({ closed: of(saved) } as any);
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    fixture.componentInstance.editItem(item);

    expect(open).toHaveBeenCalledWith(MenuItemDialogComponent, expect.objectContaining({ item }));
    expect(fixture.componentInstance.items()).toEqual([saved]);
  });

  it('opens the item dialog without calling create immediately', () => {
    stubApis();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    fixture.componentInstance.openAddModal();
    expect(open).toHaveBeenCalledWith(MenuItemDialogComponent, expect.any(Object));
  });

  it('surfaces category and unit load errors and keeps the default lists', () => {
    const api = stubApis();
    api.categories.mockReturnValue(throwError(() => ({ status: 500 })));
    api.units.mockReturnValue(throwError(() => ({ status: 500 })));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.apiCategories()).toEqual([]);
    expect(fixture.componentInstance.apiUnits()).toEqual([]);
    expect(fixture.componentInstance.categories()).toContain('Main Course');
    expect(toast).toHaveBeenCalledWith('Could not load categories', { warn: true });
    expect(toast).toHaveBeenCalledWith('Could not load units', { warn: true });
  });

  it('surfaces availability toggle errors and leaves the item unchanged', () => {
    const { api } = stubApis();
    vi.spyOn(api, 'toggleAvailability').mockReturnValue(throwError(() => ({ status: 500 })));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    fixture.componentInstance.toggleAvailability(item);

    expect(toast).toHaveBeenCalledWith('Could not update availability', { warn: true });
    expect(fixture.componentInstance.items()[0].isAvailable).toBe(true);
    expect(fixture.componentInstance.togglingIds().has(item.id)).toBe(false);
  });

  it('sends one availability toggle per item while one is in flight', () => {
    const { api } = stubApis();
    const pending = new Subject<MenuItem>();
    const toggle = vi.spyOn(api, 'toggleAvailability').mockReturnValue(pending.asObservable());
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    fixture.componentInstance.toggleAvailability(item);
    fixture.componentInstance.toggleAvailability(item);
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.togglingIds().has(item.id)).toBe(true);

    pending.next(item);
    pending.complete();
    expect(fixture.componentInstance.togglingIds().has(item.id)).toBe(false);
    expect(fixture.componentInstance.items()[0].isAvailable).toBe(false);
  });

  it('sends one delete per item while one is in flight', async () => {
    const { api } = stubApis();
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    const pending = new Subject<void>();
    const del = vi.spyOn(api, 'deleteItem').mockReturnValue(pending.asObservable() as never);
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    // Two clicks before the confirm resolves, then a third once the first request is in flight.
    fixture.componentInstance.deleteItem(item);
    fixture.componentInstance.deleteItem(item);
    await flushPromises();
    fixture.componentInstance.deleteItem(item);
    await flushPromises();
    expect(del).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.deletingIds().has(item.id)).toBe(true);

    pending.next();
    pending.complete();
    expect(fixture.componentInstance.deletingIds().has(item.id)).toBe(false);
    expect(fixture.componentInstance.items()).toEqual([]);
  });

  it('surfaces delete errors and releases the row', async () => {
    const { api } = stubApis();
    vi.spyOn(TestBed.inject(DialogService), 'confirm').mockResolvedValue(true);
    vi.spyOn(api, 'deleteItem').mockReturnValue(throwError(() => ({ status: 500 })));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    fixture.componentInstance.deleteItem(item);
    await flushPromises();

    expect(toast).toHaveBeenCalledWith('Could not delete item', { warn: true });
    expect(fixture.componentInstance.deletingIds().has(item.id)).toBe(false);
    expect(fixture.componentInstance.items()).toEqual([item]);
  });
});

describe('MenuItemDialogComponent', () => {
  const created: MenuItem = {
    id: 'm-2',
    branchId: 'br-1',
    name: 'Zobo',
    category: 'Drinks',
    priceKobo: 150000,
    isAvailable: true,
    quantityInStock: 0,
    reorderLevel: 0,
    trackStock: false,
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [MenuItemDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DialogRef, useValue: { close: vi.fn() } },
        { provide: DIALOG_DATA, useValue: { categories: ['Drinks'], units: ['Cup'] } },
      ],
    }).compileComponents();
  });

  function createFilledDialog(): ComponentFixture<MenuItemDialogComponent> {
    const fixture = TestBed.createComponent(MenuItemDialogComponent);
    fixture.detectChanges();
    const dialog = fixture.componentInstance;
    dialog.name.set('Zobo');
    dialog.category.set('Drinks');
    dialog.price.set('1500');
    dialog.unit.set('Cup');
    return fixture;
  }

  it('surfaces an image upload failure and still saves the item without an image', () => {
    localStorage.setItem('branchId', 'br-1');
    const create = vi
      .spyOn(TestBed.inject(MenuApiService), 'createItem')
      .mockReturnValue(of(created));
    vi.spyOn(TestBed.inject(UploadApiService), 'uploadFile').mockReturnValue(
      throwError(() => ({ status: 413 })),
    );
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = createFilledDialog();
    fixture.componentInstance.imageFile.set(new File(['x'], 'x.png', { type: 'image/png' }));

    fixture.componentInstance.submit(new Event('submit'));

    expect(toast).toHaveBeenCalledWith('Could not upload the image. Saving the item without it.', {
      warn: true,
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ branchId: 'br-1', priceKobo: 150000, imageUrl: undefined }),
    );
    expect(fixture.componentInstance.submitting()).toBe(false);
  });

  it('surfaces a branch lookup failure and still sends the unchanged create request', () => {
    vi.spyOn(TestBed.inject(BranchesApiService), 'list').mockReturnValue(
      throwError(() => ({ status: 500 })),
    );
    const create = vi
      .spyOn(TestBed.inject(MenuApiService), 'createItem')
      .mockReturnValue(of(created));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = createFilledDialog();

    fixture.componentInstance.submit(new Event('submit'));

    expect(toast).toHaveBeenCalledWith('Could not look up your branch', { warn: true });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ branchId: '' }));
  });

  it('sends one create while one is in flight and clears the saving state on failure', () => {
    localStorage.setItem('branchId', 'br-1');
    const pending = new Subject<MenuItem>();
    const create = vi
      .spyOn(TestBed.inject(MenuApiService), 'createItem')
      .mockReturnValue(pending.asObservable());
    const fixture = createFilledDialog();

    fixture.componentInstance.submit(new Event('submit'));
    fixture.componentInstance.submit(new Event('submit'));
    expect(create).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.submitting()).toBe(true);

    pending.error({ status: 500 });
    expect(fixture.componentInstance.submitting()).toBe(false);
    expect(fixture.componentInstance.error()).toBe('Could not add menu item');
  });

  it('sends the description with a new item', () => {
    localStorage.setItem('branchId', 'br-1');
    const create = vi
      .spyOn(TestBed.inject(MenuApiService), 'createItem')
      .mockReturnValue(of(created));
    const fixture = createFilledDialog();
    fixture.componentInstance.description.set('  Cold hibiscus drink  ');

    fixture.componentInstance.submit(new Event('submit'));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'Cold hibiscus drink' }),
    );
  });

  it('rejects a description over the limit before sending anything', () => {
    const create = vi.spyOn(TestBed.inject(MenuApiService), 'createItem');
    const fixture = createFilledDialog();
    fixture.componentInstance.description.set('x'.repeat(501));

    fixture.componentInstance.submit(new Event('submit'));

    expect(create).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toContain('500');
  });

  it('creates one category while one is in flight and surfaces the failure', () => {
    const pendingCreate = new Subject<never>();
    const createCategory = vi
      .spyOn(TestBed.inject(MenuApiService), 'createCategory')
      .mockReturnValue(pendingCreate.asObservable());
    const open = vi
      .spyOn(TestBed.inject(DialogService), 'open')
      .mockReturnValue({ closed: of('Soups') } as never);
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(MenuItemDialogComponent);
    fixture.detectChanges();

    fixture.componentInstance.onCategory('__add_category__');
    fixture.componentInstance.onCategory('__add_category__');
    expect(open).toHaveBeenCalledTimes(1);
    expect(createCategory).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.creatingCategory()).toBe(true);

    pendingCreate.error({ status: 500 });
    expect(fixture.componentInstance.creatingCategory()).toBe(false);
    expect(toast).toHaveBeenCalledWith('Could not create category', { warn: true });
  });

  it('creates one unit while one is in flight', () => {
    const pendingCreate = new Subject<never>();
    const createUnit = vi
      .spyOn(TestBed.inject(MenuApiService), 'createUnit')
      .mockReturnValue(pendingCreate.asObservable());
    vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({
      closed: of('Bowl'),
    } as never);
    const fixture = TestBed.createComponent(MenuItemDialogComponent);
    fixture.detectChanges();

    fixture.componentInstance.onUnit('__add_unit__');
    fixture.componentInstance.onUnit('__add_unit__');
    expect(createUnit).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.creatingUnit()).toBe(true);

    pendingCreate.complete();
    expect(fixture.componentInstance.creatingUnit()).toBe(false);
  });
});

async function flushPromises(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}
