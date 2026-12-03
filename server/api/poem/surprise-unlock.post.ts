import { trackServerEvent } from '../../utils/analytics';
import { paidAccess } from '../../utils/paymentCookie';
import { openIdeas, TEASER_TOKEN_MAX_LENGTH } from '../../utils/surpriseTeaser';
import { TIERS } from '../../../utils/pricingTiers';

/**
 * Gives a buyer of Gezin or Hele familie the 3 surprise ideas that were written before
 * they paid (server/utils/surpriseTeaser.ts). The browser sends them back
 * encrypted; no model call, so it does not count towards the daily cap.
 */
export default defineEventHandler(async (event) => {
  const secret = useRuntimeConfig(event).accessCookieSecret;
  const { locked } = (await readBody<{ locked?: unknown }>(event).catch(() => null)) ?? {};
  if (typeof locked !== 'string' || !locked || locked.length > TEASER_TOKEN_MAX_LENGTH) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid surprise ideas', data: { reason: 'invalid' } });
  }

  const access = await paidAccess(event);
  if (!access || !TIERS[access.tier].surpriseIdeas) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Surprise ideas are part of Gezin and Hele familie',
      data: { reason: 'tier' },
    });
  }

  const ideas = await openIdeas(locked, secret);
  if (typeof ideas === 'string') {
    throw createError({
      statusCode: ideas === 'expired' ? 410 : 400,
      statusMessage: 'These surprise ideas are no longer available',
      data: { reason: ideas },
    });
  }

  trackServerEvent(event, 'Surprise unlocked', { plan: 'paid', tier: access.tier });
  return { ideas };
});
