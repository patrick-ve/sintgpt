import { describe, expect, it } from 'vitest';
import { applyRateLimit, SURPRISE_TEASER_LIMIT } from '../../server/utils/rateLimit';
import {
  openIdeas,
  sealIdeas,
  surpriseTeaser,
  TEASER_TOKEN_MAX_LENGTH,
  TEASER_TTL_SECONDS,
  teaserEnabled,
  type SurpriseIdea,
} from '../../server/utils/surpriseTeaser';

const SECRET = 'test-secret';
const NOW = Date.parse('2026-12-03T12:00:00Z');

const IDEAS: SurpriseIdea[] = [
  { title: 'Een reuzenkoffiebeker', materials: 'karton, bruine verf, watten', steps: 'Rol het karton tot een beker. Verf hem bruin. Leg het cadeau onder de watten.' },
  { title: 'De racefiets van wc-rollen', materials: 'wc-rollen, ijzerdraad, plakband', steps: 'Buig twee wielen van ijzerdraad. Plak de rollen als frame. Hang het cadeau aan het stuur.' },
  { title: 'Een gouden laptop', materials: 'schoenendoos, goudverf', steps: 'Knip de doos open als een laptop en verf hem goud.' },
];

describe('surprise teaser', () => {
  it('gives the first idea and only the shape of the others', async () => {
    const teaser = await surpriseTeaser(IDEAS, SECRET, NOW);
    expect(teaser.idea).toEqual(IDEAS[0]);
    expect(teaser.hidden).toEqual([
      { title: IDEAS[1]!.title.length, steps: IDEAS[1]!.steps.length, materials: IDEAS[1]!.materials.length },
      { title: IDEAS[2]!.title.length, steps: IDEAS[2]!.steps.length, materials: IDEAS[2]!.materials.length },
    ]);
    expect(teaser.expiresAt).toBe(NOW + TEASER_TTL_SECONDS * 1000);
    // Nothing of the hidden ideas is readable in what the browser gets.
    const sent = JSON.stringify(teaser);
    expect(sent).not.toContain('racefiets');
    expect(sent).not.toContain('gouden');
    expect(sent).not.toContain(btoa('racefiets').replace(/=+$/, ''));
  });

  it('opens its own token with all 3 ideas', async () => {
    const { locked } = await sealIdeas(IDEAS, SECRET, NOW);
    expect(await openIdeas(locked, SECRET, NOW + 60_000)).toEqual(IDEAS);
  });

  it('gives a new token for the same ideas each time', async () => {
    const first = await sealIdeas(IDEAS, SECRET, NOW);
    const second = await sealIdeas(IDEAS, SECRET, NOW);
    expect(first.locked).not.toBe(second.locked);
  });

  it('refuses a token that is too old', async () => {
    const { locked, expiresAt } = await sealIdeas(IDEAS, SECRET, NOW);
    expect(await openIdeas(locked, SECRET, expiresAt - 1)).toEqual(IDEAS);
    expect(await openIdeas(locked, SECRET, expiresAt)).toBe('expired');
  });

  it('refuses a changed token, another secret and other text', async () => {
    const { locked } = await sealIdeas(IDEAS, SECRET, NOW);
    const [version, iv, sealed] = locked.split('.');
    const changed = `${version}.${iv}.${sealed!.slice(0, -4)}${sealed!.endsWith('AAAA') ? 'BBBB' : 'AAAA'}`;
    expect(await openIdeas(changed, SECRET, NOW)).toBe('invalid');
    expect(await openIdeas(locked, 'another-secret', NOW)).toBe('invalid');
    expect(await openIdeas(`v2.${iv}.${sealed}`, SECRET, NOW)).toBe('invalid');
    expect(await openIdeas(`${locked}.extra`, SECRET, NOW)).toBe('invalid');
    expect(await openIdeas('not a token', SECRET, NOW)).toBe('invalid');
    expect(await openIdeas('', SECRET, NOW)).toBe('invalid');
    expect(await openIdeas(`v1.${'A'.repeat(TEASER_TOKEN_MAX_LENGTH)}.AAAA`, SECRET, NOW)).toBe('invalid');
  });

  it('refuses a token of ours that does not hold 3 ideas', async () => {
    const { locked } = await sealIdeas(IDEAS.slice(0, 2), SECRET, NOW);
    expect(await openIdeas(locked, SECRET, NOW)).toBe('invalid');
  });

  it('fits the longest ideas the page shows in one token', async () => {
    const longest = IDEAS.map(() => ({ title: 'é'.repeat(100), materials: 'é'.repeat(300), steps: 'é'.repeat(600) }));
    const { locked } = await sealIdeas(longest, SECRET, NOW);
    expect(locked.length).toBeLessThan(TEASER_TOKEN_MAX_LENGTH);
    expect(await openIdeas(locked, SECRET, NOW)).toEqual(longest);
  });

  it('is on unless the setting says off', () => {
    expect(teaserEnabled('')).toBe(true);
    expect(teaserEnabled(undefined)).toBe(true);
    expect(teaserEnabled(' OFF ')).toBe(false);
  });

  it('allows 3 a day per IP', () => {
    let entry;
    let now = NOW;
    for (let i = 0; i < 3; i++) {
      const result = applyRateLimit(entry, now, SURPRISE_TEASER_LIMIT);
      expect(result.verdict).toEqual({ ok: true });
      entry = result.entry;
      now += 11_000;
    }
    expect(applyRateLimit(entry, now, SURPRISE_TEASER_LIMIT).verdict).toMatchObject({ ok: false, reason: 'limit' });
  });
});
