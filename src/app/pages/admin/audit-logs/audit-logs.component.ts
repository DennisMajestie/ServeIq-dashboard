import { DIALOG_DATA } from '@angular/cdk/dialog';
import { DatePipe, SlicePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AdminApiService, AdminAuditLog, showApiErrorToast } from '@ombria/shared';
import { ToastService } from '../../../core/toast.service';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiDateComponent } from '../../../ui/date.component';
import { UiDialogComponent } from '../../../ui/dialog.component';
import { DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../../ui/form-field.component';
import { UiInputComponent } from '../../../ui/input.component';
import { PaginationMeta, UiPaginationComponent } from '../../../ui/pagination.component';
import { UiOption, UiSelectComponent } from '../../../ui/select.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

export interface AuditPayloadDialogData {
  readonly payload: unknown;
  readonly title?: string;
}

@Component({
  selector: 'app-audit-payload-dialog',
  imports: [UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="title">
      <pre class="payload-pre">{{ formatted }}</pre>
    </app-ui-dialog>
  `,
  styles: `
    .payload-pre {
      margin: 0;
      padding: 14px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--well);
      color: var(--ink);
      font-family: var(--font-mono, monospace);
      font-size: var(--fs-xs);
      line-height: 1.5;
      max-height: 420px;
      max-width: min(640px, 80vw);
      overflow: auto;
    }
  `,
})
export class AuditPayloadDialogComponent {
  private readonly data = inject<AuditPayloadDialogData>(DIALOG_DATA);
  readonly title = this.data.title ?? 'Audit Payload';
  readonly formatted = JSON.stringify(this.data.payload, null, 2);
}

@Component({
  selector: 'app-admin-audit-logs',
  imports: [
    DatePipe,
    SlicePipe,
    UiButtonComponent,
    UiDateComponent,
    UiEmptyStateComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiPaginationComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Audit Logs</h1>
        <p>
          Platform-wide audit trail of every logged action. Filter by business, person, action,
          entity type, or date range.
        </p>
      </div>
    </div>

    <section class="card filter-bar">
      @if (userId()) {
        <p class="person">
          Showing only what <strong>{{ userName() || 'one person' }}</strong> did.
          <button type="button" class="linkbtn" (click)="onPersonChange('', '')">
            Show everyone
          </button>
        </p>
      }
      <div class="filter-row">
        <app-ui-form-field label="Business" for="audit-business">
          <app-ui-select
            id="audit-business"
            placeholder="All businesses"
            [options]="businesses()"
            [value]="businessId()"
            (valueChange)="onBusinessChange($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Action" for="audit-action">
          <app-ui-input
            id="audit-action"
            placeholder="e.g. order.approve"
            [value]="action()"
            (valueChange)="onActionChange($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Entity Type" for="audit-entity">
          <app-ui-input
            id="audit-entity"
            placeholder="e.g. order, tab"
            [value]="entityType()"
            (valueChange)="onEntityTypeChange($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="From" for="audit-from">
          <app-ui-date
            id="audit-from"
            [value]="dateFrom()"
            (valueChange)="onDateFromChange($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="To" for="audit-to">
          <app-ui-date id="audit-to" [value]="dateTo()" (valueChange)="onDateToChange($event)" />
        </app-ui-form-field>

        <app-ui-form-field label="Limit" for="audit-limit">
          <app-ui-input
            id="audit-limit"
            type="number"
            [value]="String(limit())"
            (valueChange)="onLimitChange($event)"
          />
        </app-ui-form-field>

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
      @if (isLoading() && logs().length === 0) {
        <div class="audit-loading" aria-busy="true">
          @for (item of [0, 1, 2, 3]; track item) {
            <app-ui-skeleton height="36px" />
          }
        </div>
      } @else if (logs().length === 0) {
        <app-ui-empty-state title="No audit log entries found." />
      } @else {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Entity</th>
                <th>User</th>
                <th>Business</th>
                <th>Payload</th>
              </tr>
            </thead>
            <tbody>
              @for (log of logs(); track log.id) {
                <tr>
                  <td class="cell-mono">{{ log.createdAt | date: 'short' }}</td>
                  <td class="cell-mono">
                    <strong>{{ log.action }}</strong>
                  </td>
                  <td>
                    <strong>{{ log.entityType || '—' }}</strong>
                    @if (log.entityId) {
                      <small class="muted"> · {{ log.entityId | slice: 0 : 8 }}</small>
                    }
                  </td>
                  <td>
                    @if (log.userName) {
                      <div class="cell-stack">
                        @if (log.userId && log.userId !== userId()) {
                          <button
                            type="button"
                            class="linkbtn person-link"
                            [attr.aria-label]="'Show only what ' + log.userName + ' did'"
                            (click)="onPersonChange(log.userId, log.userName)"
                          >
                            {{ log.userName }}
                          </button>
                        } @else {
                          <strong>{{ log.userName }}</strong>
                        }
                        <small class="muted">{{ log.userRole }}</small>
                      </div>
                    } @else {
                      <small class="muted">system</small>
                    }
                  </td>
                  <td>
                    <div class="cell-stack">
                      <strong>{{ log.businessName || '—' }}</strong>
                      @if (log.branchName) {
                        <small class="muted">{{ log.branchName }}</small>
                      }
                    </div>
                  </td>
                  <td>
                    @if (log.payload && hasKeys(log.payload)) {
                      <app-ui-button variant="secondary" size="sm" (click)="inspect(log)">
                        View
                      </app-ui-button>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="audit-footer">
          <span class="muted">{{ meta().total }} entries</span>
          <app-ui-pagination [meta]="paginationMeta()" (pageChange)="changePage($event)" />
        </div>
      }
    </section>
  `,
  styles: `
    .filter-bar {
      margin-bottom: 16px;
    }
    .filter-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      align-items: end;
    }
    .person {
      margin: 0 0 14px;
    }
    .person-link {
      text-align: left;
    }
    .audit-loading {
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
    .cell-mono {
      font-family: var(--font-mono);
      font-size: var(--fs-sm);
    }
    .cell-stack {
      display: grid;
      gap: 2px;
    }
    .audit-footer {
      margin-top: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
  `,
})
export class AuditLogsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  readonly String = String;
  readonly logs = signal<AdminAuditLog[]>([]);
  readonly meta = signal({ total: 0, page: 1, limit: 50, totalPages: 0 });
  readonly isLoading = signal(false);

  readonly businesses = signal<readonly UiOption[]>([]);
  readonly businessId = signal('');
  /** The Users page links here with one person already chosen. */
  readonly userId = signal(this.route.snapshot.queryParamMap.get('user_id') ?? '');
  readonly userName = signal(this.route.snapshot.queryParamMap.get('user_name') ?? '');
  readonly action = signal('');
  readonly entityType = signal('');
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly limit = signal(50);

  readonly paginationMeta = computed<PaginationMeta>(() => {
    const m = this.meta();
    return {
      page: m.page,
      perPage: m.limit,
      total: m.total,
      totalPages: m.totalPages || 1,
    };
  });

  ngOnInit(): void {
    this.load();
    this.adminApi.listAllBusinesses().subscribe({
      next: (list) =>
        this.businesses.set(
          list
            .map((b) => ({ value: b.id, label: b.name }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        ),
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load business names.'), {
          warn: true,
        }),
    });
  }

  onBusinessChange(value: string): void {
    this.businessId.set(value);
    this.apply();
  }

  onPersonChange(id: string, name: string): void {
    this.userId.set(id);
    this.userName.set(name);
    this.apply();
  }

  hasKeys(obj: unknown): boolean {
    return !!(obj && typeof obj === 'object' && Object.keys(obj).length);
  }

  onActionChange(value: string): void {
    this.action.set(value);
    this.apply();
  }

  onEntityTypeChange(value: string): void {
    this.entityType.set(value);
    this.apply();
  }

  onDateFromChange(value: string): void {
    this.dateFrom.set(value);
    this.apply();
  }

  onDateToChange(value: string): void {
    this.dateTo.set(value);
    this.apply();
  }

  onLimitChange(value: string): void {
    const parsed = Number(value);
    this.limit.set(Number.isFinite(parsed) && parsed > 0 ? parsed : 50);
    this.apply();
  }

  apply(): void {
    this.meta.set({ total: 0, page: 1, limit: this.limit(), totalPages: 0 });
    this.load();
  }

  changePage(page: number): void {
    if (page < 1 || (this.meta().totalPages && page > this.meta().totalPages)) return;
    this.meta.update((m) => ({ ...m, page }));
    this.load(page);
  }

  reset(): void {
    this.businessId.set('');
    this.userId.set('');
    this.userName.set('');
    this.action.set('');
    this.entityType.set('');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.limit.set(50);
    this.meta.set({ total: 0, page: 1, limit: 50, totalPages: 0 });
    this.load();
  }

  inspect(log: AdminAuditLog): void {
    this.dialogs.open<AuditPayloadDialogComponent, AuditPayloadDialogData>(
      AuditPayloadDialogComponent,
      { payload: log.payload },
    );
  }

  load(page?: number): void {
    this.isLoading.set(true);
    const p = page || this.meta().page || 1;
    const params: Record<string, string | number> = {
      page: p,
      limit: this.limit(),
    };
    if (this.businessId()) params['business_id'] = this.businessId();
    if (this.userId()) params['user_id'] = this.userId();
    if (this.action()) params['action'] = this.action();
    if (this.entityType()) params['entity_type'] = this.entityType();
    if (this.dateFrom()) params['date_from'] = this.dateFrom();
    if (this.dateTo()) params['date_to'] = this.dateTo();

    this.adminApi.getAdminAuditLogs(params).subscribe({
      next: (res) => {
        const data = (res && res.data) || [];
        this.logs.set(data);
        this.meta.set({
          total: res?.meta?.total || 0,
          page: res?.meta?.page || p,
          limit: res?.meta?.limit || this.limit(),
          totalPages: res?.meta?.totalPages || 0,
        });
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to load audit logs'), { warn: true });
      },
    });
  }
}
