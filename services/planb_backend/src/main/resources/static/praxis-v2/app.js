// Praxis app v2: the team app's screens (docs/archive/mobile-snapshot/rebuild.md) as a web app.
// Backend (unchanged): /auth/login|me|logout, /api/practice/messages (+answers), /api/practice/disruptions (+resolve).
'use strict';
const KEY = 'ccp2-v1';
const S = Object.assign({ token: '', name: '', lang: 'de' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify({ token: S.token, name: S.name, lang: S.lang }));
const ui = { tab: 'current', stack: [], messages: null, disruptions: null, filter: 'all', kind: null, note: '', busy: false, loginError: '', dialog: null, error: '' };

// ---------- Texts (same wording as strings.dart) ----------
const t = (de, en) => S.lang === 'en' ? en : de;
const KINDS = [
  ['flood', 'Hochwasser', 'Flood', 'flood'], ['power', 'Stromausfall', 'Power outage', 'power'], ['storm', 'Unwetter', 'Severe storm', 'storm'],
  ['fire', 'Waldbrand', 'Wildfire', 'fire'], ['epidemic', 'Epidemie', 'Epidemic', 'virus'], ['comms', 'Telefon-/Internetausfall', 'Phone / internet outage', 'phoneoff'],
  ['chemical', 'Chemieunfall', 'Chemical accident', 'flask'], ['defence', 'Zivilschutz / Krieg', 'Civil defence / war', 'shield'], ['other', 'Sonstiges', 'Other', 'dots']];
const kind = k => KINDS.find(x => x[0] === k) || KINDS[8];
const kindName = k => t(kind(k)[1], kind(k)[2]);

// ---------- Icons (outline, Material-like) ----------
const P = {
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>',
  campaign: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M17 9.5a3.5 3.5 0 0 1 0 5M19.5 7l1.5-1.5M19.5 17l1.5 1.5M20 12h2"/>',
  warn: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.3h.01"/>',
  chev: '<path d="m9 6 6 6-6 6"/>', back: '<path d="M15 5l-7 7 7 7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  logout: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/>', homeF: '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" fill="currentColor"/>',
  archive: '<rect x="3.5" y="4" width="17" height="4" rx="1"/><path d="M5 8v11.5h14V8M10 12h4"/>',
  archiveF: '<rect x="3.5" y="4" width="17" height="4" rx="1" fill="currentColor"/><path d="M5 8v11.5h14V8z" fill="currentColor"/><path d="M10 12h4" stroke="#d6e3ff"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.7L16 9.5"/>', radio: '<circle cx="12" cy="12" r="8.5"/>',
  send: '<path d="M4 12 3 4l18 8-18 8z"/><path d="M4 12h8"/>', eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  flood: '<path d="M3 11 12 4l9 7M6 9.5V14M18 9.5V14M10 14v-3h4v3"/><path d="M2 17.5c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 21c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5"/>',
  power: '<path d="M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0zM12 16v5M3 3l18 18"/>',
  storm: '<path d="M7 15H6a4 4 0 0 1-.4-8A6 6 0 0 1 17 6.5a4 4 0 0 1 1 7.9"/><path d="m11 13-2 4h4l-2 4M16 15l-1 2"/>',
  fire: '<path d="M12 21c4 0 7-2.8 7-6.8 0-3.5-2.4-5.6-3.6-7.2-.4 2-1.4 3-2.4 3.3C13.3 7.5 12 5 9.5 3c.3 3-3.5 5.6-3.5 10.2C6 17.8 8.3 21 12 21z"/><path d="M12 21c-1.7 0-3-1.3-3-3 0-2 1.6-2.8 2.3-4.3.8 1.2 3.7 2.2 3.7 4.3 0 1.7-1.3 3-3 3z"/>',
  virus: '<circle cx="12" cy="12" r="5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5M4.9 4.9l3.5 3.5M15.6 15.6l3.5 3.5M4.9 19.1l3.5-3.5M15.6 8.4l3.5-3.5"/><circle cx="10.5" cy="11" r=".6" fill="currentColor"/><circle cx="13.5" cy="13" r=".6" fill="currentColor"/>',
  phoneoff: '<path d="M10.7 13.3c1 1 2.2 1.9 3.4 2.5l1.6-1.6a1 1 0 0 1 1-.3l3.3 1a1 1 0 0 1 .7 1v3a1.5 1.5 0 0 1-1.6 1.5A17 17 0 0 1 7.8 16M5.6 13.4A17 17 0 0 1 3 5.6 1.5 1.5 0 0 1 4.5 4h3a1 1 0 0 1 1 .7l1 3.3a1 1 0 0 1-.3 1L7.8 10.5M3 21 21 3"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 19a1.3 1.3 0 0 0 1.1 2h12.8a1.3 1.3 0 0 0 1.1-2L14 9V3M7 15h10"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.4 3 8.2 7 9.5 4-1.3 7-5.1 7-9.5V6z"/>',
  dots: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.dots}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hhmm = iso => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const dayTime = iso => { const d = new Date(iso); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}. ${hhmm(iso)}`; };
// Today: time only; earlier: date + time (like the team app's list rows).
const when = iso => new Date(iso).toDateString() === new Date().toDateString() ? hhmm(iso) : dayTime(iso);

// ---------- Backend ----------
class ApiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
async function api(method, path, body) {
  let r;
  try {
    r = await fetch(path, { method, headers: { Accept: 'application/json', ...(S.token ? { Authorization: `Bearer ${S.token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new ApiError(0, t('Server nicht erreichbar.', 'Server not reachable.')); }
  if (r.status === 401) { blocked(); throw new ApiError(401, t('Sitzung abgelaufen oder Zugang gesperrt.', 'Session expired or access blocked.')); }
  if (!r.ok) throw new ApiError(r.status, t(`Serverfehler (${r.status}) – bitte erneut versuchen.`, `Server error (${r.status}) – please try again.`));
  return r.status === 204 ? null : r.json().catch(() => null);
}
function blocked() {
  if (!S.token) return;
  S.token = ''; save();
  ui.loginError = t('Ihr Zugang ist nicht mehr gültig oder wurde von der KVB gesperrt. Bitte wenden Sie sich an die KVB.', 'Your access is no longer valid or was blocked by the KVB. Please contact the KVB.');
  Object.assign(ui, { stack: [], tab: 'current', messages: null, disruptions: null, dialog: null }); render();
}
let polling = false;
async function refresh() {
  if (!S.token || polling) return; polling = true;
  try {
    const [m, d] = await Promise.all([api('GET', '/api/practice/messages'), api('GET', '/api/practice/disruptions?state=all')]);
    ui.messages = m || []; ui.disruptions = d || []; ui.error = '';
  } catch (e) { if (e.status !== 401) ui.error = e.message; }
  finally { polling = false; if (S.token && !ui.dialog && !typing()) render(); }
}
const typing = () => document.activeElement && ['TEXTAREA', 'INPUT'].includes(document.activeElement.tagName);
setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 5000); // same 5 s as the team app
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });

