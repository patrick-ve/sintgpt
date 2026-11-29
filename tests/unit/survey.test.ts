import { describe, expect, it } from 'vitest';
import {
  SURVEY_RATE_LIMIT,
  SurveyRequestSchema,
  answeredCount,
  surveyMessage,
  surveyTrap,
} from '../../server/utils/survey';
import { ALERT_ERROR_EVENTS } from '../../server/utils/alerts';
import { CLIENT_EVENTS, SERVER_EVENTS } from '../../utils/analyticsEvents';
import { SURVEY_ENDS_AT, SURVEY_LIMITS, SURVEY_MIN_SECONDS, SURVEY_QUESTION_IDS, surveyOpen } from '../../utils/surveyForm';
import nl from '../../locales/nl';
import en from '../../locales/en';

const valid = {
  answers: {
    situation: '  Voor mijn schoonvader, op pakjesavond.  ',
    pain: 'Bij ChatGPT rijmde het niet.',
  },
  email: ' sanne@voorbeeld.nl ',
  quote: true,
  locale: 'nl',
  website: '',
  elapsed: 120,
};

describe('SurveyRequestSchema', () => {
  it('accepts answers to some of the questions and trims them', () => {
    const parsed = SurveyRequestSchema.parse(valid);
    expect(parsed.answers.situation).toBe('Voor mijn schoonvader, op pakjesavond.');
    expect(parsed.answers.better).toBe('');
    expect(parsed.email).toBe('sanne@voorbeeld.nl');
    expect(answeredCount(parsed)).toBe(2);
  });

  it('accepts an answer without an e-mail address or a quote choice', () => {
    const parsed = SurveyRequestSchema.parse({ answers: valid.answers, locale: 'nl', elapsed: 60 });
    expect(parsed.email).toBe('');
    expect(parsed.quote).toBe(false);
  });

  it('refuses an empty form, a bad address and an answer that is too long', () => {
    expect(SurveyRequestSchema.safeParse({ ...valid, answers: {} }).success).toBe(false);
    expect(SurveyRequestSchema.safeParse({ ...valid, answers: { pain: 'kort' } }).success).toBe(false);
    expect(SurveyRequestSchema.safeParse({ ...valid, email: 'geen adres' }).success).toBe(false);
    expect(
      SurveyRequestSchema.safeParse({ ...valid, answers: { pain: 'x'.repeat(SURVEY_LIMITS.answerMax + 1) } }).success,
    ).toBe(false);
    expect(SurveyRequestSchema.safeParse({ ...valid, answers: { other: 'Een antwoord op een vraag die niet bestaat.' } }).success).toBe(false);
  });
});

describe('surveyTrap', () => {
  it('catches the honeypot and a form sent at once', () => {
    expect(surveyTrap({ website: 'https://spam.example', elapsed: 60 })).toBe('honeypot');
    expect(surveyTrap({ website: '', elapsed: SURVEY_MIN_SECONDS - 1 })).toBe('too fast');
    expect(surveyTrap({ website: ' ', elapsed: SURVEY_MIN_SECONDS })).toBeNull();
  });
});

describe('surveyMessage', () => {
  it('lists only the answered questions, with the quote choice and the tier', () => {
    const text = surveyMessage(SurveyRequestSchema.parse(valid), { tier: 'gezin' });
    expect(text).toContain('Cadeaulink naar: sanne@voorbeeld.nl');
    expect(text).toContain('Citeren: ja · Tier: gezin · Taal: nl');
    expect(text).toContain('1. Voor wie en welke gelegenheid\nVoor mijn schoonvader, op pakjesavond.');
    expect(text).toContain('3. Wat lukte niet\nBij ChatGPT rijmde het niet.');
    expect(text).not.toContain('2. Waarom juist nu');
  });

  it('says so when there is no address', () => {
    const text = surveyMessage(SurveyRequestSchema.parse({ ...valid, email: '', quote: false }), { tier: null });
    expect(text).toContain('Geen e-mailadres');
    expect(text).toContain('Citeren: nee · Tier: gratis');
  });
});

describe('the survey around the route', () => {
  it('ends with pakjesavond, like its reward', () => {
    expect(surveyOpen(SURVEY_ENDS_AT - 1)).toBe(true);
    expect(surveyOpen(SURVEY_ENDS_AT)).toBe(false);
    expect(new Date(SURVEY_ENDS_AT).toISOString()).toBe('2026-12-05T23:00:00.000Z');
  });

  it('has its events, an alert for a failure, and the limit the privacy text names', () => {
    expect(SERVER_EVENTS).toEqual(expect.arrayContaining(['Survey sent', 'Survey refused', 'Survey failed']));
    expect(CLIENT_EVENTS).toContain('Survey offer');
    expect(ALERT_ERROR_EVENTS).toContain('Survey failed');
    expect(SURVEY_RATE_LIMIT.maxRequests).toBe(3);
    expect(JSON.stringify(nl.legal)).toContain('hooguit 3 inzendingen per dag');
    expect(nl.survey.errors.limit).toContain('3 keer');
  });

  it('has a question text for every question in both languages', () => {
    for (const locale of [nl, en]) {
      expect(Object.keys(locale.survey.questions)).toEqual([...SURVEY_QUESTION_IDS]);
    }
  });
});
