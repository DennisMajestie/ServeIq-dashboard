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
import { Branch, BranchesApiService, ENVIRONMENT_CONFIG, ReportsApiService } from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { ReportsComponent } from './reports.component';

describe('ReportsComponent', () => {
  const sampleBranches: Branch[] = [
    {
      id: 'br-1',
      businessId: 'biz-1',
      name: 'Main',
      address: '1 Road',
      phoneNumber: '+2348011111111',
    },
    {
      id: 'br-2',
      businessId: 'biz-1',
      name: 'Annex',
      address: '2 Road',
      phoneNumber: '+2348022222222',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('switches across all 5 tabs, keeps exact branch param convention, charts peak hours, and displays money via <app-money>', () => {
    const reportsApi = TestBed.inject(ReportsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);

    vi.spyOn(branchesApi, 'list').mockReturnValue(of(sampleBranches));
    const salesSpy = vi
      .spyOn(reportsApi, 'getSales')
      .mockReturnValue(
        of([{ date: '2026-03-01', revenueKobo: 250000, orderCount: 5, paymentMethod: 'card' }]),
      );
    const peakSpy = vi
      .spyOn(reportsApi, 'getPeakHours')
      .mockReturnValue(of([{ hour: 13, orderCount: 7, revenueKobo: 300000 }]));
    const itemsSpy = vi.spyOn(reportsApi, 'getTopItems').mockReturnValue(
      of([
        {
          menuItemId: 'm-1',
          name: 'Jollof',
          category: 'Mains',
          quantitySold: 12,
          revenueKobo: 480000,
        },
      ]),
    );
    const velSpy = vi
      .spyOn(reportsApi, 'getTableVelocity')
      .mockReturnValue(
        of([{ tableId: 't-1', tableNumber: 'T4', avgDurationMinutes: 42, totalCovers: 9 }]),
      );
    const effSpy = vi
      .spyOn(reportsApi, 'getPeakEfficiency')
      .mockReturnValue(of([{ hour: 19, totalCovers: 14, avgDurationMinutes: 38 }]));

    const fixture = TestBed.createComponent(ReportsComponent);
    fixture.detectChanges();

    const df = fixture.componentInstance.dateFrom();
    const dt = fixture.componentInstance.dateTo();
    expect(salesSpy).toHaveBeenCalledWith(df, dt);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('2,500.00');

    // Select specific branch
    fixture.componentInstance.onBranchChange('br-2');
    expect(salesSpy).toHaveBeenLastCalledWith(df, dt); // still unscoped per old screen

    fixture.componentInstance.switchTab('peak-hours');
    fixture.detectChanges();
    expect(peakSpy).toHaveBeenLastCalledWith('br-2', df, dt);
    expect(fixture.nativeElement.querySelector('app-ui-chart canvas')).toBeTruthy();

    fixture.componentInstance.switchTab('top-items');
    fixture.detectChanges();
    expect(itemsSpy).toHaveBeenLastCalledWith(df, dt);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('4,800.00');

    fixture.componentInstance.switchTab('table-velocity');
    fixture.detectChanges();
    expect(velSpy).toHaveBeenLastCalledWith('br-2', df, dt);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('T4');

    fixture.componentInstance.switchTab('peak-efficiency');
    fixture.detectChanges();
    expect(effSpy).toHaveBeenLastCalledWith(df, dt);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('19:00');
  });

  it('handles load errors cleanly and enforces view_reports guard', async () => {
    const reportsApi = TestBed.inject(ReportsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(branchesApi, 'list').mockReturnValue(throwError(() => new Error('500')));
    vi.spyOn(reportsApi, 'getSales').mockReturnValue(throwError(() => new Error('500')));

    const fixture = TestBed.createComponent(ReportsComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.branches()).toEqual([]);

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_reports');
    const guard = permissionGuard('view_reports');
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

  it('toasts the backend message when a report fails instead of looking empty (#25)', () => {
    const reportsApi = TestBed.inject(ReportsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    const toasts = TestBed.inject(ToastService);
    const toast = vi.spyOn(toasts, 'toast');
    vi.spyOn(branchesApi, 'list').mockReturnValue(of(sampleBranches));
    vi.spyOn(reportsApi, 'getSales').mockReturnValue(
      throwError(() => ({ serverMessage: 'Report service down' })),
    );

    const fixture = TestBed.createComponent(ReportsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(toast).toHaveBeenCalledWith('Report service down', { warn: true });
  });

  it('notes that the branch filter does not apply to Sales, Top Items and Peak Efficiency', () => {
    const reportsApi = TestBed.inject(ReportsApiService);
    const branchesApi = TestBed.inject(BranchesApiService);
    vi.spyOn(branchesApi, 'list').mockReturnValue(of(sampleBranches));
    vi.spyOn(reportsApi, 'getSales').mockReturnValue(of([]));
    vi.spyOn(reportsApi, 'getPeakHours').mockReturnValue(of([]));

    const fixture = TestBed.createComponent(ReportsComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.rep-scope-note')).toBeNull();

    fixture.componentInstance.onBranchChange('br-2');
    fixture.detectChanges();
    expect(host.querySelector('.rep-scope-note')?.textContent).toContain('covers all branches');

    fixture.componentInstance.switchTab('peak-hours');
    fixture.detectChanges();
    expect(host.querySelector('.rep-scope-note')).toBeNull();
  });
});