const surveys = () => (ui.messages || []).filter(m => m.type === 'SURVEY' || (m.options || []).length);
const infos = () => (ui.messages || []).filter(m => !surveys().includes(m));
const needsAnswer = m => !m.answer && (m.options || []).length > 0;
const openDis = () => (ui.disruptions || []).filter(d => !d.resolvedAt);
const closedDis = () => (ui.disruptions || []).filter(d => d.resolvedAt);

// ---------- Screens ----------
const langBtn = () => `<button class="lang-btn" data-a="lang" aria-label="${t('Sprache: Englisch', 'Language: German')}">${ico('globe')}${S.lang === 'en' ? 'EN' : 'DE'}</button>`;
const subBar = title => `<header class="bar sub"><button class="icon-btn" data-a="back" aria-label="${t('Zurück', 'Back')}">${ico('back')}</button><h1>${esc(title)}</h1><span class="spacer"></span></header>`;
const loading = () => t('Wird geladen …', 'Loading …');

function login() {
  return `<section class="login">
    <div class="top">${langBtn()}</div>
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1>${t('Statusmeldung', 'Status report')}</h1>
    <p>${t('Bitte melden Sie sich an.', 'Please sign in.')}</p>
    ${ui.loginError ? `<div class="err" role="alert">${esc(ui.loginError)}</div>` : ''}
    <form data-form="login" novalidate>
      <div class="input"><label for="u">${t('Benutzername', 'Username')}</label><input id="u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
      <div class="input" style="margin-top:12px"><label for="p">${t('Passwort', 'Password')}</label><input id="p" name="password" type="password" autocomplete="current-password" required>
        <button type="button" class="icon-btn" data-a="peek" aria-label="${t('Passwort anzeigen', 'Show password')}">${ico('eye')}</button></div>
      <button class="btn primary" style="margin-top:20px" ${ui.busy ? 'disabled' : ''}>${ui.busy ? loading() : t('Anmelden', 'Sign in')}</button>
    </form></section>`;
}

