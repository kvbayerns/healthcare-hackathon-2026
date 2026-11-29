'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');

const root = path.join(__dirname, '../../main/resources/META-INF/resources');
const clientBundle = path.join(__dirname, '../../../target/classes/META-INF/resources/operator-client.js');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const start = Date.parse('2026-01-02T12:00:00Z');

// A small geographic register with two regions, two specialties and a practice in
// the one-kilometre watch zone. The six demo account locations remain distinct.
function data(demo = false) {
  const offices = [
    [12.096, 49.018], [11.0775, 49.4527], [11.5755, 48.1374],
    [13.4319, 48.5667], [12.1289, 47.8561], [9.9534, 49.7913], [12.171, 49.018],
  ];
  const names = ['Huber Clinic', 'Fischer Clinic', 'Munich Clinic', 'Passau Clinic', 'Weber Clinic', 'Wagner Clinic', 'Ring Clinic'];
  return {
    mode: { demo }, source: 'Test register',
    proj: { ox: 0, oy: 0, lon0: 9, lat1: 50, kx: 1, s: 100 },
    regions: [['North', 'Nord'], ['South', 'Süd']], anchors: [[100, 100], [200, 200]],
    cities: [['Huber City', 12.096, 49.018]], offices,
    cells: [
      { id: 0, group: 0, name: 'North district', path: 'M0,0 L100,0 L100,100 Z', geo: [[[[9, 49], [10, 49], [10, 50], [9, 49]]]] },
      { id: 1, group: 1, name: 'South district', path: 'M100,100 L200,100 L200,200 Z', geo: [[[[10, 48], [11, 48], [11, 49], [10, 48]]]] },
    ],
    specialties: [['General medicine', 'Allgemeinmedizin'], ['Pediatrics', 'Kinderheilkunde']],
    practiceRecords: names.map((name, i) => ({ id: i + 1, name, cell: [0, 0, 1, 1, 1, 1, 0][i], last: 'unknown', age: 100 })),
    doctors: names.map((_, i) => ({ id: i + 1, office: i + 1, specialty: i % 2, first: 'Doctor', last: String(i + 1), register: String(i + 1) })),
  };
}

function state() {
  return { evidenceVersion: 1, lang: 'en', page: 'overview', scope: 'all', mode: 'regions', threshold: 8, hours: 0,
    requests: [], surveys: [], messages: [], reports: [], history: [], overrides: {}, addedOffices: [], addedDoctors: [],
    linkedDoctors: [], search: '', listPage: 0, zoom: 1, selected: null, proposal: 'none' };
}

function backend({ demo = false, initial = state(), auth = false } = {}) {
  const server = { data: data(demo), initial, auth, now: start, requests: [], statuses: [], notes: [], answers: {},
    postStatus: 200, saveStatus: 200, nextId: 40 };
  server.fetch = async (url, options = {}) => {
    const requestUrl = new URL(String(url), 'https://dashboard.test');
    if (requestUrl.origin !== 'https://dashboard.test') throw new Error(`Unexpected dashboard origin: ${requestUrl.origin}`);
    const route = requestUrl.pathname + requestUrl.search;
    const method = options.method || 'GET';
    server.requests.push({ url: route, method, headers: options.headers || {}, credentials: options.credentials, body: options.body && JSON.parse(options.body) });
    let status = 200, body;
    if (server.auth && route.startsWith('/api/dashboard/')) status = 401;
    else if (route === '/api/dashboard/data') body = server.data;
    else if (route === '/api/dashboard/state' && method === 'GET') body = server.initial;
    else if (route === '/api/dashboard/state' && method === 'PUT') { status = server.saveStatus; body = {}; }
    else if (route === '/api/kvb/messages' && method === 'POST') { status = server.postStatus; body = { id: server.nextId++ }; }
    else if (/^\/api\/kvb\/messages\/[^/]+\/answers$/.test(route)) body = { answers: server.answers[route.split('/')[4]] || [] };
    else if (route.startsWith('/api/status?')) body = server.statuses;
    else if (route.startsWith('/api/kvb/notes?')) body = server.notes;
    else if (route.startsWith('/api/kvb/disruptions?')) body = [];
    else if (/^\/api\/kvb\/notes\/[^/]+\/read$/.test(route)) { status = 204; body = null; }
    else throw new Error(`Unexpected dashboard request: ${method} ${route}`);
    // Fetch JSON results are copies, just as a real HTTP response would be.
    return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(JSON.stringify(body)) };
  };
  return server;
}

