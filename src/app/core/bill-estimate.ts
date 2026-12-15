import { Business, OrderItem } from '@ombria/shared';

/** Same defaults the backend uses when a business has not set its own rates. */
export const DEFAULT_SERVICE_CHARGE_PERCENT = 10;
export const DEFAULT_VAT_PERCENT = 7.5;

export interface BillRates {
  readonly serviceChargePercent: number;
  readonly vatPercent: number;
}

export interface BillEstimate {
  readonly subtotalKobo: number;
  readonly serviceChargeKobo: number;
  readonly vatKobo: number;
  readonly deliveryFeeKobo: number;
  readonly totalKobo: number;
}

type PricedItem = Partial<OrderItem> & { subtotalKobo?: number | string };

function rate(value: unknown, fallback: number): number {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** The business's own rates. The API can send them as text ("7.50"). */
export function billRates(business: Partial<Business> | null | undefined): BillRates {
  return {
    serviceChargePercent: rate(business?.serviceChargePercent, DEFAULT_SERVICE_CHARGE_PERCENT),
    vatPercent: rate(business?.taxRate, DEFAULT_VAT_PERCENT),
  };
}

/** Declined and cancelled items are never charged. */
export function isCharged(item: PricedItem): boolean {
  const status = String(item.orderStatus ?? item.order_status ?? '').toLowerCase();
  return status !== 'declined' && status !== 'cancelled';
}

/** Orders carry `unitPriceKobo`; some older responses use `priceKobo`. */
export function itemUnitKobo(item: PricedItem): number {
  return Number(
    item.priceKobo || item.price_kobo || item.unitPriceKobo || item.unit_price_kobo || 0,
  );
}

/** What one line costs. The saved subtotal also covers any extras on the item. */
export function itemTotalKobo(item: PricedItem): number {
  if (item.subtotalKobo !== undefined && item.subtotalKobo !== null) {
    return Number(item.subtotalKobo) || 0;
  }
  return itemUnitKobo(item) * Number(item.quantity || item.qty || 1);
}

/**
 * The bill the backend would make for these items: each percentage is taken from the
 * subtotal and rounded on its own (backend `bill-totals.ts`).
 */
export function estimateBill(
  items: readonly PricedItem[],
  rates: BillRates,
  options: { readonly discountKobo?: number; readonly deliveryFeeKobo?: number } = {},
): BillEstimate {
  const subtotalKobo = items.filter(isCharged).reduce((sum, item) => sum + itemTotalKobo(item), 0);
  const serviceChargeKobo = Math.round(subtotalKobo * (rates.serviceChargePercent / 100));
  const vatKobo = Math.round(subtotalKobo * (rates.vatPercent / 100));
  const deliveryFeeKobo = options.deliveryFeeKobo ?? 0;
  return {
    subtotalKobo,
    serviceChargeKobo,
    vatKobo,
    deliveryFeeKobo,
    totalKobo: Math.max(
      0,
      subtotalKobo + serviceChargeKobo + vatKobo + deliveryFeeKobo - (options.discountKobo ?? 0),
    ),
  };
}

/** Delivery is only charged on orders that are sent out. */
export function tabDeliveryFeeKobo(
  tab: { pickupMode?: string; deliveryFeeKobo?: number } | null | undefined,
): number {
  return tab?.pickupMode === 'dispatch' ? Number(tab.deliveryFeeKobo || 0) : 0;
}
