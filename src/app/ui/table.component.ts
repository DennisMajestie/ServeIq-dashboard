import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { BadgeTone, UiBadgeComponent } from './badge.component';
import { UiEmptyStateComponent } from './empty-state.component';
import { MoneyComponent } from './money.component';
import { UiSkeletonComponent } from './skeleton.component';

export interface UiColumn {
  readonly key: string;
  readonly label: string;
  readonly sortable?: boolean;
  readonly align?: 'left' | 'right';
  readonly kind?: 'text' | 'badge' | 'money';
  readonly badgeTone?: (value: unknown, row: Record<string, unknown>) => BadgeTone;
  readonly format?: (value: unknown, row: Record<string, unknown>) => string;
}

export interface UiTableRowAction {
  readonly id: string;
  readonly label: string;
  readonly tone?: 'neutral' | 'danger';
}

export interface UiSort {
  readonly key: string;
  readonly dir: 'asc' | 'desc';
}

@Component({
  selector: 'app-ui-table',
  imports: [UiBadgeComponent, UiEmptyStateComponent, MoneyComponent, UiSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <div class="ui-table__loading" aria-busy="true">
        @for (line of [0, 1, 2, 3]; track line) {
          <app-ui-skeleton height="34px" />
        }
      </div>
    } @else if (error()) {
      <app-ui-empty-state icon="alert" title="Could not load data" [message]="error()!" />
    } @else if (visibleRows().length === 0) {
      <app-ui-empty-state [title]="emptyTitle()" [message]="emptyMessage()" />
    } @else {
      <div class="ui-table__scroll">
        <table>
          <thead>
            <tr>
              @for (column of columns(); track column.key) {
                <th
                  scope="col"
                  [attr.aria-sort]="ariaSort(column)"
                  [style.text-align]="column.align ?? 'left'"
                >
                  @if (column.sortable) {
                    <button type="button" (click)="toggleSort(column)">
                      {{ column.label }}
                      @if (sort()?.key === column.key) {
                        <app-ui-badge [tone]="'info'">{{
                          sort()?.dir === 'asc' ? '↑' : '↓'
                        }}</app-ui-badge>
                      }
                    </button>
                  } @else {
                    {{ column.label }}
                  }
                </th>
              }
              @if (hasActions()) {
                <th scope="col">{{ actionsHeading() }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of visibleRows(); track $index) {
              <tr>
                @for (column of columns(); track column.key) {
                  <td [attr.data-label]="column.label" [style.text-align]="column.align ?? 'left'">
                    @if (column.kind === 'badge') {
                      <app-ui-badge [tone]="badgeTone(column, row)">{{
                        cell(column, row)
                      }}</app-ui-badge>
                    } @else if (column.kind === 'money') {
                      <span class="num"><app-money [kobo]="moneyValue(column, row)" /></span>
                    } @else {
                      {{ cell(column, row) }}
                    }
                  </td>
                }
                @if (hasActions()) {
                  <td>
                    <div class="ui-table__actions">
                      @for (act of actions(); track act.id) {
                        <button
                          type="button"
                          class="ui-table__action"
                          [class.ui-table__action--danger]="act.tone === 'danger'"
                          [disabled]="isRowBusy(row)"
                          [attr.aria-busy]="isRowBusy(row)"
                          (click)="rowActionItem.emit({ action: act.id, row })"
                        >
                          @if (isRowBusy(row)) {
                            <span class="ui-table__spinner" aria-hidden="true"></span>
                          }
                          {{ act.label }}
                        </button>
                      }
                      @if (actions().length === 0 && actionLabel()) {
                        <button
                          type="button"
                          class="ui-table__action"
                          [disabled]="isRowBusy(row)"
                          [attr.aria-busy]="isRowBusy(row)"
                          (click)="rowAction.emit(row)"
                        >
                          @if (isRowBusy(row)) {
                            <span class="ui-table__spinner" aria-hidden="true"></span>
                          }
                          {{ actionLabel() }}
                        </button>
                      }
                    </div>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <div class="ui-table__cards">
        @for (row of visibleRows(); track $index) {
          <div class="ui-table__card">
            @for (column of columns(); track column.key) {
              <div [attr.data-label]="column.label">
                @if (column.kind === 'badge') {
                  <app-ui-badge [tone]="badgeTone(column, row)">{{
                    cell(column, row)
                  }}</app-ui-badge>
                } @else if (column.kind === 'money') {
                  <span class="num"><app-money [kobo]="moneyValue(column, row)" /></span>
                } @else {
                  <span>{{ cell(column, row) }}</span>
                }
              </div>
            }
            @if (hasActions()) {
              <div class="ui-table__card-actions">
                @for (act of actions(); track act.id) {
                  <button
                    type="button"
                    class="ui-table__action"
                    [class.ui-table__action--danger]="act.tone === 'danger'"
                    [disabled]="isRowBusy(row)"
                    [attr.aria-busy]="isRowBusy(row)"
                    (click)="rowActionItem.emit({ action: act.id, row })"
                  >
                    @if (isRowBusy(row)) {
                      <span class="ui-table__spinner" aria-hidden="true"></span>
                    }
                    {{ act.label }}
                  </button>
                }
                @if (actions().length === 0 && actionLabel()) {
                  <button
                    type="button"
                    class="ui-table__action"
                    [disabled]="isRowBusy(row)"
                    [attr.aria-busy]="isRowBusy(row)"
                    (click)="rowAction.emit(row)"
                  >
                    @if (isRowBusy(row)) {
                      <span class="ui-table__spinner" aria-hidden="true"></span>
                    }
                    {{ actionLabel() }}
                  </button>
                }
              </div>
            }
          </div>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .ui-table__scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--fs-md);
    }
    th,
    td {
      padding: 12px 14px;
      border-bottom: 1px solid var(--line);
    }
    th {
      background: var(--card-2);
      color: var(--muted);
      font-weight: 600;
    }
    tbody tr:hover td {
      background: var(--card-2);
    }
    th button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: none;
      border: 0;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    th button:focus-visible,
    .ui-table__action:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .ui-table__actions,
    .ui-table__card-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .ui-table__action {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      color: var(--ink);
      padding: 4px 10px;
      cursor: pointer;
      font-size: var(--fs-sm);
      font-weight: 600;
      box-shadow: var(--shadow-sm);
      transition:
        background var(--ease) 0.18s,
        border-color var(--ease) 0.18s;
    }
    .ui-table__action:hover:not(:disabled) {
      background: var(--card-2);
      border-color: var(--line-2);
    }
    .ui-table__action--danger {
      color: var(--bad);
      border-color: color-mix(in oklab, var(--bad) 24%, var(--bad-soft));
      background: var(--bad-soft);
    }
    .ui-table__action--danger:hover:not(:disabled) {
      background: color-mix(in oklab, var(--bad) 12%, var(--bad-soft));
      border-color: color-mix(in oklab, var(--bad) 40%, var(--bad-soft));
    }
    .ui-table__action:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .ui-table__spinner {
      display: inline-block;
      width: 12px;
      height: 12px;
      margin-right: 6px;
      vertical-align: -1px;
      border-radius: 50%;
      border: 2px solid currentColor;
      border-right-color: transparent;
      animation: ui-table-spin 0.7s linear infinite;
    }
    @keyframes ui-table-spin {
      to {
        transform: rotate(360deg);
      }
    }
    .ui-table__loading {
      display: grid;
      gap: 10px;
      padding: 12px 0;
    }
    .ui-table__cards {
      display: none;
    }
    @media (max-width: 720px) {
      .ui-table__scroll {
        display: none;
      }
      .ui-table__cards {
        display: grid;
        gap: 10px;
      }
      .ui-table__card {
        display: grid;
        gap: 6px;
        padding: 14px;
        border: 1px solid var(--line);
        border-radius: var(--r-md);
        background: var(--card);
        box-shadow: var(--shadow-sm);
      }
      .ui-table__card > div:not(.ui-table__card-actions) {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }
      .ui-table__card > div:not(.ui-table__card-actions)::before {
        content: attr(data-label);
        color: var(--muted);
      }
    }
  `,
})
export class UiTableComponent {
  /** Column definitions, including optional sorting, badge/money kind, and formatting. */
  readonly columns = input.required<readonly UiColumn[]>();
  /** Rows to display. */
  readonly rows = input.required<readonly Record<string, unknown>[]>();
  /** Shows skeleton rows while data is loading. */
  readonly loading = input(false);
  /** Error message shown instead of the table. */
  readonly error = input('');
  /** Heading for the empty state. */
  readonly emptyTitle = input('Nothing here yet');
  /** Message for the empty state. */
  readonly emptyMessage = input('');
  /** Label for a single per-row action button; omit to hide when `actions` is empty. */
  readonly actionLabel = input('');
  /** Multiple per-row action buttons; emits `rowActionItem` when clicked. */
  readonly actions = input<readonly UiTableRowAction[]>([]);
  /** Column header label when `actions` are provided. */
  readonly actionsLabel = input('Actions');
  /** Row ids (matching each row's `id` field) whose action buttons show a spinner and are disabled. */
  readonly busyRowIds = input<ReadonlySet<string>>(new Set<string>());

  /** Emits the new sort whenever a sortable header is activated. */
  readonly sortChange = output<UiSort>();
  /** Emits the row when its single `actionLabel` button is activated. */
  readonly rowAction = output<Record<string, unknown>>();
  /** Emits `{ action, row }` when one of `actions` is activated. */
  readonly rowActionItem = output<{ action: string; row: Record<string, unknown> }>();

  readonly sort = signal<UiSort | null>(null);
  readonly hasActions = computed(() => this.actions().length > 0 || !!this.actionLabel());
  readonly actionsHeading = computed(() =>
    this.actions().length > 0 ? this.actionsLabel() : this.actionLabel(),
  );

  readonly visibleRows = computed(() => {
    const current = this.sort();
    if (!current) return this.rows();
    const rows = [...this.rows()];
    rows.sort((a, b) => {
      const left = a[current.key];
      const right = b[current.key];
      const result =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left ?? '').localeCompare(String(right ?? ''));
      return current.dir === 'asc' ? result : -result;
    });
    return rows;
  });

  cell(column: UiColumn, row: Record<string, unknown>): string {
    const value = row[column.key];
    return column.format ? column.format(value, row) : value == null ? '' : String(value);
  }

  badgeTone(column: UiColumn, row: Record<string, unknown>): BadgeTone {
    return column.badgeTone ? column.badgeTone(row[column.key], row) : 'neutral';
  }

  moneyValue(column: UiColumn, row: Record<string, unknown>): number | null {
    const val = row[column.key];
    return typeof val === 'number' ? val : null;
  }

  /** True when the row's `id` is currently processing an action. */
  isRowBusy(row: Record<string, unknown>): boolean {
    const ids = this.busyRowIds();
    return ids.size > 0 && ids.has(String(row['id']));
  }

  ariaSort(column: UiColumn): string | null {
    if (!column.sortable || this.sort()?.key !== column.key) return null;
    return this.sort()?.dir === 'asc' ? 'ascending' : 'descending';
  }

  toggleSort(column: UiColumn): void {
    if (!column.sortable) return;
    const current = this.sort();
    const next: UiSort = {
      key: column.key,
      dir: current?.key === column.key && current.dir === 'asc' ? 'desc' : 'asc',
    };
    this.sort.set(next);
    this.sortChange.emit(next);
  }
}
