import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import net from 'node:net';
import { dirname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const jar = resolve(root, 'services/planb_backend/target/planb-backend.jar');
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
async function validateResponse(side, route, method, response) {
  const contract = contracts[side];
  const operation = contract.paths[route]?.[method.toLowerCase()];
  assert.ok(operation, `${side} contract is missing ${method} ${route}`);
  const documented = operation.responses[String(response.status)];
  assert.ok(documented, `${method} ${route}: status ${response.status} is not documented`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!documented.content) {
    assert.equal(bytes.length, 0, `${method} ${route}: unexpected response body`);
    return null;
  }
  const schema = documented.content['application/json']?.schema;
  assert.ok(schema, `${method} ${route}: unsupported response content`);
  const contentType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  assert.equal(contentType, 'application/json', `${method} ${route}: expected application/json Content-Type`);
  let value;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    assert.fail(`${method} ${route}: malformed JSON response`);
  }
  const key = `${side}:${operation.operationId}:${response.status}`;
  if (!compiled.has(key)) {
    compiled.set(key, ajv.compile({ ...jsonSchema(schema), components: jsonSchema(contract.components) }));
  }
  const validate = compiled.get(key);
  assert.ok(validate(value), `${method} ${route}: ${ajv.errorsText(validate.errors, { separator: '; ' })}`);
  if (schema.$ref === '#/components/schemas/ErrorResponse') {
    assert.equal(value.status, response.status, `${method} ${route}: body status differs from HTTP status`);
    assert.equal(value.path, new URL(response.url).pathname, `${method} ${route}: body path differs from request path`);
  }
  return value;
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
  const base = `http://127.0.0.1:${port}`;
  const child = spawn('java', ['-jar', jar, `--server.port=${port}`, '--server.address=127.0.0.1'], {
    env: { PATH: globalThis.process.env.PATH, HOME: globalThis.process.env.HOME,
      TMPDIR: globalThis.process.env.TMPDIR, TEMP: globalThis.process.env.TEMP,
      SystemRoot: globalThis.process.env.SystemRoot,
      STAFF_AUTH_USERNAME: 'contract-staff', STAFF_AUTH_PASSWORD: 'contract-password' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let failure;
  const consume = chunk => { output = (output + chunk.toString()).slice(-16000); };
  child.stdout.on('data', consume);
  child.stderr.on('data', consume);
  child.on('error', error => { failure = error; });
  const closed = new Promise(resolve => child.once('close', (code, signal) => {
    failure ??= new Error(`Backend exited (${code ?? signal}): ${output}`);
    resolve();
  }));
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null && !failure) {
      child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
      await closed;
      clearTimeout(timer);
    } else {
      await closed;
    }
  });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (failure) throw failure;
    try {
      const response = await fetch(`${base}/q/health/ready`, { signal: AbortSignal.timeout(1000) });
      if (response.ok && !failure) return base;
    } catch {
      // The server may not yet be listening or ready.
    }
    await delay(200);
  }
  throw new Error(`Backend readiness timed out: ${output}`);
}

