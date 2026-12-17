import { expect, test } from '@playwright/test';
import { pageHeading, signIn } from './helpers';

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test('skip link is the first stop and jumps to the main content', async ({ page }) => {
  await page.goto('/cases');
  await expect(pageHeading(page)).toHaveText('Cases');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('table rows open with the keyboard and focus moves to the new page heading', async ({ page }) => {
  await page.goto('/cases');
  const link = page.getByRole('link', { name: 'Elena Reyes' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/cases\/case-r$/);
  await expect(pageHeading(page)).toBeFocused();
});

test('command palette opens with the shortcut and navigates', async ({ page }) => {
  await page.goto('/control-center');
  await expect(pageHeading(page)).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');
  const palette = page.getByRole('dialog', { name: 'Search and jump to' });
  await expect(palette).toBeVisible();
  await page.keyboard.type('page Analytics');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/analytics$/);
});

test('dialogs trap focus, close with Escape and return focus to the trigger', async ({ page }) => {
  await page.goto('/tasks');
  const trigger = page.getByRole('button', { name: /New task/ }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'New task' });
  await expect(dialog.getByRole('textbox', { name: /Title/ })).toBeFocused();
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('view switchers expose their state', async ({ page }) => {
  await page.goto('/tasks');
  const overdue = page.getByRole('group', { name: 'Task view' }).getByRole('button', { name: /Overdue/ });
  await overdue.focus();
  await page.keyboard.press('Enter');
  await expect(overdue).toHaveAttribute('aria-pressed', 'true');
});
