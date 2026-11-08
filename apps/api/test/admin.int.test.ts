import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { createPool } from '@fadenwerk/db';
import { buildApp } from '../src/app';
import { createServices } from '../src/services';

// Back office against the seeded database (staff password from the seed: fadenwerk-staff).
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
const PASSWORD = 'fadenwerk-staff';

async function signIn(email: string) {
  const res = await app.inject({ method: 'POST', url: '/api/v1/admin/auth/login', payload: { email, password: PASSWORD } });
  const cookie = res.cookies.find((c) => c.name === 'fw_staff');
  return { res, cookies: cookie ? { fw_staff: cookie.value } : undefined };
}
const get = (url: string, cookies?: Record<string, string>) => app.inject({ url: `/api/v1${url}`, cookies });
const post = (url: string, payload: object, cookies?: Record<string, string>) =>
  app.inject({ method: 'POST', url: `/api/v1${url}`, payload, cookies });

let admin: Record<string, string>;
let support: Record<string, string>;
let warehouse: Record<string, string>;

beforeAll(async () => {
  pool = createPool();
  app = await buildApp({ ...createServices(pool), corsOrigins: [], rateLimit: 10_000 });
  admin = (await signIn('mara@fadenwerk.example')).cookies!;
  support = (await signIn('tobias@fadenwerk.example')).cookies!;
  warehouse = (await signIn('jan@fadenwerk.example')).cookies!;
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('staff sign-in and roles', () => {
  it('signs staff in with their role and permissions, in a separate strict cookie', async () => {
    const { res } = await signIn('jan@fadenwerk.example');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ role: 'warehouse', permissions: expect.arrayContaining(['orders.fulfil', 'inventory.restock']) });
    expect(String(res.headers['set-cookie'])).toMatch(/fw_staff=.*HttpOnly.*SameSite=Strict/);
  });

  it('refuses customers with the same message as a wrong password', async () => {
    const customer = await app.inject({ method: 'POST', url: '/api/v1/admin/auth/login', payload: { email: 'demo@fadenwerk.example', password: 'fadenwerk-demo' } });
    const wrong = await app.inject({ method: 'POST', url: '/api/v1/admin/auth/login', payload: { email: 'mara@fadenwerk.example', password: 'nope-nope-nope' } });
    expect(customer.statusCode).toBe(401);
    expect(customer.json()).toEqual(wrong.json());
  });

  it('enforces permissions per role on the server', async () => {
    expect((await get('/admin/overview')).statusCode).toBe(401);
    expect((await get('/admin/inventory', support)).statusCode).toBe(403);
    expect((await get('/admin/customers', warehouse)).statusCode).toBe(403);
    expect((await get('/admin/overview', warehouse)).statusCode).toBe(403);
    expect((await get('/admin/audit', support)).statusCode).toBe(403);
    expect((await get('/admin/orders', warehouse)).statusCode).toBe(200);
  });

  it('does not accept a shop session as a staff session', async () => {
    const shop = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'demo@fadenwerk.example', password: 'fadenwerk-demo' } });
    const token = shop.cookies.find((c) => c.name === 'fw_session')!.value;
    expect((await get('/admin/orders', { fw_staff: token })).statusCode).toBe(401);
  });
});

describe('overview', () => {
  it('reports KPIs with a previous period, a daily series and revenue by channel', async () => {
    const res = await get('/admin/overview?period=30d', admin);
    expect(res.statusCode).toBe(200);
    const o = res.json();
    expect(o.kpis.revenue.value).toBeGreaterThan(0);
    expect(o.kpis.revenue.previous).toBeGreaterThan(0);
    expect(o.kpis.aov.value).toBe(Math.round(o.kpis.revenue.value / o.kpis.orders.value));
    expect(o.kpis.conversion.value).toBeGreaterThan(0.01);
    expect(o.kpis.conversion.value).toBeLessThan(0.06);
    expect(o.series).toHaveLength(30);
    expect(o.byChannel.map((c: { channel: string }) => c.channel).sort()).toEqual(['marketplace', 'mobile_web', 'social', 'web']);
    const shares = o.byChannel.reduce((s: number, c: { share: number }) => s + c.share, 0);
    expect(shares).toBeCloseTo(1, 5);
    const channelRevenue = o.byChannel.reduce((s: number, c: { revenue: number }) => s + c.revenue, 0);
    expect(channelRevenue).toBe(o.kpis.revenue.value);
  });

  it('groups today by hour', async () => {
    const o = (await get('/admin/overview?period=today', admin)).json();
    expect(o.series.length).toBeGreaterThan(0);
    expect(o.series.length).toBeLessThanOrEqual(24);
  });
});

