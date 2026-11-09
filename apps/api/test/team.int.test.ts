import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { createPool } from '@fadenwerk/db';
import { buildApp } from '../src/app';
import { createServices } from '../src/services';

// The read-only reviewer account and the Team page, against the seeded database.
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
const cookies: Record<string, Record<string, string>> = {};

const call = (method: 'GET' | 'POST', url: string, as: string, payload?: object) =>
  app.inject({ method, url: `/api/v1${url}`, payload, cookies: cookies[as] });

beforeAll(async () => {
  pool = createPool();
  app = await buildApp({ ...createServices(pool), corsOrigins: ['http://localhost:5173'], rateLimit: 10_000 });
  await app.ready();
  for (const [as, email] of [['admin', 'mara@fadenwerk.example'], ['viewer', 'reviewer@fadenwerk.example'], ['support', 'tobias@fadenwerk.example']]) {
    const res = await app.inject({ method: 'POST', url: '/api/v1/admin/auth/login', payload: { email, password: 'fadenwerk-staff' } });
    expect(res.statusCode, `${email} signs in`).toBe(200);
    cookies[as!] = { fw_staff: res.cookies.find((c) => c.name === 'fw_staff')!.value };
  }
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('read-only reviewer', () => {
  it('reads every section', async () => {
    for (const url of ['/admin/overview', '/admin/orders', '/admin/inventory', '/admin/customers', '/admin/deliveries', '/admin/returns', '/admin/chats', '/admin/audit', '/admin/team']) {
      expect((await call('GET', url, 'viewer')).statusCode, url).toBe(200);
    }
  });

  it('is refused every change, and offered no actions', async () => {
    const order = (await call('GET', '/admin/orders?status=paid', 'viewer')).json().items[0];
    const detail = (await call('GET', `/admin/orders/${order.number}`, 'viewer')).json();
    expect(detail.allowedTransitions).toEqual([]);
    expect((await call('POST', `/admin/orders/${order.number}/status`, 'viewer', { to: 'packed' })).statusCode).toBe(403);
    const sku = (await call('GET', '/admin/inventory', 'viewer')).json().items[0].colours[0].cells[0].sku;
    expect((await call('POST', `/admin/inventory/${sku}/restock`, 'viewer', { quantity: 5 })).statusCode).toBe(403);
    const chat = (await call('GET', '/admin/chats', 'viewer')).json()[0];
    if (chat) expect((await call('POST', `/admin/chats/${chat.id}/messages`, 'viewer', { body: 'hello' })).statusCode).toBe(403);
  });
});

describe('team page', () => {
  it('shows admins when each member last signed in', async () => {
    const res = (await call('GET', '/admin/team', 'admin')).json();
    expect(res.showsActivity).toBe(true);
    const reviewer = res.members.find((m: { email: string }) => m.email === 'reviewer@fadenwerk.example');
    expect(reviewer).toMatchObject({ role: 'viewer', signedIn: true });
    expect(new Date(reviewer.lastLoginAt).getTime()).toBeGreaterThan(Date.now() - 60_000);
  });

  it('shows everyone else the members and roles, without any sign-in data', async () => {
    for (const as of ['viewer', 'support']) {
      const res = (await call('GET', '/admin/team', as)).json();
      expect(res.showsActivity).toBe(false);
      expect(res.members.length).toBeGreaterThanOrEqual(6);
      for (const m of res.members) {
        expect(m).not.toHaveProperty('lastLoginAt');
        expect(m).not.toHaveProperty('signedIn');
      }
    }
  });
});
