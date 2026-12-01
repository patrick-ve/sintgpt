// A link that opens the poem form already filled in, for the MCP server
// (server/utils/mcp.ts): an assistant such as ChatGPT or Claude collects the
// request and hands the visitor this link, and SintGPT writes the poem on the
// site, with the site's own free limit and payment.
//
// The fields sit after the `#` (`/#poem-form?name=Jan&style=roast`). Browsers
// do not send that part to the server, so the name and the fun facts never
// reach our logs or analytics. The page reads them once, fills the form and
// sets the address back to `#poem-form` (pages/index.vue).

import { POEM_INPUT_LIMITS, POEM_LINES } from './poemLimits';
import type { PoemStyle } from './stylePreset';

export const PREFILL_ANCHOR = 'poem-form';
export const SITE_URL = 'https://sintgpt.com';

export const PREFILL_STYLES = ['funny', 'classic', 'ironic', 'old-fashioned', 'spicy', 'roast'] as const satisfies readonly PoemStyle[];
export const PREFILL_RHYME_SCHEMES = ['AABB', 'ABAB', 'ABBA', 'Limerick'] as const;
export const PREFILL_LANGUAGES = ['dutch', 'english'] as const;

/** The form fields a link can fill in, with the names of the form in pages/index.vue. */
export interface FormPrefill {
  name?: string;
  present?: string;
  revealPresent?: boolean;
  funFacts?: string;
  writtenBy?: string;
  writtenForAudience?: string;
  style?: PoemStyle;
  rhymeScheme?: (typeof PREFILL_RHYME_SCHEMES)[number];
  lines?: number;
  language?: (typeof PREFILL_LANGUAGES)[number];
  greeting?: boolean;
}

const TEXT_FIELDS = ['name', 'present', 'funFacts', 'writtenBy', 'writtenForAudience'] as const;
const BOOLEAN_FIELDS = ['revealPresent', 'greeting'] as const;

/** A length the slider offers: 8 to 40 in steps of 4, the nearest one. */
export function sliderLines(lines: number): number {
  const stepped = Math.round(lines / POEM_LINES.step) * POEM_LINES.step;
  return Math.min(POEM_LINES.max, Math.max(POEM_LINES.min, stepped));
}

/** Only what the form accepts: known values, texts cut to the form's limits, a length on the slider. */
export function cleanPrefill(input: FormPrefill): FormPrefill {
  const out: FormPrefill = {};
  for (const key of TEXT_FIELDS) {
    const value = input[key];
    if (typeof value === 'string' && value.trim()) out[key] = value.trim().slice(0, POEM_INPUT_LIMITS[key]);
  }
  for (const key of BOOLEAN_FIELDS) {
    if (typeof input[key] === 'boolean') out[key] = input[key];
  }
  if (input.style && (PREFILL_STYLES as readonly string[]).includes(input.style)) out.style = input.style;
  if (input.rhymeScheme && (PREFILL_RHYME_SCHEMES as readonly string[]).includes(input.rhymeScheme)) out.rhymeScheme = input.rhymeScheme;
  if (input.language && (PREFILL_LANGUAGES as readonly string[]).includes(input.language)) out.language = input.language;
  // A limerick is always 5 lines, and the page sets that itself.
  if (typeof input.lines === 'number' && Number.isFinite(input.lines) && out.rhymeScheme !== 'Limerick') {
    out.lines = sliderLines(input.lines);
  }
  return out;
}

export interface PrefillTags {
  /** utm_source, such as `mcp`. */
  source: string;
  /** utm_medium, such as `chatgpt`. */
  medium: string;
}

/**
 * The link to the filled-in form. An English poem also asks for English
 * labels (`?lang=en`, read in pages/index.vue).
 */
export function buildPrefillUrl(input: FormPrefill, tags: PrefillTags): string {
  const fields = cleanPrefill(input);
  const query = new URLSearchParams();
  if (fields.language === 'english') query.set('lang', 'en');
  query.set('utm_source', tags.source);
  query.set('utm_medium', tags.medium);

  const hash = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    hash.set(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
  }
  return `${SITE_URL}/?${query}#${PREFILL_ANCHOR}?${hash}`;
}

/** The fields in a `#poem-form?…` address, or null when the address has none. */
export function parsePrefillHash(hash: string): FormPrefill | null {
  const prefix = `#${PREFILL_ANCHOR}?`;
  if (!hash.startsWith(prefix)) return null;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(hash.slice(prefix.length));
  } catch {
    return null;
  }
  const raw: Record<string, unknown> = {};
  for (const key of TEXT_FIELDS) {
    const value = params.get(key);
    if (value !== null) raw[key] = value;
  }
  for (const key of BOOLEAN_FIELDS) {
    const value = params.get(key);
    if (value === '1' || value === '0') raw[key] = value === '1';
  }
  for (const key of ['style', 'rhymeScheme', 'language'] as const) {
    const value = params.get(key);
    if (value !== null) raw[key] = value;
  }
  const lines = params.get('lines');
  if (lines !== null && /^\d{1,3}$/.test(lines)) raw.lines = Number(lines);

  const fields = cleanPrefill(raw as FormPrefill);
  return Object.keys(fields).length ? fields : null;
}
