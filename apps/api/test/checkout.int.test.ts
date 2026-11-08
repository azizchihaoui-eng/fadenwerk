import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { createPool } from '@fadenwerk/db';
import { buildApp } from '../src/app';
import { createServices } from '../src/services';

// Full checkout and account flow against the seeded database. Restores stock and removes what it creates.
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
let variant: { id: number; sku: string; stock_on_hand: number; stock_reserved: number };
const createdOrders: string[] = [];
const email = `it-${Date.now()}@example.com`;

/** A tiny cookie jar for app.inject. */
function client() {
  const jar = new Map<string, string>();
  return {
    jar,
    async call(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: unknown) {
      const res = await app.inject({
        method,
        url: `/api/v1${url}`,
        payload: payload as object,
        cookies: Object.fromEntries(jar),
        headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0)' },
      });
      for (const c of res.cookies) {
        if (c.value === '' || (c.maxAge !== undefined && c.maxAge <= 0)) jar.delete(c.name);
        else jar.set(c.name, c.value);
      }
      return res;
    },
  };
}

const address = { name: 'Test Shopper', line1: 'Teststraße 1', postalCode: '20457', city: 'Hamburg' };
const card = (number = '4242 4242 4242 4242') => ({ method: 'card', card: { name: 'Test Shopper', number, expiry: '12/39', cvc: '123' } });
const order = (overrides: Record<string, unknown> = {}) => ({
  email,
  shippingAddress: address,
  shippingMethod: 'standard',
  payment: card(),
  idempotencyKey: randomUUID(),
  ...overrides,
});
const reserved = async () => (await pool.query<{ r: number }>('select stock_reserved as r from variants where id = $1', [variant.id])).rows[0]!.r;

beforeAll(async () => {
  pool = createPool();
  app = await buildApp({ ...createServices(pool), corsOrigins: [], rateLimit: 10_000 });
  const { rows } = await pool.query<typeof variant>(
    `select v.id, v.sku, v.stock_on_hand, v.stock_reserved from variants v join products p on p.id = v.product_id
     where p.published and v.stock_on_hand - v.stock_reserved between 5 and 20 order by v.id limit 1`,
  );
  variant = rows[0]!;
});

afterAll(async () => {
  if (createdOrders.length) await pool.query('delete from orders where number = any($1)', [createdOrders]);
  await pool.query('update variants set stock_on_hand = $2, stock_reserved = $3 where id = $1', [variant.id, variant.stock_on_hand, variant.stock_reserved]);
  await pool.query("delete from users where email = $1", [email]);
  await pool.query("delete from newsletter_subscribers where email = $1", [email]);
  await pool.query("delete from contact_messages where email = $1", [email]);
  await app.close();
  await pool.end();
});

describe('guest checkout', () => {
  const guest = client();

  it('puts items in the bag', async () => {
    const res = await guest.call('POST', '/cart/items', { sku: variant.sku, quantity: 2 });
    expect(res.statusCode).toBe(200);
    expect(guest.jar.has('fw_cart')).toBe(true);
  });

  it('declines the declined test card without creating an order or reserving stock', async () => {
    const before = await reserved();
    const res = await guest.call('POST', '/checkout/orders', order({ payment: card('4000 0000 0000 0002') }));
    expect(res.statusCode).toBe(402);
    expect(res.json()).toMatchObject({ error: 'card_declined', field: 'payment' });
    expect(await reserved()).toBe(before);
    expect((await guest.call('GET', '/cart')).json().itemCount).toBe(2);
  });

  let placed: { number: string; accessToken: string };
  const key = randomUUID();

  it('places the order, reserves the stock and empties the bag', async () => {
    const before = await reserved();
    const res = await guest.call('POST', '/checkout/orders', order({ idempotencyKey: key }));
    expect(res.statusCode).toBe(201);
    placed = res.json();
    createdOrders.push(placed.number);
    expect(placed.number).toMatch(/^FW-\d+$/);
    expect(await reserved()).toBe(before + 2);
    expect((await guest.call('GET', '/cart')).json().itemCount).toBe(0);

    const { rows } = await pool.query(
      `select o.status, o.channel, p.card_last4, p.status as payment_status from orders o join payments p on p.order_id = o.id where o.number = $1`,
      [placed.number],
    );
    expect(rows[0]).toMatchObject({ status: 'paid', channel: 'web', card_last4: '4242', payment_status: 'captured' });
  });

  it('returns the same order when the same checkout is sent again', async () => {
    const before = await reserved();
    const res = await guest.call('POST', '/checkout/orders', order({ idempotencyKey: key }));
    expect(res.statusCode).toBe(201);
    expect(res.json().number).toBe(placed.number);
    expect(await reserved()).toBe(before);
    placed.accessToken = res.json().accessToken; // a retry hands out a fresh link
  });

  it('shows the order to the guest with the token, and to nobody without it', async () => {
    const ok = await client().call('GET', `/orders/${placed.number}?token=${placed.accessToken}`);
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ number: placed.number, status: 'paid', payment: { method: 'card', last4: '4242' } });
    expect(ok.json().items[0].quantity).toBe(2);
    expect(ok.json().history.map((h: { status: string }) => h.status)).toEqual(['paid']);
    expect((await client().call('GET', `/orders/${placed.number}`)).statusCode).toBe(404);
    expect((await client().call('GET', `/orders/${placed.number}?token=wrong`)).statusCode).toBe(404);
  });

  it('refuses to sell stock that ran out during checkout, and changes nothing', async () => {
    await guest.call('POST', '/cart/items', { sku: variant.sku, quantity: 1 });
    // Someone else buys the rest meanwhile
    await pool.query('update variants set stock_reserved = stock_on_hand where id = $1', [variant.id]);
    const res = await guest.call('POST', '/checkout/orders', order());
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: 'stock_changed', skus: [variant.sku] });
    expect((await guest.call('GET', '/cart')).json().itemCount).toBe(1);
    await pool.query('update variants set stock_reserved = $2 where id = $1', [variant.id, variant.stock_reserved + 2]);
    await guest.call('DELETE', `/cart/items/${variant.sku}`);
  });

  it('refuses checkout with an empty bag', async () => {
    expect((await client().call('POST', '/checkout/orders', order())).json().error).toBe('cart_empty');
  });
});

