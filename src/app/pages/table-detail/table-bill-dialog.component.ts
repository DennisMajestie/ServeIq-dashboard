import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { MoneyComponent } from '../../ui/money.component';

export interface TableBillDialogData {
  readonly subtotalKobo: number;
  readonly serviceChargeKobo: number;
  readonly taxKobo: number;
  readonly discountKobo: number;
  readonly totalKobo: number;
}

@Component({
  selector: 'app-table-bill-dialog',
  imports: [UiButtonComponent, UiDialogComponent, MoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Bill ready">
      <div class="td-bill">
        <span class="td-bill__note">The tab closes by itself once the bill is paid.</span>
        <p><strong>Subtotal:</strong> <app-money [kobo]="data.subtotalKobo" /></p>
        <p><strong>Service charge:</strong> <app-money [kobo]="data.serviceChargeKobo" /></p>
        <p><strong>VAT:</strong> <app-money [kobo]="data.taxKobo" /></p>
        @if (data.discountKobo > 0) {
          <p><strong>Discount:</strong> -<app-money [kobo]="data.discountKobo" /></p>
        }
        <p><strong>Total:</strong> <app-money [kobo]="data.totalKobo" /></p>
      </div>

      <div dialog-actions>
        <app-ui-button variant="secondary" (click)="ref.close(false)">Close</app-ui-button>
        <app-ui-button (click)="ref.close(true)">View Bill</app-ui-button>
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
    .td-bill__note {
      padding-bottom: 8px;
      color: var(--muted);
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
