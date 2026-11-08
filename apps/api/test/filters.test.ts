import { describe, expect, it } from 'vitest';
import { productListQuerySchema } from '@fadenwerk/shared';
import { buildProductFilter, escapeLike, SORT_SQL } from '../src/catalogue/filters';

const filter = (raw: Record<string, string>) => productListQuerySchema.parse(raw);

describe('buildProductFilter', () => {
  it('only shows published products when nothing is filtered', () => {
    expect(buildProductFilter(filter({}))).toEqual({ text: 'p.published', params: [] });
  });

  it('includes unisex products in a department', () => {
    const { text, params } = buildProductFilter(filter({ department: 'men' }));
    expect(text).toContain(`p.department in ($1::department, 'unisex')`);
    expect(params).toEqual(['men']);
  });

  it('matches a category or its parent group with one parameter', () => {
    const { text, params } = buildProductFilter(filter({ category: 'shoes' }));
    expect(text).toContain('(c.slug = $1 or cp.slug = $1)');
    expect(params).toEqual(['shoes']);
  });

  it('passes every value as a bind parameter, in placeholder order', () => {
    const { text, params } = buildProductFilter(
      filter({ department: 'women', size: 'M,L', colour: 'moss', line: 'werk', minPrice: '20', maxPrice: '80', sale: 'true' }),
    );
    const placeholders = [...text.matchAll(/\$(\d+)/g)].map((m) => Number(m[1]));
    expect(Math.max(...placeholders)).toBe(params.length);
    expect(params).toEqual(['women', ['moss'], ['M', 'L'], ['moss'], ['werk'], 2000, 8000]);
    expect(text).toContain('p.compare_at_cents is not null');
    expect(text).not.toMatch(/moss|werk|women/);
  });

  it('only counts sizes that are in stock, in the chosen colour', () => {
    const { text } = buildProductFilter(filter({ size: '42', colour: 'black' }));
    expect(text).toContain('v.stock_on_hand > v.stock_reserved');
    expect(text).toContain('v.colour_id in (select id from colours where slug = any($1::text[]))');
  });

  it('drops one filter for its own facet so other options keep their counts', () => {
    const query = filter({ size: 'M', colour: 'navy', line: 'atelier', minPrice: '10' });
    expect(buildProductFilter(query, 'size').text).not.toContain('s.code');
    expect(buildProductFilter(query, 'colour').text).not.toContain('co.slug');
    expect(buildProductFilter(query, 'line').text).not.toContain('l.slug');
    expect(buildProductFilter(query, 'price').text).not.toContain('price_cents');
    // …but keeps the others
    expect(buildProductFilter(query, 'size').text).toContain('l.slug');
  });

  it('can filter for items that are not on sale', () => {
    expect(buildProductFilter(filter({ sale: 'false' })).text).toContain('p.compare_at_cents is null');
  });

  it('searches names with the term escaped for ILIKE', () => {
    const { text, params } = buildProductFilter(filter({ q: '100%_cotton' }));
    expect(text).toContain('p.name ilike $1');
    expect(params).toEqual(['%100\\%\\_cotton%']);
  });
});

describe('escapeLike', () => {
  it('escapes wildcard characters and backslashes', () => {
    expect(escapeLike('a%b_c\\d')).toBe('a\\%b\\_c\\\\d');
    expect(escapeLike('linen')).toBe('linen');
  });
});

describe('SORT_SQL', () => {
  it('always ends with a tie-breaker so pagination is stable', () => {
    for (const sql of Object.values(SORT_SQL)) expect(sql).toMatch(/p\.id$/);
  });
});
