import { TIER_SALES, TIERS, type TierId } from '../../utils/pricingTiers';

// Revenue in euros for the `Payment webhook` event (double5). Dodo's adaptive
// pricing charges a buyer abroad in their own currency: a Gezin purchase from
// Sweden on 5 Dec 2026 had `total_amount` 4658 SEK, settled as 4.32 USD, and
// the event said 46.58 "euros". Euro payments settle in euros
// (`settlement_amount` = `total_amount`).

/** The money fields of a Dodo payment, as the webhook and `payments.retrieve` give them. */
export interface PaymentMoney {
  currency?: unknown;
  total_amount?: unknown;
  settlement_amount?: unknown;
  settlement_currency?: unknown;
  discount_id?: unknown;
}

/** The money fields of a refund or dispute webhook. A dispute gives its amount as a string. */
export interface RefundMoney {
  currency?: unknown;
  amount?: unknown;
}

const cents = (value: unknown): number | null => {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * What a payment is worth in euro cents: the amount itself when the buyer paid
 * in euros, else the settlement when that is in euros, else the euro price of
 * the tier the buyer bought (the sale price when the sale's discount is on
 * it; adaptive pricing converts from that price). Null when none is known.
 */
export function paymentEurCents(payment: PaymentMoney, tier: TierId | null): number | null {
  const total = cents(payment.total_amount);
  if (payment.currency === 'EUR' && total !== null) return total;
  const settled = cents(payment.settlement_amount);
  if (payment.settlement_currency === 'EUR' && settled !== null) return settled;
  if (!tier) return null;
  const sale = TIER_SALES[tier];
  return sale && payment.discount_id === sale.discountId ? sale.priceCents : TIERS[tier].priceCents;
}

/**
 * A refund or dispute in euro cents: the amount itself when it is in euros,
 * else the same share of the payment's euro value (`payment` from
 * `payments.retrieve`). Null when it cannot be worked out.
 */
export function refundEurCents(refund: RefundMoney, payment: PaymentMoney | null, tier: TierId | null): number | null {
  const amount = cents(refund.amount);
  if (amount === null) return null;
  if (refund.currency === 'EUR') return amount;
  if (!payment) return null;
  const total = cents(payment.total_amount);
  const worth = paymentEurCents(payment, tier);
  if (!total || worth === null) return null;
  return Math.round((worth * amount) / total);
}

/** A refund or dispute in another currency needs the payment to convert it. */
export function needsPaymentForRefund(type: string, refund: RefundMoney): boolean {
  return /^(refund|dispute)\./.test(type) && refund.currency !== 'EUR' && cents(refund.amount) !== null;
}

/**
 * Webhook events written before the fix with an amount in another currency.
 * Analytics Engine rows cannot be changed, so every query that sums revenue
 * reads `double5` through `WEBHOOK_VALUE_SQL`, which puts the euro amount in
 * their place. `at` is the minute (UTC) of the event.
 */
export const WEBHOOK_VALUE_FIXES: readonly { at: string; detail: string; wrong: number; euros: number }[] = [
  // Gezin at the Sinterklaasprijs, paid in SEK from Sweden (ISSUES.md, 5 Dec 2026).
  { at: '2026-12-05 01:31', detail: 'payment.succeeded', wrong: 46.58, euros: 3.99 },
];

/** `double5`, with the corrections of `WEBHOOK_VALUE_FIXES`, for SQL. */
export const WEBHOOK_VALUE_SQL = WEBHOOK_VALUE_FIXES.reduceRight(
  (otherwise, fix) =>
    `if(blob1 = 'Payment webhook' AND blob9 = '${fix.detail}'`
    + ` AND timestamp >= toDateTime('${fix.at}:00') AND timestamp <= toDateTime('${fix.at}:59')`
    + ` AND double5 > ${fix.wrong - 0.005} AND double5 < ${fix.wrong + 0.005}, ${fix.euros}, ${otherwise})`,
  'double5',
);
