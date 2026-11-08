import type { ProductListQuery, ProductSort } from '@fadenwerk/shared';

/** A piece of SQL with its positional parameters ($1, $2, …). */
export interface SqlFragment {
  text: string;
  params: unknown[];
}

/** Facets that can be computed while ignoring their own filter (standard faceted search). */
export type FacetKey = 'size' | 'colour' | 'line' | 'price';

export type ProductFilter = Pick<
  ProductListQuery,
  'department' | 'category' | 'size' | 'colour' | 'line' | 'minPrice' | 'maxPrice' | 'sale' | 'q'
>;

/**
 * Tables every product query starts from. Aliases used in filters:
 * p = product, c = its category, cp = the parent category group, l = line.
 */
export const PRODUCT_FROM = `
  from products p
  join categories c on c.id = p.category_id
  left join categories cp on cp.id = c.parent_id
  join lines l on l.id = p.line_id`;

/** Escape %, _ and \ so user input is matched literally inside ILIKE. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/**
 * Builds the WHERE clause for the product list. Every value goes in as a bind parameter,
 * never into the SQL text. `exclude` drops one filter, so a facet can show counts for its
 * other options (e.g. other sizes while a size is selected).
 */
export function buildProductFilter(filter: ProductFilter, exclude?: FacetKey): SqlFragment {
  const params: unknown[] = [];
  const param = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
  };
  const conditions: string[] = ['p.published'];

  if (filter.department) {
    conditions.push(`p.department in (${param(filter.department)}::department, 'unisex')`);
  }
  if (filter.category) {
    const ph = param(filter.category);
    conditions.push(`(c.slug = ${ph} or cp.slug = ${ph})`);
  }
  if (filter.size.length > 0 && exclude !== 'size') {
    // Only sizes that can actually be bought; in the selected colours if a colour is chosen.
    const colourCheck =
      filter.colour.length > 0 && exclude !== 'colour'
        ? ` and v.colour_id in (select id from colours where slug = any(${param(filter.colour)}::text[]))`
        : '';
    conditions.push(
      `exists (select 1 from variants v join sizes s on s.id = v.size_id
        where v.product_id = p.id and v.stock_on_hand > v.stock_reserved
          and s.code = any(${param(filter.size)}::text[])${colourCheck})`,
    );
  }
  if (filter.colour.length > 0 && exclude !== 'colour') {
    conditions.push(
      `exists (select 1 from product_colours pc join colours co on co.id = pc.colour_id
        where pc.product_id = p.id and co.slug = any(${param(filter.colour)}::text[]))`,
    );
  }
  if (filter.line.length > 0 && exclude !== 'line') {
    conditions.push(`l.slug = any(${param(filter.line)}::text[])`);
  }
  if (exclude !== 'price') {
    if (filter.minPrice !== undefined) conditions.push(`p.price_cents >= ${param(filter.minPrice * 100)}`);
    if (filter.maxPrice !== undefined) conditions.push(`p.price_cents <= ${param(filter.maxPrice * 100)}`);
  }
  if (filter.sale === true) conditions.push('p.compare_at_cents is not null');
  if (filter.sale === false) conditions.push('p.compare_at_cents is null');
  if (filter.q) {
    const ph = param(`%${escapeLike(filter.q)}%`);
    conditions.push(`(p.name ilike ${ph} or c.name ilike ${ph} or l.name ilike ${ph} or p.material ilike ${ph})`);
  }

  return { text: conditions.join('\n  and '), params };
}

/** Whitelisted ORDER BY clauses. The sort value never goes into SQL directly. */
export const SORT_SQL: Record<ProductSort, string> = {
  bestsellers: 'sold desc, p.created_at desc, p.id',
  newest: 'p.created_at desc, p.id',
  'price-asc': 'p.price_cents asc, p.id',
  'price-desc': 'p.price_cents desc, p.id',
};
