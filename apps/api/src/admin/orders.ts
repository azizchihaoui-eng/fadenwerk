import { randomInt } from 'node:crypto';
import type pg from 'pg';
import {
  allowedTransitions,
  can,
  canTransition,
  ORDER_STATUSES,
  permissionForTransition,
  stockEffect,
  type AdminOrderDetail,
  type AdminOrdersQuery,
  type AdminOrdersResponse,
  type OrderStatus,
  type SalesChannel,
  type SessionUser,
} from '@fadenwerk/shared';
import type { OrderRepository } from '../account/orders';
import { ApiError } from '../errors';
import { writeAudit, type AuditRepository } from './audit';

export interface AdminOrderRepository {
  list(query: AdminOrdersQuery): Promise<AdminOrdersResponse>;
  get(number: string, viewer: SessionUser): Promise<AdminOrderDetail | null>;
  changeStatus(number: string, to: OrderStatus, actor: SessionUser, note?: string): Promise<void>;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  paid: 'paid',
  packed: 'packed',
  shipped: 'shipped',
  delivered: 'delivered',
  cancelled: 'cancelled',
  refunded: 'refunded',
};

const SORTS: Record<AdminOrdersQuery['sort'], string> = {
  newest: 'o.placed_at desc, o.id desc',
  oldest: 'o.placed_at asc, o.id asc',
  'total-desc': 'o.total_cents desc, o.id desc',
  'total-asc': 'o.total_cents asc, o.id asc',
};

