// Alerts to Telegram. Every 10 minutes a Cron Trigger (server/plugins/alerts.ts)
// asks Workers Analytics Engine for error and payment events in a closed
// window, and sends one message when it finds any. Analytics Engine holds no
// personal data, so neither does the message: event names, fixed details,
// tiers and counts.
//
// The Workers Free plan has no Tail Workers, so this reads the events that the
// app already writes instead of the Worker's own trace.

import { dutchHour } from '../../utils/dutchDay';

/** Something went wrong: on the server, in the browser, or at Dodo. */
export const ALERT_ERROR_EVENTS = [
  'Server error',
  'Client error',
  'Poem generation failed',
  'Surprise ideas failed',
  'Payments unavailable',
  'Poem stream failed',
  'PDF failed',
  'Contact failed',
  'Survey failed',
] as const;

/** Money and access, worth knowing as it happens. */
export const ALERT_MONEY_EVENTS = ['Payment webhook', 'Gift claimed'] as const;

/** A webhook that only says a payment is on its way; payment.succeeded follows. */
const QUIET_WEBHOOKS = ['payment.processing'];

/** Minutes per check; keep in line with ALERT_CRON. */
export const ALERT_WINDOW_MINUTES = 10;
export const ALERT_CRON = '*/10 * * * *';
/** Analytics Engine needs a moment to make a write queryable. */
export const ALERT_LAG_MINUTES = 5;

export const ALERT_ACCOUNT_ID = '8b2893f2640b94617462d93951ec6c4c';
export const DATASET = 'sintgpt_events';

export interface AlertWindow {
  /** Unix seconds, inclusive. */
  from: number;
  /** Unix seconds, exclusive. */
  to: number;
}

/**
 * The window a check at `now` covers: the last full 10 minutes that ended at
 * least ALERT_LAG_MINUTES ago. Checks every 10 minutes cover every minute
 * once, also when a run starts a few seconds late.
 */
export function alertWindow(now: number, minutes = ALERT_WINDOW_MINUTES, lag = ALERT_LAG_MINUTES): AlertWindow {
  const step = minutes * 60;
  const to = Math.floor((now / 1000 - lag * 60) / step) * step;
  return { from: to - step, to };
}

export const sqlList = (items: readonly string[]) => items.map(item => `'${item}'`).join(', ');

export function alertQuery({ from, to }: AlertWindow): string {
  return `SELECT blob1 AS event, blob9 AS detail, blob17 AS tier,
  SUM(_sample_interval) AS n, SUM(_sample_interval * double5) AS amount
FROM ${DATASET}
WHERE timestamp >= toDateTime(${Math.floor(from)}) AND timestamp < toDateTime(${Math.floor(to)})
  AND (blob1 IN (${sqlList(ALERT_ERROR_EVENTS)})
    OR (blob1 IN (${sqlList(ALERT_MONEY_EVENTS)}) AND blob9 NOT IN (${sqlList(QUIET_WEBHOOKS)})))
GROUP BY event, detail, tier
ORDER BY n DESC
FORMAT JSON`;
}

export interface AlertRow {
  event: string;
  detail: string;
  tier: string;
  n: number | string;
  amount: number | string;
}

