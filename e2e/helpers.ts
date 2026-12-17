import { expect, type Page } from '@playwright/test';
import { TEST_ACCOUNT } from './testAccount';

/** Sign in through the real form and wait for the landing page. */
export async function signIn(page: Page, path = '/control-center') {
  await page.goto(path);
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel(/User ID/).fill(TEST_ACCOUNT.email);
  await page.getByLabel(/^Password/).fill(TEST_ACCOUNT.password);
  await page.getByRole('button', { name: /Sign in/ }).click();
  // Wait until we've actually left the sign-in page (it has an h1 of its own).
  await expect(page).not.toHaveURL(/\/sign-in/);
  // CSS locator: a drawer opened from the URL hides the page from the accessibility tree.
  await expect(page.locator('#main-content')).toBeAttached();
}

/** The page's h1 once its data has loaded. */
export const pageHeading = (page: Page) => page.getByRole('heading', { level: 1 });
