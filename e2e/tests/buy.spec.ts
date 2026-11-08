import { expect, test } from '@playwright/test';
import { OFFICE } from '../playwright.config';
import { addToBag, payWithCard, productInStock, signInStaff, STAFF } from './helpers';

test('a guest buys a product, and the warehouse packs the order', async ({ page, request, browser }) => {
  await addToBag(page, await productInStock(request));

  // Bag page → checkout
  await page.goto('/cart');
  await page.getByRole('link', { name: /checkout/i }).first().click();
  await page.waitForURL(/\/checkout$/);

  // Address: a wrong postcode is caught before moving on
  await page.getByLabel('E-mail', { exact: true }).fill(`e2e.${Date.now()}@example.com`);
  await page.getByLabel('Full name').fill('Lena Brandt');
  await page.getByLabel('Street and house number').fill('Hafenweg 12');
  await page.getByLabel('Postcode').fill('2045');
  await page.getByLabel('Town or city').fill('Hamburg');
  await page.getByRole('button', { name: 'Continue to delivery' }).click();
  await expect(page.locator('[id$="postalCode-error"]')).toBeVisible();
  await page.getByLabel('Postcode').fill('20457');
  await page.getByRole('button', { name: 'Continue to delivery' }).click();

  await page.getByText('Express delivery').click();
  await page.getByRole('button', { name: 'Continue to payment' }).click();

  // A declined card changes nothing; the test card then goes through
  await payWithCard(page, '4000 0000 0000 0002');
  await expect(page.getByText('Your card was declined').first()).toBeVisible();
  await page.getByLabel('Card number').fill('4242 4242 4242 4242');
  await page.getByRole('button', { name: /^Pay / }).click();

  await page.waitForURL(/\/checkout\/confirmation\/FW-\d+/);
  await expect(page.getByRole('heading', { name: 'Thank you, Lena' })).toBeVisible();
  const number = page.url().match(/FW-\d+/)![0];
  const bagCount = await page.evaluate(() => fetch('/api/v1/cart').then((r) => r.json()).then((c) => c.itemCount));
  expect(bagCount).toBe(0);

  // The warehouse finds the paid order and packs it
  const office = await (await browser.newContext()).newPage();
  await signInStaff(office, STAFF.warehouse);
  await office.goto(`${OFFICE}/orders/${number}`);
  await expect(office.getByRole('heading', { name: number })).toBeVisible();
  await office.getByRole('button', { name: 'Mark as packed' }).click();
  await expect(office.getByRole('button', { name: 'Mark as shipped' })).toBeVisible();
});
