import type pg from 'pg';
import { LOW_STOCK_ALERT, type Department, type InventoryCell, type InventoryQuery, type InventoryResponse, type SessionUser } from '@fadenwerk/shared';
import { ApiError } from '../errors';
import { writeAudit } from './audit';

export interface InventoryRepository {
  list(query: InventoryQuery): Promise<InventoryResponse>;
  restock(sku: string, quantity: number, actor: SessionUser, note?: string): Promise<InventoryCell>;
}

export function createInventoryRepository(pool: pg.Pool): InventoryRepository {
  return {
    async list(q) {
      const params: unknown[] = [];
      const p = (v: unknown) => {
        params.push(v);
        return `$${params.length}`;
      };
      const where = ['true'];
      if (q.q) {
        const like = p(`%${q.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
        where.push(`(p.name ilike ${like} or exists (select 1 from variants v where v.product_id = p.id and v.sku ilike ${like}))`);
      }
      if (q.category) {
        const c = p(q.category);
        where.push(`(c.slug = ${c} or cp.slug = ${c})`);
      }
      if (q.low) where.push(`exists (select 1 from variants v where v.product_id = p.id and v.stock_on_hand - v.stock_reserved <= ${LOW_STOCK_ALERT})`);
      const n = params.length;

      const [products, totals] = await Promise.all([
        pool.query<{ id: number; slug: string; name: string; category: string; line: string; department: Department; total: number; low_count: number }>(
          `select p.id, p.slug, p.name, c.name as category, l.name as line, p.department,
                  (select count(*)::int from variants v where v.product_id = p.id and v.stock_on_hand - v.stock_reserved <= ${LOW_STOCK_ALERT}) as low_count,
                  count(*) over ()::int as total
           from products p
           join categories c on c.id = p.category_id
           left join categories cp on cp.id = c.parent_id
           join lines l on l.id = p.line_id
           where ${where.join(' and ')}
           order by low_count desc, p.name, p.id
           limit $${n + 1} offset $${n + 2}`,
          [...params, q.pageSize, (q.page - 1) * q.pageSize],
        ),
        pool.query<{ low: number; sold_out: number }>(
          `select count(*) filter (where stock_on_hand - stock_reserved between 1 and ${LOW_STOCK_ALERT})::int as low,
                  count(*) filter (where stock_on_hand - stock_reserved <= 0)::int as sold_out
           from variants`,
        ),
      ]);

      const ids = products.rows.map((r) => r.id);
      const { rows: variants } = await pool.query<{
        product_id: number;
        sku: string;
        colour_slug: string;
        colour_name: string;
        hex: string;
        colour_pos: number;
        size: string;
        size_order: number;
        on_hand: number;
        reserved: number;
      }>(
        `select v.product_id, v.sku, co.slug as colour_slug, co.name as colour_name, co.hex, pc.position as colour_pos,
                s.label as size, s.sort_order as size_order, v.stock_on_hand as on_hand, v.stock_reserved as reserved
         from variants v
         join colours co on co.id = v.colour_id
         join product_colours pc on pc.product_id = v.product_id and pc.colour_id = v.colour_id
         join sizes s on s.id = v.size_id
         where v.product_id = any($1::int[])
         order by v.product_id, pc.position, s.sort_order`,
        [ids],
      );

      const items = products.rows.map((product) => {
        const own = variants.filter((v) => v.product_id === product.id);
        const sizes = [...new Map(own.map((v) => [v.size, v.size_order])).entries()].sort((a, b) => a[1] - b[1]).map(([s]) => s);
        const colourSlugs = [...new Set(own.map((v) => v.colour_slug))];
        const colours = colourSlugs.map((slug) => {
          const ofColour = own.filter((v) => v.colour_slug === slug);
          return {
            slug,
            name: ofColour[0]!.colour_name,
            hex: ofColour[0]!.hex,
            cells: sizes.map((size) => {
              const v = ofColour.find((x) => x.size === size);
              return v ? { size, sku: v.sku, onHand: v.on_hand, reserved: v.reserved, available: v.on_hand - v.reserved } : null;
            }),
          };
        });
        return {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          category: product.category,
          line: product.line,
          department: product.department,
          sizes,
          colours,
          totalAvailable: own.reduce((sum, v) => sum + v.on_hand - v.reserved, 0),
          lowCount: product.low_count,
        };
      });

      const total = products.rows[0]?.total ?? 0;
      return {
        items,
        total,
        page: q.page,
        pageSize: q.pageSize,
        pageCount: Math.max(1, Math.ceil(total / q.pageSize)),
        lowSkus: totals.rows[0]?.low ?? 0,
        soldOutSkus: totals.rows[0]?.sold_out ?? 0,
      };
    },

    async restock(sku, quantity, actor, note) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const { rows } = await client.query<{ size: string; on_hand: number; reserved: number }>(
          `update variants v set stock_on_hand = v.stock_on_hand + $2
           from sizes s where s.id = v.size_id and v.sku = $1
           returning s.label as size, v.stock_on_hand as on_hand, v.stock_reserved as reserved`,
          [sku, quantity],
        );
        const row = rows[0];
        if (!row) throw new ApiError(404, 'not_found', `There is no SKU ${sku}.`);
        await writeAudit(client, {
          actorId: actor.id,
          action: 'inventory.restocked',
          entityType: 'variant',
          entityId: sku,
          data: { quantity, before: row.on_hand - quantity, after: row.on_hand, note },
        });
        await client.query('commit');
        return { size: row.size, sku, onHand: row.on_hand, reserved: row.reserved, available: row.on_hand - row.reserved };
      } catch (error) {
        await client.query('rollback');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
