import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { createPool } from '@fadenwerk/db';
import { createCartRepository } from '../src/cart/repository';
import { ApiError } from '../src/errors';

let pool: pg.Pool;
let inStock: { sku: string; available: number };
let soldOut: string;
let cartId: string | undefined;

beforeAll(async () => {
  pool = createPool();
  const { rows } = await pool.query<{ sku: string; available: number }>(
    // 4–7 available: the bag gets 3 units first, so adding "all available" stays within the 10-per-line limit
    // and is refused for stock, not for the line limit
    `select sku, (stock_on_hand - stock_reserved)::int as available from variants
     where stock_on_hand - stock_reserved between 4 and 7 order by id limit 1`,
  );
  inStock = rows[0]!;
  const out = await pool.query<{ sku: string }>(`select sku from variants where stock_on_hand = 0 order by id limit 1`);
  soldOut = out.rows[0]!.sku;
});

afterAll(async () => {
  if (cartId) await pool.query('delete from carts where id = $1', [cartId]);
  await pool.end();
});

describe('cart against Postgres', () => {
  it('creates a bag on first add and totals it', async () => {
    const carts = createCartRepository(pool);
    const result = await carts.addItem(undefined, inStock.sku, 2);
    cartId = result.cartId;
    expect(result.cart.itemCount).toBe(2);
    expect(result.cart.lines[0]!.sku).toBe(inStock.sku);
    expect(result.cart.total).toBe(result.cart.subtotal + result.cart.shipping);
  });

  it('adds to the existing line instead of duplicating it', async () => {
    const { cart } = await createCartRepository(pool).addItem(cartId, inStock.sku, 1);
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0]!.quantity).toBe(3);
  });

  it('refuses to put more in the bag than is in stock', async () => {
    const carts = createCartRepository(pool);
    await expect(carts.addItem(cartId, inStock.sku, inStock.available)).rejects.toMatchObject({
      statusCode: 409,
      code: 'not_enough_stock',
    });
    await expect(carts.addItem(cartId, soldOut, 1)).rejects.toBeInstanceOf(ApiError);
  });

  it('updates and removes a line', async () => {
    const carts = createCartRepository(pool);
    expect((await carts.setQuantity(cartId, inStock.sku, 1)).itemCount).toBe(1);
    const empty = await carts.setQuantity(cartId, inStock.sku, 0);
    expect(empty.lines).toEqual([]);
    expect(empty.shipping).toBe(0);
  });

  it('treats an unknown or malformed bag id as an empty bag', async () => {
    const carts = createCartRepository(pool);
    expect((await carts.getCart('not-a-uuid')).lines).toEqual([]);
    expect((await carts.getCart('00000000-0000-4000-8000-000000000000')).lines).toEqual([]);
  });
});
