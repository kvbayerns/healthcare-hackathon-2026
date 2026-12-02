// v2 shell: KVB-branded layout + command palette. Reuses all app.js / crisis.js logic and data attributes.
(() => {
'use strict';
icons.search = '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>';
icons.moon = '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>';
icons.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
icons.bell = '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z M10 20a2 2 0 0 0 4 0"/>';
icons.bolt = '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>';
const GROUPS = [['Monitor', 'Lagebild', ['overview', 'live', 'map', 'activity']], ['Communicate', 'Kommunikation', ['messages', 'requests']], ['Manage', 'Verwaltung', ['add', 'register', 'reports', 'settings']]];
const isDark = () => document.documentElement.dataset.theme === 'dark';
const isDemo = () => window.BAVARIA?.mode?.demo === true;
function switchDashboardMode() {
  const raw = window.BAVARIA?.mode?.switchUrl;
  let destination;
  try {
    if (typeof raw === 'string' && raw.trim()) {
      const url = new URL(raw);
      if ((url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password) destination = url.href;
    }
  } catch (_) { /* Invalid configuration is handled below. */ }
  if (destination) { window.location.assign(destination); return; }
  const notice = document.getElementById('v2-mode-notice');
  notice.textContent = T('Switch unavailable: configure DASHBOARD_OTHER_MODE_URL with the other dashboard’s HTTP(S) URL on both instances.', 'Wechsel nicht verfügbar: DASHBOARD_OTHER_MODE_URL auf beiden Instanzen mit der HTTP(S)-URL des jeweils anderen Dashboards konfigurieren.');
  notice.hidden = false;
}
function setTheme(t) {
  document.documentElement.dataset.theme = t; state.theme = t; save();
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#071629' : '#00254D';
  CC.setTheme(); render();
}
// ---------- Notification area: messages from practices, app reports and survey answers ----------
const nc = { open: false, filter: 'all' };
const ncItems = () => window.CCAPI?.inbox() || [];
const unreadN = () => ncItems().filter(i => !i.read).length;
const NC_KIND = { note: ['mail', 'Message', 'Nachricht'], status: ['request', 'Status report', 'Statusmeldung'], answer: ['check', 'Survey answer', 'Antwort'] };
const ncPanel = document.createElement('aside');
ncPanel.className = 'nc'; ncPanel.hidden = true; ncPanel.setAttribute('role', 'dialog'); ncPanel.setAttribute('aria-label', 'Notifications');
document.body.append(ncPanel);
function ncAgo(iso) { const m = Math.round((Date.now() - new Date(iso)) / 6e4); return m < 1 ? T('now', 'jetzt') : m < 60 ? T(`${m} min`, `${m} Min.`) : new Date(iso).toTimeString().slice(0, 5); }
function drawNc() {
  ncPanel.hidden = !nc.open;
  if (!nc.open) return;
  const list = ncItems().filter(i => nc.filter === 'all' || (nc.filter === 'unread' ? !i.read : i.kind === nc.filter));
  ncPanel.innerHTML = `<header><h2>${T('Notifications', 'Benachrichtigungen')}</h2><button class="round" data-nc="close" aria-label="${T('Close', 'Schließen')}">✕</button></header>
    <div class="nc-tools"><div class="seg">${[['all', 'All', 'Alle'], ['unread', 'Unread', 'Ungelesen'], ['note', 'Messages', 'Nachrichten'], ['status', 'Reports', 'Meldungen']].map(([v, en, de]) => `<button class="${nc.filter === v ? 'active' : ''}" data-nc="filter" data-v="${v}" aria-pressed="${nc.filter === v}">${T(en, de)}</button>`).join('')}</div>
      <button class="link" data-nc="refresh">${ico('refresh')} ${T('Refresh', 'Aktualisieren')}</button><button class="link" data-nc="allread" ${unreadN() ? '' : 'disabled'}>${T('Mark all read', 'Alle gelesen')}</button></div>
    <ol class="nc-list">${list.map(i => { const k = NC_KIND[i.kind] || NC_KIND.note, linked = window.CCAPI?.officeOf(i.name);
      return `<li class="${i.read ? '' : 'unread'} k-${esc(i.kind)} ${i.status ? esc(String(i.status).toLowerCase()) : ''}" data-key="${esc(i.key)}">
        <span class="nc-ic">${ico(k[0])}</span><div class="grow"><div class="row between"><b>${esc(i.name)}</b><time>${ncAgo(i.at)}</time></div>
        <span class="tiny muted">${T(k[1], k[2])}${i.status ? ` · ${esc(i.status)}` : ''}</span>${i.text ? `<p>${esc(i.text)}</p>` : ''}
        <div class="nc-act"><button data-nc="reply" data-v="${esc(i.name)}">${T('Reply', 'Antworten')}</button>${linked ? `<button data-nc="map" data-v="${linked}">${T('Show on map', 'Auf Karte')}</button>` : ''}${i.read ? '' : `<button data-nc="read" data-v="${esc(i.key)}">${T('Mark read', 'Gelesen')}</button>`}</div></div></li>`; }).join('')
      || `<li class="nc-empty">${ico('bell')}<b>${T('All quiet', 'Alles ruhig')}</b><span>${T('Messages from practices, app reports and survey answers appear here.', 'Nachrichten von Praxen, App-Meldungen und Antworten erscheinen hier.')}</span></li>`}</ol>`;
}
function refreshBell() {
  const b = document.querySelector('[data-v2="notif"]'); if (!b) return;
  const n = unreadN();
  b.querySelector('.v2-badge')?.remove();
  if (n) b.insertAdjacentHTML('beforeend', `<b class="v2-badge">${n > 99 ? '99+' : n}</b>`);
  b.setAttribute('aria-label', `${T('Notifications', 'Benachrichtigungen')}${n ? ` (${n})` : ''}`);
}
window.addEventListener('cc-inbox', () => { refreshBell(); drawNc(); });
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-nc]');
  if (!t) { if (nc.open && !e.target.closest('.nc,[data-v2="notif"]')) { nc.open = false; drawNc(); } return; }
  const v = t.dataset.v;
  if (t.dataset.nc === 'close') nc.open = false;
  if (t.dataset.nc === 'filter') nc.filter = v;
  if (t.dataset.nc === 'read') await window.CCAPI.markRead([v]);
  if (t.dataset.nc === 'allread') await window.CCAPI.markRead(ncItems().map(i => i.key));
  if (t.dataset.nc === 'refresh') { t.classList.add('spin'); await window.CCAPI.poll(); t.classList.remove('spin'); }
  if (t.dataset.nc === 'reply') { await window.CCAPI.markRead(ncItems().filter(i => i.name === v).map(i => i.key)); nc.open = false; drawNc(); window.CCCompose.toPractice(v); return; }
  if (t.dataset.nc === 'map') { nc.open = false; drawNc(); state.page = 'live'; render(); window.CC.flyToOffice?.(Number(v)); return; }
  drawNc(); refreshBell();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nc.open) { nc.open = false; drawNc(); document.querySelector('[data-v2="notif"]')?.focus(); } });

