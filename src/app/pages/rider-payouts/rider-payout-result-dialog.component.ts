import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MoneyComponent } from '../../ui/money.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';

export interface RiderPayoutResultDialogData {
  readonly deliveriesPaid: number;
  readonly totalKobo: number;
  readonly batchId: string;
}

@Component({
  selector: 'app-rider-payout-result-dialog',
  imports: [MoneyComponent, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Payout processed">
      <p>Paid {{ data.deliveriesPaid }} deliveries — <app-money [kobo]="data.totalKobo" /></p>
      <p>Payout number: {{ batchShort }}</p>
      <div dialog-actions>
        <app-ui-button (click)="close()">Done</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    p {
      margin: 0 0 8px;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--well);
      color: var(--ink);
      font-size: var(--fs-md);
    }
    [dialog-actions] {
      padding-top: 8px;
    }
  `,
})
export class RiderPayoutResultDialogComponent {
  readonly data = inject<RiderPayoutResultDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  readonly batchShort = (this.data.batchId || '').slice(0, 8);

  close(): void {
    this.ref.close();
  }
}
