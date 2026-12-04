import { describe, expect, it, vi } from 'vitest';
import {
  ALERT_ERROR_EVENTS,
  ALERT_MONEY_EVENTS,
  alertMessage,
  alertQuery,
  alertWindow,
  checkAlerts,
  checkOutage,
  isQuietNight,
  outageMessage,
  outageQuery,
  outageWindows,
  type OutageRow,
} from '../../server/utils/alerts';
import { SERVER_EVENTS, CLIENT_EVENTS } from '../../utils/analyticsEvents';
import { cleanDetail, errorDetail, routeDetail } from '../../utils/errorDetail';
import { DETAIL_PATTERN } from '../../utils/analyticsEvents';

const at = (iso: string) => Date.parse(iso);

describe('alert window', () => {
  it('covers the last full 10 minutes that ended at least 5 minutes ago', () => {
    const w = alertWindow(at('2026-11-15T10:20:03Z'));
    expect(new Date(w.from * 1000).toISOString()).toBe('2026-11-15T10:00:00.000Z');
    expect(new Date(w.to * 1000).toISOString()).toBe('2026-11-15T10:10:00.000Z');
  });

  it('leaves no gap and no overlap between runs every 10 minutes', () => {
    const runs = ['10:00:01', '10:10:04', '10:20:00', '10:30:59'].map(t => alertWindow(at(`2026-11-15T${t}Z`)));
    for (let i = 1; i < runs.length; i++) expect(runs[i]!.from).toBe(runs[i - 1]!.to);
  });
});

describe('alert query', () => {
  it('asks only for known events in the window', () => {
    const sql = alertQuery({ from: 100, to: 700 });
    expect(sql).toContain('toDateTime(100)');
    expect(sql).toContain('toDateTime(700)');
    for (const name of [...ALERT_ERROR_EVENTS, ...ALERT_MONEY_EVENTS]) {
      expect([...SERVER_EVENTS, ...CLIENT_EVENTS] as string[]).toContain(name);
      expect(sql).toContain(`'${name}'`);
    }
    expect(sql).toContain("'payment.processing'");
  });
});

describe('alert message', () => {
  const window = { from: at('2026-11-14T21:20:00Z') / 1000, to: at('2026-11-14T21:30:00Z') / 1000 };

  it('says nothing when nothing happened', () => {
    expect(alertMessage([], window)).toBeNull();
  });

  it('lists errors first, with counts and a link to the logs', () => {
    const text = alertMessage([
      { event: 'Payment webhook', detail: 'payment.succeeded', tier: 'gezin', n: '1', amount: 3.99 },
      { event: 'PDF failed', detail: 'pakjesavond', tier: 'familie', n: '3', amount: 0 },
    ], window)!;
    expect(text.split('\n')).toEqual([
      'SintGPT 22:20–22:30',
      '❌ PDF failed · pakjesavond (familie) ×3',
      '💶 Gezin €3,99',
      '',
      expect.stringMatching(/^Logs: https:\/\/dash\.cloudflare\.com\/.+\/observability\/logs$/),
    ]);
  });

  it('gives a sale one short line, without a header or log link', () => {
    expect(alertMessage([
      { event: 'Payment webhook', detail: 'payment.succeeded', tier: 'een', n: 2, amount: 3.98 },
      { event: 'Payment webhook', detail: 'payment.succeeded', tier: '', n: 1, amount: 6.99 },
    ], window)).toBe('💶 1 gedicht €1,99 ×2\n💶 Payment €6,99');
  });

  it('marks refunds and disputes as a warning', () => {
    expect(alertMessage([{ event: 'Payment webhook', detail: 'refund.succeeded', tier: '', n: 1, amount: 6.99 }], window))
      .toBe('⚠️ Refund €6,99');
    expect(alertMessage([{ event: 'Payment webhook', detail: 'dispute.opened', tier: '', n: 1, amount: 0 }], window))
      .toBe('⚠️ Dispute (opened)');
    expect(alertMessage([{ event: 'Gift claimed', detail: 'granted', tier: 'familie', n: 1, amount: 0 }], window))
      .toBe('🎁 Gift claimed · granted (familie)');
  });

  it('sends only urgent errors in the quiet night', () => {
    const rows = [
      { event: 'Payment webhook', detail: 'payment.succeeded', tier: 'gezin', n: 1, amount: 3.99 },
      { event: 'Client error', detail: 'chunk:TypeError', tier: '', n: 1, amount: 0 },
    ];
    expect(alertMessage(rows, window, { quiet: true })).toBeNull();
    const text = alertMessage([...rows, { event: 'Payments unavailable', detail: 'live payments not enabled', tier: '', n: 1, amount: 0 }], window, { quiet: true })!;
    expect(text).toContain('❌ Payments unavailable');
    expect(text).not.toContain('Client error');
    expect(text).not.toContain('Gezin');
  });

  it('knows the quiet night in Dutch time', () => {
    expect(isQuietNight(at('2026-12-03T23:00:00Z'))).toBe(true); // 00:00
    expect(isQuietNight(at('2026-12-04T05:59:00Z'))).toBe(true); // 06:59
    expect(isQuietNight(at('2026-12-04T06:00:00Z'))).toBe(false); // 07:00
    expect(isQuietNight(at('2026-12-03T22:59:00Z'))).toBe(false); // 23:59
  });
});

