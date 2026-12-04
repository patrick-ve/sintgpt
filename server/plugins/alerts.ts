import { consola } from 'consola';
import { ALERT_CRON, checkAlerts, checkOutage } from '../utils/alerts';
import { checkDigest } from '../utils/digest';
import { checkGatewayCredit, readCreditBalance } from '../utils/gatewayCredit';

interface AlertEnv {
  NUXT_CLOUDFLARE_ANALYTICS_TOKEN?: string;
  NUXT_TELEGRAM_BOT_TOKEN?: string;
  NUXT_TELEGRAM_CHAT_ID?: string;
  NUXT_AI_GATEWAY_API_KEY?: string;
  NUXT_GATEWAY_CREDIT_ALERT?: string;
}

// The Cron Trigger in nuxt.config.ts (`triggers.crons`) runs this every 10
// minutes on Cloudflare. Without the Telegram secrets it does nothing. The
// checks are independent: one failing does not stop the others.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ controller, env }) => {
    if (controller.cron !== ALERT_CRON) return;
    const secrets = env as AlertEnv;
    const now = controller.scheduledTime;
    const telegram = { telegramBotToken: secrets.NUXT_TELEGRAM_BOT_TOKEN, telegramChatId: secrets.NUXT_TELEGRAM_CHAT_ID };
    const analytics = { analyticsToken: secrets.NUXT_CLOUDFLARE_ANALYTICS_TOKEN, ...telegram };
    const apiKey = secrets.NUXT_AI_GATEWAY_API_KEY;
    const run = (name: string, check: Promise<string | null>) => check
      .then((sent) => { if (sent) consola.info(`${name} sent`); })
      .catch((error) => { consola.error(`${name} check failed:`, (error as Error).message); });
    await Promise.all([
      run('Alert', checkAlerts(analytics, now)),
      run('Outage alert', checkOutage(analytics, now)),
      run('Credit alert', checkGatewayCredit({ apiKey, threshold: secrets.NUXT_GATEWAY_CREDIT_ALERT, ...telegram }, now)),
      run('Digest', checkDigest({ ...analytics, getBalance: apiKey ? () => readCreditBalance(apiKey) : undefined }, now)),
    ]);
  });
});