describe('order workflow', () => {
  let number: string;
  let items: Array<{ variant_id: number; qty: number; on_hand: number; reserved: number }>;

  const stock = async () =>
    (
      await pool.query<{ variant_id: number; qty: number; on_hand: number; reserved: number }>(
        `select i.variant_id, i.qty, v.stock_on_hand as on_hand, v.stock_reserved as reserved
         from (select variant_id, sum(quantity)::int as qty from order_items where order_id = (select id from orders where number = $1) group by variant_id) i
         join variants v on v.id = i.variant_id order by i.variant_id`,
        [number],
      )
    ).rows;

  beforeAll(async () => {
    const list = (await get('/admin/orders?status=paid&sort=oldest&pageSize=10', admin)).json();
    number = list.items[0].number;
    items = await stock();
  });

  it('lists orders with status tabs and filters', async () => {
    const res = (await get('/admin/orders?status=paid', admin)).json();
    expect(res.items.every((o: { status: string }) => o.status === 'paid')).toBe(true);
    expect(res.statusCounts.paid).toBe(res.total);
    expect(res.statusCounts.delivered).toBeGreaterThan(0);
    const late = (await get('/admin/orders?late=true', admin)).json();
    expect(late.items.every((o: { late: boolean }) => o.late)).toBe(true);
  });

  it('shows only the next steps the role may take', async () => {
    expect((await get(`/admin/orders/${number}`, warehouse)).json().allowedTransitions).toEqual(['packed']);
    expect((await get(`/admin/orders/${number}`, support)).json().allowedTransitions).toEqual(['cancelled']);
  });

  it('packs, then ships: units leave on-hand and reserved together, with a shipment and audit entry', async () => {
    expect((await post(`/admin/orders/${number}/status`, { to: 'packed' }, warehouse)).statusCode).toBe(200);
    const res = await post(`/admin/orders/${number}/status`, { to: 'shipped', note: 'Integration test' }, warehouse);
    expect(res.statusCode).toBe(200);
    const detail = res.json();
    expect(detail.status).toBe('shipped');
    expect(detail.shipment.trackingNumber).toMatch(/^(PL|VE)\d+DE$/);
    expect(detail.audit[0]).toMatchObject({ action: 'order.status_changed', actor: 'Jan Kowalski', data: { from: 'packed', to: 'shipped', note: 'Integration test' } });

    const after = await stock();
    after.forEach((a, i) => {
      expect(a.on_hand).toBe(Math.max(0, items[i]!.on_hand - a.qty));
      expect(a.reserved).toBe(Math.max(0, items[i]!.reserved - a.qty));
    });
  });

  it('refuses steps the workflow does not allow, and changes nothing', async () => {
    const res = await post(`/admin/orders/${number}/status`, { to: 'paid' }, admin);
    expect(res.statusCode).toBe(409);
    const cancel = await post(`/admin/orders/${number}/status`, { to: 'cancelled' }, admin);
    expect(cancel.statusCode).toBe(409);
    expect(cancel.json().message).toContain('shipped');
  });

  it('lets support cancel an unshipped order, releasing stock and refunding; warehouse may not cancel', async () => {
    const list = (await get('/admin/orders?status=paid&sort=oldest&pageSize=10', admin)).json();
    const target = list.items[0].number as string;
    expect((await post(`/admin/orders/${target}/status`, { to: 'cancelled' }, warehouse)).statusCode).toBe(403);

    const before = (
      await pool.query<{ reserved: number }>(
        `select sum(v.stock_reserved)::int as reserved from variants v where v.id in (select variant_id from order_items where order_id = (select id from orders where number = $1))`,
        [target],
      )
    ).rows[0]!.reserved;
    const qty = (await pool.query<{ q: number }>(`select sum(quantity)::int as q from order_items where order_id = (select id from orders where number = $1)`, [target])).rows[0]!.q;
    const res = await post(`/admin/orders/${target}/status`, { to: 'cancelled' }, support);
    expect(res.statusCode).toBe(200);
    const after = (
      await pool.query<{ reserved: number }>(
        `select sum(v.stock_reserved)::int as reserved from variants v where v.id in (select variant_id from order_items where order_id = (select id from orders where number = $1))`,
        [target],
      )
    ).rows[0]!.reserved;
    expect(after).toBe(Math.max(0, before - qty));
    const payment = await pool.query(`select status from payments where order_id = (select id from orders where number = $1)`, [target]);
    expect(payment.rows[0].status).toBe('refunded');
  });

  it('marks several orders at once and reports each result', async () => {
    const list = (await get('/admin/orders?status=paid&sort=oldest&pageSize=10', admin)).json();
    const numbers = list.items.slice(0, 2).map((o: { number: string }) => o.number);
    const res = (await post('/admin/orders/bulk-status', { numbers: [...numbers, 'FW-99999999'], to: 'packed' }, warehouse)).json();
    expect(res.changed).toBe(2);
    expect(res.results[2]).toMatchObject({ number: 'FW-99999999', ok: false });
  });
});

