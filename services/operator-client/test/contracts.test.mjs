import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import net from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const jar = resolve(root, 'services/status-backend/target/quarkus-app/quarkus-run.jar');
const contracts = Object.fromEntries(await Promise.all(['practice', 'operator'].map(async name => [
  name, parse(await readFile(resolve(root, `contracts/${name}-openapi.yaml`), 'utf8')),
])));
const ajv = new Ajv({ strict: false, allErrors: true, validateSchema: false });
addFormats(ajv);

// OpenAPI 3.0 uses the draft-4 boolean exclusiveMinimum and nullable keyword.
function jsonSchema(value) {
  if (Array.isArray(value)) return value.map(jsonSchema);
  if (!value || typeof value !== 'object') return value;
  const result = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, jsonSchema(child)]));
  if (typeof result.exclusiveMinimum === 'boolean') {
    if (result.exclusiveMinimum) { result.exclusiveMinimum = result.minimum; delete result.minimum; }
    else delete result.exclusiveMinimum;
  }
  if (result.nullable && Array.isArray(result.enum) && !result.enum.includes(null)) result.enum.push(null);
  return result;
}
const compiled = new Map();
function validateResponse(side, route, method, status, value) {
  const contract = contracts[side];
  const operation = contract.paths[route]?.[method.toLowerCase()];
  assert.ok(operation, `${side} contract is missing ${method} ${route}`);
  const response = operation.responses[String(status)];
  assert.ok(response, `${method} ${route}: status ${status} is not documented`);
  const schema = response.content?.['application/json']?.schema;
  if (!schema) { assert.equal(value, null, `${method} ${route}: unexpected response body`); return; }
  const key = `${side}:${operation.operationId}:${status}`;
  if (!compiled.has(key)) {
    compiled.set(key, ajv.compile({ ...jsonSchema(schema), components: jsonSchema(contract.components) }));
  }
  const validate = compiled.get(key);
  assert.ok(validate(value), `${method} ${route}: ${ajv.errorsText(validate.errors, { separator: '; ' })}`);
}

