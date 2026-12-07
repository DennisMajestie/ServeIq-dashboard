import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, MenuApiService, MenuItem } from '@ombria/shared';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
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
    expect(fixture.componentInstance.imageSrc({ ...item, imageUrl: 'https://cdn.test/x.png' })).toBe(
      'https://cdn.test/x.png',
    );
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

  it('opens the item dialog without calling create immediately', () => {
    stubApis();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();

    fixture.componentInstance.openAddModal();
    expect(open).toHaveBeenCalledWith(MenuItemDialogComponent, expect.any(Object));
  });

  it('swallows category and unit load errors like the old screen', () => {
    const api = stubApis();
    api.categories.mockReturnValue(throwError(() => new Error('down')));
    const fixture = TestBed.createComponent(MenuManagementComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.apiCategories()).toEqual([]);
  });
});
