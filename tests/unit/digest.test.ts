import { describe, expect, it, vi } from 'vitest';
import {
  checkDigest,
  digestEventsQuery,
  digestMessage,
  digestSeasonQuery,
  digestWeekQuery,
  digestWindow,
  lastDigestWindow,
  type DigestData,
} from '../../server/utils/digest';
import { SERVER_EVENTS, CLIENT_EVENTS } from '../../utils/analyticsEvents';

const at = (iso: string) => Date.parse(iso);
const iso = (seconds: number) => new Date(seconds * 1000).toISOString();

describe('digest window', () => {
  it('covers the 3 hours before 12:00, 15:00, 18:00, 21:00 and 00:00 Dutch time', () => {
    // 12:10 in the Netherlands (winter: UTC+1).
    const w = digestWindow(at('2026-12-04T11:10:00Z'))!;
    expect(iso(w.from)).toBe('2026-12-04T08:00:00.000Z');
    expect(iso(w.to)).toBe('2026-12-04T11:00:00.000Z');
    const midnight = digestWindow(at('2026-12-04T23:15:00Z'))!;
    expect(iso(midnight.from)).toBe('2026-12-04T20:00:00.000Z');
    expect(iso(midnight.to)).toBe('2026-12-04T23:00:00.000Z');
  });

  it('covers the night in the 09:00 update', () => {
    const w = digestWindow(at('2026-12-04T08:10:00Z'))!;
    expect(iso(w.from)).toBe('2026-12-03T23:00:00.000Z');
    expect(iso(w.to)).toBe('2026-12-04T08:00:00.000Z');
  });

  it('sends only on the run at 10 past a digest hour', () => {
    expect(digestWindow(at('2026-12-04T11:00:00Z'))).toBeNull();
    expect(digestWindow(at('2026-12-04T11:20:00Z'))).toBeNull();
    expect(digestWindow(at('2026-12-04T12:10:00Z'))).toBeNull(); // 13:10
    expect(digestWindow(at('2026-12-04T03:10:00Z'))).toBeNull(); // 04:10, in the night
  });

  it('follows summer time', () => {
    const w = digestWindow(at('2026-06-01T10:10:00Z'))!; // 12:10 in summer (UTC+2)
    expect(iso(w.to)).toBe('2026-06-01T10:00:00.000Z');
  });

  it('finds the last period at any minute (for the local script)', () => {
    const w = lastDigestWindow(at('2026-12-04T13:47:00Z')); // 14:47
    expect(iso(w.to)).toBe('2026-12-04T11:00:00.000Z');
  });
});

describe('digest queries', () => {
  const window = { from: 1000, to: 11800 };

  it('ask Analytics Engine for the period, the week before and the season', () => {
    expect(digestEventsQuery(window)).toContain('toDateTime(1000)');
    const week = digestWeekQuery(window);
    expect(week).toContain(`toDateTime(${1000 - 7 * 86400})`);
    expect(week).toContain("blob9 = 'payment.succeeded'");
    expect(digestSeasonQuery({ from: at('2026-12-04T08:00:00Z') / 1000, to: at('2026-12-04T11:00:00Z') / 1000 }))
      .toContain(`toDateTime(${at('2026-09-01T00:00:00Z') / 1000})`);
  });

  it('name only known events', () => {
    const known = [...SERVER_EVENTS, ...CLIENT_EVENTS] as string[];
    for (const name of ['Generate poem', 'Regenerate poem', 'Poem preview', 'Poem generation failed', 'Poem stream failed',
      'Rate poem', 'Payment webhook', 'Show payment modal', 'Proceed to payment', 'Poem unlocked', 'Page view', 'Open shared poem']) {
      expect(known).toContain(name);
    }
  });
});

