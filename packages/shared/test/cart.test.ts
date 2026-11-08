import { describe, expect, it } from 'vitest';
import { addToCartSchema, checkCartQuantity, MAX_QUANTITY_PER_LINE, updateCartItemSchema } from '../src';

describe('checkCartQuantity', () => {
  it('accepts quantities within stock', () => {
    expect(checkCartQuantity(1, 5)).toEqual({ ok: true, quantity: 1 });
    expect(checkCartQuantity(5, 5)).toEqual({ ok: true, quantity: 5 });
  });

  it('refuses a sold-out size', () => {
    expect(checkCartQuantity(1, 0)).toEqual({ ok: false, reason: 'out_of_stock', maxQuantity: 0 });
  });

  it('refuses more than is available and says how many are left', () => {
    expect(checkCartQuantity(3, 2)).toEqual({ ok: false, reason: 'not_enough_stock', maxQuantity: 2 });
  });

  it('caps a line at 10 units even when more are in stock', () => {
    expect(MAX_QUANTITY_PER_LINE).toBe(10);
    expect(checkCartQuantity(11, 40)).toEqual({ ok: false, reason: 'line_limit', maxQuantity: 10 });
  });
});

describe('cart schemas', () => {
  it('defaults to adding one unit and validates the SKU format', () => {
    expect(addToCartSchema.parse({ sku: 'FW0012-NAV-M' })).toEqual({ sku: 'FW0012-NAV-M', quantity: 1 });
    expect(addToCartSchema.safeParse({ sku: 'FW0012-NAV-XXL' }).success).toBe(true);
    expect(addToCartSchema.safeParse({ sku: "'; drop table" }).success).toBe(false);
    expect(addToCartSchema.safeParse({ sku: 'FW0012-NAV-M', quantity: 0 }).success).toBe(false);
  });

  it('allows 0 when updating, which removes the line', () => {
    expect(updateCartItemSchema.parse({ quantity: 0 }).quantity).toBe(0);
    expect(updateCartItemSchema.safeParse({ quantity: -1 }).success).toBe(false);
    expect(updateCartItemSchema.safeParse({ quantity: 11 }).success).toBe(false);
  });
});
