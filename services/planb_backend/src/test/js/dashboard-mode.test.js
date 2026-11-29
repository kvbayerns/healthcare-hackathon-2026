'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../../main/resources/static');
const source = name => fs.readFileSync(path.join(root, name), 'utf8');

function dashboard(mode, legacyDemo = null) {
  const listeners = {};
  const notice = { hidden: true, textContent: '' };
  const navigations = [];
  const state = { page: 'overview', lang: 'en', scope: 'all', legacyDemo };
  const document = {
    documentElement: { dataset: {} },
    body: { append() {}, classList: { toggle() {} } },
    createElement() { return { setAttribute() {}, addEventListener() {} }; },
    getElementById(id) { return id === 'v2-mode-notice' ? notice : null; },
    querySelector() { return null; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }
  };
  const window = { BAVARIA: mode === undefined ? {} : { mode }, location: { assign: url => navigations.push(url) }, addEventListener() {} };
  const context = vm.createContext({
    document, window, navigator: { platform: '' }, URL, state, icons: {},
    navs: [['overview', 'home', 'Overview', 'Übersicht']],
    navPage() {}, render() {}, ico: () => '', groupOptions: () => '',
    T: (en, de) => state.lang === 'de' ? de : en,
    esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  });
  vm.runInContext(source('v2/v2.js'), context);
  return {
    markup: () => context.navPage(), notice, navigations,
    async clickSwitch() {
      const target = { closest: selector => selector === '[data-v2="mode-switch"]' ? target : null };
      await Promise.all(listeners.click.map(fn => fn({ target })));
    }
  };
}

test('demo is visibly labeled and switches to the configured production instance', async () => {
  const ui = dashboard({ demo: true, switchUrl: 'https://production.example/dashboard' }, { outbox: [] });
  assert.match(ui.markup(), /DEMO · Synthetic data/);
  assert.match(ui.markup(), /Switch to production/);
  assert.doesNotMatch(ui.markup(), /Earlier dashboard campaigns/);
  await ui.clickSwitch();
  assert.deepEqual(ui.navigations, ['https://production.example/dashboard']);
  assert.equal(ui.notice.hidden, true);
});

test('production switches to the configured demo instance', async () => {
  const ui = dashboard({ demo: false, switchUrl: 'http://demo.example:8080/' });
  assert.match(ui.markup(), /PRODUCTION/);
  assert.match(ui.markup(), /Switch to demo/);
  await ui.clickSwitch();
  assert.deepEqual(ui.navigations, ['http://demo.example:8080/']);
});

test('missing or unsafe destinations do not navigate and explain configuration', async () => {
  for (const switchUrl of [null, '', 'javascript:alert(1)', 'data:text/html,hi', '/relative', 'https://user:pass@example.com/', 'not a URL']) {
    const ui = dashboard({ demo: false, switchUrl });
    await ui.clickSwitch();
    assert.deepEqual(ui.navigations, [], String(switchUrl));
    assert.equal(ui.notice.hidden, false);
    assert.match(ui.notice.textContent, /DASHBOARD_OTHER_MODE_URL.*both instances/);
  }
  const ui = dashboard({ demo: false, switchUrl: 'https://example.com/" onmouseover="alert(1)' });
  assert.doesNotMatch(ui.markup(), /onmouseover/);
});

test('missing or non-boolean mode metadata fails closed and preserves the legacy warning', async () => {
  for (const mode of [undefined, null, {}, { demo: 'true' }]) {
    const ui = dashboard(mode, { outbox: [{ body: { title: '<script>', recipients: ['<img>'] } }] });
    assert.match(ui.markup(), /PRODUCTION/);
    assert.match(ui.markup(), /Switch to demo/);
    assert.match(ui.markup(), /Earlier dashboard campaigns/);
    assert.match(ui.markup(), /&lt;script&gt;/);
    assert.doesNotMatch(ui.markup(), /<script>/);
    await ui.clickSwitch();
    assert.deepEqual(ui.navigations, []);
    assert.equal(ui.notice.hidden, false);
  }
});

async function load(mode) {
  const state = { theme: 'dark', requests: [{ id: 1, demoStream: true }], surveys: [], messages: [] };
  const context = vm.createContext({
    window: { OperatorClient: {
      getDashboardData: async () => mode === undefined ? {} : { mode },
      getDashboardState: async () => state
    } },
    sessionStorage: { removeItem() {} },
    document: {
      documentElement: { dataset: {} },
      createElement: () => ({}),
      getElementById: id => id === 'app' ? { removeAttribute() {} } : null,
      body: { appendChild: script => queueMicrotask(() => script.onload()) }
    }
  });
  vm.runInContext(source('dashboard-state.js'), context);
  await vm.runInContext(source('dashboard-loader.js'), context);
  return state;
}

test('loader retains synthetic evidence only when demo mode is explicitly enabled', async () => {
  for (const [mode, expected] of [[{ demo: true }, true], [{ demo: false }, false], [{ demo: 'true' }, false], [undefined, false]]) {
    const state = await load(mode);
    assert.equal(state.requests.length, expected ? 1 : 0);
    assert.equal(state.demoEvidence === true, expected);
  }
});
