import type { SalesLeft } from '~/utils/pricingTiers';

// The places left of each sale (utils/pricingTiers.ts). The server render
// fills it from server/middleware/sales-left.ts, and the page keeps it with
// the answers of /api/payment/status (usePaymentTracking).
export default defineNuxtPlugin(() => {
  const left = useSalesLeft();
  if (import.meta.server) {
    left.value = (useRequestEvent()?.context.salesLeft as SalesLeft | undefined) ?? {};
  }
});
