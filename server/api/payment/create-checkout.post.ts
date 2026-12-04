import type { H3Event } from 'h3';
import { consola } from 'consola';
import { trackServerEvent } from '../../utils/analytics';
import { createDodoClient } from '../../utils/dodo';
import {
  markPaymentsUnavailable,
  paymentsAvailable,
  paymentsConfigured,
  tierProducts,
} from '../../utils/paymentsStatus';
import { salesLeft } from '../../utils/saleCounter';
import { activeSale, isTierId, RECOMMENDED_TIER } from '../../../utils/pricingTiers';

interface CheckoutResponse {
  checkoutUrl: string;
}

/** The page shows a friendly message for this code, never Dodo's own text. */
function paymentsUnavailableError(event: H3Event, detail: string) {
  trackServerEvent(event, 'Payments unavailable', { detail });
  return createError({
    statusCode: 503,
    statusMessage: 'Payments are not available right now',
    data: { code: 'payments_unavailable' },
  });
}

export default defineEventHandler(async (event): Promise<CheckoutResponse> => {
  const runtimeConfig = useRuntimeConfig(event);

  if (!paymentsConfigured(event)) {
    consola.error('Dodo Payments API key or product ID not configured');
    throw paymentsUnavailableError(event, 'not configured');
  }

  // Dodo refused a checkout a few minutes ago. Do not ask again yet.
  if (!(await paymentsAvailable(event))) {
    throw paymentsUnavailableError(event, 'flag set');
  }

  // The browser names a tier, never a product ID. Without one (an old page
  // still open) it is the recommended tier.
  const body = await readBody<{ tier?: unknown }>(event).catch(() => null);
  const tier = body?.tier === undefined ? RECOMMENDED_TIER : body.tier;
  const productId = isTierId(tier) ? tierProducts(event)[tier] : undefined;
  if (!isTierId(tier) || !productId) {
    throw createError({ statusCode: 400, statusMessage: 'Unknown tier' });
  }

  // A sale is a Dodo discount on the product: the server adds it, so the
  // buyer pays the price the page shows without typing a code. When all its
  // places are sold, the checkout has the usual price.
  const sale = activeSale(tier, await salesLeft(event));

  const client = createDodoClient(runtimeConfig.dodoPaymentsApiKey);

  // Get the base URL for return URL
  const host = getHeader(event, 'host') || 'localhost:3000';
  const protocol = host.includes('localhost') ? 'http' : 'https';
  const baseUrl = `${protocol}://${host}`;

  let checkoutUrl: string | null | undefined;
  try {
    const session = await client.checkoutSessions.create({
      product_cart: [
        {
          product_id: productId,
          quantity: 1,
        },
      ],
      // Dodo appends payment_id and status. The page sends the ID to
      // /api/payment/claim-access, which verifies it with Dodo.
      ...(sale ? { discount_codes: [sale.discountCode] } : {}),
      return_url: `${baseUrl}/`,
      cancel_url: `${baseUrl}/?payment=cancelled`,
      // A digital product needs no street address: only the country (for VAT
      // and for iDEAL, which shows for a Dutch country) and, where tax needs
      // it, the postcode. One step less before the buyer can pay.
      minimal_address: true,
      // Configure allowed payment methods (excludes Klarna and other BNPL)
      allowed_payment_method_types: [
        'ideal',
        'credit',
        'debit',
        'paypal',
        'bancontact_card',
        'apple_pay',
        'google_pay',
      ],
    });
    checkoutUrl = session.checkout_url;
  } catch (error: any) {
    consola.error(`Dodo refused the checkout (${error?.status ?? 'no status'}):`, error?.message);
    // 401 and 403 do not go away by trying again: a wrong key, or live
    // payments that Dodo has not enabled yet. Remember that for a while.
    if (error?.status === 401 || error?.status === 403) {
      await markPaymentsUnavailable(event);
    }
    throw paymentsUnavailableError(event, `dodo ${error?.status ?? 'error'}`);
  }

  if (!checkoutUrl) {
    consola.error('Dodo returned no checkout URL');
    throw paymentsUnavailableError(event, 'no checkout url');
  }

  consola.success('Checkout session created');
  trackServerEvent(event, 'Proceed to payment', { detail: tier, tier });
  return { checkoutUrl };
});
