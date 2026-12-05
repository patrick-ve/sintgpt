import type { H3Event } from 'h3';
import { TIERS } from '../../../utils/pricingTiers';
import { isGiftId } from '../../utils/giftAccess';
import { paidAccess } from '../../utils/paymentCookie';
import { poemsUsed } from '../../utils/poemRateLimit';

/**
 * What this browser bought, if anything. For a tier with a fixed number of
 * poems it also says how many are left. Reading it counts no poem.
 *
 * `paymentId` is the Dodo payment behind the cookie, so the buyer can copy a
 * link that restores the access on another device (utils/accessRestore.ts).
 * It goes only to the browser that holds the signed cookie, which already
 * contains it. A gift has none: its link is the gift link itself.
 */
export default defineEventHandler(async (event: H3Event) => {
  setResponseHeader(event, 'cache-control', 'no-store');
  const access = await paidAccess(event);
  if (!access) return { hasAccess: false, tier: null, expiresAt: null, poemsLeft: null, paymentId: null };

  const { poems } = TIERS[access.tier];
  const poemsLeft = poems === null
    ? null
    : Math.max(0, poems - await poemsUsed(event, { kind: 'buyer', id: access.paymentId }));
  const paymentId = isGiftId(access.paymentId) ? null : access.paymentId;
  return { hasAccess: true, tier: access.tier, expiresAt: access.expiresAt, poemsLeft, paymentId };
});
