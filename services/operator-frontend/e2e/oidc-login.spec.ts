import { expect, test } from '@playwright/test';

test('logs into Keycloak, accesses the real API, enforces CSRF and signs out', async ({ page }) => {
  let apiAuthorization: string | undefined;
  let apiMode: string | undefined;
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/dashboard/data') {
      const headers = request.headers();
      apiAuthorization = headers['authorization'];
      apiMode = headers['x-operator-auth'];
    }
  });

  await page.goto('/operator/');
  await expect(page.locator('#username')).toBeVisible();
  await page.locator('#username').fill('operatordemo');
  await page.locator('#password').fill('operator-demo-password');
  const dashboardRead = page.waitForResponse(response =>
    response.url().endsWith('/api/dashboard/data') && response.request().method() === 'GET');
  await page.locator('#kc-login').click();
  const response = await dashboardRead;
  expect(response.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await expect.poll(() => apiMode).toBe('oidc');
  await expect.poll(() => apiAuthorization).toMatch(/^Bearer /);

  const token = apiAuthorization!;
  const missingCsrf = await page.evaluate(async accessToken => {
    const response = await fetch('/api/dashboard/reset', {
      method: 'POST',
      headers: { Authorization: accessToken, 'X-Operator-Auth': 'oidc' },
    });
    return response.status;
  }, token);
  expect(missingCsrf).toBe(403);

  const validCsrf = await page.evaluate(async accessToken => {
    const response = await fetch('/api/dashboard/reset', {
      method: 'POST',
      headers: {
        Authorization: accessToken,
        'X-Operator-Auth': 'oidc',
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    return response.status;
  }, token);
  expect(validCsrf).toBe(200);

  await page.getByRole('button', { name: /Account|Konto/ }).click();
  await page.getByRole('button', { name: /Sign out|Abmelden/ }).click();
  await expect(page.locator('#username')).toBeVisible();
});
