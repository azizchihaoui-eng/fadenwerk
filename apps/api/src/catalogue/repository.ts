import {
  discountPercent,
  stockInfo,
  type CategoryNode,
  type ColourRef,
  type Department,
  type FacetOption,
  type ImageCredit,
  type ProductCard,
  type ProductDetail,
  type ProductFacets,
  type ProductImage,
  type ProductListQuery,
  type ProductListResponse,
  type ShopDepartment,
  type SuggestQuery,
  type SuggestResponse,
} from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';
import { buildProductFilter, escapeLike, PRODUCT_FROM, SORT_SQL, type FacetKey, type ProductFilter } from './filters';

export interface CatalogueRepository {
  listProducts(query: ProductListQuery): Promise<ProductListResponse>;
  getProduct(slug: string): Promise<ProductDetail | null>;
  getCategories(department?: ShopDepartment): Promise<CategoryNode[]>;
  suggest(query: SuggestQuery): Promise<SuggestResponse>;
  /** Every product photo with its photographer, for the image credits page. */
  getImageCredits(): Promise<ImageCredit[]>;
  /** Product cards for the given slugs, in the same order (unknown or unpublished slugs are skipped). */
  getCards(slugs: string[]): Promise<ProductCard[]>;
}

/** Search terms offered before the shopper has typed much. */
export const POPULAR_TERMS = [
  'linen shirt',
  'white sneakers',
  'overshirt',
  'wide trousers',
  'tote bag',
  'merino',
  'chelsea boot',
  'denim jacket',
  'rain shell',
  'socks',
];

const SALES_CTE = `
  with sales as (
    select v.product_id, sum(oi.quantity)::int as sold
    from order_items oi
    join orders o on o.id = oi.order_id
    join variants v on v.id = oi.variant_id
    where o.placed_at > now() - interval '30 days' and o.status <> 'cancelled'
    group by v.product_id
  )`;

const CARD_COLUMNS = `
  p.id, p.slug, p.name, p.department, c.slug as category, l.slug as line,
  p.price_cents, p.compare_at_cents,
  p.created_at > now() - interval '30 days' as is_new,
  coalesce(s.sold, 0) as sold,
  (select coalesce(sum(greatest(v.stock_on_hand - v.stock_reserved, 0)), 0)::int
     from variants v where v.product_id = p.id) as available,
  (select json_agg(json_build_object('slug', co.slug, 'name', co.name, 'hex', co.hex) order by pc.position)
     from product_colours pc join colours co on co.id = pc.colour_id where pc.product_id = p.id) as colours,
  (select json_build_object('url', pi.url, 'alt', pi.alt, 'width', pi.width, 'height', pi.height, 'credit', case when pi.credit_name is null then null else json_build_object('name', pi.credit_name, 'url', pi.credit_url, 'page', pi.source) end)
     from product_images pi where pi.product_id = p.id order by pi.position limit 1) as image`;

interface CardRow {
  id: number;
  slug: string;
  name: string;
  department: Department;
  category: string;
  line: string;
  price_cents: number;
  compare_at_cents: number | null;
  is_new: boolean;
  sold: number;
  available: number;
  colours: ColourRef[] | null;
  image: ProductImage | null;
  total?: number;
}

function toCard(row: CardRow): ProductCard {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    department: row.department,
    category: row.category,
    line: row.line,
    price: row.price_cents,
    compareAt: row.compare_at_cents,
    discountPercent: discountPercent(row.price_cents, row.compare_at_cents),
    colours: row.colours ?? [],
    isNew: row.is_new,
    stock: stockInfo(row.available),
    image: row.image,
  };
}