describe('digest message', () => {
  const window = { from: at('2026-12-04T08:00:00Z') / 1000, to: at('2026-12-04T11:00:00Z') / 1000 };
  const row = (event: string, n: number, extra: Partial<DigestData['events'][number]> = {}) =>
    ({ event, detail: '', tier: '', n, value: 0, cost: 0, seconds: 0, ...extra });

  const data: DigestData = {
    events: [
      row('Generate poem', 10, { cost: 0.7, seconds: 600 }),
      row('Regenerate poem', 2, { cost: 0.14 }),
      row('Poem preview', 4, { cost: 0.28 }),
      row('Poem stream failed', 1, { detail: 'network' }),
      row('Rate poem', 3, { detail: 'up:grappig' }),
      row('Rate poem', 1, { detail: 'down:roast' }),
      row('Payment webhook', 2, { detail: 'payment.succeeded', tier: 'gezin', value: 7.98 }),
      row('Payment webhook', 1, { detail: 'payment.succeeded', tier: 'een', value: 1.99 }),
      row('Show payment modal', 5, { detail: 'preview' }),
      row('Show payment modal', 3, { detail: 'submit' }),
      row('Proceed to payment', 4, { detail: 'gezin' }),
      row('Poem unlocked', 2, { detail: 'new' }),
      row('Page view', 50, { detail: 'www.google.com' }),
      row('Page view', 10, { detail: 'chatgpt.com' }),
      row('Page view', 4, { detail: 'checkout.dodopayments.com' }),
      row('Page view', 80),
      row('Open shared poem', 6),
      row('Client error', 2, { detail: 'chunk:TypeError' }),
    ],
    traffic: [
      { country: 'NL', campaign: '', n: 120 },
      { country: 'BE', campaign: 'ams-roast1', n: 9 },
      { country: '', campaign: '', n: 15 },
    ],
    week: [{ event: 'Generate poem', n: 5, value: 0 }, { event: 'Page view', n: 70, value: 0 }, { event: 'Payment webhook', n: 1, value: 3.99 }],
    season: [{ detail: 'payment.succeeded', n: 30, value: 120 }, { detail: 'refund.succeeded', n: 1, value: 3.99 }],
    balance: 22.4,
  };

  it('puts poems, revenue, traffic, errors and credit in one message', () => {
    expect(digestMessage(data, window).split('\n')).toEqual([
      '📊 SintGPT 09:00–12:00',
      '',
      '✍️ Poems: 10 new · 2 rewrites · 4 previews (a week earlier: 5)',
      '   1 failed · $1.12 AI cost · 60 s per new poem · 👍 3 👎 1',
      '',
      '💶 Revenue: €9,97 from 3 payments (Gezin 2, 1 gedicht 1) (a week earlier: €3,99)',
      '   8 payment windows → 4 checkouts → 3 paid',
      '   Previews: 4 → 5 windows → 2 read in full',
      '   Season: €116,01',
      '',
      '👀 Traffic: 144 page views (a week earlier: 70) · 6 readers of shared poems',
      '   From: google.com 50, chatgpt.com 10',
      '   Campaigns: ams-roast1 9',
      '   Countries: NL 120, ?? 15, BE 9',
      '',
      '❌ Errors: Client error 2, Poem stream failed 1',
      '',
      '🔋 AI Gateway credit: $22.40, about 2.5 days at the cost rate of this period',
    ]);
  });

  it('leaves out the comparison, errors and credit when there are none', () => {
    const text = digestMessage({ events: [], traffic: [], week: [], season: [] }, window);
    expect(text).not.toContain('a week earlier');
    expect(text).not.toContain('Errors');
    expect(text).not.toContain('credit');
    expect(text).toContain('💶 Revenue: €0,00 from 0 payments');
  });
});

describe('digest check', () => {
  it('sends nothing outside the digest run', async () => {
    const fetcher = vi.fn();
    expect(await checkDigest({ analyticsToken: 'cf', telegramBotToken: 'b', telegramChatId: '1' }, at('2026-12-04T11:30:00Z'), fetcher)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('runs 4 queries and sends one message, also when the credit cannot be read', async () => {
    const fetcher = vi.fn(async (url: string) => new Response(url.includes('analytics_engine') ? '{"data":[]}' : '{"ok":true}'));
    const text = await checkDigest({
      analyticsToken: 'cf', telegramBotToken: 'b', telegramChatId: '1',
      getBalance: async () => { throw new Error('gateway down'); },
    }, at('2026-12-04T11:10:00Z'), fetcher as never);
    expect(text).toContain('📊 SintGPT 09:00–12:00');
    expect(fetcher).toHaveBeenCalledTimes(5);
  });
});
