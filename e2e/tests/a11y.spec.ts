import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { OFFICE } from '../playwright.config';
import { addToBag, productInStock, signInCustomer, signInStaff, STAFF } from './helpers';

/** axe-core with the WCAG 2.2 A/AA rules. Fails with a readable list of what's wrong where. */
async function expectNoViolations(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const report = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.map((n) => n.target.join(' ')).slice(0, 5).join('\n    ')}`);
  expect(report, `${label}\n${report.join('\n')}`).toEqual([]);
}

test.describe('storefront', () => {
  for (const [path, label] of [
    ['/', 'home'],
    ['/women/shirts', 'category with filters'],
    ['/search?q=linen', 'search results'],
    ['/help', 'help and contact form'],
    ['/account/login', 'sign in'],
    ['/legal/imprint', 'imprint'],
  ] as const) {
    test(label, async ({ page }) => {
      await page.goto(path);
      await expectNoViolations(page, label);
    });
  }

  test('product page, bag, checkout', async ({ page, request }) => {
    const product = await productInStock(request);
    await page.goto(`/p/${product.slug}`);
    await expectNoViolations(page, 'product page');
    await addToBag(page, product);
    await page.goto('/cart');
    await expectNoViolations(page, 'bag page');
    await page.goto('/checkout');
    await expectNoViolations(page, 'checkout');
  });

  test('account, order page with returns, chat panel', async ({ page }) => {
    await signInCustomer(page);
    await expectNoViolations(page, 'account');
    // Signed in, the sign-in page sends you on (and never to another site)
    await page.goto('/account/login?next=//evil.example');
    await expect(page).toHaveURL(/\/account$/);
    await page.locator('[class*="orderRow"]').first().click();
    await page.waitForURL(/\/account\/orders\//);
    await expectNoViolations(page, 'order page');
    await page.getByRole('button', { name: /Chat with us/ }).click();
    await expect(page.getByRole('dialog', { name: 'Chat with us' })).toBeVisible();
    await expectNoViolations(page, 'chat panel');
  });

  test('phone: home and menu', async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })).newPage();
    await page.goto('/');
    await expectNoViolations(page, 'home at 375px');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'no sideways scrolling at 375px').toBe(0);
  });
});

test.describe('back office', () => {
  for (const theme of ['light', 'dark'] as const) {
    test(`every page, ${theme} theme`, async ({ browser }) => {
      const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
      await page.addInitScript((t) => localStorage.setItem('fw_admin_theme', t), theme);
      await signInStaff(page, STAFF.admin);
      for (const path of ['/', '/orders', '/deliveries', '/returns', '/chat', '/inventory', '/customers', '/audit']) {
        await page.goto(`${OFFICE}${path}`);
        await page.waitForLoadState('networkidle');
        await expectNoViolations(page, `${path} (${theme})`);
      }
      // Detail pages: the first row of each list
      for (const [list, link] of [
        ['/orders', 'a[href^="/orders/FW-"]'],
        ['/returns', 'a[href^="/returns/RMA-"]'],
        ['/chat', 'a[href^="/chat/"]'],
        ['/customers', 'a[href^="/customers/"]'],
      ] as const) {
        await page.goto(`${OFFICE}${list}`);
        await page.locator(link).first().click();
        await page.waitForLoadState('networkidle');
        await expectNoViolations(page, `${list} detail (${theme})`);
      }
    });
  }
});
