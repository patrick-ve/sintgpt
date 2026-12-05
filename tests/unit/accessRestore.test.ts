import { describe, expect, it } from 'vitest';
import { extractPaymentId, parseRestoreInput, PAYMENT_ID_PATTERN, restoreLink } from '../../utils/accessRestore';
import { emailCandidates, findAccessByEmail, type DodoLookup } from '../../server/utils/emailRestore';

describe('access restore input', () => {
  it('finds the payment ID in what a buyer pastes', () => {
    expect(extractPaymentId('pay_0Nt1AbCdEfGh')).toBe('pay_0Nt1AbCdEfGh');
    expect(extractPaymentId('Betalings-ID: pay_0Nt1AbCdEfGh')).toBe('pay_0Nt1AbCdEfGh');
    expect(extractPaymentId('https://sintgpt.com/?payment_id=pay_0Nt1AbCdEfGh&status=succeeded')).toBe('pay_0Nt1AbCdEfGh');
    expect(extractPaymentId('#pay_0Nt1AbCdEfGh')).toBe('pay_0Nt1AbCdEfGh');
    expect(extractPaymentId('hallo')).toBeNull();
    expect(extractPaymentId('pay_abc')).toBeNull();
  });

  it('only extracts what the server accepts', () => {
    for (const text of ['pay_0Nt1AbCdEfGh', 'ID pay_abcdef!', 'pay_ABC123xyz-rest']) {
      const id = extractPaymentId(text);
      expect(id && PAYMENT_ID_PATTERN.test(id)).toBe(true);
    }
  });

  it('reads one field as a payment ID or an e-mail address', () => {
    expect(parseRestoreInput('  Anna@Voorbeeld.nl ')).toEqual({ kind: 'email', email: 'Anna@Voorbeeld.nl' });
    expect(parseRestoreInput('pay_0Nt1AbCdEfGh')).toEqual({ kind: 'id', paymentId: 'pay_0Nt1AbCdEfGh' });
    // A receipt line with both: the ID wins.
    expect(parseRestoreInput('anna@voorbeeld.nl pay_0Nt1AbCdEfGh')).toEqual({ kind: 'id', paymentId: 'pay_0Nt1AbCdEfGh' });
    expect(parseRestoreInput('anna')).toBeNull();
    expect(parseRestoreInput('')).toBeNull();
  });

  it('puts the ID after the #, so it never reaches the server with the page', () => {
    const link = restoreLink('https://sintgpt.com', 'pay_0Nt1AbCdEfGh');
    expect(link).toBe('https://sintgpt.com/herstel#pay_0Nt1AbCdEfGh');
    expect(new URL(link).search).toBe('');
  });
});

describe('access by e-mail address', () => {
  const PRODUCTS = { een: 'pdt_een', drie: 'pdt_drie', gezin: 'pdt_gezin', familie: 'pdt_familie' };
  const NOW = Date.parse('2026-12-04T15:00:00Z');
  const payment = (product: string, created = '2026-12-03T12:00:00Z', extra: Record<string, unknown> = {}) =>
    ({ status: 'succeeded', created_at: created, product_cart: [{ product_id: product }], ...extra });

  function fakeDodo(customers: Record<string, string[]>, payments: Record<string, ReturnType<typeof payment>>) {
    const asked: string[] = [];
    const client: DodoLookup = {
      customers: {
        list: async ({ email }) => {
          asked.push(email);
          return { items: Object.keys(customers).filter(id => id.startsWith(`${email}#`)).map(id => ({ customer_id: id })) };
        },
      },
      payments: {
        list: async ({ customer_id }) => ({ items: (customers[customer_id] ?? []).map(id => ({ payment_id: id })) }),
        retrieve: async id => payments[id]!,
      },
    };
    return { client, asked };
  }

  it('tries the lowercase address first, and the typed one when it differs', () => {
    expect(emailCandidates(' Anna@Voorbeeld.NL ')).toEqual(['anna@voorbeeld.nl', 'Anna@Voorbeeld.NL']);
    expect(emailCandidates('anna@voorbeeld.nl')).toEqual(['anna@voorbeeld.nl']);
  });

  it('grants the highest tier that still runs', async () => {
    const { client, asked } = fakeDodo(
      { 'anna@voorbeeld.nl#1': ['pay_een', 'pay_gezin'] },
      { pay_een: payment('pdt_een'), pay_gezin: payment('pdt_gezin') },
    );
    const result = await findAccessByEmail(client, 'Anna@Voorbeeld.nl', PRODUCTS, NOW);
    expect(result).toMatchObject({ status: 'granted', paymentId: 'pay_gezin', tier: 'gezin' });
    expect(asked).toEqual(['anna@voorbeeld.nl', 'Anna@Voorbeeld.nl']);
  });

  it('skips refunded payments and products that are not ours', async () => {
    const { client } = fakeDodo(
      { 'anna@voorbeeld.nl#1': ['pay_refund', 'pay_other', 'pay_drie'] },
      {
        pay_refund: payment('pdt_familie', undefined, { refunds: [{}] }),
        pay_other: payment('pdt_something_else'),
        pay_drie: payment('pdt_drie'),
      },
    );
    expect(await findAccessByEmail(client, 'anna@voorbeeld.nl', PRODUCTS, NOW))
      .toMatchObject({ status: 'granted', paymentId: 'pay_drie', tier: 'drie' });
  });

  it('says expired when the only purchase has ended, and none without a purchase', async () => {
    const { client } = fakeDodo(
      { 'oud@voorbeeld.nl#1': ['pay_old'] },
      { pay_old: payment('pdt_een', '2025-11-20T12:00:00Z') },
    );
    expect(await findAccessByEmail(client, 'oud@voorbeeld.nl', PRODUCTS, NOW)).toEqual({ status: 'expired' });
    expect(await findAccessByEmail(client, 'niemand@voorbeeld.nl', PRODUCTS, NOW)).toEqual({ status: 'none' });
  });
});
