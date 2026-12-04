import { countSale, type SaleCounterStorage } from '../utils/saleCount';

/**
 * One Durable Object per sale (`sale:<tier>`): the global count of purchases
 * at the sale price, so every Cloudflare location sees the same number. Only
 * the Worker reaches it. It keeps a keyed hash of each counted payment, never
 * the payment ID, so a webhook that Dodo sends again counts once.
 */
export class SaleCounter {
  constructor(private readonly state: { storage: SaleCounterStorage }) {}

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/record') {
      const { payment } = (await request.json()) as { payment?: unknown };
      if (typeof payment !== 'string' || !payment) return new Response('payment missing', { status: 400 });
      // Input gates hold other requests while storage is busy, so two
      // webhooks cannot both read the same count.
      return Response.json(await countSale(this.state.storage, payment));
    }
    return Response.json({ sold: (await this.state.storage.get<number>('sold')) ?? 0 });
  }
}
