'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../../main/resources/META-INF/resources');
const source = name => fs.readFileSync(path.join(root, name), 'utf8');
const clientBundle = fs.readFileSync(path.join(__dirname, '../../../target/classes/META-INF/resources/operator-client.js'), 'utf8');
function installClient(context) {
  context.URLSearchParams = URLSearchParams;
  context.window.location = { origin: 'http://example.test', href: 'http://example.test/' };
  vm.runInContext(clientBundle, context);
}

function initialState() {
  return { lang: 'en', page: 'requests', scope: 'all', threshold: 8, hours: 0, requests: [], surveys: [], messages: [], reports: [], history: [], overrides: {}, addedOffices: [], addedDoctors: [], linkedDoctors: [], search: '', listPage: 0, zoom: 1, selected: null, proposal: 'none' };
}
function stateContext(state, demo) {
  const context = vm.createContext({});
  vm.runInContext(source('dashboard-state.js'), context);
  context.prepareDashboardState(state, demo);
  return state;
}

test('mixed legacy evidence and old outbox are archived, not displayed or sent', () => {
  const state = initialState();
  state.requests.push({ id: 8, remote: 7, targets: [1, 2], responses: { 1: 'available', 2: 'unavailable' } });
  state.surveys.push({ id: 9, responses: { 1: 'yes' } });
  state.messages.push({ id: 10, read: 20 });
  state.overrides = { 1: { last: 'available' } };
  state.reports.push({ name: 'demo' });
  state.ccOutbox = [{ recId: 8, body: { title: 'Unverified' } }];
  state.incidents = [{ name: 'demo' }];
  stateContext(state);
  assert.equal(state.requests.length, 0);
  assert.equal(state.surveys.length, 0);
  assert.equal(state.messages.length, 0);
  assert.equal(state.ccOutbox.length, 0);
  assert.equal(state.incidents.length, 0);
  assert.equal(state.legacyDemo.requests[0].responses[1], 'available');
  assert.equal(state.legacyDemo.outbox[0].body.title, 'Unverified');
});

test('reload preserves new campaign and queue but refetches all evidence', () => {
  const state = initialState();
  Object.assign(state, { evidenceVersion: 1, apiSince: '2099', ccOutbox: [{ recId: 3 }], requests: [{ id: 3, remote: 4, targets: [1], responses: { 1: 'available' }, remoteAnswers: { x: 'yes' } }], overrides: { 1: { last: 'available' } } });
  stateContext(state);
  assert.equal(state.requests[0].remote, 4);
  assert.equal(state.ccOutbox[0].recId, 3);
  assert.equal(Object.keys(state.requests[0].responses).length, 0);
  assert.equal(Object.keys(state.requests[0].remoteAnswers).length, 0);
  assert.equal(Object.keys(state.overrides).length, 0);
  assert.equal(state.apiSince, undefined);
});

function appContext(state, demo) {
  const nodes = new Map(), listeners = {};
  const document = { documentElement: {}, addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }, dispatch(type, event) { for (const fn of listeners[type] || []) fn(event); }, getElementById(id) { if (!nodes.has(id)) nodes.set(id, { hidden: false, innerHTML: '', classList: { add() {} } }); return nodes.get(id); } };
  const BAVARIA = { mode: { demo }, cells: [{ id: 0, group: 0, name: 'Region', path: 'M0,0 L1,0 L1,1 Z' }], anchors: [], specialties: [], practiceRecords: [{ id: 1, cell: 0, name: 'Demo', last: 'available', age: 0 }], doctors: [], regions: [['Region', 'Region']] };
  const context = vm.createContext({ document, BAVARIA, window: { DASHBOARD_STATE: state, OperatorClient: { saveDashboardState: async () => {} } }, console, setTimeout() {}, clearTimeout() {}, FormData });
  vm.runInContext(source('app.js'), context);
  return context;
}

test('state markup is escaped and empty requests are rendered without a fake record', () => {
  const state = stateContext(initialState());
  state.updated = '<img src=x onerror=alert(1)>';
  const context = appContext(state);
  const html = vm.runInContext('navPage()', context);
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!html.includes('<img src=x'));
  assert.match(vm.runInContext('leftPanel()', context), /No status request/);
  assert.equal(state.requests.length, 0);
  state.requests.push({ title: '<svg>', time: '<img src=x>', targets: [], responses: {} });
  const requests = vm.runInContext('requestsPage()', context);
  assert.ok(requests.includes('&lt;svg&gt;'));
  assert.ok(requests.includes('&lt;img src=x&gt;'));
});

