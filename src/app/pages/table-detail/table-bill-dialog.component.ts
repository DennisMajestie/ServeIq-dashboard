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
      gap: 6px;
      min-width: min(320px, 80vw);
      font-size: var(--fs-sm);
    }
    p {
      margin: 0;
      color: var(--ink);
    }
  `,
})
export class TableBillDialogComponent {
  readonly ref = inject(DialogRef<boolean>);
  readonly data = inject<TableBillDialogData>(DIALOG_DATA);
}
