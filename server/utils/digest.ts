// The hourly update to Telegram (owner's choice, 4 Dec 2026; every 3 hours
// until that afternoon): poems and cost, revenue and sales, traffic, errors
// and the AI Gateway credit, in one message. It goes out after each full hour
// from 07:00 to 23:00 Dutch time, from the alert cron (server/plugins/alerts.ts)
// on its first run at least 10 minutes after the hour, so Analytics Engine has
// the last events. None goes out in the quiet night (00:00 to 07:00, see
// `isQuietNight`): the 07:00 update covers 23:00 to 07:00 and lists what the
// instant alerts held back.
//
// Like the alerts, it holds no personal data: counts, tiers, referring
// domains, campaigns and countries.

import { dutchHour, dutchTime } from '../../utils/dutchDay';
import { WEBHOOK_VALUE_SQL } from './webhookAmount';
import {
  ALERT_ERROR_EVENTS,
  DATASET,
  FINISHED_POEM_EVENTS,
  QUIET_UNTIL_HOUR,
  TIER_LABELS,
  euro,
  queryAnalytics,
  sendTelegram,
  sqlList,
} from './alerts';
import { seasonStart } from './poemCounter';

/** Dutch hours at which the update goes out: every hour from the end of the quiet night to 23:00. */
export const DIGEST_HOURS: readonly number[] = Array.from({ length: 24 - QUIET_UNTIL_HOUR }, (_, i) => QUIET_UNTIL_HOUR + i);
/** The cron runs every 10 minutes; the run at :10 sends the update. */
const DIGEST_MINUTE = 10;
const HOUR = 3600;

export interface DigestWindow {
  /** Unix seconds, inclusive. */
  from: number;
  /** Unix seconds, exclusive. */
  to: number;
}

/** The period of the last update at or before `now`, whatever the minute. */
export function lastDigestWindow(now: number): DigestWindow {
  // The Dutch offset is a whole number of hours, so a full UTC hour is a full Dutch hour.
  let to = Math.floor(now / 1000 / HOUR) * HOUR;
  while (!DIGEST_HOURS.includes(dutchHour(to * 1000))) to -= HOUR;
  // Back to the update before it: 1 hour, or the whole night before the first update of the day.
  let from = to - HOUR;
  while (!DIGEST_HOURS.includes(dutchHour(from * 1000))) from -= HOUR;
  return { from, to };
}

/** The period a cron run at `now` reports, or null when this run sends no update. */
export function digestWindow(now: number): DigestWindow | null {
  const minute = new Date(now).getUTCMinutes();
  if (minute < DIGEST_MINUTE || minute >= DIGEST_MINUTE + 10) return null;
  const window = lastDigestWindow(now);
  return now / 1000 - window.to < HOUR ? window : null;
}

const between = ({ from, to }: DigestWindow) =>
  `timestamp >= toDateTime(${Math.floor(from)}) AND timestamp < toDateTime(${Math.floor(to)})`;

/** Every event in the period, with its detail and tier. */
export function digestEventsQuery(window: DigestWindow): string {
  return `SELECT blob1 AS event, blob9 AS detail, blob17 AS tier, SUM(_sample_interval) AS n,
  SUM(_sample_interval * ${WEBHOOK_VALUE_SQL}) AS value, SUM(_sample_interval * double4) AS cost,
  SUM(_sample_interval * double7) AS seconds
FROM ${DATASET}
WHERE ${between(window)}
GROUP BY event, detail, tier
FORMAT JSON`;
}

/** Page views per country and campaign in the period. */
export function digestTrafficQuery(window: DigestWindow): string {
  return `SELECT blob4 AS country, blob12 AS campaign, SUM(_sample_interval) AS n
FROM ${DATASET}
WHERE ${between(window)} AND blob1 = 'Page view'
GROUP BY country, campaign
FORMAT JSON`;
}

const COMPARED_EVENTS = [...FINISHED_POEM_EVENTS, 'Page view', 'Payment webhook'];

/** The same hours a week earlier: poems, page views and paid euros. */
export function digestWeekQuery(window: DigestWindow): string {
  const week = 7 * 24 * HOUR;
  return `SELECT blob1 AS event, SUM(_sample_interval) AS n, SUM(_sample_interval * ${WEBHOOK_VALUE_SQL}) AS value
FROM ${DATASET}
WHERE ${between({ from: window.from - week, to: window.to - week })}
  AND blob1 IN (${sqlList(COMPARED_EVENTS)})
  AND (blob1 != 'Payment webhook' OR blob9 = 'payment.succeeded')
GROUP BY event
FORMAT JSON`;
}

