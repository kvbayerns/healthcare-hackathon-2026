// "Practice activity": which app practices are reachable, offline periods, missing replies, and a timeline per practice.
// Data: GET /api/kvb/activity and /api/kvb/activity/{username}/timeline (contracts/openapi.yaml, tag activity).
(() => {
const A = { rows: null, error: '', filter: 'all', open: null, timeline: null, busy: false };
const base = () => window.CCAPI?.backend() || '';
const get = p => fetch(base() + p, { headers: { Accept: 'application/json' } }).then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)));
const dur = s => { if (s == null) return '–'; s = Math.max(0, Math.round(s)); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : m ? `${m} min` : `${s} s`; };
const when = iso => iso ? new Date(iso).toLocaleString(state.lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : T('never', 'nie');
const LONG_WAIT = 3600; // a survey unanswered for more than 1 h counts as "no reply"
const FILTERS = [
  ['all', 'All', 'Alle', () => true],
  ['offline', 'Offline', 'Offline', r => !r.online && r.lastSeenAt],
  ['noreply', 'No reply > 1 h', 'Keine Antwort > 1 h', r => (r.oldestUnansweredSeconds || 0) > LONG_WAIT],
  ['disruption', 'Open disruptions', 'Offene Störungen', r => r.openDisruptions > 0],
  ['never', 'Never signed in', 'Nie angemeldet', r => !r.lastSeenAt],
  ['blocked', 'Blocked', 'Gesperrt', r => r.blocked],
];
const TYPE = { account: ['user', '#6b7a90'], login: ['check', '#1f9d55'], logout: ['user', '#6b7a90'], offline: ['alert', '#d94246'], status: ['report', '#0646a7'],
  disruption: ['alert', '#e08a00'], disruption_resolved: ['check', '#1f9d55'], message: ['mail', '#0646a7'], answer: ['check', '#1f9d55'], no_answer: ['alert', '#d94246'], note: ['send', '#6b7a90'] };

async function load() {
  if (A.busy) return; A.busy = true;
  try { A.rows = await get('/api/kvb/activity'); A.error = ''; if (A.open) A.timeline = await get(`/api/kvb/activity/${encodeURIComponent(A.open)}/timeline`); }
  catch (e) { A.error = e.message; }
  finally { A.busy = false; if (state.page === 'activity' && !$('modal').open) render(); }
}

function badge(r) {
  if (r.blocked) return `<span class="badge">${T('Blocked', 'Gesperrt')}</span>`;
  if (!r.lastSeenAt) return `<span class="badge">${T('Never signed in', 'Nie angemeldet')}</span>`;
  return r.online ? `<span class="badge act-on">● ${T('Online', 'Online')}</span>` : `<span class="badge red">● ${T('Offline', 'Offline')} ${dur(r.offlineSinceSeconds)}</span>`;
}

function page() {
  if (!A.rows) return pageHead('Practice activity', 'Praxis-Aktivität') + `<section class="card"><p class="muted">${A.error ? `${T('Backend not reachable', 'Backend nicht erreichbar')}: ${esc(A.error)}` : T('Loading…', 'Lädt…')}</p></section>`;
  const f = FILTERS.find(x => x[0] === A.filter) || FILTERS[0], rows = A.rows.filter(f[3]);
  const kpi = (n, en, de, red) => `<div class="card act-kpi"><b class="${red && n ? 'act-red' : ''}">${fmt(n)}</b><span class="muted tiny">${T(en, de)}</span></div>`;
  const off = A.rows.filter(FILTERS[1][3]).length, noreply = A.rows.filter(FILTERS[2][3]).length;
  return pageHead('Practice activity', 'Praxis-Aktivität', `<span class="muted tiny">${T('Practices with the app · offline = no check-in for 3 min', 'Praxen mit App · offline = 3 Min. ohne Lebenszeichen')}</span>`)
    + `<div class="act-kpis">${kpi(A.rows.filter(r => r.online).length, 'online now', 'jetzt online')}${kpi(off, 'offline', 'offline', true)}${kpi(noreply, 'no reply > 1 h', 'ohne Antwort > 1 h', true)}${kpi(A.rows.reduce((s, r) => s + r.openDisruptions, 0), 'open disruptions', 'offene Störungen', true)}</div>`
    + `<section class="card"><div class="toolbar"><div class="seg">${FILTERS.map(x => `<button data-act-filter="${x[0]}" class="${A.filter === x[0] ? 'active' : ''}" aria-pressed="${A.filter === x[0]}">${T(x[1], x[2])} · ${A.rows.filter(x[3]).length}</button>`).join('')}</div></div>
      <div class="tablewrap"><table><thead><tr><th>${T('Practice', 'Praxis')}</th><th>${T('Reachable', 'Erreichbar')}</th><th>${T('Last seen', 'Zuletzt gesehen')}</th><th>${T('Offline (24 h)', 'Offline (24 h)')}</th><th>${T('Surveys answered', 'Umfragen beantwortet')}</th><th>${T('Longest wait', 'Längste Wartezeit')}</th><th>${T('Avg. reply', 'Ø Antwort')}</th><th>${T('Disruptions', 'Störungen')}</th><th>${T('Devices', 'Geräte')}</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="act-row ${A.open === r.username ? 'act-sel' : ''}"><td><button class="link" data-act-open="${esc(r.username)}">${esc(r.practiceName)}</button><br><span class="tiny muted">${esc(r.username)}${r.lastStatus ? ` · ${esc(r.lastStatus)}` : ''}</span></td>
        <td>${badge(r)}</td><td>${when(r.lastSeenAt)}</td><td>${r.offlineSeconds24h ? dur(r.offlineSeconds24h) : '–'}</td><td>${r.answered} / ${r.surveys}</td>
        <td class="${(r.oldestUnansweredSeconds || 0) > LONG_WAIT ? 'act-red' : ''}">${r.unanswered ? dur(r.oldestUnansweredSeconds) : '–'}</td><td>${dur(r.avgResponseSeconds)}</td>
        <td class="${r.openDisruptions ? 'act-red' : ''}">${r.openDisruptions || '–'}</td><td>${r.devices}</td></tr>`).join('') || `<tr><td colspan="9" class="muted">${T('No practices match this filter.', 'Keine Praxis passt zu diesem Filter.')}</td></tr>`}
      </tbody></table></div></section>${A.open ? timeline() : ''}`;
}

function timeline() {
  const r = A.rows.find(x => x.username === A.open); if (!r) return '';
  const ev = A.timeline || [];
  return `<section class="card act-tl" id="actTimeline"><div class="toolbar"><h2 class="grow">${esc(r.practiceName)} · ${T('History', 'Verlauf')}</h2>
      <button class="btn" data-act-msg="${esc(r.practiceName)}">${ico('mail')} ${T('Send message', 'Nachricht senden')}</button>
      ${window.CCAPI?.officeOf(r.practiceName) ? `<button class="btn" data-act-map="${esc(r.practiceName)}">${ico('pin')} ${T('Show on map', 'Auf Karte zeigen')}</button>` : ''}
      <button class="btn" data-act-close>${T('Close', 'Schließen')}</button></div>
    <p class="tiny muted">${badge(r)} · ${T('Answered', 'Beantwortet')} ${r.answered}/${r.surveys} · ${T('Offline in 24 h', 'Offline in 24 h')}: ${dur(r.offlineSeconds24h)} · ${r.devices} ${T('device(s) signed in', 'Gerät(e) angemeldet')}</p>
    ${A.timeline === null ? `<p class="muted">${T('Loading…', 'Lädt…')}</p>` : `<ol class="act-list">${ev.map(e => { const t = TYPE[e.type] || ['report', '#6b7a90'];
      return `<li class="${e.ongoing ? 'act-ongoing' : ''}"><i style="--c:${t[1]}">${ico(t[0])}</i><div><b>${esc(e.text)}</b>${e.durationSeconds != null ? ` <span class="badge ${e.type === 'offline' || e.type === 'no_answer' ? 'red' : ''}">${e.ongoing ? T('for', 'seit') + ' ' : ''}${dur(e.durationSeconds)}</span>` : ''}
        ${e.detail ? `<br><span class="tiny muted">${esc(e.detail)}</span>` : ''}</div><time class="tiny muted">${e.type === 'no_answer' ? T('now', 'jetzt') : when(e.at)}</time></li>`; }).join('') || `<li class="muted">${T('Nothing yet.', 'Noch nichts.')}</li>`}</ol>`}</section>`;
}

icons.activity = '<path d="M3 12h4l3-8 4 16 3-8h4"/>';
navs.splice(navs.findIndex(n => n[0] === 'map') + 1, 0, ['activity', 'activity', 'Practice activity', 'Praxis-Aktivität']);
const prev = render;
render = function () {
  prev();
  if (state.page !== 'activity') return;
  $('content').innerHTML = page();
  if (!A.rows && !A.busy) load();
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act-filter],[data-act-open],[data-act-close],[data-act-msg],[data-act-map]'); if (!t) return;
  if (t.dataset.actFilter) { A.filter = t.dataset.actFilter; render(); }
  else if (t.dataset.actOpen) { A.open = A.open === t.dataset.actOpen ? null : t.dataset.actOpen; A.timeline = null; render(); if (A.open) load().then(() => $('actTimeline')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
  else if ('actClose' in t.dataset) { A.open = null; render(); }
  else if (t.dataset.actMsg) window.CCCompose?.toPractice(t.dataset.actMsg);
  else if (t.dataset.actMap) { const id = window.CCAPI.officeOf(t.dataset.actMap); state.page = 'live'; render(); setTimeout(() => window.CC.flyToOffice(id), 400); }
});
setInterval(() => { if (state.page === 'activity' && document.visibilityState === 'visible') load(); }, 15000);
})();
