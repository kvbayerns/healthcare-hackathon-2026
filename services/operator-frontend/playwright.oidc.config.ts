import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
// Node warns when Playwright's forced-color workers inherit NO_COLOR.
process.env.NO_COLOR = '';

const port = '18082';
const baseURL = `http://127.0.0.1:${port}`;
const maven = process.platform === 'win32' ? 'mvnw.cmd' : './mvnw';

export default defineConfig({
  testDir: './e2e',
  testMatch: 'oidc-login.spec.ts',
  workers: 1,
  globalSetup: resolve(__dirname, 'e2e/oidc-global-setup.ts'),
  globalTeardown: resolve(__dirname, 'e2e/oidc-global-teardown.ts'),
  use: {
    baseURL,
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
      SPRING_DATASOURCE_URL: 'jdbc:h2:mem:operator-oidc-e2e;DB_CLOSE_DELAY=-1',
      SPRING_DATASOURCE_USERNAME: 'sa',
      SPRING_DATASOURCE_PASSWORD: 'sa',
      SERVER_ADDRESS: '127.0.0.1',
      PORT: port,
      STAFF_AUTH_USERNAME: 'playwright-staff',
      STAFF_AUTH_PASSWORD: 'playwright-test-password',
      OPERATOR_OIDC_ENABLED: 'true',
      OPERATOR_OIDC_AUTHORITY: 'http://localhost:8180/realms/kvb-demo',
      OPERATOR_OIDC_CLIENT_ID: 'operator-web',
      OPERATOR_OIDC_ISSUER_URI: 'http://localhost:8180/realms/kvb-demo',
      OPERATOR_OIDC_JWK_SET_URI: 'http://localhost:8180/realms/kvb-demo/protocol/openid-connect/certs',
      OPERATOR_OIDC_AUDIENCE: 'operator-api',
    },
  },
});