async function freePort() {
  const socket = net.createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  return port;
}
async function startBackend(t) {
  const port = await freePort();
  const process = spawn('java', [`-Dquarkus.http.port=${port}`, '-Dquarkus.http.host=127.0.0.1', '-jar', jar], {
    env: { PATH: globalThis.process.env.PATH, HOME: globalThis.process.env.HOME, TMPDIR: globalThis.process.env.TMPDIR,
      STAFF_AUTH_USERNAME: 'contract-staff', STAFF_AUTH_PASSWORD: 'contract-password' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Backend startup timed out: ${output}`)), 30000);
    const consume = chunk => {
      output = (output + chunk.toString()).slice(-16000);
      if (output.includes('Listening on:')) { clearTimeout(timer); resolve(); }
    };
    process.stdout.on('data', consume);
    process.stderr.on('data', consume);
    process.once('error', error => { clearTimeout(timer); reject(error); });
    process.once('exit', code => { clearTimeout(timer); reject(new Error(`Backend exited (${code}): ${output}`)); });
  });
  t.after(async () => {
    if (process.exitCode === null && process.signalCode === null) {
      process.kill('SIGTERM');
      await once(process, 'exit');
    }
  });
  await ready;
  return `http://127.0.0.1:${port}`;
}

test('practice and operator APIs honor their contracts through a complete workflow', { timeout: 60000 }, async t => {
  const base = await startBackend(t);
  const staff = `Basic ${Buffer.from('contract-staff:contract-password').toString('base64')}`;
  let token;
  async function call(side, route, method, url = route, body, auth = side === 'operator' ? staff : token) {
    const response = await fetch(base + url, {
      method,
      redirect: 'manual',
      headers: {
        Accept: 'application/json',
        ...(auth ? { Authorization: auth.startsWith('Basic ') ? auth : `Bearer ${auth}` } : {}),
        ...(side === 'operator' && method !== 'GET' ? { 'X-Requested-With': 'XMLHttpRequest' } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    const value = text && response.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : null;
    validateResponse(side, route, method, response.status, value);
    return { status: response.status, body: value };
  }

  const dashboard = await call('operator', '/api/dashboard/data', 'GET');
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.mode.demo, true);
  assert.ok(dashboard.body.practiceRecords.length > 0);
  const state = await call('operator', '/api/dashboard/state', 'GET');
  assert.equal((await call('operator', '/api/dashboard/state', 'PUT', undefined, state.body)).status, 204);
  const office = dashboard.body.practiceRecords[0];
  assert.equal((await call('operator', '/api/dashboard/offices/{id}/status', 'PUT', `/api/dashboard/offices/${office.id}/status`, { last: null, age: 0 })).status, 200);
  assert.equal((await call('operator', '/api/dashboard/reset', 'POST')).status, 200);
  assert.equal((await call('operator', '/auth/staff', 'GET')).status, 303);

  const account = await call('operator', '/api/kvb/accounts', 'POST', undefined, { username: 'contract-practice', practiceName: 'Praxis Vertrag', password: 'practice-password' });
  assert.equal(account.status, 201);
  assert.equal((await call('operator', '/api/kvb/accounts', 'GET')).status, 200);
  const login = await call('practice', '/auth/login', 'POST', undefined, { username: 'contract-practice', password: 'practice-password', deviceName: 'Contract test' }, null);
  assert.equal(login.status, 200);
  token = login.body.accessToken;
  assert.equal((await call('practice', '/auth/me', 'GET')).body.displayName, 'Praxis Vertrag');
  assert.equal((await call('practice', '/api/status', 'POST', undefined, { practiceName: 'Praxis Vertrag', status: 'LIMITED', message: 'Test' })).status, 201);
  assert.equal((await call('operator', '/api/status', 'GET')).status, 200);

  const campaign = await call('operator', '/api/kvb/messages', 'POST', undefined, { type: 'SURVEY', title: 'Ist die Praxis geöffnet?', body: 'Vertragstest', options: ['Geöffnet', 'Geschlossen'], recipients: ['Praxis Vertrag'] });
  assert.equal(campaign.status, 201);
  assert.equal((await call('operator', '/api/kvb/messages', 'GET')).status, 200);
  const inbox = await call('practice', '/api/practice/messages', 'GET');
  assert.ok(inbox.body.some(message => message.id === campaign.body.id));
  assert.equal((await call('practice', '/api/practice/messages/{id}/answers', 'POST', `/api/practice/messages/${campaign.body.id}/answers`, { answer: 'Geschlossen' })).status, 201);
  const answers = await call('operator', '/api/kvb/messages/{id}/answers', 'GET', `/api/kvb/messages/${campaign.body.id}/answers`);
  assert.equal(answers.body.answers[0].answer, 'Geschlossen');

  const note = await call('practice', '/api/practice/notes', 'POST', undefined, { text: 'Material benötigt' });
  assert.equal(note.status, 201);
  assert.equal((await call('practice', '/api/practice/notes', 'GET')).status, 200);
  assert.equal((await call('operator', '/api/kvb/notes', 'GET')).status, 200);
  assert.equal((await call('operator', '/api/kvb/notes/{id}/read', 'POST', `/api/kvb/notes/${note.body.id}/read`)).status, 204);
  const disruption = await call('practice', '/api/practice/disruptions', 'POST', undefined, { kind: 'power', note: 'Stromausfall', clientId: 'contract-test' });
  assert.equal(disruption.status, 201);
  assert.equal((await call('practice', '/api/practice/disruptions', 'GET')).status, 200);
  assert.equal((await call('operator', '/api/kvb/disruptions', 'GET')).status, 200);
  assert.equal((await call('practice', '/api/practice/disruptions/{id}/resolve', 'POST', `/api/practice/disruptions/${disruption.body.id}/resolve`)).status, 200);
  assert.equal((await call('operator', '/api/kvb/disruptions/{id}/resolve', 'POST', `/api/kvb/disruptions/${disruption.body.id}/resolve`)).status, 200);
  assert.equal((await call('operator', '/api/kvb/activity', 'GET')).status, 200);
  assert.equal((await call('operator', '/api/kvb/activity/{username}/timeline', 'GET', '/api/kvb/activity/contract-practice/timeline')).status, 200);
  assert.equal((await call('practice', '/auth/logout', 'POST')).status, 204);
  assert.equal((await call('operator', '/api/kvb/accounts/{username}/block', 'POST', '/api/kvb/accounts/contract-practice/block', { blocked: true })).status, 204);
});
