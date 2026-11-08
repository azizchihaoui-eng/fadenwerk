import { describe, expect, it } from 'vitest';
import { productListQuerySchema, suggestQuerySchema } from '../src';

describe('productListQuerySchema', () => {
  it('applies defaults for an empty query', () => {
    const q = productListQuerySchema.parse({});
    expect(q).toMatchObject({ sort: 'bestsellers', page: 1, pageSize: 24, size: [], colour: [], line: [] });
    expect(q.sale).toBeUndefined();
  });

  it('parses comma-separated filters from the URL', () => {
    const q = productListQuerySchema.parse({
      department: 'women',
      category: 'shirts',
      size: '38, 39,,M',
      colour: 'moss,navy',
      line: 'werk',
      minPrice: '20',
      maxPrice: '80',
      sale: 'true',
      sort: 'price-asc',
      page: '2',
    });
    expect(q).toMatchObject({
      department: 'women',
      category: 'shirts',
      size: ['38', '39', 'M'],
      colour: ['moss', 'navy'],
      line: ['werk'],
      minPrice: 20,
      maxPrice: 80,
      sale: true,
      sort: 'price-asc',
      page: 2,
    });
  });

  it('rejects unknown sorts, bad slugs and inverted price ranges', () => {
    expect(productListQuerySchema.safeParse({ sort: 'cheapest' }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ colour: 'Moss Green' }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ category: "x'; drop table" }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ minPrice: '90', maxPrice: '10' }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ pageSize: '500' }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ department: 'kids' }).success).toBe(false);
  });

  it('trims the search term and ignores empty ones', () => {
    expect(productListQuerySchema.parse({ q: '  linen  ' }).q).toBe('linen');
    expect(productListQuerySchema.safeParse({ q: '   ' }).success).toBe(false);
  });
});

describe('suggestQuerySchema', () => {
  it('needs at least two characters', () => {
    expect(suggestQuerySchema.safeParse({ q: 'l' }).success).toBe(false);
    expect(suggestQuerySchema.parse({ q: 'li' }).q).toBe('li');
  });
});