const time = (seconds: number) =>
  new Date(seconds * 1000).toLocaleTimeString('nl-NL', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit' });

export const LOGS_URL = `https://dash.cloudflare.com/${ALERT_ACCOUNT_ID}/workers/services/view/sintgpt/production/observability/logs`;

/** Errors that cannot wait for the first update of the morning. */
export const ALERT_URGENT_EVENTS = ['Payments unavailable'] as const;

/** Quiet night (owner's choice, 4 Dec 2026): from 00:00 to 07:00 Dutch time only urgent alerts. */
export const QUIET_UNTIL_HOUR = 7;

export function isQuietNight(now: number): boolean {
  return dutchHour(now) < QUIET_UNTIL_HOUR;
}

/** The tier names as the payment window shows them. */
export const TIER_LABELS: Record<string, string> = { een: '1 gedicht', drie: '3 gedichten', gezin: 'Gezin', familie: 'Hele familie' };

/** Euros the Dutch way: €3,99. */
export const euro = (amount: number) => `€${amount.toFixed(2).replace('.', ',')}`;

const WEBHOOK_LABELS: Record<string, string> = {
  'payment.failed': 'Payment failed',
  'payment.cancelled': 'Payment cancelled',
  'refund.succeeded': 'Refund',
  'refund.failed': 'Refund failed',
};

/** One short line per kind of money event: '💶 Gezin €3,99'. */
function moneyLine(row: AlertRow): string {
  const count = Number(row.n);
  const amount = Number(row.amount);
  const each = amount > 0 ? euro(amount / Math.max(count, 1)) : '';
  const times = count > 1 ? `×${count}` : '';
  if (row.event === 'Gift claimed') {
    return ['🎁 Gift claimed', row.detail && `· ${row.detail}`, row.tier && `(${row.tier})`, times].filter(Boolean).join(' ');
  }
  if (row.detail === 'payment.succeeded') {
    return ['💶', TIER_LABELS[row.tier] ?? 'Payment', each, times].filter(Boolean).join(' ');
  }
  const warning = /refund|dispute|failed|cancel/i.test(row.detail);
  const label = WEBHOOK_LABELS[row.detail] ?? (row.detail.startsWith('dispute.') ? `Dispute (${row.detail.slice(8)})` : row.detail);
  return [warning ? '⚠️' : '💶', label, each, times].filter(Boolean).join(' ');
}

/**
 * The Telegram message for these rows, or null when there is nothing to say.
 * Money alone is a short line per sale; errors get the window and a link to
 * the logs. In the quiet night only urgent errors go out: the rest is in the
 * morning update (server/utils/digest.ts).
 */
export function alertMessage(rows: AlertRow[], window: AlertWindow, { quiet = false } = {}): string | null {
  const isError = (row: AlertRow) => (ALERT_ERROR_EVENTS as readonly string[]).includes(row.event);
  const shown = quiet ? rows.filter(row => (ALERT_URGENT_EVENTS as readonly string[]).includes(row.event)) : rows;
  if (!shown.length) return null;
  const errors = shown.filter(isError);
  const money = shown.filter(row => !isError(row)).map(moneyLine);
  if (!errors.length) return money.join('\n');
  const errorLine = (row: AlertRow) => {
    const count = Number(row.n);
    return ['❌', row.event, row.detail && `· ${row.detail}`, row.tier && `(${row.tier})`, count > 1 && `×${count}`].filter(Boolean).join(' ');
  };
  return [
    `SintGPT ${time(window.from)}–${time(window.to)}`,
    ...errors.map(errorLine),
    ...money,
    '',
    `Logs: ${LOGS_URL}`,
  ].join('\n');
}

export interface AlertConfig {
  analyticsToken?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
}

/** Reads the window from Analytics Engine and sends a message if needed. */
export async function checkAlerts(config: AlertConfig, now = Date.now(), fetcher: typeof fetch = fetch): Promise<string | null> {
  const { analyticsToken, telegramBotToken, telegramChatId } = config;
  if (!analyticsToken || !telegramBotToken || !telegramChatId) return null;

  const window = alertWindow(now);
  const data = await queryAnalytics<AlertRow>(analyticsToken, alertQuery(window), fetcher);

  const text = alertMessage(data, window, { quiet: isQuietNight(now) });
  if (!text) return null;
  await sendTelegram({ telegramBotToken, telegramChatId }, text, fetcher);
  return text;
}

/** One Analytics Engine SQL query (ending in FORMAT JSON); the rows it returns. */
export async function queryAnalytics<T>(token: string, sql: string, fetcher: typeof fetch = fetch): Promise<T[]> {
  const res = await fetcher(`https://api.cloudflare.com/client/v4/accounts/${ALERT_ACCOUNT_ID}/analytics_engine/sql`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: sql,
  });
  if (!res.ok) throw new Error(`Analytics Engine query failed: ${res.status}`);
  return ((await res.json()) as { data: T[] }).data;
}

