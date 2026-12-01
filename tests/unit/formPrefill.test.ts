import { describe, expect, it } from 'vitest';
import { buildPrefillUrl, cleanPrefill, parsePrefillHash, sliderLines } from '../../utils/formPrefill';
import { POEM_INPUT_LIMITS } from '../../utils/poemLimits';

const TAGS = { source: 'mcp', medium: 'chatgpt' };

describe('buildPrefillUrl', () => {
  it('puts the fields after the # and only the campaign tags in the query', () => {
    const url = new URL(buildPrefillUrl({ name: 'Jan', funFacts: 'Fietst elke dag & zingt vals', style: 'roast' }, TAGS));
    expect(url.origin).toBe('https://sintgpt.com');
    expect(url.pathname).toBe('/');
    expect(url.search).toBe('?utm_source=mcp&utm_medium=chatgpt');
    expect(url.hash.startsWith('#poem-form?')).toBe(true);
    expect(url.search).not.toContain('Jan');
  });

  it('asks for English labels with an English poem', () => {
    const url = new URL(buildPrefillUrl({ name: 'Emma', language: 'english' }, TAGS));
    expect(url.searchParams.get('lang')).toBe('en');
  });

  it('gives back what it was given, through the page parser', () => {
    const fields = {
      name: 'Marieke',
      present: 'hardloopschoenen',
      revealPresent: false,
      funFacts: 'Loopt elke ochtend 10 km.\nVergeet altijd haar sleutels?',
      writtenBy: 'haar zoon van 8',
      writtenForAudience: 'de hele familie',
      style: 'funny' as const,
      rhymeScheme: 'ABAB' as const,
      lines: 16,
      language: 'dutch' as const,
      greeting: false,
    };
    expect(parsePrefillHash(new URL(buildPrefillUrl(fields, TAGS)).hash)).toEqual(fields);
  });
});

describe('parsePrefillHash', () => {
  it('ignores a plain anchor and other hashes', () => {
    expect(parsePrefillHash('#poem-form')).toBeNull();
    expect(parsePrefillHash('')).toBeNull();
    expect(parsePrefillHash('#faq-section?name=Jan')).toBeNull();
    expect(parsePrefillHash('#poem-form?')).toBeNull();
  });

  it('drops unknown fields and values the form does not have', () => {
    expect(parsePrefillHash('#poem-form?name=Jan&style=epic&rhymeScheme=XYZ&language=french&greeting=yes&evil=1'))
      .toEqual({ name: 'Jan' });
  });

  it('cuts texts to the limits of the form', () => {
    const long = 'a'.repeat(POEM_INPUT_LIMITS.funFacts + 50);
    expect(parsePrefillHash(`#poem-form?funFacts=${long}`)?.funFacts).toHaveLength(POEM_INPUT_LIMITS.funFacts);
  });

  it('puts the length on the slider and leaves it out for a limerick', () => {
    expect(parsePrefillHash('#poem-form?lines=10')?.lines).toBe(12);
    expect(parsePrefillHash('#poem-form?lines=999')?.lines).toBe(40);
    expect(parsePrefillHash('#poem-form?lines=-4')).toBeNull();
    expect(parsePrefillHash('#poem-form?rhymeScheme=Limerick&lines=20')).toEqual({ rhymeScheme: 'Limerick' });
  });
});

describe('cleanPrefill and sliderLines', () => {
  it('trims texts and drops empty ones', () => {
    expect(cleanPrefill({ name: '  Jan  ', present: '   ' })).toEqual({ name: 'Jan' });
  });

  it('rounds to the nearest step of 4 between 8 and 40', () => {
    expect(sliderLines(4)).toBe(8);
    expect(sliderLines(13)).toBe(12);
    expect(sliderLines(14)).toBe(16);
    expect(sliderLines(50)).toBe(40);
  });
});
