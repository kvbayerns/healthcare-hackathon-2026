import { expect, test } from '@playwright/test';
import { resetDashboard } from './staff-auth';
import { staffAuthorization } from './staff-auth';

test.beforeEach(async ({ request }) => {
  const reset = await resetDashboard(request);
  expect(reset.status()).toBe(200);
});

test('navigates through the command palette and keeps theme and language', async ({ page }, testInfo) => {
  await page.goto('/operator/');
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Übersicht', exact: true })).toBeVisible();
  await expect(page.getByText('DEMO · Nicht produktiv', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Befehlspalette' });
  await palette.getByLabel('Seite').fill('Berichte');
  const saved = page.waitForResponse(response => response.url().endsWith('/api/dashboard/state') && response.request().method() === 'PUT' && response.request().postDataJSON().page === 'reports');
  await palette.getByRole('button', { name: 'Berichte & Statistik' }).click();
  expect((await saved).status()).toBe(204);
  await expect(page.getByRole('heading', { name: 'Berichte & Statistik' })).toBeVisible();
  await page.getByRole('button', { name: 'Tabelle', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tabellenansicht' })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'Berichte & Statistik' })).toBeVisible();
  await testInfo.attach('reports-dark', { body: await page.screenshot(), contentType: 'image/png' });
  await page.getByRole('navigation').getByRole('button', { name: 'Praxis-Aktivität' }).click();
  await expect(page.getByRole('heading', { name: 'Praxis-Aktivität' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Praxen filtern' })).toBeVisible();
});

test('opens help and account dialogs and explains an unavailable production switch', async ({ page }) => {
  await page.goto('/operator/');
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await page.getByRole('button', { name: 'Hilfe', exact: true }).click();
  const help = page.getByRole('dialog', { name: 'Hilfe' });
  await expect(help).toContainText('Demo-Daten enthalten simulierte Status und Antworten.');
  await help.getByRole('button', { name: 'Schließen' }).click();
  await page.getByRole('button', { name: 'Konto', exact: true }).click();
  const account = page.getByRole('dialog', { name: 'Konto' });
  await expect(account).toContainText('Die Anmeldung wird vom Server verwaltet.');
  await account.getByRole('button', { name: 'Schließen' }).click();
  await page.getByRole('button', { name: 'Zur Produktion wechseln' }).click();
  await expect(page.getByRole('alert')).toContainText('Wechsel nicht verfügbar');
  await expect(page.getByText('DEMO · Nicht produktiv', { exact: true })).toBeVisible();
});

test('creates, contacts and resolves a map incident through the accessible controls', async ({ page }) => {
  await page.goto('/operator/');
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Lagekarte' }).click();
  await expect(page.getByRole('heading', { name: 'Lagekarte' })).toBeVisible();
  await page.getByRole('button', { name: 'Neue Lage' }).click();
  await page.getByLabel('Name', { exact: true }).fill('E2E Lage');
  await page.getByLabel('Breitengrad').fill('48.1374');
  await page.getByLabel('Längengrad').fill('11.5755');
  const activated = page.waitForResponse(response => response.url().endsWith('/api/dashboard/state') && response.request().method() === 'PUT' && response.request().postDataJSON().incidents?.some((item: { name: string; active: boolean }) => item.name === 'E2E Lage' && item.active));
  await page.getByRole('button', { name: 'Lage aktivieren' }).click();
  expect((await activated).status()).toBe(204);
  await expect(page.getByRole('heading', { name: 'E2E Lage' })).toBeVisible();
  await page.getByRole('button', { name: 'Statusabfrage', exact: true }).click();
  const composer = page.getByRole('dialog', { name: 'Kampagne senden' });
  await expect(composer.getByRole('combobox', { name: 'Empfänger', exact: true })).toHaveValue('distance');
  await expect(composer.getByText('Beobachtungszone einbeziehen (+1 km)')).toBeVisible();
  await composer.getByRole('button', { name: 'Schließen' }).click();
  const simulated = page.waitForResponse(response => response.url().endsWith('/api/dashboard/state') && response.request().method() === 'PUT' && response.request().postDataJSON().ccFeed?.[0]?.text?.includes('simulierte Praxisausfälle'));
  await page.getByRole('button', { name: 'Auswirkung simulieren (Demo)' }).click();
  const simulation = await simulated;
  expect(simulation.status()).toBe(204);
  expect(simulation.request().postDataJSON().ccFeed[0].text).toMatch(/: [1-9]\d* simulierte Praxisausfälle/);
  page.once('dialog', dialog => dialog.accept());
  const resolved = page.waitForResponse(response => response.url().endsWith('/api/dashboard/state') && response.request().method() === 'PUT' && response.request().postDataJSON().incidents?.some((item: { name: string; active: boolean }) => item.name === 'E2E Lage' && !item.active));
  await page.getByRole('button', { name: 'Lage beenden' }).click();
  expect((await resolved).status()).toBe(204);
  await expect(page.getByRole('complementary', { name: 'Lagendetails' })).toContainText('Beendet');
});

test('renders practice markers from the backend on the crisis map', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/styles/liberty', route => route.fulfill({ json: {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: {},
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f8f4f0' } }],
  } }));
  await page.route('https://tiles.openfreemap.org/fonts/**', route => route.fulfill({ body: Buffer.alloc(0), contentType: 'application/x-protobuf' }));
  await page.goto('/operator/');
  await page.getByRole('navigation').getByRole('button', { name: 'Crisis map' }).click();
  await expect(page.getByRole('button', { name: '3D terrain' })).toBeEnabled();
  const canvas = page.locator('.maplibregl-canvas');
  await expect(canvas).toBeVisible();
  await page.getByRole('button', { name: 'Regions', exact: true }).click();
  await page.getByRole('button', { name: 'Practices', exact: true }).click();
  const withoutPractices = await canvas.screenshot();
  await page.getByRole('button', { name: 'Practices', exact: true }).click();
  await expect.poll(async () => (await canvas.screenshot()).equals(withoutPractices), { timeout: 10_000 }).toBe(false);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('keeps the practice list usable when map tiles cannot load', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.goto('/operator/');
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Lagekarte' }).click();
  await expect(page.getByRole('alert')).toContainText('Kartenkacheln oder Kartenstil konnten nicht geladen werden');
  const list = page.getByRole('region', { name: 'Praxisliste' });
  await list.getByLabel('Praxis suchen').fill('Praxis Dr. Huber');
  await list.getByRole('button', { name: /Praxis Dr\. Huber/ }).click();
  await expect(page.getByRole('complementary', { name: 'Lagendetails' }).getByRole('heading', { name: 'Praxis Dr. Huber' })).toBeVisible();
});

test('shows seeded status notifications, marks one read and prepares a reply', async ({ page }) => {
  await page.goto('/operator/');
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await page.getByRole('button', { name: /^Benachrichtigungen/ }).click();
  const notifications = page.getByRole('dialog', { name: 'Benachrichtigungen' });
  const item = notifications.locator('li').filter({ hasText: 'Praxis Musterstadt Nord (synthetic)' });
  await expect(item).toBeVisible();
  const saved = page.waitForResponse(response => response.url().endsWith('/api/dashboard/state') && response.request().method() === 'PUT' && response.request().postDataJSON().ccInbox?.some((entry: { name: string; read: boolean }) => entry.name === 'Praxis Musterstadt Nord (synthetic)' && entry.read));
  await item.getByRole('button', { name: 'Gelesen', exact: true }).click();
  expect((await saved).status()).toBe(204);
  await expect(item.getByRole('button', { name: 'Gelesen', exact: true })).toBeHidden();
  await item.getByRole('button', { name: 'Antworten', exact: true }).click();
  const composer = page.getByRole('dialog', { name: 'Kampagne senden' });
  await expect(composer.getByRole('combobox', { name: 'Empfänger', exact: true })).toHaveValue('practices');
  await expect(composer.locator('aside')).toContainText('Praxis Musterstadt Nord (synthetic)');
});

test('opens a linked notification on the crisis map', async ({ page, request }) => {
  const snapshot = await (await request.get('/api/dashboard/state', { headers: { Authorization: staffAuthorization } })).json();
  snapshot.ccInbox = [{ key: 'map-notice', kind: 'status', name: 'Praxis Dr. Huber', text: 'Statusmeldung', at: '2026-01-02T10:00:00Z', read: false }, ...(snapshot.ccInbox ?? [])];
  const saved = await request.put('/api/dashboard/state', { headers: { Authorization: staffAuthorization, 'X-Requested-With': 'XMLHttpRequest' }, data: snapshot });
  expect(saved.status()).toBe(204);
  await page.goto('/operator/');
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await page.getByRole('button', { name: /^Benachrichtigungen/ }).click();
  const item = page.getByRole('dialog', { name: 'Benachrichtigungen' }).locator('li').filter({ hasText: 'Statusmeldung' });
  await item.getByRole('button', { name: 'Auf Karte zeigen' }).click();
  await expect(page.getByRole('heading', { name: 'Lagekarte' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Lagendetails' }).getByRole('heading', { name: 'Praxis Dr. Huber' })).toBeVisible();
});

test('signs out through the account dialog by discarding the cached staff credentials', async ({ page }) => {
  await page.goto('/operator/');
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await page.getByRole('button', { name: 'Konto' }).click();
  const logoutProbe = page.waitForRequest(request => request.url().endsWith('/auth/staff'));
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await logoutProbe;
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 10_000 }).not.toBe('/operator/');
});
