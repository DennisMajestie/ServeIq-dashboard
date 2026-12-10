import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { MoneyComponent } from '../../ui/money.component';

@Component({
  selector: 'app-tab-order-summary',
  imports: [MoneyComponent, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card td-summary">
      <div class="td-summary__row">
        <span>Subtotal</span>
        <span class="num"><app-money [kobo]="subtotalKobo()" /></span>
      </div>
      <div class="td-summary__row">
        <span>VAT (7.5%)</span>
        <span class="num"><app-money [kobo]="vatKobo()" /></span>
      </div>
      <div class="td-summary__row">
        <span>Service Charge ({{ serviceChargePercent() }}%)</span>
        <span class="num"><app-money [kobo]="serviceChargeKobo()" /></span>
      </div>
      @if (discountKobo() > 0) {
        <div class="td-summary__row td-summary__discount">
          <span>Discount</span>
          <span class="num">-<app-money [kobo]="discountKobo()" /></span>
        </div>
      }
      <div class="td-summary__row td-summary__total">
        <span>Total</span>
        <span class="num"><app-money [kobo]="totalKobo()" /></span>
      </div>

      <button type="button" class="td-link" (click)="showDiscountInput.set(!showDiscountInput())">
        {{ showDiscountInput() ? 'Cancel' : 'Apply Discount' }}
      </button>

      @if (showDiscountInput()) {
        <div class="td-discount-form">
          <input
            class="td-input"
            type="number"
            min="0"
            placeholder="Discount in kobo"
            [value]="discountKobo()"
            (input)="onKoboInput($event)"
          />
          <input
            class="td-input"
            type="text"
            placeholder="Reason (optional)"
            [value]="discountReason()"
            (input)="discountReason.set($any($event.target).value)"
          />
          <app-ui-button
            size="sm"
            [disabled]="busy() || discountKobo() <= 0"
            [loading]="discountPending()"
            (click)="applyDiscount.emit()"
          >
            Apply
          </app-ui-button>
        </div>
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .td-summary {
      display: grid;
      gap: 10px;
    }
    .td-summary__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: var(--fs-md);
      color: var(--muted);
    }
    .td-summary__row .num {
      color: var(--ink);
      font-weight: 600;
    }
    .td-summary__discount .num {
      color: var(--warn);
    }
    .td-summary__total {
      padding-top: 10px;
      border-top: 1px solid var(--line);
      color: var(--ink);
      font-size: var(--fs-lg);
      font-weight: 700;
    }
    .td-link {
      justify-self: start;
      padding: 0;
      border: 0;
      background: none;
      color: var(--accent);
      font: inherit;
      font-size: var(--fs-sm);
      font-weight: 600;
      cursor: pointer;
    }
    .td-link:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .td-discount-form {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
      gap: 8px;
    }
    .td-input {
      width: 100%;
      height: 40px;
      padding: 0 12px;
      border: 1px solid var(--line-2);
      border-radius: var(--r-sm);
      background: var(--sheet);
      color: var(--ink);
      font: inherit;
    }
    .td-input:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }
    @media (max-width: 720px) {
      .td-discount-form {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class TabOrderSummaryComponent {
  readonly subtotalKobo = input(0);
  readonly vatKobo = input(0);
  readonly serviceChargePercent = input(10);
  readonly serviceChargeKobo = input(0);
  readonly totalKobo = input(0);
  /** True while any tab-level action is in flight; blocks a second discount submit. */
  readonly busy = input(false);
  readonly discountPending = input(false);

  readonly discountKobo = model(0);
  readonly discountReason = model('');
  readonly showDiscountInput = model(false);

  readonly applyDiscount = output<void>();

  onKoboInput(event: Event): void {
    this.discountKobo.set((event.target as HTMLInputElement).valueAsNumber || 0);
  }
}
