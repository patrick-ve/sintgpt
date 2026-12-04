import { describe, expect, it, vi } from 'vitest';
import {
  CREDIT_ALERT_DEFAULT_USD,
  checkGatewayCredit,
  creditAlertMessage,
  creditAlertThreshold,
  shouldAlertCredit,
} from '../../server/utils/gatewayCredit';

const ON_THE_HOUR = Date.parse('2026-12-03T18:00:00Z');
const TEN_PAST = Date.parse('2026-12-03T18:10:00Z');

describe('creditAlertThreshold', () => {
  it('reads dollars and falls back to the default', () => {
    expect(creditAlertThreshold('35')).toBe(35);
    expect(creditAlertThreshold(' 7.5 ')).toBe(7.5);
    for (const setting of [undefined, '', 'abc', '0', '-5']) {
      expect(creditAlertThreshold(setting)).toBe(CREDIT_ALERT_DEFAULT_USD);
    }
  });
});

describe('shouldAlertCredit', () => {
  it('stays quiet at or above the threshold', () => {
    expect(shouldAlertCredit(20, 20, ON_THE_HOUR)).toBe(false);
    expect(shouldAlertCredit(Number.NaN, 20, ON_THE_HOUR)).toBe(false);
  });

  it('sends once an hour below the threshold', () => {
    expect(shouldAlertCredit(12, 20, ON_THE_HOUR)).toBe(true);
    expect(shouldAlertCredit(12, 20, TEN_PAST)).toBe(false);
  });

  it('sends on every check below a quarter of the threshold', () => {
    expect(shouldAlertCredit(4.99, 20, TEN_PAST)).toBe(true);
    expect(shouldAlertCredit(0, 20, TEN_PAST)).toBe(true);
  });

  it('alerts below $7.50 by default', () => {
    expect(CREDIT_ALERT_DEFAULT_USD).toBe(7.5);
    expect(shouldAlertCredit(7.49, CREDIT_ALERT_DEFAULT_USD, ON_THE_HOUR)).toBe(true);
    expect(shouldAlertCredit(7.5, CREDIT_ALERT_DEFAULT_USD, ON_THE_HOUR)).toBe(false);
  });

  it('sends only the urgent alert in the quiet night (00:00 to 07:00 Dutch time)', () => {
    const threeAm = Date.parse('2026-12-04T02:00:00Z'); // 03:00 in the Netherlands
    expect(shouldAlertCredit(5, 7.5, threeAm)).toBe(false);
    expect(shouldAlertCredit(1.5, 7.5, threeAm)).toBe(true);
    expect(shouldAlertCredit(5, 7.5, Date.parse('2026-12-04T06:00:00Z'))).toBe(true); // 07:00
  });
});

describe('checkGatewayCredit', () => {
  const config = { apiKey: 'key', telegramBotToken: 'bot', telegramChatId: 'chat' };

  it('sends the balance to Telegram when it is low', async () => {
    const fetcher = vi.fn(async () => new Response('{}', { status: 200 }));
    const text = await checkGatewayCredit(config, ON_THE_HOUR, async () => 3.456, fetcher as unknown as typeof fetch);
    expect(text).toBe(creditAlertMessage(3.456, 7.5));
    expect(text).toContain('alert below $7.50');
    expect(text).toContain('$3.46');
    expect(text).not.toContain('key');
    expect(fetcher).toHaveBeenCalledOnce();
    const body = JSON.parse((fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ chat_id: 'chat', text });
  });

  it('does nothing without the key or Telegram, or with enough credit', async () => {
    const getBalance = vi.fn(async () => 100);
    const fetcher = vi.fn();
    expect(await checkGatewayCredit({ ...config, apiKey: '' }, ON_THE_HOUR, getBalance, fetcher)).toBeNull();
    expect(await checkGatewayCredit({ ...config, telegramChatId: '' }, ON_THE_HOUR, getBalance, fetcher)).toBeNull();
    expect(getBalance).not.toHaveBeenCalled();
    expect(await checkGatewayCredit(config, ON_THE_HOUR, getBalance, fetcher)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('uses the threshold from the setting', async () => {
    const fetcher = vi.fn(async () => new Response('{}', { status: 200 }));
    expect(await checkGatewayCredit({ ...config, threshold: '50' }, ON_THE_HOUR, async () => 30, fetcher as unknown as typeof fetch)).toContain('alert below $50.00');
  });
});
