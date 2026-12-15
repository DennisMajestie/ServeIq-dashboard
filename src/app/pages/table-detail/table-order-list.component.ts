import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { OrderItem } from '@ombria/shared';
import { isCharged, itemTotalKobo, itemUnitKobo } from '../../core/bill-estimate';
import { UiButtonComponent } from '../../ui/button.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiColumn, UiTableComponent } from '../../ui/table.component';

type OrderRow = Record<string, unknown> & { readonly id: string };

@Component({
  selector: 'app-table-order-list',
  imports: [UiButtonComponent, UiIconComponent, UiTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card td-orders">
      <div class="chead">
        <div class="chead__text">
          <h2>Current Order</h2>
        </div>
        <app-ui-button variant="secondary" size="sm" (click)="addItem.emit()">
          <app-ui-icon name="plus" [size]="14" />
          Add Item
        </app-ui-button>
      </div>
      <app-ui-table
        [columns]="columns"
        [rows]="rows()"
        [busyRowIds]="busyIds()"
        actionLabel="Remove"
        emptyTitle="No items in this tab yet."
        (rowAction)="onRemove($event)"
      />
    </section>
  `,
  styles: `
    .td-orders {
      overflow: hidden;
    }
    .chead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding: var(--pad);
      border-bottom: 1px solid var(--line);
    }
    .chead h2 {
      margin: 0;
      font-size: var(--fs-lg);
      font-weight: 600;
      letter-spacing: -0.01em;
      color: var(--ink);
    }
  `,
})
export class TableOrderListComponent {
  readonly orders = input.required<readonly OrderItem[]>();
  readonly busyIds = input<ReadonlySet<string>>(new Set<string>());

  readonly addItem = output<void>();
  readonly remove = output<OrderItem>();

  readonly columns: readonly UiColumn[] = [
    {
      key: 'name',
      label: 'Item Name',
      format: (_value, row) => {
        const notes = row['notes'] ? ` — ${row['notes']}` : '';
        return `${row['name'] ?? ''}${notes}`;
      },
    },
    { key: 'qty', label: 'Qty', align: 'right' },
    { key: 'unitPriceKobo', label: 'Unit Price', kind: 'money', align: 'right' },
    { key: 'lineTotalKobo', label: 'Total', kind: 'money', align: 'right' },
  ];

  readonly rows = computed<readonly OrderRow[]>(() =>
    this.orders().map((item) => {
      const qty = item.quantity || item.qty || 1;
      return {
        id: item.id,
        name: `${item.menuItemName || item.menu_item_name || 'Item'}${isCharged(item) ? '' : ' (not charged)'}`,
        notes: item.notes || '',
        qty,
        unitPriceKobo: itemUnitKobo(item),
        lineTotalKobo: isCharged(item) ? itemTotalKobo(item) : 0,
      };
    }),
  );

  onRemove(row: Record<string, unknown>): void {
    const item = this.orders().find((order) => order.id === row['id']);
    if (item) this.remove.emit(item);
  }
}
