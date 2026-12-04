import { describe, expect, it } from 'vitest';
import { SaleCounter } from '../../server/durable/SaleCounter';
import { countSale, memorySaleStorage } from '../../server/utils/saleCount';
import { isSalePayment } from '../../server/utils/saleCounter';
import { TIER_SALES } from '../../utils/pricingTiers';

const sale = TIER_SALES.gezin!;
const after = new Date(sale.countedFrom.getTime() + 60_000).toISOString();

describe('sale counter', () => {
  it('counts each payment once, also when Dodo sends the webhook again', async () => {
    const storage = memorySaleStorage();
    expect(await countSale(storage, 'a')).toEqual({ sold: 1, counted: true });
    expect(await countSale(storage, 'b')).toEqual({ sold: 2, counted: true });
    expect(await countSale(storage, 'a')).toEqual({ sold: 2, counted: false });
  });

  it('answers the count and records a payment through the Durable Object', async () => {
    const counter = new SaleCounter({ storage: memorySaleStorage() });
    const peek = async () => (await (await counter.fetch(new Request('https://x/peek'))).json()) as { sold: number };
    expect(await peek()).toEqual({ sold: 0 });
    const record = (payment: unknown) => counter.fetch(new Request('https://x/record', { method: 'POST', body: JSON.stringify({ payment }) }));
    expect(await (await record('buyer:abc')).json()).toEqual({ sold: 1, counted: true });
    expect(await (await record('buyer:abc')).json()).toEqual({ sold: 1, counted: false });
    expect((await record('')).status).toBe(400);
    expect(await peek()).toEqual({ sold: 1 });
  });

  it('counts only Gezin payments with the sale discount, made after the counter started', () => {
    const payment = { payment_id: 'pay_x', discount_id: sale.discountId, created_at: after };
    expect(isSalePayment(payment, 'gezin')).toBe(true);
    // The 3 sales before the counter are in soldBefore.
    expect(isSalePayment({ ...payment, created_at: new Date(sale.countedFrom.getTime() - 1).toISOString() }, 'gezin')).toBe(false);
    // Without the discount: the usual price.
    expect(isSalePayment({ ...payment, discount_id: null }, 'gezin')).toBe(false);
    expect(isSalePayment({ ...payment, discount_id: 'dsc_other' }, 'gezin')).toBe(false);
    // Another tier, or a product the server does not know.
    expect(isSalePayment(payment, 'drie')).toBe(false);
    expect(isSalePayment(payment, null)).toBe(false);
    expect(isSalePayment({ ...payment, created_at: 'not a date' }, 'gezin')).toBe(false);
  });
});
