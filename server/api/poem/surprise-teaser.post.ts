import { consola } from 'consola';
import { trackServerEvent } from '../../utils/analytics';
import { paidAccess } from '../../utils/paymentCookie';
import { paymentsAvailable } from '../../utils/paymentsStatus';
import { checkPoemRateLimit, rateLimitIp, releasePoemCount } from '../../utils/poemRateLimit';
import { FLASH_MODEL, estimateCostUsd } from '../../utils/poem';
import { SurpriseRequestSchema } from '../../utils/surprise';
import { writeSurpriseIdeas } from '../../utils/surpriseIdeas';
import { surpriseTeaser, teaserEnabled } from '../../utils/surpriseTeaser';
import { TIERS } from '../../../utils/pricingTiers';

/**
 * "Write first, then pay" for the surprise ideas (server/utils/surpriseTeaser.ts):
 * writes 3 ideas for the recipient of the poem on screen, for a visitor
 * without Gezin or Hele familie. Returns the first idea, the shape of the other two and
 * all 3 encrypted. Stores nothing.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  if (!teaserEnabled(config.surpriseTeaser) || !config.accessCookieSecret) {
    throw createError({ statusCode: 503, statusMessage: 'Surprise teasers are off', data: { reason: 'unavailable' } });
  }
  const access = await paidAccess(event);
  if (access && TIERS[access.tier].surpriseIdeas) {
    throw createError({ statusCode: 409, statusMessage: 'This tier asks for ideas directly', data: { reason: 'paid' } });
  }
  if (!(await paymentsAvailable(event))) {
    throw createError({ statusCode: 409, statusMessage: 'Payments are not available', data: { reason: 'payments' } });
  }

  const ip = getHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown';
  // Gives the count back when no ideas came (set below once it counted).
  let release = async (): Promise<boolean> => false;
  if (!import.meta.dev) {
    const subject = { kind: 'surprise', id: rateLimitIp(ip) } as const;
    const attemptId = crypto.randomUUID();
    const verdict = await checkPoemRateLimit(event, subject, undefined, { id: attemptId, retry: false });
    if (verdict.ok) release = () => releasePoemCount(event, subject, attemptId);
    if (!verdict.ok) {
      // No `Rate limited` event: the page asks after every poem, so a buyer
      // of 3 gedichten can reach this limit on an ordinary day.
      setResponseHeader(event, 'retry-after', verdict.retryAfterSeconds);
      throw createError({
        statusCode: 429,
        statusMessage: 'No more surprise ideas for now',
        data: { reason: verdict.reason, retryAfterSeconds: verdict.retryAfterSeconds },
      });
    }
  }

  const parsed = SurpriseRequestSchema.safeParse(await readBody(event).catch(() => null));
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid request data' });
  }

  const fields = { language: parsed.data.language, plan: access ? 'paid' : 'free', tier: access?.tier } as const;
  const startedAt = Date.now();
  try {
    const { ideas, usage } = await writeSurpriseIdeas(config.aiGatewayApiKey, parsed.data);
    const teaser = await surpriseTeaser(ideas, config.accessCookieSecret);
    trackServerEvent(event, 'Surprise teaser', {
      ...fields,
      detail: FLASH_MODEL,
      inputTokens: usage.inputTokens ?? 0,
      outputTokens: usage.outputTokens ?? 0,
      costUsd: estimateCostUsd(usage, FLASH_MODEL),
      totalSeconds: Math.round((Date.now() - startedAt) / 100) / 10,
    });
    return teaser;
  } catch (error: any) {
    // The message only: AI SDK errors can carry the whole prompt.
    consola.error('Surprise teaser failed:', error?.message);
    trackServerEvent(event, 'Surprise ideas failed', { ...fields, detail: `teaser:${String(error?.name ?? 'error').slice(0, 50)}` });
    await release().catch(() => false);
    throw createError({ statusCode: 502, statusMessage: 'Could not think of surprises' });
  }
});
