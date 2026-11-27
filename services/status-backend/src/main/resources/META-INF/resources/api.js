// Bridge between the dashboard and the Quarkus backend (contracts/mobile-api.md).
// Sends campaigns to the practice app and folds real status reports and answers back into the dashboard.
// Without a backend (e.g. the page opened as a file) the dashboard keeps running as a simulation.
(() => {
'use strict';
// shortcut: app practices are pinned to a dataset location by name until the KVB register supplies addresses.
// Add more [name exactly as the app sends it, lon, lat] rows here; see contracts/mobile-api.md "Demo-Verknüpfung".
const DEMO_LINKS = [ // demo test logins (CrisisConnect Praxis app accounts), one per city
  ['Praxis Dr. Huber', 12.0960, 49.0180], ['Praxis Dr. Müller', 11.5755, 48.1374], ['Praxis Dr. Schmidt', 13.4319, 48.5667],
  ['Praxis Dr. Weber', 12.1289, 47.8561], ['Praxis Dr. Fischer', 11.0775, 49.4527], ['Praxis Dr. Wagner', 9.9534, 49.7913]];
const POLL_MS = 4000;
// Backend address. Empty = the server this page came from. Set it with ?api=<host> or the connection badge,
// so the dashboard also works when the backend runs on another machine. Same shorthand as the Flutter app:
// "10.39.0.210" → "http://10.39.0.210:8080".
function normalizeApi(input) {
  let t = String(input || '').trim(); if (!t) return '';
  const scheme = /^https?:\/\//.test(t); if (!scheme) t = `http://${t}`;
  try { const u = new URL(t); if (!scheme && !u.port) u.port = '8080'; return u.origin; } catch { return null; }
}
const fromUrl = new URLSearchParams(location.search).get('api');
if (fromUrl !== null) { const n = normalizeApi(fromUrl); if (n !== null) localStorage.setItem('cc-api', n); history.replaceState(null, '', location.pathname + location.hash); }
const API = localStorage.getItem('cc-api') || '';
const OPTIONS = { request: ['Geöffnet', 'Eingeschränkt', 'Geschlossen'], survey: ['Ja', 'Nein', 'Unklar'] };
const TO_STATUS = { 'Geöffnet': 'available', 'Eingeschränkt': 'available', 'Geschlossen': 'unavailable', OPERATIONAL: 'available', LIMITED: 'available', CLOSED: 'unavailable' };
const TO_SURVEY = { Ja: 'yes', Nein: 'no', Unklar: 'unaware' };

const officeByName = new Map(), nameByOffice = new Map();
for (const [name, lon, lat] of DEMO_LINKS) {
  let best = 0, bd = Infinity;
  BAVARIA.offices.forEach((o, i) => { const d = (o[0] - lon) ** 2 + (o[1] - lat) ** 2; if (d < bd) { bd = d; best = i + 1; } });
  officeByName.set(name, best); nameByOffice.set(best, name);
}
const api = { online: false, busy: false };
// Persisted, so reports sent while the dashboard was closed still arrive; first run looks back 24 h.
const since = () => state.apiSince || (state.apiSince = new Date(Date.now() - 864e5).toISOString());
const localIso = iso => { const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const hhmm = iso => new Date(iso).toTimeString().slice(0, 5);
// App disruption format (CrisisConnect-App/apps/mobile http_disruption_service.dart): "Störung: Stromausfall – note" / "Störung behoben: Stromausfall".
function disruption(msg) {
  const m = /^Störung( behoben)?: ([^–.]+?)(?:\.|\s+–\s+|$)(.*)$/s.exec(msg || '');
  return m ? { resolved: !!m[1], type: CC.typeByLabel(m[2].trim()) || 'other', label: m[2].trim(), note: m[3].trim() } : null;
}
// Keys combine id + timestamp: the dev backend restarts with an empty database and reuses ids.
const inbox = () => state.ccInbox || (state.ccInbox = []);
const appNames = () => state.ccAppNames || (state.ccAppNames = []);
function notifyKvb(item) {
  if (inbox().some(x => x.key === item.key)) return;
  inbox().unshift({ ...item, read: false }); state.ccInbox = inbox().slice(0, 200);
  if (!appNames().includes(item.name)) appNames().push(item.name);
  window.dispatchEvent(new CustomEvent('cc-inbox'));
}

async function call(method, path, body) {
  const r = await fetch(API + path, { method, headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  if (!r.ok) throw Object.assign(new Error(`${method} ${path} → ${r.status}`), { status: r.status }); // has a status = server reachable
  return r.status === 204 ? null : r.json();
}
const clip = (s, n) => { s = String(s ?? '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// Called by crisis.js campaign(): kind = request | capacity | survey | message.
// Outbox: a message is never dropped because the backend was unreachable for a moment (or the first poll had not run yet).
// It is kept in state and resent on every poll until the server accepts (2xx) or rejects (4xx) it.
const outbox = () => state.ccOutbox || (state.ccOutbox = []);
async function send(kind, rec, offices, target, extraNames = []) {
  if (!rec) return;
  const survey = kind !== 'message';
  const body = {
    type: survey ? 'SURVEY' : 'INFO',
    title: clip(survey ? (rec.question || rec.body || rec.title) : rec.title, 120),
    body: clip(survey ? rec.place || rec.title : rec.body, 2000),
    options: survey ? OPTIONS[kind === 'request' ? 'request' : 'survey'] : [],
    recipients: [...new Set([...offices.map(o => nameByOffice.get(o.id) || o.name), ...extraNames])],
    target: target && { lat: target.lat, lon: target.lon, radiusKm: Math.min(500, Math.max(.1, target.radiusKm)), label: clip(target.label, 120) },
  };
  outbox().push({ key: `o${Date.now()}${Math.random().toString(36).slice(2, 6)}`, recId: rec.id, kind, body, at: new Date().toISOString() });
  save();
  await flushOutbox();
}
function deliverText(n, names) {
  const app = names.filter(x => officeByName.has(x) || appNamesSafe().includes(x));
  return `${T('Delivered to the practice app', 'An die Praxis-App zugestellt')}: ${fmt(n)} ${T('practices', 'Praxen')}${app.length ? ` (${T('incl.', 'inkl.')} ${app.slice(0, 4).join(', ')}${app.length > 4 ? ' …' : ''})` : ''}`;
}
const appNamesSafe = () => state.ccAppNames || [];
let flushing = false;
async function flushOutbox() {
  if (flushing || !outbox().length) return;
  flushing = true;
  try {
    while (outbox().length) {
      const job = outbox()[0];
      try {
        const res = await call('POST', '/api/kvb/messages', job.body);
        const rec = [...state.requests, ...state.surveys, ...state.messages].find(r => r.id === job.recId);
        if (rec) { rec.remote = res.id; rec.remoteKind = job.kind; rec.remoteGone = false; }
        CC.log(deliverText(job.body.recipients.length, job.body.recipients), '#1d6f78');
        if (job.queuedNotice) notify(T('Queued message delivered to the apps.', 'Wartende Nachricht an die Apps zugestellt.'));
      } catch (e) {
        if (e.status >= 400 && e.status < 500) { // the server answered "no": retrying would not help
          CC.log(`${T('Message rejected by the backend', 'Nachricht vom Backend abgelehnt')} (${e.status}): ${job.body.title}`, '#d94246');
          notify(T('The backend rejected the message. Nothing was delivered.', 'Das Backend hat die Nachricht abgelehnt. Nichts zugestellt.'));
        } else { // unreachable or server error: keep it and retry on the next poll
          if (!job.queuedNotice) {
            job.queuedNotice = true;
            CC.log(T('Backend not reachable: message queued, it will be sent automatically', 'Backend nicht erreichbar: Nachricht wartet und wird automatisch gesendet'), '#e0a100');
            notify(T('Backend offline: message queued and sent automatically when the connection is back.', 'Backend offline: Nachricht wartet und wird automatisch gesendet, sobald die Verbindung steht.'));
          }
          save();
          break;
        }
      }
      outbox().shift(); save();
    }
  } finally { flushing = false; CC.refresh(); window.dispatchEvent(new CustomEvent('cc-conn')); }
}

function applyStatus(o, status, appName, at) {
  reportOffice(o, TO_STATUS[status]);
  state.overrides[o.id].limited = status === 'LIMITED' || status === 'Eingeschränkt';
  if (state.reports[0]) { state.reports[0].name = appName; state.reports[0].time = hhmm(at); }
  if (state.page === 'live') CC.flash([[CC.officeGeo(o), TO_STATUS[status] === 'available' ? CC.SCOL[0] : CC.SCOL[1]]]);
}

async function pollStatuses() {
  const rows = await call('GET', `/api/status?since=${encodeURIComponent(since())}`);
  let changed = false;
  for (const r of rows.slice().reverse()) { // oldest first
    if (r.updatedAt > since()) state.apiSince = r.updatedAt;
    if (!TO_STATUS[r.status]) continue;
    const id = officeByName.get(r.practiceName), o = id && officeById(id);
    CC.log(`${r.practiceName} (App): ${r.status}${r.message ? ` – ${r.message}` : ''}`, r.status === 'CLOSED' ? '#d94246' : r.status === 'LIMITED' ? '#e0a100' : '#24952b');
    notifyKvb({ key: `s${r.id}@${r.updatedAt}`, kind: 'status', name: r.practiceName, status: r.status, text: r.message || '', at: r.updatedAt });
    if (o) {
      applyStatus(o, r.status, r.practiceName, r.updatedAt);
      // A disruption becomes a proposal; only KVB staff turn it into an incident.
      const list = CC.proposals(), d = disruption(r.message), i = list.findIndex(p => p.office === id && (!d || p.type === d.type));
      if (i >= 0) list.splice(i, 1); // a newer report, or "Störung behoben", replaces the open proposal
      if (r.status !== 'OPERATIONAL' && !d?.resolved) list.unshift({ name: r.practiceName, office: id, status: r.status, type: d?.type, message: clip(d ? d.note : r.message, 140), time: localIso(r.updatedAt) });
    } else {
      state.reports.unshift({ name: r.practiceName, status: TO_STATUS[r.status], time: hhmm(r.updatedAt) });
    }
    state.updated = hhmm(r.updatedAt); changed = true;
  }
  return changed;
}

async function pollAnswers() {
  let changed = false;
  const recs = [...state.requests, ...state.surveys].filter(r => r.remote && r.remoteKind !== 'message' && !r.remoteGone).slice(-15);
  for (const rec of recs) {
    let rep;
    try { rep = await call('GET', `/api/kvb/messages/${encodeURIComponent(rec.remote)}/answers`); }
    catch (e) {
      // The server no longer knows this message (e.g. database reset): skip it instead of taking the dashboard offline.
      if (e.status === 404) { rec.remoteGone = true; changed = true; continue; }
      throw e;
    }
    rec.remoteAnswers = rec.remoteAnswers || {};
    for (const a of rep.answers) {
      if (rec.remoteAnswers[a.practiceName] === a.answer) continue;
      rec.remoteAnswers[a.practiceName] = a.answer; changed = true;
      CC.log(`${a.practiceName} ${T('answered', 'antwortet')}: ${a.answer} · ${rec.title}`, '#1d6f78');
      notifyKvb({ key: `a${rec.remote}:${a.practiceName}:${a.answer}@${a.answeredAt}`, kind: 'answer', name: a.practiceName, text: `${a.answer} · ${rec.title}`, at: a.answeredAt });
      const id = officeByName.get(a.practiceName), o = id && officeById(id);
      if (!o) continue;
      const docs = new Set(CC.doctorsOf(id).map(d => d.id));
      const value = rec.remoteKind === 'request' ? TO_STATUS[a.answer] : TO_SURVEY[a.answer];
      if (!value) continue;
      rec.targets.filter(t => docs.has(t)).forEach(t => { rec.responses[t] = value; });
      if (rec.remoteKind === 'request') applyStatus(o, a.answer, a.practiceName, a.answeredAt);
    }
  }
  return changed;
}

async function pollNotes() {
  const since = state.notesSince || new Date(Date.now() - 864e5).toISOString();
  const rows = await call('GET', `/api/kvb/notes?since=${encodeURIComponent(since)}`);
  for (const n of rows.slice().reverse()) {
    if (n.sentAt > (state.notesSince || '')) state.notesSince = n.sentAt;
    notifyKvb({ key: `n${n.id}@${n.sentAt}`, kind: 'note', remote: n.id, name: n.practiceName, text: n.text, at: n.sentAt });
    CC.log(`${n.practiceName} → KVB: ${n.text}`, '#1d6f78');
  }
  return rows.length > 0;
}
async function markRead(keys) {
  for (const x of inbox().filter(i => keys.includes(i.key) && !i.read)) {
    x.read = true;
    if (x.kind === 'note' && api.online) call('POST', `/api/kvb/notes/${encodeURIComponent(x.remote)}/read`).catch(() => {});
  }
  save(); window.dispatchEvent(new CustomEvent('cc-inbox'));
}
// Messages to practices without a map location (e.g. an app practice found in the notification area).
async function sendDirect(kind, text, names) {
  const survey = kind !== 'message';
  const res = await call('POST', '/api/kvb/messages', { type: survey ? 'SURVEY' : 'INFO', title: clip(text.title, 120), body: clip(text.body, 2000),
    options: survey ? OPTIONS[kind === 'request' ? 'request' : 'survey'] : [], recipients: names });
  CC.log(`${T('Delivered to the practice app', 'An die Praxis-App zugestellt')}: ${names.join(', ')}`, '#1d6f78');
  return res;
}
// Server-stored disruptions (contracts: tag disruptions): link each proposal to its disruption so the KVB can close it (S3).
async function pollDisruptions() {
  const open = await call('GET', '/api/kvb/disruptions?state=open');
  let changed = false;
  for (const p of CC.proposals()) {
    const d = open.find(x => x.practiceName === p.name && (!p.type || x.kind === p.type));
    const id = d ? d.id : null;
    if (p.disruptionId !== id) { p.disruptionId = id; changed = true; }
  }
  return changed;
}
async function closeDisruption(id) {
  await call('POST', `/api/kvb/disruptions/${encodeURIComponent(id)}/resolve`);
  const list = CC.proposals(), i = list.findIndex(p => p.disruptionId === id);
  if (i >= 0) list.splice(i, 1);
  CC.log(T('Disruption closed by the KVB', 'Störung durch die KVB geschlossen'), '#24952b');
  save(); CC.refresh();
}
async function poll() {
  if (api.busy || document.hidden) return;
  api.busy = true;
  try {
    // Each part on its own: one failing call must not hide the others or flip the whole dashboard to "offline".
    const parts = await Promise.allSettled([pollStatuses(), pollAnswers(), pollNotes(), pollDisruptions()]);
    const failed = parts.filter(p => p.status === 'rejected').map(p => p.reason);
    const unreachable = failed.length === parts.length && failed.every(e => !e.status); // no HTTP answer at all
    if (unreachable) throw failed[0];
    api.error = failed.map(e => e.message).join(' · ');
    if (failed.length) console.warn('[CrisisConnect] some backend calls failed:', api.error);
    if (!api.online) { api.online = true; document.body.dataset.backend = 'online'; window.dispatchEvent(new CustomEvent('cc-conn')); }
    flushOutbox();
    if (parts.some(p => p.value)) { save(); state.page === 'live' ? CC.refresh() : !$('modal').open && render(); }
  } catch (e) {
    if (api.online) CC.log(T('Lost connection to the backend', 'Verbindung zum Backend verloren'), '#d94246');
    api.online = false; api.error = e.message; document.body.dataset.backend = 'offline'; window.dispatchEvent(new CustomEvent('cc-conn'));
  } finally { api.busy = false; }
}

window.CCAPI = {
  queued: () => outbox().length,
  closeDisruption,
  backend: () => API || location.origin, error: () => api.error,
  setBackend(input) { const n = normalizeApi(input); if (n === null) return false; n && n !== location.origin ? localStorage.setItem('cc-api', n) : localStorage.removeItem('cc-api'); location.reload(); return true; },
  linkedNames: () => [...officeByName.keys()], send, sendDirect, markRead, poll: () => { api.busy = false; return poll(); }, inbox, appNames, officeOf: name => officeByName.get(name), isLinked: id => nameByOffice.has(id), nameFor: id => nameByOffice.get(id), get online() { return api.online; } };
if (location.protocol.startsWith('http')) { poll(); setInterval(poll, POLL_MS); }
})();
