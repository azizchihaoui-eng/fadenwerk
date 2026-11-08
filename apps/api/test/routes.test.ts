import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductDetail, ProductListResponse } from '@fadenwerk/shared';
import { buildApp } from '../src/app';
import type { CatalogueRepository } from '../src/catalogue/repository';

const emptyList: ProductListResponse = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 24,
  pageCount: 1,
  facets: { sizes: [], colours: [], lines: [], price: null },
};

const catalogue = {
  listProducts: vi.fn<CatalogueRepository['listProducts']>(async () => emptyList),
  getProduct: vi.fn<CatalogueRepository['getProduct']>(async () => null),
  getCategories: vi.fn<CatalogueRepository['getCategories']>(async () => []),
  suggest: vi.fn<CatalogueRepository['suggest']>(async () => ({ products: [], categories: [], terms: [] })),
  getCards: vi.fn<CatalogueRepository['getCards']>(async () => []),
  getImageCredits: vi.fn<CatalogueRepository['getImageCredits']>(async () => []),
};
const health = vi.fn(async () => ({ status: 'ok' as const, database: 'ok' as const, demoData: true, time: 'now' }));

let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  app = await buildApp({ catalogue, carts: {} as never, health, corsOrigins: ['http://localhost:3000'] });
});
afterAll(() => app.close());
beforeEach(() => vi.clearAllMocks());

describe('GET /api/v1/products', () => {
  it('passes the parsed, typed query to the repository', async () => {
    const res = await app.inject({ url: '/api/v1/products?department=women&size=38,39&sale=1&page=2' });
    expect(res.statusCode).toBe(200);
    expect(catalogue.listProducts).toHaveBeenCalledWith(
      expect.objectContaining({ department: 'women', size: ['38', '39'], sale: true, page: 2, sort: 'bestsellers' }),
    );
    expect(res.headers['cache-control']).toContain('max-age=30');
  });

  it('answers 400 with field-level issues for invalid filters', async () => {
    const res = await app.inject({ url: '/api/v1/products?sort=cheapest&minPrice=90&maxPrice=10' });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error).toBe('invalid_request');
    expect(body.issues.map((i: { path: string }) => i.path)).toContain('sort');
    expect(catalogue.listProducts).not.toHaveBeenCalled();
  });
});

describe('GET /api/v1/products/:slug', () => {
  it('answers 404 for an unknown product', async () => {
    const res = await app.inject({ url: '/api/v1/products/does-not-exist' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('not_found');
  });

  it('rejects slugs that are not slugs', async () => {
    const res = await app.inject({ url: '/api/v1/products/Not%20A%20Slug' });
    expect(res.statusCode).toBe(400);
    expect(catalogue.getProduct).not.toHaveBeenCalled();
  });

  it('returns the product when found', async () => {
    catalogue.getProduct.mockResolvedValueOnce({ slug: 'leather-low-top-men', name: 'Leather low-top' } as ProductDetail);
    const res = await app.inject({ url: '/api/v1/products/leather-low-top-men' });
    expect(res.statusCode).toBe(200);
    expect(res.json().name).toBe('Leather low-top');
  });
});

describe('other routes', () => {
  it('needs two characters before suggesting', async () => {
    expect((await app.inject({ url: '/api/v1/search/suggest?q=l' })).statusCode).toBe(400);
    expect((await app.inject({ url: '/api/v1/search/suggest?q=li&department=men' })).statusCode).toBe(200);
    expect(catalogue.suggest).toHaveBeenCalledWith({ q: 'li', department: 'men' });
  });

  it('lists categories per department', async () => {
    await app.inject({ url: '/api/v1/categories?department=women' });
    expect(catalogue.getCategories).toHaveBeenCalledWith('women');
  });

  it('reports health and a 503 when the database is down', async () => {
    expect((await app.inject({ url: '/api/v1/health' })).json()).toMatchObject({ status: 'ok', demoData: true });
    health.mockResolvedValueOnce({ status: 'degraded' as never, database: 'down' as never, demoData: false, time: 'now' });
    expect((await app.inject({ url: '/api/v1/health' })).statusCode).toBe(503);
  });

  it('answers unknown routes with JSON 404', async () => {
    const res = await app.inject({ url: '/api/v1/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('not_found');
  });

  it('hides internal errors from the client', async () => {
    catalogue.getCategories.mockRejectedValueOnce(new Error('connection refused at 10.0.0.3'));
    const res = await app.inject({ url: '/api/v1/categories' });
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain('10.0.0.3');
  });

  it('allows the storefront origin via CORS', async () => {
    const res = await app.inject({ url: '/api/v1/categories', headers: { origin: 'http://localhost:3000' } });
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const other = await app.inject({ url: '/api/v1/categories', headers: { origin: 'https://evil.example' } });
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});
