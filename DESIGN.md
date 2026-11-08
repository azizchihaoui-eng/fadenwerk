# Fadenwerk – Design direction

> Status: **proposal, waiting for Aziz's OK.** Once approved, this file is the design source of truth
> for both apps. Tokens below become `packages/shared/styles/tokens.scss` in milestone 1.
> Built with the ui-ux-pro-max skill (`--design-system` for storefront and admin, plus typography,
> colour, UX and chart searches). Where I didn't follow the skill, section 2 says why.

---

## 1. The idea in one line

**"Made like a workshop, shown like a lookbook."** The product photos carry the colour. The interface
stays quiet, precise and a bit industrial (*Werk* = works). It has one recurring signature: **the thread**.

Two brand devices, used the same way everywhere:

| Device | What it is | Where it appears |
|---|---|---|
| **The thread** | A 2px line in *Waid* blue (woad, the historic European textile dye). It marks where you are and how far along you are. | Active nav item, checkout stepper, order-tracking timeline, focus ring, selected size, admin order timeline |
| **The care label** | Small uppercase mono text in a 1px box, styled like the label sewn into a garment | Badges (`NEW IN`, `2 LEFT`, `ORGANIC COTTON`), SKU and order numbers, size-guide values, the "Demo data" marker |

Both come from the subject (thread, dye, garment labels), so the identity is original and doesn't
copy any real shop.

---

## 2. What I took from ui-ux-pro-max and what I overrode

| Skill output | Decision | Why |
|---|---|---|
| Priority rules: 4.5:1 contrast, 44px targets, visible focus, CLS < 0.1, reduced motion, labels on all fields, errors next to the field | **Adopted in full** | These are non-negotiable and match ShopCheck |
| Storefront style "Liquid Glass" | Rejected | Blur on top of product photos hurts readability and LCP. It's also an Apple-platform look, not a fashion one |
| Storefront pattern "Feature-Rich Showcase" | Rejected | That's a SaaS landing pattern. A shop home page is image-led and campaign-led |
| Storefront palette: stone + gold accent | Kept the restraint, replaced the accent | Gold on cream is the most common "premium" template look. One cool dye blue is more distinctive |
| Cormorant + Montserrat; Playfair + Inter | Rejected | They're overused, and Cormorant breaks down at small sizes |
| Admin "Glassmorphism", dark by default, Fira Code headings | Rejected | Dense data needs flat, high-contrast surfaces. A mono font for headings slows scanning. Dark mode is offered as an option, not the default |
| Admin density 8 (8–32px spacing) | **Adopted** | |
| GSAP scroll reveals | Rejected | Adds bundle weight for little gain. CSS transitions are enough, which keeps the code small (CLAUDE.md §6) |
| Charts: line for trends, direct labels, never colour alone, a data-table fallback | **Adopted** | |
| Icons: SVG (Lucide/Heroicons), no emoji | **Adopted**: Lucide at a 1.5px stroke to match the hairlines | |

---

## 3. Tokens

### 3.1 Colour – storefront (light only in v1)

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--c-paper` | `#FFFFFF` | Page and product grid background (lets photos read true) | – |
| `--c-chalk` | `#F2F3F6` | Section bands, image placeholder, filter rail | – |
| `--c-ink` | `#13141A` | Text, primary button fill | 18.6:1 on paper |
| `--c-ink-muted` | `#5D6068` | Secondary text, meta | 6.3:1 paper / 5.7:1 chalk |
| `--c-line` | `#DCDEE4` | Hairlines, input borders (inputs use `--c-ink-muted` border for 3:1) | – |
| `--c-waid` | `#2E45C8` | **The thread**: focus, selection, links, progress, sale % | 7.5:1 on paper |
| `--c-waid-tint` | `#E8EBFB` | Selected chip background | – |
| `--c-success` | `#1E7A4C` | In stock, delivered | 5.4:1 |
| `--c-warning` | `#8A5100` | Low stock, late | 6.4:1 (5.3:1 on its own 14% tint) |
| `--c-danger` | `#B42318` | Errors, out of stock | 6.5:1 |

