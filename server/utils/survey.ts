// The customer survey (pages/vragen.vue, POST /api/survey). An answer goes to
// the site owner on Telegram, like a contact message; nothing is stored. Spam
// protection: the API guard (same site only), a honeypot field and a minimum
// fill time (bots fail both, and get a fake "sent"), and 3 answers a day per
// IP. No Turnstile: six questions are friction enough for a person.
import { z } from 'zod';
import type { RateLimitRule } from './rateLimit';
import type { TierId } from '../../utils/pricingTiers';
import { SURVEY_LIMITS, SURVEY_MIN_SECONDS, SURVEY_QUESTION_IDS, type SurveyQuestionId } from '../../utils/surveyForm';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Per IP. A household may answer more than once; nobody needs more. */
export const SURVEY_RATE_LIMIT = {
  maxRequests: 3,
  windowMs: DAY_MS,
  debounceMs: 10_000,
} as const satisfies RateLimitRule;

const answer = z.string().trim().max(SURVEY_LIMITS.answerMax).default('');

export const SurveyRequestSchema = z
  .object({
    answers: z.object({
      situation: answer,
      event: answer,
      pain: answer,
      impact: answer,
      decision: answer,
      better: answer,
    }),
    /** Only for the gift link; empty when the visitor does not want it. */
    email: z.union([z.literal(''), z.string().trim().max(SURVEY_LIMITS.email).pipe(z.email())]).default(''),
    /** "Mogen we je antwoord op onze site citeren?" */
    quote: z.boolean().default(false),
    locale: z.enum(['nl', 'en']),
    /** The honeypot: hidden from people, so it must stay empty. */
    website: z.string().max(500).optional(),
    /** Seconds between opening the page and sending. */
    elapsed: z.number().min(0).max(7 * 24 * 3600),
  })
  .refine((request) => answersLength(request.answers) >= SURVEY_LIMITS.totalMin, { path: ['answers'] });

export type SurveyRequest = z.infer<typeof SurveyRequestSchema>;

function answersLength(answers: Record<SurveyQuestionId, string>): number {
  return SURVEY_QUESTION_IDS.reduce((sum, id) => sum + answers[id].length, 0);
}

/** Why an answer looks like a bot's, or null when it does not. */
export function surveyTrap(request: Pick<SurveyRequest, 'website' | 'elapsed'>): 'honeypot' | 'too fast' | null {
  if (request.website?.trim()) return 'honeypot';
  if (request.elapsed < SURVEY_MIN_SECONDS) return 'too fast';
  return null;
}

/** How many of the six questions got an answer (the `value` of `Survey sent`). */
export function answeredCount(request: Pick<SurveyRequest, 'answers'>): number {
  return SURVEY_QUESTION_IDS.filter((id) => request.answers[id]).length;
}

/** Short Dutch labels for the owner; the visitor saw the full question. */
const QUESTION_LABELS: Record<SurveyQuestionId, string> = {
  situation: '1. Voor wie en welke gelegenheid',
  event: '2. Waarom juist nu',
  pain: '3. Wat lukte niet',
  impact: '4. Wat ermee gedaan, hoe hielp het',
  decision: '5. Waarom SintGPT',
  better: '6. Wat kan beter',
};

export interface SurveyFacts {
  tier: TierId | null;
}

/**
 * The Telegram message. Sent as plain text (no parse_mode), so the visitor's
 * text cannot add formatting or links that look like ours.
 */
export function surveyMessage(request: SurveyRequest, facts: SurveyFacts): string {
  return [
    '📋 Enquête via sintgpt.com/vragen',
    request.email ? `Cadeaulink naar: ${request.email}` : 'Geen e-mailadres (geen cadeaulink)',
    [`Citeren: ${request.quote ? 'ja' : 'nee'}`, `Tier: ${facts.tier ?? 'gratis'}`, `Taal: ${request.locale}`].join(' · '),
    ...SURVEY_QUESTION_IDS.filter((id) => request.answers[id]).flatMap((id) => ['', QUESTION_LABELS[id], request.answers[id]]),
  ].join('\n');
}
