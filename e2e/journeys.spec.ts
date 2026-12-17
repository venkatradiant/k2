import { expect, test } from '@playwright/test';
import { pageHeading, signIn } from './helpers';

test('alert → link client → open case → complete a step', async ({ page }) => {
  await signIn(page, '/alerts');
  await page.getByRole('button', { name: 'New: Credit inquiry notification', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Credit inquiry notification' });
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: /Link to client/ }).click();

  const picker = page.getByRole('dialog', { name: 'Link to client' });
  await picker.getByRole('textbox', { name: 'Find a client' }).fill('okafor');
  await picker.getByRole('button', { name: /Daniel Okafor/ }).click();
  await expect(page.getByText('Linked to Daniel Okafor')).toBeVisible();

  await panel.getByRole('button', { name: /Open case/ }).click();
  await expect(page).toHaveURL(/\/cases\/case-/);
  await expect(pageHeading(page)).toHaveText('Identity Theft Remediation');

  await page.getByRole('button', { name: /Complete step 1/ }).click();
  await expect(page.getByRole('heading', { name: 'Step 2 of 10: Initial Engagement Meeting' })).toBeVisible();
});

test('create a case from the Create menu', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('menuitem', { name: 'New case' }).click();
  const dialog = page.getByRole('dialog', { name: 'New case' });
  await dialog.getByRole('combobox', { name: /Client/ }).click();
  await page.getByRole('option', { name: /Priya Raman/ }).click();
  await dialog.getByRole('combobox', { name: /Incident type/ }).click();
  await page.getByRole('option', { name: 'Data Breach' }).click();
  await dialog.getByRole('button', { name: 'Open case' }).click();
  await expect(page).toHaveURL(/\/cases\/case-/);
  await expect(pageHeading(page)).toHaveText('Pre-Victim Onboarding');
  await page.getByRole('tab', { name: /Documents/ }).click();
  await expect(page.getByText('Engagement agreement', { exact: true })).toBeVisible();
});

test('client intake routes an active incident into Identity Theft', async ({ page }) => {
  await signIn(page, '/clients');
  await page.getByRole('button', { name: /New client/ }).click();
  const dialog = page.getByRole('dialog', { name: 'New client intake' });
  await dialog.getByRole('textbox', { name: /Household name/ }).fill('Vance');
  await dialog.getByRole('radio', { name: /Active incident/ }).click();
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('dialog', { name: 'Confirm new case' }).getByRole('button', { name: 'Create case' }).click();
  await expect(page).toHaveURL(/\/cases\/case-/);
  await expect(page.getByText(/Vance household/).first()).toBeVisible();
});

test('reply to a client about an alert, then find it in their history', async ({ page }) => {
  await signIn(page, '/alerts?open=alert-2');
  await page
    .getByRole('dialog', { name: /Unusual login attempt/ })
    .getByRole('button', { name: /Email client/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Email Daniel Okafor' });
  await expect(dialog.getByRole('textbox', { name: /Subject/ })).toHaveValue('About the Financial alert from Equifax');
  await dialog.getByRole('button', { name: /Send email/ }).click();
  await expect(page.getByText('Email sent to Daniel Okafor')).toBeVisible();

  // Navigate inside the app: a full reload starts the sample data again, as in the prototype.
  await page.keyboard.press('Escape'); // close the alert panel
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('dialog', { name: 'Search and jump to' }).getByRole('combobox').fill('client Daniel Okafor');
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Daniel Okafor' });
  await expect(panel.getByText('About the Financial alert from Equifax')).toBeVisible();
});