Rules: the primary CTA ("Add to bag", "Pay") is **ink**, not blue. Blue means "you are here / selected
/ progress", so it never competes with product colour. Sale prices are shown as ink price + struck-through
muted price + a blue `−30 %` care label. No red for sale prices.

### 3.2 Colour – admin (light default + dark)

| Token | Light | Dark |
|---|---|---|
| `--a-bg` | `#F5F6F8` | `#0F1014` |
| `--a-surface` | `#FFFFFF` | `#17181E` |
| `--a-raised` | `#FFFFFF` | `#1E2028` |
| `--a-ink` | `#13141A` | `#ECEDF1` |
| `--a-ink-muted` | `#5D6068` | `#A3A6AE` |
| `--a-line` | `#E3E5EA` | `#2A2C35` |
| `--a-waid` | `#2E45C8` | `#8C9BFF` |
| `--a-success` / `warning` / `danger` | `#1E7A4C` / `#8A5100` / `#B42318` | `#4CC38A` / `#E2A33B` / `#F07167` |

**Channel colours** (charts only; always paired with a direct label):
Light: Web `#2E45C8` · Mobile web `#6F84E0` · Marketplace `#B7791F` · Social `#1F8A70`.
Dark: Web `#7B8AF2` · Mobile web `#3F51C0` · Marketplace `#BC8230` · Social `#33A283`.
Both validated with the dataviz palette checks (lightness band, CVD separation, normal-vision floor, contrast).

### 3.3 Typography

| Role | Family | Settings |
|---|---|---|
| Display | **Archivo** (variable, width axis) | `wdth 118`, `wght 700`, tracking `-0.015em`. Short headlines only, may be uppercase |
| UI + body | **Instrument Sans** (variable) | 400 / 500 / 600; `font-variant-numeric: tabular-nums` on prices and all admin numbers |
| Labels + data | **IBM Plex Mono** | 400 / 500; uppercase, tracking `0.08em` for care labels; normal case for SKUs and order IDs |

All three load with `next/font` (storefront) and `@fontsource-variable` (admin): self-hosted,
`display: swap`, preloaded, with size-adjusted fallbacks so text doesn't shift when fonts load.

**Storefront scale** (fluid, `clamp`):

| Token | Size | Line height |
|---|---|---|
| `--t-display` | `clamp(2.5rem, 1.4rem + 5vw, 5.5rem)` | 0.95 |
| `--t-h1` | `clamp(2rem, 1.5rem + 2vw, 3.25rem)` | 1.05 |
| `--t-h2` | `clamp(1.5rem, 1.25rem + 1vw, 2.25rem)` | 1.1 |
| `--t-h3` | `1.25rem` | 1.3 |
| `--t-body` | `1rem` | 1.55 |
| `--t-small` | `0.875rem` | 1.45 |
| `--t-label` | `0.75rem` mono | 1.3 |

**Admin scale:** body `0.875rem` (14px), table `0.875rem`, label `0.75rem`, KPI number `1.75rem`
Instrument Sans 600, page title `1.25rem`. Body text never goes below 14px; mono labels never go below 12px.

### 3.4 Space, shape, depth, motion

- **Spacing** (4px base): `4 8 12 16 24 32 48 64 96 128`. Storefront sections use 64–128; admin uses 8–32.
- **Radius:** controls are **pills** (`999px`): buttons, search field, chips, department switch.
  Image tiles `10px`, hero and drawer promo `16px`, size buttons `10px`, popovers `20px`.
  Exception: the product page gallery stays square and edge to edge. Care labels stay square because they're labels.
  Admin `6px` for cards and inputs, `4px` for pills.
- **Elevation:** storefront has no shadows, only hairlines. Overlays (drawer, dialog, chat panel) get
  `0 24px 48px -12px rgb(19 20 26 / .18)`. Admin cards are flat with a 1px line; only menus and popovers get a shadow.
- **Motion:** `--dur-fast 120ms` (hover, press), `--dur-base 200ms` (drawers, accordions), `--dur-slow 320ms`
  (page-level). Easing `cubic-bezier(.2,.7,.2,1)`. Animate only `transform` and `opacity`.
  Under `prefers-reduced-motion: reduce`: no movement, only 0–120ms opacity fades.
