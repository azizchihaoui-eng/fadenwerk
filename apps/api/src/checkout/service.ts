import type pg from 'pg';
import {
  shippingCost,
  type CheckoutInput,
  type PlaceOrderResponse,
  type SessionUser,
} from '@fadenwerk/shared';
import { hashToken, newToken } from '../auth/sessions';
import { ApiError } from '../errors';
import { mockCharge } from './mock-payment';

export interface CheckoutContext {
  cartId: string | undefined;
  user: SessionUser | null;
  userAgent: string | undefined;
}

export interface CheckoutService {
  placeOrder(input: CheckoutInput, ctx: CheckoutContext): Promise<PlaceOrderResponse>;
}

interface LockedLine {
  variant_id: number;
  sku: string;
  quantity: number;
  available: number;
  name: string;
  price_cents: number;
  colour: string;
  size: string;
}

const MOBILE_UA = /Mobi|Android|iPhone|iPad/i;

/** Which sales channel an order came from, for the revenue-by-channel report. */
export function channelFor(userAgent: string | undefined): 'web' | 'mobile_web' {
  return userAgent && MOBILE_UA.test(userAgent) ? 'mobile_web' : 'web';
}

export function createCheckoutService(pool: pg.Pool): CheckoutService {
  return {
    async placeOrder(input, ctx) {
      if (!ctx.cartId) throw new ApiError(409, 'cart_empty', 'Your bag is empty.');
      const client = await pool.connect();
      try {
        await client.query('begin');

        // Same checkout submitted twice (double click, retry after a timeout): return the first order.
        const existing = await client.query<{ id: number; number: string; total_cents: number }>(
          'select id, number, total_cents from orders where idempotency_key = $1',
          [input.idempotencyKey],
        );
        if (existing.rows[0]) {
          const accessToken = newToken();
          await client.query('update orders set access_token_hash = $2 where id = $1', [existing.rows[0].id, hashToken(accessToken)]);
          await client.query('commit');
          return { number: existing.rows[0].number, accessToken, total: existing.rows[0].total_cents };
        }

        // Lock the variants in the bag, so two shoppers can't buy the last unit at the same time.
        const { rows: lines } = await client.query<LockedLine>(
          `select ci.variant_id, v.sku, ci.quantity, (v.stock_on_hand - v.stock_reserved)::int as available,
                  p.name, p.price_cents, co.name as colour, s.label as size
           from cart_items ci
           join variants v on v.id = ci.variant_id
           join products p on p.id = v.product_id
           join colours co on co.id = v.colour_id
           join sizes s on s.id = v.size_id
           where ci.cart_id = $1 and p.published
           order by ci.variant_id
           for update of v`,
          [ctx.cartId],
        );
        if (lines.length === 0) throw new ApiError(409, 'cart_empty', 'Your bag is empty.');

        const short = lines.filter((l) => l.quantity > l.available);
        if (short.length > 0) {
          throw new ApiError(409, 'stock_changed', 'Some items sold out while you were checking out. Please review your bag.', {
            skus: short.map((l) => l.sku),
          });
        }

        const subtotal = lines.reduce((sum, l) => sum + l.price_cents * l.quantity, 0);
        const shipping = shippingCost(input.shippingMethod, subtotal);
        const total = subtotal + shipping;

        const charge = mockCharge(input.payment, total);
        if (!charge.ok) throw new ApiError(402, charge.code, charge.message, { field: 'payment' });

        const accessToken = newToken();
        const { rows: orderRows } = await client.query<{ id: number; number: string }>(
          `with next as (select nextval(pg_get_serial_sequence('orders', 'id')) as id)
           insert into orders (id, number, user_id, email, channel, status, subtotal_cents, shipping_cents, total_cents,
                               shipping_address, shipping_method, idempotency_key, access_token_hash, newsletter_opt_in)
           select id, 'FW-' || (10000 + id), $1, $2, $3, 'paid', $4, $5, $6, $7, $8, $9, $10, $11 from next
           returning id, number`,
          [
            ctx.user?.id ?? null,
            input.email,
            channelFor(ctx.userAgent),
            subtotal,
            shipping,
            total,
            JSON.stringify(input.shippingAddress),
            input.shippingMethod,
            input.idempotencyKey,
            hashToken(accessToken),
            input.newsletter,
          ],
        );
        const order = orderRows[0]!;

        // Snapshot what was bought, so later catalogue changes don't rewrite the order
        await client.query(
          `insert into order_items (order_id, variant_id, product_name, colour_name, size_label, unit_price_cents, quantity)
           select $1, l.variant_id, l.name, l.colour, l.size, l.price_cents, l.quantity
           from jsonb_to_recordset($2::jsonb) as l(variant_id int, name text, colour text, size text, price_cents int, quantity int)`,
          [order.id, JSON.stringify(lines)],
        );

        // Business rule: stock is reserved at checkout (released on cancel, consumed when shipped)
        await client.query(
          `update variants v set stock_reserved = v.stock_reserved + l.quantity
           from jsonb_to_recordset($1::jsonb) as l(variant_id int, quantity int)
           where v.id = l.variant_id`,
          [JSON.stringify(lines)],
        );

        await client.query(`insert into order_status_history (order_id, from_status, to_status) values ($1, null, 'paid')`, [order.id]);
        await client.query(
          `insert into payments (order_id, method, status, amount_cents, card_brand, card_last4, reference)
           values ($1, $2, $3, $4, $5, $6, $7)`,
          [order.id, input.payment.method, charge.status, total, charge.brand, charge.last4, charge.reference],
        );

        if (ctx.user) {
          // First order of a customer without a saved address: keep it for next time
          await client.query(
            `insert into addresses (user_id, name, line1, line2, postal_code, city, country, is_default)
             select $1, $2, $3, $4, $5, $6, $7, true
             where not exists (select 1 from addresses where user_id = $1)`,
            [ctx.user.id, input.shippingAddress.name, input.shippingAddress.line1, input.shippingAddress.line2 ?? null,
              input.shippingAddress.postalCode, input.shippingAddress.city, input.shippingAddress.country],
          );
        }
        if (input.newsletter) {
          await client.query(
            `insert into newsletter_subscribers (email, source) values ($1, 'checkout') on conflict (email) do nothing`,
            [input.email],
          );
        }

        await client.query('delete from cart_items where cart_id = $1', [ctx.cartId]);
        await client.query('commit');
        return { number: order.number, accessToken, total };
      } catch (error) {
        await client.query('rollback');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
