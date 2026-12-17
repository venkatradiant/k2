import { expect, test } from '@playwright/test';
import { pageHeading, signIn } from './helpers';

const ROUTES = [
  '/control-center',
  '/alerts',
  '/cases',
  '/cases/case-r',
  '/clients',
  '/tasks',
  '/analytics',
  '/templates',
  '/settings',
  '/ai',
];

test('no page scrolls sideways (data tables scroll inside their panel instead)', async ({ page }) => {
  await signIn(page);
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(pageHeading(page).first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${route} overflows horizontally`).toBeLessThanOrEqual(0);
  }
});

test('navigation works on every screen size', async ({ page, isMobile }) => {
  await signIn(page);
  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const drawer = page.getByRole('dialog', { name: 'Navigation' });
    await drawer.getByRole('link', { name: /Clients/ }).click();
    await expect(drawer).toBeHidden();
  } else {
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: /Clients/ })
      .click();
  }
  await expect(pageHeading(page)).toHaveText('Clients');
});

test('the journey stepper stays readable on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, '/cases/case-r');
  const current = page.locator('[aria-current="step"]');
  await expect(current).toContainText('Ongoing Case Review');
  const box = await current.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(200);
});
