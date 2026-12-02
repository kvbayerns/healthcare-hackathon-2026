import { expect, test } from '@playwright/test';
import { resetDashboard } from './staff-auth';
import { staffAuthorization } from './staff-auth';

test.beforeEach(async ({ request }) => {
  const response = await resetDashboard(request);
  expect(response.ok()).toBeTruthy();
});

test('loads the real dashboard and navigates with language and region selection', async ({ page }) => {
  await page.goto('/operator/');
  await expect(page.getByRole('navigation')).toBeVisible();
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Praxen & Ärzte' })).toBeVisible();
  await page.getByRole('button', { name: 'Praxen & Ärzte' }).click();
  await expect(page.getByRole('heading', { name: 'Praxen & Ärzte' })).toBeVisible();
  const saved = page.waitForResponse(response => response.url().endsWith('/api/dashboard/state') && response.request().method() === 'PUT' && response.request().postDataJSON().scope === '0');
  await page.getByRole('combobox', { name: 'Region', exact: true }).selectOption('0');
  expect((await saved).status()).toBe(204);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Praxen & Ärzte' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('combobox', { name: 'Region', exact: true })).toHaveValue('0');
});

test('persists the report freshness threshold through the backend', async ({ page, request }) => {
  await page.goto('/operator/');
  await page.getByRole('button', { name: /Settings|Einstellungen/ }).click();
  const field = page.getByLabel(/Unknown after|Unbekannt nach/);
  await field.fill('3');
  const saved = page.waitForResponse(response => response.url().endsWith('/api/dashboard/state') && response.request().method() === 'PUT' && response.request().postDataJSON().threshold === 3);
  await page.getByRole('button', { name: /Save settings|Einstellungen speichern/ }).click();
  expect((await saved).status()).toBe(204);
  const persisted = await request.get('/api/dashboard/state', { headers: { Authorization: staffAuthorization } });
  expect((await persisted.json()).threshold).toBe(3);
  await page.reload();
  await expect(field).toHaveValue('3');
});
