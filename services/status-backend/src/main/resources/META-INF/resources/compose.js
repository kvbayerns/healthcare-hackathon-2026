// "Send message / status request" composer. Recipients by distance around one or more centres (cities,
// incidents, app practices), by region, or hand-picked practices; live preview of who is in range.
// Replaces app.js compose()/newSurvey().
(() => {
'use strict';
const KINDS = [['request', 'Status request', 'Statusabfrage'], ['capacity', 'Capacity', 'Kapazität'], ['message', 'Information', 'Information'], ['survey', 'Survey', 'Umfrage']];
const MODES = [['distance', 'By distance', 'Nach Entfernung'], ['region', 'By region', 'Nach Region'], ['practices', 'Practices', 'Einzelne Praxen']];
const ST = ['available', 'unavailable', 'unknown'];
const P = BAVARIA.proj, proj = (lon, lat) => [P.ox + (lon - P.lon0) * P.kx * P.s, P.oy + (P.lat1 - lat) * P.s];
const PX_PER_KM = P.s / 111.2;
let f = { kind: 'request', mode: 'distance', centres: [], r: 5, watch: true, region: 'all', spec: 'all', picked: [], q: '' };

function centres() {
  const out = [];
  CC.incidents().filter(i => i.active).forEach(i => out.push([`inc:${i.id}`, `${T('Incident', 'Lage')}: ${i.name}`, i.lon, i.lat, i]));
  BAVARIA.offices.forEach((o, i) => { const n = window.CCAPI?.nameFor(i + 1); if (n) out.push([`app:${i + 1}`, `${T('App practice', 'App-Praxis')}: ${n}`, o[0], o[1]]); });
  BAVARIA.cities.forEach((c, i) => out.push([`city:${i}`, c[0], c[1], c[2]]));
  return out;
}
const centreOf = key => centres().find(c => c[0] === key);
const short = c => c[4] ? c[4].name : c[1].replace(/^[^:]+: /, '');
const hasSpec = o => f.spec === 'all' || CC.doctorsOf(o.id).some(d => d.specialty === Number(f.spec));
const pname = o => window.CCAPI?.nameFor(o.id) || o.name; // app practices show the name they log in with

// Picked practices: dataset offices (with a location) or app practices known only by name (no location).
const pickKey = p => p.id ? `o${p.id}` : `n${p.name}`;
function pickedSplit() {
  const offices = [], names = [];
  for (const p of f.picked) { if (p.id) { const o = officeById(p.id); if (o) offices.push(o); } else names.push(p.name); }
  return { offices, names };
}
function search(q) {
  q = q.trim().toLowerCase(); if (q.length < 2) return [];
  const have = new Set(f.picked.map(pickKey)), out = [];
  for (const name of window.CCAPI?.appNames() || []) {
    const id = window.CCAPI.officeOf(name), r = id ? { id, name, app: true, district: cells[officeById(id).cell].name } : { name, app: true };
    if (name.toLowerCase().includes(q) && !have.has(pickKey(r))) out.push(r);
  }
  for (const o of allOffices()) {
    if (out.length >= 12) break;
    const c = cells[o.cell];
    if (`${pname(o)} ${c.name}`.toLowerCase().includes(q) && !have.has(`o${o.id}`) && !out.some(x => x.id === o.id)) out.push({ id: o.id, name: pname(o), district: c.name, app: !!window.CCAPI?.isLinked(o.id) });
  }
  return out.slice(0, 12);
}

function audience() {
  if (f.mode === 'region') {
    const offices = allOffices().filter(o => (f.region === 'all' || grp(o) === Number(f.region)) && hasSpec(o));
    return { offices, names: [], label: nameGroup(f.region === 'all' ? 'all' : Number(f.region)) };
  }
  if (f.mode === 'practices') {
    const { offices, names } = pickedSplit();
    return { offices, names, label: f.picked.length === 1 ? f.picked[0].name : T(`${f.picked.length} selected practices`, `${f.picked.length} ausgewählte Praxen`) };
  }
  const cs = f.centres.map(centreOf).filter(Boolean), inside = [], watch = [];
  if (cs.length) for (const o of allOffices()) {
    if (!hasSpec(o)) continue;
    const g = CC.officeGeo(o), d = Math.min(...cs.map(c => CC.km([c[2], c[3]], g)));
    if (d <= f.r) inside.push(o); else if (d <= f.r + CC.WATCH_KM) watch.push(o);
  }
  const lbl = `${cs.map(short).join(', ')} · ${String(f.r).replace('.', state.lang === 'de' ? ',' : '.')} km`;
  return { offices: f.watch ? inside.concat(watch) : inside, names: [], inside, watch, cs, inc: cs.length === 1 ? cs[0][4] : null, label: lbl,
    // The API stores one centre; with several, the frozen recipient list is what counts.
    target: cs.length === 1 ? { lat: cs[0][3], lon: cs[0][2], radiusKm: f.r + (f.watch ? CC.WATCH_KM : 0), label: lbl } : null };
}

function miniMap(a) {
  const pts = [];
  if (f.mode === 'distance') a.cs.forEach(c => { const [x, y] = proj(c[2], c[3]); pts.push([x, y, (f.r + CC.WATCH_KM) * PX_PER_KM]); });
  if (f.mode === 'practices') a.offices.forEach(o => { const [x, y] = proj(...CC.officeGeo(o)); pts.push([x, y, 6]); });
  let vb = [0, 0, 593, 629];
  if (pts.length) {
    const x0 = Math.min(...pts.map(p => p[0] - p[2])), x1 = Math.max(...pts.map(p => p[0] + p[2])), y0 = Math.min(...pts.map(p => p[1] - p[2])), y1 = Math.max(...pts.map(p => p[1] + p[2]));
    const size = Math.max(36, x1 - x0, y1 - y0) * 1.35;
    vb = [(x0 + x1) / 2 - size / 2, (y0 + y1) / 2 - size / 2, size, size];
  }
  const u = vb[2] / 120; // constant on-screen size at any zoom
  const rings = f.mode !== 'distance' ? '' : a.cs.map(c => { const [x, y] = proj(c[2], c[3]); return `<circle cx="${x}" cy="${y}" r="${(f.r + CC.WATCH_KM) * PX_PER_KM}" class="cm-watch"/><circle cx="${x}" cy="${y}" r="${f.r * PX_PER_KM}" class="cm-ring"/><circle cx="${x}" cy="${y}" r="${(u * 1.7).toFixed(2)}" class="cm-centre"/>`; }).join('');
  const dots = a.offices.slice(0, 1500).map(o => { const [x, y] = proj(...CC.officeGeo(o)); return `<circle class="cm-dot" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(f.mode === 'practices' ? u * 1.8 : u).toFixed(2)}" fill="${CC.SCOL[ST.indexOf(effective(o))]}"/>`; }).join('');
  const hi = f.mode === 'region' && f.region !== 'all' ? Number(f.region) : null;
  return `<svg class="cm-map" viewBox="${vb.join(' ')}" role="img" aria-label="${T('Preview map of recipients', 'Vorschaukarte der Empfänger')}">${cells.map(c => `<path d="${c.path}" class="${hi !== null && c.group === hi ? 'cm-hi' : ''}"/>`).join('')}${rings}${dots}</svg>`;
}

function preview() {
  const a = audience(), s = CC.areaStats(a.offices), n = a.offices.length + a.names.length, no = a.offices.length;
  $('cmPreview').innerHTML = `${miniMap(a)}<div class="cm-stats">
    <div class="cm-big"><b>${fmt(n)}</b><span>${T('practices', 'Praxen')}${no ? ` · ${fmt(s.doctors)} ${T('doctors', 'Ärzte')}` : ''}</span></div>
    ${f.mode === 'distance' ? `<div class="cc-zones"><span><i class="cc-zone in"></i><b>${fmt(a.inside.length)}</b> ${T('inside', 'im Radius')}</span><span><i class="cc-zone watch"></i><b>${fmt(a.watch.length)}</b> +${CC.WATCH_KM} km${f.watch ? '' : ` (${T('excluded', 'ausgeschlossen')})`}</span>${a.cs.length > 1 ? `<span>${fmt(a.cs.length)} ${T('centres', 'Mittelpunkte')}</span>` : ''}</div>` : ''}
    ${no ? `<div class="cc-stack">${ST.map((k, i) => `<i style="width:${s[k] / no * 100}%;background:${CC.SCOL[i]}"></i>`).join('')}</div>
    <div class="cm-legend">${ST.map((k, i) => `<span><i class="dot" style="background:${CC.SCOL[i]}"></i>${label(k)} <b>${pct(s[k], no)}%</b> (${fmt(s[k])})</span>`).join('')}</div>` : ''}
    ${appReach(a)}</div>`;
  const btn = $('cmSend'), one = a.names[0] || (no && pname(a.offices[0]));
  btn.disabled = !n;
  btn.textContent = !n ? (f.mode === 'practices' ? T('Pick at least one practice', 'Mindestens eine Praxis wählen') : T('No practices in range', 'Keine Praxen im Bereich'))
    : n === 1 ? T(`Send to ${one}`, `An ${one} senden`) : T(`Send to ${fmt(n)} practices`, `An ${fmt(n)} Praxen senden`);
}

// Which app practices (phones) this send reaches, so a test never silently misses a device.
function appReach(a) {
  const all = [...new Set([...(window.CCAPI?.linkedNames() || []), ...(window.CCAPI?.appNames() || [])])];
  if (!all.length) return '';
  const hit = new Set([...a.names, ...a.offices.map(o => window.CCAPI?.nameFor(o.id)).filter(Boolean)]);
  const yes = all.filter(n => hit.has(n)), no = all.filter(n => !hit.has(n));
  return `<div class="cm-reach"><span class="cm-l">${T('Phones with the app', 'Smartphones mit App')}</span>
    ${yes.length ? `<p class="cm-app">${T('Receives it', 'Erhält es')}: ${yes.map(esc).join(', ')}</p>` : ''}
    ${no.length ? `<p class="cm-miss">${T('Not reached', 'Nicht erreicht')}: ${no.map(esc).join(', ')} <button type="button" class="link" data-cm="addApps">${T('Add all app practices', 'Alle App-Praxen hinzufügen')}</button></p>` : ''}</div>`;
}
function pickerHtml() {
  const res = search(f.q);
  return `<div class="cm-picked">${f.picked.map(p => `<span class="cm-chip">${p.app ? '<b>App</b> ' : ''}${esc(p.name)}<button type="button" data-cm="unpick" data-v="${esc(pickKey(p))}" aria-label="${T('Remove', 'Entfernen')} ${esc(p.name)}">×</button></span>`).join('') || `<span class="tiny muted">${T('No practice selected yet', 'Noch keine Praxis gewählt')}</span>`}</div>
    <label>${T('Find practice', 'Praxis suchen')}<input name="q" value="${esc(f.q)}" placeholder="${T('Name, city or district…', 'Name, Ort oder Landkreis…')}" autocomplete="off"></label>
    ${resultsHtml(res)}`;
}
const resultsHtml = res => `<div class="cm-results" id="cmResults">${res.map((r, i) => `<button type="button" data-cm="pick" data-v="${i}">${r.app ? '<b class="cm-app-tag">App</b>' : ''}<span class="grow">${esc(r.name)}</span><span class="tiny muted">${esc(r.district || T('no map location', 'ohne Kartenstandort'))}</span><i aria-hidden="true">+</i></button>`).join('') || (f.q.trim().length >= 2 ? `<span class="tiny muted">${T('No match', 'Kein Treffer')}</span>` : `<span class="tiny muted">${T('Type at least 2 letters. App practices appear first.', 'Mindestens 2 Buchstaben. App-Praxen erscheinen zuerst.')}</span>`)}</div>`;
function centresHtml() {
  return `<div class="cm-picked">${f.centres.map(k => { const c = centreOf(k); return c ? `<span class="cm-chip">${esc(short(c))}<button type="button" data-cm="uncentre" data-v="${esc(k)}" aria-label="${T('Remove', 'Entfernen')} ${esc(short(c))}">×</button></span>` : ''; }).join('') || `<span class="tiny muted">${T('Add one or more centres', 'Einen oder mehrere Mittelpunkte hinzufügen')}</span>`}</div>
    <label>${T('Add centre (city, incident, app practice)', 'Mittelpunkt hinzufügen (Stadt, Lage, App-Praxis)')}<select class="select" name="addCentre"><option value="">${T('Choose…', 'Wählen…')}</option>${centres().filter(c => !f.centres.includes(c[0])).map(c => `<option value="${esc(c[0])}">${esc(c[1])}</option>`).join('')}</select></label>`;
}

const defaults = kind => ({
  request: [T('Can you work?', 'Können Sie arbeiten?'), T('Is your practice able to operate right now?', 'Ist Ihre Praxis aktuell arbeitsfähig?')],
  capacity: [T('Extra patients', 'Zusätzliche Patienten'), T('Can you take additional patients from the affected area?', 'Können Sie zusätzliche Patienten aus dem betroffenen Gebiet aufnehmen?')],
  message: [T('Information from the KVB', 'Information der KVB'), T('Please report your practice status in the app and follow the instructions of the local authorities.', 'Bitte melden Sie Ihren Praxisstatus in der App und folgen Sie den Anweisungen der örtlichen Behörden.')],
  survey: [T('Survey', 'Umfrage'), T('Are you affected by the current incident?', 'Sind Sie von der aktuellen Lage betroffen?')],
}[kind]);

function open(kind, keep) {
  f.centres = f.centres.filter(centreOf);
  if (!f.centres.length) { const inc = CC.incidents().find(i => i.active); f.centres = [inc ? `inc:${inc.id}` : centres()[0][0]]; if (inc && !f.touchedR) f.r = Math.min(50, inc.r); }
  f.kind = kind;
  const [title, text] = keep || defaults(kind);
  const seg = (name, val, opts) => `<div class="seg cm-seg" role="radiogroup" aria-label="${name}">${opts.map(([v, en, de]) => `<button type="button" role="radio" aria-checked="${val === v}" class="${val === v ? 'active' : ''}" data-cm="${name}" data-v="${v}">${T(en, de)}</button>`).join('')}</div>`;
  modal(T('Send message / status request', 'Meldung / Statusabfrage senden'), `<form id="ccCompose" class="cm" novalidate>
    <div class="cm-col">
      <span class="cm-l">${T('Type', 'Art')}</span>${seg('kind', f.kind, KINDS)}
      <span class="cm-l">${T('Recipients', 'Empfänger')}</span>${seg('mode', f.mode, MODES)}
      <div class="cm-mode" ${f.mode === 'distance' ? '' : 'hidden'}>${centresHtml()}
        <label class="cc-range">${T('Range around each centre', 'Umkreis um jeden Mittelpunkt')} <b id="cmR">${f.r} km</b><input type="range" name="r" min="0.5" max="50" step="0.5" value="${f.r}"></label>
        <label class="cc-check"><input type="checkbox" name="watch" ${f.watch ? 'checked' : ''}> ${T(`Include watch zone (+${CC.WATCH_KM} km beyond the range)`, `Beobachtungszone einbeziehen (+${CC.WATCH_KM} km)`)}</label></div>
      <div class="cm-mode" ${f.mode === 'region' ? '' : 'hidden'}><label>${T('Region', 'Region')}<select class="select" name="region">${groupOptions(f.region)}</select></label></div>
      <div class="cm-mode" ${f.mode === 'practices' ? '' : 'hidden'}>${pickerHtml()}</div>
      ${f.mode === 'practices' ? '' : `<label>${T('Specialty', 'Fachgruppe')}<select class="select" name="spec">${specOptions(f.spec)}</select></label>`}
      <label>${T('Title', 'Titel')}<input name="title" required maxlength="120" value="${esc(title)}"></label>
      <label>${f.kind === 'message' ? T('Message', 'Meldung') : T('Question', 'Frage')}<textarea name="text" required rows="3" maxlength="${f.kind === 'message' ? 2000 : 250}">${esc(text)}</textarea></label>
      <p class="tiny muted">${f.kind === 'request' ? T('Answers in the app: Open / Limited / Closed.', 'Antworten in der App: Geöffnet / Eingeschränkt / Geschlossen.') : f.kind === 'message' ? T('Information only, no answer expected.', 'Nur Information, keine Antwort erwartet.') : T('Answers in the app: Yes / No / Unaware.', 'Antworten in der App: Ja / Nein / Unklar.')}</p>
    </div>
    <div class="cm-col cm-side"><span class="cm-l">${T('Who receives it', 'Wer erhält es')}</span><div id="cmPreview" aria-live="polite"></div>
      <button class="primary cm-send" id="cmSend">${T('Send', 'Senden')}</button></div></form>`);
  $('modal').classList.add('cm-wide');
  preview();
}
const keepText = () => { const el = $('ccCompose')?.elements; return el ? [el.title.value, el.text.value] : null; }; // form.title is the form's own attribute, so use .elements

compose = info => open(info ? 'message' : 'request');
newSurvey = () => open('survey');
// Used by the notification area: reply to one practice.
window.CCCompose = { toPractice(name, kind = 'message') {
  const id = window.CCAPI?.officeOf(name);
  f.mode = 'practices'; f.q = ''; f.picked = [id ? { id, name, app: true } : { name, app: true }];
  open(kind, [T(`Reply from the KVB`, `Antwort der KVB`), '']);
  $('ccCompose').elements.text.focus();
} };

document.addEventListener('click', e => {
  const b = e.target.closest('[data-cm]'); if (!b || !$('ccCompose')) return;
  const keep = keepText(), v = b.dataset.v;
  if (b.dataset.cm === 'kind') return open(v);
  if (b.dataset.cm === 'mode') { f.mode = v; return open(f.kind, keep); }
  if (b.dataset.cm === 'pick') { const r = search(f.q)[Number(v)]; if (r) f.picked.push(r); f.q = ''; open(f.kind, keep); return $('ccCompose').elements.q.focus(); }
  if (b.dataset.cm === 'unpick') { f.picked = f.picked.filter(p => pickKey(p) !== v); return open(f.kind, keep); }
  if (b.dataset.cm === 'addApps') { // switch to practice picking with every app practice preselected (keeps existing picks)
    f.mode = 'practices';
    for (const name of [...new Set([...window.CCAPI.linkedNames(), ...window.CCAPI.appNames()])]) {
      const id = window.CCAPI.officeOf(name), p = id ? { id, name, app: true } : { name, app: true };
      if (!f.picked.some(x => pickKey(x) === pickKey(p))) f.picked.push(p);
    }
    return open(f.kind, keep);
  }
  if (b.dataset.cm === 'uncentre') { f.centres = f.centres.filter(k => k !== v); return open(f.kind, keep); }
});
document.addEventListener('input', e => {
  const form = e.target.closest?.('#ccCompose'); if (!form) return;
  const n = e.target.name;
  if (n === 'r') { f.r = Number(e.target.value); f.touchedR = true; $('cmR').textContent = `${f.r} km`; }
  if (n === 'watch') f.watch = e.target.checked;
  if (['region', 'spec'].includes(n)) f[n] = e.target.value;
  if (n === 'q') { f.q = e.target.value; const t = document.createElement('div'); t.innerHTML = resultsHtml(search(f.q)); $('cmResults').replaceWith(t.firstElementChild); return; } // keep focus in the search box
  if (n === 'addCentre' && e.target.value) { f.centres.push(e.target.value); return open(f.kind, keepText()); }
  if (['r', 'watch', 'region', 'spec'].includes(n)) preview();
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'ccCompose') return;
  e.preventDefault();
  const el = e.target.elements, title = el.title.value.trim(), text = el.text.value.trim();
  if (!title || !text) { notify(T('Please enter a title and a text.', 'Bitte Titel und Text eingeben.')); (title ? el.text : el.title).focus(); return; }
  const a = audience();
  if (!a.offices.length && !a.names.length) return;
  $('modal').close();
  const body = f.kind === 'message' || f.kind === 'request' ? { body: text } : { question: text };
  if (a.offices.length) {
    CC.campaign(f.kind, a.inc || null, a.offices, { title, place: a.label, target: a.target, extraNames: a.names, ...body });
    go(f.kind === 'request' ? 'requests' : 'messages');
  } else { // only app practices without a map location: nothing to simulate, send straight to the backend
    try { await window.CCAPI.sendDirect(f.kind, { title: f.kind === 'message' ? title : text, body: f.kind === 'message' ? text : a.label }, a.names); notify(T('Sent to the practice app.', 'An die Praxis-App gesendet.')); }
    catch { notify(T('Backend not reachable. Nothing was sent.', 'Backend nicht erreichbar. Nichts gesendet.')); }
  }
});
$('modal').addEventListener('close', () => $('modal').classList.remove('cm-wide'));
})();
