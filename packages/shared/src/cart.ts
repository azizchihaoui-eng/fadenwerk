import { z } from 'zod';

/** Most units of one size a shopper can put in the bag. */
export const MAX_QUANTITY_PER_LINE = 10;

export const skuSchema = z.string().regex(/^FW\d{4}-[A-Z]{3}-[A-Z0-9]{1,4}$/, 'Unknown SKU format');

export const addToCartSchema = z.object({
  sku: skuSchema,
  quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_LINE).default(1),
});

export const updateCartItemSchema = z.object({
  /** 0 removes the line. */
  quantity: z.number().int().min(0).max(MAX_QUANTITY_PER_LINE),
});

export const skuParamsSchema = z.object({ sku: skuSchema });

export type CartProblem = 'out_of_stock' | 'not_enough_stock' | 'line_limit';

export type CartQuantityCheck =
  | { ok: true; quantity: number }
  | { ok: false; reason: CartProblem; maxQuantity: number };

/**
 * Can this many units of a size be in the bag? Stock isn't reserved until checkout,
 * but the bag never holds more than is available right now, and never more than 10 per line.
 */
export function checkCartQuantity(requested: number, available: number): CartQuantityCheck {
  if (available <= 0) return { ok: false, reason: 'out_of_stock', maxQuantity: 0 };
  const limit = Math.min(MAX_QUANTITY_PER_LINE, available);
  if (requested > MAX_QUANTITY_PER_LINE) return { ok: false, reason: 'line_limit', maxQuantity: limit };
  if (requested > available) return { ok: false, reason: 'not_enough_stock', maxQuantity: limit };
  return { ok: true, quantity: requested };
}

export const CART_PROBLEM_MESSAGES: Record<CartProblem, (max: number) => string> = {
  out_of_stock: () => 'This size has just sold out.',
  not_enough_stock: (max) => `Only ${max} left in this size.`,
  line_limit: (max) => `You can add up to ${max} of this size.`,
};
