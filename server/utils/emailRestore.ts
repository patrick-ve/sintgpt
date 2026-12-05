import { TIER_IDS, type TierId } from '../../utils/pricingTiers';
import { decidePaymentAccess, type PaymentFacts, type TierProducts } from './paymentAccess';
import type { RateLimitRule } from './rateLimit';

/**
 * Access back by the e-mail address of the purchase (owner's decision, 4 Dec
 * 2026, risk accepted): the server looks the address up in Dodo and, for a
 * valid purchase, sets the access cookie. There is no proof that the visitor
 * owns the address, so anyone who knows a buyer's address can use the
 * purchase, and the answer tells whether an address bought. The limit below
 * slows guessing; the address is never stored, logged or put in analytics.
 */
export const RESTORE_EMAIL_RATE_LIMIT = {
  maxRequests: 10,
  windowMs: 24 * 60 * 60 * 1000,
  debounceMs: 2_000,
} as const satisfies RateLimitRule;

/** At most this many payments are fetched in full per lookup. */
const MAX_PAYMENTS = 10;

/** The Dodo calls the lookup needs (the real client, or a fake in tests). */
export interface DodoLookup {
  customers: { list(query: { email: string; page_size: number }): PromiseLike<{ items: { customer_id: string }[] }> };
  payments: {
    list(query: { customer_id: string; status: 'succeeded'; page_size: number }): PromiseLike<{ items: { payment_id: string }[] }>;
    retrieve(paymentId: string): PromiseLike<PaymentFacts>;
  };
}

export type EmailLookup =
  | { status: 'granted'; paymentId: string; tier: TierId; expiresAt: number }
  | { status: 'expired' }
  | { status: 'none' };

/**
 * Dodo keeps the address as the buyer typed it; its filter is exact and
 * case-sensitive. All 18 customers on 4 Dec 2026 had a lowercase address, so
 * the lookup tries the lowercase form, and the typed form when it differs.
 */
export function emailCandidates(email: string): string[] {
  const typed = email.trim();
  return [...new Set([typed.toLowerCase(), typed])];
}

/**
 * The best purchase of the customers with this address: the highest tier
 * that still runs, then the one that runs longest. Each payment is checked
 * like a payment ID (`decidePaymentAccess`: product, refunds, disputes, end).
 */
export async function findAccessByEmail(
  client: DodoLookup,
  email: string,
  products: TierProducts,
  nowMs = Date.now(),
): Promise<EmailLookup> {
  const customerIds = new Set<string>();
  for (const candidate of emailCandidates(email)) {
    const page = await client.customers.list({ email: candidate, page_size: 10 });
    for (const customer of page.items) customerIds.add(customer.customer_id);
  }

  const paymentIds: string[] = [];
  for (const customerId of customerIds) {
    const page = await client.payments.list({ customer_id: customerId, status: 'succeeded', page_size: MAX_PAYMENTS });
    for (const payment of page.items) paymentIds.push(payment.payment_id);
  }

  let best: Extract<EmailLookup, { status: 'granted' }> | null = null;
  let expired = false;
  for (const paymentId of paymentIds.slice(0, MAX_PAYMENTS)) {
    const decision = decidePaymentAccess(await client.payments.retrieve(paymentId), products, nowMs);
    if (decision.status === 'expired') expired = true;
    if (decision.status !== 'granted') continue;
    const rank = TIER_IDS.indexOf(decision.tier);
    const bestRank = best ? TIER_IDS.indexOf(best.tier) : -1;
    if (!best || rank > bestRank || (rank === bestRank && decision.expiresAt > best.expiresAt)) {
      best = { status: 'granted', paymentId, tier: decision.tier, expiresAt: decision.expiresAt };
    }
  }
  if (best) return best;
  return { status: expired ? 'expired' : 'none' };
}