/** WHERE clause for the order list; `withStatus: false` gives counts for the status tabs. */
function orderFilter(q: AdminOrdersQuery, withStatus: boolean) {
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  const where = ['true'];
  if (withStatus && q.status.length) where.push(`o.status = any(${p(q.status)}::order_status[])`);
  if (q.channel.length) where.push(`o.channel = any(${p(q.channel)}::sales_channel[])`);
  if (q.q) {
    const like = p(`%${q.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
    where.push(`(o.number ilike ${like} or o.email ilike ${like} or o.shipping_address->>'name' ilike ${like})`);
  }
  if (q.late) where.push(`exists (select 1 from shipments s where s.order_id = o.id and s.delivered_at is null and s.expected_at < now())`);
  if (q.from) where.push(`o.placed_at >= ${p(q.from)}::date`);
  if (q.to) where.push(`o.placed_at < ${p(q.to)}::date + 1`);
  return { text: where.join(' and '), params };
}

const CARRIERS = [
  { name: 'Postline', prefix: 'PL' },
  { name: 'Velo Express', prefix: 'VE' },
];

export function createAdminOrderRepository(pool: pg.Pool, orders: OrderRepository, audit: AuditRepository): AdminOrderRepository {
  return {
    async list(q) {
      const filter = orderFilter(q, true);
      const n = filter.params.length;
      const tabs = orderFilter(q, false);
      const [rows, counts] = await Promise.all([
        pool.query<{
          number: string;
          placed_at: Date;
          user_id: number | null;
          name: string;
          email: string;
          channel: SalesChannel;
          item_count: number;
          total_cents: number;
          status: OrderStatus;
          shipping_method: 'standard' | 'express';
          late: boolean;
          total: number;
        }>(
          `select o.number, o.placed_at, o.user_id, coalesce(u.name, o.shipping_address->>'name') as name, o.email, o.channel,
                  (select sum(quantity)::int from order_items where order_id = o.id) as item_count,
                  o.total_cents, o.status, o.shipping_method,
                  exists (select 1 from shipments s where s.order_id = o.id and s.delivered_at is null and s.expected_at < now()) as late,
                  count(*) over ()::int as total
           from orders o left join users u on u.id = o.user_id
           where ${filter.text}
           order by ${SORTS[q.sort]}
           limit $${n + 1} offset $${n + 2}`,
          [...filter.params, q.pageSize, (q.page - 1) * q.pageSize],
        ),
        pool.query<{ status: OrderStatus; count: number }>(
          `select o.status, count(*)::int as count from orders o where ${tabs.text} group by o.status`,
          tabs.params,
        ),
      ]);
      const statusCounts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
      for (const c of counts.rows) statusCounts[c.status] = c.count;
      const total = rows.rows[0]?.total ?? 0;
      return {
        items: rows.rows.map((r) => ({
          number: r.number,
          placedAt: r.placed_at.toISOString(),
          customer: { id: r.user_id, name: r.name, email: r.email },
          channel: r.channel,
          itemCount: r.item_count,
          total: r.total_cents,
          status: r.status,
          shippingMethod: r.shipping_method,
          late: r.late,
        })),
        total,
        page: q.page,
        pageSize: q.pageSize,
        pageCount: Math.max(1, Math.ceil(total / q.pageSize)),
        statusCounts,
      };
    },

    async get(number, viewer) {
      const detail = await orders.getForViewer(number, { staff: true });
      if (!detail) return null;
      const { rows } = await pool.query<{ channel: SalesChannel; user_id: number | null; name: string; order_count: number }>(
        `select o.channel, o.user_id, coalesce(u.name, o.shipping_address->>'name') as name,
                (select count(*)::int from orders x where lower(x.email) = lower(o.email)) as order_count
         from orders o left join users u on u.id = o.user_id where o.number = $1`,
        [number],
      );
      const extra = rows[0]!;
      return {
        ...detail,
        channel: extra.channel,
        customer: { id: extra.user_id, name: extra.name, email: detail.email, orderCount: extra.order_count },
        // Only the next steps this person's role may take
        allowedTransitions: allowedTransitions(detail.status).filter((to) => {
          const permission = permissionForTransition(to);
          return permission !== null && can(viewer.role, permission);
        }),
        audit: await audit.forEntity('order', number),
      };
    },

    async changeStatus(number, to, actor, note) {
      const permission = permissionForTransition(to);
      if (!permission) throw new ApiError(409, 'invalid_transition', `Orders can’t be set to “${to}” here. Refunds go through returns.`);
      if (!can(actor.role, permission)) throw new ApiError(403, 'forbidden', 'Your role doesn’t allow this change.');

      const client = await pool.connect();
      try {
        await client.query('begin');
        const { rows } = await client.query<{ id: number; status: OrderStatus; shipping_method: 'standard' | 'express'; city: string }>(
          `select id, status, shipping_method, shipping_address->>'city' as city from orders where number = $1 for update`,
          [number],
        );
        const order = rows[0];
        if (!order) throw new ApiError(404, 'not_found', 'This order doesn’t exist.');
        const from = order.status;
        if (!canTransition(from, to)) {
          throw new ApiError(409, 'invalid_transition', `An order that is ${STATUS_LABEL[from]} can’t be marked ${STATUS_LABEL[to]}.`, { from, to });
        }

        // Stock: shipping takes units out of the warehouse, cancelling releases the reservation
        const effect = stockEffect(from, to);
        if (effect.onHand !== 0 || effect.reserved !== 0) {
          await client.query(
            `update variants v
             set stock_on_hand = greatest(0, v.stock_on_hand + $2 * i.qty),
                 stock_reserved = greatest(0, v.stock_reserved + $3 * i.qty)
             from (select variant_id, sum(quantity)::int as qty from order_items where order_id = $1 group by variant_id) i
             where v.id = i.variant_id`,
            [order.id, effect.onHand, effect.reserved],
          );
        }

        if (to === 'shipped') {
          const carrier = CARRIERS[order.shipping_method === 'express' ? 1 : 0]!;
          const days = order.shipping_method === 'express' ? 1 : 3;
          const { rows: shipment } = await client.query<{ id: number }>(
            `insert into shipments (order_id, carrier, tracking_number, status, shipped_at, expected_at)
             values ($1, $2, $3, 'label_created', now(), now() + ($4 || ' days')::interval) returning id`,
            [order.id, carrier.name, `${carrier.prefix}${randomInt(100_000_000, 999_999_999)}DE`, String(days)],
          );
          await client.query(
            `insert into shipment_events (shipment_id, status, description, location, occurred_at)
             values ($1, 'label_created', $2, 'Fadenwerk warehouse, Hamburg', now())`,
            [shipment[0]!.id, `Label created, handed to ${carrier.name}`],
          );
        }
        if (to === 'delivered') {
          const { rows: shipment } = await client.query<{ id: number }>(
            `update shipments set status = 'delivered', delivered_at = now() where order_id = $1 and delivered_at is null returning id`,
            [order.id],
          );
          for (const s of shipment) {
            await client.query(
              `insert into shipment_events (shipment_id, status, description, location, occurred_at) values ($1, 'delivered', 'Delivered', $2, now())`,
              [s.id, order.city],
            );
          }
        }
        if (to === 'cancelled') {
          await client.query(`update payments set status = 'refunded' where order_id = $1 and status in ('captured', 'authorized')`, [order.id]);
        }

        await client.query('update orders set status = $2, updated_at = now() where id = $1', [order.id, to]);
        await client.query('insert into order_status_history (order_id, from_status, to_status, changed_by) values ($1, $2, $3, $4)', [
          order.id,
          from,
          to,
          actor.id,
        ]);
        await writeAudit(client, { actorId: actor.id, action: 'order.status_changed', entityType: 'order', entityId: number, data: { from, to, note } });
        await client.query('commit');
      } catch (error) {
        await client.query('rollback');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
