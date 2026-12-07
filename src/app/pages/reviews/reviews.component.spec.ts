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
import {
  BranchesApiService,
  ENVIRONMENT_CONFIG,
  ReviewsApiService,
  ReviewsResponse,
} from '@ombria/shared';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { ReviewsComponent } from './reviews.component';

describe('ReviewsComponent', () => {
  const sampleResponse: ReviewsResponse = {
    data: [
      {
        id: 'rev-1',
        rating: 5,
        comment: 'Great service!',
        createdAt: '2026-03-01T12:00:00Z',
        branchId: 'br-1',
        branchName: 'Victoria Island',
        tabId: 'tab-1',
        tabType: 'dine_in',
        items: [{ name: 'Jollof Rice', quantity: 2 }],
      },
    ],
    meta: {
      total: 100,
      average: 4.5,
      count: 100,
      page: 1,
      limit: 50,
      totalPages: 2,
    },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReviewsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('sends identical query parameters and renders pagination meta and reviews', async () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const reviewsApi = TestBed.inject(ReviewsApiService);
    vi.spyOn(branchesApi, 'list').mockReturnValue(
      of([
        {
          id: 'br-1',
          businessId: 'biz-1',
          name: 'Victoria Island',
          address: '1',
          phoneNumber: '1',
        },
      ]),
    );
    const getSpy = vi.spyOn(reviewsApi, 'getReviews').mockReturnValue(of(sampleResponse));

    const fixture = TestBed.createComponent(ReviewsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getSpy).toHaveBeenCalledWith({
      branchId: undefined,
      minRating: undefined,
      page: '1',
      limit: '50',
    });

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('4.5 / 5');
    expect(text).toContain('100 reviews');
    expect(text).toContain('Great service!');
    expect(text).toContain('Jollof Rice ×2');

    // Filter changes reset to page 1 with exact keys
    fixture.componentInstance.onBranchChange('br-1');
    expect(getSpy).toHaveBeenLastCalledWith({
      branchId: 'br-1',
      minRating: undefined,
      page: '1',
      limit: '50',
    });

    fixture.componentInstance.onRatingChange('4');
    expect(getSpy).toHaveBeenLastCalledWith({
      branchId: 'br-1',
      minRating: '4',
      page: '1',
      limit: '50',
    });

    // Pagination emits page 2
    fixture.componentInstance.load(2);
    expect(getSpy).toHaveBeenLastCalledWith({
      branchId: 'br-1',
      minRating: '4',
      page: '2',
      limit: '50',
    });
  });

  it('enforces view_feedback permission guard', async () => {
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'view_feedback');
    const guard = permissionGuard('view_feedback');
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

  it('surfaces both load errors instead of swallowing them', async () => {
    const branchesApi = TestBed.inject(BranchesApiService);
    const reviewsApi = TestBed.inject(ReviewsApiService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    vi.spyOn(branchesApi, 'list').mockReturnValue(throwError(() => ({ status: 500 })));
    vi.spyOn(reviewsApi, 'getReviews').mockReturnValue(throwError(() => ({ status: 500 })));

    const fixture = TestBed.createComponent(ReviewsComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const messages = toastSpy.mock.calls.map((call) => call[0]);
    expect(messages).toContain('Failed to load branches');
    expect(messages).toContain('Failed to load reviews');
    expect(fixture.componentInstance.loading()).toBe(false);
  });
});
