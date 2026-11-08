import { z } from 'zod';
import { addressSchema, emailSchema } from './account';
import { FREE_SHIPPING_THRESHOLD_CENTS, STANDARD_SHIPPING_CENTS } from './money';

// ---------- Shipping methods ----------

export const SHIPPING_METHODS = ['standard', 'express'] as const;
export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

export const EXPRESS_SHIPPING_CENTS = 995;

export const SHIPPING_METHOD_INFO: Record<ShippingMethod, { label: string; eta: string }> = {
  standard: { label: 'Standard delivery', eta: '2–4 working days' },
  express: { label: 'Express delivery', eta: '1–2 working days' },
};

/** Standard is free from €60; express always costs €9.95. */
export function shippingCost(method: ShippingMethod, subtotalCents: number): number {
  if (method === 'express') return EXPRESS_SHIPPING_CENTS;
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
}

// ---------- Mock payment ----------

/** Test cards for the mock payment provider. No real card data is ever processed or stored. */
export const TEST_CARDS = {
  success: '4242 4242 4242 4242',
  declined: '4000 0000 0000 0002',
} as const;

/** Luhn checksum, the check digit every real card number has. */
export function luhnValid(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

export function cardBrand(digits: string): 'visa' | 'mastercard' | 'amex' | 'card' {
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  return 'card';
}

/** "MM/YY" that is this month or later. */
export function expiryValid(value: string, now: Date = new Date()): boolean {
  const match = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const thisYear = now.getFullYear();
  const thisMonth = now.getMonth() + 1;
  return year > thisYear || (year === thisYear && month >= thisMonth);
}

export const cardSchema = z.object({
  name: z.string().trim().min(2, { error: 'Please enter the name on the card.' }).max(80),
  number: z
    .string({ error: 'Please enter the card number.' })
    .transform((v) => v.replace(/[\s-]/g, ''))
    .pipe(
      z
        .string()
        .regex(/^\d{13,19}$/, { error: 'Card numbers have 13 to 19 digits.' })
        .refine(luhnValid, { error: 'This card number isn’t valid. Please check it.' }),
    ),
  expiry: z.string({ error: 'Please enter the expiry date.' }).refine((v) => expiryValid(v), { error: 'Use MM/YY, and a date that hasn’t passed.' }),
  cvc: z.string({ error: 'Please enter the security code.' }).trim().regex(/^\d{3,4}$/, { error: 'The security code has 3 or 4 digits.' }),
});
export type CardInput = z.infer<typeof cardSchema>;

export const PAYMENT_METHODS = ['card', 'invoice'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const paymentSchema = z.discriminatedUnion('method', [
  z.object({ method: z.literal('card'), card: cardSchema }),
  z.object({ method: z.literal('invoice') }),
]);

export const checkoutSchema = z.object({
  email: emailSchema,
  shippingAddress: addressSchema,
  shippingMethod: z.enum(SHIPPING_METHODS, { error: 'Please choose a delivery option.' }),
  payment: paymentSchema,
  /** Sent with every attempt of one checkout, so a double click never creates two orders. */
  idempotencyKey: z.uuid(),
  newsletter: z.boolean().default(false),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;
