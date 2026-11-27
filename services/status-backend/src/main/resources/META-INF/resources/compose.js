// "Send message / status request" composer with distance targeting (centre + km radius + watch zone)
// and a live preview of who is in range and how available they are. Replaces app.js compose()/newSurvey().
(() => {
'use strict';
const KINDS = [['request', 'Status request', 'Statusabfrage'], ['capacity', 'Capacity', 'Kapazität'], ['message', 'Information', 'Information'], ['survey', 'Survey', 'Umfrage']];
const P = BAVARIA.proj, proj = (lon, lat) => [P.ox + (lon - P.lon0) * P.kx * P.s, P.oy + (P.lat1 - lat) * P.s];
const PX_PER_KM = P.s / 111.2;
let f = { kind: 'request', mode: 'distance', centre: '', r: 5, watch: true, region: 'all', spec: 'all' };

function centres() {
  const out = [];
  CC.incidents().filter(i => i.active).forEach(i => out.push([`inc:${i.id}`, `${T('Incident', 'Lage')}: ${i.name}`, i.lon, i.lat, i]));
  BAVARIA.offices.forEach((o, i) => { const n = window.CCAPI?.nameFor(i + 1); if (n) out.push([`app:${i + 1}`, `${T('App practice', 'App-Praxis')}: ${n}`, o[0], o[1]]); });
  BAVARIA.cities.forEach((c, i) => out.push([`city:${i}`, c[0], c[1], c[2]]));
  return out;
}
const centreOf = key => centres().find(c => c[0] === key) || centres()[0];
const hasSpec = o => f.spec === 'all' || CC.doctorsOf(o.id).some(d => d.specialty === Number(f.spec));

function audience() {
  if (f.mode === 'region') {
    const offices = allOffices().filter(o => (f.region === 'all' || grp(o) === Number(f.region)) && hasSpec(o));
    return { offices, watch: [], label: nameGroup(f.region === 'all' ? 'all' : Number(f.region)) };
  }
  const c = centreOf(f.centre), at = [c[2], c[3]], inside = [], watch = [];
  for (const o of allOffices()) {
    if (!hasSpec(o)) continue;
    const d = CC.km(at, CC.officeGeo(o));
    if (d <= f.r) inside.push(o); else if (d <= f.r + CC.WATCH_KM) watch.push(o);
  }
  const label = `${c[4] ? c[4].name : c[1].replace(/^[^:]+: /, '')} · ${String(f.r).replace('.', state.lang === 'de' ? ',' : '.')} km`;
  return { offices: f.watch ? inside.concat(watch) : inside, inside, watch, at, inc: c[4], label,
    target: { lat: c[3], lon: c[2], radiusKm: f.r + (f.watch ? CC.WATCH_KM : 0), label } };
}

function miniMap(a) {
  let ring = '', vb = '0 0 593 629', size = 593;
  if (a.at) {
    const [cx, cy] = proj(...a.at), r = f.r * PX_PER_KM, rw = (f.r + CC.WATCH_KM) * PX_PER_KM, pad = Math.max(rw * 1.6, 18);
    size = pad * 2;
    ring = `<circle cx="${cx}" cy="${cy}" r="${rw}" class="cm-watch"/><circle cx="${cx}" cy="${cy}" r="${r}" class="cm-ring"/><circle cx="${cx}" cy="${cy}" r="${(pad * 2 / 70).toFixed(2)}" class="cm-centre"/>`;
    vb = `${cx - pad} ${cy - pad} ${pad * 2} ${pad * 2}`;
  }
  const dotR = (size / 120).toFixed(2); // constant on-screen size at any zoom
  const dots = a.offices.slice(0, 1500).map(o => { const [x, y] = proj(...CC.officeGeo(o)); return `<circle class="cm-dot" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${dotR}" fill="${CC.SCOL[['available', 'unavailable', 'unknown'].indexOf(effective(o))]}"/>`; }).join('');
  const hi = f.mode === 'region' && f.region !== 'all' ? Number(f.region) : null;
  return `<svg class="cm-map" viewBox="${vb}" role="img" aria-label="${T('Preview map of recipients', 'Vorschaukarte der Empfänger')}">${cells.map(c => `<path d="${c.path}" class="${hi !== null && c.group === hi ? 'cm-hi' : ''}"/>`).join('')}${ring}${dots}</svg>`;
}

function preview() {
  const a = audience(), s = CC.areaStats(a.offices), n = a.offices.length;
  $('cmPreview').innerHTML = `${miniMap(a)}<div class="cm-stats">
    <div class="cm-big"><b>${fmt(n)}</b><span>${T('practices', 'Praxen')} · ${fmt(s.doctors)} ${T('doctors', 'Ärzte')}</span></div>
    ${f.mode === 'distance' ? `<div class="cc-zones"><span><i class="cc-zone in"></i><b>${fmt(a.inside.length)}</b> ${T('inside', 'im Radius')}</span><span><i class="cc-zone watch"></i><b>${fmt(a.watch.length)}</b> +${CC.WATCH_KM} km${f.watch ? '' : ` (${T('excluded', 'ausgeschlossen')})`}</span></div>` : ''}
    <div class="cc-stack">${['available', 'unavailable', 'unknown'].map((k, i) => `<i style="width:${n ? s[k] / n * 100 : 0}%;background:${CC.SCOL[i]}"></i>`).join('')}</div>
    <div class="cm-legend">${['available', 'unavailable', 'unknown'].map((k, i) => `<span><i class="dot" style="background:${CC.SCOL[i]}"></i>${label(k)} <b>${pct(s[k], n)}%</b> (${fmt(s[k])})</span>`).join('')}</div>
    ${a.offices.some(o => window.CCAPI?.isLinked(o.id)) ? `<p class="cm-app">${T('Includes a practice with the app: it receives this on the phone.', 'Enthält eine Praxis mit App: Sie erhält dies auf dem Smartphone.')}</p>` : ''}</div>`;
  const btn = $('cmSend'); btn.disabled = !n; btn.textContent = n ? T(`Send to ${fmt(n)} practices`, `An ${fmt(n)} Praxen senden`) : T('No practices in range', 'Keine Praxen im Bereich');
}

const defaults = kind => ({
  request: [T('Can you work?', 'Können Sie arbeiten?'), T('Is your practice able to operate right now?', 'Ist Ihre Praxis aktuell arbeitsfähig?')],
  capacity: [T('Extra patients', 'Zusätzliche Patienten'), T('Can you take additional patients from the affected area?', 'Können Sie zusätzliche Patienten aus dem betroffenen Gebiet aufnehmen?')],
  message: [T('Information from the KVB', 'Information der KVB'), T('Please report your practice status in the app and follow the instructions of the local authorities.', 'Bitte melden Sie Ihren Praxisstatus in der App und folgen Sie den Anweisungen der örtlichen Behörden.')],
  survey: [T('Survey', 'Umfrage'), T('Are you affected by the current incident?', 'Sind Sie von der aktuellen Lage betroffen?')],
}[kind]);

function open(kind) {
  const inc = CC.incidents().find(i => i.active);
  f = { ...f, kind, centre: f.centre && centreOf(f.centre)?.[0] === f.centre ? f.centre : (inc ? `inc:${inc.id}` : centres()[0][0]), r: inc && !f.touchedR ? Math.min(50, inc.r) : f.r };
  const [title, text] = defaults(kind);
  const seg = (name, val, opts) => `<div class="seg cm-seg" role="radiogroup" aria-label="${name}">${opts.map(([v, en, de]) => `<button type="button" role="radio" aria-checked="${val === v}" class="${val === v ? 'active' : ''}" data-cm="${name}" data-v="${v}">${T(en, de)}</button>`).join('')}</div>`;
  modal(T('Send message / status request', 'Meldung / Statusabfrage senden'), `<form id="ccCompose" class="cm" novalidate>
    <div class="cm-col">
      <span class="cm-l">${T('Type', 'Art')}</span>${seg('kind', f.kind, KINDS)}
      <span class="cm-l">${T('Recipients', 'Empfänger')}</span>${seg('mode', f.mode, [['distance', 'By distance', 'Nach Entfernung'], ['region', 'By region', 'Nach Region']])}
      <div class="cm-mode" ${f.mode === 'distance' ? '' : 'hidden'}>
        <label>${T('Centre', 'Mittelpunkt')}<select class="select" name="centre">${centres().map(c => `<option value="${esc(c[0])}" ${c[0] === f.centre ? 'selected' : ''}>${esc(c[1])}</option>`).join('')}</select></label>
        <label class="cc-range">${T('Range', 'Umkreis')} <b id="cmR">${f.r} km</b><input type="range" name="r" min="0.5" max="50" step="0.5" value="${f.r}"></label>
        <label class="cc-check"><input type="checkbox" name="watch" ${f.watch ? 'checked' : ''}> ${T(`Include watch zone (+${CC.WATCH_KM} km beyond the range)`, `Beobachtungszone einbeziehen (+${CC.WATCH_KM} km)`)}</label>
      </div>
      <div class="cm-mode" ${f.mode === 'region' ? '' : 'hidden'}><label>${T('Region', 'Region')}<select class="select" name="region">${groupOptions(f.region)}</select></label></div>
      <label>${T('Specialty', 'Fachgruppe')}<select class="select" name="spec">${specOptions(f.spec)}</select></label>
      <label>${T('Title', 'Titel')}<input name="title" required maxlength="120" value="${esc(title)}"></label>
      <label>${f.kind === 'message' ? T('Message', 'Meldung') : T('Question', 'Frage')}<textarea name="text" required rows="3" maxlength="${f.kind === 'message' ? 2000 : 250}">${esc(text)}</textarea></label>
      <p class="tiny muted">${f.kind === 'request' ? T('Answers in the app: Open / Limited / Closed.', 'Antworten in der App: Geöffnet / Eingeschränkt / Geschlossen.') : f.kind === 'message' ? T('Information only, no answer expected.', 'Nur Information, keine Antwort erwartet.') : T('Answers in the app: Yes / No / Unaware.', 'Antworten in der App: Ja / Nein / Unklar.')}</p>
    </div>
    <div class="cm-col cm-side"><span class="cm-l">${T('Who is in range', 'Wer ist im Bereich')}</span><div id="cmPreview" aria-live="polite"></div>
      <button class="primary cm-send" id="cmSend">${T('Send', 'Senden')}</button></div></form>`);
  $('modal').classList.add('cm-wide');
  preview();
}

compose = info => open(info ? 'message' : 'request');
newSurvey = () => open('survey');

document.addEventListener('click', e => {
  const b = e.target.closest('[data-cm]'); if (!b) return;
  const form = $('ccCompose'); if (!form) return;
  const el = form.elements, keep = { title: el.title.value, text: el.text.value };
  if (b.dataset.cm === 'kind') { open(b.dataset.v); return; }
  f.mode = b.dataset.v; open(f.kind); const n = $('ccCompose').elements; n.title.value = keep.title; n.text.value = keep.text; // form.title is the form's own attribute, so use .elements
});
document.addEventListener('input', e => {
  const form = e.target.closest?.('#ccCompose'); if (!form) return;
  if (e.target.name === 'r') { f.r = Number(e.target.value); f.touchedR = true; $('cmR').textContent = `${f.r} km`; }
  if (e.target.name === 'watch') f.watch = e.target.checked;
  if (['centre', 'region', 'spec'].includes(e.target.name)) f[e.target.name] = e.target.value;
  if (['r', 'watch', 'centre', 'region', 'spec'].includes(e.target.name)) preview();
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'ccCompose') return;
  e.preventDefault();
  const el = e.target.elements, title = el.title.value.trim(), text = el.text.value.trim();
  if (!title || !text) { notify(T('Please enter a title and a text.', 'Bitte Titel und Text eingeben.')); (title ? el.text : el.title).focus(); return; }
  const a = audience();
  if (!a.offices.length) return;
  $('modal').close(); $('modal').classList.remove('cm-wide');
  const extra = { title, place: a.label, target: a.target, ...(f.kind === 'message' ? { body: text } : f.kind === 'request' ? { body: text } : { question: text }) };
  CC.campaign(f.kind, a.inc || null, a.offices, extra);
  go(f.kind === 'request' ? 'requests' : 'messages');
});
$('modal').addEventListener('close', () => $('modal').classList.remove('cm-wide'));
})();
