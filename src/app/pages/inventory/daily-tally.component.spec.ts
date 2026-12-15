import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { DailyTallyReport, ENVIRONMENT_CONFIG, InventoryApiService } from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { DailyTallyComponent } from './daily-tally.component';

describe('DailyTallyComponent', () => {
  const sampleReport: DailyTallyReport = {
    summary: {
      date: '2026-03-01',
      summaryStatement: 'Balanced',
      totalOpeningValue: 1000000,
      totalRevenue: 450000,
      totalClosingValue: 550000,
      totalItemsSold: 15,
      totalItemsRestocked: 5,
      isAllBalanced: true,
    },
    items: [
      {
        id: 'item-1',
        itemName: 'Bottled Water',
        openingStock: 20,
        restockedToday: 5,
        soldToday: 15,
        closingStock: 10,
        revenueToday: 450000,
        unitPrice: 30000,
        openingValue: 600000,
        closingValue: 300000,
        isTallyValid: true,
        explanation: 'OK',
      },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DailyTallyComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('loads wrapped daily tally report, formats money through <app-money>, and reloads on date change', () => {
    const inventoryApi = TestBed.inject(InventoryApiService);
    const spy = vi
      .spyOn(inventoryApi, 'getDailyTally')
      .mockReturnValue(of({ report: sampleReport } as unknown as DailyTallyReport));

    const fixture = TestBed.createComponent(DailyTallyComponent);
    fixture.detectChanges();

    expect(spy).toHaveBeenCalledWith(fixture.componentInstance.selectedDate());
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('10,000.00');
    expect(text).toContain('4,500.00');
    expect(text).toContain('Bottled Water');
    expect(text).toContain('Everything adds up');

    fixture.componentInstance.onDateChange('2026-02-28');
    expect(spy).toHaveBeenLastCalledWith('2026-02-28');
  });

  it('handles load failure cleanly and enforces view_inventory_tally guard', async () => {
    const inventoryApi = TestBed.inject(InventoryApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(inventoryApi, 'getDailyTally').mockReturnValue(throwError(() => new Error('500')));

    const fixture = TestBed.createComponent(DailyTallyComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.isLoading()).toBe(false);
    expect(fixture.componentInstance.report()).toBeNull();

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_inventory_tally');
    const guard = permissionGuard('view_inventory_tally');
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
        ),
      ),
    ).toBe(true);

    vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
        ),
      ),
    ).toEqual(router.createUrlTree(['/login']));
  });

  it('shows the failure instead of "No data for this date" (#24)', () => {
    const inventoryApi = TestBed.inject(InventoryApiService);
    vi.spyOn(inventoryApi, 'getDailyTally').mockReturnValue(
      throwError(() => ({ serverMessage: 'Tally service down.' })),
    );

    const fixture = TestBed.createComponent(DailyTallyComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loadError()).toBe('Tally service down.');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Could not load the count for this date');
    expect(text).toContain('Tally service down.');
    expect(text).not.toContain('No data for this date.');
  });
});
