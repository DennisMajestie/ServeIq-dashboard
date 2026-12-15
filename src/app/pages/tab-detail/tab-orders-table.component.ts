import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { OrderItem } from '@ombria/shared';
import { isCharged, itemTotalKobo, itemUnitKobo } from '../../core/bill-estimate';
import { UiButtonComponent } from '../../ui/button.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiIconComponent } from '../../ui/icon.component';
import { MoneyComponent } from '../../ui/money.component';

export interface TabQuantityChange {
  readonly item: OrderItem;
  readonly quantity: number;
}

@Component({
  selector: 'app-tab-orders-table',
  imports: [MoneyComponent, UiButtonComponent, UiEmptyStateComponent, UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card td-orders">
      <div class="chead">
        <div class="chead__text">
          <h2>Orders</h2>
        </div>
        <app-ui-button size="sm" [disabled]="addDisabled()" (click)="addItems.emit()">
          + Add Items
        </app-ui-button>
      </div>

      @if (orders().length === 0) {
        <app-ui-empty-state icon="grid" title="No items yet" message="Click + Add Items to start.">
          <app-ui-button size="sm" [disabled]="addDisabled()" (click)="addItems.emit()">
            Add First Item
          </app-ui-button>
        </app-ui-empty-state>
      } @else {
        <div class="td-orders__scroll">
          <table class="td-orders__table">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Qty</th>
                <th scope="col">Price</th>
                <th scope="col">Subtotal</th>
                <th scope="col">Notes</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (item of orders(); track item.id) {
                <tr>
                  <td data-label="Item">
                    <strong>{{ item.menuItemName || 'Item' }}</strong>
                    @if (!isCharged(item)) {
                      <small class="td-not-charged">Not charged: {{ statusWord(item) }}</small>
                    }
                  </td>
                  <td data-label="Qty">
                    <div class="td-qty">
                      <app-ui-button
                        variant="secondary"
                        size="sm"
                        aria-label="Decrease quantity"
                        [disabled]="pendingIds().has(item.id) || (item.quantity || 1) <= 1"
                        [loading]="qtyPendingIds().has(item.id)"
                        (click)="qtyChange.emit({ item, quantity: (item.quantity || 1) - 1 })"
                      >
                        −
                      </app-ui-button>
                      <input
                        class="td-qty__input"
                        type="number"
                        min="1"
                        [value]="item.quantity || 1"
                        [disabled]="pendingIds().has(item.id)"
                        (change)="onQtyInput($event, item)"
                      />
                      <app-ui-button
                        variant="secondary"
                        size="sm"
                        aria-label="Increase quantity"
                        [disabled]="pendingIds().has(item.id)"
                        [loading]="qtyPendingIds().has(item.id)"
                        (click)="qtyChange.emit({ item, quantity: (item.quantity || 1) + 1 })"
                      >
                        +
                      </app-ui-button>
                    </div>
                  </td>
                  <td data-label="Price">
                    <span class="num"><app-money [kobo]="unitKobo(item)" /></span>
                  </td>
                  <td data-label="Subtotal">
                    <span class="num">
                      <app-money [kobo]="isCharged(item) ? lineKobo(item) : 0" />
                    </span>
                  </td>
                  <td data-label="Notes" class="td-notes">{{ item.notes || '—' }}</td>
                  <td data-label="Actions">
                    <div class="row-actions td-row-actions">
                      <app-ui-button
                        variant="danger"
                        size="sm"
                        aria-label="Remove item"
                        [disabled]="pendingIds().has(item.id)"
                        [loading]="removingIds().has(item.id)"
                        (click)="remove.emit(item)"
                      >
                        <app-ui-icon name="trash" [size]="14" />
                      </app-ui-button>
                      @if (trackingCode()) {
                        <app-ui-button
                          variant="secondary"
                          size="sm"
                          aria-label="Copy tracking code"
                          (click)="copyTracking.emit()"
                        >
                          <app-ui-icon name="grid" [size]="14" />
                        </app-ui-button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .td-orders {
      display: grid;
      gap: 12px;
    }
    .chead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-lg);
      color: var(--ink);
    }
    .td-orders__scroll {
      overflow-x: auto;
    }
    .td-orders__table {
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
    .td-qty {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .td-qty__input {
      width: 56px;
      height: 32px;
      padding: 0 6px;
      border: 1px solid var(--line-2);
      border-radius: var(--r-sm);
      background: var(--sheet);
      color: var(--ink);
      font: inherit;
    }
    .td-not-charged {
      display: block;
      color: var(--bad);
    }
    .td-notes {
      color: var(--muted);
    }
    .td-row-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  `,
})
export class TabOrdersTableComponent {
  readonly isCharged = isCharged;
  readonly unitKobo = itemUnitKobo;
  readonly lineKobo = itemTotalKobo;

  readonly orders = input<readonly OrderItem[]>([]);
  readonly trackingCode = input<string | null | undefined>(null);
  readonly addDisabled = input(false);
  /** Order item ids with a quantity update request in flight. */
  readonly qtyPendingIds = input<ReadonlySet<string>>(new Set());
  /** Order item ids with a remove request in flight. */
  readonly removingIds = input<ReadonlySet<string>>(new Set());
  /** Items with any request in flight; every control on the row is disabled (#32). */
  readonly pendingIds = computed<ReadonlySet<string>>(
    () => new Set([...this.qtyPendingIds(), ...this.removingIds()]),
  );

  readonly addItems = output<void>();
  readonly qtyChange = output<TabQuantityChange>();
  readonly remove = output<OrderItem>();
  readonly copyTracking = output<void>();

  statusWord(item: OrderItem): string {
    return String(item.orderStatus ?? item.order_status ?? '').toLowerCase();
  }

  onQtyInput(event: Event, item: OrderItem): void {
    const inputEl = event.target as HTMLInputElement;
    const value = inputEl.valueAsNumber;
    // Only whole quantities of 1 or more are valid; removal has its own button (defect #31).
    if (!Number.isInteger(value) || value < 1) {
      inputEl.value = String(item.quantity || 1);
      return;
    }
    this.qtyChange.emit({ item, quantity: value });
  }
}
