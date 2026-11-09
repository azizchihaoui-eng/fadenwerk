# Fadenwerk

A complete fashion shop – storefront, live support and back office – built like an agency would ship it,
and audited with [ShopCheck](../shopcheck).

> **Demo shop.** Fadenwerk is a fictional brand. All products, customers, orders and chats are generated
> demo data. No real payments, carriers or people.

![Fadenwerk demo: browsing and filtering, product page, bag, checkout, back office, returns queue and a live chat between a phone and the inbox](docs/demo.gif)

**Status:** all six milestones done. Storefront, checkout, accounts, back office, deliveries, returns and live chat,
covered by unit, integration and end-to-end tests, WCAG 2.2 AA checked on every page, ShopCheck score **100/100**
(see [ShopCheck audit](#shopcheck-audit)).

**Online demo** (until 23 Nov 2026): [shop](https://fadenwerk-shop-203535898241.europe-west3.run.app) · [back office](https://fadenwerk-office-203535898241.europe-west3.run.app), on Google Cloud Run. Logins on request; see [DEPLOY.md](DEPLOY.md).

**Try it:** sign in as the demo customer `demo@fadenwerk.example` / `fadenwerk-demo` (invented order history), or check out as a
guest with the test card `4242 4242 4242 4242` (any future date, any CVC). `4000 0000 0000 0002` is declined.

**Back office:** http://localhost:5173, password `fadenwerk-staff` for `mara@` (admin), `tobias@` / `ayla@` (support) and
`jan@` (warehouse), plus `aziz@` (admin) and `reviewer@` (read only) `…@fadenwerk.example`. A public deployment sets its own passwords through `SEED_*_PASSWORD` variables. Each role sees and may do different things. See [CLAUDE.md](CLAUDE.md) for the plan and [DESIGN.md](DESIGN.md) for the design system.

## Stack

| Part | Tech |
| --- | --- |
| Storefront | Next.js 16 (App Router, server components), React 19, TypeScript, SCSS modules + design tokens, Lucide icons |
| Back office | Vite 8 + React 19 SPA, React Router 8, TanStack Query 5, SCSS modules, own SVG charts, served by nginx in Docker |
| API | Node 24, Fastify 5, TypeScript, Zod, PostgreSQL 17, WebSockets (`@fastify/websocket`) for live chat |
| Shared | Zod schemas, business rules and types used by API and frontends; SCSS design tokens |
| Database | Plain SQL migrations, small migration runner, seeded demo data |
| Tests | Vitest (unit, integration against Postgres), React Testing Library, Playwright |
| Ops | Docker Compose, GitHub Actions |
| E2E | Playwright (buy, return, chat flows), axe-core accessibility checks, ShopCheck audit |

```
apps/
  storefront/     Next.js shop (what customers see)
  admin/          Back office SPA (what the shop team uses)
  api/            Fastify REST API
packages/
  shared/         Zod schemas, business rules (order workflow, returns, stock, bag), types, design tokens
  db/             SQL migrations, migration runner, demo-data generator + seed
```

## Run it

### Everything in Docker

```bash
docker compose up -d --build   # db (5433), api (4000), storefront (3000), admin (5173)
npm install && npm run db:seed # once: generate the demo data
```

Open http://localhost:3000 (shop) and http://localhost:5173 (back office). If another dev server already uses port 5173 on your machine, open http://127.0.0.1:5173 instead (or set `ADMIN_PORT`), and run E2E tests with `E2E_OFFICE_URL=http://127.0.0.1:5173`.

### Local development

Needs Node ≥ 22.12 and Docker.

```bash
cp .env.example .env        # local-only demo credentials
npm install
npm run db:up               # Postgres in Docker on port 5433
npm run db:seed             # migrate + generate ~120 products and 6 months of orders
npm run dev:api             # http://localhost:4000/api/v1/health
npm run dev:storefront      # http://localhost:3000
npm run dev:admin           # http://localhost:5173
```

### Useful scripts

| Script | What it does |
| --- | --- |
| `npm test` | Unit and component tests in every package (no database needed) |
| `npm run test:integration` | API tests against the seeded database |
| `npm run test:e2e` | Playwright against the running stack: buy, return and chat flows, plus axe accessibility checks on every page |
| `npm run typecheck` | TypeScript in every package |
| `npm run build:storefront` | Production build of the shop |
| `npm run check:styles` | Compiles the design tokens |
| `npm run db:reset` | Drops everything and re-runs migrations (local databases only) |

`node scripts/pixabay.mjs search` / `fetch <ids>` adds Pixabay photos (needs `PIXABAY_API_KEY` in `.env`; search results are cached 24 h as Pixabay asks).

`node scripts/record-demo.mjs && python scripts/frames-to-gif.py` re-records `docs/demo.gif` from the running stack (Pillow, no ffmpeg).

`SEED_NOW=2026-11-08T12:00:00Z npm run db:seed` pins the date the demo data is generated around, for repeatable screenshots.

## Storefront

- **Header:** announcement bar with a pause button, Women/Men switch, search with live suggestions
  (ARIA combobox, `/` shortcut), mega menu (hover intent, Esc, click), mobile drill-down drawer.
  The header shrinks while scrolling down.
- **Category pages:** filters for size, colour, line, price and sale, with counts. The counts for one filter
  ignore that filter's own selection. All filters live in the URL, so links can be shared and the back button
  works. Controls update instantly while results load. Mobile gets a bottom sheet.
- **Product page:** gallery, colour and size pickers built on native radios, stock per size ("2 left", sold out),
  size guide dialog, sticky add-to-bag bar on mobile, details accordions, reviews, "complete the look",
  Product JSON-LD with offer, rating and return policy.
- **Bag:** drawer and page, quantities checked against stock, free-delivery progress. The bag lives server-side
  behind an httpOnly cookie. Browser calls go through Next on the same origin, so there's no CORS.
- **Wishlist:** works logged out (local storage on the device) and merges into the account on login.
- **Checkout:** address → delivery (standard / express) → payment (mock provider: card or invoice) → confirmation, on one page with the
  thread as stepper. Saved addresses for signed-in customers, formatted card fields, inline validation with an error summary,
  idempotent "Pay" (a double click never creates two orders).
- **Accounts:** sign up / sign in (argon2id, httpOnly session cookie, rate-limited), order history, order tracking with carrier events,
  address book. Guests get a private order link.
- **Returns:** "Start a return" on the order page (account or private guest link) while the 30-day window is open: tick items,
  pick how many and why, see the refund estimate, get an RMA number. The page then tracks the return until it's refunded,
  and shows the reason if it was rejected.
- **Live chat:** "Chat with us" button on every page except checkout (it moves above the sticky add-to-bag bar on phones).
  Works for guests (private httpOnly cookie) and signed-in customers (name, e-mail and the order number from the current page are prefilled).
  Messages arrive live over a WebSocket with typing and "seen" indicators, an unread badge, reconnects with backoff,
  and falls back to polling. Writing always goes through plain REST calls.
- **Forms:** contact (with order number for order questions) and newsletter, validated in the browser and on the server with the same schema.
- **Images:** 44 licensed stock photos for 38 styles: 38 from Unsplash (hotlinked, as Unsplash asks) and 6 from Pixabay (belts, tee, hiking boot, bag,
  ballet flat; downloaded to `public/photos/` as 480/960 px WebP, since Pixabay doesn't allow hotlinking). Shoes, jeans, shirts, tees, knitwear, coat, trousers, bags, hats, scarves, gloves,
  hand-picked at full size with no visible third-party brands, hotlinked, photographer credited on the product and on
  `/legal/image-credits`. A photographed product is sold in exactly the colours its photos show. Every other product gets a
  generated illustration in its colour, in the same 3:4 frame.
- Accessible by construction: native `<dialog>` for drawers and sheets, visible focus, live-region announcements,
  44px targets, `prefers-reduced-motion`. Checked at 375/768/1024/1440 with no horizontal scroll.

## Back office

- **Roles:** admin (everything); support (overview, orders, cancelling, customers, chat, refunding or rejecting returns);
  warehouse (fulfilling orders, carrier scans, receiving and inspecting returns, stock).
  **Read only** (`reviewer@`): sees every page, including the chat inbox, but every change is refused by the API and its buttons are hidden.
  The API checks every permission; the app only hides what a role can't use. Staff sign in with their own strict cookie (`fw_staff`).
- **Overview:** net revenue (after refunds), orders, average order value, conversion (orders ÷ visits) and returns rate. Each is
  compared with the previous period. Also: revenue over time (with the previous period dashed), revenue by channel, return reasons,
  and lists of what to fulfil, what's running low and which parcels are late. Every chart has a text summary and a table view.
  The channel colours pass colour-blindness and contrast checks.
- **Orders:** status tabs with counts, filters and search in the URL, bulk "Mark as packed/shipped", order detail with the status
  thread, carrier events, a printable packing slip, and only the next steps your role may take.
- **Deliveries:** parcels by carrier and status, late ones flagged with days late, per-carrier on-time rate, and simulated
  carrier scans (in transit, out for delivery, delivered, problem). "Delivered" completes the order through the normal workflow.
- **Returns:** RMA queue with status tabs, a return-reasons chart and a to-do list. The detail page shows only the steps your role may take:
  the warehouse marks the parcel received and inspected, support refunds (goods go back into stock and the money is refunded) or rejects
  with a reason that the customer sees.
- **Chat inbox:** open / mine / unassigned / closed, live updates, typing indicator, read receipts, ready-made answers (type `/` in the
  reply box), assign, close and reopen. Customer details and recent orders sit next to the conversation. Unread count in the nav and the tab title.
- **Inventory:** stock per SKU as colour × size grids, low-stock and sold-out flags, restock in two clicks.
- **Team:** members and roles for everyone; when each person last signed in and whether they have an open session for admins only (the API leaves those fields out for other roles).
- **Customers** with orders, spend and addresses. **Audit log** of every staff change and sign-in.
- Light by default, dark mode on request; responsive down to phones; pages load on demand.

## API (v1)

| Endpoint | Description |
| --- | --- |
| `GET /api/v1/health` | Database status and the demo-data flag |
| `GET /api/v1/products` | Product list. Query: `department`, `category`, `size`, `colour`, `line` (comma-separated), `minPrice`, `maxPrice` (€), `sale`, `q`, `sort` (`bestsellers` \| `newest` \| `price-asc` \| `price-desc`), `page`, `pageSize`. Returns items, total, and facets with counts |
| `GET /api/v1/products/:slug` | Product page data: colours with stock per size, reviews, "complete the look" |
| `GET /api/v1/categories` | Category tree with product counts, per `department` |
| `GET /api/v1/search/suggest?q=` | Search suggestions: products, categories, popular terms |
| `GET /api/v1/cart` | The shopper's bag (from the `fw_cart` cookie) |
| `POST /api/v1/cart/items` | Add `{ sku, quantity }`. Creates the bag and sets the cookie. `409` if not enough stock |
| `PATCH /api/v1/cart/items/:sku` | Set `{ quantity }` (0 removes) |
| `DELETE /api/v1/cart/items/:sku` | Remove a line |
| `POST /api/v1/auth/register` · `login` · `logout`, `GET /api/v1/auth/me` | Accounts. Session in an httpOnly `fw_session` cookie; the guest bag is merged on login |
| `POST /api/v1/checkout/orders` | Place an order from the bag: locks stock, charges the mock provider, reserves stock, empties the bag. `402` declined, `409` stock changed |
| `GET /api/v1/orders/:number` | Order detail for its owner, or for a guest with `?token=` |
| `GET /api/v1/account/orders` · `addresses` · `wishlist` | Account data (signed in) |
| `POST /api/v1/forms/contact` · `newsletter` | Forms (rate-limited) |
| `POST /api/v1/admin/auth/login` · `logout`, `GET …/me` | Staff sign-in (separate cookie, strict SameSite) |
| `GET /api/v1/admin/overview?period=` | KPIs with previous period, series, channels, return reasons, alerts |
| `GET /api/v1/admin/orders` · `/:number`, `POST …/:number/status`, `POST …/bulk-status` | Orders and the status workflow |
| `GET /api/v1/admin/inventory`, `POST …/:sku/restock` | Stock grid and restocking |
| `GET /api/v1/admin/customers` · `/:id`, `GET /api/v1/admin/audit` | Customers and the audit log |
| `POST /api/v1/orders/:number/returns` | Start a return `{ items: [{ orderItemId, quantity, reason, comment? }], token? }`. `409` outside the window or for units already returned |
| `GET /api/v1/admin/returns` · `/:rma`, `POST …/:rma/status` | RMA queue (with reasons breakdown), detail and the return workflow |
| `GET /api/v1/admin/deliveries`, `POST …/:tracking/scan` | Parcels by carrier and status; simulated carrier scans |
| `GET /api/v1/chat/conversation`, `POST /api/v1/chat/conversations` · `messages` · `read` | Customer chat (session or `fw_chat` cookie) |
| `GET /api/v1/admin/chats` · `/unread` · `/:id`, `POST …/:id/messages` · `read` · `assign` · `status` | Staff chat inbox |
| `WS /api/v1/chat/ws`, `WS /api/v1/admin/chats/ws` | Live chat events: `message`, `typing`, `read`, `conversation`. Origin-checked |

Invalid input gets a `400` with field-level messages. The same Zod schemas validate the storefront's URL state.

## Business rules (unit-tested)

- **Order workflow:** paid → packed → shipped → delivered → refunded. Cancelling is only allowed before shipping.
- **Returns:** only for delivered items, within 30 days of delivery, per item and never more units than were bought (units in a
  return that wasn't rejected count as used). RMA flow: requested → received → inspected → refunded | rejected; the warehouse
  handles the parcel, support decides. A refund pays back the item prices (not delivery), puts the units back on hand, and
  turns a fully returned order into "refunded". A rejection needs a reason.
- **Chat:** guests only ever see their own conversation (a random token, stored hashed); replying assigns the chat to whoever answered.
- **Stock:** available = on hand − reserved. "n left" is shown at 3 or fewer. The database refuses negative stock and reservations above stock on hand.
- **Bag:** never more than is in stock, and at most 10 per line. Lines show a warning if stock drops after adding.
- **Checkout:** stock is reserved when the order is placed (inside one transaction with row locks), released on cancel. A declined
  payment changes nothing. The server recomputes every price and total.
- **Security:** argon2id passwords, session tokens stored only as SHA-256 hashes, no account claiming without verification,
  same message for unknown e-mail and wrong password, cross-origin writes refused, only brand and last 4 digits of a card are kept.
- **Delivery:** free from €60, otherwise €4.95.
- **Revenue:** cancelled and refunded orders don't count; partial refunds from returns are subtracted.
- **Stock movements:** shipping takes units out of on-hand and reserved together; cancelling before shipping releases the
  reservation and refunds the payment. Each status change is one transaction with a row lock, history and an audit entry.
- **Permissions:** what each role may do is one table in `packages/shared/src/admin.ts`, used by the API and the app.

## Demo data

`packages/db/src/seed` generates the data from a fixed seed, so every run gives the same shop:
121 original products in 4 lines (Werk, Atelier, Feld, Basis), about 1,200 SKUs with realistic stock gaps, 1,800 customers,
about 9,800 orders over 6 months across 4 sales channels, and the deliveries, returns and support chats that belong to those orders.
Carriers are invented and tracking is simulated.

## Tests

| Layer | Tool | What |
| --- | --- | --- |
| Business rules | Vitest | Order workflow, stock, bag limits, checkout totals, return window and refund amounts, permissions per role, chat input |
| API | Vitest + Fastify inject, real Postgres | Every route incl. validation, sessions, CSRF origin check, rate limits, stock reservation, refunds, and the chat WebSockets |
| Components | React Testing Library | Forms and error summaries, return form, chat widget, size picker, back-office navigation by role, charts |
| End to end | Playwright | A guest buys (declined card first) and the warehouse packs; a customer returns, the warehouse receives, support refunds; a guest on a phone chats live with support using a ready-made answer |
| Accessibility | Playwright + axe-core | WCAG 2.2 A/AA on all storefront pages (incl. bag, checkout, account, chat panel) and every back-office page and detail page in light and dark theme; no sideways scrolling at 375 px |

CI runs all of it: the E2E job builds the Docker stack, seeds it and runs Playwright.

## ShopCheck audit

[ShopCheck](../shopcheck) (24 shop rules + axe + Core Web Vitals, mobile 375 px and desktop 1440 px) on the production build:

| | Before polish | Now |
| --- | --- | --- |
| Overall | 91 | **100** |
| Performance | 98 | 98–100 |
| Accessibility | 99 | 100 |
| SEO | 99 | 100 |
| Shop UX | 74 | 100 |

What the first audit found, and what changed:

- **Price and "Add to bag" below the first mobile screen** → the gallery lets the next image peek in, and the sticky bar with
  name, price and "Add to bag" shows whenever the main button is out of view (including on arrival).
- **Payment methods not shown** → listed on the product page ("Delivery, returns & payment") and in the footer, as text (no third-party logos).
- **Small tap targets** → size and colour radios now cover their whole tile; newsletter options became 36 px pill chips; product names have a 24 px minimum.
- **Swipe gallery not keyboard-scrollable** → focusable, with a visible focus ring.
- **Missing canonical URL** on the home page (and help, legal pages).

**Product photos.** ShopCheck wants an `<img>` product photo on the first screen and audits the first product the home
page links to. The products the home page shows are getting photos first (`node scripts/unsplash.mjs search home`); with the
gloves photographed, the default audit from the home page scores **100 in every category**. Illustrations stay as inline SVG
until a product has a real photo: swapping them for an `<img>` just to pass the rule would hide the gap.
The seed draws every product's random data the same way with or without photos (and stock per product from its own stream),
so adding a photo never reshuffles other products; a unit test checks that.

**Borderline: blocking time on the mobile home page.** ShopCheck runs mobile with a 4× CPU slowdown; total blocking time
lands at 130–310 ms over repeated runs against a 200 ms threshold, so it passes or fails from run to run. The cost is the
first hydration of the shared shell (framework, header, menus, footer), not page content: a near-empty legal page measures the same.
Lazy-loading the chat widget and the newsletter form made no measurable difference, so those changes weren't kept.
Next step: find out why the validation library (~100 KB) is in every page's bundle (likely the `@fadenwerk/shared` barrel export) and split it out.

**Not audited:** the category and bag pages. ShopCheck finds pages by URL patterns (`/category/…`, `/collections/…`);
`/women/shirts` doesn't match, and `/cart` is disallowed in `robots.txt` (on purpose, it's a personal page). Both are ShopCheck
discovery limits worth fixing there, not reasons to change the shop's URLs. The axe tests above cover those pages instead.

