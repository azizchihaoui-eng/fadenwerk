import { randomUUID } from 'node:crypto';
import {
  CART_PROBLEM_MESSAGES,
  checkCartQuantity,
  FREE_SHIPPING_THRESHOLD_CENTS,
  MAX_QUANTITY_PER_LINE,
  shippingCostCents,
  type Cart,
  type CartLine,
  type ProductImage,
} from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';
import { ApiError } from '../errors';

export interface CartRepository {
  /** Returns an empty bag for an unknown or missing id. */
  getCart(cartId: string | undefined): Promise<Cart>;
  /** Adds units of a SKU, creating the bag if needed. Returns the (possibly new) bag id. */
  addItem(cartId: string | undefined, sku: string, quantity: number): Promise<{ cartId: string; cart: Cart }>;
  /** Sets the quantity of a line; 0 removes it. */
  setQuantity(cartId: string | undefined, sku: string, quantity: number): Promise<Cart>;
  /**
   * On login: the guest bag becomes the customer's bag, and a bag they left on another
   * device is merged into it. Returns the bag id to keep in the cookie.
   */
  claimForUser(cartId: string | undefined, userId: number): Promise<string | undefined>;
}

export const EMPTY_CART: Cart = {
  lines: [],
  itemCount: 0,
  subtotal: 0,
  shipping: 0,
  total: 0,
  freeShippingRemaining: FREE_SHIPPING_THRESHOLD_CENTS,
};

interface LineRow {
  sku: string;
  slug: string;
  name: string;
  category: string;
  colour_slug: string;
  colour_name: string;
  hex: string;
  size: string;
  price_cents: number;
  compare_at_cents: number | null;
  quantity: number;
  available: number;
  image: ProductImage | null;
}

/** Totals for a list of lines. Pure, so the money maths is unit-tested on its own. */
export function summarise(lines: CartLine[]): Cart {
  if (lines.length === 0) return EMPTY_CART;
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = shippingCostCents(subtotal);
  return {
    lines,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
    subtotal,
    shipping,
    total: subtotal + shipping,
    freeShippingRemaining: Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotal),
  };
}

export function toLine(row: LineRow): CartLine {
  return {
    sku: row.sku,
    productSlug: row.slug,
    name: row.name,
    category: row.category,
    colour: { slug: row.colour_slug, name: row.colour_name, hex: row.hex },
    size: row.size,
    price: row.price_cents,
    compareAt: row.compare_at_cents,
    quantity: row.quantity,
    lineTotal: row.price_cents * row.quantity,
    maxQuantity: Math.min(MAX_QUANTITY_PER_LINE, row.available),
    problem: row.available <= 0 ? 'out_of_stock' : row.quantity > row.available ? 'not_enough_stock' : null,
    image: row.image,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createCartRepository(db: Queryable): CartRepository {
  async function load(cartId: string | undefined): Promise<Cart> {
    if (!cartId || !UUID.test(cartId)) return EMPTY_CART;
    const { rows } = await db.query<LineRow>(
      `select v.sku, p.slug, p.name, c.slug as category, co.slug as colour_slug, co.name as colour_name, co.hex,
              s.label as size, p.price_cents, p.compare_at_cents, ci.quantity,
              greatest(v.stock_on_hand - v.stock_reserved, 0)::int as available,
              (select json_build_object('url', pi.url, 'alt', pi.alt, 'width', pi.width, 'height', pi.height, 'credit', case when pi.credit_name is null then null else json_build_object('name', pi.credit_name, 'url', pi.credit_url, 'page', pi.source) end)
                 from product_images pi where pi.product_id = p.id and (pi.colour_id = v.colour_id or pi.colour_id is null)
                 order by pi.position limit 1) as image
       from cart_items ci
       join variants v on v.id = ci.variant_id
       join products p on p.id = v.product_id
       join categories c on c.id = p.category_id
       join colours co on co.id = v.colour_id
       join sizes s on s.id = v.size_id
       where ci.cart_id = $1
       order by ci.added_at`,
      [cartId],
    );
    return summarise(rows.map(toLine));
  }

  async function findVariant(sku: string) {
    const { rows } = await db.query<{ id: number; available: number }>(
      `select v.id, greatest(v.stock_on_hand - v.stock_reserved, 0)::int as available
       from variants v join products p on p.id = v.product_id
       where v.sku = $1 and p.published`,
      [sku],
    );
    if (!rows[0]) throw new ApiError(404, 'unknown_sku', 'This product is no longer available.');
    return rows[0];
  }

  function assertQuantity(requested: number, available: number) {
    const check = checkCartQuantity(requested, available);
    if (!check.ok) {
      throw new ApiError(409, check.reason, CART_PROBLEM_MESSAGES[check.reason](check.maxQuantity), {
        maxQuantity: check.maxQuantity,
      });
    }
  }

  return {
    getCart: load,

    async addItem(cartId, sku, quantity) {
      const variant = await findVariant(sku);
      const id = cartId && UUID.test(cartId) ? cartId : randomUUID();
      const { rows } = await db.query<{ quantity: number }>(
        'select quantity from cart_items where cart_id = $1 and variant_id = $2',
        [id, variant.id],
      );
      assertQuantity((rows[0]?.quantity ?? 0) + quantity, variant.available);

      await db.query(
        `insert into carts (id) values ($1)
         on conflict (id) do update set updated_at = now()`,
        [id],
      );
      await db.query(
        `insert into cart_items (cart_id, variant_id, quantity) values ($1, $2, $3)
         on conflict (cart_id, variant_id) do update set quantity = cart_items.quantity + excluded.quantity`,
        [id, variant.id, quantity],
      );
      return { cartId: id, cart: await load(id) };
    },

    async setQuantity(cartId, sku, quantity) {
      if (!cartId || !UUID.test(cartId)) throw new ApiError(404, 'no_cart', 'Your bag is empty.');
      const variant = await findVariant(sku);
      if (quantity === 0) {
        await db.query('delete from cart_items where cart_id = $1 and variant_id = $2', [cartId, variant.id]);
      } else {
        assertQuantity(quantity, variant.available);
        const result = await db.query('update cart_items set quantity = $3 where cart_id = $1 and variant_id = $2', [
          cartId,
          variant.id,
          quantity,
        ]);
        if (result.rowCount === 0) throw new ApiError(404, 'not_in_cart', 'This item is not in your bag.');
      }
      await db.query('update carts set updated_at = now() where id = $1', [cartId]);
      return load(cartId);
    },

    async claimForUser(cartId, userId) {
      const current = cartId && UUID.test(cartId) ? cartId : null;
      const { rows } = await db.query<{ id: string }>(
        `select id from carts where user_id = $1 and ($2::uuid is null or id <> $2::uuid)
         order by updated_at desc limit 1`,
        [userId, current],
      );
      const previous = rows[0]?.id;
      if (current) {
        // Never take over a bag that belongs to someone else
        const claimed = await db.query(
          `update carts set user_id = $2, updated_at = now() where id = $1 and (user_id is null or user_id = $2) returning id`,
          [current, userId],
        );
        if (claimed.rowCount) {
          if (previous) {
            await db.query(
              `insert into cart_items (cart_id, variant_id, quantity, added_at)
               select $1, variant_id, quantity, added_at from cart_items where cart_id = $2
               on conflict (cart_id, variant_id) do update set quantity = least(10, cart_items.quantity + excluded.quantity)`,
              [current, previous],
            );
            await db.query('delete from carts where id = $1', [previous]);
          }
          return current;
        }
      }
      return previous;
    },
  };
}
