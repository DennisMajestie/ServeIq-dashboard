import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  Branch,
  BranchesApiService,
  ReviewItem,
  ReviewsApiService,
  ReviewsResponse,
  showApiErrorToast,
} from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiPaginationComponent } from '../../ui/pagination.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

const RATING_OPTIONS: readonly UiOption[] = [
  { value: '', label: 'All ratings' },
  { value: '5', label: '5 stars' },
  { value: '4', label: '4+ stars' },
  { value: '3', label: '3+ stars' },
  { value: '1', label: '1+ star' },
];

@Component({
  selector: 'app-reviews',
  imports: [
    DatePipe,
    UiBadgeComponent,
    UiEmptyStateComponent,
    UiPaginationComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Reviews</h1>
        <p>Customer satisfaction across your branches</p>
      </div>
      @if (response(); as res) {
        <div class="card avg-card">
          <strong class="avg-value num">{{ res.meta.average.toFixed(1) }} / 5</strong>
          <small class="muted">
            {{ res.meta.count }} review{{ res.meta.count === 1 ? '' : 's' }}
          </small>
        </div>
      }
    </div>

    <div class="rev-filters">
      <div class="rev-filter">
        <label class="sr" for="rev-branch">Filter by branch</label>
        <app-ui-select
          id="rev-branch"
          [options]="branchOptions()"
          [value]="branchFilter()"
          (valueChange)="onBranchChange($event)"
        />
      </div>
      <div class="rev-filter">
        <label class="sr" for="rev-rating">Filter by minimum rating</label>
        <app-ui-select
          id="rev-rating"
          [options]="ratingOptions"
          [value]="minRatingFilter()"
          (valueChange)="onRatingChange($event)"
        />
      </div>
    </div>

    @if (loading()) {
      <div class="rev-list" aria-busy="true">
        @for (item of [0, 1, 2]; track item) {
          <section class="card">
            <app-ui-skeleton width="180px" height="16px" />
            <app-ui-skeleton height="42px" />
          </section>
        }
      </div>
    } @else if (reviews().length === 0) {
      <section class="card">
        <app-ui-empty-state
          title="No reviews yet"
          message="Reviews appear here once customers rate their visits."
        />
      </section>
    } @else {
      <div class="rev-list">
        @for (r of reviews(); track r.id) {
          <article class="card rev-card">
            <div class="rev-card__top">
              <div class="stars" [attr.aria-label]="r.rating + ' out of 5 stars'">
                @for (i of [0, 1, 2, 3, 4]; track i) {
                  <span class="star" [class.filled]="i <= r.rating - 1">★</span>
                }
              </div>
              <app-ui-badge tone="info">{{ r.rating }}/5</app-ui-badge>
              @if (r.branchName) {
                <strong>{{ r.branchName }}</strong>
              }
              <small class="rev-card__date muted">{{ r.createdAt | date: 'medium' }}</small>
            </div>

            @if (r.comment) {
              <p class="rev-card__comment">{{ r.comment }}</p>
            } @else {
              <p class="rev-card__empty muted">No written comment.</p>
            }

            @if (r.items.length > 0) {
              <div class="rev-card__items">
                @for (it of r.items; track $index) {
                  <app-ui-badge tone="neutral">{{ it.name }} ×{{ it.quantity }}</app-ui-badge>
                }
              </div>
            }
          </article>
        }
      </div>
    }

    @if (response(); as res) {
      <div class="rev-pager">
        <app-ui-pagination [meta]="res.meta" (pageChange)="load($event)" />
      </div>
    }
  `,
  styles: `
    .avg-card {
      padding: 12px 20px;
      border-radius: var(--r-md);
      background: linear-gradient(140deg, var(--accent-soft), var(--card));
      box-shadow: var(--shadow-sm);
      text-align: center;
      display: grid;
      gap: 2px;
    }
    .avg-value {
      font-size: var(--fs-2xl);
      color: var(--accent-text);
    }
    .rev-filters {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: var(--gap);
    }
    .rev-filter {
      min-width: 180px;
    }
    .rev-list {
      display: grid;
      gap: 12px;
    }
    .rev-card {
      display: grid;
      gap: 12px;
      padding: 18px;
      box-shadow: var(--shadow-sm);
    }
    .rev-card__top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .stars {
      letter-spacing: 2px;
      color: var(--line-2);
      font-size: var(--fs-lg);
    }
    .star.filled {
      color: var(--accent);
    }
    .rev-card__date {
      margin-left: auto;
    }
    .rev-card__comment {
      margin: 0;
      color: var(--ink);
      line-height: 1.5;
    }
    .rev-card__empty {
      margin: 0;
      font-style: italic;
    }
    .rev-card__items {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding-top: 10px;
      border-top: 1px solid var(--line);
    }
    .rev-pager {
      margin-top: var(--gap);
      display: flex;
      justify-content: center;
    }
  `,
})
export class ReviewsComponent implements OnInit {
  private readonly reviewsApi = inject(ReviewsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly toasts = inject(ToastService);

  readonly ratingOptions = RATING_OPTIONS;
  readonly response = signal<ReviewsResponse | null>(null);
  readonly reviews = signal<ReviewItem[]>([]);
  readonly branches = signal<Branch[]>([]);
  readonly loading = signal(true);
  readonly branchFilter = signal('');
  readonly minRatingFilter = signal('');

  readonly branchOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: 'All branches' },
    ...this.branches().map((b) => ({ value: b.id, label: b.name })),
  ]);

  ngOnInit(): void {
    this.branchesApi.list().subscribe({
      next: (branches) => this.branches.set(Array.isArray(branches) ? branches : []),
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Failed to load branches'), { warn: true }),
    });
    this.load(1);
  }

  onBranchChange(value: string): void {
    this.branchFilter.set(value);
    this.load(1);
  }

  onRatingChange(value: string): void {
    this.minRatingFilter.set(value);
    this.load(1);
  }

  load(page: number): void {
    this.loading.set(true);
    this.reviewsApi
      .getReviews({
        branchId: this.branchFilter() || undefined,
        minRating: this.minRatingFilter() || undefined,
        page: String(page || 1),
        limit: '50',
      })
      .subscribe({
        next: (res) => {
          this.response.set(res);
          this.reviews.set(res?.data ?? []);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.toasts.toast(showApiErrorToast(err, 'Failed to load reviews'), { warn: true });
        },
      });
  }
}