/** Payments and refunds since the start of the season. */
export function digestSeasonQuery(window: DigestWindow): string {
  const start = Math.floor(seasonStart(new Date(window.to * 1000)).getTime() / 1000);
  return `SELECT blob9 AS detail, SUM(_sample_interval) AS n, SUM(_sample_interval * ${WEBHOOK_VALUE_SQL}) AS value
FROM ${DATASET}
WHERE timestamp >= toDateTime(${start}) AND timestamp < toDateTime(${Math.floor(window.to)})
  AND blob1 = 'Payment webhook' AND blob9 IN ('payment.succeeded', 'refund.succeeded')
GROUP BY detail
FORMAT JSON`;
}

type Num = number | string;
export interface DigestEventRow { event: string; detail: string; tier: string; n: Num; value: Num; cost: Num; seconds: Num }
export interface DigestTrafficRow { country: string; campaign: string; n: Num }
export interface DigestWeekRow { event: string; n: Num; value: Num }
export interface DigestSeasonRow { detail: string; n: Num; value: Num }

export interface DigestData {
  events: DigestEventRow[];
  traffic: DigestTrafficRow[];
  week: DigestWeekRow[];
  season: DigestSeasonRow[];
  /** AI Gateway credit in dollars; undefined when it could not be read. */
  balance?: number;
}

const round = (value: number) => Math.round(value);

/** "a week earlier: 12", or nothing when that period had no data at all. */
const earlier = (value: number | undefined, format: (n: number) => string = n => String(round(n))) =>
  value === undefined ? '' : ` (a week earlier: ${format(value)})`;

/** "google.com 80, chatgpt.com 12, …": the top `count` of a tally. */
function top(tally: Map<string, number>, count = 3): string {
  return [...tally].filter(([, n]) => n >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, count)
    .map(([key, n]) => `${key} ${round(n)}`).join(', ');
}

function runway(balance: number, costPerHour: number): string {
  if (costPerHour <= 0) return '';
  const hours = balance / costPerHour;
  return hours < 48 ? `, about ${round(hours)} hours at the cost rate of this period` : `, about ${(hours / 24).toFixed(1)} days at the cost rate of this period`;
}

