/**
 * Records the README demo: key moments of the shop, the back office and a live chat, as PNG frames.
 * scripts/frames-to-gif.py then turns them into docs/demo.gif.
 *
 *   docker compose up -d --build && npm run db:seed
 *   node scripts/record-demo.mjs && python scripts/frames-to-gif.py
 *
 * Frame names carry how long each frame is shown: 0007_1200.png = frame 7, 1.2 s.
 * Split-screen frames come as a pair (…_left.png / …_right.png) and are joined by the Python script.
 */
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const SHOP = process.env.E2E_SHOP_URL ?? 'http://localhost:3000';
const OFFICE = process.env.E2E_OFFICE_URL ?? 'http://localhost:5173';
const OUT = fileURLToPath(new URL('../.demo-frames/', import.meta.url));
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) rmSync(OUT + f);

let n = 0;
const name = (ms, side = '') => `${OUT}${String(++n).padStart(4, '0')}_${ms}${side ? `_${side}` : ''}.png`;
const snap = async (page, ms) => {
  await page.waitForTimeout(250); // let transitions settle
  await page.screenshot({ path: name(ms) });
};
/** One split-screen frame: customer on the left, back office on the right. */
const pair = async (left, right, ms) => {
  await Promise.all([left.waitForTimeout(250), right.waitForTimeout(250)]);
  const file = name(ms, 'left');
  await left.screenshot({ path: file });
  await right.screenshot({ path: file.replace('_left', '_right') });
};

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? (process.env.CI ? undefined : 'msedge') });
const shop = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })).newPage();

// 1. Home and the mega menu
await shop.goto(SHOP, { waitUntil: 'networkidle' });
await snap(shop, 1800);
await shop.getByRole('button', { name: 'Clothing' }).click();
await snap(shop, 1400);
await shop.keyboard.press('Escape');

// 2. Category with a filter (all state in the URL)
await shop.goto(`${SHOP}/women/shoes`, { waitUntil: 'networkidle' });
await snap(shop, 1200);
await shop.getByRole('button', { name: '38', exact: true }).click();
await shop.waitForURL(/size=38/);
await shop.getByRole('checkbox', { name: /Cognac/ }).check();
await shop.waitForURL(/colour=/);
await shop.waitForLoadState('networkidle');
await snap(shop, 1400);

// 3. Product page → size → bag drawer
// A bestseller with a size that has plenty of stock right now (asked live, not from the cached page)
// Prefer a product with a real photo (the shoes), then any sized one
const { items } = await (await fetch(`${SHOP}/api/v1/products?department=women&sort=bestsellers&pageSize=48`)).json();
const details = await Promise.all(items.map(async ({ slug }) => ({ slug, ...(await (await fetch(`${SHOP}/api/v1/products/${slug}`)).json()) })));
details.sort((a, b) => Number(b.colours.some((c) => c.images.length > 0)) - Number(a.colours.some((c) => c.images.length > 0)));
let pick;
for (const detail of details) {
  const slug = detail.slug;
  // A sized product (one-size items have no size picker)
  const inStock = (s) => s.stock.level === 'in' && s.label !== 'One size';
  const colour = detail.colours.find((c) => c.images.length > 0 && c.sizes.some(inStock)) ?? detail.colours.find((c) => c.sizes.some(inStock));
  if (colour) {
    pick = { slug, colour: colour.slug, size: colour.sizes.find(inStock).label.replace('EU ', '') };
    break;
  }
}
await shop.goto(`${SHOP}/p/${pick.slug}?colour=${pick.colour}`, { waitUntil: 'networkidle' });
await snap(shop, 1600);
await shop.getByRole('radio', { name: new RegExp(`^${pick.size}, `) }).check();
await snap(shop, 900);
await shop.getByRole('button', { name: 'Add to bag' }).first().click();
await shop.locator('dialog[open]').waitFor();
await snap(shop, 1800);
await shop.keyboard.press('Escape');

// 4. Checkout as a guest → confirmation
await shop.goto(`${SHOP}/checkout`, { waitUntil: 'networkidle' });
await shop.getByLabel('E-mail', { exact: true }).fill('lena.brandt@example.com');
await shop.getByLabel('Full name').fill('Lena Brandt');
await shop.getByLabel('Street and house number').fill('Hafenweg 12');
await shop.getByLabel('Postcode').fill('20457');
await shop.getByLabel('Town or city').fill('Hamburg');
await snap(shop, 1200);
await shop.getByRole('button', { name: 'Continue to delivery' }).click();
await shop.getByRole('button', { name: 'Continue to payment' }).click();
await shop.getByLabel('Name on card').fill('Lena Brandt');
await shop.getByLabel('Card number').fill('4242 4242 4242 4242');
await shop.getByLabel('Expiry date').fill('1230');
await shop.getByLabel('Security code').fill('123');
await snap(shop, 1200);
await shop.getByRole('button', { name: /^Pay / }).click();
await shop.waitForURL(/confirmation/);
await shop.waitForLoadState('networkidle');
await snap(shop, 1800);
const orderNumber = shop.url().match(/FW-\d+/)[0];

// 5. Back office: overview, the new order, returns
const office = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })).newPage();
await office.goto(`${OFFICE}/login`);
await office.getByLabel('E-mail').fill('mara@fadenwerk.example');
await office.getByLabel('Password').fill('fadenwerk-staff');
await office.getByRole('button', { name: 'Sign in' }).click();
await office.getByText('Revenue over time').waitFor();
await office.waitForLoadState('networkidle');
await snap(office, 2200);
await office.goto(`${OFFICE}/orders/${orderNumber}`, { waitUntil: 'networkidle' });
await snap(office, 1400);
await office.getByRole('button', { name: 'Mark as packed' }).click();
await snap(office, 1200);
await office.goto(`${OFFICE}/returns`, { waitUntil: 'networkidle' });
await snap(office, 1800);

// 6. Live chat: a customer on a phone, support in the inbox
const phone = await (await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })).newPage();
await phone.goto(SHOP, { waitUntil: 'networkidle' });
await phone.getByRole('button', { name: /Chat with us/ }).click();
const panel = phone.getByRole('dialog', { name: 'Chat with us' });
await panel.getByLabel('Your name').fill('Jonas Weber');
await panel.getByLabel('How can we help?').fill('Hi! Do the canvas sneakers fit true to size?');
await panel.getByRole('button', { name: 'Start chat' }).click();
await panel.getByRole('log').waitFor();
// Taller window, so the inbox fills its half of the split frame
await office.setViewportSize({ width: 1100, height: 960 });
await office.goto(`${OFFICE}/chat`, { waitUntil: 'networkidle' });
await office.getByRole('link', { name: /Jonas Weber/ }).first().click();
await office.getByRole('log').waitFor();
await pair(phone, office, 1800);
const reply = office.getByRole('combobox', { name: /Reply to Jonas/ });
await reply.fill('/siz');
await pair(phone, office, 1500);
await reply.press('Enter');
await reply.press('Enter');
await panel.getByRole('log').getByText(/Our cuts are relaxed/).waitFor();
await pair(phone, office, 2600);
// Tidy up: the demo chat leaves the "open" list
await office.getByRole('button', { name: 'Close chat' }).click();

await browser.close();
console.log(`${n} frames in ${OUT}`);
