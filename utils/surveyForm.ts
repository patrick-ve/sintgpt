// Shared by the survey page (pages/vragen.vue), the line after a copy on the
// home page, and the route (server/api/survey.post.ts, rules in
// server/utils/survey.ts). The questions and the reward: landing/research/survey.md.

/** Six open questions; the texts are `survey.questions` in the locales, in this order. */
export const SURVEY_QUESTION_IDS = ['situation', 'event', 'pain', 'impact', 'decision', 'better'] as const;
export type SurveyQuestionId = (typeof SURVEY_QUESTION_IDS)[number];

export const SURVEY_LIMITS = {
  /** Per answer. */
  answerMax: 1000,
  /** All answers together: less is not an answer to anything. */
  totalMin: 10,
  email: 254,
} as const;

/** A person needs more than this to read one question; a script fills the form at once. */
export const SURVEY_MIN_SECONDS = 5;

/**
 * The home page offers the survey until the visitor opened it or said no
 * (`opened`, `dismissed`), and the page marks `sent`. One time per browser.
 */
export const SURVEY_STORAGE_KEY = 'sintgpt-survey';

/**
 * The reward is Hele familie until pakjesavond, so the survey stops with it:
 * 23:00 UTC on 5 December is midnight in the Netherlands.
 */
export const SURVEY_ENDS_AT = Date.UTC(2026, 11, 5, 23);

export function surveyOpen(now: number = Date.now()): boolean {
  return now < SURVEY_ENDS_AT;
}

/** Why the server refused an answer; the page has a text for each. */
export type SurveyErrorReason = 'debounce' | 'limit' | 'closed' | 'unavailable';
