import type { SalesLeft } from '~/utils/pricingTiers';

/** Places left of each sale; a tier that is not in it is unknown (the sale runs, no number). */
export const useSalesLeft = () => useState<SalesLeft>('sales-left', () => ({}));
