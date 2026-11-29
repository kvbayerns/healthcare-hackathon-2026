import { expect, test, type Locator, type Page } from '@playwright/test';

type Office = { id: number; cell: number; longitude: number; latitude: number };
type DashboardData = {
  practiceRecords: Office[];
  cells: { group: number }[];
  cities: [string, number, number][];
};

async function openComposer(page: Page, kind: 'request' | 'survey' | 'message' | 'capacity'): Promise<Locator> {
  await page.goto('/operator/');
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Neu anlegen', exact: true }).click();
  const action = { request: 'Statusabfrage anlegen', survey: 'Umfrage anlegen', message: 'Information anlegen', capacity: 'Kapazitätsabfrage anlegen' }[kind];
  await page.getByRole('button', { name: action, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Kampagne senden' });
  await expect(dialog).toBeVisible();
  return dialog;
}

function preview(dialog: Locator): Locator {
  return dialog.locator('aside');
}

function distanceKm(lon: number, lat: number, office: Office): number {
  const radians = Math.PI / 180;
  const dLat = (office.latitude - lat) * radians;
  const dLon = (office.longitude - lon) * radians;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat * radians) * Math.cos(office.latitude * radians) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, h)));
}

test.beforeEach(async ({ request }) => {
  const reset = await request.post('/api/dashboard/reset', { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  expect(reset.status()).toBe(200);
});

for (const campaign of [
  { kind: 'request', options: ['Geöffnet', 'Eingeschränkt', 'Geschlossen'], description: 'Antworten in der App: Geöffnet / Eingeschränkt / Geschlossen.' },
  { kind: 'survey', options: ['Ja', 'Nein', 'Unklar'], description: 'Antworten in der App: Ja / Nein / Unklar.' },
  { kind: 'capacity', options: ['Ja', 'Nein', 'Unklar'], description: 'Antworten in der App: Ja / Nein / Unklar.' },
  { kind: 'message', options: [], description: 'Nur Information; keine Antwort erwartet.' },
] as const) {
  test(`${campaign.kind}: sends a campaign to one existing practice and displays backend acceptance`, async ({ page, request }) => {
    const dialog = await openComposer(page, campaign.kind);
    await expect(dialog.getByRole('combobox', { name: 'Art', exact: true })).toHaveValue(campaign.kind);
    await expect(dialog.getByText(campaign.description)).toBeVisible();
    await dialog.getByRole('combobox', { name: 'Empfänger', exact: true }).selectOption('practices');
    await expect(preview(dialog)).toContainText('0 Praxen ausgewählt');
    await expect(dialog.getByRole('button', { name: 'Senden' })).toBeDisabled();
    await dialog.getByLabel('Praxis suchen').fill('Praxis Dr. Huber');
    const practice = dialog.getByLabel('Praxis Dr. Huber', { exact: true });
    await expect(practice).toBeVisible();
    await practice.check();
    await expect(preview(dialog)).toContainText('1 Praxen ausgewählt');
    await expect(dialog.getByRole('img', { name: 'Empfängerkarte' })).toBeVisible();

    const title = `E2E ${campaign.kind} ${Date.now()}`;
    const text = `E2E Text ${campaign.kind}`;
    await dialog.getByLabel('Titel', { exact: true }).fill(title);
    await dialog.locator('textarea[name="text"]').fill(text);
    const sent = page.waitForResponse(response => new URL(response.url()).pathname === '/api/kvb/messages' && response.request().method() === 'POST');
    await dialog.getByRole('button', { name: 'Senden' }).click();
    const response = await sent;
    expect(response.status()).toBe(201);
    expect(response.request().postDataJSON()).toMatchObject({
      type: campaign.kind === 'message' ? 'INFO' : 'SURVEY',
      title: campaign.kind === 'message' ? title : text,
      body: campaign.kind === 'message' ? text : title,
      options: campaign.options,
      recipients: ['Praxis Dr. Huber'],
      target: null,
    });
    const created = await response.json();
    expect(created.id).toBeTruthy();
    await expect(dialog).toBeHidden();
    const record = page.locator('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
    await expect(record).toContainText('Vom Backend angenommen; Zustellung nicht bestätigt');
    const messages = await request.get('/api/kvb/messages');
    expect(messages.status()).toBe(200);
    expect(await messages.json()).toEqual(expect.arrayContaining([expect.objectContaining({ id: created.id, title: campaign.kind === 'message' ? title : text })]));
  });
}

test('region filter updates the recipient preview from real register data', async ({ page, request }) => {
  const dataResponse = await request.get('/api/dashboard/data');
  expect(dataResponse.status()).toBe(200);
  const data = await dataResponse.json() as DashboardData;
  const counts = data.cells.reduce<number[]>((result, cell) => { result[cell.group] = 0; return result; }, []);
  for (const office of data.practiceRecords) {
    const group = data.cells[office.cell]?.group;
    if (group !== undefined) counts[group]++;
  }
  const region = counts.findIndex(count => count > 0 && count < data.practiceRecords.length);
  expect(region).toBeGreaterThanOrEqual(0);
  const dialog = await openComposer(page, 'request');
  await expect(preview(dialog)).toContainText(`${data.practiceRecords.length} Praxen ausgewählt`);
  await dialog.getByRole('combobox', { name: 'Region', exact: true }).selectOption(String(region));
  await expect(preview(dialog)).toContainText(`${counts[region]} Praxen ausgewählt`);
  await dialog.getByRole('combobox', { name: 'Region', exact: true }).selectOption('all');
  await expect(preview(dialog)).toContainText(`${data.practiceRecords.length} Praxen ausgewählt`);
});

test('distance preview includes and excludes practices in the watch zone', async ({ page, request }) => {
  const response = await request.get('/api/dashboard/data');
  expect(response.status()).toBe(200);
  const data = await response.json() as DashboardData;
  // Find a seeded city/radius with a real practice in the one-kilometre watch zone.
  let candidate: { name: string; lon: number; lat: number; radius: number } | undefined;
  for (const [name, lon, lat] of data.cities) {
    if (data.cities.filter(city => city[0] === name).length !== 1) continue;
    for (const office of data.practiceRecords) {
      const distance = distanceKm(lon, lat, office);
      const radius = Math.floor(distance * 2) / 2;
      if (radius >= 0.5 && radius <= 50 && distance > radius && distance <= radius + 1) {
        candidate = { name, lon, lat, radius };
        break;
      }
    }
    if (candidate) break;
  }
  expect(candidate).toBeDefined();
  const { name, lon, lat, radius } = candidate!;
  const distances = data.practiceRecords.map(office => distanceKm(lon, lat, office));
  const inside = distances.filter(distance => distance <= radius).length;
  const watch = distances.filter(distance => distance > radius && distance <= radius + 1).length;
  expect(watch).toBeGreaterThan(0);
  const dialog = await openComposer(page, 'request');
  await dialog.getByRole('combobox', { name: 'Empfänger', exact: true }).selectOption('distance');
  await expect(preview(dialog)).toContainText('0 Praxen ausgewählt');
  await dialog.getByRole('combobox', { name: 'Mittelpunkt hinzufügen', exact: true }).selectOption({ label: name });
  const slider = dialog.locator('input[name="radius"]');
  await slider.focus();
  await slider.press('Home');
  for (let step = 0; step < (radius - 0.5) * 2; step++) await slider.press('ArrowRight');
  await expect(preview(dialog)).toContainText(`${inside} im Radius`);
  await expect(preview(dialog)).toContainText(`${watch} in der Beobachtungszone`);
  await expect(preview(dialog)).toContainText(`${inside + watch} Praxen ausgewählt`);
  await dialog.getByLabel('Beobachtungszone einbeziehen (+1 km)').uncheck();
  await expect(preview(dialog)).toContainText(`${inside} Praxen ausgewählt`);
  await expect(preview(dialog)).toContainText(`${watch} in der Beobachtungszone (ausgeschlossen)`);
  await dialog.getByLabel('Beobachtungszone einbeziehen (+1 km)').check();
  await expect(preview(dialog)).toContainText(`${inside + watch} Praxen ausgewählt`);
});
