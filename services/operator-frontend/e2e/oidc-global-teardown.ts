import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../../..');
const compose = resolve(root, 'infra/local/oidc/compose.yaml');

export default function globalTeardown(): void {
  execFileSync('docker', [
    'compose', '--project-name', 'planb-operator-oidc-e2e', '--file', compose,
    'down', '--volumes', '--remove-orphans',
  ], { cwd: root, stdio: 'inherit' });
}