describe('silent outage alert', () => {
  // A check at 20:30 UTC covers 19:40–20:25 and, for the check before, 19:30–20:15.
  const now = at('2026-12-02T20:30:00Z');
  const t = (iso: string) => at(iso) / 1000;
  const starts = (iso: string, n: number): OutageRow => ({ t: t(iso), event: 'Form started', n });
  const poem = (iso: string): OutageRow => ({ t: t(iso), event: 'Generate poem', n: 1 });

  it('covers 45 minutes and the 45 minutes of the check before', () => {
    const { current, previous } = outageWindows(now);
    expect(current).toEqual({ from: t('2026-12-02T19:40:00Z'), to: t('2026-12-02T20:25:00Z') });
    expect(previous).toEqual({ from: t('2026-12-02T19:30:00Z'), to: t('2026-12-02T20:15:00Z') });
    expect(outageQuery(now)).toContain("'Form started', 'Generate poem', 'Regenerate poem', 'Poem preview'");
  });

  it('fires when visitors start the form 5 times and no poem finishes', () => {
    const text = outageMessage([starts('2026-12-02T20:00:00Z', 3), starts('2026-12-02T20:20:00Z', 2), poem('2026-12-02T19:35:00Z')], now)!;
    expect(text).toContain('🚨 SintGPT: no poem finished in the last 45 minutes (until 21:25)');
    expect(text).toContain('started the form 5 times');
  });

  it('stays quiet with a finished poem or fewer than 5 form starts', () => {
    expect(outageMessage([starts('2026-12-02T20:00:00Z', 9), poem('2026-12-02T20:20:00Z')], now)).toBeNull();
    expect(outageMessage([starts('2026-12-02T20:00:00Z', 4)], now)).toBeNull();
  });

  it('repeats only on the first check of the hour while it lasts', () => {
    const rows = [starts('2026-12-02T19:45:00Z', 6), starts('2026-12-02T20:10:00Z', 6)];
    expect(outageMessage(rows, now)).toBeNull(); // 20:30: the check before saw it too
    expect(outageMessage([...rows, starts('2026-12-02T20:40:00Z', 1)], at('2026-12-02T21:00:00Z'))).toContain('Still no poems');
  });

  it('queries and sends one message', async () => {
    const fetcher = vi.fn(async (url: string) => new Response(url.includes('analytics_engine')
      ? JSON.stringify({ data: [starts('2026-12-02T20:20:00Z', 5)] })
      : '{"ok":true}'));
    const text = await checkOutage({ analyticsToken: 'cf', telegramBotToken: 'bot', telegramChatId: '1' }, now, fetcher as never);
    expect(text).toContain('🚨');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('alert check', () => {
  it('does nothing without its secrets', async () => {
    const fetcher = vi.fn();
    expect(await checkAlerts({ analyticsToken: 'x' }, Date.now(), fetcher as never)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('queries Analytics Engine and sends one Telegram message', async () => {
    const fetcher = vi.fn(async (url: string) => new Response(
      url.includes('analytics_engine')
        ? JSON.stringify({ data: [{ event: 'Server error', detail: '500 /api/poem/generate', tier: '', n: '2', amount: 0 }] })
        : '{"ok":true}',
    ));
    const text = await checkAlerts(
      { analyticsToken: 'cf', telegramBotToken: 'bot', telegramChatId: '42' },
      at('2026-11-15T10:20:00Z'),
      fetcher as never,
    );
    expect(text).toContain('❌ Server error · 500 /api/poem/generate ×2');
    expect(fetcher).toHaveBeenCalledTimes(2);
    const [url, init] = fetcher.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.telegram.org/botbot/sendMessage');
    expect(JSON.parse(init.body as string)).toMatchObject({ chat_id: '42', text });
  });

  it('never puts the bot token in an error', async () => {
    const fetcher = vi.fn(async (url: string) => url.includes('analytics_engine')
      ? new Response(JSON.stringify({ data: [{ event: 'PDF failed', detail: '', tier: '', n: 1, amount: 0 }] }))
      : new Response('no', { status: 401 }));
    await expect(checkAlerts({ analyticsToken: 'cf', telegramBotToken: 'secret-token', telegramChatId: '1' }, Date.now(), fetcher as never))
      .rejects.toThrow(/^Telegram refused the message: 401$/);
  });
});

describe('error detail', () => {
  it('keeps the error type and message, without quoted text', () => {
    const error = new SyntaxError('Unexpected token \'H\', "Hoi Daan, j"... is not valid JSON');
    expect(errorDetail(error)).toBe('SyntaxError: Unexpected token ... is not valid JSON');
  });

  it('shortens links and always fits the detail pattern', () => {
    const detail = errorDetail(new TypeError('Failed to fetch dynamically imported module: https://sintgpt.com/_nuxt/CWclMHw6.js (x) <y> {z}'));
    expect(detail.startsWith('TypeError: Failed to fetch dynamically imported module: url')).toBe(true);
    expect(detail.length).toBeLessThanOrEqual(60);
    expect(DETAIL_PATTERN.test(detail)).toBe(true);
    expect(DETAIL_PATTERN.test(cleanDetail('a\u0000b<script>"x"</script>'))).toBe(true);
  });

  it('describes values that are not errors', () => {
    expect(errorDetail('boom')).toBe('string: boom');
    expect(errorDetail(undefined)).toBe('undefined');
  });

  it('removes poem and payment IDs from routes', () => {
    expect(routeDetail('/g/N7Jkc_6K9d?x=1')).toBe('/g/:id');
    expect(routeDetail('/api/share/links/N7Jkc_6K9d')).toBe('/api/share/links/:id');
    expect(routeDetail('/api/poem/generate')).toBe('/api/poem/generate');
  });
});