// Silent outage (4 Dec 2026): poems can stop without an error event, for
// example when the AI Gateway credit is used up (2 Dec 2026). Visitors still
// start the form, but no poem finishes. A backtest over 14 days found 1 hit
// at 5 form starts in 45 minutes: the real outage of 2 December.
export const OUTAGE_MINUTES = 45;
export const OUTAGE_MIN_FORM_STARTS = 5;
/** Events of a finished poem (COUNTED_EVENTS of the poem counter). */
export const FINISHED_POEM_EVENTS = ['Generate poem', 'Regenerate poem', 'Poem preview'] as const;
const BUCKET_SECONDS = 300;

/** The 45 minutes a check at `now` covers, and the 45 minutes of the check before it. */
export function outageWindows(now: number, lag = ALERT_LAG_MINUTES) {
  const to = Math.floor((now / 1000 - lag * 60) / BUCKET_SECONDS) * BUCKET_SECONDS;
  const span = OUTAGE_MINUTES * 60;
  const step = ALERT_WINDOW_MINUTES * 60;
  return { current: { from: to - span, to }, previous: { from: to - step - span, to: to - step } };
}

export function outageQuery(now: number): string {
  const { current, previous } = outageWindows(now);
  return `SELECT toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL '5' MINUTE)) AS t, blob1 AS event,
  SUM(_sample_interval) AS n
FROM ${DATASET}
WHERE timestamp >= toDateTime(${previous.from}) AND timestamp < toDateTime(${current.to})
  AND blob1 IN ('Form started', ${sqlList(FINISHED_POEM_EVENTS)})
GROUP BY t, event
FORMAT JSON`;
}

export interface OutageRow { t: number | string; event: string; n: number | string }

/** Form starts and finished poems in a window. */
function outageCounts(rows: OutageRow[], { from, to }: AlertWindow) {
  let starts = 0;
  let poems = 0;
  for (const row of rows) {
    const t = Number(row.t);
    if (t < from || t >= to) continue;
    if (row.event === 'Form started') starts += Number(row.n);
    else poems += Number(row.n);
  }
  return { starts, poems, down: starts >= OUTAGE_MIN_FORM_STARTS && poems === 0 };
}

/**
 * The outage message, or null. It goes out when the outage starts, then on the
 * first check of each hour while it lasts. Also in the quiet night: it is urgent.
 */
export function outageMessage(rows: OutageRow[], now: number): string | null {
  const windows = outageWindows(now);
  const current = outageCounts(rows, windows.current);
  if (!current.down) return null;
  const started = !outageCounts(rows, windows.previous).down;
  if (!started && new Date(now).getUTCMinutes() >= ALERT_WINDOW_MINUTES) return null;
  return [
    `🚨 SintGPT: no poem finished in the last ${OUTAGE_MINUTES} minutes (until ${time(windows.current.to)}), but visitors started the form ${Math.round(current.starts)} times.`,
    'Check the AI Gateway credit (Vercel: AI Gateway → Credits) and the logs.',
    started ? 'This message repeats every hour while it lasts.' : 'Still no poems: this repeats every hour.',
    '',
    `Logs: ${LOGS_URL}`,
  ].join('\n');
}

/** Reads the last 55 minutes and sends the outage message if needed. */
export async function checkOutage(config: AlertConfig, now = Date.now(), fetcher: typeof fetch = fetch): Promise<string | null> {
  const { analyticsToken, telegramBotToken, telegramChatId } = config;
  if (!analyticsToken || !telegramBotToken || !telegramChatId) return null;
  const rows = await queryAnalytics<OutageRow>(analyticsToken, outageQuery(now), fetcher);
  const text = outageMessage(rows, now);
  if (!text) return null;
  await sendTelegram({ telegramBotToken, telegramChatId }, text, fetcher);
  return text;
}

export async function sendTelegram(
  { telegramBotToken, telegramChatId }: Required<Pick<AlertConfig, 'telegramBotToken' | 'telegramChatId'>>,
  text: string,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const res = await fetcher(`https://api.telegram.org/bot${telegramBotToken}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: telegramChatId, text, disable_web_page_preview: true }),
  });
  // Never the URL in the error: it holds the bot token.
  if (!res.ok) throw new Error(`Telegram refused the message: ${res.status}`);
}
