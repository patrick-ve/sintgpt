import { consola } from 'consola';
import { looksLikeEmail } from '../../../utils/contactForm';
import { trackServerEvent } from '../../utils/analytics';
import { createDodoClient } from '../../utils/dodo';
import { findAccessByEmail, RESTORE_EMAIL_RATE_LIMIT, type DodoLookup } from '../../utils/emailRestore';
import { setAccessCookie } from '../../utils/paymentCookie';
import { tierProducts } from '../../utils/paymentsStatus';
import { checkPoemRateLimit, rateLimitIp } from '../../utils/poemRateLimit';

// Access back by the e-mail address of the purchase (server/utils/emailRestore.ts).
// The address is used for one Dodo lookup and then dropped: it is not stored,
// not logged and never part of an analytics event.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  if (!config.dodoPaymentsApiKey || !config.dodoProductId || !config.accessCookieSecret) {
    consola.error('Payment access is not configured');
    throw createError({ statusCode: 503, statusMessage: 'Payment system not configured' });
  }

  const body = await readBody<{ email?: unknown }>(event).catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  if (!looksLikeEmail(email)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid e-mail address', data: { reason: 'invalid' } });
  }

  // Slows down guessing addresses: 10 lookups a day per connection.
  const ip = getHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown';
  const verdict = await checkPoemRateLimit(event, { kind: 'ip', id: `restore:${rateLimitIp(ip)}` }, RESTORE_EMAIL_RATE_LIMIT);
  if (!verdict.ok) {
    trackServerEvent(event, 'Rate limited', { detail: `restore ${verdict.reason}` });
    setResponseHeader(event, 'retry-after', verdict.retryAfterSeconds);
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many lookups',
      data: { reason: verdict.reason, retryAfterSeconds: verdict.retryAfterSeconds },
    });
  }

  let result;
  try {
    const client = createDodoClient(config.dodoPaymentsApiKey) as unknown as DodoLookup;
    result = await findAccessByEmail(client, email, tierProducts(event));
  } catch (error: any) {
    consola.error('Could not look up a purchase by e-mail:', error?.status, error?.message);
    throw createError({ statusCode: 502, statusMessage: 'Could not look up the purchase' });
  }

  if (result.status !== 'granted') return { status: result.status };

  await setAccessCookie(event, { paymentId: result.paymentId, tier: result.tier, expiresAt: result.expiresAt }, config.accessCookieSecret);
  trackServerEvent(event, 'Payment verified', { detail: 'email', plan: 'paid', tier: result.tier });
  return { status: 'granted' as const, tier: result.tier, expiresAt: result.expiresAt, paymentId: result.paymentId };
});