describe('inventory', () => {
  it('lists products as a colour × size grid and flags low stock', async () => {
    const res = (await get('/admin/inventory?low=true&pageSize=5', warehouse)).json();
    expect(res.items.length).toBeGreaterThan(0);
    expect(res.lowSkus + res.soldOutSkus).toBeGreaterThan(0);
    const row = res.items[0];
    expect(row.lowCount).toBeGreaterThan(0);
    expect(row.colours[0].cells).toHaveLength(row.sizes.length);
  });

  it('restocks a SKU and writes it to the audit log', async () => {
    const { rows } = await pool.query<{ sku: string; on_hand: number }>(`select sku, stock_on_hand as on_hand from variants order by id limit 1`);
    const { sku, on_hand } = rows[0]!;
    const res = await post(`/admin/inventory/${sku}/restock`, { quantity: 5, note: 'Delivery from supplier' }, warehouse);
    expect(res.statusCode).toBe(200);
    expect(res.json().onHand).toBe(on_hand + 5);
    expect((await post(`/admin/inventory/${sku}/restock`, { quantity: 0 }, warehouse)).statusCode).toBe(400);
    expect((await post(`/admin/inventory/${sku}/restock`, { quantity: 5 }, support)).statusCode).toBe(403);
    const audit = (await get('/admin/audit?entity=variant', admin)).json();
    expect(audit.items[0]).toMatchObject({ action: 'inventory.restocked', entityId: sku, data: { quantity: 5, after: on_hand + 5 } });
    await pool.query('update variants set stock_on_hand = $2 where sku = $1', [sku, on_hand]);
  });
});

describe('customers', () => {
  it('finds a customer and shows orders, totals and addresses', async () => {
    const list = (await get('/admin/customers?q=demo%40fadenwerk', support)).json();
    expect(list.items[0]).toMatchObject({ email: 'demo@fadenwerk.example' });
    expect(list.items[0].orders).toBeGreaterThan(5);
    const detail = (await get(`/admin/customers/${list.items[0].id}`, support)).json();
    expect(detail.recentOrders.length).toBeGreaterThan(0);
    expect(detail.addresses.length).toBeGreaterThan(0);
  });
});
