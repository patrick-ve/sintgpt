import { base64UrlToBytes, bytesToBase64Url } from '../../utils/poemLink';
import { SurpriseIdeasSchema, type SurpriseIdeas } from './surprise';

/**
 * "Write first, then pay" for the surprise ideas: after a poem, a visitor
 * without Gezin or Hele familie gets the 3 ideas written anyway. The page
 * shows the first one; the other two come with Gezin.
 *
 * Nothing is stored on the server (no KV writes: the Free plan has 1,000 a
 * day, and short links and poem previews need them). The 3 ideas go to the
 * browser encrypted with a key from NUXT_ACCESS_COOKIE_SECRET, and
 * `POST /api/poem/surprise-unlock` opens them for a buyer of Gezin or above.
 *
 * Safeguards:
 * - 3 per IP per 24 hours (SURPRISE_TEASER_LIMIT), on the fast model;
 * - only while payments work, and only for visitors without the feature;
 * - `NUXT_SURPRISE_TEASER=off` turns it off without a deploy.
 */
export const TEASER_TTL_SECONDS = 7 * 24 * 60 * 60;
/** 3 trimmed ideas are about 5,000 characters as a token. */
export const TEASER_TOKEN_MAX_LENGTH = 12_000;

export type SurpriseIdea = SurpriseIdeas['ideas'][number];

/** A hidden idea as the length of each part, for the blurred shape. */
export interface IdeaShape {
  title: number;
  steps: number;
  materials: number;
}

export interface SurpriseTeaser {
  /** The idea the visitor reads before payment. */
  idea: SurpriseIdea;
  hidden: IdeaShape[];
  /** All 3 ideas, encrypted. */
  locked: string;
  expiresAt: number;
}

export function teaserEnabled(setting: unknown): boolean {
  return String(setting ?? '').trim().toLowerCase() !== 'off';
}

async function teaserKey(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`surprise-teaser:${secret}`));
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** The ideas as a token only the server can open: `v1.<iv>.<AES-GCM text>`. */
export async function sealIdeas(ideas: SurpriseIdea[], secret: string, now = Date.now()): Promise<{ locked: string; expiresAt: number }> {
  const expiresAt = now + TEASER_TTL_SECONDS * 1000;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const text = new TextEncoder().encode(JSON.stringify({ ideas, exp: expiresAt }));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await teaserKey(secret), text);
  return { locked: `v1.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(sealed))}`, expiresAt };
}

/** The ideas of a token, or why not: changed or not ours (`invalid`), or too old. */
export async function openIdeas(locked: string, secret: string, now = Date.now()): Promise<SurpriseIdea[] | 'invalid' | 'expired'> {
  const [version, iv, sealed, ...rest] = locked.split('.');
  if (version !== 'v1' || !iv || !sealed || rest.length || locked.length > TEASER_TOKEN_MAX_LENGTH) return 'invalid';
  try {
    const text = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64UrlToBytes(iv) as BufferSource },
      await teaserKey(secret),
      base64UrlToBytes(sealed) as BufferSource,
    );
    const { ideas, exp } = JSON.parse(new TextDecoder().decode(text)) as { ideas?: unknown; exp?: unknown };
    const parsed = SurpriseIdeasSchema.safeParse({ ideas });
    if (!parsed.success || typeof exp !== 'number') return 'invalid';
    return now < exp ? parsed.data.ideas : 'expired';
  } catch {
    return 'invalid';
  }
}

/** What the browser gets before payment: the first idea and the shape of the others. */
export async function surpriseTeaser(ideas: SurpriseIdea[], secret: string, now = Date.now()): Promise<SurpriseTeaser> {
  const [idea, ...others] = ideas;
  return {
    idea: idea!,
    hidden: others.map(other => ({ title: other.title.length, steps: other.steps.length, materials: other.materials.length })),
    ...(await sealIdeas(ideas, secret, now)),
  };
}