export function createCatalogueRepository(db: Queryable): CatalogueRepository {
  async function facets(filter: ProductFilter): Promise<ProductFacets> {
    const where = (exclude: FacetKey) => buildProductFilter(filter, exclude);
    const sizeWhere = where('size');
    const colourWhere = where('colour');
    const lineWhere = where('line');
    const priceWhere = where('price');

    const [sizes, colours, lines, price] = await Promise.all([
      db.query<{ value: string; label: string; group: string; count: number }>(
        `select s.code as value, s.label, s.system::text as group, count(distinct p.id)::int as count
         ${PRODUCT_FROM}
         join variants v on v.product_id = p.id and v.stock_on_hand > v.stock_reserved
         join sizes s on s.id = v.size_id and s.system <> 'one_size'
         where ${sizeWhere.text}
         group by s.code, s.label, s.system, s.sort_order
         order by s.system, s.sort_order`,
        sizeWhere.params,
      ),
      db.query<{ value: string; label: string; hex: string; count: number }>(
        `select co.slug as value, co.name as label, co.hex, count(distinct p.id)::int as count
         ${PRODUCT_FROM}
         join product_colours pc on pc.product_id = p.id
         join colours co on co.id = pc.colour_id
         where ${colourWhere.text}
         group by co.id
         order by count desc, co.name`,
        colourWhere.params,
      ),
      db.query<{ value: string; label: string; count: number }>(
        `select l.slug as value, l.name as label, count(distinct p.id)::int as count
         ${PRODUCT_FROM}
         where ${lineWhere.text}
         group by l.id
         order by l.name`,
        lineWhere.params,
      ),
      db.query<{ min: number | null; max: number | null }>(
        `select min(p.price_cents)::int as min, max(p.price_cents)::int as max
         ${PRODUCT_FROM}
         where ${priceWhere.text}`,
        priceWhere.params,
      ),
    ]);

    const priceRow = price.rows[0];
    return {
      sizes: sizes.rows satisfies FacetOption[],
      colours: colours.rows satisfies FacetOption[],
      lines: lines.rows satisfies FacetOption[],
      price: priceRow && priceRow.min !== null && priceRow.max !== null ? { min: priceRow.min, max: priceRow.max } : null,
    };
  }

  async function countProducts(filter: ProductFilter): Promise<number> {
    const where = buildProductFilter(filter);
    const { rows } = await db.query<{ count: number }>(`select count(*)::int as count ${PRODUCT_FROM} where ${where.text}`, where.params);
    return rows[0]?.count ?? 0;
  }

  return {
    async getImageCredits() {
      const { rows } = await db.query<ImageCredit>(
        `select distinct on (pi.url) p.name as product, p.slug as "productSlug", pi.credit_name as photographer,
                pi.credit_url as "photographerUrl", pi.source as page, coalesce(pi.license, '') as license
         from product_images pi join products p on p.id = pi.product_id
         where p.published and pi.credit_name is not null
         order by pi.url, p.id`,
      );
      return rows.sort((a, b) => a.product.localeCompare(b.product));
    },

    async getCards(slugs) {
      if (slugs.length === 0) return [];
      const { rows } = await db.query<CardRow>(
        `${SALES_CTE}
         select ${CARD_COLUMNS}
         ${PRODUCT_FROM}
         left join sales s on s.product_id = p.id
         where p.published and p.slug = any($1::text[])
         order by array_position($1::text[], p.slug)`,
        [slugs],
      );
      return rows.map(toCard);
    },

    async listProducts(query) {
      const where = buildProductFilter(query);
      const n = where.params.length;
      const offset = (query.page - 1) * query.pageSize;

      const [result, facetData] = await Promise.all([
        db.query<CardRow>(
          `${SALES_CTE}
           select ${CARD_COLUMNS}, count(*) over ()::int as total
           ${PRODUCT_FROM}
           left join sales s on s.product_id = p.id
           where ${where.text}
           order by ${SORT_SQL[query.sort]}
           limit $${n + 1} offset $${n + 2}`,
          [...where.params, query.pageSize, offset],
        ),
        facets(query),
      ]);

      // Past the last page there are no rows to carry the window count, so count separately.
      const total = result.rows[0]?.total ?? (query.page > 1 ? await countProducts(query) : 0);
      return {
        items: result.rows.map(toCard),
        total,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
        facets: facetData,
      };
    },

    async getProduct(slug) {
      const { rows } = await db.query<{
        id: number;
        slug: string;
        name: string;
        description: string;
        department: Department;
        size_system: ProductDetail['sizeSystem'];
        price_cents: number;
        compare_at_cents: number | null;
        material: string;
        origin: string;
        care: string[];
        is_new: boolean;
        category_slug: string;
        category_name: string;
        parent_slug: string | null;
        parent_name: string | null;
        line_slug: string;
        line_name: string;
        line_description: string;
        line_id: number;
      }>(
        `select p.id, p.slug, p.name, p.description, p.department, p.size_system, p.price_cents, p.compare_at_cents,
                p.material, p.origin, p.care, p.created_at > now() - interval '30 days' as is_new,
                c.slug as category_slug, c.name as category_name, cp.slug as parent_slug, cp.name as parent_name,
                l.slug as line_slug, l.name as line_name, l.description as line_description, l.id as line_id
         ${PRODUCT_FROM}
         where p.slug = $1 and p.published`,
        [slug],
      );
      const p = rows[0];
      if (!p) return null;

      const [variants, images, rating, reviews, look] = await Promise.all([
        db.query<{ colour_slug: string; colour_name: string; hex: string; code: string; label: string; sku: string; available: number }>(
          `select co.slug as colour_slug, co.name as colour_name, co.hex, s.code, s.label, v.sku,
                  greatest(v.stock_on_hand - v.stock_reserved, 0)::int as available
           from variants v
           join colours co on co.id = v.colour_id
           join product_colours pc on pc.product_id = v.product_id and pc.colour_id = v.colour_id
           join sizes s on s.id = v.size_id
           where v.product_id = $1
           order by pc.position, s.sort_order`,
          [p.id],
        ),
        db.query<{ colour_slug: string | null; url: string; alt: string; width: number | null; height: number | null; credit_name: string | null; credit_url: string | null; source: string | null }>(
          `select co.slug as colour_slug, pi.url, pi.alt, pi.width, pi.height, pi.credit_name, pi.credit_url, pi.source
           from product_images pi left join colours co on co.id = pi.colour_id
           where pi.product_id = $1 order by pi.position`,
          [p.id],
        ),
        db.query<{ average: number | null; count: number }>(
          `select round(avg(rating)::numeric, 1)::float as average, count(*)::int as count from reviews where product_id = $1`,
          [p.id],
        ),
        db.query<{ id: number; rating: number; title: string; body: string; author_name: string; created_at: Date }>(
          `select id, rating, title, body, author_name, created_at from reviews
           where product_id = $1 order by created_at desc limit 6`,
          [p.id],
        ),
        // "Complete the look": bestsellers from other category groups the same shopper would browse
        db.query<CardRow>(
          `${SALES_CTE}
           select ${CARD_COLUMNS}
           ${PRODUCT_FROM}
           left join sales s on s.product_id = p.id
           where p.published and p.id <> $1
             and ($2::department = 'unisex' or p.department in ($2::department, 'unisex'))
             and coalesce(cp.slug, c.slug) <> $3
           order by (l.id = $4) desc, sold desc, p.id
           limit 12`,
          [p.id, p.department, p.parent_slug ?? p.category_slug, p.line_id],
        ),
      ]);

      // Group variants by colour, keeping colour order
      const colours = new Map<string, ProductDetail['colours'][number]>();
      for (const v of variants.rows) {
        let colour = colours.get(v.colour_slug);
        if (!colour) {
          colour = { slug: v.colour_slug, name: v.colour_name, hex: v.hex, sizes: [], images: [] };
          colours.set(v.colour_slug, colour);
        }
        colour.sizes.push({ code: v.code, label: v.label, sku: v.sku, stock: stockInfo(v.available) });
      }
      for (const img of images.rows) {
        const image = {
          url: img.url,
          alt: img.alt,
          width: img.width,
          height: img.height,
          credit: img.credit_name ? { name: img.credit_name, url: img.credit_url ?? '', page: img.source ?? '' } : null,
        };
        const targets = img.colour_slug ? [colours.get(img.colour_slug)] : [...colours.values()];
        for (const colour of targets) colour?.images.push(image);
      }

      // Pick up to three looks from different categories
      const seenCategories = new Set<string>();
      const completeTheLook = look.rows
        .filter((row) => !seenCategories.has(row.category) && seenCategories.add(row.category))
        .slice(0, 3)
        .map(toCard);

      const totalAvailable = variants.rows.reduce((sum, v) => sum + v.available, 0);
      const ratingRow = rating.rows[0];
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        description: p.description,
        department: p.department,
        price: p.price_cents,
        compareAt: p.compare_at_cents,
        discountPercent: discountPercent(p.price_cents, p.compare_at_cents),
        isNew: p.is_new,
        stock: stockInfo(totalAvailable),
        material: p.material,
        origin: p.origin,
        care: p.care,
        sizeSystem: p.size_system,
        category: {
          slug: p.category_slug,
          name: p.category_name,
          parent: p.parent_slug && p.parent_name ? { slug: p.parent_slug, name: p.parent_name } : null,
        },
        line: { slug: p.line_slug, name: p.line_name, description: p.line_description },
        colours: [...colours.values()],
        rating: ratingRow && ratingRow.count > 0 && ratingRow.average !== null ? { average: ratingRow.average, count: ratingRow.count } : null,
        reviews: reviews.rows.map((r) => ({
          id: r.id,
          rating: r.rating,
          title: r.title,
          body: r.body,
          author: r.author_name,
          createdAt: r.created_at.toISOString(),
        })),
        completeTheLook,
      };
    },

    async getCategories(department) {
      const { rows } = await db.query<{ id: number; slug: string; name: string; parent_id: number | null; product_count: number }>(
        `select c.id, c.slug, c.name, c.parent_id, count(p.id)::int as product_count
         from categories c
         left join products p on p.category_id = c.id and p.published
           and ($1::department is null or p.department in ($1::department, 'unisex'))
         group by c.id
         order by c.sort_order, c.id`,
        [department ?? null],
      );
      const groups = rows
        .filter((r) => r.parent_id === null)
        .map((group) => {
          const children = rows
            .filter((r) => r.parent_id === group.id && r.product_count > 0)
            .map((r) => ({ slug: r.slug, name: r.name, productCount: r.product_count, children: [] }));
          return {
            slug: group.slug,
            name: group.name,
            productCount: children.reduce((sum, c) => sum + c.productCount, 0),
            children,
          };
        });
      return groups.filter((g) => g.productCount > 0);
    },

    async suggest({ q, department }) {
      const like = `%${escapeLike(q)}%`;
      const [products, categories] = await Promise.all([
        db.query<CardRow>(
          `${SALES_CTE}
           select ${CARD_COLUMNS}
           ${PRODUCT_FROM}
           left join sales s on s.product_id = p.id
           where p.published
             and ($3::department is null or p.department in ($3::department, 'unisex'))
             and (p.name ilike $1 or word_similarity($2, p.name) > 0.4)
           order by (p.name ilike $4) desc, word_similarity($2, p.name) desc, p.name
           limit 5`,
          [like, q, department ?? null, `${escapeLike(q)}%`],
        ),
        db.query<{ slug: string; name: string; product_count: number }>(
          `select c.slug, c.name, count(p.id)::int as product_count
           from categories c
           join products p on p.category_id = c.id and p.published
             and ($2::department is null or p.department in ($2::department, 'unisex'))
           where c.parent_id is not null and c.name ilike $1
           group by c.id
           order by product_count desc
           limit 4`,
          [like, department ?? null],
        ),
      ]);
      const needle = q.toLowerCase();
      return {
        products: products.rows.map((row) => {
          const card = toCard(row);
          return {
            slug: card.slug,
            name: card.name,
            category: card.category,
            price: card.price,
            compareAt: card.compareAt,
            image: card.image,
            colours: card.colours,
          };
        }),
        categories: categories.rows.map((c) => ({ slug: c.slug, name: c.name, productCount: c.product_count })),
        terms: POPULAR_TERMS.filter((t) => t.includes(needle)).slice(0, 5),
      };
    },
  };
}
