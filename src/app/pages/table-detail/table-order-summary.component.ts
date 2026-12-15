import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { MoneyComponent } from '../../ui/money.component';

@Component({
  selector: 'app-table-order-summary',
  imports: [UiButtonComponent, MoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card td-summary">
      <div class="chead">
        <h2>Order Summary</h2>
      </div>

      <dl class="td-summary__rows">
        <div>
          <dt>Subtotal</dt>
          <dd><app-money [kobo]="subtotal()" /></dd>
        </div>
        <div>
          <dt>VAT ({{ vatPercent() }}%)</dt>
          <dd><app-money [kobo]="vat()" /></dd>
        </div>
        <div>
          <dt>Service Charge ({{ serviceChargePercent() }}%)</dt>
          <dd><app-money [kobo]="serviceCharge()" /></dd>
        </div>
        @if (discountKobo() > 0) {
          <div>
            <dt>Discount</dt>
            <dd>-<app-money [kobo]="discountKobo()" /></dd>
          </div>
        }
        <div class="td-summary__total">
          <dt>Total Amount</dt>
          <dd><app-money [kobo]="total()" /></dd>
        </div>
      </dl>

      <div class="td-summary__footer">
        <app-ui-button
          [loading]="closePending()"
          (click)="closeTab.emit()"
          (submit)="closeTab.emit()"
        >
          Make Bill
        </app-ui-button>
        <app-ui-button variant="secondary" (click)="printBill.emit()" (submit)="printBill.emit()">
          View and print bill
        </app-ui-button>
      </div>

      <div class="td-summary__secondary">
        <app-ui-button variant="danger" [loading]="voidPending()" (click)="voidTab.emit()"
          >Cancel tab</app-ui-button
        >
        @if (canMerge() && hasTab()) {
          <app-ui-button
            variant="ghost"
            [disabled]="openTabsCount() === 0"
            [loading]="mergePending()"
            (click)="mergeTab.emit()"
          >
            Join with another tab
          </app-ui-button>
        }
      </div>
    </section>
  `,
  styles: `
    .chead {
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
    .td-summary__rows {
      display: grid;
      gap: 12px;
      margin: 0;
      padding: var(--pad);
    }
    .td-summary__rows > div {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      font-size: var(--fs-md);
    }
    .td-summary__rows dt {
      color: var(--muted);
    }
    .td-summary__rows dd {
      margin: 0;
      font-weight: 600;
      color: var(--ink);
    }
    .td-summary__total {
      padding-top: 12px;
      border-top: 1px solid var(--line);
      align-items: flex-end;
    }
    .td-summary__total dt {
      font-size: var(--fs-lg);
      font-weight: 700;
      color: var(--accent);
    }
    .td-summary__total dd {
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--ink);
    }
    .td-summary__footer {
      display: grid;
      gap: 8px;
      padding: var(--pad);
      border-top: 1px solid var(--line);
      background: var(--well);
    }
    .td-summary__secondary {
      display: grid;
      gap: 4px;
      padding: 8px 16px 16px;
    }
  `,
})
export class TableOrderSummaryComponent {
  readonly subtotal = input.required<number>();
  readonly vat = input.required<number>();
  readonly vatPercent = input(7.5);
  readonly serviceCharge = input.required<number>();
  readonly serviceChargePercent = input.required<number>();
  readonly total = input.required<number>();
  readonly discountKobo = input(0);
  readonly canMerge = input(false);
  readonly hasTab = input(false);
  readonly openTabsCount = input(0);
  readonly closePending = input(false);
  readonly voidPending = input(false);
  readonly mergePending = input(false);

  readonly closeTab = output<void>();
  readonly printBill = output<void>();
  readonly voidTab = output<void>();
  readonly mergeTab = output<void>();
}
