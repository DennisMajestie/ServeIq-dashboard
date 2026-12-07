import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, InventoryApiService, MenuItem } from '@ombria/shared';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { DialogService } from '../../../ui/dialog.service';
import { ReconcileComponent, ReconcileResultDialogComponent } from './reconcile.component';

describe('ReconcileComponent', () => {
  const item: MenuItem = {
    id: 'i-1',
    branchId: 'br-1',
    name: 'Flour',
    category: 'Ingredients',
    priceKobo: 100000,
    isAvailable: true,
    quantityInStock: 10,
    reorderLevel: 2,
    trackStock: true,
  };

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ReconcileComponent],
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
    const list = vi.spyOn(api, 'list').mockReturnValue(of([item]));
    const reconcile = vi
      .spyOn(api, 'reconcile')
      .mockReturnValue(of({ adjustments: [{ menuItemId: 'i-1', delta: -1, movementId: 'mv-1' }] }));
    return { api, list, reconcile };
  }

  it('loads items unscoped and sends the idempotency UUID in the body', () => {
    const api = stubApis();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(ReconcileComponent);
    fixture.detectChanges();

    const expectedId = fixture.componentInstance.reconcileId();
    fixture.componentInstance.submit();
    expect(api.list).toHaveBeenCalledWith();
    expect(api.reconcile).toHaveBeenCalledWith({
      reconciliation_id: expectedId,
      counts: [{ menu_item_id: 'i-1', physical_count: 10 }],
    });
    expect(fixture.componentInstance.reconcileId()).not.toBe(expectedId);
    expect(open).toHaveBeenCalledWith(ReconcileResultDialogComponent, expect.any(Object));
  });

  it('guards double submit until the request completes', () => {
    const api = stubApis();
    const pending = new Subject<{ adjustments: [] }>();
    api.reconcile.mockReturnValue(pending.asObservable());
    const fixture = TestBed.createComponent(ReconcileComponent);
    fixture.detectChanges();

    fixture.componentInstance.submit();
    fixture.componentInstance.submit();
    expect(api.reconcile).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.isSubmitting()).toBe(true);
    pending.next({ adjustments: [] });
    pending.complete();
    expect(fixture.componentInstance.isSubmitting()).toBe(false);
  });
});
