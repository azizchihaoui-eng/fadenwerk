import type pg from 'pg';
import { SHIPMENT_STATUSES, type DeliveriesQuery, type DeliveriesResponse, type SessionUser, type ShipmentStatus } from '@fadenwerk/shared';
import { ApiError } from '../errors';
import { writeAudit } from './audit';
import type { AdminOrderRepository } from './orders';

export interface DeliveryRepository {
  list(query: DeliveriesQuery): Promise<DeliveriesResponse>;
  /** Simulated carrier scan; "delivered" goes through the order workflow so the order is marked delivered too. */
  scan(trackingNumber: string, status: 'in_transit' | 'out_for_delivery' | 'delivered' | 'exception', actor: SessionUser, description?: string): Promise<void>;
}

const DAY = 24 * 60 * 60 * 1000;
const DESCRIPTIONS: Record<string, string> = {
  in_transit: 'Parcel is on its way',
  out_for_delivery: 'Out for delivery',
  exception: 'Delivery problem: carrier will try again',
};

export function createDeliveryRepository(pool: pg.Pool, orders: AdminOrderRepository): DeliveryRepository {
  return {
    async list(q) {
      const params: unknown[] = [];
      const p = (v: unknown) => {
        params.push(v);
        return `$${params.length}`;
      };
      const where = ['true'];
      if (q.carrier) where.push(`s.carrier = ${p(q.carrier)}`);
      if (q.late) where.push('s.delivered_at is null and s.expected_at < now()');
      if (q.q) {
        const like = p(`%${q.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
        where.push(`(s.tracking_number ilike ${like} or o.number ilike ${like})`);
      }
      const base = where.join(' and ');
      const filtered = q.status ? `${base} and s.status = ${p(q.status)}` : base;
      const n = params.length;
      const baseParams = params.slice(0, n - (q.status ? 1 : 0));

      const [rows, counts, carriers] = await Promise.all([
        pool.query<{
          tracking_number: string;
          carrier: string;
          number: string;
          city: string;
          status: ShipmentStatus;
          shipped_at: Date;
          expected_at: Date;
          delivered_at: Date | null;
          last_event: { description: string; location: string | null; at: string } | null;
          total: number;
        }>(
          `select s.tracking_number, s.carrier, o.number, o.shipping_address->>'city' as city, s.status, s.shipped_at, s.expected_at, s.delivered_at,
                  (select json_build_object('description', e.description, 'location', e.location, 'at', e.occurred_at)
                   from shipment_events e where e.shipment_id = s.id order by e.occurred_at desc limit 1) as last_event,
                  count(*) over ()::int as total
           from shipments s join orders o on o.id = s.order_id
           where ${filtered}
           -- Parcels still on the way first, the most overdue at the top
           order by (s.delivered_at is null) desc, case when s.delivered_at is null then s.expected_at end asc, s.shipped_at desc
           limit $${n + 1} offset $${n + 2}`,
          [...params, q.pageSize, (q.page - 1) * q.pageSize],
        ),
        pool.query<{ status: ShipmentStatus; count: number }>(
          `select s.status, count(*)::int as count from shipments s join orders o on o.id = s.order_id where ${base} group by s.status`,
          baseParams,
        ),
        pool.query<{ carrier: string; on_the_way: number; late: number; delivered: number; on_time: number }>(
          `select s.carrier,
                  count(*) filter (where s.delivered_at is null)::int as on_the_way,
                  count(*) filter (where s.delivered_at is null and s.expected_at < now())::int as late,
                  count(*) filter (where s.delivered_at is not null)::int as delivered,
                  count(*) filter (where s.delivered_at is not null and s.delivered_at <= s.expected_at)::int as on_time
           from shipments s where s.shipped_at > now() - interval '90 days'
           group by s.carrier order by s.carrier`,
        ),
      ]);

      const now = Date.now();
      const statusCounts = Object.fromEntries(SHIPMENT_STATUSES.map((s) => [s, 0])) as Record<ShipmentStatus, number>;
      for (const c of counts.rows) statusCounts[c.status] = c.count;
      const total = rows.rows[0]?.total ?? 0;
      return {
        items: rows.rows.map((r) => {
          const end = r.delivered_at?.getTime() ?? now;
          const over = end - r.expected_at.getTime();
          return {
            trackingNumber: r.tracking_number,
            carrier: r.carrier,
            orderNumber: r.number,
            city: r.city,
            status: r.status,
            shippedAt: r.shipped_at.toISOString(),
            expectedAt: r.expected_at.toISOString(),
            deliveredAt: r.delivered_at?.toISOString() ?? null,
            daysLate: over > 0 ? Math.max(1, Math.ceil(over / DAY)) : null,
            lastEvent: r.last_event,
          };
        }),
        total,
        page: q.page,
        pageSize: q.pageSize,
        pageCount: Math.max(1, Math.ceil(total / q.pageSize)),
        statusCounts,
        byCarrier: carriers.rows.map((c) => ({ carrier: c.carrier, onTheWay: c.on_the_way, late: c.late, delivered: c.delivered, deliveredOnTime: c.on_time })),
      };
    },

    async scan(trackingNumber, status, actor, description) {
      const { rows } = await pool.query<{ id: number; number: string; delivered_at: Date | null; city: string }>(
        `select s.id, o.number, s.delivered_at, o.shipping_address->>'city' as city
         from shipments s join orders o on o.id = s.order_id where s.tracking_number = $1`,
        [trackingNumber],
      );
      const shipment = rows[0];
      if (!shipment) throw new ApiError(404, 'not_found', `There is no parcel ${trackingNumber}.`);
      if (shipment.delivered_at) throw new ApiError(409, 'already_delivered', 'This parcel has already been delivered.');

      if (status === 'delivered') {
        await orders.changeStatus(shipment.number, 'delivered', actor, 'Carrier scan: delivered');
        return;
      }
      const client = await pool.connect();
      try {
        await client.query('begin');
        await client.query(
          `insert into shipment_events (shipment_id, status, description, location, occurred_at) values ($1, $2, $3, $4, now())`,
          [shipment.id, status, description ?? DESCRIPTIONS[status], status === 'out_for_delivery' ? shipment.city : 'Carrier hub'],
        );
        await client.query('update shipments set status = $2 where id = $1', [shipment.id, status]);
        await writeAudit(client, { actorId: actor.id, action: 'shipment.scanned', entityType: 'shipment', entityId: trackingNumber, data: { status, order: shipment.number } });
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
