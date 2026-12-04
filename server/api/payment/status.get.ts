import { paymentsAvailable, tiersOnSale } from '../../utils/paymentsStatus';
import { salesLeft } from '../../utils/saleCounter';

/**
 * Whether a checkout can work now, which tiers are on sale, and the places
 * left of each sale (`sales`, utils/pricingTiers.ts). The page asks before it
 * offers payment.
 */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store');
  const [available, sales] = await Promise.all([paymentsAvailable(event), salesLeft(event)]);
  return { available, tiers: tiersOnSale(event), sales };
});
