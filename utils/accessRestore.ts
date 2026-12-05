// Getting paid access back in a browser that lost it (another device, a
// private window, cleared cookies). The buyer types the e-mail address of the
// purchase (POST /api/payment/restore-email: the server looks it up in Dodo)
// or the payment ID (POST /api/payment/claim-access). Either way the server
// checks the payment with Dodo and sets the cookie. The form is
// components/RestoreAccessForm.vue.
import { looksLikeEmail } from './contactForm';

/** A Dodo payment ID, as the server accepts it. */
export const PAYMENT_ID_PATTERN = /^pay_[A-Za-z0-9]+$/;

/**
 * The payment ID in what a buyer pasted: the ID itself, a line of Dodo's
 * receipt ("Payment ID: pay_…"), or a whole link with `payment_id=pay_…`.
 * Null when there is none. With more than one, the first.
 */
export function extractPaymentId(text: string): string | null {
  return text.match(/pay_[A-Za-z0-9]{6,}/)?.[0] ?? null;
}

/** The path of the restore page. */
export const RESTORE_PATH = '/herstel';

/**
 * A link that restores the access in another browser. The ID sits after the
 * `#`, which browsers never send: it does not reach the server logs or
 * analytics with the page view. The page sends it to the server once.
 */
export function restoreLink(origin: string, paymentId: string): string {
  return `${origin}${RESTORE_PATH}#${paymentId}`;
}

/**
 * What the visitor typed in the one restore field: a payment ID (also inside a
 * pasted line or link), else an e-mail address, else nothing usable. An ID
 * wins, because a pasted receipt line can hold both.
 */
export function parseRestoreInput(text: string): { kind: 'id'; paymentId: string } | { kind: 'email'; email: string } | null {
  const paymentId = extractPaymentId(text);
  if (paymentId) return { kind: 'id', paymentId };
  const email = text.trim();
  return looksLikeEmail(email) ? { kind: 'email', email } : null;
}

/** Sender and subject of Dodo's receipt e-mail, which holds the payment ID (checked 4 Dec 2026). */
export const RECEIPT_SENDER = 'Dodo Payments';
export const RECEIPT_SUBJECT = 'Uw betaling aan SintGPT is geslaagd';
