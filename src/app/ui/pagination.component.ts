import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { UiButtonComponent } from './button.component';

export interface PaginationMeta {
  readonly page: number;
  readonly per_page?: number;
  readonly perPage?: number;
  readonly total: number;
  readonly total_pages?: number;
  readonly totalPages?: number;
}

@Component({
  selector: 'app-ui-pagination',
  imports: [UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="ui-pagination" aria-label="Pagination">
      <app-ui-button variant="secondary" size="sm" [disabled]="page() <= 1" (click)="go(page() - 1)"
        >Previous</app-ui-button
      >
      @for (item of pages(); track item) {
        <button
          type="button"
          class="ui-pagination__page"
          [attr.aria-current]="item === page() ? 'page' : null"
          (click)="go(item)"
        >
          {{ item }}
        </button>
      }
      <app-ui-button
        variant="secondary"
        size="sm"
        [disabled]="page() >= totalPages()"
        (click)="go(page() + 1)"
        >Next</app-ui-button
      >
      <span class="ui-pagination__total">{{ meta()?.total ?? 0 }} total</span>
    </nav>
  `,
  styles: `
    .ui-pagination {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .ui-pagination__page {
      min-width: 34px;
      height: 32px;
      border-radius: var(--r-sm);
      border: 1px solid var(--line);
      background: var(--card);
      color: var(--ink);
      cursor: pointer;
      box-shadow: var(--shadow-sm);
      transition:
        background var(--ease) 0.18s,
        border-color var(--ease) 0.18s,
        color var(--ease) 0.18s;
    }
    .ui-pagination__page:hover {
      background: var(--card-2);
      border-color: var(--line-2);
    }
    .ui-pagination__page[aria-current='page'] {
      background: var(--accent);
      color: var(--accent-ink);
      border-color: var(--accent);
    }
    .ui-pagination__page[aria-current='page']:hover {
      background: var(--accent-hi);
      border-color: var(--accent-hi);
    }
    .ui-pagination__page:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .ui-pagination__total {
      color: var(--muted);
      font-size: var(--fs-sm);
      margin-left: 8px;
    }
  `,
})
export class UiPaginationComponent {
  /** Pagination metadata from the backend response. */
  readonly meta = input<PaginationMeta | null>(null);

  /** Emits the requested one-based page. */
  readonly pageChange = output<number>();

  readonly page = computed(() => this.meta()?.page ?? 1);
  readonly totalPages = computed(() => {
    const meta = this.meta();
    return meta?.total_pages ?? meta?.totalPages ?? 1;
  });
  readonly pages = computed(() => {
    const count = Math.min(7, this.totalPages());
    const start = Math.max(1, Math.min(this.page() - 3, this.totalPages() - count + 1));
    return Array.from({ length: count }, (_, index) => start + index);
  });

  go(value: number): void {
    if (value < 1 || value > this.totalPages() || value === this.page()) return;
    this.pageChange.emit(value);
  }
}