describe('account', () => {
  const me = client();

  it('signs up and is signed in', async () => {
    const res = await me.call('POST', '/auth/register', { name: 'Test Shopper', email, password: 'integration-test-pass' });
    expect(res.statusCode).toBe(201);
    expect((await me.call('GET', '/auth/me')).json().email).toBe(email);
    expect((await me.call('GET', '/account/orders')).json()).toEqual([]);
  });

  it('refuses a second account with the same e-mail', async () => {
    const res = await client().call('POST', '/auth/register', { name: 'Other', email: email.toUpperCase(), password: 'another-long-pass' });
    expect(res.statusCode).toBe(409);
  });

  it('lists an order placed while signed in and saves the address', async () => {
    await me.call('POST', '/cart/items', { sku: variant.sku, quantity: 1 });
    const res = await me.call('POST', '/checkout/orders', order({ shippingMethod: 'express', payment: { method: 'invoice' } }));
    expect(res.statusCode).toBe(201);
    createdOrders.push(res.json().number);
    const list = (await me.call('GET', '/account/orders')).json();
    expect(list[0]).toMatchObject({ number: res.json().number, status: 'paid', itemCount: 1 });
    const detail = (await me.call('GET', `/orders/${res.json().number}`)).json();
    expect(detail).toMatchObject({ shippingMethod: 'express', shipping: 995, payment: { method: 'invoice', last4: null } });
    const addresses = (await me.call('GET', '/account/addresses')).json();
    expect(addresses).toHaveLength(1);
    expect(addresses[0]).toMatchObject({ postalCode: '20457', isDefault: true });
  });

  it('keeps someone else’s order private even when signed in', async () => {
    const res = await me.call('GET', `/orders/${createdOrders[0]}`);
    expect(res.statusCode).toBe(404);
  });

  it('merges the wishlist from this device into the account', async () => {
    const { rows } = await pool.query<{ slug: string }>('select slug from products order by id limit 2');
    const merged = (await me.call('POST', '/account/wishlist/merge', { slugs: rows.map((r) => r.slug) })).json();
    expect(merged.map((p: { slug: string }) => p.slug).sort()).toEqual(rows.map((r) => r.slug).sort());
    const after = (await me.call('DELETE', `/account/wishlist/${rows[0]!.slug}`)).json();
    expect(after).toHaveLength(1);
  });

  it('logs out and loses access', async () => {
    expect((await me.call('POST', '/auth/logout')).statusCode).toBe(204);
    expect((await me.call('GET', '/account/orders')).statusCode).toBe(401);
  });

  it('logs back in with the password', async () => {
    const res = await me.call('POST', '/auth/login', { email, password: 'integration-test-pass' });
    expect(res.statusCode).toBe(200);
    expect((await me.call('GET', '/account/orders')).json()).toHaveLength(1);
  });
});

describe('forms', () => {
  it('stores a contact message with a reference', async () => {
    const res = await client().call('POST', '/forms/contact', { name: 'Test', email, topic: 'order', orderNumber: 'fw-10001', message: 'Where is my parcel?' });
    expect(res.statusCode).toBe(201);
    expect(res.json().reference).toMatch(/^MSG-\d{5}$/);
  });

  it('subscribes to the newsletter, and a second sign-up is fine', async () => {
    expect((await client().call('POST', '/forms/newsletter', { email })).json()).toEqual({ status: 'pending' });
    expect((await client().call('POST', '/forms/newsletter', { email, department: 'men' })).statusCode).toBe(201);
  });
});
