# Fadenwerk – project brief (draft, for Claude Code)

> Working title. Read this file before writing code. Challenge it where it doesn't make sense,
> but keep the core idea: one realistic fashion shop, end to end – storefront, live support, back office.

## 1. What we are building

**Fadenwerk** is an original online fashion & shoe shop (fictional brand, own name, own design) with
everything around it that a real shop team uses:

1. **Storefront** – what customers see: browse, filter, pick size and colour, wishlist, cart, checkout,
   account with order history, returns, contact forms, live chat.
2. **Back office (admin dashboard)** – what the shop team uses: orders, deliveries, returns, stock,
   revenue by sales channel, customers, and the live chat inbox.
3. **API + database** connecting both, with real business rules (stock reservation, order status
   workflow, return windows).

**One-line pitch (README):** "A complete fashion shop – storefront, live support and back office – built
like an agency would ship it, and audited with ShopCheck."

### Why (context for the agent)
- Owner: Aziz Arrahmen Chihaoui, junior full-stack developer. Target: React developer at e-commerce
  agencies (e.g. Medienwerft: React SPAs, responsive web design, e-commerce, Node.js, SASS, unit tests).
- Pairs with **ShopCheck** (`../shopcheck`): ShopCheck audits shops; Fadenwerk is a shop built to pass
  every ShopCheck rule (target: score 100, documented in the README).
- **Original work only:** features may be *like* big fashion shops (filters, size picker, free returns,
  chat), but no copied names, logos, layouts, copy, images or colour schemes of any real shop.
- No employer (ISTARI.AI) code, data or names in this repo. Never commit secrets or `.env`.

## 2. Scope v1

### Storefront (customers)
- Home (campaign hero, categories, new in, bestsellers), category pages (women / men / shoes / accessories)
- **Filters & sorting** in the URL (size, colour, brand line, price range, sale), pagination
- Product page: gallery, colour variants, **size picker with stock per size**, size guide, delivery and
  returns info, reviews, "complete the look", Product JSON-LD
- Search with suggestions; wishlist (works logged out, merges on login)
- Cart (drawer + page), **checkout** in steps: address → shipping method → payment (mock provider by
  default, Stripe test mode optional) → confirmation
- Account: sign up / log in, addresses, order history, order tracking, **start a return** (pick items + reason)
- Forms: contact, newsletter, return request – validated on client and server (same schema)
- **Live chat widget** (customer ↔ staff, WebSockets), works for guests, attaches order number if known
- Accessible (WCAG 2.2 AA), responsive 375/768/1024/1440, `prefers-reduced-motion`, fast (LCP < 2.5 s)

### Back office (staff)
- Login with roles: `admin`, `support`, `warehouse`
- **Overview:** revenue today/7d/30d, orders, conversion proxy, AOV, **revenue by channel**
  (web / mobile web / marketplace / social – channel stored on each order), returns rate
- **Orders:** table with filters, order detail, status workflow
  (paid → packed → shipped → delivered; cancel/refund), print packing slip
- **Deliveries:** shipments by carrier and status, late deliveries highlighted
- **Returns:** RMA queue (requested → received → inspected → refunded/rejected), return reasons chart
- **Inventory:** stock per SKU (product × colour × size), **low-stock alerts**, restock entry
- **Customers:** list, detail with orders and chats
- **Chat inbox:** open conversations, assign, reply live, canned answers, unread badges
- Audit log of staff actions

### Out of scope v1
Real payments, real carriers (simulated tracking events), marketplace integrations, multi-language
(EN first; DE later), AI chatbot (possible v2: assistant that hands over to a human).

## 3. Tech stack (confirmed with Aziz)

- **Monorepo:** npm workspaces (`apps/storefront`, `apps/admin`, `apps/api`, `packages/shared`, `packages/db`)
- **Storefront:** Next.js (App Router) + TypeScript, server-rendered catalogue and product pages for speed/SEO,
  SCSS modules + CSS custom properties (no Tailwind)
- **Admin:** Vite + React + React Router SPA, SCSS modules, TanStack Query for server state, own SVG charts
- **API:** Node + Fastify + TypeScript, PostgreSQL, Zod schemas shared with both frontends,
  WebSockets for chat, cookie sessions (httpOnly), argon2 password hashing, rate limiting
- **Data:** SQL migrations; seed script generates an original catalogue (~120 products, variants, stock)
  and ~6 months of synthetic orders, shipments, returns and chats so the dashboard has realistic data –
  clearly labelled as demo data
- **Images:** no photos of real shops; use licensed stock photos (license noted per image) or generated
  product illustrations
- **Tests:** Vitest (business rules, API), React Testing Library (components), Playwright E2E
  (buy flow, return flow, chat between customer and staff)
- **Ops:** Docker Compose (storefront, admin, api, db), GitHub Actions CI. **Local only until Aziz decides on hosting.**

## 4. Architecture

```
Storefront (Next.js) ──REST──┐                 ┌── Admin (React SPA)
       │  chat (WebSocket)   ▼                 ▼     chat inbox (WebSocket)
       └──────────────►  API (Fastify)  ◄──────┘
                              │
                         PostgreSQL
     products · variants · stock · carts · orders · shipments · returns · chats · users · audit_log
```

Business rules live in the API (and are unit-tested): stock is reserved at checkout and released on
cancel; order status can only move along the workflow; returns allowed within 30 days, per item;
refunds update revenue reporting; every staff change writes an audit-log entry.

## 5. Milestones
1. Repo skeleton, Docker, DB schema + seed, design tokens, API for catalogue.
2. Storefront: home, category with filters, product page, search, cart.
3. Checkout, accounts, order history, forms.
4. Admin: login/roles, overview, orders, inventory.
5. Deliveries, returns flow (customer + staff), live chat both sides.
6. Polish: a11y, responsive QA, E2E tests, ShopCheck audit = 100, README with GIF.

## 6. Working rules for the agent
- Ask Aziz before big decisions. Keep code small and explainable.
- Frontend quality is the point: responsive at 375/768/1024/1440, keyboard accessible, visible focus,
  no layout shift, fast. Use the ui-ux-pro-max skill (`../ui-ux-pro-max-skill`) for design decisions.
- Every business rule gets a unit test. Keep tests green.
- Never commit secrets or `.env`. Commit only when Aziz asks.
