import { describe, expect, it } from 'vitest';
import {
  billRates,
  estimateBill,
  isCharged,
  itemTotalKobo,
  itemUnitKobo,
  tabDeliveryFeeKobo,
} from './bill-estimate';

describe('bill estimate', () => {
  it('takes service charge and VAT from the subtotal, then the discount off the total', () => {
    const items = [{ unitPriceKobo: 100000, quantity: 2 }];
    expect(
      estimateBill(items, billRates(null), { discountKobo: 5000, deliveryFeeKobo: 1000 }),
    ).toEqual({
      subtotalKobo: 200000,
      serviceChargeKobo: 20000,
      vatKobo: 15000,
      deliveryFeeKobo: 1000,
      totalKobo: 231000,
    });
    expect(estimateBill(items, billRates(null), { discountKobo: 9999999 }).totalKobo).toBe(0);
  });

  it("uses the business's own rates, including zero and text values", () => {
    expect(billRates({ serviceChargePercent: 0, taxRate: '5.00' as never })).toEqual({
      serviceChargePercent: 0,
      vatPercent: 5,
    });
  });

  it('counts extras through the saved subtotal and leaves out items that are not charged', () => {
    expect(itemUnitKobo({ unitPriceKobo: 50000 })).toBe(50000);
    expect(itemTotalKobo({ unitPriceKobo: 50000, quantity: 2, subtotalKobo: 120000 })).toBe(120000);
    expect(isCharged({ orderStatus: 'DECLINED' } as never)).toBe(false);
    expect(isCharged({ orderStatus: 'cancelled' } as never)).toBe(false);
    expect(isCharged({})).toBe(true);
  });

  it('adds delivery only when the order is sent out', () => {
    expect(tabDeliveryFeeKobo({ pickupMode: 'dispatch', deliveryFeeKobo: 70000 })).toBe(70000);
    expect(tabDeliveryFeeKobo({ pickupMode: 'pickup', deliveryFeeKobo: 70000 })).toBe(0);
  });
});
