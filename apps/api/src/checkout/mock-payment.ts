import { randomBytes } from 'node:crypto';
import { cardBrand, TEST_CARDS, type CheckoutInput } from '@fadenwerk/shared';

export type ChargeResult =
  | { ok: true; status: 'captured' | 'authorized'; reference: string; brand: string | null; last4: string | null }
  | { ok: false; code: 'card_declined'; message: string };

const DECLINED = TEST_CARDS.declined.replace(/\s/g, '');

/**
 * Stand-in for a payment provider (Stripe test mode can replace it later).
 * Behaves like one: test card 4000 0000 0000 0002 is declined, every other valid card is captured,
 * invoice payments are authorised. Only brand and last four digits leave this function.
 */
export function mockCharge(payment: CheckoutInput['payment'], _amountCents: number): ChargeResult {
  const reference = `mock_${randomBytes(9).toString('base64url')}`;
  if (payment.method === 'invoice') return { ok: true, status: 'authorized', reference, brand: null, last4: null };
  const number = payment.card.number;
  if (number === DECLINED) {
    return { ok: false, code: 'card_declined', message: 'Your card was declined. Please try another card or pay by invoice.' };
  }
  return { ok: true, status: 'captured', reference, brand: cardBrand(number), last4: number.slice(-4) };
}
