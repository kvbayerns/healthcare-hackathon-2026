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
// App disruption format (apps/mobile http_disruption_service.dart): "Störung: Stromausfall – note" / "Störung behoben: Stromausfall".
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
  const r = await fetch(path, { method, headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status}`);
  return r.status === 204 ? null : r.json();
}
const clip = (s, n) => { s = String(s ?? '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// Called by crisis.js campaign(): kind = request | capacity | survey | message.
async function send(kind, rec, offices, target, extraNames = []) {
  if (!api.online || !rec) return;
  const survey = kind !== 'message';
  const body = {
    type: survey ? 'SURVEY' : 'INFO',
    title: clip(survey ? (rec.question || rec.body || rec.title) : rec.title, 120),
    body: clip(survey ? rec.place || rec.title : rec.body, 2000),
    options: survey ? OPTIONS[kind === 'request' ? 'request' : 'survey'] : [],
    recipients: [...new Set([...offices.map(o => nameByOffice.get(o.id) || o.name), ...extraNames])],
    target: target && { lat: target.lat, lon: target.lon, radiusKm: Math.min(500, Math.max(.1, target.radiusKm)), label: clip(target.label, 120) },
  };
  try {
    const res = await call('POST', '/api/kvb/messages', body);
    rec.remote = res.id; rec.remoteKind = kind; save();
    const app = body.recipients.filter(n => officeByName.has(n));
    CC.log(`${T('Delivered to the practice app', 'An die Praxis-App zugestellt')}: ${fmt(body.recipients.length)} ${T('practices', 'Praxen')}${app.length ? ` (${T('incl.', 'inkl.')} ${app.join(', ')})` : ''}`, '#1d6f78');
  } catch (e) {
    CC.log(T('Backend not reachable: sent in simulation only', 'Backend nicht erreichbar: nur simuliert gesendet'), '#d94246');
  }
  CC.refresh();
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
  const recs = [...state.requests, ...state.surveys].filter(r => r.remote && r.remoteKind !== 'message').slice(-15);
  for (const rec of recs) {
    const rep = await call('GET', `/api/kvb/messages/${encodeURIComponent(rec.remote)}/answers`);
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
async function poll() {
  if (api.busy || document.hidden) return;
  api.busy = true;
  try {
    const changed = (await pollStatuses()) | (await pollAnswers()) | (await pollNotes());
    if (!api.online) { api.online = true; document.body.dataset.backend = 'online'; }
    if (changed) { save(); state.page === 'live' ? CC.refresh() : !$('modal').open && render(); }
  } catch (e) {
    if (api.online) CC.log(T('Lost connection to the backend', 'Verbindung zum Backend verloren'), '#d94246');
    api.online = false; document.body.dataset.backend = 'offline';
  } finally { api.busy = false; }
}

window.CCAPI = { linkedNames: () => [...officeByName.keys()], send, sendDirect, markRead, poll: () => { api.busy = false; return poll(); }, inbox, appNames, officeOf: name => officeByName.get(name), isLinked: id => nameByOffice.has(id), nameFor: id => nameByOffice.get(id), get online() { return api.online; } };
if (location.protocol.startsWith('http')) { poll(); setInterval(poll, POLL_MS); }
})();
