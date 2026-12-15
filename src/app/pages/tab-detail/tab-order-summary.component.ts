import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { CurrencyContextService } from '../../core/currency-context.service';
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
        <span>VAT ({{ vatPercent() }}%)</span>
        <span class="num"><app-money [kobo]="vatKobo()" /></span>
      </div>
      <div class="td-summary__row">
        <span>Service Charge ({{ serviceChargePercent() }}%)</span>
        <span class="num"><app-money [kobo]="serviceChargeKobo()" /></span>
      </div>
      @if (deliveryFeeKobo() > 0) {
        <div class="td-summary__row">
          <span>Delivery</span>
          <span class="num"><app-money [kobo]="deliveryFeeKobo()" /></span>
        </div>
      }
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

      <button type="button" class="td-link" (click)="toggleForm()">
        {{
          showDiscountInput()
            ? 'Cancel'
            : discountKobo() > 0
              ? 'Change discount'
              : 'Give a discount'
        }}
      </button>

      @if (showDiscountInput()) {
        <div class="td-discount-form">
          <input
            class="td-input"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
            [attr.aria-label]="amountLabel()"
            [placeholder]="amountLabel()"
            [value]="amount()"
            (input)="amount.set($any($event.target).value)"
          />
          <input
            class="td-input"
            type="text"
            maxlength="200"
            aria-label="Reason for the discount"
            placeholder="Reason (optional)"
            [value]="discountReason()"
            (input)="discountReason.set($any($event.target).value)"
          />
          <app-ui-button
            size="sm"
            [disabled]="busy() || !canApply()"
            [loading]="discountPending()"
            (click)="apply()"
          >
            {{ amountKobo() === 0 && discountKobo() > 0 ? 'Remove' : 'Apply' }}
          </app-ui-button>
        </div>
        @if (amountKobo(); as kobo) {
          <p class="td-discount-hint"><app-money [kobo]="kobo" /> will come off this bill.</p>
        } @else if (discountKobo() > 0) {
          <p class="td-discount-hint">Enter 0 to remove the discount.</p>
        }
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
    .td-discount-hint {
      margin: 0;
      font-size: var(--fs-sm);
      color: var(--muted);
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
  private readonly currency = inject(CurrencyContextService);

  readonly subtotalKobo = input(0);
  readonly vatKobo = input(0);
  readonly vatPercent = input(7.5);
  readonly deliveryFeeKobo = input(0);
  readonly serviceChargePercent = input(10);
  readonly serviceChargeKobo = input(0);
  readonly totalKobo = input(0);
  /** True while any tab-level action is in flight; blocks a second discount submit. */
  readonly busy = input(false);
  readonly discountPending = input(false);

  /** The discount in force on this bill, not the amount being typed. */
  readonly discountKobo = input(0);
  readonly discountReason = model('');
  readonly showDiscountInput = model(false);

  /** The new discount in kobo; 0 removes it. */
  readonly applyDiscount = output<number>();

  /** What was typed, in the main currency unit (₦500 is "500"). */
  readonly amount = signal('');
  readonly amountLabel = computed(() => `Discount amount (${this.currency.currency().symbol})`);
  readonly amountKobo = computed(() => {
    const typed = this.amount().trim();
    const value = Number(typed);
    return typed !== '' && Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : null;
  });
  readonly canApply = computed(() => {
    const kobo = this.amountKobo();
    return kobo !== null && (kobo > 0 || this.discountKobo() > 0);
  });

  toggleForm(): void {
    const open = !this.showDiscountInput();
    if (open) this.amount.set(this.discountKobo() > 0 ? String(this.discountKobo() / 100) : '');
    this.showDiscountInput.set(open);
  }

  apply(): void {
    const kobo = this.amountKobo();
    if (kobo === null || this.busy() || !this.canApply()) return;
    this.applyDiscount.emit(kobo);
  }
}
