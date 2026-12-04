// Low credit on the AI Gateway: every poem stops when the credit is used up
// (2 December 2026, #46). The alert cron (server/plugins/alerts.ts) reads the
// balance every 10 minutes and sends a Telegram message when it is below
// NUXT_GATEWAY_CREDIT_ALERT dollars (default CREDIT_ALERT_DEFAULT_USD):
// once an hour, and on every check when less than a quarter of it is left.
// From 00:00 to 07:00 Dutch time only the urgent one goes out (quiet night).
// No state is kept: the hour comes from the time of the check.
// The level was $20 until 4 Dec 2026; the owner lowered it to $7.50.

import { createGateway } from 'ai';
import { isQuietNight, sendTelegram } from './alerts';

export const CREDIT_ALERT_DEFAULT_USD = 7.5;

/** The alert level in dollars; the default for an empty or wrong setting. */
export function creditAlertThreshold(setting: unknown): number {
  const value = Number(String(setting ?? '').trim());
  return String(setting ?? '').trim() !== '' && Number.isFinite(value) && value > 0 ? value : CREDIT_ALERT_DEFAULT_USD;
}

/** Whether a check at `now` sends a message for this balance. */
export function shouldAlertCredit(balance: number, threshold: number, now: number): boolean {
  if (!Number.isFinite(balance) || balance >= threshold) return false;
  if (balance < threshold / 4) return true;
  if (isQuietNight(now)) return false;
  // The cron runs at :00, :10, ...: the first check of each hour.
  return new Date(now).getUTCMinutes() < 10;
}

export function creditAlertMessage(balance: number, threshold: number): string {
  const urgent = balance < threshold / 4;
  return [
    `${urgent ? '🚨' : '⚠️'} SintGPT: AI Gateway credit is $${balance.toFixed(2)} (alert below $${threshold.toFixed(2)}).`,
    'At $0 every poem fails. Top up in Vercel: AI Gateway → Credits.',
    urgent ? 'This message repeats every 10 minutes.' : 'This message repeats every hour while the credit is low.',
  ].join('\n');
}

export interface CreditAlertConfig {
  apiKey?: string;
  threshold?: unknown;
  telegramBotToken?: string;
  telegramChatId?: string;
}

/** The AI Gateway balance in dollars (also for the 3-hourly update). */
export async function readCreditBalance(apiKey: string): Promise<number> {
  return Number((await createGateway({ apiKey }).getCredits()).balance);
}

/** Reads the balance and sends a message if needed. Returns the message or null. */
export async function checkGatewayCredit(
  config: CreditAlertConfig,
  now = Date.now(),
  getBalance: (apiKey: string) => Promise<number> = readCreditBalance,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  const { apiKey, telegramBotToken, telegramChatId } = config;
  if (!apiKey || !telegramBotToken || !telegramChatId) return null;
  const threshold = creditAlertThreshold(config.threshold);
  const balance = await getBalance(apiKey);
  if (!shouldAlertCredit(balance, threshold, now)) return null;
  const text = creditAlertMessage(balance, threshold);
  await sendTelegram({ telegramBotToken, telegramChatId }, text, fetcher);
  return text;
}
