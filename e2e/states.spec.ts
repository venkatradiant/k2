// Loading, empty and error states, driven by the mock server's ?scenario= switch.
import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('error scenario shows a recoverable error', async ({ page }) => {
  await signIn(page, '/cases?scenario=error');
  await expect(page.getByRole('alert').filter({ hasText: 'could not load' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Try again/ })).toBeVisible();
  await page.goto('/?scenario=default');
});

test('empty scenario shows helpful empty states', async ({ page }) => {
  await signIn(page, '/alerts?scenario=empty');
  await expect(page.getByText('Inbox zero')).toBeVisible();
  await page.goto('/cases');
  await expect(page.getByText('No cases yet')).toBeVisible();
  await page.goto('/?scenario=default');
});

test('unknown routes show the 404 page', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { name: 'This page doesn’t exist' })).toBeVisible();
});
