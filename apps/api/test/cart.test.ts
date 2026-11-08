import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { EMPTY_CART, summarise, toLine, type CartRepository } from '../src/cart/repository';
import type { CatalogueRepository } from '../src/catalogue/repository';
import { ApiError } from '../src/errors';

const row = (overrides: Partial<Parameters<typeof toLine>[0]> = {}) => ({
  sku: 'FW0001-NAV-M',
  slug: 'heavyweight-pocket-tee-women',
  name: 'Heavyweight pocket tee',
  category: 't-shirts',
  colour_slug: 'navy',
  colour_name: 'Navy',
  hex: '#2b3350',
  size: 'M',
  price_cents: 3200,
  compare_at_cents: null,
  quantity: 1,
  available: 8,
  image: null,
  ...overrides,
});

describe('cart totals', () => {
  it('charges delivery below €60 and shows how much is missing', () => {
    const cart = summarise([toLine(row({ quantity: 1 }))]);
    expect(cart).toMatchObject({ subtotal: 3200, shipping: 495, total: 3695, itemCount: 1, freeShippingRemaining: 2800 });
  });

  it('delivers free from €60', () => {
    const cart = summarise([toLine(row({ quantity: 2 })), toLine(row({ sku: 'FW0002-BLK-L', price_cents: 5900 }))]);
    expect(cart).toMatchObject({ subtotal: 12300, shipping: 0, total: 12300, itemCount: 3, freeShippingRemaining: 0 });
  });

  it('flags lines whose stock dropped after they were added', () => {
    expect(toLine(row({ quantity: 3, available: 2 }))).toMatchObject({ problem: 'not_enough_stock', maxQuantity: 2 });
    expect(toLine(row({ available: 0 }))).toMatchObject({ problem: 'out_of_stock', maxQuantity: 0 });
    expect(toLine(row({ available: 40 })).maxQuantity).toBe(10);
  });

  it('has no delivery cost for an empty bag', () => {
    expect(summarise([])).toBe(EMPTY_CART);
    expect(EMPTY_CART.shipping).toBe(0);
  });
});

describe('cart routes', () => {
  const carts = {
    getCart: vi.fn<CartRepository['getCart']>(async () => EMPTY_CART),
    addItem: vi.fn<CartRepository['addItem']>(async () => ({ cartId: '6f1c1f0e-3b1a-4a4e-9a51-2d7c1e9b0a11', cart: EMPTY_CART })),
    setQuantity: vi.fn<CartRepository['setQuantity']>(async () => EMPTY_CART),
    claimForUser: vi.fn<CartRepository['claimForUser']>(async () => undefined),
  };
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp({
      catalogue: {} as CatalogueRepository,
      carts,
      health: async () => ({ status: 'ok', database: 'ok', demoData: true, time: '' }),
      corsOrigins: [],
    });
  });
  afterAll(() => app.close());
  beforeEach(() => vi.clearAllMocks());

  it('sets an httpOnly bag cookie when the first item is added', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/v1/cart/items', payload: { sku: 'FW0001-NAV-M' } });
    expect(res.statusCode).toBe(200);
    expect(carts.addItem).toHaveBeenCalledWith(undefined, 'FW0001-NAV-M', 1);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('fw_cart=6f1c1f0e');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('reads the bag id from the cookie', async () => {
    await app.inject({ url: '/api/v1/cart', cookies: { fw_cart: 'abc' } });
    expect(carts.getCart).toHaveBeenCalledWith('abc');
  });

  it('passes stock problems to the client as 409 with the maximum', async () => {
    carts.addItem.mockRejectedValueOnce(new ApiError(409, 'not_enough_stock', 'Only 2 left in this size.', { maxQuantity: 2 }));
    const res = await app.inject({ method: 'POST', url: '/api/v1/cart/items', payload: { sku: 'FW0001-NAV-M', quantity: 3 } });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'not_enough_stock', message: 'Only 2 left in this size.', maxQuantity: 2 });
  });

  it('validates the body', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/v1/cart/items', payload: { sku: 'nope', quantity: 50 } });
    expect(res.statusCode).toBe(400);
    expect(carts.addItem).not.toHaveBeenCalled();
  });

  it('updates and removes lines', async () => {
    await app.inject({ method: 'PATCH', url: '/api/v1/cart/items/FW0001-NAV-M', payload: { quantity: 2 }, cookies: { fw_cart: 'x' } });
    expect(carts.setQuantity).toHaveBeenLastCalledWith('x', 'FW0001-NAV-M', 2);
    await app.inject({ method: 'DELETE', url: '/api/v1/cart/items/FW0001-NAV-M', cookies: { fw_cart: 'x' } });
    expect(carts.setQuantity).toHaveBeenLastCalledWith('x', 'FW0001-NAV-M', 0);
  });
});
