import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Bill } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { MoneyComponent } from '../../ui/money.component';

export interface TabClosePreviewData {
  readonly kind: 'preview';
  readonly subtotalKobo: number;
  readonly vatKobo: number;
  readonly vatPercent: number;
  readonly deliveryFeeKobo?: number;
  readonly serviceChargePercent: number;
  readonly serviceChargeKobo: number;
  readonly discountKobo?: number;
  readonly totalKobo: number;
}

export interface TabCloseResultData {
  readonly kind: 'result';
  readonly bill: Bill;
}

export type TabCloseDialogData = TabClosePreviewData | TabCloseResultData;

@Component({
  selector: 'app-tab-close-dialog',
  imports: [MoneyComponent, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.kind === 'preview' ? 'Make the bill' : 'Bill ready'">
      @if (data.kind === 'preview') {
        <div class="td-close__rows">
          <div class="td-close__row">
            <strong>Subtotal:</strong>
            <span class="num"><app-money [kobo]="data.subtotalKobo" /></span>
          </div>
          <div class="td-close__row">
            <strong>VAT ({{ data.vatPercent }}%):</strong>
            <span class="num"><app-money [kobo]="data.vatKobo" /></span>
          </div>
          <div class="td-close__row">
            <strong>Service Charge ({{ data.serviceChargePercent }}%):</strong>
            <span class="num"><app-money [kobo]="data.serviceChargeKobo" /></span>
          </div>
          @if ((data.deliveryFeeKobo ?? 0) > 0) {
            <div class="td-close__row">
              <strong>Delivery:</strong>
              <span class="num"><app-money [kobo]="data.deliveryFeeKobo ?? 0" /></span>
            </div>
          }
          @if ((data.discountKobo ?? 0) > 0) {
            <div class="td-close__row">
              <strong>Discount:</strong>
              <span class="num">-<app-money [kobo]="data.discountKobo ?? 0" /></span>
            </div>
          }
          <div class="td-close__row td-close__row--total">
            <strong>Total:</strong>
            <span class="num"><app-money [kobo]="data.totalKobo" /></span>
          </div>
        </div>
        <ng-container ngProjectAs="[dialog-actions]">
          <div dialog-actions class="td-close__actions">
            <app-ui-button variant="secondary" (click)="close(false)">Cancel</app-ui-button>
            <app-ui-button (click)="close(true)">Make Bill</app-ui-button>
          </div>
        </ng-container>
      } @else {
        <p class="td-close__note">The tab closes by itself once the bill is paid.</p>
        <div class="td-close__rows td-close__rows--mono">
          <div class="td-close__row">
            <strong>Subtotal:</strong>
            <span class="num"><app-money [kobo]="data.bill.subtotalKobo" /></span>
          </div>
          <div class="td-close__row">
            <strong>Service Charge:</strong>
            <span class="num"><app-money [kobo]="data.bill.serviceChargeKobo || 0" /></span>
          </div>
          <div class="td-close__row">
            <strong>VAT:</strong>
            <span class="num"><app-money [kobo]="data.bill.taxKobo || 0" /></span>
          </div>
          <div class="td-close__row">
            <strong>Discount:</strong>
            <span class="num">-<app-money [kobo]="data.bill.discountKobo || 0" /></span>
          </div>
          <div class="td-close__row td-close__row--total">
            <strong>Total:</strong>
            <span class="num"><app-money [kobo]="data.bill.totalKobo" /></span>
          </div>
        </div>
        <ng-container ngProjectAs="[dialog-actions]">
          <div dialog-actions class="td-close__actions">
            <app-ui-button variant="secondary" (click)="close('close')">Close</app-ui-button>
            <app-ui-button (click)="close('view')">View Bill</app-ui-button>
          </div>
        </ng-container>
      }
    </app-ui-dialog>
  `,
  styles: `
    .td-close__rows {
      display: grid;
      gap: 10px;
      min-width: min(320px, 80vw);
      padding: 4px 0;
      font-size: var(--fs-sm);
    }
    .td-close__note {
      margin: 0 0 10px;
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .td-close__rows--mono {
      font-family: var(--font-mono, monospace);
    }
    .td-close__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      color: var(--muted);
    }
    .td-close__row .num {
      color: var(--ink);
      font-weight: 600;
    }
    .td-close__row--total {
      padding-top: 12px;
      border-top: 1px solid var(--line);
      color: var(--accent);
      font-size: var(--fs-lg);
      font-weight: 700;
    }
    .td-close__row--total .num {
      color: var(--ink);
    }
    .td-close__actions {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 8px;
    }
  `,
})
export class TabCloseDialogComponent {
  readonly data = inject<TabCloseDialogData>(DIALOG_DATA);
  private readonly ref = inject<DialogRef<boolean | 'view' | 'close' | undefined>>(DialogRef);

  close(value: boolean | 'view' | 'close'): void {
    this.ref.close(value);
  }
}