// Connection badge: never let the dashboard look "live" while it only simulates.
function connBadge() {
  const on = window.CCAPI?.online, host = (window.CCAPI?.backend() || '').replace(/^https?:\/\//, '');
  return `<div class="v2-conn ${on ? 'on' : 'off'}" title="${esc(window.CCAPI?.error() || host)}"><i class="dot"></i><span>${on ? T('Backend connected', 'Backend verbunden') : T('Backend unavailable or degraded', 'Backend nicht erreichbar oder eingeschränkt')}${window.CCAPI?.queued() ? ` · ${window.CCAPI.queued()} ${T('queued', 'wartet')}` : ''}</span><small>${esc(host)}</small></div>`;
}
window.addEventListener('cc-conn', () => { const b = document.querySelector('.v2-conn'); if (b) b.outerHTML = connBadge(); });
const mac = /Mac|iPhone|iPad/.test(navigator.platform);

navPage = function () {
  const cur = navs.find(n => n[0] === state.page) || navs[0];
  const btn = n => `<button class="nav ${state.page === n[0] ? 'active' : ''}" data-page="${n[0]}" title="${T(n[2], n[3])}" ${state.page === n[0] ? 'aria-current="page"' : ''}>${ico(n[1])}<span class="nav-t">${T(n[2], n[3])}</span></button>`;
  return `<div class="v2-shell"><aside class="sidebar" aria-label="${T('Navigation', 'Navigation')}">
    <div class="v2-brand"><img src="/v2/kvb-logo.svg" alt="KVB" width="58" height="23"><span class="v2-prod">Plan B</span></div>
    ${GROUPS.map(g => `<div class="v2-group"><span class="v2-gl">${T(g[0], g[1])}</span>${g[2].map(id => navs.find(n => n[0] === id)).filter(Boolean).map(btn).join('')}</div>`).join('')}
    <div class="v2-foot">${isDemo() ? `${T('Fictional demo · Not an official KVB system', 'Fiktive Demo · Kein offizielles KVB-System')}<br>` : ''}<a href="https://www.kvb.de" target="_blank" rel="noopener">kvb.de ↗</a></div></aside>
    <div class="v2-main"><header class="header">
      <div class="v2-title"><span>Plan B · ${T('Regional Healthcare Availability', 'Regionale Versorgungslage')}</span><h1>${T(cur[2], cur[3])}</h1></div><div class="spacer"></div>
      <button class="v2-search" data-v2="palette" aria-label="${T('Search or jump to', 'Suchen oder springen')}">${ico('search')}<span>${T('Search or jump to…', 'Suchen oder springen…')}</span><kbd>${mac ? '⌘' : 'Ctrl'} K</kbd></button>
      <select class="select region-select" id="scope" aria-label="${T('Region', 'Region')}">${groupOptions(state.scope)}</select>
      ${connBadge()}
      <div class="lang" aria-label="${T('Language', 'Sprache')}"><button data-lang="en" class="${state.lang === 'en' ? 'active' : ''}" aria-pressed="${state.lang === 'en'}">EN</button><button data-lang="de" class="${state.lang === 'de' ? 'active' : ''}" aria-pressed="${state.lang === 'de'}">DE</button></div>
      <button class="round v2-bell" data-v2="notif" aria-haspopup="dialog" aria-expanded="${nc.open}" title="${T('Notifications', 'Benachrichtigungen')}" aria-label="${T('Notifications', 'Benachrichtigungen')}${unreadN() ? ` (${unreadN()})` : ''}">${ico('bell')}${unreadN() ? `<b class="v2-badge">${unreadN() > 99 ? '99+' : unreadN()}</b>` : ''}</button>
      <button class="round" data-v2="theme" title="${isDark() ? T('Light mode', 'Heller Modus') : T('Dark mode', 'Dunkler Modus')}" aria-label="${isDark() ? T('Light mode', 'Heller Modus') : T('Dark mode', 'Dunkler Modus')}" aria-pressed="${isDark()}">${ico(isDark() ? 'sun' : 'moon')}</button>
      <button class="round" data-action="help" title="${T('Help', 'Hilfe')}" aria-label="${T('Help', 'Hilfe')}">${ico('help')}</button>
      <button class="round v2-avatar" data-action="account" title="${T('Account', 'Konto')}" aria-label="${T('Account', 'Konto')}">KC</button>
    </header>${!isDemo() && state.legacyDemo ? `<div class="banner">${T('Earlier dashboard campaigns and queued messages have unverified provenance and are archived, not sent or shown as evidence. Review and resend any needed messages.', 'Frühere Dashboard-Kampagnen und wartende Nachrichten haben ungeklärte Herkunft und sind archiviert; sie werden nicht gesendet oder als Belege angezeigt. Benötigte Nachrichten prüfen und erneut senden.')}${state.legacyDemo.outbox?.length ? `<ul>${state.legacyDemo.outbox.map(job=>`<li>${esc(job.body?.title)} · ${esc((job.body?.recipients || []).join(', '))}</li>`).join('')}</ul>` : ''}</div>` : ''}<main class="main" id="content"></main></div><aside class="v2-mode" aria-label="${T('Dashboard mode', 'Dashboard-Modus')}"><span class="v2-mode-label${isDemo() ? ' demo' : ''}">${isDemo() ? T('DEMO · Synthetic data', 'DEMO · Synthetische Daten') : T('PRODUCTION', 'PRODUKTION')}</span><button type="button" data-v2="mode-switch" aria-describedby="v2-mode-notice">${isDemo() ? T('Switch to production', 'Zur Produktion wechseln') : T('Switch to demo', 'Zur Demo wechseln')}</button><p id="v2-mode-notice" role="status" hidden></p></aside></div>`;
};

const prevRender = render;
render = function () {
  prevRender();
  document.body.classList.toggle('cc-live', state.page === 'live');
  const cur = navs.find(n => n[0] === state.page);
  document.title = `${cur ? T(cur[2], cur[3]) + ' · ' : ''}Plan B · KVB`;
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
    [T('Action', 'Aktion'), T('Open notifications', 'Benachrichtigungen öffnen'), 'bell', () => { nc.open = true; drawNc(); }],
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
document.addEventListener('click', e => { if (e.target.closest('[data-v2="notif"]')) { nc.open = !nc.open; drawNc(); if (nc.open) ncPanel.querySelector('button')?.focus(); } if (e.target.closest('[data-v2="palette"]')) openPalette(); if (e.target.closest('[data-v2="theme"]')) setTheme(isDark() ? 'light' : 'dark'); if (e.target.closest('[data-v2="mode-switch"]')) switchDashboardMode(); });

render();
})();
