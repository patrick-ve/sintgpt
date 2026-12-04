import type { H3Event } from 'h3';
import { consola } from 'consola';
import { counterName } from './poemRateLimit';
import { countSale, memorySaleStorage, type SaleCounterStorage } from './saleCount';
import { saleLeft, TIER_SALES, TIER_IDS, type SalesLeft, type TierId } from '../../utils/pricingTiers';

interface SaleCounterNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(url: string, init?: RequestInit): Promise<Response> };
}

/** What the webhook knows about a payment (Dodo's payment object). */
export interface SalePayment {
  payment_id?: unknown;
  discount_id?: unknown;
  created_at?: unknown;
}

// The page asks on every load; the count changes a few times a day. Per isolate.
const CACHE_MS = 30_000;
let cached: { at: number; value: SalesLeft } | null = null;

// The Node build and the tests have no Durable Object: one counter per process.
const memory = new Map<TierId, SaleCounterStorage>();

function namespace(event: H3Event): SaleCounterNamespace | undefined {
  return (event.context as { cloudflare?: { env?: { SALE_COUNTER?: SaleCounterNamespace } } }).cloudflare?.env?.SALE_COUNTER;
}

const saleTiers = () => TIER_IDS.filter(id => TIER_SALES[id]);

async function soldOnCloudflare(counters: SaleCounterNamespace, tier: TierId, path: string, body?: object): Promise<{ sold: number; counted?: boolean }> {
  const counter = counters.get(counters.idFromName(`sale:${tier}`));
  const res = await counter.fetch(`https://sale-counter.internal${path}`, body
    ? { method: 'POST', body: JSON.stringify(body) }
    : undefined);
  if (!res.ok) throw new Error(`sale counter answered ${res.status}`);
  return (await res.json()) as { sold: number; counted?: boolean };
}

function memoryStorage(tier: TierId): SaleCounterStorage {
  let storage = memory.get(tier);
  if (!storage) memory.set(tier, (storage = memorySaleStorage()));
  return storage;
}

/**
 * Places left per sale. A sale whose counter fails is left out (unknown): then
 * the sale runs and the page shows no number, so a Cloudflare problem never
 * takes the price away or shows a wrong count.
 */
export async function salesLeft(event: H3Event, now = Date.now()): Promise<SalesLeft> {
  if (cached && now - cached.at < CACHE_MS) return cached.value;
  const counters = namespace(event);
  const value: SalesLeft = {};
  for (const tier of saleTiers()) {
    try {
      const sold = counters
        ? (await soldOnCloudflare(counters, tier, '/peek')).sold
        : (await memoryStorage(tier).get<number>('sold')) ?? 0;
      value[tier] = saleLeft(TIER_SALES[tier]!, sold);
    } catch (error: any) {
      consola.warn('Sale counter failed:', error?.message);
    }
  }
  cached = { at: now, value };
  return value;
}

/**
 * Whether a payment is a purchase at the sale price of `tier`: Dodo's
 * discount of the sale is on it, and it was made after the counter started
 * (the ones before are in `soldBefore`).
 */
export function isSalePayment(payment: SalePayment, tier: TierId | null): tier is TierId {
  const sale = tier ? TIER_SALES[tier] : undefined;
  if (!sale || payment.discount_id !== sale.discountId) return false;
  const created = typeof payment.created_at === 'string' ? Date.parse(payment.created_at) : Number.NaN;
  return Number.isFinite(created) && created >= sale.countedFrom.getTime();
}

/**
 * Counts a succeeded payment at the sale price. Throws when the counter
 * cannot be reached, so the webhook fails and Dodo sends it again; the
 * counter counts each payment once.
 */
export async function recordSale(event: H3Event, payment: SalePayment, tier: TierId | null): Promise<'counted' | 'duplicate' | 'skipped'> {
  if (!isSalePayment(payment, tier) || typeof payment.payment_id !== 'string') return 'skipped';
  // A keyed hash: the counter never stores the payment ID.
  const hash = await counterName({ kind: 'buyer', id: payment.payment_id }, useRuntimeConfig(event).accessCookieSecret);
  const counters = namespace(event);
  const result = counters
    ? await soldOnCloudflare(counters, tier, '/record', { payment: hash })
    : await countSale(memoryStorage(tier), hash);
  cached = null;
  return result.counted ? 'counted' : 'duplicate';
}
