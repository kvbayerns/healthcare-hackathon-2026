// CrisisConnect Praxis: iPhone web app for practices (contracts/mobile-api.md: POST /api/status, practice messages).
'use strict';

// ---------- State (local to this phone) ----------
const KEY = 'ccp-v1';
const S = (() => {
  const base = { name: '', username: '', token: '', lang: 'de', theme: 'auto', onboarded: false, history: [], queue: [], read: {}, answers: {}, pendingDisr: [], resolving: {} };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return base; }
})();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const ui = { tab: 'status', sheet: null, messages: [], notes: [], disruptions: [], box: 'inbox', filter: 'all', online: null, seen: null, lastSync: null, loginError: '', busy: false };
const t = (de, en) => S.lang === 'en' ? en : de;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
// Background refreshes must not re-render while the user types (it would drop focus and the keyboard).
const busyUI = () => ui.sheet || /^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName || '');

// ---------- Vocabulary ----------
const I = {
  check: '<path d="M5 12.5 10 17l9-10"/>', warn: '<path d="M12 4 2.5 20h19z M12 10v4.5 M12 17.2v.1"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z M10 20a2 2 0 0 0 4 0"/>', pulse: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5h-5v5H4z"/>', mail: '<rect x="3.5" y="6" width="17" height="12.5" rx="2.5"/><path d="m4 7.5 8 6 8-6"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>', siren: '<path d="M7 18v-5a5 5 0 0 1 10 0v5 M5 18h14v2.5H5z M12 3v2 M4.2 6.2l1.4 1.4 M19.8 6.2l-1.4 1.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', wifi: '<path d="M2.5 9a14 14 0 0 1 19 0 M5.5 12.3a9.5 9.5 0 0 1 13 0 M8.6 15.6a5 5 0 0 1 6.8 0 M12 19v.1"/>',
  share: '<path d="M12 3v12 M8 7l4-4 4 4 M5 12v7.5h14V12"/>', plus: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7 M8.5 12h7"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  chev: '<path d="m9 6 6 6-6 6"/>', water: '<path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z"/>', bolt: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
  phone: '<path d="M5 4h4l1.5 4.5-2.3 1.4a11 11 0 0 0 5.9 5.9l1.4-2.3L20 15v4a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
  storm: '<path d="M7 16a4.5 4.5 0 1 1 .8-8.9A6 6 0 0 1 19 9a3.5 3.5 0 0 1-1 7 M12.5 13l-2 4h3l-2 4"/>', fire: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-1.5 2.5-3 3-3 6-1-1-1.5-2-1.5-3C7 9.5 6 12 6 15a6 6 0 0 0 6 6z"/>',
  flask: '<path d="M9.5 3.5h5 M10 3.5v6L4.8 18a1.8 1.8 0 0 0 1.6 2.6h11.2a1.8 1.8 0 0 0 1.6-2.6L14 9.5v-6 M7.3 14.5h9.4"/>',
  send: '<path d="M21 3 10 14 M21 3l-7 18-4-7-7-4z"/>', lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  virus: '<circle cx="12" cy="12" r="5"/><path d="M12 3v4 M12 17v4 M3 12h4 M17 12h4 M5.6 5.6l2.8 2.8 M15.6 15.6l2.8 2.8 M5.6 18.4l2.8-2.8 M15.6 8.4l2.8-2.8"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z"/>',
  archive: '<rect x="3.5" y="4" width="17" height="4.5" rx="1.2"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5 M10 12.5h4"/>',
  people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5a6 6 0 0 1 12 0 M16 5.6a3 3 0 0 1 0 5.8 M18 13.5a5 5 0 0 1 3 4.5"/>', dots: '<path d="M6 12h.1 M12 12h.1 M18 12h.1"/>',
};
const ico = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const STATUS = {
  OPERATIONAL: { de: 'Geöffnet', en: 'Open', cls: 'ok', icon: 'check', subDe: 'Normaler Betrieb', subEn: 'Normal operation' },
  LIMITED: { de: 'Eingeschränkt', en: 'Limited', cls: 'warn', icon: 'warn', subDe: 'Teilweise arbeitsfähig', subEn: 'Partly operating' },
  CLOSED: { de: 'Geschlossen', en: 'Closed', cls: 'crit', icon: 'x', subDe: 'Nicht arbeitsfähig', subEn: 'Not operating' },
};
const sLabel = k => t(STATUS[k].de, STATUS[k].en);
const ANSWER_TO_STATUS = { 'Geöffnet': 'OPERATIONAL', 'Eingeschränkt': 'LIMITED', 'Geschlossen': 'CLOSED' };
// Same keys and labels as the dashboard (crisis.js TYPES) and the Flutter app (PR #12), so reports line up everywhere.
const CRISES = [['flood', 'Hochwasser', 'Flood', 'water'], ['power', 'Stromausfall', 'Power outage', 'bolt'], ['storm', 'Unwetter', 'Severe storm', 'storm'],
  ['fire', 'Waldbrand', 'Wildfire', 'fire'], ['epidemic', 'Epidemie', 'Epidemic', 'virus'], ['comms', 'Telefon-/Internetausfall', 'Phone / internet outage', 'phone'],
  ['chemical', 'Chemieunfall', 'Chemical accident', 'flask'], ['defence', 'Zivilschutz / Krieg', 'Civil defence / war', 'shield'], ['other', 'Sonstiges', 'Other', 'dots']];