/** The Telegram message for one period. */
export function digestMessage(data: DigestData, window: DigestWindow): string {
  const sum = (filter: (row: DigestEventRow) => boolean, field: keyof DigestEventRow = 'n') =>
    data.events.filter(filter).reduce((total, row) => total + Number(row[field]), 0);
  const count = (event: string, detail?: string | ((d: string) => boolean)) => sum(row => row.event === event
    && (detail === undefined || (typeof detail === 'function' ? detail(row.detail) : row.detail === detail)));

  const weekHasData = data.week.length > 0;
  const weekCount = (events: string[]) => weekHasData
    ? data.week.filter(row => events.includes(row.event)).reduce((total, row) => total + Number(row.n), 0)
    : undefined;
  const weekPaid = weekHasData
    ? data.week.filter(row => row.event === 'Payment webhook').reduce((total, row) => total + Number(row.value), 0)
    : undefined;

  // Poems and cost.
  const newPoems = count('Generate poem');
  const rewrites = count('Regenerate poem');
  const previews = count('Poem preview');
  const failed = count('Poem generation failed') + count('Poem stream failed');
  const cost = sum(() => true, 'cost');
  const waitSeconds = newPoems ? sum(row => row.event === 'Generate poem', 'seconds') / newPoems : 0;
  const up = count('Rate poem', d => d.startsWith('up:'));
  const down = count('Rate poem', d => d.startsWith('down:'));

  // Revenue and sales.
  const paidRows = data.events.filter(row => row.event === 'Payment webhook' && row.detail === 'payment.succeeded');
  const payments = paidRows.reduce((total, row) => total + Number(row.n), 0);
  const paid = paidRows.reduce((total, row) => total + Number(row.value), 0);
  const perTier = new Map<string, number>();
  for (const row of paidRows) {
    // Webhooks before 4 Dec 2026 have no tier.
    const label = TIER_LABELS[row.tier];
    if (label) perTier.set(label, (perTier.get(label) ?? 0) + Number(row.n));
  }
  const refunds = count('Payment webhook', 'refund.succeeded');
  const refunded = sum(row => row.event === 'Payment webhook' && row.detail === 'refund.succeeded', 'value');
  const windows = count('Show payment modal');
  const checkouts = count('Proceed to payment');
  const previewWindows = count('Show payment modal', 'preview');
  const unlocked = count('Poem unlocked', 'new');
  const seasonValue = (detail: string) => data.season.filter(row => row.detail === detail).reduce((t, row) => t + Number(row.value), 0);
  const seasonTotal = seasonValue('payment.succeeded') - seasonValue('refund.succeeded');

  // Traffic.
  const pageViews = count('Page view');
  const readers = count('Open shared poem');
  const referrers = new Map<string, number>();
  for (const row of data.events) {
    // Not our own pages, and not the way back from the checkout.
    if (row.event !== 'Page view' || !row.detail || /(^|\.)(sintgpt\.com|dodopayments\.com)$/.test(row.detail)) continue;
    const domain = row.detail.replace(/^www\./, '');
    referrers.set(domain, (referrers.get(domain) ?? 0) + Number(row.n));
  }
  const campaigns = new Map<string, number>();
  const countries = new Map<string, number>();
  for (const row of data.traffic) {
    if (row.campaign) campaigns.set(row.campaign, (campaigns.get(row.campaign) ?? 0) + Number(row.n));
    countries.set(row.country || '??', (countries.get(row.country || '??') ?? 0) + Number(row.n));
  }

  // Errors.
  const errors = new Map<string, number>();
  for (const row of data.events) {
    if ((ALERT_ERROR_EVENTS as readonly string[]).includes(row.event)) errors.set(row.event, (errors.get(row.event) ?? 0) + Number(row.n));
  }

  const hours = (window.to - window.from) / HOUR;
  const lines = [
    `📊 SintGPT ${dutchTime(new Date(window.from * 1000))}–${dutchTime(new Date(window.to * 1000))}`,
    '',
    `✍️ Poems: ${round(newPoems)} new · ${round(rewrites)} rewrites · ${round(previews)} previews${earlier(weekCount([...FINISHED_POEM_EVENTS]))}`,
    `   ${round(failed)} failed · $${cost.toFixed(2)} AI cost${newPoems ? ` · ${round(waitSeconds)} s per new poem` : ''} · 👍 ${round(up)} 👎 ${round(down)}`,
    '',
    `💶 Revenue: ${euro(paid)} from ${round(payments)} payments${perTier.size ? ` (${top(perTier, 4)})` : ''}${earlier(weekPaid, euro)}`,
    ...(refunds ? [`   ⚠️ ${round(refunds)} refunds, ${euro(refunded)}`] : []),
    `   ${round(windows)} payment windows → ${round(checkouts)} checkouts → ${round(payments)} paid`,
    `   Previews: ${round(previews)} → ${round(previewWindows)} windows → ${round(unlocked)} read in full`,
    `   Season: ${euro(seasonTotal)}`,
    '',
    `👀 Traffic: ${round(pageViews)} page views${earlier(weekCount(['Page view']))} · ${round(readers)} readers of shared poems`,
    ...(referrers.size ? [`   From: ${top(referrers)}`] : []),
    ...(campaigns.size ? [`   Campaigns: ${top(campaigns)}`] : []),
    ...(countries.size ? [`   Countries: ${top(countries)}`] : []),
  ];
  if (errors.size) lines.push('', `❌ Errors: ${top(errors, 6)}`);
  if (data.balance !== undefined && Number.isFinite(data.balance)) {
    lines.push('', `🔋 AI Gateway credit: $${data.balance.toFixed(2)}${runway(data.balance, cost / hours)}`);
  }
  return lines.join('\n');
}

export interface DigestConfig {
  analyticsToken?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  getBalance?: () => Promise<number>;
}

/** Collects the data of one period. The credit is optional: without it the update still goes out. */
export async function digestData(token: string, window: DigestWindow, getBalance?: () => Promise<number>, fetcher: typeof fetch = fetch): Promise<DigestData> {
  const [events, traffic, week, season, balance] = await Promise.all([
    queryAnalytics<DigestEventRow>(token, digestEventsQuery(window), fetcher),
    queryAnalytics<DigestTrafficRow>(token, digestTrafficQuery(window), fetcher),
    queryAnalytics<DigestWeekRow>(token, digestWeekQuery(window), fetcher),
    queryAnalytics<DigestSeasonRow>(token, digestSeasonQuery(window), fetcher),
    getBalance ? getBalance().catch(() => undefined) : Promise.resolve(undefined),
  ]);
  return { events, traffic, week, season, balance };
}

/** Sends the update when this cron run is the one after a digest hour. */
export async function checkDigest(config: DigestConfig, now = Date.now(), fetcher: typeof fetch = fetch): Promise<string | null> {
  const { analyticsToken, telegramBotToken, telegramChatId } = config;
  if (!analyticsToken || !telegramBotToken || !telegramChatId) return null;
  const window = digestWindow(now);
  if (!window) return null;
  const text = digestMessage(await digestData(analyticsToken, window, config.getBalance, fetcher), window);
  await sendTelegram({ telegramBotToken, telegramChatId }, text, fetcher);
  return text;
}
