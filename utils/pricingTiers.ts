// The things a visitor can buy after the free poem. The page, the server and
// the legal texts all read from here, so keep the locales (payment.tiers,
// legal.terms) in line with these numbers.
//
// Gezin is the recommended tier: the small tier makes it look like good value
// ("voor €1 meer schrijf je zoveel gedichten als je wilt"), the large tier
// makes its price look modest. Every tier is a real offer.
//
// `een` (one poem, 27 Nov 2026) is for the visitor who wants just one more
// poem: 77% of the free writers asked for a second one, and the smallest offer
// was 3 poems. The window shows it as a small option under the three cards, so
// the three-card choice stays as it was.

export const TIER_IDS = ['een', 'drie', 'gezin', 'familie'] as const;
export type TierId = (typeof TIER_IDS)[number];

/** Highlighted and selected by default. Never call it "most chosen" without data. */
export const RECOMMENDED_TIER: TierId = 'gezin';

/** The tiers on the three cards of the payment window; the others are a small option below them. */
export const CARD_TIER_IDS: readonly TierId[] = ['drie', 'gezin', 'familie'];

export type TierValidity =
  | { kind: 'days'; days: number }
  /** Until the end of pakjesavond; 2 seasons is this one and the next. */
  | { kind: 'pakjesavond'; seasons: number };

export interface Tier {
  id: TierId;
  /** Including VAT. */
  priceCents: number;
  /** Poems in total, or null for as many as the daily cap allows. */
  poems: number | null;
  /** "Herschrijf dit gedicht" with the larger model. */
  rewrites: boolean;
  /** The PDF designs in EXTRA_PDF_DESIGN_IDS. */
  extraDesigns: boolean;
  /** Surprise ideas for the poem on screen. */
  surpriseIdeas: boolean;
  validity: TierValidity;
}

export const TIERS: Record<TierId, Tier> = {
  een: {
    id: 'een',
    priceCents: 199,
    poems: 1,
    rewrites: false,
    extraDesigns: false,
    surpriseIdeas: false,
    validity: { kind: 'pakjesavond', seasons: 1 },
  },
  drie: {
    id: 'drie',
    priceCents: 399,
    poems: 3,
    rewrites: false,
    extraDesigns: false,
    surpriseIdeas: false,
    validity: { kind: 'pakjesavond', seasons: 1 },
  },
  gezin: {
    id: 'gezin',
    // The usual price. €6,99 until 23 Nov 2026, then €4,99; from 29 Nov 2026
    // the Sinterklaasprijs of TIER_SALES applies until the end of pakjesavond.
    priceCents: 699,
    poems: null,
    rewrites: true,
    extraDesigns: false,
    // In Gezin since 3 Dec 2026 (the owner's choice); before, Hele familie only.
    surpriseIdeas: true,
    validity: { kind: 'days', days: 365 },
  },
  familie: {
    id: 'familie',
    priceCents: 1299,
    poems: null,
    rewrites: true,
    extraDesigns: true,
    surpriseIdeas: true,
    validity: { kind: 'pakjesavond', seasons: 2 },
  },
};

export interface TierSale {
  /** Including VAT, while the sale runs. */
  priceCents: number;
  /** The sale ends here; from then on the tier costs `Tier.priceCents` again. */
  endsAt: Date;
  /** The Dodo discount that the server adds to the checkout. Not a secret: every buyer of the tier gets it. */
  discountCode: string;
}

/**
 * The Sinterklaasprijs (29 Nov 2026, the owner's decision): Gezin for €3,99
 * until the end of pakjesavond, then €6,99 again. The page shows the usual
 * price struck through, so it must be the price that really comes back. The
 * Dodo discount `SINT2026` (flat, only for the Gezin product) ends at the same
 * moment; keep it and the Dodo product price in line with these numbers.
 */
export const TIER_SALES: Partial<Record<TierId, TierSale>> = {
  gezin: { priceCents: 399, endsAt: new Date(Date.UTC(2026, 11, 5, 23)), discountCode: 'SINT2026' },
};

/** The sale of a tier, while it runs. */
export function activeSale(id: TierId, now = new Date()): TierSale | null {
  const sale = TIER_SALES[id];
  return sale && now.getTime() < sale.endsAt.getTime() ? sale : null;
}

/** What a tier costs now: the sale price while a sale runs, the usual price otherwise. */
export function currentPriceCents(id: TierId, now = new Date()): number {
  return activeSale(id, now)?.priceCents ?? TIERS[id].priceCents;
}

/** `{gezinPrice}` in texts outside the payment window (hero, FAQ, examples): "€3,99". */
export function gezinPriceText(locale: 'nl' | 'en', now = new Date()): string {
  return formatPrice(currentPriceCents('gezin', now), locale);
}

/** From this many poems a tier without a poem limit costs less than €1 per poem. */
export function poemsBelowOneEuro(priceCents: number): number {
  return Math.floor(priceCents / 100) + 1;
}

export function isTierId(value: unknown): value is TierId {
  return typeof value === 'string' && (TIER_IDS as readonly string[]).includes(value);
}

/** Tiers in order of price; a visitor can only move up. */
export function tiersAbove(tier: TierId | null): TierId[] {
  if (!tier) return [...TIER_IDS];
  return TIER_IDS.slice(TIER_IDS.indexOf(tier) + 1);
}

/** "€4,99" in Dutch, "€4.99" in English. */
export function formatPrice(cents: number, locale: 'nl' | 'en' = 'nl'): string {
  const amount = (cents / 100).toFixed(2);
  return `€${locale === 'nl' ? amount.replace('.', ',') : amount}`;
}

/** The price per poem of a tier with a poem limit, rounded up to whole cents, so the page never claims too little. */
export function pricePerPoemCents(tier: Tier, now = new Date()): number | null {
  return tier.poems ? Math.ceil(currentPriceCents(tier.id, now) / tier.poems) : null;
}

/**
 * The end of pakjesavond: midnight after 5 December in the Netherlands, which
 * is 23:00 UTC (December is always winter time). `seasons` 1 is the first
 * pakjesavond that has not ended at `from`, 2 the one after it.
 */
export function pakjesavondEnd(from: Date, seasons = 1): Date {
  const year = from.getUTCFullYear();
  const thisYear = Date.UTC(year, 11, 5, 23);
  const first = from.getTime() < thisYear ? year : year + 1;
  return new Date(Date.UTC(first + seasons - 1, 11, 5, 23));
}

/** When access from a payment made at `paidAt` ends. */
export function accessExpiry(tier: TierId, paidAt: Date): Date {
  const { validity } = TIERS[tier];
  if (validity.kind === 'days') return new Date(paidAt.getTime() + validity.days * 24 * 60 * 60 * 1000);
  return pakjesavondEnd(paidAt, validity.seasons);
}

/** Fills in {season} and {nextSeason} in tier texts: the years of the next two pakjesavonden. */
export function fillSeasons(text: string, now = new Date()): string {
  return text
    .replace('{season}', String(pakjesavondEnd(now).getUTCFullYear()))
    .replace('{nextSeason}', String(pakjesavondEnd(now, 2).getUTCFullYear()));
}
