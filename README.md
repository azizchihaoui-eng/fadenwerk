# Fadenwerk

A complete fashion shop – storefront, live support and back office – built like an agency would ship it,
and audited with [ShopCheck](../shopcheck).

> **Demo shop.** Fadenwerk is a fictional brand. All products, customers, orders and chats are generated
> demo data. No real payments, carriers or people.

**Status:** milestone 1 of 6 (repo, database, demo data, design tokens, catalogue API).
The storefront and admin are next. See [CLAUDE.md](CLAUDE.md) for the plan and [DESIGN.md](DESIGN.md) for the design system.

## Stack

| Part | Tech |
| --- | --- |
| API | Node 24, Fastify 5, TypeScript, Zod, PostgreSQL 17 |
| Shared | Zod schemas, business rules and types used by API and both frontends; SCSS design tokens |
| Database | Plain SQL migrations, small migration runner, seeded demo data |
| Tests | Vitest (unit + integration against Postgres) |
| Ops | Docker Compose, GitHub Actions |
| Coming next | Next.js storefront (SCSS modules), Vite + React admin (TanStack Query), Playwright |

```
apps/
  api/            Fastify REST API
packages/
  shared/         Zod schemas, business rules (order workflow, returns, stock), types, design tokens
  db/             SQL migrations, migration runner, demo-data generator + seed
```

## Run it locally

Needs Node ≥ 22.12 and Docker.

```bash
cp .env.example .env        # local-only demo credentials
npm install
npm run db:up               # Postgres in Docker on port 5433
npm run db:seed             # migrate + generate ~120 products and 6 months of orders
npm run dev:api             # http://localhost:4000/api/v1/health
```

Or run API and database together in Docker: `docker compose up --build`, then seed once with `npm run db:seed`.

### Useful scripts

| Script | What it does |
| --- | --- |
| `npm test` | Unit tests in every package (no database needed) |
| `npm run test:integration` | API tests against the seeded database |
| `npm run typecheck` | TypeScript in every package |
| `npm run check:styles` | Compiles the design tokens |
| `npm run db:reset` | Drops everything and re-runs migrations (local databases only) |

`SEED_NOW=2026-11-08T12:00:00Z npm run db:seed` pins the date the demo data is generated around, for repeatable screenshots.

## API (v1)

| Endpoint | Description |
| --- | --- |
| `GET /api/v1/health` | Database status and the demo-data flag |
| `GET /api/v1/products` | Product list. Query: `department`, `category`, `size`, `colour`, `line` (comma-separated), `minPrice`, `maxPrice` (€), `sale`, `q`, `sort` (`bestsellers` \| `newest` \| `price-asc` \| `price-desc`), `page`, `pageSize`. Returns items, total, and facets with counts |
| `GET /api/v1/products/:slug` | Product page data: colours with stock per size, reviews, "complete the look" |
| `GET /api/v1/categories` | Category tree with product counts, per `department` |
| `GET /api/v1/search/suggest?q=` | Search suggestions: products, categories, popular terms |

Invalid input gets a `400` with field-level messages. The same Zod schemas validate the storefront's URL state.

## Business rules (unit-tested)

- **Order workflow:** paid → packed → shipped → delivered → refunded. Cancelling is only allowed before shipping.
- **Returns:** only for delivered items, within 30 days of delivery. RMA flow: requested → received → inspected → refunded | rejected.
- **Stock:** available = on hand − reserved. "n left" is shown at 3 or fewer. The database refuses negative stock and reservations above stock on hand.
- **Delivery:** free from €60, otherwise €4.95.
- **Revenue:** cancelled and refunded orders don't count.

## Demo data

`packages/db/src/seed` generates the data from a fixed seed, so every run gives the same shop:
121 original products in 4 lines (Werk, Atelier, Feld, Basis), about 1,200 SKUs with realistic stock gaps, 1,800 customers,
about 9,800 orders over 6 months across 4 sales channels, and the deliveries, returns and support chats that belong to those orders.
Carriers are invented and tracking is simulated.