function tileItems(items, max = 2) {
  const shown = items.slice(0, max), hidden = items.length - shown.length;
  return shown.map(i => `<div class="item ${i.strong ? 'strong' : ''}">${i.icon ? ico(i.icon) : ''}<span>${esc(i.text)}</span>${i.time ? `<time>${when(i.time)}</time>` : ''}</div>`).join('')
    + (hidden > 0 ? `<div class="more">${t(`+ ${hidden} weitere`, `+ ${hidden} more`)}</div>` : '');
}
function tile({ icon, title, badge = 0, hi = false, grow = false, empty, items, max, action }) {
  return `<button class="tile ${hi ? 'hi' : ''} ${grow ? 'grow' : ''}" data-a="${action}">
    <div class="tile-head">${ico(icon)}<b>${title}</b>${badge ? `<span class="badge" aria-label="${badge}">${badge}</span>` : ''}<svg class="ico chev" viewBox="0 0 24 24" aria-hidden="true">${P.chev}</svg></div>
    ${ui.messages === null ? `<div class="empty">${loading()}</div>` : items.length ? tileItems(items, max) : `<div class="empty">${empty}</div>`}</button>`;
}
function home() {
  const sv = surveys(), open = sv.filter(needsAnswer).length, od = openDis();
  return `<header class="bar"><h1>${esc(S.name)}</h1>${langBtn()}<button class="icon-btn" data-a="logout" aria-label="${t('Abmelden', 'Sign out')}">${ico('logout')}</button></header>
  ${ui.tab === 'current' ? `<section class="page home">
    ${ui.error ? `<div class="err" role="alert">${esc(ui.error)}</div>` : ''}
    ${tile({ icon: 'help', title: t('Umfragen der KVB', 'KVB surveys'), badge: open, hi: open > 0, action: 'surveys', empty: t('Keine Umfragen.', 'No surveys.'),
      items: [...sv].sort((a, b) => needsAnswer(b) - needsAnswer(a)).map(m => ({ text: m.title, time: m.sentAt, strong: needsAnswer(m), icon: needsAnswer(m) ? 'radio' : 'checkCircle' })) })}
    ${tile({ icon: 'campaign', title: t('Meldungen der KVB', 'KVB messages'), grow: true, max: 6, action: 'messages', empty: t('Keine Meldungen.', 'No messages.'),
      items: infos().map(m => ({ text: m.title, time: m.sentAt })) })}
    ${tile({ icon: 'warn', title: t('Störungen', 'Disruptions'), badge: od.length, action: 'disruptions', empty: t('Keine offenen Störungen.', 'No open disruptions.'),
      items: od.map(d => ({ icon: kind(d.kind)[3], text: d.note ? `${kindName(d.kind)} – ${d.note}` : kindName(d.kind), time: d.reportedAt })) })}
    <button class="btn red" data-a="report">${ico('warn')}${t('Störung melden', 'Report disruption')}</button>
  </section>` : archive()}
  <nav class="nav" aria-label="${t('Bereiche', 'Sections')}"><div class="nav-in">
    <button data-a="tab" data-v="current" ${ui.tab === 'current' ? 'aria-current="page"' : ''}><i>${ico(ui.tab === 'current' ? 'homeF' : 'home')}</i>${t('Aktuell', 'Current')}</button>
    <button data-a="tab" data-v="archive" ${ui.tab === 'archive' ? 'aria-current="page"' : ''}><i>${ico(ui.tab === 'archive' ? 'archiveF' : 'archive')}</i>${t('Archiv', 'Archive')}</button>
  </div></nav>`;
}

