import {
  isWithinReturnWindow,
  returnableQuantity,
  returnDeadline,
  type OrderReturn,
  type OrderDetail,
  type OrderStatus,
  type OrderSummary,
} from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';
import { hashToken } from '../auth/sessions';

export interface OrderAccess {
  userId?: number;
  token?: string;
  /** Back office: staff may read any order (permission checked in the route). */
  staff?: boolean;
}

export interface OrderRepository {
  listForUser(userId: number): Promise<OrderSummary[]>;
  /** The order if the caller owns it (signed in) or holds its access token (guest); otherwise null. */
  getForViewer(number: string, access: OrderAccess): Promise<OrderDetail | null>;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export function createOrderRepository(db: Queryable): OrderRepository {
  return {
    async listForUser(userId) {
      const { rows } = await db.query<{
        number: string;
        placed_at: Date;
        status: OrderStatus;
        total_cents: number;
        item_count: number;
        preview: OrderSummary['preview'];
      }>(
        `select o.number, o.placed_at, o.status, o.total_cents,
                (select sum(quantity)::int from order_items where order_id = o.id) as item_count,
                (select json_agg(x) from (
                   select oi.product_name as name, c.slug as category, co.hex as "colourHex"
                   from order_items oi
                   join variants v on v.id = oi.variant_id
                   join products p on p.id = v.product_id
                   join categories c on c.id = p.category_id
                   join colours co on co.id = v.colour_id
                   where oi.order_id = o.id order by oi.id limit 3) x) as preview
         from orders o
         where o.user_id = $1
         order by o.placed_at desc
         limit 50`,
        [userId],
      );
      return rows.map((r) => ({
        number: r.number,
        placedAt: r.placed_at.toISOString(),
        status: r.status,
        total: r.total_cents,
        itemCount: r.item_count,
        preview: r.preview ?? [],
      }));
    },

    async getForViewer(number, access) {
      const { rows } = await db.query<{
        id: number;
        number: string;
        user_id: number | null;
        access_token_hash: string | null;
        placed_at: Date;
        status: OrderStatus;
        email: string;
        shipping_method: 'standard' | 'express';
        subtotal_cents: number;
        shipping_cents: number;
        total_cents: number;
        shipping_address: OrderDetail['shippingAddress'];
      }>(
        `select id, number, user_id, access_token_hash, placed_at, status, email, shipping_method,
                subtotal_cents, shipping_cents, total_cents, shipping_address
         from orders where number = $1`,
        [number],
      );
      const order = rows[0];
      if (!order) return null;
      const owner = access.userId !== undefined && order.user_id === access.userId;
      const tokenOk = !!access.token && !!order.access_token_hash && hashToken(access.token) === order.access_token_hash;
      if (!owner && !tokenOk && !access.staff) return null; // same answer as "not found": don't reveal that it exists

      const [items, history, shipment, payment, returns] = await Promise.all([
        db.query<{ id: number; slug: string; name: string; category: string; colour: string; hex: string; size: string; unit: number; qty: number; returned: number }>(
          `select oi.id, p.slug, oi.product_name as name, c.slug as category, oi.colour_name as colour, co.hex,
                  oi.size_label as size, oi.unit_price_cents as unit, oi.quantity as qty,
                  (select coalesce(sum(ri.quantity), 0)::int from return_items ri join returns r on r.id = ri.return_id
                   where ri.order_item_id = oi.id and r.status <> 'rejected') as returned
           from order_items oi
           join variants v on v.id = oi.variant_id
           join products p on p.id = v.product_id
           join categories c on c.id = p.category_id
           join colours co on co.id = v.colour_id
           where oi.order_id = $1 order by oi.id`,
          [order.id],
        ),
        db.query<{ status: OrderStatus; at: Date }>(
          'select to_status as status, changed_at as at from order_status_history where order_id = $1 order by changed_at, id',
          [order.id],
        ),
        db.query<{
          id: number;
          carrier: string;
          tracking_number: string;
          status: string;
          shipped_at: Date;
          expected_at: Date;
          delivered_at: Date | null;
          events: Array<{ status: string; description: string; location: string | null; occurredAt: string }> | null;
        }>(
          `select s.id, s.carrier, s.tracking_number, s.status, s.shipped_at, s.expected_at, s.delivered_at,
                  (select json_agg(json_build_object('status', e.status, 'description', e.description,
                                                     'location', e.location, 'occurredAt', e.occurred_at)
                                   order by e.occurred_at desc)
                   from shipment_events e where e.shipment_id = s.id) as events
           from shipments s where s.order_id = $1 order by s.id limit 1`,
          [order.id],
        ),
        db.query<{ method: 'card' | 'invoice'; card_brand: string | null; card_last4: string | null }>(
          'select method, card_brand, card_last4 from payments where order_id = $1 order by id limit 1',
          [order.id],
        ),
        db.query<{ rma_number: string; status: OrderReturn['status']; created_at: Date; updated_at: Date; refund_cents: number | null; note: string | null; items: OrderReturn['items'] }>(
          `select r.rma_number, r.status, r.created_at, r.updated_at, r.refund_cents, r.note,
                  (select json_agg(json_build_object('name', oi.product_name, 'colour', oi.colour_name, 'size', oi.size_label,
                                                     'quantity', ri.quantity, 'reason', ri.reason, 'unitPrice', oi.unit_price_cents) order by ri.id)
                   from return_items ri join order_items oi on oi.id = ri.order_item_id where ri.return_id = r.id) as items
           from returns r where r.order_id = $1 order by r.created_at desc`,
          [order.id],
        ),
      ]);

      const s = shipment.rows[0];
      const p = payment.rows[0];
      // Business rule: delivered orders can be returned for 30 days, unit by unit
      const canReturn = order.status === 'delivered' && isWithinReturnWindow(s?.delivered_at ?? null);
      return {
        number: order.number,
        placedAt: order.placed_at.toISOString(),
        status: order.status,
        email: order.email,
        shippingMethod: order.shipping_method,
        payment: { method: p?.method ?? 'card', brand: p?.card_brand ?? null, last4: p?.card_last4 ?? null },
        subtotal: order.subtotal_cents,
        shipping: order.shipping_cents,
        total: order.total_cents,
        shippingAddress: order.shipping_address,
        items: items.rows.map((i) => ({
          id: i.id,
          productSlug: i.slug,
          name: i.name,
          category: i.category,
          colour: i.colour,
          colourHex: i.hex,
          size: i.size,
          unitPrice: i.unit,
          quantity: i.qty,
          lineTotal: i.unit * i.qty,
          returnable: canReturn ? returnableQuantity({ quantity: i.qty, alreadyReturned: i.returned }) : 0,
        })),
        history: history.rows.map((h) => ({ status: h.status, at: h.at.toISOString() })),
        shipment: s
          ? {
              carrier: s.carrier,
              trackingNumber: s.tracking_number,
              status: s.status,
              shippedAt: s.shipped_at.toISOString(),
              expectedAt: s.expected_at.toISOString(),
              deliveredAt: iso(s.delivered_at),
              events: s.events ?? [],
            }
          : null,
        returnDeadline: s?.delivered_at ? returnDeadline(s.delivered_at).toISOString() : null,
        returns: returns.rows.map((r) => ({
          rmaNumber: r.rma_number,
          status: r.status,
          createdAt: r.created_at.toISOString(),
          updatedAt: r.updated_at.toISOString(),
          refund: r.refund_cents,
          note: r.note,
          items: r.items ?? [],
        })),
      };
    },
  };
}