test('seed availability is unknown and older reports cannot override newer reports', () => {
  const state = stateContext(initialState());
  const context = appContext(state);
  assert.equal(vm.runInContext('effective(officeById(1))', context), 'unknown');
  vm.runInContext("reportOffice(officeById(1), 'available', '2026-01-02T00:00:00Z')", context);
  assert.equal(vm.runInContext("cellColor({total:0, unknown:0, unavailable:0})", context), '#a3aeb9');
  vm.runInContext("reportOffice(officeById(1), 'unavailable', '2026-01-01T00:00:00Z')", context);
  assert.equal(state.overrides[1].last, 'available');
});

test('campaign submits to backend without scheduling synthetic responses', () => {
  const state = initialState();
  const sent = [];
  const nodes = { content: { classList: { add() {} } } };
  const window = { CCAPI: { send(...args) { sent.push(args); } } };
  const office = { id: 1, name: 'Demo' };
  const context = vm.createContext({ state, window, demoMode: () => false, BAVARIA: { proj: {}, cities: [], offices: [] }, cells: [], navs: [], icons: {}, document: { addEventListener() {} }, location: { hash: '' }, render() {}, $: id => nodes[id], allDoctors: () => [{ id: 5, office: 1 }], T: (en) => en, fmt: String, save() {}, notify() {}, setInterval() { throw new Error('simulation timer scheduled'); }, Date, Math });
  vm.runInContext(source('crisis.js'), context);
  window.CC.campaign('request', null, [office], { place: 'Test' });
  assert.equal(sent.length, 1);
  assert.equal(state.requests.length, 1);
  assert.equal(Object.keys(state.requests[0].responses).length, 0);
  assert.equal(state.requests[0].source, 'backend');
  assert.equal(state.requests[0].targets[0], 1);
});

test('real answers are polled and campaign writes carry the staff CSRF header', async () => {
  const state = stateContext(initialState());
  state.requests.push({ id: 2, remote: 42, remoteKind: 'request', targets: [1], responses: { 1: 'unavailable' } });
  const requests = [];
  let failed = false;
  const fetch = async (url, options) => {
    url = new URL(url).pathname + new URL(url).search;
    requests.push({ url, options });
    if (url.startsWith('/api/status') && failed) return { ok: false, status: 401 };
    const data = options.method === 'POST' ? { id: 99 } : url.includes('/answers') ? { answers: [{ practiceName: 'Praxis Dr. Huber', answer: 'Geöffnet', answeredAt: '2026-01-02T00:00:00Z' }] } : [];
    return { ok: true, status: 200, json: async () => data };
  };
  const office = { id: 1, name: 'Fictional practice' };
  const window = { dispatchEvent() {} };
  const CC = { doctorsOf: () => [{ id: 5 }], log() {}, proposals: () => [], refresh() {}, flash() {} };
  const context = vm.createContext({ state, window, CC, BAVARIA: { mode: { demo: true }, offices: [[12.096, 49.018]] }, location: { protocol: 'file:', origin: 'http://example.test' }, document: { hidden: false, body: { dataset: {} } }, fetch, save() {}, notify() {}, render() {}, $: () => ({ open: true }), T: en => en, fmt: String, officeById: () => office, reportOffice() { return false; }, CustomEvent: class {}, setInterval() {}, console, URL, Math, Date });
  installClient(context);
  vm.runInContext(source('api.js'), context);
  await window.CCAPI.poll();
  assert.equal(state.requests[0].responses[1], 'available');
  state.requests[0].responses[1] = 'unavailable';
  await window.CCAPI.poll();
  assert.equal(state.requests[0].responses[1], 'available');
  assert.equal(window.CCAPI.online, true);
  failed = true;
  await window.CCAPI.poll();
  assert.equal(window.CCAPI.online, false);
  const rec = { id: 3, title: 'Request', body: 'Question', targets: [5], responses: {} };
  state.requests.push(rec);
  await window.CCAPI.send('request', rec, [office]);
  const post = requests.find(r => r.options.method === 'POST');
  assert.equal(post.options.headers['X-Requested-With'], 'XMLHttpRequest');
  assert.equal(rec.remote, 99);
});

