import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CurrencyContextService } from '../core/currency-context.service';

@Component({
  selector: 'app-money',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '{{ formatted() }}',
})
export class MoneyComponent {
  private readonly currencyCtx = inject(CurrencyContextService);

  /** Integer kobo value from the backend. */
  readonly kobo = input<number | null | undefined>(null);
  /** Already-converted major-unit amount; use only where the old screen does. */
  readonly amount = input<number | null | undefined>(null);
  /** Optional explicit currency code override (e.g. multi-currency plan rows). */
  readonly currency = input<string | null | undefined>(null);

  readonly formatted = computed(() => {
    const major = this.amount();
    if (major != null && Number.isFinite(major)) return this.currencyCtx.formatAmount(major);
    const value = this.kobo();
    if (value == null || !Number.isFinite(value)) return '—';
    return this.currencyCtx.formatKobo(value, this.currency() || undefined);
  });
}
