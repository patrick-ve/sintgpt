import { consola } from 'consola';
import { ALERT_CRON, checkAlerts } from '../utils/alerts';
import { checkGatewayCredit } from '../utils/gatewayCredit';

interface AlertEnv {
  NUXT_CLOUDFLARE_ANALYTICS_TOKEN?: string;
  NUXT_TELEGRAM_BOT_TOKEN?: string;
  NUXT_TELEGRAM_CHAT_ID?: string;
  NUXT_AI_GATEWAY_API_KEY?: string;
  NUXT_GATEWAY_CREDIT_ALERT?: string;
}

// The Cron Trigger in nuxt.config.ts (`triggers.crons`) runs this every 10
// minutes on Cloudflare. Without the Telegram secrets it does nothing. The two
// checks are independent: one failing does not stop the other.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ controller, env }) => {
    if (controller.cron !== ALERT_CRON) return;
    const secrets = env as AlertEnv;
    const telegram = { telegramBotToken: secrets.NUXT_TELEGRAM_BOT_TOKEN, telegramChatId: secrets.NUXT_TELEGRAM_CHAT_ID };
    await Promise.all([
      checkAlerts({ analyticsToken: secrets.NUXT_CLOUDFLARE_ANALYTICS_TOKEN, ...telegram }, controller.scheduledTime)
        .then((sent) => { if (sent) consola.info('Alert sent'); })
        .catch((error) => { consola.error('Alert check failed:', (error as Error).message); }),
      checkGatewayCredit({ apiKey: secrets.NUXT_AI_GATEWAY_API_KEY, threshold: secrets.NUXT_GATEWAY_CREDIT_ALERT, ...telegram }, controller.scheduledTime)
        .then((sent) => { if (sent) consola.info('Credit alert sent'); })
        .catch((error) => { consola.error('Credit check failed:', (error as Error).message); }),
    ]);
  });
});
