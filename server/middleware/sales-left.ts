import { salesLeft } from '../utils/saleCounter';

/**
 * The places left of each sale, for the page that the server renders (prices,
 * JSON-LD), so a sold-out sale never shows in the HTML. Only for pages: API
 * routes ask for themselves, and files need nothing. `plugins/sales-left.ts`
 * passes it to the page.
 */
export default defineEventHandler(async (event) => {
  if (event.method !== 'GET') return;
  const path = event.path.split('?')[0] ?? '';
  if (path.startsWith('/api/') || path.startsWith('/_') || /\.[a-z0-9]+$/i.test(path)) return;
  event.context.salesLeft = await salesLeft(event);
});