- **Focus:** `outline: 2px solid var(--c-waid); outline-offset: 3px`, on every interactive element, never removed.
- **Breakpoints:** base 375 · `md` 768 · `lg` 1024 · `xl` 1440. Container max 1440, side gutter 16 / 24 / 32 / 48.
- **Images:** product images are always **3:4**, on a `--c-chalk` background while loading, served as
  AVIF/WebP with `sizes`. The hero image uses `priority` (LCP); everything else is lazy-loaded.
  **Until photos are chosen**, the storefront draws generated flat illustrations of each garment in its
  colour (`apps/storefront/src/lib/illustrations.ts`): same 3:4 frame, so swapping in photos causes no
  layout change. The campaign hero uses the same drawings on a woven, dyed ground.

---

## 4. Storefront blueprints

**Header (desktop, three rows).** The structure follows how large fashion shops organise their headers;
the look is our own.
1. **Announcement bar** (36px, ink). Left: Help & contact, Track your order. Centre: messages that rotate every 4s
   ("Free delivery from €60" / "30-day free returns" / current promo). There's a pause button, and the rotation is off under
   reduced motion (WCAG 2.2.2). Right: the `DEMO SHOP` care label and `EN · €`.
2. **Main row** (76px).
   - Wordmark.
   - **Department switch** (Women / Men) as a pill segmented control. It changes the campaign, the category tree and the
     search scope, and is stored in a cookie.
   - **Search field** in the centre, the largest element in the row: a 48px pill with a visible 3:1 border and a `/` shortcut hint.
     On focus it opens a suggestion panel with popular searches (chips), matching categories with counts, and product hits
     showing thumbnail, price and the matched text in bold. It uses the ARIA combobox pattern.
   - **Labelled icon actions**: Sign in, Wishlist, Bag (with a blue count badge). Labels show at `lg+`; below that the
     icons keep their `aria-label`.
3. **Category row** (48px). New in · Clothing ▾ · Shoes ▾ · Accessories ▾ · Bestsellers · The linen edit `NEW` · **Sale** (blue).
   On the right, a "Free returns · 30 days" perk. The thread appears under the hovered or open item.
   - **Mega menu**: opens on hover (120ms intent delay) or on click/Enter, and closes on Esc (focus returns to its button),
     on focus leaving the header, or on a scrim click. It has 3 link columns (Category · Shop by · Lines: Werk, Atelier, Feld,
     Basis) and 2 editorial image tiles. The page behind is dimmed with a 40% ink scrim.

Sticky behaviour: on scroll down the announcement bar and category row hide, leaving only the 64px main row
(`transform`, no layout shift). On scroll up the full header returns.

**Header (mobile).**
- Announcement bar (single message).
- Top row: burger · centred wordmark · wishlist · bag.
- An always-visible full-width search pill. Its input uses a 16px font so iOS doesn't zoom.
- Department switch with a Sale link next to it.
- A horizontal row of trending chips.

The burger opens a full-height drawer containing the department switch, category rows (56px, chevrons → sub-levels),
a promo tile, and account / track order / help at the bottom. The drawer traps focus and closes on Esc.

**Home:** not centered and not a carousel.
1. **Trending chips** row directly under the header (round colour thumb + label) for one-tap entry points.
2. Campaign hero: a full-bleed image in a 16px-radius frame. Copy sits bottom-left on a dark gradient scrim (white text ≥ 4.5:1).
   It has the wide uppercase Archivo headline, a one-line sub, and two pill CTAs (white solid + white outline).
   The campaign changes with the department. Height is content-based (500px desktop, 4:5 crop on mobile), never 100vh.
3. Category row: 4 tall 3:4 tiles with the label set in a care-label box.
4. "New in" rail: scroll-snap with visible prev/next buttons (keyboard reachable). Peeking cards show there's more.
5. Editorial block: one story ("The linen edit"), image + 3 products.
6. Bestsellers grid (4 columns → 2 on mobile).
7. Service band: delivery / returns / chat, with Lucide icons and the thread as the divider.
8. Newsletter (labelled field, inline success state) and footer.

