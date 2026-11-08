import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { createPool } from '@fadenwerk/db';
import { buildApp } from '../src/app';
import { createServices } from '../src/services';

// Returns, deliveries and live chat against the seeded database.
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
let customer: Record<string, string>;
const staff: Record<string, Record<string, string>> = {};

const call = (method: 'GET' | 'POST', url: string, payload?: object, cookies?: Record<string, string>) =>
  app.inject({ method, url: `/api/v1${url}`, payload, cookies });

async function staffLogin(email: string) {
  const res = await call('POST', '/admin/auth/login', { email, password: 'fadenwerk-staff' });
  return { fw_staff: res.cookies.find((c) => c.name === 'fw_staff')!.value };
}

beforeAll(async () => {
  pool = createPool();
  app = await buildApp({ ...createServices(pool), corsOrigins: ['http://localhost:3000'], rateLimit: 10_000 });
  await app.ready();
  const login = await call('POST', '/auth/login', { email: 'demo@fadenwerk.example', password: 'fadenwerk-demo' });
  customer = { fw_session: login.cookies.find((c) => c.name === 'fw_session')!.value };
  staff.admin = await staffLogin('mara@fadenwerk.example');
  staff.support = await staffLogin('tobias@fadenwerk.example');
  staff.warehouse = await staffLogin('jan@fadenwerk.example');
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('returns', () => {
  let number: string;
  let rma: string;
  let items: Array<{ id: number; quantity: number; returnable: number }>;

  beforeAll(async () => {
    // A recent delivered order of the demo customer, nothing returned yet
    const { rows } = await pool.query<{ number: string }>(
      `select o.number from orders o join users u on u.id = o.user_id join shipments s on s.order_id = o.id
       where u.email = 'demo@fadenwerk.example' and o.status = 'delivered' and s.delivered_at > now() - interval '20 days'
         and not exists (select 1 from returns r where r.order_id = o.id)
       order by o.placed_at desc limit 1`,
    );
    if (!rows[0]) {
      // Make one: deliver the latest shipped order of the demo customer
      const { rows: shipped } = await pool.query<{ number: string }>(
        `select o.number from orders o join users u on u.id = o.user_id where u.email = 'demo@fadenwerk.example' and o.status in ('paid','packed','shipped') order by o.placed_at desc limit 1`,
      );
      number = shipped[0]!.number;
      for (const to of ['packed', 'shipped', 'delivered']) await call('POST', `/admin/orders/${number}/status`, { to }, staff.admin);
    } else number = rows[0].number;
    items = (await call('GET', `/orders/${number}`, undefined, customer)).json().items;
  });

  it('offers every unit of a recent delivered order for return', () => {
    expect(items.length).toBeGreaterThan(0);
    for (const i of items) expect(i.returnable).toBe(i.quantity);
  });

  it('starts a return and tells the customer the refund estimate', async () => {
    const res = await call('POST', `/orders/${number}/returns`, { items: items.map((i) => ({ orderItemId: i.id, quantity: i.quantity, reason: 'too_small' })) }, customer);
    expect(res.statusCode).toBe(201);
    rma = res.json().rmaNumber;
    expect(rma).toMatch(/^RMA-\d+$/);
    expect(res.json().refundEstimate).toBeGreaterThan(0);
    const after = (await call('GET', `/orders/${number}`, undefined, customer)).json();
    expect(after.items.every((i: { returnable: number }) => i.returnable === 0)).toBe(true);
    expect(after.returns[0]).toMatchObject({ rmaNumber: rma, status: 'requested' });
  });

  it('refuses to return the same units twice, or someone else’s order', async () => {
    const again = await call('POST', `/orders/${number}/returns`, { items: [{ orderItemId: items[0]!.id, quantity: 1, reason: 'other' }] }, customer);
    expect(again.statusCode).toBe(409);
    const stranger = await call('POST', `/orders/${number}/returns`, { items: [{ orderItemId: items[0]!.id, quantity: 1, reason: 'other' }] });
    expect(stranger.statusCode).toBe(404);
  });

  it('refuses returns after the 30-day window', async () => {
    const { rows } = await pool.query<{ number: string }>(
      `select o.number from orders o join users u on u.id = o.user_id join shipments s on s.order_id = o.id
       where u.email = 'demo@fadenwerk.example' and o.status = 'delivered' and s.delivered_at < now() - interval '31 days' limit 1`,
    );
    const old = (await call('GET', `/orders/${rows[0]!.number}`, undefined, customer)).json();
    expect(old.items.every((i: { returnable: number }) => i.returnable === 0)).toBe(true);
    const res = await call('POST', `/orders/${rows[0]!.number}/returns`, { items: [{ orderItemId: old.items[0].id, quantity: 1, reason: 'other' }] }, customer);
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('window_closed');
  });

  it('lets each role do only its step: warehouse receives and inspects, support refunds', async () => {
    expect((await call('POST', `/admin/returns/${rma}/status`, { to: 'received' }, staff.support)).statusCode).toBe(403);
    expect((await call('POST', `/admin/returns/${rma}/status`, { to: 'received' }, staff.warehouse)).statusCode).toBe(200);
    expect((await call('POST', `/admin/returns/${rma}/status`, { to: 'refunded' }, staff.warehouse)).statusCode).toBe(403);
    const inspected = await call('POST', `/admin/returns/${rma}/status`, { to: 'inspected' }, staff.warehouse);
    expect(inspected.json().allowedTransitions).toEqual([]); // warehouse can't decide
    const supportView = (await call('GET', `/admin/returns/${rma}`, undefined, staff.support)).json();
    expect(supportView.allowedTransitions).toEqual(['refunded', 'rejected']);
    expect((await call('POST', `/admin/returns/${rma}/status`, { to: 'rejected' }, staff.support)).statusCode).toBe(400); // needs a reason
  });

  it('refunds: money back, goods back on the shelf, a fully returned order becomes refunded', async () => {
    const stockBefore = await pool.query<{ id: number; on_hand: number }>(
      `select v.id, v.stock_on_hand as on_hand from variants v where v.id in (select variant_id from order_items where order_id = (select id from orders where number = $1)) order by v.id`,
      [number],
    );
    const res = await call('POST', `/admin/returns/${rma}/status`, { to: 'refunded' }, staff.support);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'refunded', refund: res.json().value, orderStatus: 'refunded' });
    expect(res.json().audit[0]).toMatchObject({ action: 'return.status_changed', actor: 'Tobias Reuter' });
    const stockAfter = await pool.query<{ id: number; on_hand: number }>(
      `select v.id, v.stock_on_hand as on_hand from variants v where v.id = any($1::int[]) order by v.id`,
      [stockBefore.rows.map((r) => r.id)],
    );
    const returned = items.reduce((s, i) => s + i.quantity, 0);
    const gained = stockAfter.rows.reduce((s, r, i) => s + r.on_hand - stockBefore.rows[i]!.on_hand, 0);
    expect(gained).toBe(returned);
    expect((await call('GET', `/orders/${number}`, undefined, customer)).json().returns[0]).toMatchObject({ status: 'refunded' });
  });

  it('lists the queue with counts per status', async () => {
    const res = (await call('GET', '/admin/returns?status=requested', undefined, staff.support)).json();
    expect(res.items.every((r: { status: string }) => r.status === 'requested')).toBe(true);
    expect(res.statusCounts.refunded).toBeGreaterThan(0);
  });
});