function messageCard(m) {
  const survey = surveys().includes(m), need = needsAnswer(m);
  return `<article class="card ${need ? 'hi' : ''}">
    <div class="card-head">${ico(survey ? 'help' : 'campaign')}${survey ? t('Abfrage', 'Survey') : t('Information', 'Information')}<time>${when(m.sentAt)}</time></div>
    <h2>${esc(m.title)}</h2>${m.body ? `<p>${esc(m.body)}</p>` : ''}
    ${need ? `<div class="options">${m.options.map(o => `<button class="btn primary" data-a="answer" data-id="${esc(m.id)}" data-v="${esc(o)}" ${ui.busy ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>`
      : m.answer ? `<div class="answered">${ico('checkCircle')}${esc(t(`Ihre Antwort: ${m.answer}`, `Your answer: ${m.answer}`))}</div>` : ''}</article>`;
}
function messagesScreen(survey) {
  const list = survey ? [...surveys()].sort((a, b) => needsAnswer(b) - needsAnswer(a)) : infos();
  return `${subBar(survey ? t('Umfragen der KVB', 'KVB surveys') : t('Meldungen der KVB', 'KVB messages'))}
  <section class="page">${ui.messages === null ? `<p class="empty-center">${loading()}</p>` : list.length ? list.map(messageCard).join('')
    : `<p class="empty-center">${survey ? t('Keine Umfragen.', 'No surveys.') : t('Keine Meldungen.', 'No messages.')}</p>`}</section>`;
}

function disruptionsScreen() {
  const od = openDis();
  return `${subBar(t('Störungen', 'Disruptions'))}<section class="page">
    ${od.length ? od.map(d => `<article class="dis">${ico(kind(d.kind)[3])}<div><b>${esc(kindName(d.kind))}</b><small>${t('gemeldet', 'reported')} ${hhmm(d.reportedAt)}${d.note ? ` · ${esc(d.note)}` : ''}</small></div>
      <button class="btn-out" data-a="resolve" data-id="${esc(d.id)}">${ico('check')}${t('Behoben', 'Resolved')}</button></article>`).join('')
      : `<p class="empty-center">${ui.disruptions === null ? loading() : t('Keine offenen Störungen.', 'No open disruptions.')}</p>`}
    <div class="bottom"><button class="btn red" data-a="report">${ico('warn')}${t('Störung melden', 'Report disruption')}</button></div></section>`;
}

function reportScreen() {
  return `${subBar(t('Störung melden', 'Report disruption'))}<section class="page">
    <p class="q">${t('Was ist das Problem?', 'What is the problem?')}</p>
    <div class="grid" role="radiogroup">${KINDS.map(k => `<button class="kind" role="radio" aria-checked="${ui.kind === k[0]}" aria-pressed="${ui.kind === k[0]}" data-a="kind" data-v="${k[0]}">${ico(k[3])}<span>${t(k[1], k[2])}</span></button>`).join('')}</div>
    <div class="field"><textarea id="note" maxlength="200" placeholder="${t('Hinweis für die KVB (optional)', 'Note for the KVB (optional)')}" aria-label="${t('Hinweis für die KVB (optional)', 'Note for the KVB (optional)')}">${esc(ui.note)}</textarea>
      <div class="helper"><span>${t('Keine Patientendaten eingeben', 'Do not enter patient data')}</span><span id="count">${ui.note.length}/200</span></div></div>
    <div class="bottom"><button class="btn primary" data-a="send" ${!ui.kind || ui.busy ? 'disabled' : ''}>${ico('send')}${ui.busy ? t('Wird gesendet …', 'Sending …') : t('An die KVB senden', 'Send to the KVB')}</button></div></section>`;
}

function archive() {
  const F = [['all', t('Alle', 'All')], ['messages', t('Meldungen der KVB', 'KVB messages')], ['surveys', t('Umfragen der KVB', 'KVB surveys')], ['disruptions', t('Störungen', 'Disruptions')]];
  const f = ui.filter, rows = [];
  if (f === 'all' || f === 'messages') infos().forEach(m => rows.push({ at: m.sentAt, icon: 'campaign', title: m.title, sub: m.body || '', meta: `${t('Meldung der KVB', 'KVB message')} · ${dayTime(m.sentAt)}` }));
  if (f === 'all' || f === 'surveys') surveys().filter(m => m.answer).forEach(m => rows.push({ at: m.sentAt, icon: 'checkCircle', title: m.title, sub: t(`Ihre Antwort: ${m.answer}`, `Your answer: ${m.answer}`), meta: `${t('Umfrage beantwortet', 'Survey answered')} · ${dayTime(m.sentAt)}` }));
  if (f === 'all' || f === 'disruptions') closedDis().forEach(d => rows.push({ at: d.resolvedAt, icon: kind(d.kind)[3], title: kindName(d.kind),
    sub: `${t(`gemeldet ${hhmm(d.reportedAt)}, behoben ${hhmm(d.resolvedAt)}`, `reported ${hhmm(d.reportedAt)}, resolved ${hhmm(d.resolvedAt)}`)}${d.note ? ` · ${d.note}` : ''}`,
    meta: `${t('Störung behoben', 'Disruption resolved')} · ${dayTime(d.resolvedAt)}` }));
  rows.sort((a, b) => new Date(b.at) - new Date(a.at));
  return `<div class="chips" role="group" aria-label="Filter">${F.map(([k, l]) => `<button class="chip" data-a="filter" data-v="${k}" aria-pressed="${f === k}">${f === k ? ico('check') : ''}${l}</button>`).join('')}</div>
    <section class="page home" style="padding:0">${ui.messages === null ? `<p class="empty-center">${loading()}</p>` : rows.length
      ? `<ul class="alist">${rows.map(r => `<li>${ico(r.icon)}<div><b>${esc(r.title)}</b>${r.sub ? `<span>${esc(r.sub)}</span>` : ''}<small>${esc(r.meta)}</small></div></li>`).join('')}</ul>`
      : `<p class="empty-center">${t('Noch keine Einträge im Archiv.', 'No entries in the archive yet.')}</p>`}</section>`;
}

function dialog() {
  const d = ui.dialog; if (!d) return '';
  return `<div class="scrim" data-a="cancel"><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dt">
    <h2 id="dt">${esc(t(`„${d.label}“ behoben?`, `“${d.label}” resolved?`))}</h2>
    <p>${t('Die KVB sieht danach, dass diese Störung nicht mehr besteht.', 'The KVB will see that this disruption no longer exists.')}</p>
    <div class="actions"><button class="btn text" data-a="cancel">${t('Abbrechen', 'Cancel')}</button><button class="btn primary small" data-a="confirm" ${ui.busy ? 'disabled' : ''}>${t('Ja, behoben', 'Yes, resolved')}</button></div></div></div>`;
}

function render() {
  document.documentElement.lang = S.lang;
  const screen = ui.stack[ui.stack.length - 1];
  document.body.classList.toggle('sub', !!screen || !S.token); // no bottom nav: notices sit above the bottom button
  const html = !S.token ? login() : screen === 'surveys' ? messagesScreen(true) : screen === 'messages' ? messagesScreen(false)
    : screen === 'disruptions' ? disruptionsScreen() : screen === 'report' ? reportScreen() : home();
  document.getElementById('app').innerHTML = html + dialog();
}

let toastTimer;
function toast(text) {
  const el = document.getElementById('toast'); el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 4000);
}
function go(screen) { ui.stack.push(screen); render(); scrollTo(0, 0); }
function back() { ui.stack.pop(); render(); }

// ---------- Actions ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, v = b.dataset.v;
  if (a === 'cancel' && e.target !== b) return; // clicks inside the dialog card
  switch (a) {
    case 'lang': S.lang = S.lang === 'de' ? 'en' : 'de'; save(); render(); break;
    case 'peek': { const p = document.getElementById('p'); p.type = p.type === 'password' ? 'text' : 'password'; break; }
    case 'tab': ui.tab = v; render(); break;
    case 'filter': ui.filter = v; render(); break;
    case 'back': back(); break;
    case 'surveys': case 'messages': case 'disruptions': go(a); break;
    case 'report': ui.kind = null; ui.note = ''; go('report'); break;
    case 'kind': ui.kind = v; render(); break;
    case 'logout':
      api('POST', '/auth/logout').catch(() => {});
      S.token = ''; save(); Object.assign(ui, { stack: [], tab: 'current', messages: null, disruptions: null, loginError: '' }); render(); break;
    case 'answer': {
      ui.busy = true; render();
      try { await api('POST', `/api/practice/messages/${encodeURIComponent(b.dataset.id)}/answers`, { answer: v }); toast(t(`Antwort „${v}“ an die KVB gesendet.`, `Answer “${v}” sent to the KVB.`)); await refresh(); }
      catch (err) { toast(err.message); }
      finally { ui.busy = false; render(); }
      break;
    }
    case 'send': {
      if (!ui.kind) return;
      ui.busy = true; render();
      const k = ui.kind, note = ui.note.trim();
      try {
        await api('POST', '/api/practice/disruptions', { kind: k, ...(note ? { note } : {}), clientId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` });
        ui.stack = []; ui.tab = 'current'; toast(t(`Störung „${kindName(k)}“ an die KVB gemeldet.`, `Disruption “${kindName(k)}” reported to the KVB.`)); await refresh();
      } catch (err) { toast(err.status ? err.message : t('Meldung konnte nicht gesendet werden.', 'Report could not be sent.')); }
      finally { ui.busy = false; render(); }
      break;
    }
    case 'resolve': { const d = openDis().find(x => x.id === b.dataset.id); if (d) { ui.dialog = { id: d.id, label: kindName(d.kind) }; render(); document.querySelector('[data-a=confirm]')?.focus(); } break; }
    case 'cancel': ui.dialog = null; render(); break;
    case 'confirm': {
      const d = ui.dialog; ui.busy = true; render();
      try { await api('POST', `/api/practice/disruptions/${encodeURIComponent(d.id)}/resolve`); ui.dialog = null; toast(t(`„${d.label}“ als behoben gemeldet.`, `“${d.label}” reported as resolved.`)); await refresh(); }
      catch (err) { ui.dialog = null; toast(err.message); }
      finally { ui.busy = false; render(); }
      break;
    }
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.dialog) { ui.dialog = null; render(); } });
document.addEventListener('input', e => {
  if (e.target.id !== 'note') return;
  ui.note = e.target.value; document.getElementById('count').textContent = `${ui.note.length}/200`;
});
document.addEventListener('submit', async e => {
  if (e.target.dataset.form !== 'login') return;
  e.preventDefault();
  const f = e.target, username = f.username.value.trim(), password = f.password.value;
  if (!username) { ui.loginError = t('Bitte Benutzername eingeben.', 'Please enter your username.'); return render(); }
  if (!password) { ui.loginError = t('Bitte Passwort eingeben.', 'Please enter your password.'); return render(); }
  ui.busy = true; ui.loginError = ''; render();
  try {
    const r = await fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password, deviceName: 'Praxis-App v2' }) });
    if (r.status === 401 || r.status === 403) throw new Error(t('Benutzername oder Passwort ist falsch.', 'Username or password is incorrect.'));
    if (r.status === 429) throw new Error(t('Zu viele Versuche. Bitte in 5 Minuten erneut versuchen.', 'Too many attempts. Please try again in 5 minutes.'));
    if (!r.ok) throw new Error(t(`Der Anmeldeserver antwortet mit Fehler ${r.status}.`, `The login server answered with error ${r.status}.`));
    const d = await r.json();
    Object.assign(S, { token: d.accessToken, name: d.user.displayName }); save();
    refresh();
  } catch (err) { ui.loginError = err instanceof TypeError ? t('Anmeldeserver nicht erreichbar. Bitte Netzwerk prüfen.', 'Login server not reachable. Please check the network.') : err.message; }
  finally { ui.busy = false; render(); }
});

// Start: a saved token stays valid until logout or a KVB block.
render();
if (S.token) api('GET', '/auth/me').then(u => { if (u) { S.name = u.displayName; save(); } refresh(); }).catch(() => render());
