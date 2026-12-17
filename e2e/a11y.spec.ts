// Automated WCAG 2.2 A/AA checks with axe-core in a real browser (including
// colour contrast). Automated checks find roughly a third of issues; the manual
// keyboard and screen-reader checklist is in docs/06-accessibility-responsive.md.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signIn } from './helpers';

const ROUTES = [
  '/control-center',
  '/ai',
  '/alerts',
  '/alerts?open=alert-w',
  '/cases',
  '/cases/case-r',
  '/cases/case-w?tab=contract',
  '/clients',
  '/clients?focus=client-1',
  '/tasks',
  '/onboarding',
  '/analytics',
  '/audit',
  '/connectors',
  '/templates',
  '/settings',
];

async function scan(page: Page) {
  // Wait for data and for open/close animations to settle.
  await expect(page.locator('[role="status"]', { hasText: /Loading/ })).toHaveCount(0);
  await page.waitForTimeout(400);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 5),
  }));
}

test('sign-in page', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByRole('button', { name: /Sign in/ })).toBeVisible();
  expect(await scan(page)).toEqual([]);
});

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => {
        localStorage.setItem('theme', t);
      }, theme);
      await signIn(page);
    });

    for (const route of ROUTES) {
      test(route, async ({ page }) => {
        await page.goto(route);
        // CSS locator: when a drawer opens from the URL the page is hidden from the accessibility tree.
        await expect(page.locator('h1').first()).toBeAttached();
        expect(await scan(page)).toEqual([]);
      });
    }
  });
}
