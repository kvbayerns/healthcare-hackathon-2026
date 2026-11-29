import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const port = process.env['PLAYWRIGHT_PORT'] ?? '18081';
const baseURL = `http://127.0.0.1:${port}`;
const maven = process.platform === 'win32' ? 'mvnw.cmd' : './mvnw';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: {
    baseURL,
    httpCredentials: { username: 'playwright-staff', password: 'playwright-test-password' },
    ...devices['Desktop Chrome'],
  },
  webServer: {
    cwd: resolve(__dirname, '../planb_backend'),
    command: `${maven} -B -Dmaven.test.skip=true package && java -jar target/planb-backend.jar`,
    url: `${baseURL}/q/health/ready`,
    reuseExistingServer: false,
    timeout: 600_000,
    stdout: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    env: {
      SPRING_PROFILES_ACTIVE: 'demo',
      SPRING_DATASOURCE_URL: 'jdbc:h2:mem:playwright;DB_CLOSE_DELAY=-1',
      SPRING_DATASOURCE_USERNAME: 'sa',
      SPRING_DATASOURCE_PASSWORD: 'sa',
      SERVER_ADDRESS: '127.0.0.1',
      PORT: port,
      STAFF_AUTH_USERNAME: 'playwright-staff',
      STAFF_AUTH_PASSWORD: 'playwright-test-password',
    },
  },
});
