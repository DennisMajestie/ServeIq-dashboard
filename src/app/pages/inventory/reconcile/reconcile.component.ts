import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  InventoryApiService,
  MenuItem,
  ReconcileAdjustment,
  showApiErrorToast,
} from '@ombria/shared';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiDialogComponent } from '../../../ui/dialog.component';
import { DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiInputComponent } from '../../../ui/input.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';
import { ToastService } from '../../../core/toast.service';

@Component({
  selector: 'app-reconcile-result-dialog',
  imports: [UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Stock count saved">
      <p>{{ adjustments().length }} item(s) corrected.</p>
      @for (adjustment of adjustments(); track adjustment.movementId) {
        <div class="rec-adjustment">
          <span>{{ data.names?.[adjustment.menuItemId] || 'Item' }}</span>
          <span class="num">{{ adjustment.delta > 0 ? '+' : '' }}{{ adjustment.delta }}</span>
        </div>
      }
      <div dialog-actions><app-ui-button (click)="close()">Done</app-ui-button></div>
    </app-ui-dialog>
  `,
  styles: `
    p {
      color: var(--muted);
    }
    .rec-adjustment {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 0;
      border-bottom: 1px solid var(--line);
      font-size: var(--fs-sm);
    }
    .rec-adjustment .num {
      font-weight: 700;
      color: var(--accent-text);
    }
  `,
})
export class ReconcileResultDialogComponent {
  readonly data = inject<{ adjustments: ReconcileAdjustment[]; names?: Record<string, string> }>(
    DIALOG_DATA,
  );
  private readonly ref = inject(DialogRef);
  readonly adjustments = signal(this.data.adjustments ?? []);

  close(): void {
    this.ref.close();
  }
}

@Component({
  selector: 'app-inventory-reconcile',
  imports: [UiButtonComponent, UiEmptyStateComponent, UiInputComponent, UiSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Count stock</h1>
        <p>Count what is on the shelf and enter it here. Saving corrects your stock.</p>
      </div>
      <app-ui-button variant="secondary" (click)="goTo('/inventory')"
        >Back to Inventory</app-ui-button
      >
    </div>

    @if (isLoading()) {
      <section class="card rec-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="48px" />
        }
      </section>
    } @else {
      <section class="card">
        <div class="table-wrap">
          <table class="table rec-table">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col" class="num">In the system</th>
                <th scope="col">You counted</th>
                <th scope="col" class="num">Difference</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.id) {
                <tr class="rec-row">
                  <td>
                    <strong>{{ item.name }}</strong>
                  </td>
                  <td class="num">{{ item.quantityInStock }}</td>
                  <td>
                    <app-ui-input
                      type="number"
                      [attr.aria-label]="'Counted number of ' + item.name"
                      [value]="countValue(item)"
                      (change)="onCount($event, item.id)"
                    />
                  </td>
                  <td class="num">{{ delta(item) }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4"><app-ui-empty-state title="No items to count" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (items().length) {
          <div class="rec-actions">
            <app-ui-button
              [disabled]="isSubmitting()"
              [loading]="isSubmitting()"
              (click)="submit()"
            >
              {{ isSubmitting() ? 'Saving...' : 'Save stock count' }}
            </app-ui-button>
          </div>
        }
      </section>
    }
  `,
  styles: `
    .rec-loading {
      display: grid;
      gap: 10px;
      padding: 16px;
    }
    section.card:not(.rec-loading) {
      overflow: hidden;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    .rec-table {
      min-width: 640px;
    }
    .rec-table thead th {
      background: var(--card);
      box-shadow: inset 0 -1px 0 var(--line);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      font-size: var(--fs-2xs);
    }
    .rec-row td {
      padding: 10px 14px;
      vertical-align: middle;
    }
    .rec-row:hover td {
      background: var(--card-2);
    }
    .rec-row td.num {
      text-align: right;
      white-space: nowrap;
    }
    .rec-row app-ui-input {
      max-width: 140px;
    }
    .rec-actions {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      margin-top: 16px;
      padding-top: 16px;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 640px) {
      .rec-row app-ui-input {
        max-width: 100%;
      }
    }
  `,
})
export class ReconcileComponent implements OnInit {
  private readonly api = inject(InventoryApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly reconcileId = signal(readOrCreateReconcileId());
  readonly items = signal<readonly MenuItem[]>([]);
  readonly physicalCounts = signal<Record<string, string>>({});
  readonly isLoading = signal(true);
  readonly isSubmitting = signal(false);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.api
      .list()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (rows) => this.items.set(rows ?? []),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not load inventory items'), {
            warn: true,
          }),
      });
  }

  goTo(path: string): void {
    void this.router.navigateByUrl(path);
  }

  onCount(event: Event, id: string): void {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    this.physicalCounts.update((counts) => ({ ...counts, [id]: String(value) }));
  }

  countValue(item: MenuItem): string {
    return this.physicalCounts()[item.id] ?? String(item.quantityInStock);
  }

  delta(item: MenuItem): number {
    const physical = Number(this.physicalCounts()[item.id] ?? item.quantityInStock);
    return physical - item.quantityInStock;
  }

  submit(): void {
    if (this.isSubmitting()) return;
    this.isSubmitting.set(true);
    const counts = this.items().map((item) => ({
      menu_item_id: item.id,
      physical_count: Number(this.physicalCounts()[item.id] ?? item.quantityInStock),
    }));
    this.api
      .reconcile({ reconciliation_id: this.reconcileId(), counts })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (result) => {
          // Only a confirmed posting retires the id; the next posting gets a fresh one.
          sessionStorage.removeItem(RECONCILE_PENDING_ID_KEY);
          this.reconcileId.set(readOrCreateReconcileId());
          this.dialogs.open(ReconcileResultDialogComponent, {
            adjustments: result.adjustments ?? [],
            names: Object.fromEntries(this.items().map((item) => [item.id, item.name])),
          });
        },
        error: (err: unknown) => {
          this.toasts.toast(showApiErrorToast(err, 'Could not save the stock count'), {
            warn: true,
          });
        },
      });
  }
}

/**
 * The pending reconciliation id lives in sessionStorage so a reload (or re-created component)
 * before the backend confirms a posting resends the same `reconciliation_id`, and the backend
 * deduplicates instead of creating fresh adjustments (defect #40).
 */
export const RECONCILE_PENDING_ID_KEY = 'serveiq_inventory_reconcile_pending_id';

function readOrCreateReconcileId(): string {
  const existing = sessionStorage.getItem(RECONCILE_PENDING_ID_KEY);
  if (existing) return existing;
  const fresh = crypto.randomUUID();
  sessionStorage.setItem(RECONCILE_PENDING_ID_KEY, fresh);
  return fresh;
}
