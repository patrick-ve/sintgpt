import { consola } from 'consola';
import { sendTelegram } from '../utils/alerts';
import { trackServerEvent } from '../utils/analytics';
import { paidAccess } from '../utils/paymentCookie';
import { checkPoemRateLimit, rateLimitIp } from '../utils/poemRateLimit';
import { SURVEY_RATE_LIMIT, SurveyRequestSchema, answeredCount, surveyMessage, surveyTrap } from '../utils/survey';
import { surveyOpen } from '../../utils/surveyForm';

/**
 * The customer survey: checks the answer for bots and sends it to the site
 * owner on Telegram. Nothing is stored. Answers carry `data.reason`:
 * `unavailable`, `closed` (after pakjesavond), `invalid`, and the rate
 * limit's `debounce` or `limit`.
 */
export default defineEventHandler(async (event) => {
  const { telegramBotToken, telegramChatId } = useRuntimeConfig(event);
  if (!telegramBotToken || !telegramChatId) {
    throw createError({ statusCode: 503, statusMessage: 'Survey unavailable', data: { reason: 'unavailable' } });
  }
  if (!surveyOpen()) {
    throw createError({ statusCode: 410, statusMessage: 'Survey closed', data: { reason: 'closed' } });
  }

  const parsed = SurveyRequestSchema.safeParse(await readBody(event).catch(() => null));
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid request data', data: { reason: 'invalid' } });
  }
  const request = parsed.data;
  const locale = request.locale;

  // A bot gets the same answer as a person, so it does not learn what failed.
  const trap = surveyTrap(request);
  if (trap) {
    trackServerEvent(event, 'Survey refused', { detail: trap, locale });
    return { ok: true };
  }

  if (!import.meta.dev) {
    const ip = getHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || undefined;
    const verdict = await checkPoemRateLimit(
      event,
      { kind: 'ip', id: `survey:${rateLimitIp(ip ?? 'unknown')}` },
      SURVEY_RATE_LIMIT,
    );
    if (!verdict.ok) {
      trackServerEvent(event, 'Rate limited', { detail: `survey ${verdict.reason}`, locale });
      setResponseHeader(event, 'retry-after', verdict.retryAfterSeconds);
      throw createError({
        statusCode: 429,
        statusMessage: 'Too many answers',
        data: { reason: verdict.reason, retryAfterSeconds: verdict.retryAfterSeconds },
      });
    }
  }

  const access = await paidAccess(event);
  try {
    await sendTelegram({ telegramBotToken, telegramChatId }, surveyMessage(request, { tier: access?.tier ?? null }));
  } catch (error: any) {
    consola.error('Survey answer not sent:', error?.message);
    trackServerEvent(event, 'Survey failed', { detail: 'telegram', locale, tier: access?.tier });
    throw createError({ statusCode: 502, statusMessage: 'Survey unavailable', data: { reason: 'unavailable' } });
  }

  // Never the answers or the address: only whether there was an address, and how many answers.
  trackServerEvent(event, 'Survey sent', {
    detail: request.email ? 'with email' : 'no email',
    value: answeredCount(request),
    locale,
    plan: access ? 'paid' : 'free',
    tier: access?.tier,
  });
  return { ok: true };
});
