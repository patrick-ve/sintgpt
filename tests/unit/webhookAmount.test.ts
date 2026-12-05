import { describe, expect, it } from 'vitest';
import { needsPaymentForRefund, paymentEurCents, refundEurCents, WEBHOOK_VALUE_FIXES, WEBHOOK_VALUE_SQL } from '../../server/utils/webhookAmount';
import { TIER_SALES, TIERS } from '../../utils/pricingTiers';

const saleDiscount = TIER_SALES.gezin!.discountId;

describe('paymentEurCents', () => {
  it('takes the amount of a euro payment', () => {
    expect(paymentEurCents({ currency: 'EUR', total_amount: 399, settlement_amount: 399, settlement_currency: 'EUR' }, 'gezin')).toBe(399);
  });

  it('takes a settlement in euros when the buyer paid in another currency', () => {
    expect(paymentEurCents({ currency: 'SEK', total_amount: 4658, settlement_amount: 410, settlement_currency: 'EUR' }, 'gezin')).toBe(410);
  });

  // The Swedish purchase of 5 Dec 2026: SEK, settled in USD.
  it('takes the sale price of the tier for a foreign payment with the sale discount', () => {
    const payment = { currency: 'SEK', total_amount: 4658, settlement_amount: 432, settlement_currency: 'USD', discount_id: saleDiscount };
    expect(paymentEurCents(payment, 'gezin')).toBe(TIER_SALES.gezin!.priceCents);
  });

  it('takes the usual price of the tier without the sale discount', () => {
    const payment = { currency: 'SEK', total_amount: 9000, settlement_amount: 800, settlement_currency: 'USD' };
    expect(paymentEurCents(payment, 'gezin')).toBe(TIERS.gezin.priceCents);
    expect(paymentEurCents(payment, 'familie')).toBe(TIERS.familie.priceCents);
  });

  it('gives null when nothing is in euros and the product is not a tier', () => {
    expect(paymentEurCents({ currency: 'SEK', total_amount: 4658, settlement_amount: 432, settlement_currency: 'USD' }, null)).toBeNull();
    expect(paymentEurCents({}, null)).toBeNull();
  });
});

describe('refundEurCents', () => {
  it('takes the amount of a euro refund', () => {
    expect(refundEurCents({ currency: 'EUR', amount: 399 }, null, null)).toBe(399);
  });

  it('takes a dispute amount given as a string', () => {
    expect(refundEurCents({ currency: 'EUR', amount: '1299' }, null, null)).toBe(1299);
  });

  it('converts a foreign refund with its share of the payment', () => {
    const payment = { currency: 'SEK', total_amount: 4658, settlement_amount: 432, settlement_currency: 'USD', discount_id: saleDiscount };
    expect(refundEurCents({ currency: 'SEK', amount: 4658 }, payment, 'gezin')).toBe(399);
    expect(refundEurCents({ currency: 'SEK', amount: 2329 }, payment, 'gezin')).toBe(200);
  });

  it('gives null for a foreign refund without its payment', () => {
    expect(refundEurCents({ currency: 'SEK', amount: 4658 }, null, 'gezin')).toBeNull();
    expect(refundEurCents({ currency: 'EUR' }, null, null)).toBeNull();
  });

  it('asks for the payment only for a foreign refund or dispute', () => {
    expect(needsPaymentForRefund('refund.succeeded', { currency: 'SEK', amount: 4658 })).toBe(true);
    expect(needsPaymentForRefund('dispute.opened', { currency: 'USD', amount: '500' })).toBe(true);
    expect(needsPaymentForRefund('refund.succeeded', { currency: 'EUR', amount: 399 })).toBe(false);
    expect(needsPaymentForRefund('payment.succeeded', { currency: 'SEK', amount: 4658 })).toBe(false);
  });
});

describe('WEBHOOK_VALUE_SQL', () => {
  it('replaces each wrong old amount and keeps double5 for the rest', () => {
    for (const fix of WEBHOOK_VALUE_FIXES) {
      expect(WEBHOOK_VALUE_SQL).toContain(`toDateTime('${fix.at}:00')`);
      expect(WEBHOOK_VALUE_SQL).toContain(`, ${fix.euros}, `);
    }
    expect(WEBHOOK_VALUE_SQL.endsWith('double5' + ')'.repeat(WEBHOOK_VALUE_FIXES.length))).toBe(true);
    // Analytics Engine SQL has no abs().
    expect(WEBHOOK_VALUE_SQL).not.toMatch(/abs\(/i);
  });
});
