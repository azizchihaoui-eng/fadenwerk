import { expect, test } from '@playwright/test';
import { OFFICE } from '../playwright.config';
import { addToBag, payWithCard, productInStock, signInCustomer, signInStaff, staffApi, STAFF } from './helpers';

test('a customer returns an item; the warehouse receives it, support refunds it', async ({ page, request, browser }) => {
  // Place an order as the demo customer (the saved address is preselected)
  await signInCustomer(page);
  await addToBag(page, await productInStock(request, 'men'));
  await page.goto('/checkout');
  await page.getByRole('button', { name: 'Continue to delivery' }).click();
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await payWithCard(page);
  await page.waitForURL(/\/checkout\/confirmation\/FW-\d+/);
  const number = page.url().match(/FW-\d+/)![0];

  // Ship and deliver it (not what this test is about, so through the API)
  const admin = await staffApi(STAFF.admin);
  for (const to of ['packed', 'shipped', 'delivered']) {
    const res = await admin.post(`/api/v1/admin/orders/${number}/status`, { data: { to } });
    expect(res.ok(), await res.text()).toBe(true);
  }

  // Customer: start a return; a missing reason is caught first
  await page.goto(`/account/orders/${number}`);
  await page.getByRole('button', { name: 'Start a return' }).click();
  await page.locator('form input[type=checkbox]').first().check();
  await page.getByRole('button', { name: 'Register return' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Please choose a reason.' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Reason' }).selectOption('too_small');
  await page.getByRole('button', { name: 'Register return' }).click();
  await expect(page.getByText('Your return is registered')).toBeVisible();
  const rma = (await page.locator('[role=status] .care-label').textContent())!.trim();
  expect(rma).toMatch(/^RMA-\d+$/);

  // Warehouse: the parcel arrives and is checked, in the back office
  const office = await (await browser.newContext()).newPage();
  await signInStaff(office, STAFF.warehouse);
  await office.goto(`${OFFICE}/returns/${rma}`);
  await office.getByRole('button', { name: 'Mark parcel received' }).click();
  await office.getByRole('button', { name: 'Mark as inspected' }).click();
  await expect(office.getByText('Support decides on the refund from here.')).toBeVisible();

  // Support refunds
  const support = await (await browser.newContext()).newPage();
  await signInStaff(support, STAFF.support);
  await support.goto(`${OFFICE}/returns/${rma}`);
  await support.getByRole('button', { name: /^Refund €/ }).click();
  await expect(support.getByText(/^Refunded €/)).toBeVisible();

  // The customer sees the refund on the order page
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: rma }).getByText('Refunded', { exact: true })).toBeVisible();
  // A fully returned order becomes "refunded" as a whole
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/refunded/i);
});