class DashboardResources extends ResourceLoader {
  fetch(url) {
    const u = new URL(url);
    if (u.origin !== 'https://dashboard.test' || !u.pathname.endsWith('.js')) return null;
    const file = u.pathname === '/operator-client.js' ? clientBundle : path.join(root, u.pathname.slice(1));
    return Promise.resolve(fs.readFileSync(file));
  }
}

async function until(predicate, description) {
  const end = Date.now() + 2000;
  while (Date.now() < end) {
    const result = predicate();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.fail(`Timed out waiting for ${description}`);
}

async function dashboard(t, server) {
  const dom = new JSDOM(html, {
    url: 'https://dashboard.test/', runScripts: 'dangerously', resources: new DashboardResources(),
    pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
    beforeParse(window) {
      window.fetch = server.fetch;
      window.Date = class extends Date {
        constructor(...args) { super(...(args.length ? args : [server.now])); }
        static now() { return server.now; }
      };
      // Polling and demo simulation are advanced only through visible controls.
      window.setInterval = () => 1;
      window.clearInterval = () => {};
      window.scrollTo = () => {};
      window.HTMLElement.prototype.scrollIntoView = () => {};
      window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
      window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new window.Event('close')); };
    },
  });
  t.after(() => dom.window.close());
  const { document } = dom.window;
  if (server.auth) await until(() => document.querySelector('#fallback a'), 'sign-in fallback');
  else {
    await until(() => document.querySelector('[data-v2="notif"]'), 'dashboard shell');
    await until(() => document.querySelector('.v2-conn')?.textContent.includes('Backend connected'), 'initial backend poll');
  }
  return { window: dom.window, document };
}

function element(ui, selector) {
  const node = ui.document.querySelector(selector);
  assert.ok(node, `Expected ${selector} in the dashboard`);
  return node;
}
function click(ui, selector) { element(ui, selector).click(); }
function input(ui, selector, value, type = 'input') {
  const node = element(ui, selector);
  node.value = value;
  node.dispatchEvent(new ui.window.Event(type, { bubbles: true }));
}
function submit(ui, selector) { element(ui, selector).dispatchEvent(new ui.window.Event('submit', { bubbles: true, cancelable: true })); }
function content(ui) { return element(ui, '#content').textContent.replace(/\s+/g, ' '); }
function posts(server) { return server.requests.filter(r => r.method === 'POST' && r.url === '/api/kvb/messages'); }
function preview(ui) { return element(ui, '#cmPreview').textContent.replace(/\s+/g, ' '); }
async function refresh(ui) {
  if (element(ui, '.nc').hidden) click(ui, '[data-v2="notif"]');
  click(ui, '[data-nc="refresh"]');
  await until(() => !element(ui, '[data-nc="refresh"]').classList.contains('spin'), 'notification refresh');
}
async function showAccepted(ui, server, page) {
  await until(() => server.requests.some(r => r.method === 'PUT' &&
    [...r.body.requests, ...r.body.surveys, ...r.body.messages].some(c => c.remote)), 'saved backend acceptance');
  click(ui, `[data-page="${page}"]`);
}

function regionAudience(ui) {
  click(ui, '[data-cm="mode"][data-v="region"]');
  input(ui, '#ccCompose [name="region"]', '0');
  input(ui, '#ccCompose [name="spec"]', '0');
}

function openComposer(ui, action) { click(ui, `[data-action="${action}"]`); }

test('navigation, region filtering, language and palette operate through the shell', async t => {
  const server = backend();
  const ui = await dashboard(t, server);
  assert.match(content(ui), /Doctor Practices/);
  input(ui, '#scope', '0', 'change');
  assert.match(content(ui), /Practice Availability – North/);
  click(ui, '[data-page="register"]');
  assert.match(content(ui), /Huber Clinic/);
  assert.doesNotMatch(content(ui), /Munich Clinic/);
  click(ui, '[data-lang="de"]');
  assert.match(content(ui), /Praxen & Ärzte/);
  click(ui, '[data-v2="palette"]');
  input(ui, '#v2q', 'Berichte');
  const option = element(ui, '#v2list [role="option"]');
  assert.match(option.textContent, /Berichte & Statistik/);
  option.click();
  assert.match(content(ui), /Berichte & Statistik/);
  assert.equal(element(ui, '[data-page="reports"]').getAttribute('aria-current'), 'page');
  await until(() => server.requests.some(r => r.method === 'PUT' && r.body.lang === 'de' && r.body.page === 'reports'), 'saved navigation');
});

