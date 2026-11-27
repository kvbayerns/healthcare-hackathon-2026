// v2 shell: KVB-branded layout + command palette. Reuses all app.js / crisis.js logic and data attributes.
(() => {
'use strict';
icons.search = '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>';
icons.moon = '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>';
icons.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
icons.bolt = '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>';
const GROUPS = [['Monitor', 'Lagebild', ['overview', 'live', 'map']], ['Communicate', 'Kommunikation', ['messages', 'requests']], ['Manage', 'Verwaltung', ['add', 'register', 'reports', 'settings']]];
const isDark = () => document.documentElement.dataset.theme === 'dark';
function setTheme(t) {
  document.documentElement.dataset.theme = t; localStorage.setItem('cc-theme', t);
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#071629' : '#00254D';
  CC.setTheme(); render();
}
const mac = /Mac|iPhone|iPad/.test(navigator.platform);

navPage = function () {
  const cur = navs.find(n => n[0] === state.page) || navs[0];
  const btn = n => `<button class="nav ${state.page === n[0] ? 'active' : ''}" data-page="${n[0]}" title="${T(n[2], n[3])}" ${state.page === n[0] ? 'aria-current="page"' : ''}>${ico(n[1])}<span class="nav-t">${T(n[2], n[3])}</span></button>`;
  return `<div class="v2-shell"><aside class="sidebar" aria-label="${T('Navigation', 'Navigation')}">
    <div class="v2-brand"><img src="/v2/kvb-logo.svg" alt="KVB" width="58" height="23"><span class="v2-prod">CrisisConnect</span></div>
    ${GROUPS.map(g => `<div class="v2-group"><span class="v2-gl">${T(g[0], g[1])}</span>${g[2].map(id => navs.find(n => n[0] === id)).filter(Boolean).map(btn).join('')}</div>`).join('')}
    <div class="v2-foot">${T('Fictional demo · Not an official KVB system', 'Fiktive Demo · Kein offizielles KVB-System')}<br><a href="https://www.kvb.de" target="_blank" rel="noopener">kvb.de ↗</a></div></aside>
    <div class="v2-main"><header class="header">
      <div class="v2-title"><span>CrisisConnect · ${T('Regional Healthcare Availability', 'Regionale Versorgungslage')}</span><h1>${T(cur[2], cur[3])}</h1></div><div class="spacer"></div>
      <button class="v2-search" data-v2="palette" aria-label="${T('Search or jump to', 'Suchen oder springen')}">${ico('search')}<span>${T('Search or jump to…', 'Suchen oder springen…')}</span><kbd>${mac ? '⌘' : 'Ctrl'} K</kbd></button>
      <select class="select region-select" id="scope" aria-label="${T('Region', 'Region')}">${groupOptions(state.scope)}</select>
      <span class="live" title="${T('Last update', 'Letzte Aktualisierung')}"><i class="dot"></i>${state.updated}</span>
      <div class="lang" aria-label="${T('Language', 'Sprache')}"><button data-lang="en" class="${state.lang === 'en' ? 'active' : ''}" aria-pressed="${state.lang === 'en'}">EN</button><button data-lang="de" class="${state.lang === 'de' ? 'active' : ''}" aria-pressed="${state.lang === 'de'}">DE</button></div>
      <button class="round" data-v2="theme" title="${isDark() ? T('Light mode', 'Heller Modus') : T('Dark mode', 'Dunkler Modus')}" aria-label="${isDark() ? T('Light mode', 'Heller Modus') : T('Dark mode', 'Dunkler Modus')}" aria-pressed="${isDark()}">${ico(isDark() ? 'sun' : 'moon')}</button>
      <button class="round" data-action="refresh" title="${T('Simulate incoming updates', 'Neue Meldungen simulieren')}" aria-label="${T('Simulate incoming updates', 'Neue Meldungen simulieren')}">${ico('refresh')}</button>
      <button class="round" data-action="help" title="${T('Help', 'Hilfe')}" aria-label="${T('Help', 'Hilfe')}">${ico('help')}</button>
      <button class="round v2-avatar" data-action="account" title="${T('Account', 'Konto')}" aria-label="${T('Account', 'Konto')}">KC</button>
    </header><main class="main" id="content"></main></div></div>`;
};

const prevRender = render;
render = function () {
  prevRender();
  document.body.classList.toggle('cc-live', state.page === 'live');
  const cur = navs.find(n => n[0] === state.page);
  document.title = `${cur ? T(cur[2], cur[3]) + ' · ' : ''}CrisisConnect · KVB`;
};

// ---------- Command palette (Ctrl/⌘ K) ----------
const pal = document.createElement('dialog');
pal.className = 'v2-pal'; pal.setAttribute('aria-label', 'Command palette');
pal.innerHTML = `<div class="v2-pal-in">${ico('search')}<input id="v2q" autocomplete="off" role="combobox" aria-controls="v2list" aria-expanded="true"><kbd>Esc</kbd></div><ul id="v2list" role="listbox"></ul>`;
document.body.append(pal);
let items = [], sel = 0;
function commands() {
  return [
    ...navs.map(n => [T('Go to', 'Gehe zu'), T(n[2], n[3]), n[1], () => go(n[0])]),
    [T('Action', 'Aktion'), T('New incident on the live map', 'Neue Lage auf der Live-Karte'), 'bolt', () => CC.newIncident()],
    [T('Action', 'Aktion'), T('New status request', 'Neue Statusabfrage'), 'request', () => compose()],
    [T('Action', 'Aktion'), T('New message', 'Neue Meldung'), 'mail', () => compose(true)],
    [T('Action', 'Aktion'), T('New survey', 'Neue Umfrage'), 'chart', () => newSurvey()],
    [T('Action', 'Aktion'), isDark() ? T('Switch to light mode', 'Heller Modus') : T('Switch to dark mode', 'Dunkler Modus'), isDark() ? 'sun' : 'moon', () => setTheme(isDark() ? 'light' : 'dark')],
    [T('Action', 'Aktion'), T('Switch language to ', 'Sprache wechseln zu ') + (state.lang === 'en' ? 'Deutsch' : 'English'), 'settings', () => change(() => state.lang = state.lang === 'en' ? 'de' : 'en')],
    ...CC.cities.map((c, i) => [T('Fly to', 'Springen zu'), c[0], 'map', () => CC.flyTo(i)]),
  ];
}
function draw() {
  const q = $('v2q').value.trim().toLowerCase();
  const all = commands(), hit = all.filter(c => c[1].toLowerCase().includes(q));
  items = (q ? hit.concat(all.filter(c => !hit.includes(c) && c[0].toLowerCase().includes(q))) : all).slice(0, 12);
  sel = Math.min(sel, Math.max(0, items.length - 1));
  $('v2list').innerHTML = items.map((c, i) => `<li role="option" id="v2o${i}" aria-selected="${i === sel}" data-i="${i}">${ico(c[2])}<span class="grow">${esc(c[1])}</span><span class="tiny muted">${esc(c[0])}</span></li>`).join('') || `<li class="muted">${T('No matches', 'Keine Treffer')}</li>`;
  $('v2q').setAttribute('aria-activedescendant', items.length ? `v2o${sel}` : '');
}
function openPalette() { $('v2q').value = ''; $('v2q').placeholder = T('Type a page, action or city…', 'Seite, Aktion oder Stadt eingeben…'); sel = 0; draw(); pal.showModal(); $('v2q').focus(); }
function run(i) { const c = items[i]; if (!c) return; pal.close(); c[3](); }
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.open ? pal.close() : openPalette(); }
  if (!pal.open) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); draw(); $(`v2o${sel}`)?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter') { e.preventDefault(); run(sel); }
});
pal.addEventListener('input', () => { sel = 0; draw(); });
pal.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) run(Number(li.dataset.i)); else if (e.target === pal) pal.close(); });
document.addEventListener('click', e => { if (e.target.closest('[data-v2="palette"]')) openPalette(); if (e.target.closest('[data-v2="theme"]')) setTheme(isDark() ? 'light' : 'dark'); });

render();
})();
