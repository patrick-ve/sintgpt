// Runs the checks of the Cron Trigger locally (server/utils/alerts.ts and
// server/utils/digest.ts).
//
//   npx tsx scripts/alerts-check.ts [minutes-ago] [--send]
//   npx tsx scripts/alerts-check.ts --digest [--send]
//   npx tsx scripts/alerts-check.ts --outage [minutes-ago]
//
// Without a flag it prints the alert for the 10-minute window that ended
// <minutes-ago> minutes ago (default: the window the next cron run checks).
// --digest prints the 3-hourly update of the last period (without the credit
// line: that needs the AI Gateway key). --outage prints the outage message if
// the rule fires at that moment. With --send it also sends the message to
// Telegram, or a test message when there is none. Reads
// CLOUDFLARE_ANALYTICS_TOKEN, TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID from the
// environment or .env.analytics.
import { analyticsCredentials } from './analyticsSql';
import {
  alertMessage,
  alertQuery,
  alertWindow,
  outageMessage,
  outageQuery,
  queryAnalytics,
  sendTelegram,
  type AlertRow,
  type OutageRow,
} from '../server/utils/alerts';
import { digestData, digestMessage, lastDigestWindow } from '../server/utils/digest';

const args = process.argv.slice(2);
const send = args.includes('--send');
const minutesAgo = Number(args.find(arg => !arg.startsWith('--')) ?? 0);
const now = Date.now() - minutesAgo * 60_000;

const { token } = analyticsCredentials();
let text: string | null;
if (args.includes('--digest')) {
  const window = lastDigestWindow(now);
  text = digestMessage(await digestData(token, window), window);
} else if (args.includes('--outage')) {
  text = outageMessage(await queryAnalytics<OutageRow>(token, outageQuery(now)), now);
  if (!text) console.log('No outage: poems finished, or fewer than 5 form starts in the last 45 minutes (or not the hour of a reminder).');
} else {
  const window = alertWindow(now);
  text = alertMessage(await queryAnalytics<AlertRow>(token, alertQuery(window)), window);
  if (!text) console.log(`Nothing to report for ${new Date(window.from * 1000).toISOString()} .. ${new Date(window.to * 1000).toISOString()}.`);
}
if (text) console.log(text);

if (send) {
  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN;
  const telegramChatId = process.env.TELEGRAM_CHAT_ID;
  if (!telegramBotToken || !telegramChatId) {
    console.error('Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID, for example in .env.analytics.');
    process.exit(1);
  }
  await sendTelegram({ telegramBotToken, telegramChatId }, text ?? 'SintGPT: test message. Alerts reach this chat.');
  console.log('Sent.');
}