test('recipient preview updates for distance, watch zone, region, specialty and empty selections', async t => {
  const ui = await dashboard(t, backend({ demo: true }));
  openComposer(ui, 'compose');
  assert.match(preview(ui), /2\s*practices/);
  const watch = element(ui, '#ccCompose [name="watch"]');
  watch.checked = false;
  watch.dispatchEvent(new ui.window.Event('input', { bubbles: true }));
  assert.match(preview(ui), /1\s*practices/);
  assert.match(preview(ui), /1 \+1 km \(excluded\)/);
  regionAudience(ui);
  assert.match(preview(ui), /2\s*practices · 2 doctors/);
  assert.match(element(ui, '#cmSend').textContent, /Send to 2 practices/);
  input(ui, '#ccCompose [name="region"]', '1');
  input(ui, '#ccCompose [name="spec"]', '1');
  assert.match(preview(ui), /2\s*practices · 2 doctors/);
  click(ui, '[data-cm="mode"][data-v="practices"]');
  assert.equal(element(ui, '#cmSend').disabled, true);
  input(ui, '#ccCompose [name="q"]', 'Ring');
  click(ui, '[data-cm="pick"]');
  assert.match(preview(ui), /1\s*practices/);
  assert.match(element(ui, '#cmSend').textContent, /Send to Ring Clinic/);
  click(ui, '[data-cm="unpick"]');
  assert.equal(element(ui, '#cmSend').disabled, true);
});

for (const scenario of [
  { name: 'status request', action: 'compose', kind: 'request', type: 'SURVEY', options: ['Geöffnet', 'Eingeschränkt', 'Geschlossen'], question: 'Can you open?', title: 'Opening check', page: 'requests' },
  { name: 'survey', action: 'newSurvey', kind: 'survey', type: 'SURVEY', options: ['Ja', 'Nein', 'Unklar'], question: 'Is power out?', title: 'Power survey', page: 'messages' },
  { name: 'information message', action: 'composeInfo', kind: 'message', type: 'INFO', options: [], question: 'Use the backup line.', title: 'Contact details', page: 'messages' },
]) {
  test(`composes a targeted ${scenario.name} and reports backend acceptance without claiming delivery`, async t => {
    const server = backend({ demo: true });
    const ui = await dashboard(t, server);
    if (scenario.action !== 'compose') click(ui, '[data-page="messages"]');
    openComposer(ui, scenario.action);
    regionAudience(ui);
    input(ui, '#ccCompose [name="title"]', scenario.title);
    input(ui, '#ccCompose [name="text"]', scenario.question);
    submit(ui, '#ccCompose');
    await showAccepted(ui, server, scenario.page);
    const sent = posts(server)[0];
    assert.equal(sent.headers['X-Requested-With'], 'XMLHttpRequest');
    assert.equal(sent.credentials, 'same-origin');
    assert.equal(sent.body.type, scenario.type);
    assert.equal(sent.body.title, scenario.kind === 'message' ? scenario.title : scenario.question);
    assert.equal(sent.body.body, scenario.kind === 'message' ? scenario.question : 'North');
    assert.deepEqual(sent.body.options, scenario.options);
    assert.deepEqual(sent.body.recipients, ['Praxis Dr. Huber', 'Ring Clinic']);
    assert.equal(sent.body.target, null);
    assert.match(content(ui), new RegExp(scenario.title));
    assert.match(content(ui), /delivery not confirmed/);
    assert.equal(element(ui, `[data-page="${scenario.page}"]`).getAttribute('aria-current'), 'page');
    if (scenario.kind === 'survey') assert.match(content(ui), /0 \/ 2 responses/);
    if (scenario.kind === 'request') assert.match(content(ui), /0 \/ 2 \(0%\)/);
  });
}

test('empty composition is not sent and keeps the editor open', async t => {
  const server = backend();
  const ui = await dashboard(t, server);
  openComposer(ui, 'compose');
  input(ui, '#ccCompose [name="title"]', '   ');
  submit(ui, '#ccCompose');
  assert.match(element(ui, '#toast').textContent, /Please enter a title and a text/);
  assert.ok(element(ui, '#modal').open);
  assert.equal(posts(server).length, 0);
});

