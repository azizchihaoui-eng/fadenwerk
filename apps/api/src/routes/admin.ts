import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  adminOrdersQuerySchema,
  auditQuerySchema,
  bulkStatusSchema,
  customersQuerySchema,
  inventoryQuerySchema,
  isStaffRole,
  orderNumberSchema,
  overviewQuerySchema,
  restockSchema,
  skuSchema,
  staffLoginSchema,
  statusChangeSchema,
} from '@fadenwerk/shared';
import { can } from '@fadenwerk/shared';
import type { AuditRepository } from '../admin/audit';
import { writeAudit } from '../admin/audit';
import type { CustomerRepository } from '../admin/customers';
import type { InventoryRepository } from '../admin/inventory';
import type { AdminOrderRepository } from '../admin/orders';
import type { OverviewRepository } from '../admin/overview';
import { requireStaff, setStaffCookie, STAFF_COOKIE, toStaffUser } from '../admin/staff';
import { verifyPassword } from '../auth/password';
import type { SessionStore } from '../auth/sessions';
import type { UserRepository } from '../auth/users';
import { ApiError } from '../errors';
import type { Queryable } from '@fadenwerk/db';

export interface AdminDeps {
  db: Queryable;
  users: UserRepository;
  sessions: SessionStore;
  overview: OverviewRepository;
  adminOrders: AdminOrderRepository;
  inventory: InventoryRepository;
  customers: CustomerRepository;
  audit: AuditRepository;
  secureCookies: boolean;
}

export const adminRoutes: FastifyPluginAsync<AdminDeps> = async (app, deps) => {
  const { users, sessions, overview, adminOrders, inventory, customers, audit, secureCookies, db } = deps;

  // Back-office data is never cached anywhere
  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'private, no-store');
  });

  // ---------- Auth ----------
  app.post('/admin/auth/login', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request, reply) => {
    const input = staffLoginSchema.parse(request.body ?? {});
    const found = await users.findByEmail(input.email);
    const ok = await verifyPassword(found?.passwordHash, input.password);
    // Customers get the same answer as a wrong password: the back office doesn't reveal who has an account
    if (!found || !ok || !isStaffRole(found.role)) {
      throw new ApiError(401, 'invalid_credentials', 'That e-mail and password don’t match a staff account.');
    }
    await sessions.destroy(request.cookies[STAFF_COOKIE]);
    const { token } = await sessions.create(found.id, request.headers['user-agent']);
    setStaffCookie(reply, token, secureCookies);
    await users.recordLogin(found.id);
    await writeAudit(db, { actorId: found.id, action: 'staff.signed_in', entityType: 'staff', entityId: String(found.id) });
    return toStaffUser(found);
  });

  app.post('/admin/auth/logout', async (request, reply) => {
    await sessions.destroy(request.cookies[STAFF_COOKIE]);
    reply.clearCookie(STAFF_COOKIE, { path: '/' });
    return reply.status(204).send();
  });

  app.get('/admin/auth/me', async (request) => toStaffUser(requireStaff(request)));

  // ---------- Overview ----------
  app.get('/admin/overview', async (request) => {
    requireStaff(request, 'overview.view');
    const { period } = overviewQuerySchema.parse(request.query);
    return overview.get(period);
  });

  // ---------- Orders ----------
  app.get('/admin/orders', async (request) => {
    requireStaff(request, 'orders.view');
    return adminOrders.list(adminOrdersQuerySchema.parse(request.query));
  });

  app.get('/admin/orders/:number', async (request) => {
    const staff = requireStaff(request, 'orders.view');
    const number = orderNumberSchema.parse((request.params as { number: string }).number);
    const order = await adminOrders.get(number, staff);
    if (!order) throw new ApiError(404, 'not_found', 'This order doesn’t exist.');
    return order;
  });

  app.post('/admin/orders/:number/status', async (request) => {
    const staff = requireStaff(request, 'orders.view');
    const number = orderNumberSchema.parse((request.params as { number: string }).number);
    const { to, note } = statusChangeSchema.parse(request.body ?? {});
    await adminOrders.changeStatus(number, to, staff, note);
    return adminOrders.get(number, staff);
  });

  /** "Mark 12 as packed": each order changes on its own, so one problem doesn't block the rest. */
  app.post('/admin/orders/bulk-status', async (request) => {
    const staff = requireStaff(request, 'orders.fulfil');
    const { numbers, to } = bulkStatusSchema.parse(request.body ?? {});
    const results: Array<{ number: string; ok: boolean; message?: string }> = [];
    for (const number of numbers) {
      try {
        await adminOrders.changeStatus(number, to, staff);
        results.push({ number, ok: true });
      } catch (error) {
        results.push({ number, ok: false, message: error instanceof ApiError ? error.message : 'Unexpected error' });
      }
    }
    return { results, changed: results.filter((r) => r.ok).length };
  });

  // ---------- Inventory ----------
  app.get('/admin/inventory', async (request) => {
    requireStaff(request, 'inventory.view');
    return inventory.list(inventoryQuerySchema.parse(request.query));
  });

  app.post('/admin/inventory/:sku/restock', async (request) => {
    const staff = requireStaff(request, 'inventory.restock');
    const { sku } = z.object({ sku: skuSchema }).parse(request.params);
    const { quantity, note } = restockSchema.parse(request.body ?? {});
    return inventory.restock(sku, quantity, staff, note);
  });

  // ---------- Team ----------
  // Everyone in the back office sees who is on the team and their roles.
  // When each person last signed in, and whether they have an open session, only admins see (team.activity).
  app.get('/admin/team', async (request) => {
    const staff = requireStaff(request, 'team.view');
    const activity = can(staff.role, 'team.activity');
    const { rows } = await db.query<{ id: number; name: string; email: string; role: string; last_login_at: Date | null; signed_in: boolean }>(
      `select u.id, u.name, u.email, u.role, u.last_login_at,
              exists (select 1 from sessions s where s.user_id = u.id and s.expires_at > now()) as signed_in
       from users u where u.role <> 'customer'
       order by array_position(array['admin','support','warehouse','viewer']::user_role[], u.role), u.name`,
    );
    return {
      showsActivity: activity,
      members: rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        role: r.role,
        isYou: r.id === staff.id,
        ...(activity ? { lastLoginAt: r.last_login_at?.toISOString() ?? null, signedIn: r.signed_in } : {}),
      })),
    };
  });

  // ---------- Customers ----------
  app.get('/admin/customers', async (request) => {
    requireStaff(request, 'customers.view');
    return customers.list(customersQuerySchema.parse(request.query));
  });

  app.get('/admin/customers/:id', async (request) => {
    requireStaff(request, 'customers.view');
    const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(request.params);
    const customer = await customers.get(id);
    if (!customer) throw new ApiError(404, 'not_found', 'This customer doesn’t exist.');
    return customer;
  });

  // ---------- Audit log ----------
  app.get('/admin/audit', async (request) => {
    requireStaff(request, 'audit.view');
    return audit.list(auditQuerySchema.parse(request.query));
  });
};
