import type pg from 'pg';
import {
  can,
  canTransitionReturn,
  isWithinReturnWindow,
  permissionForReturnTransition,
  refundAmount,
  returnableQuantity,
  returnDeadline,
  type AdminReturnDetail,
  type AdminReturnsResponse,
  type AdminReturnsQuery,
  type OrderReturn,
  type OrderStatus,
  type ReturnRequestInput,
  type ReturnStatus,
  type SessionUser,
} from '@fadenwerk/shared';
import { writeAudit, type AuditRepository } from '../admin/audit';
import { hashToken } from '../auth/sessions';
import { ApiError } from '../errors';

export interface ReturnService {
  /** Customer: start a return for some units of a delivered order. */
  create(orderNumber: string, access: { userId?: number; token?: string }, input: ReturnRequestInput): Promise<{ rmaNumber: string; refundEstimate: number }>;
  list(query: AdminReturnsQuery): Promise<AdminReturnsResponse>;
  get(rma: string, viewer: SessionUser): Promise<AdminReturnDetail | null>;
  changeStatus(rma: string, to: 'received' | 'inspected' | 'refunded' | 'rejected', actor: SessionUser, note?: string): Promise<void>;
}

const longDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function createReturnService(pool: pg.Pool, audit: AuditRepository): ReturnService {
  return {
    async create(orderNumber, access, input) {
      const ids = input.items.map((i) => i.orderItemId);
      if (new Set(ids).size !== ids.length) throw new ApiError(400, 'duplicate_item', 'Each item can only be listed once.');

      const client = await pool.connect();
      try {
        await client.query('begin');
        const { rows } = await client.query<{ id: number; status: OrderStatus; user_id: number | null; access_token_hash: string | null; delivered_at: Date | null }>(
          `select o.id, o.status, o.user_id, o.access_token_hash,
                  (select max(delivered_at) from shipments s where s.order_id = o.id) as delivered_at
           from orders o where o.number = $1 for update of o`,
          [orderNumber],
        );
        const order = rows[0];
        const owner = order && access.userId !== undefined && order.user_id === access.userId;
        const tokenOk = order && !!access.token && !!order.access_token_hash && hashToken(access.token) === order.access_token_hash;
        if (!order || (!owner && !tokenOk)) throw new ApiError(404, 'not_found', 'We couldn’t find this order.');
        if (order.status !== 'delivered') throw new ApiError(409, 'not_returnable', 'Only delivered orders can be returned.');
        if (!isWithinReturnWindow(order.delivered_at)) {
          const closed = order.delivered_at ? ` It closed on ${longDate(returnDeadline(order.delivered_at))}.` : '';
          throw new ApiError(409, 'window_closed', `The 30-day return window for this order has closed.${closed}`);
        }

        const { rows: lines } = await client.query<{ id: number; quantity: number; unit: number; returned: number; name: string }>(
          `select oi.id, oi.quantity, oi.unit_price_cents as unit, oi.product_name as name,
                  (select coalesce(sum(ri.quantity), 0)::int from return_items ri join returns r on r.id = ri.return_id
                   where ri.order_item_id = oi.id and r.status <> 'rejected') as returned
           from order_items oi where oi.order_id = $1`,
          [order.id],
        );
        const priced: Array<{ unitPrice: number; quantity: number }> = [];
        for (const item of input.items) {
          const line = lines.find((l) => l.id === item.orderItemId);
          if (!line) throw new ApiError(400, 'unknown_item', 'One of the items isn’t part of this order.');
          const left = returnableQuantity({ quantity: line.quantity, alreadyReturned: line.returned });
          if (item.quantity > left) {
            throw new ApiError(409, 'too_many', left === 0 ? `${line.name} is already being returned.` : `You can return at most ${left} × ${line.name}.`);
          }
          priced.push({ unitPrice: line.unit, quantity: item.quantity });
        }

        const { rows: created } = await client.query<{ id: number; rma_number: string }>(
          `with next as (select nextval(pg_get_serial_sequence('returns', 'id')) as id)
           insert into returns (id, rma_number, order_id, status) select id, 'RMA-' || (20000 + id), $1, 'requested' from next
           returning id, rma_number`,
          [order.id],
        );
        const ret = created[0]!;
        for (const item of input.items) {
          await client.query('insert into return_items (return_id, order_item_id, quantity, reason, comment) values ($1, $2, $3, $4, $5)', [
            ret.id,
            item.orderItemId,
            item.quantity,
            item.reason,
            item.comment ?? null,
          ]);
        }
        await client.query('commit');
        return { rmaNumber: ret.rma_number, refundEstimate: refundAmount(priced) };
      } catch (error) {
        await client.query('rollback');
        throw error;
      } finally {
        client.release();
      }
    },

    async list(q) {
      const params: unknown[] = [];
      const p = (v: unknown) => {
        params.push(v);
        return `$${params.length}`;
      };
      const where: string[] = ['true'];
      if (q.q) {
        const like = p(`%${q.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
        where.push(`(r.rma_number ilike ${like} or o.number ilike ${like} or coalesce(u.name, o.shipping_address->>'name') ilike ${like})`);
      }
      const base = where.join(' and ');
      const withStatus = q.status ? `${base} and r.status = ${p(q.status)}` : base;
      const n = params.length;
      const [rows, counts, reasons] = await Promise.all([
        pool.query<{ rma_number: string; number: string; name: string; created_at: Date; status: ReturnStatus; units: number; value: number; reasons: string[]; total: number }>(
          `select r.rma_number, o.number, coalesce(u.name, o.shipping_address->>'name') as name, r.created_at, r.status,
                  sum(ri.quantity)::int as units, sum(ri.quantity * oi.unit_price_cents)::int as value,
                  array_agg(distinct ri.reason::text) as reasons, count(*) over ()::int as total
           from returns r
           join orders o on o.id = r.order_id
           left join users u on u.id = o.user_id
           join return_items ri on ri.return_id = r.id
           join order_items oi on oi.id = ri.order_item_id
           where ${withStatus}
           group by r.id, o.id, u.id
           order by r.created_at desc
           limit $${n + 1} offset $${n + 2}`,
          [...params, q.pageSize, (q.page - 1) * q.pageSize],
        ),
        pool.query<{ status: ReturnStatus; count: number }>(
          `select r.status, count(*)::int as count from returns r join orders o on o.id = r.order_id left join users u on u.id = o.user_id
           where ${base} group by r.status`,
          params.slice(0, q.q ? 1 : 0),
        ),
        // Why things come back: returned units per reason over the last 90 days
        pool.query<{ reason: string; units: number }>(
          `select ri.reason::text as reason, sum(ri.quantity)::int as units from return_items ri join returns r on r.id = ri.return_id
           where r.created_at > now() - interval '90 days' group by ri.reason order by units desc`,
        ),
      ]);
      const statusCounts = { requested: 0, received: 0, inspected: 0, refunded: 0, rejected: 0 } as Record<ReturnStatus, number>;
      for (const c of counts.rows) statusCounts[c.status] = c.count;
      const total = rows.rows[0]?.total ?? 0;
      return {
        items: rows.rows.map((r) => ({
          rmaNumber: r.rma_number,
          orderNumber: r.number,
          customerName: r.name,
          createdAt: r.created_at.toISOString(),
          status: r.status,
          units: r.units,
          value: r.value,
          reasons: r.reasons,
        })),
        total,
        page: q.page,
        pageSize: q.pageSize,
        pageCount: Math.max(1, Math.ceil(total / q.pageSize)),
        statusCounts,
        reasons: reasons.rows,
      };
    },

    async get(rma, viewer) {
      const { rows } = await pool.query<{
        rma_number: string;
        status: ReturnStatus;
        created_at: Date;
        updated_at: Date;
        refund_cents: number | null;
        note: string | null;
        number: string;
        order_status: OrderStatus;
        delivered_at: Date | null;
        user_id: number | null;
        name: string;
        email: string;
        items: OrderReturn['items'] & Array<{ comment: string | null }>;
      }>(
        `select r.rma_number, r.status, r.created_at, r.updated_at, r.refund_cents, r.note, o.number, o.status as order_status,
                (select max(delivered_at) from shipments s where s.order_id = o.id) as delivered_at,
                o.user_id, coalesce(u.name, o.shipping_address->>'name') as name, o.email,
                (select json_agg(json_build_object('name', oi.product_name, 'colour', oi.colour_name, 'size', oi.size_label,
                        'quantity', ri.quantity, 'reason', ri.reason, 'unitPrice', oi.unit_price_cents, 'comment', ri.comment) order by ri.id)
                 from return_items ri join order_items oi on oi.id = ri.order_item_id where ri.return_id = r.id) as items
         from returns r join orders o on o.id = r.order_id left join users u on u.id = o.user_id
         where r.rma_number = $1`,
        [rma],
      );
      const r = rows[0];
      if (!r) return null;
      const next: Array<'received' | 'inspected' | 'refunded' | 'rejected'> = ['received', 'inspected', 'refunded', 'rejected'];
      return {
        rmaNumber: r.rma_number,
        status: r.status,
        createdAt: r.created_at.toISOString(),
        updatedAt: r.updated_at.toISOString(),
        refund: r.refund_cents,
        note: r.note,
        items: r.items ?? [],
        orderNumber: r.number,
        orderStatus: r.order_status,
        deliveredAt: r.delivered_at?.toISOString() ?? null,
        customer: { id: r.user_id, name: r.name, email: r.email },
        value: refundAmount(r.items ?? []),
        allowedTransitions: next.filter((to) => {
          const permission = permissionForReturnTransition(to);
          return canTransitionReturn(r.status, to) && permission !== null && can(viewer.role, permission);
        }),
        audit: await audit.forEntity('return', r.rma_number),
      };
    },

    async changeStatus(rma, to, actor, note) {
      const permission = permissionForReturnTransition(to);
      if (!permission || !can(actor.role, permission)) throw new ApiError(403, 'forbidden', 'Your role doesn’t allow this step.');
      const client = await pool.connect();
      try {
        await client.query('begin');
        const { rows } = await client.query<{ id: number; status: ReturnStatus; order_id: number; order_status: OrderStatus; number: string }>(
          `select r.id, r.status, r.order_id, o.status as order_status, o.number
           from returns r join orders o on o.id = r.order_id where r.rma_number = $1 for update of r, o`,
          [rma],
        );
        const ret = rows[0];
        if (!ret) throw new ApiError(404, 'not_found', 'This return doesn’t exist.');
        if (!canTransitionReturn(ret.status, to)) {
          throw new ApiError(409, 'invalid_transition', `A return that is ${ret.status} can’t be marked ${to}.`);
        }

        let refund: number | null = null;
        if (to === 'refunded') {
          const { rows: items } = await client.query<{ variant_id: number; quantity: number; unit: number }>(
            `select oi.variant_id, ri.quantity, oi.unit_price_cents as unit
             from return_items ri join order_items oi on oi.id = ri.order_item_id where ri.return_id = $1`,
            [ret.id],
          );
          refund = refundAmount(items.map((i) => ({ unitPrice: i.unit, quantity: i.quantity })));
          // Inspected goods go back on the shelf
          for (const i of items) {
            await client.query('update variants set stock_on_hand = stock_on_hand + $2 where id = $1', [i.variant_id, i.quantity]);
          }
          // Everything returned and refunded? Then the whole order is refunded (revenue drops to zero for it).
          const { rows: left } = await client.query<{ remaining: number }>(
            `select coalesce(sum(oi.quantity - coalesce((
                select sum(ri.quantity) from return_items ri join returns r on r.id = ri.return_id
                where ri.order_item_id = oi.id and (r.status = 'refunded' or r.id = $2)), 0)), 0)::int as remaining
             from order_items oi where oi.order_id = $1`,
            [ret.order_id, ret.id],
          );
          if ((left[0]?.remaining ?? 1) <= 0 && ret.order_status === 'delivered') {
            await client.query(`update orders set status = 'refunded', updated_at = now() where id = $1`, [ret.order_id]);
            await client.query(`insert into order_status_history (order_id, from_status, to_status, changed_by) values ($1, 'delivered', 'refunded', $2)`, [
              ret.order_id,
              actor.id,
            ]);
            await client.query(`update payments set status = 'refunded' where order_id = $1`, [ret.order_id]);
          }
        }

        await client.query(
          `update returns set status = $2, updated_at = now(), refund_cents = coalesce($3, refund_cents), note = coalesce($4, note) where id = $1`,
          [ret.id, to, refund, to === 'rejected' ? (note ?? null) : null],
        );
        await writeAudit(client, { actorId: actor.id, action: 'return.status_changed', entityType: 'return', entityId: rma, data: { from: ret.status, to, note, refund, order: ret.number } });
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