test('newer practice status wins over an older answer, while the answer remains visible and status expires', async t => {
  const server = backend({ demo: true });
  const ui = await dashboard(t, server);
  openComposer(ui, 'compose');
  click(ui, '[data-cm="mode"][data-v="practices"]');
  input(ui, '#ccCompose [name="q"]', 'Huber');
  click(ui, '[data-cm="pick"]');
  input(ui, '#ccCompose [name="title"]', 'Opening check');
  submit(ui, '#ccCompose');
  await showAccepted(ui, server, 'requests');
  server.statuses = [
    { id: 1, practiceName: 'Praxis Dr. Huber', status: 'CLOSED', updatedAt: '2026-01-02T11:55:00Z' },
    { id: 2, practiceName: 'Praxis Dr. Huber', status: 'OPERATIONAL', updatedAt: '2026-01-02T11:58:00Z' },
  ];
  server.answers['40'] = [{ practiceName: 'Praxis Dr. Huber', answer: 'Geschlossen', answeredAt: '2026-01-02T11:57:00Z' }];
  await refresh(ui);
  await until(() => content(ui).includes('1 / 1 (100%)'), 'request answer');
  assert.match(content(ui), /1 \/ 1 \(100%\)/);
  assert.match(content(ui), /0Available1Not Available0No response/);
  click(ui, '[data-nc="close"]');
  click(ui, '[data-page="register"]');
  click(ui, '[data-register="offices"]');
  const huber = [...ui.document.querySelectorAll('#content tr')].find(row => row.textContent.includes('Huber Clinic'));
  assert.equal(huber.lastElementChild.textContent, 'Available');
  server.now += 9 * 3600000;
  click(ui, '[data-page="overview"]');
  click(ui, '[data-page="register"]');
  const stale = [...ui.document.querySelectorAll('#content tr')].find(row => row.textContent.includes('Huber Clinic'));
  assert.equal(stale.lastElementChild.textContent, 'Unknown');
});

test('survey answers and outstanding replies appear in campaigns and statistics', async t => {
  const server = backend({ demo: true });
  const ui = await dashboard(t, server);
  click(ui, '[data-page="messages"]');
  openComposer(ui, 'newSurvey');
  regionAudience(ui);
  input(ui, '#ccCompose [name="title"]', 'Power survey');
  submit(ui, '#ccCompose');
  await showAccepted(ui, server, 'messages');
  server.answers['40'] = [{ practiceName: 'Praxis Dr. Huber', answer: 'Ja', answeredAt: '2026-01-02T11:59:00Z' }];
  await refresh(ui);
  await until(() => content(ui).includes('1 / 2 responses'), 'survey answer');
  const results = [...ui.document.querySelectorAll('.survey-stat')].map(e => e.textContent.trim());
  assert.deepEqual(results, ['Yes1', 'No0', 'Unaware0', 'No response1']);
  click(ui, '[data-nc="close"]');
  click(ui, '[data-page="reports"]');
  assert.match(content(ui), /Latest survey/);
  assert.match(content(ui), /Yes 50%/);
  assert.match(content(ui), /No response 50%/);
});

test('a production notification can be read and replied to without inventing a map location', async t => {
  const server = backend();
  server.notes = [{ id: 8, practiceName: 'Praxis Dr. Huber', text: 'Need supplies', sentAt: '2026-01-02T11:59:00Z' }];
  const ui = await dashboard(t, server);
  await until(() => element(ui, '[data-v2="notif"]').getAttribute('aria-label').includes('(1)'), 'unread notification');
  click(ui, '[data-v2="notif"]');
  assert.match(element(ui, '.nc').textContent, /Need supplies/);
  assert.equal(ui.document.querySelector('[data-nc="map"]'), null);
  click(ui, '[data-nc="reply"]');
  await until(() => ui.document.querySelector('#ccCompose'), 'reply composer');
  assert.match(preview(ui), /1\s*practices/);
  assert.match(element(ui, '#cmSend').textContent, /Praxis Dr. Huber/);
  input(ui, '#ccCompose [name="text"]', 'Supplies are on the way.');
  submit(ui, '#ccCompose');
  await until(() => posts(server).length === 1, 'reply sent');
  assert.deepEqual(posts(server)[0].body.recipients, ['Praxis Dr. Huber']);
  assert.equal(posts(server)[0].body.type, 'INFO');
  assert.equal(posts(server)[0].body.body, 'Supplies are on the way.');
  assert.ok(server.requests.some(r => r.method === 'POST' && r.url === '/api/kvb/notes/8/read'));
});

