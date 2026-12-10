import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { AdminApiService, AdminFeedback, showApiErrorToast } from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { BadgeTone, UiBadgeComponent } from '../../../ui/badge.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiDialogComponent } from '../../../ui/dialog.component';
import { DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiIconComponent } from '../../../ui/icon.component';
import { PaginationMeta, UiPaginationComponent } from '../../../ui/pagination.component';
import { UiOption, UiSelectComponent } from '../../../ui/select.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_review: 'In Review',
  resolved: 'Resolved',
};

const CATEGORY_LABELS: Record<string, string> = {
  bug: 'Bug',
  feature: 'Feature Request',
  ux: 'UX Improvement',
  performance: 'Performance',
  other: 'Other',
};

const STATUS_OPTIONS: readonly UiOption[] = [
  { value: '', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'in_review', label: 'In Review' },
  { value: 'resolved', label: 'Resolved' },
];

export interface AdminFeedbackDetailData {
  readonly item: AdminFeedback;
}

@Component({
  selector: 'app-admin-feedback-detail-dialog',
  imports: [UiBadgeComponent, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Feedback Detail">
      <div class="fb-detail">
        <div class="fb-detail__meta">
          <app-ui-badge tone="neutral">{{ categoryLabel(item.category) }}</app-ui-badge>
          <span class="muted">Submitted {{ formattedDate() }}</span>
        </div>
        <p class="fb-detail__msg">{{ item.message }}</p>
        <p class="muted fb-detail__by">
          By <strong>{{ submitter() }}</strong>
          @if (item.user?.email) {
            ({{ item.user?.email }})
          }
        </p>
        @if (item.url) {
          <p class="fb-detail__link">
            URL:
            <a [href]="item.url" target="_blank" rel="noopener noreferrer">{{ item.url }}</a>
          </p>
        }
        @if (item.screenshot) {
          <p class="fb-detail__link">
            Screenshot attached:
            <a [href]="item.screenshot" target="_blank" rel="noopener noreferrer">view</a>
          </p>
        }
        @if (item.admin_notes) {
          <p class="fb-detail__notes"><strong>Admin notes:</strong> {{ item.admin_notes }}</p>
        }
      </div>

      <div dialog-actions>
        <app-ui-button variant="secondary" (click)="close(false)">Close</app-ui-button>
        @if (item.status !== 'resolved') {
          <app-ui-button (click)="close(true)">Mark Resolved</app-ui-button>
        }
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .fb-detail {
      display: grid;
      gap: 10px;
      min-width: min(520px, 84vw);
      line-height: 1.5;
    }
    .fb-detail__meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .fb-detail__msg {
      margin: 0;
      color: var(--ink);
      white-space: pre-wrap;
    }
    .fb-detail__by,
    .fb-detail__link,
    .fb-detail__notes {
      margin: 0;
      font-size: var(--fs-md);
    }
    .fb-detail__link a {
      color: var(--accent);
      word-break: break-all;
    }
  `,
})
export class AdminFeedbackDetailDialogComponent {
  private readonly ref = inject(DialogRef<boolean | undefined>);
  private readonly data = inject<AdminFeedbackDetailData>(DIALOG_DATA);

  readonly item = this.data.item;

  submitter(): string {
    return this.item.user?.full_name ?? this.item.user?.fullName ?? 'Staff';
  }

  categoryLabel(category: string): string {
    return CATEGORY_LABELS[category] ?? category;
  }

  formattedDate(): string {
    return new Date(this.item.created_at).toLocaleString();
  }

  close(resolve: boolean): void {
    this.ref.close(resolve);
  }
}

@Component({
  selector: 'app-admin-feedback',
  imports: [
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiPaginationComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Platform Feedback</h1>
        <p>
          Beta feedback submitted by staff across all businesses. Review and resolve submissions.
        </p>
      </div>
    </div>

    <section class="card fb-filter">
      <div class="fb-filter__row">
        <div class="fb-filter__group">
          <label class="muted" for="fb-status">Status</label>
          <app-ui-select
            id="fb-status"
            [options]="statusOptions"
            [value]="statusFilter()"
            (valueChange)="onStatusChange($event)"
          />
        </div>
        <app-ui-button
          variant="secondary"
          (click)="reset()"
          [disabled]="isLoading()"
          [loading]="isLoading()"
        >
          Reset
        </app-ui-button>
      </div>
    </section>

    <section class="card">
      @if (isLoading() && items().length === 0) {
        <div class="fb-loading" aria-busy="true">
          @for (item of [0, 1, 2, 3]; track item) {
            <app-ui-skeleton height="36px" />
          }
        </div>
      } @else if (items().length === 0) {
        <app-ui-empty-state icon="info" title="No feedback submissions found." />
      } @else {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Category</th>
                <th>Message</th>
                <th>Submitted By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.id) {
                <tr>
                  <td class="num fb-date">{{ formatDate(item.created_at) }}</td>
                  <td>
                    <app-ui-badge tone="neutral">{{ categoryLabel(item.category) }}</app-ui-badge>
                  </td>
                  <td class="fb-msg" [title]="item.message">{{ item.message }}</td>
                  <td>
                    <div class="fb-user">
                      <strong>{{ submitterName(item) }}</strong>
                      <small class="muted">{{ item.user?.email || item.branch_id || '—' }}</small>
                    </div>
                  </td>
                  <td>
                    <app-ui-badge [tone]="statusTone(item.status)">
                      {{ statusLabel(item.status) }}
                    </app-ui-badge>
                  </td>
                  <td>
                    <div class="row-actions">
                      <app-ui-button
                        variant="ghost"
                        size="sm"
                        aria-label="View details"
                        (click)="inspect(item)"
                      >
                        <app-ui-icon name="info" [size]="16" />
                        View
                      </app-ui-button>
                      @if (item.status !== 'resolved') {
                        <app-ui-button
                          variant="secondary"
                          size="sm"
                          aria-label="Mark resolved"
                          (click)="setStatus(item, 'resolved')"
                          [loading]="busyIds().has(item.id)"
                          [disabled]="busyIds().has(item.id)"
                        >
                          <app-ui-icon name="check" [size]="16" />
                          Resolve
                        </app-ui-button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="fb-footer">
          <span class="muted">{{ meta().total }} submissions</span>
          <app-ui-pagination [meta]="paginationMeta()" (pageChange)="changePage($event)" />
        </div>
      }
    </section>
  `,
  styles: `
    .fb-filter {
      margin-bottom: 16px;
    }
    .fb-filter__row {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 12px;
    }
    .fb-filter__group {
      display: grid;
      gap: 6px;
      min-width: 180px;
    }
    .fb-filter__group label {
      font-size: var(--fs-sm);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .fb-loading {
      display: grid;
      gap: 10px;
    }
    .table-scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--fs-md);
    }
    th,
    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    th {
      color: var(--muted);
      font-weight: 600;
    }
    .fb-date {
      white-space: nowrap;
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .fb-msg {
      max-width: 340px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--ink);
    }
    .fb-user {
      display: grid;
      gap: 2px;
    }
    .row-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .fb-footer {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
      font-size: var(--fs-md);
    }
  `,
})
export class AdminFeedbackComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly busyIds = signal<ReadonlySet<string>>(new Set());

  readonly statusOptions = STATUS_OPTIONS;
  readonly items = signal<AdminFeedback[]>([]);
  readonly meta = signal<{ total: number; page: number; limit: number; totalPages: number }>({
    total: 0,
    page: 1,
    limit: 50,
    totalPages: 0,
  });
  readonly isLoading = signal(false);
  readonly statusFilter = signal('');

  readonly paginationMeta = computed<PaginationMeta>(() => {
    const m = this.meta();
    return {
      page: m.page,
      perPage: m.limit,
      total: m.total,
      totalPages: Math.max(1, m.totalPages),
    };
  });

  ngOnInit(): void {
    this.load();
  }

  categoryLabel(category: string): string {
    return CATEGORY_LABELS[category] ?? category;
  }

  statusLabel(status: string): string {
    return STATUS_LABELS[status] ?? status;
  }

  statusTone(status: string): BadgeTone {
    if (status === 'resolved') return 'good';
    if (status === 'in_review') return 'info';
    if (status === 'open') return 'warn';
    return 'neutral';
  }

  submitterName(item: AdminFeedback): string {
    return item.user?.full_name ?? item.user?.fullName ?? 'Staff';
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  }

  onStatusChange(value: string): void {
    this.statusFilter.set(value);
    this.meta.set({ total: 0, page: 1, limit: 50, totalPages: 0 });
    this.load();
  }

  changePage(page: number): void {
    const totalPages = this.meta().totalPages;
    if (page < 1 || (totalPages && page > totalPages)) return;
    this.meta.update((m) => ({ ...m, page }));
    this.load(page);
  }

  reset(): void {
    this.statusFilter.set('');
    this.meta.set({ total: 0, page: 1, limit: 50, totalPages: 0 });
    this.load();
  }

  inspect(item: AdminFeedback): void {
    const ref = this.dialogs.open(AdminFeedbackDetailDialogComponent, { item });
    ref.closed.subscribe((shouldResolve) => {
      if (shouldResolve === true) {
        this.setStatus(item, 'resolved');
      }
    });
  }

  setStatus(item: AdminFeedback, status: string): void {
    // Guard against concurrent status updates for the same item (double-click).
    if (this.busyIds().has(item.id)) return;
    this.busyIds.update((s) => new Set(s).add(item.id));
    this.adminApi
      .updateFeedbackStatus(item.id, status)
      .pipe(finalize(() => this.clearBusy(item.id)))
      .subscribe({
        next: (updated) => {
          this.items.update((list) =>
            list.map((entry) => (entry.id === updated.id ? { ...entry, ...updated } : entry)),
          );
        },
        error: () => {
          this.toasts.toast('Could not update feedback status. Please try again.', { warn: true });
        },
      });
  }

  private clearBusy(id: string): void {
    this.busyIds.update((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  }

  private load(page?: number): void {
    this.isLoading.set(true);
    const p = page || this.meta().page || 1;
    const params: Record<string, string | number> = { page: p, limit: 50 };
    if (this.statusFilter()) params['status'] = this.statusFilter();

    this.adminApi.getAdminFeedback(params).subscribe({
      next: (res) => {
        const data = (res && res.data) || [];
        this.items.set(data);
        this.meta.set({
          total: res?.meta?.total || 0,
          page: res?.meta?.page || p,
          limit: res?.meta?.limit || 50,
          totalPages: res?.meta?.totalPages || 0,
        });
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to load feedback'), { warn: true });
      },
    });
  }
}
