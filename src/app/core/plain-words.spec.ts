import { describe, expect, it } from 'vitest';
import { activityWord, paymentMethodWord, tabStatusWord } from './plain-words';

describe('plain words', () => {
  it('never shows raw codes', () => {
    expect(activityWord('bill.paid')).toBe('Took payment for a bill');
    expect(activityWord('STAFF_PIN_RESET')).toBe('Reset a staff PIN');
    expect(activityWord('menu.item_hidden')).toBe('Menu item hidden');
    expect(paymentMethodWord('pos')).toBe('Card machine');
    expect(paymentMethodWord('gift_card')).toBe('Gift card');
    expect(tabStatusWord('voided')).toBe('Cancelled');
  });
});
