import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ENVIRONMENT_CONFIG, MenuApiService, MenuItem } from '@ombria/shared';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { MenuItemDialogComponent } from './menu-management.component';

describe('MenuItemDialogComponent in edit mode', () => {
  const item: MenuItem = {
    id: 'm-1',
    branchId: 'br-1',
    name: 'Jollof',
    category: 'Main Course',
    priceKobo: 500050,
    unit: 'Plate',
    prepType: 'cook',
    isAvailable: true,
    quantityInStock: 0,
    reorderLevel: 0,
    trackStock: false,
  };
  const close = vi.fn();

  beforeEach(async () => {
    close.mockReset();
    await TestBed.configureTestingModule({
      imports: [MenuItemDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DialogRef, useValue: { close } },
        {
          provide: DIALOG_DATA,
          useValue: { item, categories: ['Main Course'], units: ['Plate'] },
        },
      ],
    }).compileComponents();
  });

  it('starts from the saved values and keeps the kobo', () => {
    const update = vi
      .spyOn(TestBed.inject(MenuApiService), 'updateItem')
      .mockReturnValue(of({ ...item, description: 'Smoky rice' }));
    const create = vi.spyOn(TestBed.inject(MenuApiService), 'createItem');
    const fixture = TestBed.createComponent(MenuItemDialogComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.price()).toBe('5000.5');
    fixture.componentInstance.description.set('Smoky rice');

    fixture.componentInstance.submit(new Event('submit'));

    expect(update).toHaveBeenCalledWith('m-1', {
      name: 'Jollof',
      description: 'Smoky rice',
      category: 'Main Course',
      priceKobo: 500050,
      unit: 'Plate',
      prepType: 'cook',
    });
    expect(create).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledWith(expect.objectContaining({ description: 'Smoky rice' }));
  });

  it('keeps the form open when saving fails', () => {
    vi.spyOn(TestBed.inject(MenuApiService), 'updateItem').mockReturnValue(
      throwError(() => ({ status: 500 })),
    );
    const fixture = TestBed.createComponent(MenuItemDialogComponent);
    fixture.detectChanges();

    fixture.componentInstance.submit(new Event('submit'));

    expect(close).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toBe('Could not save menu item');
    expect(fixture.componentInstance.submitting()).toBe(false);
  });
});
