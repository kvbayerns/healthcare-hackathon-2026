import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(__dirname, '../../..');
const compose = resolve(root, 'infra/local/oidc/compose.yaml');
const project = 'planb-operator-oidc-e2e';
const composeArgs = ['compose', '--project-name', project, '--file', compose];
const discovery = 'http://localhost:8180/realms/kvb-demo/.well-known/openid-configuration';

export default async function globalSetup(): Promise<void> {
  let started = false;
  try {
    execFileSync('docker', [...composeArgs, 'up', '--detach'], { cwd: root, stdio: 'inherit' });
    started = true;
    const deadline = Date.now() + 120_000;
    while (Date.now() < deadline) {
      try {
        const response = await fetch(discovery);
        if (response.ok) return;
      } catch {
        // Keycloak is still starting.
      }
      await delay(1_000);
    }
    throw new Error('Keycloak did not publish the kvb-demo OIDC discovery document within 120 seconds.');
  } catch (error) {
    if (started) {
      execFileSync('docker', [...composeArgs, 'down', '--volumes', '--remove-orphans'], { cwd: root, stdio: 'inherit' });
    }
    throw error;
  }
}
