import { expect, test } from '@playwright/test';
import { OFFICE } from '../playwright.config';
import { signInStaff, STAFF } from './helpers';

test('a guest on a phone chats live with support', async ({ browser }) => {
  const name = `Jonas Test${Date.now() % 100000}`;
  const phone = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const shop = await phone.newPage();
  await shop.goto('/');
  await shop.getByRole('button', { name: /Chat with us/ }).click();
  const panel = shop.getByRole('dialog', { name: 'Chat with us' });
  await panel.getByLabel('Your name').fill(name);
  await panel.getByLabel('How can we help?').fill('Hi! Do the canvas sneakers fit true to size?');
  await panel.getByRole('button', { name: 'Start chat' }).click();
  await expect(panel.getByRole('log')).toContainText('canvas sneakers');

  // Support opens the new conversation from the inbox
  const office = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await signInStaff(office, STAFF.support);
  await office.goto(`${OFFICE}/chat?filter=unassigned`);
  await office.getByRole('link', { name: new RegExp(name) }).first().click();
  const thread = office.getByRole('log', { name: `Messages with ${name}` });
  await expect(thread).toContainText('canvas sneakers');

  // Customer → staff, live
  await panel.getByLabel('Your message').fill('I usually wear 42.');
  await panel.getByLabel('Your message').press('Enter');
  await expect(thread).toContainText('I usually wear 42.');

  // Staff → customer with a ready-made answer, live
  const reply = office.getByRole('combobox', { name: /Reply to Jonas/ });
  await reply.fill('/siz');
  await expect(office.getByRole('listbox', { name: 'Ready-made answers' })).toBeVisible();
  await reply.press('Enter');
  await expect(reply).toHaveValue(/Our cuts are relaxed/);
  await reply.press('Enter');
  await expect(panel.getByRole('log')).toContainText('Our cuts are relaxed');
  await expect(panel.getByRole('log')).toContainText('Tobias, Fadenwerk team');

  // Replying assigned the chat to Tobias; closing it takes it out of the open list
  await expect(office.getByText('Assigned to you')).toBeVisible();
  await office.getByRole('button', { name: 'Close chat' }).click();
  await expect(office).toHaveURL(/\/chat(\?filter=unassigned)?$/);
  await expect(office.getByRole('link', { name: new RegExp(name) })).toHaveCount(0);
});
