import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { MoneyComponent } from '../../ui/money.component';

export interface TableBillDialogData {
  readonly subtotalKobo: number;
  readonly serviceChargePercent: number;
  readonly totalKobo: number;
}

@Component({
  selector: 'app-table-bill-dialog',
  imports: [UiButtonComponent, UiDialogComponent, MoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Tab Closed">
      <div class="td-bill">
        <p><strong>Subtotal:</strong> <app-money [kobo]="data.subtotalKobo" /></p>
        <p><strong>Service Charge:</strong> {{ data.serviceChargePercent }}%</p>
        <p><strong>Total:</strong> <app-money [kobo]="data.totalKobo" /></p>
      </div>

      <div dialog-actions>
        <app-ui-button variant="secondary" (click)="ref.close(false)">Close</app-ui-button>
        <app-ui-button (click)="ref.close(true)">View Bills</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .td-bill {
      display: grid;
      gap: 8px;
      min-width: min(320px, 80vw);
      padding: 4px 0;
      font-size: var(--fs-sm);
    }
    p {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin: 0;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--line);
      color: var(--ink);
    }
    p:last-child {
      border-bottom: 0;
      padding-bottom: 0;
      color: var(--accent);
      font-size: var(--fs-lg);
      font-weight: 700;
    }
  `,
})
export class TableBillDialogComponent {
  readonly ref = inject(DialogRef<boolean>);
  readonly data = inject<TableBillDialogData>(DIALOG_DATA);
}
