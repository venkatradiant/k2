import { expect, test } from '@playwright/test';
import { signIn } from './helpers';
import { TEST_ACCOUNT } from './testAccount';

test('redirects to sign-in, rejects a wrong password, signs in and out', async ({ page }) => {
  await page.goto('/cases');
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page).toHaveTitle('Sign in · KII Consulting.Inc');

  await page.getByLabel(/User ID/).fill(TEST_ACCOUNT.email);
  await page.getByLabel(/^Password/).fill('wrong-password');
  await page.getByRole('button', { name: /Sign in/ }).click();
  await expect(page.getByRole('alert')).toHaveText('The user ID or password is incorrect.');

  await page.getByLabel(/^Password/).fill(TEST_ACCOUNT.password);
  await page.getByRole('button', { name: /Sign in/ }).click();
  await expect(page).toHaveURL(/\/cases$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Cases' })).toBeVisible();

  await page.getByRole('button', { name: /Account menu/ }).click();
  await page.getByRole('menuitem', { name: /Sign out/ }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('keeps the session across a reload within the tab', async ({ page }) => {
  await signIn(page, '/tasks');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible();
});