describe('deliveries', () => {
  it('lists parcels with late ones flagged, and carrier totals', async () => {
    const res = (await call('GET', '/admin/deliveries?late=true', undefined, staff.support)).json();
    expect(res.items.length).toBeGreaterThan(0);
    expect(res.items.every((d: { daysLate: number | null; deliveredAt: string | null }) => d.daysLate !== null && d.deliveredAt === null)).toBe(true);
    expect(res.byCarrier.length).toBeGreaterThan(0);
  });

  it('records simulated carrier scans; only the warehouse may scan; "delivered" completes the order', async () => {
    const parcel = (await call('GET', '/admin/deliveries?late=true&pageSize=10', undefined, staff.admin)).json().items[0];
    expect((await call('POST', `/admin/deliveries/${parcel.trackingNumber}/scan`, { status: 'out_for_delivery' }, staff.support)).statusCode).toBe(403);
    expect((await call('POST', `/admin/deliveries/${parcel.trackingNumber}/scan`, { status: 'out_for_delivery' }, staff.warehouse)).statusCode).toBe(204);
    expect((await call('POST', `/admin/deliveries/${parcel.trackingNumber}/scan`, { status: 'delivered' }, staff.warehouse)).statusCode).toBe(204);
    const order = (await call('GET', `/admin/orders/${parcel.orderNumber}`, undefined, staff.admin)).json();
    expect(order.status).toBe('delivered');
    expect(order.shipment.events[0].status).toBe('delivered');
    expect((await call('POST', `/admin/deliveries/${parcel.trackingNumber}/scan`, { status: 'in_transit' }, staff.warehouse)).statusCode).toBe(409);
  });
});

