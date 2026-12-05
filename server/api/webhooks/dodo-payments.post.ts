import { consola } from 'consola';
import { Webhook } from 'standardwebhooks';
import { trackServerEvent } from '../../utils/analytics';
import { createDodoClient } from '../../utils/dodo';
import { tierForPayment } from '../../utils/paymentAccess';
import { tierProducts } from '../../utils/paymentsStatus';
import { recordSale } from '../../utils/saleCounter';
import { needsPaymentForRefund, paymentEurCents, refundEurCents, type PaymentMoney } from '../../utils/webhookAmount';

// Access is granted by /api/payment/claim-access, which asks the Dodo API
// directly. This webhook records payment events in the logs and counts the
// purchases at a sale price (server/utils/saleCounter.ts).
export default defineEventHandler(async (event) => {
  const webhookSecret = useRuntimeConfig(event).dodoPaymentsWebhookSecret;

  // Never process an event we cannot verify.
  if (!webhookSecret) {
    consola.error('Webhook secret not configured - rejecting webhook');
    throw createError({
      statusCode: 503,
      statusMessage: 'Webhook not configured',
    });
  }

  const body = await readRawBody(event);
  const id = getHeader(event, 'webhook-id');
  const signature = getHeader(event, 'webhook-signature');
  const timestamp = getHeader(event, 'webhook-timestamp');

  if (!body || !id || !signature || !timestamp) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing webhook body or headers',
    });
  }

  let payload: any;
  try {
    payload = new Webhook(webhookSecret).verify(body, {
      'webhook-id': id,
      'webhook-signature': signature,
      'webhook-timestamp': timestamp,
    });
  } catch (error: any) {
    consola.error('Webhook verification failed:', error?.message);
    throw createError({
      statusCode: 401,
      statusMessage: 'Webhook verification failed',
    });
  }

  // IDs and amounts only: customer details do not belong in the logs.
  const details = {
    paymentId: payload.data?.payment_id,
    amount: payload.data?.total_amount ?? payload.data?.amount,
    currency: payload.data?.currency,
  };

  const data = payload.data ?? {};
  const type = typeof payload.type === 'string' ? payload.type : '';
  const products = tierProducts(event);
  let tier = tierForPayment(data, products);

  // A purchase at the sale price takes one of its places. Before the event:
  // when the counter fails, the webhook fails and Dodo sends it again, and
  // the event is not written twice.
  if (payload.type === 'payment.succeeded') {
    try {
      const sale = await recordSale(event, data, tier);
      if (sale !== 'skipped') consola.info(`Sale counter: ${sale}`);
    } catch (error: any) {
      consola.error('Sale counter failed:', error?.message);
      throw createError({ statusCode: 503, statusMessage: 'Sale counter failed' });
    }
  }

  if (/^(payment|refund|dispute)\./.test(type)) {
    // The amount in euros (6.99), for revenue and refunds per day, whatever
    // currency the buyer paid in (server/utils/webhookAmount.ts). A refund in
    // another currency needs its payment; when Dodo does not answer, the
    // event says 0 rather than a wrong amount.
    let euroCents: number | null;
    if (type.startsWith('payment.')) {
      euroCents = paymentEurCents(data, tier);
    } else {
      let payment: PaymentMoney | null = null;
      if (needsPaymentForRefund(type, data) && typeof data.payment_id === 'string') {
        try {
          const full = await createDodoClient(useRuntimeConfig(event).dodoPaymentsApiKey).payments.retrieve(data.payment_id);
          payment = full;
          tier ??= tierForPayment(full, products);
        } catch (error: any) {
          consola.error('Could not fetch the payment of a refund:', error?.status, error?.message);
        }
      }
      euroCents = refundEurCents(data, payment, tier);
    }
    if (euroCents === null) consola.warn('Webhook amount not in euros:', { type, currency: details.currency });
    // The request comes from Dodo, so its country says nothing about the buyer.
    // The tier comes from the product, for the sale line in Telegram.
    trackServerEvent(event, 'Payment webhook', { detail: type, value: (euroCents ?? 0) / 100, country: '', tier: tier ?? undefined });
  }

  switch (payload.type) {
    case 'payment.succeeded':
      consola.success('Payment succeeded:', details);
      break;
    case 'payment.failed':
    case 'payment.cancelled':
    case 'refund.succeeded':
      consola.warn(`${payload.type}:`, details);
      break;
    default:
      consola.info('Unhandled webhook event:', payload.type);
  }

  return { success: true };
});
