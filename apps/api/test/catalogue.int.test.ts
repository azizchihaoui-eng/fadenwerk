import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { createPool } from '@fadenwerk/db';
import { productListQuerySchema, type ProductListResponse } from '@fadenwerk/shared';
import { buildApp } from '../src/app';
import { createCatalogueRepository } from '../src/catalogue/repository';
import { createHealthCheck } from '../src/health';

// Runs against the seeded database: npm run db:up && npm run db:seed && npm run test:integration
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
const repo = () => createCatalogueRepository(pool);
const list = (raw: Record<string, string> = {}) => repo().listProducts(productListQuerySchema.parse(raw));

beforeAll(async () => {
  pool = createPool();
  app = await buildApp({ catalogue: repo(), carts: {} as never, health: createHealthCheck(pool), corsOrigins: [], rateLimit: 10_000 });
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('catalogue against Postgres', () => {
  it('reports a healthy database with demo data', async () => {
    const res = await app.inject({ url: '/api/v1/health' });
    expect(res.json()).toMatchObject({ status: 'ok', database: 'ok', demoData: true });
  });

  it('lists the first page with facets', async () => {
    const res = await list();
    expect(res.total).toBeGreaterThanOrEqual(110);
    expect(res.items).toHaveLength(24);
    expect(res.facets.lines.map((l) => l.value).sort()).toEqual(['atelier', 'basis', 'feld', 'werk']);
    expect(res.facets.colours.length).toBeGreaterThan(5);
    expect(res.facets.price!.min).toBeLessThan(res.facets.price!.max);
  });

  it('narrows results with each filter', async () => {
    const all = await list({ department: 'men' });
    const shoes = await list({ department: 'men', category: 'shoes' });
    const size = await list({ department: 'men', category: 'shoes', size: '44' });
    expect(shoes.total).toBeLessThan(all.total);
    expect(size.total).toBeLessThanOrEqual(shoes.total);
    expect(shoes.items.every((p) => ['sneakers', 'boots', 'loafers', 'sandals'].includes(p.category))).toBe(true);
    expect(all.items.every((p) => p.department === 'men' || p.department === 'unisex')).toBe(true);
  });

  it('keeps other sizes in the size facet while one size is selected', async () => {
    const res = await list({ category: 'shoes', size: '38' });
    expect(res.facets.sizes.length).toBeGreaterThan(1);
    expect(res.facets.sizes.every((s) => s.group === 'shoes')).toBe(true);
  });

  it('sorts by price in both directions', async () => {
    const asc = await list({ sort: 'price-asc', pageSize: '60' });
    const prices = asc.items.map((p) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    const desc = await list({ sort: 'price-desc', pageSize: '5' });
    expect(desc.items[0]!.price).toBe(desc.facets.price!.max);
  });

  it('returns only sale items with a discount when sale=true', async () => {
    const res = await list({ sale: 'true', pageSize: '60' });
    expect(res.total).toBeGreaterThan(0);
    expect(res.items.every((p) => p.compareAt !== null && p.discountPercent! > 0)).toBe(true);
  });

  it('returns an empty page past the end, with the right total', async () => {
    const res: ProductListResponse = await list({ page: '50' });
    expect(res.items).toEqual([]);
    expect(res.total).toBeGreaterThan(0);
  });

  it('returns a full product page with sizes per colour', async () => {
    const [first] = (await list({ category: 'sneakers' })).items;
    const product = await repo().getProduct(first!.slug);
    expect(product).not.toBeNull();
    expect(product!.colours.length).toBeGreaterThan(0);
    expect(product!.colours[0]!.sizes[0]!.label).toMatch(/^EU \d+$/);
    expect(product!.category.parent?.slug).toBe('shoes');
    expect(product!.completeTheLook.length).toBeGreaterThan(0);
    expect(product!.completeTheLook.every((p) => p.slug !== product!.slug)).toBe(true);
  });

  it('builds a category tree without empty categories', async () => {
    const men = await repo().getCategories('men');
    expect(men.map((g) => g.slug)).toEqual(['clothing', 'shoes', 'accessories']);
    const clothing = men.find((g) => g.slug === 'clothing')!;
    expect(clothing.children.some((c) => c.slug === 'dresses')).toBe(false);
  });

  it('suggests products, categories and terms', async () => {
    const res = await repo().suggest({ q: 'lin' });
    expect(res.products.length).toBeGreaterThan(0);
    expect(res.products.some((p) => p.name.toLowerCase().includes('lin'))).toBe(true);
    expect(res.terms).toContain('linen shirt');
  });

  it('serves the API over HTTP with validation', async () => {
    const ok = await app.inject({ url: '/api/v1/products?department=women&colour=black&sort=newest' });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().items.length).toBeGreaterThan(0);
    const bad = await app.inject({ url: '/api/v1/products?colour=Black!' });
    expect(bad.statusCode).toBe(400);
  });
});