**Category page (PLP)**
- Title + result count. Applied filters show as removable chips (they wrap, never get clipped) plus "Clear all".
- `lg+`: a sticky 264px filter rail on the left with collapsible groups (Size, Colour, Line, Price, Sale).
  Below `lg`: a "Filter & sort" button opens a bottom sheet, and the result count updates live inside it.
- Every filter lives in the URL (`?size=38,39&colour=moss&sort=price-asc&page=2`). The back button works.
- **Product card:** 3:4 image (second image on hover for pointer devices only), heart button (44px, labelled),
  name, price (tabular), colour dots (+n), and an optional care label (`NEW IN`, `2 LEFT`). The whole card is one link;
  the heart is a separate button.
- Numbered pagination plus a "Showing 48 of 312" line. No infinite scroll, because of SEO and the footer.

**Product page (PDP)**
- `lg+`: the gallery takes 7 columns as a vertical image stack. The buy box takes 5 columns and is sticky.
  Mobile: a swipe gallery with a dot counter ("2 / 5").
- Buy box: care-label line (`ORGANIC COTTON · MADE IN PORTUGAL`), name (h1), price, colour swatches showing the selected
  colour name, and the **size grid**:
  - each size is a 48×48 button in a `radiogroup`
  - low stock shows a small `2 left` under the size
  - sold-out sizes get a diagonal hairline and stay focusable, which shows a "Notify me" link
  - "Size guide" opens a dialog with a cm table (mono numbers) and a "How to measure" sketch.
- An ink "Add to bag" button runs full width. If no size is picked, an inline error appears at the size grid and focus moves there.
- Accordions: Details & care (with wash-symbol icons), Delivery, Returns.
- Then "Complete the look" (3 cards), reviews (rating summary bar + list), and Product JSON-LD.
- Mobile: a sticky bottom bar with the price and "Add to bag" appears once the main button scrolls out of view.

