import { expect, request, type APIRequestContext, type Page } from '@playwright/test';
import { OFFICE, SHOP } from '../playwright.config';

export const DEMO_CUSTOMER = { email: 'demo@fadenwerk.example', password: 'fadenwerk-demo' };
export const STAFF = {
  admin: 'mara@fadenwerk.example',
  support: 'tobias@fadenwerk.example',
  warehouse: 'jan@fadenwerk.example',
} as const;
export const STAFF_PASSWORD = 'fadenwerk-staff';

export interface InStock {
  slug: string;
  colour: string;
  size: string;
}

/**
 * A bestseller with a colour and size that has plenty of stock right now. Asked from the API
 * (not the briefly cached product page), so repeated runs never pick a size that just ran out.
 */
export async function productInStock(api: APIRequestContext, department: 'women' | 'men' = 'women'): Promise<InStock> {
  const res = await api.get(`${SHOP}/api/v1/products?department=${department}&sort=bestsellers&pageSize=24`);
  expect(res.ok()).toBe(true);
  const { items } = (await res.json()) as { items: Array<{ slug: string }> };
  for (const { slug } of items) {
    const detail = (await (await api.get(`${SHOP}/api/v1/products/${slug}`)).json()) as {
      colours: Array<{ slug: string; sizes: Array<{ label: string; stock: { level: string } }> }>;
    };
    for (const colour of detail.colours) {
      // One-size items have no size picker (the size is preselected), so look for a sized product
      const size = colour.sizes.find((s) => s.stock.level === 'in' && s.label !== 'One size');
      // The picker shows shoe sizes without the "EU" prefix
      if (size) return { slug, colour: colour.slug, size: size.label.replace('EU ', '') };
    }
  }
  throw new Error(`No ${department} product with stock found`);
}

/** Adds that colour and size to the bag. */
export async function addToBag(page: Page, product: InStock) {
  await page.goto(`/p/${product.slug}?colour=${product.colour}`);
  await page.getByRole('radio', { name: new RegExp(`^${product.size}, `) }).check();
  await page.getByRole('button', { name: 'Add to bag' }).first().click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
}

export async function signInCustomer(page: Page) {
  await page.goto('/account/login');
  await page.getByRole('textbox', { name: 'E-mail', exact: true }).fill(DEMO_CUSTOMER.email);
  await page.getByLabel('Password', { exact: true }).fill(DEMO_CUSTOMER.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/account$/);
}

export async function payWithCard(page: Page, card = '4242 4242 4242 4242') {
  await page.getByLabel('Name on card').fill('Lena Brandt');
  await page.getByLabel('Card number').fill(card);
  await page.getByLabel('Expiry date').fill('1230');
  await page.getByLabel('Security code').fill('123');
  await page.getByRole('button', { name: /^Pay / }).click();
}

export async function signInStaff(page: Page, email: string) {
  await page.goto(`${OFFICE}/login`);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(STAFF_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Back office' }).first()).toBeVisible();
}

/** Back-office API as one staff member, for the steps a test isn't about. */
export async function staffApi(email: string) {
  const api = await request.newContext({ baseURL: OFFICE });
  const res = await api.post('/api/v1/admin/auth/login', { data: { email, password: STAFF_PASSWORD } });
  expect(res.ok(), await res.text()).toBe(true);
  return api;
}