test('staff authentication redirects once and offers a manual retry', async () => {
  const store = new Map(), navigations = [], paragraph = { textContent: '', append(link) { this.link = link; } };
  const sessionStorage = { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
  const document = { getElementById: () => ({}), querySelector: () => paragraph, createElement: () => ({}) };
  const unauthorized = () => Promise.reject(Object.assign(new Error('Unauthorized'), { status: 401 }));
  const context = vm.createContext({ window: { OperatorClient: { getDashboardData: unauthorized, getDashboardState: unauthorized } }, sessionStorage, document, location: { assign: url => navigations.push(url) }, console: { error() {} } });
  await vm.runInContext(source('dashboard-loader.js'), context);
  await vm.runInContext(source('dashboard-loader.js'), context);
  assert.deepEqual(navigations, ['/auth/staff']);
  assert.equal(paragraph.link.href, '/auth/staff');
});

test('real seed history survives demo preparation and reload, but fails closed in production', () => {
  const sql = fs.readFileSync(path.join(root, '../../dashboard-seed.sql'), 'utf8');
  const match = /INSERT INTO dashboard_state.*?VALUES \(1, '((?:''|[^'])*)'/.exec(sql);
  const state = JSON.parse(match[1].replace(/''/g, "'"));
  const original = JSON.parse(JSON.stringify(state));
  stateContext(state, true);
  stateContext(state, true);
  assert.deepEqual(state.requests, original.requests);
  assert.deepEqual(state.surveys, original.surveys);
  assert.deepEqual(state.reports, original.reports);
  assert.deepEqual(state.history, original.history);
  assert.equal(vm.runInContext('effective(officeById(1))', appContext(state, true)), 'available');
  stateContext(state, false);
  assert.equal(state.requests.length, 0);
  assert.equal(state.surveys.length, 0);
  assert.equal(state.reports.length, 0);
  assert.equal(vm.runInContext('effective(officeById(1))', appContext(state, false)), 'unknown');
});

test('archived seed is restored without resending the legacy outbox', () => {
  const state = initialState();
  Object.assign(state, { evidenceVersion: 1, legacyDemo: { requests: [{ id: 1, remote: 7, targets: [1], responses: { 1: 'available' } }], surveys: [], messages: [], overrides: { 1: { last: 'unavailable', at: 0 } }, history: [70], outbox: [{ recId: 1 }] } });
  stateContext(state, true);
  assert.equal(state.requests[0].responses[1], 'available');
  assert.equal(state.requests[0].remote, undefined);
  assert.equal(state.overrides[1].last, 'unavailable');
  assert.equal(state.ccOutbox?.length || 0, 0);
  assert.equal(vm.runInContext('effective(officeById(1))', appContext(state, true)), 'unavailable');
  assert.match(vm.runInContext('navPage()', appContext(state, true)), /DEMO/);
});

test('live status overrides synthetic status regardless of timestamps and survives later simulations', () => {
  const state = stateContext(initialState(), true), context = appContext(state, true);
  vm.runInContext("reportOffice(officeById(1), 'unavailable', '2026-02-01T00:00:00Z', true)", context);
  vm.runInContext("reportOffice(officeById(1), 'available', '2026-01-01T00:00:00Z')", context);
  vm.runInContext("reportOffice(officeById(1), 'unavailable', '2026-03-01T00:00:00Z', true)", context);
  assert.equal(state.overrides[1].last, 'available');
  assert.equal(state.overrides[1].synthetic, undefined);
});

function crisisContext(state, demo, linked = []) {
  const timers = new Map(), sent = [], offices = [1, 2, 3].map(id => ({ id, name: `Practice ${id}`, cell: 0 }));
  let next = 0;
  const window = { CCAPI: { send(...args) { sent.push(args); }, isLinked: id => linked.includes(id) } };
  const context = vm.createContext({ state, window, demoMode: () => demo === true, BAVARIA: { proj: {}, cities: [], offices: [[1, 1], [2, 2], [3, 3]] }, cells: [], navs: [], icons: {}, document: { addEventListener() {} }, location: { hash: '' }, render() {}, $: () => ({ classList: { add() {} }, open: true }), allDoctors: () => [], officeById: id => offices.find(o => o.id === id), effective: () => 'available', reportOffice(o, value, at, synthetic) { state.overrides[o.id] = { last: value, synthetic }; return true; }, T: en => en, fmt: String, save() {}, notify() {}, setInterval(fn) { const id = ++next; timers.set(id, fn); return id; }, clearInterval(id) { timers.delete(id); }, Date, Math });
  vm.runInContext(source('crisis.js'), context);
  return { window, timers, sent, offices };
}

