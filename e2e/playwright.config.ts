import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the running stack (`docker compose up --build`, or the dev servers).
 * They create their own orders, returns and chats, so they can run again and again on the seeded data.
 */
export const SHOP = process.env.E2E_SHOP_URL ?? 'http://localhost:3000';
export const OFFICE = process.env.E2E_OFFICE_URL ?? 'http://localhost:5173';

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1, // the flows share stock and the staff inbox
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : 'list',
  use: {
    baseURL: SHOP,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Locally use the installed Edge; CI installs Playwright's Chromium
    channel: process.env.CI ? undefined : (process.env.E2E_CHANNEL ?? 'msedge'),
  },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }],
});
