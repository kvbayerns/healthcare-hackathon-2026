// Bridge between the dashboard and the Spring Boot backend (contracts/mobile-api.md).
// Sends campaigns to the practice app and folds real status reports and answers back into the dashboard.
// Dashboard state and operational API share the page origin; no simulation runs offline.
(() => {
'use strict';
// shortcut: app practices are pinned to a dataset location by name until the KVB register supplies addresses.
// Add more [name exactly as the app sends it, lon, lat] rows here; see contracts/mobile-api.md "Demo-Verknüpfung".
const DEMO_LINKS = [ // demo test logins (Plan B Praxis app accounts), one per city
  ['Praxis Dr. Huber', 12.0960, 49.0180], ['Praxis Dr. Müller', 11.5755, 48.1374], ['Praxis Dr. Schmidt', 13.4319, 48.5667],
  ['Praxis Dr. Weber', 12.1289, 47.8561], ['Praxis Dr. Fischer', 11.0775, 49.4527], ['Praxis Dr. Wagner', 9.9534, 49.7913]];
const POLL_MS = 4000;
const OPTIONS = { request: ['Geöffnet', 'Eingeschränkt', 'Geschlossen'], survey: ['Ja', 'Nein', 'Unklar'] };
const TO_STATUS = { 'Geöffnet': 'available', 'Eingeschränkt': 'available', 'Geschlossen': 'unavailable', OPERATIONAL: 'available', LIMITED: 'available', CLOSED: 'unavailable' };
const TO_SURVEY = { Ja: 'yes', Nein: 'no', Unklar: 'unaware' };

const officeByName = new Map(), nameByOffice = new Map();
for (const [name, lon, lat] of (BAVARIA.mode?.demo === true ? DEMO_LINKS : [])) {
  let best = 0, bd = Infinity;
  BAVARIA.offices.forEach((o, i) => { const d = (o[0] - lon) ** 2 + (o[1] - lat) ** 2; if (d < bd) { bd = d; best = i + 1; } });
  officeByName.set(name, best); nameByOffice.set(best, name);
}
const api = { online: false, busy: false };
// Persisted, so reports sent while the dashboard was closed still arrive; first run looks back 24 h.
const since = () => state.apiSince || (state.apiSince = new Date(Date.now() - 864e5).toISOString());
const localIso = iso => { const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const hhmm = iso => new Date(iso).toTimeString().slice(0, 5);
// App disruption format (mobil/app http_disruption_service.dart): "Störung: Stromausfall – note" / "Störung behoben: Stromausfall".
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
  return `${T('Accepted by backend for', 'Vom Backend angenommen für')}: ${fmt(n)} ${T('practices (app delivery not confirmed)', 'Praxen (App-Zustellung nicht bestätigt)')}`;
}
let flushing = false;
async function flushOutbox() {
  if (flushing || !outbox().length) return;
  flushing = true;
  try {
    while (outbox().length) {
      const job = outbox()[0];
      try {
        const res = await window.OperatorClient.createKvbMessage(job.body);
        const rec = [...state.requests, ...state.surveys, ...state.messages].find(r => r.id === job.recId);
        if (rec) { rec.remote = res.id; rec.remoteKind = job.kind; rec.remoteGone = false; rec.rejected = false; }
        CC.log(deliverText(job.body.recipients.length, job.body.recipients), '#1d6f78');
        if (job.queuedNotice) notify(T('Queued message accepted by backend.', 'Wartende Nachricht vom Backend angenommen.'));
      } catch (e) {
        if (e.status >= 400 && e.status < 500 && e.status !== 401) { // authorization can be renewed without discarding the job
          const rec = [...state.requests, ...state.surveys, ...state.messages].find(r => r.id === job.recId); if (rec) rec.rejected = true;
          CC.log(`${T('Message rejected by the backend', 'Nachricht vom Backend abgelehnt')} (${e.status}): ${job.body.title}`, '#d94246');
          notify(T('The backend rejected the message. Nothing was delivered.', 'Das Backend hat die Nachricht abgelehnt. Nichts zugestellt.'));
        } else { // unreachable or server error: keep it and retry on the next poll
          if (!job.queuedNotice) {
            job.queuedNotice = true;
            CC.log(T('Backend cannot accept message yet: queued for retry', 'Backend kann Nachricht noch nicht annehmen: wartet auf erneuten Versuch'), '#e0a100');
            notify(T('Message queued; the backend could not accept it yet.', 'Nachricht vorgemerkt; das Backend konnte sie noch nicht annehmen.'));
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
  if (!reportOffice(o, TO_STATUS[status], at)) return;
  state.overrides[o.id].limited = status === 'LIMITED' || status === 'Eingeschränkt';
  if (state.reports[0]) { state.reports[0].name = appName; state.reports[0].time = hhmm(at); }
  if (state.page === 'live') CC.flash([[CC.officeGeo(o), TO_STATUS[status] === 'available' ? CC.SCOL[0] : CC.SCOL[1]]]);
}

async function pollStatuses() {
  const rows = await window.OperatorClient.listStatus(since());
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

function idForAnswer(rec, name) { const id = officeByName.get(name); return id && rec.targets.includes(id) ? id : `name:${name}`; }
async function pollAnswers() {
  let changed = false;
  const recs = [...state.requests, ...state.surveys].filter(r => r.remote && r.remoteKind !== 'message' && !r.remoteGone);
  for (const rec of recs) {
    let rep;
    try { rep = await window.OperatorClient.getKvbMessageAnswers(rec.remote); }
    catch (e) {
      // The server no longer knows this message (e.g. database reset): skip it instead of taking the dashboard offline.
      if (e.status === 404) { rec.remoteGone = true; changed = true; continue; }
      throw e;
    }
    rec.remoteAnswers = rec.remoteAnswers || {};
    for (const a of rep.answers) {
      const previousTarget = idForAnswer(rec, a.practiceName);
      if (rec.remoteAnswers[a.practiceName] === a.answer && (!rec.targets.includes(previousTarget) || rec.responses[previousTarget] === (rec.remoteKind === 'request' ? TO_STATUS[a.answer] : TO_SURVEY[a.answer]))) continue;
      rec.remoteAnswers[a.practiceName] = a.answer; changed = true;
      CC.log(`${a.practiceName} ${T('answered', 'antwortet')}: ${a.answer} · ${rec.title}`, '#1d6f78');
      notifyKvb({ key: `a${rec.remote}:${a.practiceName}:${a.answer}@${a.answeredAt}`, kind: 'answer', name: a.practiceName, text: `${a.answer} · ${rec.title}`, at: a.answeredAt });
      const id = officeByName.get(a.practiceName), o = id && officeById(id);
      const value = rec.remoteKind === 'request' ? TO_STATUS[a.answer] : TO_SURVEY[a.answer];
      if (!value) continue;
      const target = idForAnswer(rec, a.practiceName);
      if (rec.targets.includes(target)) rec.responses[target] = value;
      if (o && rec.remoteKind === 'request') applyStatus(o, a.answer, a.practiceName, a.answeredAt);
    }
  }
  return changed;
}

async function pollNotes() {
  const since = state.notesSince || new Date(Date.now() - 864e5).toISOString();
  const rows = await window.OperatorClient.listKvbNotes(since);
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
    if (x.kind === 'note' && api.online) window.OperatorClient.markKvbNoteRead(x.remote).catch(() => {});
  }
  save(); window.dispatchEvent(new CustomEvent('cc-inbox'));
}
// Messages to practices without a map location (e.g. an app practice found in the notification area).
async function sendDirect(kind, text, names) {
  const survey = kind !== 'message';
  const res = await window.OperatorClient.createKvbMessage({ type: survey ? 'SURVEY' : 'INFO', title: clip(text.title, 120), body: clip(text.body, 2000),
    options: survey ? OPTIONS[kind === 'request' ? 'request' : 'survey'] : [], recipients: names });
  CC.log(`${T('Accepted by backend for', 'Vom Backend angenommen für')}: ${names.join(', ')} (${T('app delivery not confirmed', 'App-Zustellung nicht bestätigt')})`, '#1d6f78');
  return res;
}
// Server-stored disruptions (contracts: tag disruptions): link each proposal to its disruption so the KVB can close it (S3).
async function pollDisruptions() {
  const open = await window.OperatorClient.listKvbDisruptions();
  let changed = false;
  for (const p of CC.proposals()) {
    const d = open.find(x => x.practiceName === p.name && (!p.type || x.kind === p.type));
    const id = d ? d.id : null;
    if (p.disruptionId !== id) { p.disruptionId = id; changed = true; }
  }
  return changed;
}
async function closeDisruption(id) {
  await window.OperatorClient.resolveKvbDisruption(id);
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
    api.error = failed.map(e => e.message).join(' · ');
    if (failed.length) console.warn('[Plan B] some backend calls failed:', api.error);
    const online = failed.length === 0;
    if (api.online !== online || api.connectionError !== api.error) { api.online = online; api.connectionError = api.error; document.body.dataset.backend = online ? 'online' : 'offline'; window.dispatchEvent(new CustomEvent('cc-conn')); }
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
  backend: () => location.origin, error: () => api.error,
  linkedNames: () => [...officeByName.keys()], send, sendDirect, markRead, poll: () => { api.busy = false; return poll(); }, inbox, appNames, officeOf: name => officeByName.get(name), isLinked: id => nameByOffice.has(id), nameFor: id => nameByOffice.get(id), get online() { return api.online; } };
if (location.protocol.startsWith('http')) { poll(); setInterval(poll, POLL_MS); }
})();