test('demo campaigns send to backend and stream only unlinked responses, resuming after reload', () => {
  const state = initialState(); state.newReports = 0;
  const demo = crisisContext(state, true, [1]);
  demo.window.CC.campaign('request', null, demo.offices, { place: 'Test' });
  const rec = state.requests[0];
  assert.equal(demo.sent.length, 1);
  assert.equal(demo.timers.size, 1);
  for (const tick of [...demo.timers.values()]) tick();
  assert.equal(rec.responses[1], undefined);
  assert.ok(rec.responses[2]);
  assert.equal(state.overrides[2].synthetic, true);
  const reload = crisisContext(state, true, [1]);
  assert.equal(reload.timers.size, 1);
  for (const tick of [...reload.timers.values()]) tick();
  assert.ok(rec.responses[3]);
  const prod = crisisContext(state, false);
  assert.equal(prod.timers.size, 0);
});

test('survey and message demo streams are prepared and production never resumes them', () => {
  const state = initialState(), demo = crisisContext(state, true);
  demo.window.CC.campaign('survey', null, demo.offices, { place: 'Test', question: 'Affected?' });
  for (const tick of [...demo.timers.values()]) tick();
  assert.ok(state.surveys[0].responses[1]);
  // Give the next campaign a distinct ID even when both are created in one millisecond.
  state.surveys[0].id = -1;
  demo.window.CC.campaign('message', null, demo.offices, { place: 'Test', title: 'Alert', body: 'Hello' });
  for (const tick of [...demo.timers.values()]) tick();
  assert.ok(state.messages[0].read > 0);
  assert.equal(crisisContext(state, false).timers.size, 0);
});

test('production keeps named app answers without inventing a geographic link', async () => {
  const state = stateContext(initialState());
  state.requests.push({ id: 2, remote: 42, remoteKind: 'request', targets: ['name:Praxis Dr. Huber'], responses: {} });
  const window = { dispatchEvent() {} }, CC = { log() {}, proposals: () => [], refresh() {}, flash() {} };
  const fetch = async url => ({ ok: true, status: 200, json: async () => url.includes('/answers') ? { answers: [{ practiceName: 'Praxis Dr. Huber', answer: 'Geöffnet', answeredAt: '2026-01-02T00:00:00Z' }] } : [] });
  const context = vm.createContext({ state, window, CC, BAVARIA: { mode: { demo: false }, offices: [[12.096, 49.018]] }, location: { protocol: 'file:' }, document: { hidden: false, body: { dataset: {} } }, fetch, save() {}, notify() {}, render() {}, $: () => ({ open: true }), T: en => en, fmt: String, officeById() { throw new Error('invented mapping'); }, reportOffice() { throw new Error('invented status'); }, CustomEvent: class {}, setInterval() {}, console, URL, Math, Date });
  installClient(context);
  vm.runInContext(source('api.js'), context);
  await window.CCAPI.poll();
  assert.equal(window.CCAPI.officeOf('Praxis Dr. Huber'), undefined);
  assert.equal(state.requests[0].responses['name:Praxis Dr. Huber'], 'available');
  assert.ok(window.CCAPI.appNames().includes('Praxis Dr. Huber'));
});

test('survey simulation control is demo-only and never replaces an existing answer', () => {
  for (const demo of [undefined, false, true]) {
    const state = stateContext(initialState(), demo);
    state.surveys.push({ id: 12, source: 'backend', title: 'Survey', question: 'Affected?', targets: [1, 2], responses: { 1: 'no' } });
    const context = appContext(state, demo);
    const html = vm.runInContext('surveySection()', context);
    assert.equal(html.includes('Simulate survey responses'), demo === true);
    const button = { dataset: { surveysim: '12' } };
    context.document.dispatch('click', { target: { closest: () => button } });
    assert.equal(state.surveys[0].responses[1], 'no');
    assert.equal(state.surveys[0].responses[2], demo === true ? 'yes' : undefined);
  }
});