const CHIPS = [['Stromausfall', 'Power cut'], ['Wasserschaden', 'Water damage'], ['Telefon/IT gestört', 'Phone/IT down'], ['Personal fehlt', 'Staff missing'], ['Nur Notfälle', 'Emergencies only']];
const ago = iso => {
  const m = Math.round((Date.now() - new Date(iso)) / 6e4);
  if (m < 1) return t('gerade eben', 'just now');
  if (m < 60) return t(`vor ${m} Min.`, `${m} min ago`);
  const h = Math.round(m / 60);
  return h < 24 ? t(`vor ${h} Std.`, `${h} h ago`) : new Date(iso).toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'de-DE');
};
const hhmm = iso => new Date(iso).toLocaleTimeString(S.lang === 'en' ? 'en-GB' : 'de-DE', { hour: '2-digit', minute: '2-digit' });

// ---------- API: the CrisisConnect backend (same origin, or via server.mjs). Login = KVB account, token per device. ----------
async function api(method, path, body) {
  const r = await fetch(path, { method, headers: { Accept: 'application/json', ...(S.token ? { Authorization: `Bearer ${S.token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && !path.startsWith('/auth/')) { signedOut(t('Sitzung abgelaufen oder Zugang von der KVB gesperrt. Bitte neu anmelden.', 'Session expired or access blocked by the KVB. Please sign in again.')); throw Object.assign(new Error('401'), { status: 401, silent: true }); }
  if (!r.ok) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; throw e; }
  const text = await r.text(); // 201/200 answers have an empty body: parsing it as JSON would turn a success into a failure
  return text ? JSON.parse(text) : null;
}

// Outbox: a report is only shown as delivered after the server accepted it (never "fake sent").
function signedOut(msg) {
  S.onboarded = false; S.token = ''; S.queue = []; save(); ui.loginError = msg || ''; ui.messages = []; ui.notes = []; ui.seen = null; closeSheet(); render();
}
let flushing = false; // one sender at a time: a tap, the timer and sync() could otherwise post the same item twice
async function flush() {
  if (flushing) return;
  flushing = true;
  try { await drain(); } finally { flushing = false; }
  if (!busyUI()) render();
}
async function drain() {
  while (S.queue.length) {
    const job = S.queue[0];
    try {
      if (job.type === 'status') await api('POST', '/api/status', job.body);
      else if (job.type === 'disruption') { await api('POST', '/api/practice/disruptions', { kind: job.kind, ...(job.note ? { note: job.note } : {}), clientId: job.clientId }); S.pendingDisr = S.pendingDisr.filter(d => d.clientId !== job.clientId); }
      else if (job.type === 'resolve') { await api('POST', `/api/practice/disruptions/${encodeURIComponent(job.id)}/resolve`); }
      else if (job.type === 'note') { const n = await api('POST', '/api/practice/notes', { text: job.text }); if (n) ui.notes = [n, ...ui.notes.filter(x => x.id !== n.id)]; }
      else await api('POST', `/api/practice/messages/${encodeURIComponent(job.id)}/answers`, { answer: job.answer });
      mark(job, 'delivered');
    } catch (e) {
      if (e.silent) return;
      if (e.status >= 400 && e.status < 500) { mark(job, 'failed'); toast(t('Meldung wurde abgelehnt. Bitte prüfen.', 'Report was rejected. Please check.')); }
      else { ui.online = false; break; } // offline or server down: keep it queued, retry later
    }
    S.queue.shift(); save();
  }
}
function mark(job, state) {
  if (job.entry && job.type !== 'status') { const h = S.history.find(x => x.id === job.entry); if (h) h.state = state; }
  if (job.type === 'resolve' && state === 'failed') delete S.resolving[job.id];
  if (job.type === 'disruption' && state === 'failed') S.pendingDisr = S.pendingDisr.filter(d => d.clientId !== job.clientId);
  if (job.type === 'note') { const n = (S.sentNotes || []).find(x => x.id === job.local); if (n) n.state = state; return; }
  if (job.type === 'status') { const h = S.history.find(x => x.id === job.entry); if (h) h.state = state; }
  else if (S.answers[job.id]) S.answers[job.id].state = state;
}

async function sync() {
  if (!S.onboarded || document.hidden) return;
  try {
    const [list, notes, disr] = await Promise.all([api('GET', '/api/practice/messages'), api('GET', '/api/practice/notes'), api('GET', '/api/practice/disruptions?state=all')]);
    ui.notes = notes; ui.disruptions = disr;
    for (const id of Object.keys(S.resolving)) if (!disr.some(d => d.id === id && !d.resolvedAt) && !S.queue.some(j => j.type === 'resolve' && j.id === id)) delete S.resolving[id];
    const ids = new Set(list.map(m => m.id));
    if (ui.seen) {
      const fresh = list.filter(m => !ui.seen.has(m.id));
      if (fresh.length) toast(`${ico('bell')} ${fresh.length === 1 ? t('Neue Nachricht der KVB', 'New message from the KVB') : t(`${fresh.length} neue Nachrichten der KVB`, `${fresh.length} new messages from the KVB`)}`, true);
    }
    ui.seen = ids; ui.messages = list; ui.online = true; ui.lastSync = new Date().toISOString();
    for (const m of list) if (m.answer && !S.answers[m.id]) S.answers[m.id] = { answer: m.answer, state: 'delivered' }; // answered on another device
    if (S.queue.length) await flush();
  } catch (e) { if (e.silent) return; ui.online = false; }
  if (ui.tab === 'messages') markRead();
  if (!busyUI()) render();
}
const unread = () => ui.messages.filter(m => !S.read[m.id]).length;
function markRead() { let n = 0; ui.messages.forEach(m => { if (!S.read[m.id]) { S.read[m.id] = 1; n++; } }); if (n) save(); }

function report(status, message) {
  const entry = { id: Date.now(), status, message: message || '', at: new Date().toISOString(), state: 'queued' };
  S.history.unshift(entry); S.history = S.history.slice(0, 30);
  S.queue.push({ type: 'status', entry: entry.id, body: { practiceName: S.name, status, ...(message ? { message: message.slice(0, 255) } : {}) } });
  save(); closeSheet(); render(); flush();
  toast(`${ico(STATUS[status].icon)} ${t('Status gemeldet', 'Status reported')}: ${sLabel(status)}`);
}
// Display-only translation of fixed KVB vocabulary; what is sent stays exactly the German wire value.
const OPTION_EN = { 'Geöffnet': 'Open', 'Eingeschränkt': 'Limited', 'Geschlossen': 'Closed', Ja: 'Yes', Nein: 'No', Unklar: 'Unsure' };
const optLabel = o => S.lang === 'en' ? OPTION_EN[o] || o : o;
function statusLine(msg) { // "Störung: Unwetter – Dach" / "Störung behoben: Unwetter. Weiter offen: Hochwasser"
  if (S.lang !== 'en' || !msg) return msg;
  const en = l => (CRISES.find(c => c[1] === l.trim()) || [])[2] || l;
  return msg.replace(/^Störung behoben: ([^.]+)(?:\. Weiter offen: (.+))?$/, (_, a, b) => `Disruption resolved: ${en(a)}${b ? `. Still open: ${b.split(', ').map(en).join(', ')}` : ''}`)
    .replace(/^Störung: ([^–]+?)( – .*)?$/, (_, a, b) => `Disruption: ${en(a)}${b || ''}`)
    .replace(/^Antwort auf KVB-Abfrage$/, 'Answer to KVB request');
}
const kindOf = k => CRISES.find(c => c[0] === k) || CRISES[CRISES.length - 1];
// Open disruptions = server's open ones (minus those being resolved) + reports still waiting in the outbox.
const openDisruptions = () => [
  ...S.pendingDisr.map(d => ({ ...d, id: d.clientId, pending: true })),
  ...ui.disruptions.filter(d => !d.resolvedAt && !S.resolving[d.id]),
];
function reportDisruption(kind, note) {
  const c = kindOf(kind), clientId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; // server de-duplicates retries by clientId
  const entry = { id: Date.now(), status: 'LIMITED', message: `Störung: ${c[1]}${note ? ` – ${note}` : ''}`, at: new Date().toISOString(), state: 'queued' };
  S.history.unshift(entry); S.history = S.history.slice(0, 30);
  S.pendingDisr.unshift({ clientId, kind, note: note || '', reportedAt: entry.at });
  S.queue.push({ type: 'disruption', entry: entry.id, kind, note: note || '', clientId });
  save(); closeSheet(); render(); flush();
  toast(`${ico('siren')} ${t('Störung gemeldet', 'Disruption reported')}: ${t(c[1], c[2])}`);
}
function resolveDisruption(id) {
  const pending = S.pendingDisr.find(d => d.clientId === id);
  if (pending) { // never reached the server: just drop it
    S.pendingDisr = S.pendingDisr.filter(d => d.clientId !== id);
    S.queue = S.queue.filter(j => !(j.type === 'disruption' && j.clientId === id)); save(); render(); return;
  }
  const d = ui.disruptions.find(x => x.id === id); if (!d) return;
  const remaining = openDisruptions().filter(x => x.id !== id), label = kindOf(d.kind)[1];
  const entry = { id: Date.now(), status: remaining.length ? 'LIMITED' : 'OPERATIONAL', message: remaining.length ? `Störung behoben: ${label}. Weiter offen: ${remaining.map(x => kindOf(x.kind)[1]).join(', ')}` : `Störung behoben: ${label}`, at: new Date().toISOString(), state: 'queued' };
  S.history.unshift(entry); S.history = S.history.slice(0, 30);
  S.resolving[id] = true;
  S.queue.push({ type: 'resolve', entry: entry.id, id }); // the server writes the status line, same rule as the team app
  save(); render(); flush();
  toast(`${ico('check')} ${t('Als behoben gemeldet', 'Reported as resolved')}: ${t(label, kindOf(d.kind)[2])}`);
}
function answer(id, value) {
  S.answers[id] = { answer: value, state: 'queued' };
  S.queue = S.queue.filter(j => !(j.type === 'answer' && j.id === id));
  S.queue.push({ type: 'answer', id, answer: value });
  const st = ANSWER_TO_STATUS[value];
  if (st) { S.history.unshift({ id: Date.now(), status: st, message: t('Antwort auf KVB-Abfrage', 'Answer to KVB request'), at: new Date().toISOString(), state: 'delivered', viaSurvey: true }); }
  save(); render(); flush();
}

// ---------- Views ----------
function render() {
  document.documentElement.lang = S.lang;
  document.documentElement.dataset.theme = S.theme;
  $('#app').innerHTML = S.onboarded ? shell() : onboarding();
  $('#app').insertAdjacentHTML('beforeend', ui.sheet ? sheet().replace(/class="(scrim|sheet)/g, ui.sheetNew ? 'class="enter $1' : 'class="$1') : '');
  ui.sheetNew = false;
}
function onboarding() {
  return `<section class="onboard">
    <img src="icons/icon-512.png" alt="" class="ob-icon" width="112" height="112">
    <h1>CrisisConnect<br><span>Praxis</span></h1>
    <p>${t('Melden Sie der KVB in Sekunden, ob Ihre Praxis arbeiten kann. Auch wenn die Praxis-IT ausfällt.', 'Tell the KVB in seconds whether your practice can operate, even when the practice IT is down.')}</p>
    <form class="ob-form" data-form="login" novalidate>
      ${ui.loginError ? `<p class="ob-err" role="alert">${ico('lock')} ${esc(ui.loginError)}</p>` : ''}
      <label>${t('Benutzername', 'Username')}<input name="username" required maxlength="40" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(ui.typedUser ?? S.username)}"></label>
      <label>${t('Passwort', 'Password')}<input name="password" type="password" required maxlength="200" autocomplete="current-password"></label>
      <button class="btn primary big" ${ui.busy ? 'disabled' : ''}>${ui.busy ? t('Anmelden…', 'Signing in…') : t('Anmelden', 'Sign in')}</button>
      <div class="seg" role="radiogroup">${[['de', 'Deutsch'], ['en', 'English']].map(([v, l]) => `<button type="button" role="radio" aria-checked="${S.lang === v}" class="${S.lang === v ? 'on' : ''}" data-a="lang" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="fine">${ico('lock')} ${t('Ihre Zugangsdaten erhalten Sie von der KVB. Ein Konto gilt für alle Geräte Ihrer Praxis. Keine Patientendaten.', 'Your login is provided by the KVB. One account covers all devices of your practice. No patient data.')}</p>
    </form></section>`;
}
function conn() {
  const q = S.queue.length;
  if (ui.online === false) return `<span class="pill off">${ico('wifi')} ${q ? t(`Offline · ${q} wartet`, `Offline · ${q} waiting`) : t('Offline', 'Offline')}</span>`;
  if (ui.online) return `<span class="pill on"><i></i> ${q ? t('Sende…', 'Sending…') : t('Mit KVB verbunden', 'Connected to KVB')}</span>`;
  return `<span class="pill">${t('Verbinde…', 'Connecting…')}</span>`;
}
function shell() {
  const n = unread();
  const tabs = [['status', 'home', t('Status', 'Status')], ['messages', 'mail', t('Nachrichten', 'Messages')], ['archive', 'archive', t('Archiv', 'Archive')], ['praxis', 'user', t('Praxis', 'Practice')]];
  const title = { status: S.name, messages: t('Nachrichten', 'Messages'), archive: t('Archiv', 'Archive'), praxis: t('Praxis', 'Practice') }[ui.tab];
  return `<header class="top"><div class="top-row">${conn()}<span class="date">${new Date().toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      <h1 class="large">${esc(title)}</h1></header>
    <div class="view" id="view">${{ status: statusView, messages: messagesView, archive: archiveView, praxis: praxisView }[ui.tab]()}</div>
    <nav class="tabbar" aria-label="${t('Navigation', 'Navigation')}">${tabs.map(([k, i, l]) => `<button class="${ui.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ico(i)}<span>${l}</span>${k === 'messages' && n ? `<b class="badge" aria-label="${n} ${t('ungelesen', 'unread')}">${n}</b>` : ''}</button>`).join('')}</nav>`;
}
function statusView() {
  const cur = S.history[0], st = cur ? STATUS[cur.status] : null;
  const stateLine = !cur ? t('Noch kein Status gemeldet', 'No status reported yet')
    : cur.state === 'queued' ? `${ico('clock')} ${t('Wartet auf Verbindung, noch nicht bei der KVB', 'Waiting for connection, not yet at the KVB')}`
    : cur.state === 'failed' ? t('Nicht übermittelt', 'Not delivered')
    : `${ico('check')} ${t('Bei der KVB', 'Received by the KVB')} · ${ago(cur.at)}`;
  const open = ui.messages.filter(m => m.type === 'SURVEY' && !S.answers[m.id]), od = openDisruptions();
  const infos = ui.messages.filter(m => m.type === 'INFO' && !S.read[m.id]).length;
  const hub = (k, icon, n, l, sub, cls = '') => `<button class="hub ${cls} ${n ? 'has' : ''}" data-a="hub" data-v="${k}">${ico(icon)}<b>${n}</b><span>${l}</span><small>${sub}</small></button>`;
  return `<div class="hubs">${hub('surveys', 'bell', open.length, t('Umfragen', 'Surveys'), open.length ? t('offen', 'open') : t('alles beantwortet', 'all answered'), 'teal')}${hub('messages', 'mail', infos, t('Nachrichten', 'Messages'), t('neu', 'new'))}${hub('disruptions', 'siren', od.length, t('Störungen', 'Disruptions'), od.length ? t('offen', 'open') : t('keine', 'none'), 'crit')}</div>
    ${open.length ? `<button class="callout" data-a="tab" data-v="messages">${ico('bell')}<span><b>${open.length === 1 ? t('Die KVB fragt nach Ihrem Status', 'The KVB is asking for your status') : t(`${open.length} offene Abfragen der KVB`, `${open.length} open KVB requests`)}</b><small>${esc(open[0].title)}</small></span>${ico('chev')}</button>` : ''}
    <section class="hero ${st ? st.cls : 'none'}">
      <div class="ring"><span>${ico(st ? st.icon : 'pulse')}</span></div>
      <div class="hero-t"><small>${t('Aktueller Status', 'Current status')}</small><b>${st ? sLabel(cur.status) : t('Unbekannt', 'Unknown')}</b><span class="${cur?.state || ''}">${stateLine}</span></div>
    </section>
    <h2 class="sec">${t('Status melden', 'Report status')}</h2>
    <div class="tiles">${Object.keys(STATUS).map(k => `<button class="tile ${STATUS[k].cls} ${cur?.status === k ? 'cur' : ''}" data-a="pick" data-v="${k}">${ico(STATUS[k].icon)}<b>${sLabel(k)}</b><small>${t(STATUS[k].subDe, STATUS[k].subEn)}</small></button>`).join('')}</div>
    <button class="crisis" data-a="crisis">${ico('siren')}<span><b>${t('Störung melden', 'Report a disruption')}</b><small>${t('Die KVB sieht Ihre Meldung sofort auf der Lagekarte', 'The KVB sees it on its crisis map immediately')}</small></span>${ico('chev')}</button>
    ${od.length ? `<h2 class="sec" id="disruptions">${t('Offene Störungen', 'Open disruptions')}</h2><div class="disr">${od.map(d => { const c = kindOf(d.kind); return `<article class="dis warn">${ico(c[3])}<div class="grow"><b>${t(c[1], c[2])}</b><small>${t('gemeldet', 'reported')} ${hhmm(d.reportedAt)}${d.note ? ` · ${esc(d.note)}` : ''}${d.pending ? ` · ${t('wartet auf Verbindung', 'waiting for connection')}` : ''}</small></div><button class="btn small ok" data-a="resolve" data-v="${esc(d.id)}">${ico('check')} ${t('Behoben', 'Resolved')}</button></article>`; }).join('')}</div>` : `<span id="disruptions"></span>`}
    ${S.history.length ? `<h2 class="sec">${t('Verlauf', 'History')}</h2><ol class="timeline">${S.history.slice(0, 8).map(h => `<li class="${STATUS[h.status].cls}"><i></i><div><b>${sLabel(h.status)}</b>${h.message ? `<span>${esc(statusLine(h.message))}</span>` : ''}</div><time>${hhmm(h.at)}<small>${h.state === 'queued' ? t('wartet', 'waiting') : h.state === 'failed' ? t('fehlgeschlagen', 'failed') : '✓'}</small></time></li>`).join('')}</ol>` : ''}`;
}
function messagesView() {
  const seg = `<div class="seg wide">${[['inbox', t('Posteingang', 'Inbox')], ['out', t('An die KVB', 'To the KVB')]].map(([v, l]) => `<button class="${ui.box === v ? 'on' : ''}" data-a="box" data-v="${v}" aria-pressed="${ui.box === v}">${l}</button>`).join('')}</div>`;
  return seg + (ui.box === 'out' ? outbox() : inbox());
}
function inbox() {
  if (!ui.messages.length) return `<div class="empty">${ico('mail')}<b>${t('Keine Nachrichten', 'No messages')}</b><span>${ui.online === false ? t('Keine Verbindung zur KVB. Neue Nachrichten erscheinen, sobald Sie wieder online sind.', 'No connection to the KVB. New messages appear once you are back online.') : t('Abfragen und Informationen der KVB erscheinen hier.', 'Requests and information from the KVB appear here.')}</span></div>`;
  const open = ui.messages.filter(m => m.type === 'SURVEY' && !S.answers[m.id]).length;
  const list = ui.messages.filter(m => ui.filter === 'all' || (ui.filter === 'open' ? m.type === 'SURVEY' && !S.answers[m.id] : !!S.answers[m.id]));
  return `<div class="filters">${[['all', t('Alle', 'All')], ['open', t(`Offen · ${open}`, `Open · ${open}`)], ['done', t('Beantwortet', 'Answered')]].map(([v, l]) => `<button class="chip ${ui.filter === v ? 'on' : ''}" data-a="filter" data-v="${v}" aria-pressed="${ui.filter === v}">${l}</button>`).join('')}</div>`
    + (list.length ? list.map(msgCard).join('') : `<div class="empty small">${ico('check')}<b>${ui.filter === 'open' ? t('Alles beantwortet', 'All answered') : t('Nichts hier', 'Nothing here')}</b></div>`);
}
function msgCard(m) {
  const a = S.answers[m.id], isSurvey = m.type === 'SURVEY';
  return `<article class="msg ${isSurvey ? 'survey' : 'info'} ${a ? 'done' : ''}">
      <header><span class="tag">${isSurvey ? t('Abfrage', 'Request') : t('Information', 'Information')}</span><time>${ago(m.sentAt)}</time></header>
      <h3>${esc(m.title)}</h3>${m.body ? `<p>${esc(m.body)}</p>` : ''}
      ${isSurvey ? `<div class="opts" role="group" aria-label="${t('Antworten', 'Answers')}">${(m.options || []).map(o => `<button class="opt ${a?.answer === o ? 'on' : ''} ${ANSWER_TO_STATUS[o] ? STATUS[ANSWER_TO_STATUS[o]].cls : ''}" data-a="answer" data-id="${esc(m.id)}" data-v="${esc(o)}" aria-pressed="${a?.answer === o}">${esc(optLabel(o))}</button>`).join('')}</div>
      <small class="ans">${!a ? t('Bitte antworten Sie, die KVB wartet auf Ihre Rückmeldung.', 'Please answer; the KVB is waiting for your reply.') : a.state === 'queued' ? `${ico('clock')} ${t('Wird gesendet, sobald Verbindung besteht', 'Sending once connected')}` : a.state === 'failed' ? t('Antwort abgelehnt', 'Answer rejected') : `${ico('check')} ${t('Antwort bei der KVB · tippen zum Ändern', 'Answer received · tap to change')}`}</small>` : ''}
    </article>`;
}
const TEMPLATES = [['Wir benötigen dringend Material (Verband, Medikamente).', 'We urgently need supplies (dressings, medication).'], ['Wir können zusätzliche Patienten übernehmen.', 'We can take additional patients.'], ['Bitte um Rückruf der KVB.', 'Please call us back.'], ['Notstrom läuft, Betrieb nur für Notfälle.', 'Running on backup power, emergencies only.']];
function outbox() {
  const pending = (S.sentNotes || []).filter(n => n.state !== 'delivered');
  const sent = [...pending.map(n => ({ text: n.text, sentAt: n.at, state: n.state })), ...ui.notes.map(n => ({ text: n.text, sentAt: n.sentAt, read: n.read, state: 'delivered' }))];
  return `<section class="compose card">
      <label for="noteOut" class="cm-l">${t('Nachricht an die KVB', 'Message to the KVB')}</label>
      <div class="chips left">${TEMPLATES.map(([de, en], i) => `<button type="button" class="chip" data-a="tpl" data-v="${i}">${esc(t(de, en).split(' ').slice(0, 3).join(' '))}…</button>`).join('')}</div>
      <textarea id="noteOut" maxlength="1000" rows="3" placeholder="${t('Was die KVB wissen sollte…', 'What the KVB should know…')}">${esc(ui.draftNote || '')}</textarea>
      <button class="btn primary big" data-a="sendNote">${ico('send')} ${t('An die KVB senden', 'Send to the KVB')}</button>
    </section>
    ${sent.length ? `<h2 class="sec">${t('Gesendet', 'Sent')}</h2><ol class="timeline">${sent.map(n => `<li class="note"><i></i><div><span class="ink">${esc(n.text)}</span></div><time>${hhmm(n.sentAt)}<small>${n.state === 'queued' ? t('wartet', 'waiting') : n.state === 'failed' ? t('fehlgeschlagen', 'failed') : n.read ? t('gelesen', 'read') : '✓'}</small></time></li>`).join('')}</ol>` : ''}`;
}
function archiveView() {
  const done = ui.disruptions.filter(d => d.resolvedAt), answered = ui.messages.filter(m => m.type === 'SURVEY' && S.answers[m.id]);
  if (!done.length && !answered.length) return `<div class="empty">${ico('archive')}<b>${t('Archiv ist leer', 'Archive is empty')}</b><span>${t('Behobene Störungen und beantwortete Umfragen erscheinen hier.', 'Resolved disruptions and answered surveys appear here.')}</span></div>`;
  return `${done.length ? `<h2 class="sec">${t('Behobene Störungen', 'Resolved disruptions')}</h2><ol class="timeline">${done.map(d => { const c = kindOf(d.kind); return `<li class="ok"><i></i><div><b>${t(c[1], c[2])}</b><span>${hhmm(d.reportedAt)} – ${hhmm(d.resolvedAt)}${d.resolvedBy === 'kvb' ? ` · ${t('von der KVB geschlossen', 'closed by the KVB')}` : ''}${d.note ? ` · ${esc(d.note)}` : ''}</span></div><time>${ago(d.resolvedAt)}<small>✓</small></time></li>`; }).join('')}</ol>` : ''}
    ${answered.length ? `<h2 class="sec">${t('Beantwortete Umfragen', 'Answered surveys')}</h2><ol class="timeline">${answered.map(m => `<li class="note"><i></i><div><b>${esc(m.title)}</b><span>${t('Ihre Antwort', 'Your answer')}: ${esc(optLabel(S.answers[m.id].answer))}</span></div><time>${ago(m.sentAt)}</time></li>`).join('')}</ol>` : ''}`;
}
function praxisView() {
  const base = location.origin;
  const links = [['geoeffnet', 'OPERATIONAL'], ['eingeschraenkt', 'LIMITED'], ['geschlossen', 'CLOSED']];
  return `<section class="card group">
      <div class="row"><span class="avatar">${esc((S.name.replace(/^Praxis\s*/i, '')[0] || 'P').toUpperCase())}</span><div class="grow"><b>${esc(S.name)}</b><small>${ico('lock')} ${t('Angemeldet als', 'Signed in as')} ${esc(S.username)}</small></div></div>
    </section>
    <h2 class="sec">${t('Darstellung', 'Appearance')}</h2>
    <section class="card group">
      <div class="row"><span class="grow">${t('Sprache', 'Language')}</span><div class="seg">${[['de', 'DE'], ['en', 'EN']].map(([v, l]) => `<button class="${S.lang === v ? 'on' : ''}" data-a="lang" data-v="${v}" aria-pressed="${S.lang === v}">${l}</button>`).join('')}</div></div>
      <div class="row"><span class="grow">${t('Erscheinungsbild', 'Theme')}</span><div class="seg">${[['auto', 'Auto'], ['light', t('Hell', 'Light')], ['dark', t('Dunkel', 'Dark')]].map(([v, l]) => `<button class="${S.theme === v ? 'on' : ''}" data-a="theme" data-v="${v}" aria-pressed="${S.theme === v}">${l}</button>`).join('')}</div></div>
    </section>
    <h2 class="sec">${t('Auf den Home-Bildschirm', 'Add to Home Screen')}</h2>
    <section class="card steps"><ol>
      <li>${ico('share')}<span>${t('In Safari auf <b>Teilen</b> tippen', 'In Safari, tap <b>Share</b>')}</span></li>
      <li>${ico('plus')}<span>${t('<b>Zum Home-Bildschirm</b> wählen', 'Choose <b>Add to Home Screen</b>')}</span></li>
      <li>${ico('check')}<span>${t('Die App startet wie eine echte App, ohne Browserleiste', 'It opens like a real app, without the browser bar')}</span></li></ol></section>
    <h2 class="sec">${t('Kurzbefehle & Siri', 'Shortcuts & Siri')}</h2>
    <section class="card group">${links.map(([slug, k]) => `<div class="row"><span class="dot ${STATUS[k].cls}"></span><span class="grow"><b>${sLabel(k)}</b><small class="mono">${esc(base)}/?melden=${slug}</small></span><button class="btn small" data-a="copy" data-v="${esc(base)}/?melden=${slug}">${t('Kopieren', 'Copy')}</button></div>`).join('')}
      <p class="fine">${t('In der Kurzbefehle-App: „URL öffnen“ mit diesem Link, Namen vergeben, z. B. „Praxis geschlossen“. Dann reicht: „Hey Siri, Praxis geschlossen“.', 'In the Shortcuts app: "Open URL" with this link and a name such as "Practice closed". Then just say: "Hey Siri, practice closed".')}</p></section>
    <h2 class="sec">${t('Info', 'About')}</h2>
    <section class="card group">
      <div class="row"><span class="grow">${t('Verbindung', 'Connection')}</span>${conn()}</div>
      <div class="row"><span class="grow">${t('Zuletzt synchronisiert', 'Last synced')}</span><small>${ui.lastSync ? hhmm(ui.lastSync) : '–'}</small></div>
      <p class="fine">${t('Demo der KVB-Krisenkommunikation. Keine Patientendaten. Ihr Status geht nur an die KVB, nicht an andere Praxen.', 'KVB crisis communication demo. No patient data. Your status goes only to the KVB, never to other practices.')}</p>
      <button class="btn danger" data-a="logout">${t('Abmelden', 'Sign out')}</button></section>`;
}

// ---------- Bottom sheets ----------
function sheet() {
  const s = ui.sheet;
  if (s.kind === 'status') {
    const st = STATUS[s.status];
    return `<div class="scrim" data-a="close"></div><section class="sheet ${st.cls}" role="dialog" aria-modal="true" aria-label="${sLabel(s.status)}">
      <span class="grab"></span><div class="sheet-ic">${ico(st.icon)}</div>
      <h2>${t(`„${st.de}“ an die KVB melden?`, `Report "${st.en}" to the KVB?`)}</h2>
      ${s.status === 'OPERATIONAL' ? '' : `<div class="chips">${CHIPS.map(([de, en]) => `<button type="button" class="chip ${s.chips.includes(de) ? 'on' : ''}" data-a="chip" data-v="${esc(de)}" aria-pressed="${s.chips.includes(de)}">${t(de, en)}</button>`).join('')}</div>`}
      <textarea id="note" maxlength="200" rows="2" placeholder="${t('Notiz für die KVB (optional)', 'Note for the KVB (optional)')}">${esc(s.note || '')}</textarea>
      <button class="btn primary big ${st.cls}" data-a="send">${t('Jetzt melden', 'Report now')}</button><button class="btn ghost" data-a="close">${t('Abbrechen', 'Cancel')}</button></section>`;
  }
  return `<div class="scrim" data-a="close"></div><section class="sheet crit" role="dialog" aria-modal="true" aria-label="${t('Störung melden', 'Report a disruption')}">
    <span class="grab"></span><h2>${t('Was ist passiert?', 'What happened?')}</h2>
    <div class="types">${CRISES.map(([k, de, en, i]) => `<button type="button" class="type ${s.type === k ? 'on' : ''}" data-a="ctype" data-v="${k}" aria-pressed="${s.type === k}">${ico(i)}<span>${t(de, en)}</span></button>`).join('')}</div>
    <textarea id="note" maxlength="200" rows="2" placeholder="${t('Was die KVB wissen sollte (optional)', 'What the KVB should know (optional)')}">${esc(s.note || '')}</textarea>
    <button class="btn primary big crit" data-a="sendCrisis" ${s.type ? '' : 'disabled'}>${ico('siren')} ${t('Störung an die KVB melden', 'Report disruption to the KVB')}</button><button class="btn ghost" data-a="close">${t('Abbrechen', 'Cancel')}</button></section>`;
}
function closeSheet() { ui.sheet = null; }
const keepNote = () => { const n = $('#note'); if (n && ui.sheet) ui.sheet.note = n.value; };

// ---------- Events ----------
let toastTimer;
function toast(html, strong) {
  const el = $('#toast'); el.innerHTML = html; el.className = strong ? 'strong' : ''; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const v = b.dataset.v; keepNote();
  const act = {
    tab: () => { ui.tab = v; if (v === 'messages') markRead(); scrollTo(0, 0); },
    box: () => { ui.box = v; }, filter: () => { ui.filter = v; },
    tpl: () => { const n = $('#noteOut'); const txt = t(...TEMPLATES[Number(v)]); ui.draftNote = n && n.value.trim() ? `${n.value.trim()} ${txt}` : txt; },
    sendNote: () => {
      const txt = ($('#noteOut')?.value || '').trim(); if (!txt) { toast(t('Bitte eine Nachricht eingeben.', 'Please enter a message.')); return; }
      const local = Date.now(); S.sentNotes = [{ id: local, text: txt.slice(0, 1000), at: new Date().toISOString(), state: 'queued' }, ...(S.sentNotes || [])].slice(0, 20);
      S.queue.push({ type: 'note', local, text: txt.slice(0, 1000) }); ui.draftNote = ''; save(); flush(); toast(`${ico('send')} ${t('An die KVB gesendet', 'Sent to the KVB')}`);
    },
    lang: () => { S.lang = v; save(); }, theme: () => { S.theme = v; save(); },
    pick: () => { ui.sheet = { kind: 'status', status: v, chips: [], note: '' }; ui.sheetNew = true; },
    crisis: () => { ui.sheet = { kind: 'crisis', type: null, note: '' }; ui.sheetNew = true; },
    chip: () => { const c = ui.sheet.chips; c.includes(v) ? c.splice(c.indexOf(v), 1) : c.push(v); },
    ctype: () => { ui.sheet.type = v; },
    close: closeSheet,
    send: () => { const s = ui.sheet; return report(s.status, [s.chips.join(', '), (s.note || '').trim()].filter(Boolean).join(' – ')); },
    sendCrisis: () => { const s = ui.sheet; return reportDisruption(s.type, (s.note || '').trim()); },
    resolve: () => { if (confirm(t('Störung als behoben melden?', 'Report this disruption as resolved?'))) resolveDisruption(v); },
    hub: () => { if (v === 'surveys') { ui.tab = 'messages'; ui.box = 'inbox'; ui.filter = 'open'; } else if (v === 'messages') { ui.tab = 'messages'; ui.box = 'inbox'; ui.filter = 'all'; markRead(); } else { document.getElementById('disruptions')?.scrollIntoView({ behavior: 'smooth' }); } },
    answer: () => answer(b.dataset.id, v),
    copy: async () => { try { await navigator.clipboard.writeText(v); toast(t('Link kopiert', 'Link copied')); } catch { prompt(t('Link kopieren:', 'Copy link:'), v); } },
    logout: async () => { if (confirm(t('Abmelden? Der Verlauf auf diesem Gerät wird gelöscht.', 'Sign out? The history on this device is cleared.'))) { await fetch('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${S.token}` } }).catch(() => {}); localStorage.removeItem(KEY); location.replace(location.pathname); } },
  }[b.dataset.a];
  if (!act) return;
  const r = act(); if (r instanceof Promise) await r;
  render();
});
document.addEventListener('submit', async e => {
  if (e.target.dataset.form !== 'login') return;
  e.preventDefault();
  const f = new FormData(e.target), username = String(f.get('username') || '').trim(), password = String(f.get('password') || '');
  if (!username || !password) { ui.loginError = t('Bitte Benutzername und Passwort eingeben.', 'Please enter username and password.'); return render(); }
  ui.typedUser = username; ui.busy = true; ui.loginError = ''; render();
  try {
    const r = await fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password, deviceName: `CrisisConnect Praxis · ${/iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Browser'}` }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 429 ? t('Zu viele Versuche. Bitte in einigen Minuten erneut versuchen.', 'Too many attempts. Please try again in a few minutes.') : r.status === 401 ? t('Benutzername oder Passwort falsch.', 'Wrong username or password.') : t('Anmeldung gerade nicht möglich.', 'Sign-in is not possible right now.'));
    if (S.username && S.username !== d.user.id) Object.assign(S, { history: [], answers: {}, read: {}, sentNotes: [], pendingDisr: [], resolving: {} }); // another practice on this phone
    Object.assign(S, { token: d.accessToken, username: d.user.id, name: d.user.displayName, onboarded: true }); save();
    ui.busy = false; render(); sync();
  } catch (err) { ui.busy = false; ui.loginError = err.message === 'Failed to fetch' ? t('Server nicht erreichbar.', 'Server not reachable.') : err.message; render(); }
});
document.addEventListener('input', e => { if (e.target.id === 'note' && ui.sheet) ui.sheet.note = e.target.value; if (e.target.id === 'noteOut') ui.draftNote = e.target.value; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) { closeSheet(); render(); } });
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });

// Deep links for iOS Shortcuts / Siri: /?melden=geschlossen opens the confirmation (never sends silently).
const deep = new URLSearchParams(location.search).get('melden');
const DEEP = { geoeffnet: 'OPERATIONAL', eingeschraenkt: 'LIMITED', geschlossen: 'CLOSED', krise: 'crisis', stoerung: 'crisis' };
if (S.onboarded && DEEP[deep]) ui.sheetNew = true, ui.sheet = DEEP[deep] === 'crisis' ? { kind: 'crisis', type: null, note: '' } : { kind: 'status', status: DEEP[deep], chips: [], note: '' };
if (deep) history.replaceState(null, '', location.pathname);

render();
// Session check on start: a token survives restarts (no automatic logout); 401 = signed out or blocked by the KVB.
if (S.token) fetch('/auth/me', { headers: { Authorization: `Bearer ${S.token}` } }).then(r => r.ok ? r.json() : Promise.reject(r.status))
  .then(d => { Object.assign(S, { username: d.id, name: d.displayName, onboarded: true }); save(); render(); sync(); })
  .catch(st => { if (st === 401) signedOut(t('Sitzung abgelaufen oder Zugang von der KVB gesperrt. Bitte neu anmelden.', 'Session expired or access blocked by the KVB. Please sign in again.')); });
else if (S.onboarded) signedOut(t('Bitte melden Sie sich mit Ihren KVB-Zugangsdaten an.', 'Please sign in with your KVB login.'));
setInterval(sync, 5000);
setInterval(() => { if (S.queue.length) flush(); }, 8000);