describe('live chat', () => {
  let guest: Record<string, string>;
  let conversationId: number;

  it('lets a guest start a chat, remembered by a private cookie', async () => {
    const res = await call('POST', '/chat/conversations', { name: 'Lena Brandt', email: 'lena.chat@example.com', message: 'Hi! Does the linen shirt run large?' });
    expect(res.statusCode).toBe(201);
    const cookie = res.cookies.find((c) => c.name === 'fw_chat')!;
    expect(cookie.httpOnly).toBe(true);
    guest = { fw_chat: cookie.value };
    conversationId = res.json().id;
    expect((await call('GET', '/chat/conversation', undefined, guest)).json().messages).toHaveLength(1);
    expect((await call('GET', '/chat/conversation')).json()).toBeNull();
  });

  it('shows the chat to support with an unread count; the warehouse has no inbox', async () => {
    const list = (await call('GET', '/admin/chats?filter=unassigned', undefined, staff.support)).json();
    expect(list.find((c: { id: number }) => c.id === conversationId)).toMatchObject({ customerName: 'Lena Brandt', unread: 1 });
    expect((await call('GET', '/admin/chats', undefined, staff.warehouse)).statusCode).toBe(403);
  });

  it('delivers messages live over WebSockets in both directions', async () => {
    const cookieHeader = (c: Record<string, string>) => Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; ');
    const staffSocket = await app.injectWS('/api/v1/admin/chats/ws', { headers: { cookie: cookieHeader(staff.support!) } });
    const guestSocket = await app.injectWS('/api/v1/chat/ws', { headers: { cookie: cookieHeader(guest) } });
    const next = (socket: typeof staffSocket, type: string) =>
      new Promise<Record<string, unknown>>((resolve) =>
        socket.on('message', (raw) => {
          const event = JSON.parse(String(raw));
          if (event.type === type) resolve(event);
        }),
      );

    const staffGotMessage = next(staffSocket, 'message');
    await call('POST', '/chat/messages', { body: 'I’m usually an M.' }, guest);
    expect(((await staffGotMessage).message as { body: string }).body).toBe('I’m usually an M.');

    const guestGotTyping = next(guestSocket, 'typing');
    staffSocket.send(JSON.stringify({ type: 'typing', conversationId }));
    expect(await guestGotTyping).toMatchObject({ from: 'staff', name: 'Tobias' });

    const guestGotReply = next(guestSocket, 'message');
    const reply = await call('POST', `/admin/chats/${conversationId}/messages`, { body: 'It runs relaxed, so M is right.' }, staff.support);
    expect(reply.statusCode).toBe(201);
    expect(await guestGotReply).toMatchObject({ message: { sender: 'staff', staffName: 'Tobias Reuter', body: 'It runs relaxed, so M is right.' } });

    staffSocket.terminate();
    guestSocket.terminate();
  });

  it('assigns the chat to whoever replied, clears unread, and can be closed', async () => {
    const detail = (await call('GET', `/admin/chats/${conversationId}`, undefined, staff.support)).json();
    expect(detail.assignedTo).toMatchObject({ name: 'Tobias Reuter' });
    expect(detail.unread).toBe(0);
    const closed = (await call('POST', `/admin/chats/${conversationId}/status`, { status: 'closed' }, staff.support)).json();
    expect(closed.status).toBe('closed');
  });

  it('refuses sockets without a session or from a foreign origin', async () => {
    const anonymous = await app.injectWS('/api/v1/admin/chats/ws');
    const code = await new Promise<number>((resolve) => anonymous.on('close', (c) => resolve(c)));
    expect(code).toBe(4401);
    const foreign = await app.injectWS('/api/v1/chat/ws', { headers: { origin: 'https://evil.example', cookie: `fw_chat=${guest.fw_chat}` } });
    expect(await new Promise<number>((resolve) => foreign.on('close', (c) => resolve(c)))).toBe(4403);
  });
});