test('contract validation checks status, media type, schema, and raw body over HTTP', async t => {
  let reply;
  const server = createServer((_request, response) => {
    response.writeHead(reply.status, reply.contentType ? { 'Content-Type': reply.contentType } : {});
    response.end(reply.body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const sides = [
    { side: 'operator', jsonRoute: '/api/kvb/messages', emptyRoute: '/auth/staff', emptyMethod: 'GET', emptyStatus: 303 },
    { side: 'practice', jsonRoute: '/api/practice/messages', emptyRoute: '/api/practice/messages/{id}/answers', emptyMethod: 'POST', emptyStatus: 200 },
  ];
  for (const { side, jsonRoute, emptyRoute, emptyMethod, emptyStatus } of sides) {
    const check = async (fixture, route, method) => {
      reply = fixture;
      return validateResponse(side, route, method, await fetch(url, { redirect: 'manual' }));
    };
    for (const contentType of ['application/json', 'Application/JSON; charset=utf-8']) {
      assert.deepEqual(await check({ status: 200, contentType, body: '[]' }, jsonRoute, 'GET'), []);
    }
    for (const [fixture, error] of [
      [{ status: 202, contentType: 'application/json', body: '[]' }, /status 202 is not documented/],
      [{ status: 200, contentType: 'text/plain', body: '[]' }, /expected application\/json Content-Type/],
      [{ status: 200, contentType: 'application/json-other', body: '[]' }, /expected application\/json Content-Type/],
      [{ status: 200, body: '[]' }, /expected application\/json Content-Type/],
      [{ status: 200, contentType: 'application/json', body: '{' }, /malformed JSON response/],
      [{ status: 200, contentType: 'application/json', body: Buffer.from([0xff]) }, /malformed JSON response/],
      [{ status: 200, contentType: 'application/json', body: '' }, /malformed JSON response/],
      [{ status: 200, contentType: 'application/json', body: '{}' }, /must be array/],
    ]) {
      await assert.rejects(check(fixture, jsonRoute, 'GET'), error, `${side}: ${JSON.stringify(fixture)}`);
    }
    assert.equal(await check({ status: emptyStatus, body: '' }, emptyRoute, emptyMethod), null);
    for (const fixture of [
      { status: emptyStatus, contentType: 'text/plain', body: 'unexpected' },
      { status: emptyStatus, body: 'unexpected' },
      { status: emptyStatus, contentType: 'application/json', body: 'null' },
      { status: emptyStatus, body: ' ' },
    ]) {
      await assert.rejects(check(fixture, emptyRoute, emptyMethod), /unexpected response body/, `${side}: ${JSON.stringify(fixture)}`);
    }
  }
  const checkError = async value => {
    reply = { status: 400, contentType: 'application/json', body: JSON.stringify(value) };
    return validateResponse('practice', '/api/practice/notes', 'POST', await fetch(url));
  };
  const errorBody = { timestamp: '2026-01-01T00:00:00Z', status: 400, error: 'Bad Request', path: '/' };
  assert.deepEqual(await checkError(errorBody), errorBody);
  await assert.rejects(checkError({ ...errorBody, status: 404 }), /body status differs/);
  await assert.rejects(checkError({ ...errorBody, path: '/other' }), /body path differs/);
});

test('practice and operator APIs honor their contracts through a complete workflow', { timeout: 90000 }, async t => {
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
    const value = await validateResponse(side, route, method, response);
    return { status: response.status, body: value };
  }
  const oidcConfig = await call('operator', '/auth/oidc/config', 'GET', undefined, undefined, null);
  assert.equal(oidcConfig.status, 200);
  assert.deepEqual(oidcConfig.body, { enabled: false, authority: '', clientId: '' });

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
  assert.equal((await call('practice', '/api/practice/messages/{id}/answers', 'POST', `/api/practice/messages/${campaign.body.id}/answers`, { answer: 'Geöffnet' })).status, 200);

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
  for (const [name, request, status] of [
    ['practice rejects bad login', () => call('practice', '/auth/login', 'POST', undefined, { username: 'contract-practice', password: 'wrong-password' }, null), 401],
    ['operator rejects missing staff credentials', () => call('operator', '/auth/staff', 'GET', undefined, undefined, null), 401],
    ['practice rejects invalid note', () => call('practice', '/api/practice/notes', 'POST', undefined, { text: '' }), 400],
    ['operator rejects invalid status query', () => call('operator', '/api/status', 'GET', '/api/status?since=invalid'), 400],
    ['practice rejects unknown answer target', () => call('practice', '/api/practice/messages/{id}/answers', 'POST', '/api/practice/messages/999999999/answers', { answer: 'Geöffnet' }), 404],
    ['operator rejects unknown answer target', () => call('operator', '/api/kvb/messages/{id}/answers', 'GET', '/api/kvb/messages/999999999/answers'), 404],
    ['practice rejects invalid status', () => call('practice', '/api/status', 'POST', undefined, { practiceName: 'Praxis Vertrag', status: 'invalid' }), 400],
    ['practice rejects invalid answer', () => call('practice', '/api/practice/messages/{id}/answers', 'POST', `/api/practice/messages/${campaign.body.id}/answers`, { answer: 'invalid' }), 400],
    ['practice rejects invalid disruption state', () => call('practice', '/api/practice/disruptions', 'GET', '/api/practice/disruptions?state=invalid'), 400],
    ['practice rejects invalid disruption', () => call('practice', '/api/practice/disruptions', 'POST', undefined, { kind: 'invalid' }), 400],
    ['practice rejects unknown disruption', () => call('practice', '/api/practice/disruptions/{id}/resolve', 'POST', '/api/practice/disruptions/999999999/resolve'), 404],
    ['operator rejects invalid message', () => call('operator', '/api/kvb/messages', 'POST', undefined, { type: 'INFO', title: '' }), 400],
    ['operator rejects invalid notes query', () => call('operator', '/api/kvb/notes', 'GET', '/api/kvb/notes?since=invalid'), 400],
    ['operator rejects unknown note', () => call('operator', '/api/kvb/notes/{id}/read', 'POST', '/api/kvb/notes/999999999/read'), 404],
    ['operator rejects invalid account', () => call('operator', '/api/kvb/accounts', 'POST', undefined, { username: 'x', practiceName: 'Practice' }), 400],
    ['operator rejects unknown account', () => call('operator', '/api/kvb/accounts/{username}/block', 'POST', '/api/kvb/accounts/missing-account/block', { blocked: true }), 404],
    ['operator rejects invalid disruption state', () => call('operator', '/api/kvb/disruptions', 'GET', '/api/kvb/disruptions?state=invalid'), 400],
    ['operator rejects unknown disruption', () => call('operator', '/api/kvb/disruptions/{id}/resolve', 'POST', '/api/kvb/disruptions/999999999/resolve'), 404],
    ['operator rejects unknown timeline', () => call('operator', '/api/kvb/activity/{username}/timeline', 'GET', '/api/kvb/activity/missing-account/timeline'), 404],
    ['operator rejects invalid dashboard state', () => call('operator', '/api/dashboard/state', 'PUT', undefined, { lang: 'de' }), 400],
    ['operator rejects invalid office status', () => call('operator', '/api/dashboard/offices/{id}/status', 'PUT', '/api/dashboard/offices/1/status', { last: 'invalid', age: 0 }), 400],
    ['operator rejects unknown office', () => call('operator', '/api/dashboard/offices/{id}/status', 'PUT', '/api/dashboard/offices/999999999/status', { last: 'available', age: 0 }), 404],
  ]) {
    await t.test(name, async () => assert.equal((await request()).status, status));
  }
  assert.equal((await call('practice', '/auth/logout', 'POST')).status, 204);
  assert.equal((await call('operator', '/api/kvb/accounts/{username}/block', 'POST', '/api/kvb/accounts/contract-practice/block', { blocked: true })).status, 204);
});
