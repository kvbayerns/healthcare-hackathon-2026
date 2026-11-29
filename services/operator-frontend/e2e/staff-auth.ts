import { Buffer } from 'node:buffer';
import type { APIRequestContext } from '@playwright/test';

export const staffCredentials = {
  username: 'playwright-staff',
  password: 'playwright-test-password',
} as const;

export const staffAuthorization = `Basic ${Buffer.from(
  `${staffCredentials.username}:${staffCredentials.password}`,
).toString('base64')}`;

export function resetDashboard(request: APIRequestContext) {
  return request.post('/api/dashboard/reset', {
    headers: {
      Authorization: staffAuthorization,
      'X-Requested-With': 'XMLHttpRequest',
    },
  });
}