**Cart & checkout**
- The cart drawer slides from the right (420px wide, full width on mobile). It lists line items with qty steppers and a
  free-shipping progress bar (that's the thread again: "€12 to free delivery").
- Checkout has its own minimal header (wordmark + "Secure checkout", no nav).
  - **Stepper:** Address → Shipping → Payment → Done. Each step is a node on a thread; completed parts are solid,
    the rest dashed. Each step stays editable from the summary.
  - Layout: form on the left (max 560px), order summary on the right (sticky; collapsible on mobile).
  - Forms: labels above fields, `autocomplete` attributes, inline validation on blur, and an error summary at the top
    linked to each field on submit (same Zod schema as the server).
- Confirmation page: order number in mono, the tracking thread at step 1, and "Create an account" if checked out as a guest.

**Account:** a left sub-nav (Orders / Returns / Addresses / Details). Order detail shows the **tracking thread**:
Paid → Packed → Shipped → Delivered, with the carrier events listed under it. "Start a return" lets the customer pick items with checkboxes, then
a reason for each item, then a confirmation step.

**Live chat widget:** a bottom-right ink pill "Chat with us" (respects safe-area insets) opens a 380×560 panel
(full screen on mobile; on phones the launcher is icon-only). The ink header shows opening hours, "usually replies within minutes" and a
green dot while the socket is live. Staff replies carry the agent's first name. The order number from the current page is prefilled. Messages show a typing indicator and announce new ones via `aria-live="polite"`. The panel never covers the "Add to bag" button
on mobile (it sits above the sticky bar).

---

## 5. Admin blueprints

**Shell:** a 232px left sidebar that collapses to a 64px icon rail at `<1280` and becomes a drawer on mobile.
Groups: Overview · Orders · Deliveries · Returns · Inventory · Customers · Chat (unread badge) · Audit log.
Top bar: page title, global search (`Ctrl/⌘ K` command palette: jump to order #, SKU, customer), the `DEMO DATA` label,
a theme toggle, and the user menu with a role chip (`admin` / `support` / `warehouse`).
Navigation items a role can't use are hidden, and the server enforces the same rule.

**Overview**
- Period switch (Today / 7d / 30d / custom) in the URL.
- KPI row (5 tiles): Revenue, Orders, AOV, Conversion proxy, Returns rate. Each has a value, a delta vs the previous period
  (arrow icon + sign + colour, never colour alone), and a sparkline.
- Revenue over time: a line chart with a dashed line for the previous period, a hover/focus tooltip, and a "View as table" toggle.
- **Revenue by channel:** horizontal bars sorted by value, with the label and € value written on each bar, and share %.
- Three "needs attention" lists: low-stock SKUs, late deliveries, unassigned chats. Each row links to its detail page.

**Tables** (orders, deliveries, returns, inventory, customers): one shared `DataTable` component.
40px rows, sticky header, numbers right-aligned and tabular, IDs in mono. Filters and sort live in the URL.
Row checkboxes open a bulk action bar ("Mark 12 as packed"). Empty, loading (skeleton rows) and error states are designed.
Below `md`, rows turn into stacked cards.

**Status pills** (icon + text + colour): `paid` blue · `packed` neutral · `shipped` blue outline · `delivered` green ·
`cancelled` grey strike · `refunded` amber · `late` amber with a clock icon.

**Order detail:** the left column holds line items, totals and the address. The right column holds the **status thread** (the same
component as the storefront tracking), the next allowed action button (e.g. "Mark as packed"), and the audit-log entries for this order.
"Print packing slip" opens a print stylesheet page.

**Inventory:** a SKU matrix per product (colour rows × size columns). Cells are coloured by stock level, with numbers always
shown. Restock is done inline (a number field + save). Low stock (≤ 3) is flagged with a care label.

**Chat inbox:** three panes. The list shows filters (Open / Mine / Unassigned) and unread dots. The conversation pane has canned answers via `/`.
The customer context pane shows the customer, their recent orders and returns, and a link to their profile. It switches to
single-pane navigation on mobile. As built: three panes from 1440px, list + conversation from 1024px; the open conversation is marked with the thread.

---

## 6. Charts (own SVG, per CLAUDE.md)

- One small chart kit: `LineChart`, `BarList` (horizontal bars), `Sparkline`, `Donut` (only for return
  reasons, max 5 slices + "Other").
- Every chart has a title, a one-sentence text summary, direct labels instead of a legend where possible, a light grid in `--a-line`,
  axis text in `--a-ink-muted`, and a "View as table" toggle that renders a real `<table>`.
- Hover and keyboard focus show the same tooltip. Series are told apart by line style as well as colour.

---

## 7. Quality bar (checked before every milestone is called done)

- [ ] Contrast: text ≥ 4.5:1, UI borders and icons ≥ 3:1. Checked in both admin themes.
- [ ] Every control is keyboard reachable with a visible thread-blue focus ring. Dialogs and drawers trap and return focus.
- [ ] Touch targets ≥ 44×44, 8px apart.
- [ ] No layout shift: images have fixed aspect ratios, fonts are size-adjusted, skeletons match the final size.
- [ ] Layout checked at 375 / 768 / 1024 / 1440. No horizontal scroll.
- [ ] `prefers-reduced-motion` respected.
- [ ] Forms: visible labels, `autocomplete`, inline errors and an error summary, and a success state.
- [ ] Icons are Lucide SVGs. Icon-only buttons have `aria-label`. Decorative icons have `aria-hidden`.
- [ ] Storefront LCP < 2.5s on a mid-range mobile profile. Hero image preloaded.
- [ ] Status is never shown by colour alone.

---

## 8. Open decisions for Aziz

1. **Approve this direction** (or say what to change: accent colour, fonts, sharp vs rounded corners).
2. **Name:** the design works with any name. The wordmark is just the name set in Archivo at wide width, so it's easy to swap.
3. **Images:** stock photos or generated illustrations. Either works because the design shows all product images on a
   uniform chalk background at 3:4. With stock photos, pick ones with plain backgrounds so the grid looks consistent.
4. **Admin default theme:** light (my recommendation) or dark.
