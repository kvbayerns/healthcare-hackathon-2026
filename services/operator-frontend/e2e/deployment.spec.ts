import { expect, test } from '@playwright/test';

test('serves the Angular application and its bundles under the separate operator path', async ({ page }) => {
  const response = await page.goto('/operator/');
  expect(response?.status()).toBe(200);
  expect(await page.evaluate(async () => (await fetch('/api/dashboard/data')).status)).toBe(200);
  await expect(page.locator('base')).toHaveAttribute('href', '/operator/');
  await expect(page.locator('app-root')).not.toBeEmpty();
  const bundle = page.locator('script[src]').first();
  const source = await bundle.getAttribute('src');
  expect(source).toBeTruthy();
  const bundleResponse = await page.request.get(new URL(source!, page.url()).toString());
  expect(bundleResponse.status()).toBe(200);
  expect(bundleResponse.headers()['content-type']).toMatch(/javascript/);
});

test('limits the SPA fallback to operator navigation and preserves backend routes', async ({ request, baseURL }) => {
  const redirect = await request.get('/operator?source=test', { maxRedirects: 0 });
  expect(redirect.status()).toBe(302);
  expect(redirect.headers()['location']).toMatch(/\/operator\/\?source=test$/);
  const fallback = await request.get('/operator/a/deep/link', { headers: { Accept: 'text/html' } });
  expect(fallback.status()).toBe(200);
  expect(await fallback.text()).toContain('<base href="/operator/">');
  const missingAsset = await request.get('/operator/missing.js', { headers: { Accept: 'text/html' } });
  expect(missingAsset.status()).toBe(404);
  expect((await request.get('/q/health/ready')).status()).toBe(200);
  expect((await request.get('/api/dashboard/data')).status()).toBe(200);
  const legacy = await request.get('/');
  expect(legacy.status()).toBe(200);
  expect(await legacy.text()).not.toContain('<base href="/operator/">');
  const practice = await request.get('/praxis/');
  expect(practice.status()).toBe(200);
  expect(await practice.text()).not.toContain('<base href="/operator/">');

  expect((await fetch(new URL('/api/dashboard/data', baseURL))).status).toBe(401);
  expect((await fetch(new URL('/auth/staff', baseURL))).status).toBe(401);
});