test('settings are persisted and a reload restores the saved freshness threshold', async t => {
  const server = backend();
  const ui = await dashboard(t, server);
  click(ui, '[data-page="settings"]');
  input(ui, '#settingsForm [name="threshold"]', '3');
  submit(ui, '#settingsForm');
  const save = await until(() => server.requests.find(r => r.method === 'PUT' && r.body.threshold === 3), 'settings save');
  assert.equal(save.headers['X-Requested-With'], 'XMLHttpRequest');
  assert.equal(save.credentials, 'same-origin');
  assert.match(element(ui, '#toast').textContent, /Settings saved/);
  const reload = await dashboard(t, backend({ initial: save.body }));
  click(reload, '[data-page="settings"]');
  assert.equal(element(reload, '#settingsForm [name="threshold"]').value, '3');
});

test('a failed save is reported instead of silently appearing durable', async t => {
  const server = backend();
  const ui = await dashboard(t, server);
  server.saveStatus = 503;
  click(ui, '[data-page="settings"]');
  input(ui, '#settingsForm [name="threshold"]', '2');
  submit(ui, '#settingsForm');
  await until(() => element(ui, '#toast').textContent.includes('Could not save dashboard changes'), 'save failure notice');
  assert.equal(element(ui, '#toast').hidden, false);
});

test('an unavailable backend queues a campaign and refresh retries it without claiming delivery', async t => {
  const server = backend();
  const ui = await dashboard(t, server);
  server.postStatus = 503;
  openComposer(ui, 'compose');
  regionAudience(ui);
  submit(ui, '#ccCompose');
  await until(() => element(ui, '#toast').textContent.includes('Message queued;'), 'queue notice');
  assert.match(content(ui), /Pending backend acceptance/);
  await until(() => element(ui, '.v2-conn').textContent.includes('1 queued'), 'queued connection badge');
  server.postStatus = 200;
  await refresh(ui);
  await until(() => posts(server).length === 2, 'queued campaign retry');
  await showAccepted(ui, server, 'requests');
  assert.deepEqual(posts(server)[1].body, posts(server)[0].body);
  assert.match(content(ui), /delivery not confirmed/);
});

test('a rejected campaign is shown as rejected and is not retried on refresh', async t => {
  const server = backend();
  const ui = await dashboard(t, server);
  server.postStatus = 400;
  openComposer(ui, 'compose');
  regionAudience(ui);
  submit(ui, '#ccCompose');
  await until(() => server.requests.some(r => r.method === 'PUT' && r.body.requests.some(c => c.rejected)), 'saved rejection');
  click(ui, '[data-page="requests"]');
  assert.match(content(ui), /Backend rejected/);
  assert.match(element(ui, '#toast').textContent, /Nothing was delivered/);
  await refresh(ui);
  assert.equal(posts(server).length, 1);
});

test('reports filter practice totals and switch between charts and table', async t => {
  const ui = await dashboard(t, backend());
  click(ui, '[data-page="reports"]');
  const cards = () => [...ui.document.querySelectorAll('.viz-kpi')].map(e => e.textContent.replace(/\s+/g, ' ').trim());
  assert.match(cards()[0], /Practice locations7/);
  assert.match(cards()[3], /Unknown7/);
  assert.match(cards()[4], /Doctors7/);
  input(ui, '#sxSpec', '0', 'change');
  assert.match(cards()[0], /Practice locations4/);
  click(ui, '[data-sx="view"][data-k="table"]');
  const rows = [...ui.document.querySelectorAll('#content tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ').trim());
  assert.match(rows[0], /North2/);
  assert.match(rows[1], /South2/);
  input(ui, '#scope', '0', 'change');
  assert.match(cards()[0], /Practice locations2/);
  assert.match(cards()[3], /Unknown2/);
});

test('authentication failure keeps the dashboard closed and offers a sign-in link', async t => {
  const server = backend({ auth: true });
  const ui = await dashboard(t, server);
  assert.match(element(ui, '#fallback').textContent, /Staff authentication required/);
  assert.equal(element(ui, '#fallback a').getAttribute('href'), '/auth/staff');
  assert.equal(element(ui, '#app').hidden, true);
  assert.equal(posts(server).length, 0);
});
