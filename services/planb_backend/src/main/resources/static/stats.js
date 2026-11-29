// Interactive "Reports & Statistics" page. Replaces app.js reportsPage(); reuses its globals (state, cells, aggregate, ...).
(() => {
'use strict';
const sx = { spec: 'all', table: false };
const ST = [['available', '✓'], ['unavailable', '✕'], ['unknown', '?']];
const officesInView = () => filteredOffices().filter(o => sx.spec === 'all' || doctorsByOffice().get(o.id)?.some(d => d.specialty === Number(sx.spec)));
let dIdx = null, dLen = -1;
function doctorsByOffice() {
  const all = allDoctors();
  if (!dIdx || dLen !== all.length) { dIdx = new Map(); dLen = all.length; for (const d of all) { const l = dIdx.get(d.office); l ? l.push(d) : dIdx.set(d.office, [d]); } }
  return dIdx;
}
// Tooltip text is passed as "line|line|line" and written with textContent (never innerHTML).
const tip = (...lines) => `data-tip="${esc(lines.join('|'))}"`;
const seg = (a, k) => `<i class="viz-seg viz-${k}" style="flex-grow:${a[k]}" ${tip(label(k), `${fmt(a[k])} · ${pct(a[k], a.total)}%`)}></i>`;
const stack = a => `<span class="viz-stack" role="img" aria-label="${ST.map(([k]) => `${label(k)} ${pct(a[k], a.total)}%`).join(', ')}">${a.total ? ST.map(([k]) => a[k] ? seg(a, k) : '').join('') : ''}</span>`;
const legend = () => `<div class="viz-legend">${ST.map(([k, s]) => `<span><i class="viz-sw viz-${k}"></i><b aria-hidden="true">${s}</b> ${label(k)}</span>`).join('')}</div>`;

function kpis(a, docs) {
  const tile = (v, l, sub, cls = '') => `<section class="card viz-kpi ${cls}"><span class="viz-kpi-l">${l}</span><b>${v}</b><span class="tiny muted">${sub}</span></section>`;
  return `<div class="viz-kpis">${tile(fmt(a.total), T('Practice locations', 'Praxisstandorte'), T('real · OpenStreetMap', 'echt · OpenStreetMap'))}
    ${tile(`${pct(a.available, a.total)}%`, T('Available', 'Verfügbar'), `${fmt(a.available)} ${T('practices', 'Praxen')}`, 'good')}
    ${tile(fmt(a.unavailable), T('Not available', 'Nicht verfügbar'), `${pct(a.unavailable, a.total)}% ${T('of practices', 'der Praxen')}`, 'crit')}
    ${tile(fmt(a.unknown), T('Unknown', 'Unbekannt'), T(`no report for ≥ ${state.threshold} h`, `keine Meldung seit ≥ ${state.threshold} h`))}
    ${tile(fmt(docs), T('Doctors', 'Ärzte'), demoMode()?T('fictional register', 'fiktives Register'):T('register', 'Register'))}</div>`;
}
function regionChart(view) {
  const rows = BAVARIA.regions.map((r, i) => [i, aggregate(view.filter(o => grp(o) === i))]).filter(r => r[1].total);
  return `<section class="card"><div class="viz-h"><h2>${T('Availability by government region', 'Verfügbarkeit nach Regierungsbezirk')}</h2><span class="tiny muted">${T('Click a region to filter the dashboard', 'Region anklicken, um das Dashboard zu filtern')}</span></div>${legend()}
    <div class="viz-rows">${rows.map(([i, a]) => `<button class="viz-row ${String(state.scope) === String(i) ? 'on' : ''}" data-region="${i}" aria-pressed="${String(state.scope) === String(i)}"><span class="viz-name">${esc(nameGroup(i))}</span>${stack(a)}<span class="viz-val"><b>${pct(a.available, a.total)}%</b> <span class="muted">${fmt(a.total)}</span></span></button>`).join('')}</div>
    ${state.scope !== 'all' ? `<button class="link viz-clear" data-region="all">${T('Show all of Bavaria', 'Ganz Bayern anzeigen')}</button>` : ''}</section>`;
}
function districtChart(view) {
  const by = new Map(); for (const o of view) { const l = by.get(o.cell); l ? l.push(o) : by.set(o.cell, [o]); }
  const rows = [...by].map(([c, os]) => [cells[c], aggregate(os)]).filter(r => r[1].total >= 5).sort((x, y) => y[1].unavailable / y[1].total - x[1].unavailable / x[1].total).slice(0, 10);
  const max = Math.max(1, ...rows.map(r => r[1].unavailable / r[1].total));
  return `<section class="card"><div class="viz-h"><h2>${T('Most affected districts', 'Am stärksten betroffene Landkreise')}</h2><span class="tiny muted">${T('Share of practices not available · click to open on the live map', 'Anteil nicht verfügbarer Praxen · anklicken für die Live-Karte')}</span></div>
    <div class="viz-rows">${rows.map(([c, a]) => `<button class="viz-row" data-sx="district" data-id="${c.id}"><span class="viz-name">${esc(c.name)}${c.city ? ` <span class="tiny muted">${T('city', 'Stadt')}</span>` : ''}</span><span class="viz-track"><i class="viz-bar viz-unavailable" style="width:${a.unavailable / a.total / max * 100}%" ${tip(c.name, `${label('unavailable')}: ${fmt(a.unavailable)} / ${fmt(a.total)} (${pct(a.unavailable, a.total)}%)`, `${label('available')}: ${fmt(a.available)}`)}></i></span><span class="viz-val"><b>${pct(a.unavailable, a.total)}%</b></span></button>`).join('') || `<p class="muted">${T('No data for this filter.', 'Keine Daten für diesen Filter.')}</p>`}</div></section>`;
}
function specialtyChart() {
  const view = filteredOffices(), idx = doctorsByOffice(), rows = specialties.map(() => [0, 0]);
  for (const o of view) { const s = effective(o); for (const d of idx.get(o.id) || []) { rows[d.specialty][0]++; if (s === 'available') rows[d.specialty][1]++; } }
  return `<section class="card"><div class="viz-h"><h2>${T('Doctors available by specialty', 'Verfügbare Ärzte nach Fachgruppe')}</h2><span class="tiny muted">${T('Click to filter this page', 'Anklicken, um diese Seite zu filtern')}</span></div>
    <div class="viz-rows">${rows.map((v, i) => v[0] ? `<button class="viz-row ${sx.spec === String(i) ? 'on' : ''}" data-sx="spec" data-k="${i}" aria-pressed="${sx.spec === String(i)}"><span class="viz-name">${T(...specialties[i])}</span><span class="viz-track"><i class="viz-bar viz-brand" style="width:${pct(v[1], v[0])}%" ${tip(T(...specialties[i]), `${fmt(v[1])} / ${fmt(v[0])} ${T('doctors available', 'Ärzte verfügbar')}`)}></i></span><span class="viz-val"><b>${pct(v[1], v[0])}%</b> <span class="muted">${fmt(v[0])}</span></span></button>` : '').join('')}</div></section>`;
}
function trendChart(a) {
  const vals = state.history.slice(-11).concat(pct(a.available, a.total)), n = vals.length, W = 520, H = 190, L = 36, B = 24;
  const x = i => L + i * (W - L - 10) / Math.max(1, n - 1), y = v => 10 + (100 - v) / 100 * (H - B - 10);
  const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<section class="card"><div class="viz-h"><h2>${T('Availability trend', 'Verfügbarkeitsverlauf')}</h2><span class="tiny muted">${T('% of practices available · hover for values', '% verfügbare Praxen · für Werte überfahren')}</span></div>
    <svg class="viz-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Availability trend', 'Verfügbarkeitsverlauf')}: ${vals.join('%, ')}%" data-vals="${vals.join(',')}" data-l="${L}" data-w="${W}">
    ${[0, 25, 50, 75, 100].map(v => `<line class="viz-grid" x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}"/><text class="viz-ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`).join('')}
    <polygon class="viz-area" points="${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}"/><polyline class="viz-path" points="${pts}"/>
    <circle class="viz-end" cx="${x(n - 1)}" cy="${y(vals[n - 1])}" r="4.5"/><text class="viz-endl" x="${x(n - 1) - 8}" y="${y(vals[n - 1]) - 10}" text-anchor="end">${vals[n - 1]}%</text>
    <text class="viz-ax" x="${L}" y="${H - 6}">${T('earlier', 'früher')}</text><text class="viz-ax" x="${W - 10}" y="${H - 6}" text-anchor="end">${T('now', 'jetzt')}</text>
    <line class="viz-cross" x1="0" x2="0" y1="10" y2="${H - B}" hidden/><circle class="viz-dot" r="5" hidden/></svg></section>`;
}
function commsChart() {
  const r = currentRequest(), p = progress(r), av = Object.values(r.responses).filter(v => v === 'available').length;
  const steps = [[T('Targeted', 'Adressiert'), p.total], [T('Responded', 'Geantwortet'), p.n], [T('Can work', 'Arbeitsfähig'), av]];
  const s = state.surveys[0], z = s && surveyStats(s), opts = s ? surveyOptions().concat([{ key: 'pending', label: T('No response', 'Keine Antwort'), color: '#929ba7' }]) : [];
  return `<section class="card"><div class="viz-h"><h2>${T('Latest status request', 'Letzte Statusabfrage')}</h2><span class="tiny muted">${esc(state.lang === 'de' && r.titleDE ? r.titleDE : r.title)}</span></div>
    <div class="viz-rows">${steps.map(([l, v], i) => `<div class="viz-row"><span class="viz-name">${l}</span><span class="viz-track"><i class="viz-bar viz-step${i}" style="width:${pct(v, p.total)}%" ${tip(l, `${fmt(v)} ${T('practices', 'Praxen')} · ${pct(v, p.total)}%`)}></i></span><span class="viz-val"><b>${fmt(v)}</b></span></div>`).join('')}</div>
    ${s ? `<div class="viz-h" style="margin-top:18px"><h2>${T('Latest survey', 'Letzte Umfrage')}</h2><span class="tiny muted">${esc(state.lang === 'de' && s.questionDE ? s.questionDE : s.question)}</span></div>
    <span class="viz-stack tall">${opts.map(o => { const v = o.key === 'pending' ? z.pending : z.c[o.key]; return v ? `<i class="viz-seg" style="flex-grow:${v};background:${o.color}" ${tip(o.label, `${fmt(v)} · ${pct(v, z.total)}%`)}></i>` : ''; }).join('')}</span>
    <div class="viz-legend">${opts.map(o => { const v = o.key === 'pending' ? z.pending : z.c[o.key]; return `<span><i class="viz-sw" style="background:${o.color}"></i>${o.label} <b>${pct(v, z.total)}%</b></span>`; }).join('')}</div>` : ''}</section>`;
}
function table(view) {
  const rows = BAVARIA.regions.map((r, i) => [nameGroup(i), aggregate(view.filter(o => grp(o) === i))]);
  return `<section class="card"><h2>${T('Table view', 'Tabellenansicht')}</h2><div class="tablewrap"><table><thead><tr><th>${T('Region', 'Region')}</th><th>${T('Practices', 'Praxen')}</th>${ST.map(([k]) => `<th>${label(k)}</th>`).join('')}<th>% ${label('available')}</th></tr></thead>
    <tbody>${rows.map(([n, a]) => `<tr><td>${esc(n)}</td><td>${fmt(a.total)}</td>${ST.map(([k]) => `<td>${fmt(a[k])}</td>`).join('')}<td><b>${pct(a.available, a.total)}%</b></td></tr>`).join('')}</tbody></table></div></section>`;
}

reportsPage = function () {
  const view = officesInView(), a = aggregate(view), docs = new Set(view.flatMap(o => (doctorsByOffice().get(o.id) || []).map(d => d.id))).size;
  return pageHead('Reports & Statistics', 'Berichte & Statistik', `<div class="viz-filters"><label>${T('Specialty', 'Fachgruppe')} <select class="select" id="sxSpec">${specOptions(sx.spec)}</select></label>
      <div class="seg" role="group" aria-label="${T('View', 'Ansicht')}"><button class="${sx.table ? '' : 'active'}" data-sx="view" data-k="chart" aria-pressed="${!sx.table}">${T('Charts', 'Diagramme')}</button><button class="${sx.table ? 'active' : ''}" data-sx="view" data-k="table" aria-pressed="${sx.table}">${T('Table', 'Tabelle')}</button></div></div>`)
    + kpis(a, docs)
    + (sx.table ? table(view) : `<div class="viz-grid2">${regionChart(view)}${districtChart(view)}${specialtyChart()}${trendChart(a)}</div>${commsChart()}`)
    + `<p class="note">${esc(BAVARIA.source)}</p>`;
};

// ---------- Interaction: tooltip, crosshair, filters ----------
const tipEl = document.createElement('div'); tipEl.className = 'viz-tip'; tipEl.setAttribute('role', 'tooltip'); tipEl.hidden = true; document.body.append(tipEl);
function showTip(lines, x, y) {
  tipEl.replaceChildren(...lines.map((l, i) => { const e = document.createElement(i ? 'span' : 'b'); e.textContent = l; return e; }));
  tipEl.hidden = false;
  const r = tipEl.getBoundingClientRect();
  tipEl.style.left = `${Math.min(innerWidth - r.width - 8, x + 14)}px`; tipEl.style.top = `${Math.max(8, y - r.height - 12)}px`;
}
document.addEventListener('pointermove', e => {
  const t = e.target.closest?.('[data-tip]');
  const svg = e.target.closest?.('.viz-line');
  if (svg) {
    const vals = svg.dataset.vals.split(',').map(Number), b = svg.getBoundingClientRect(), W = +svg.dataset.w, L = +svg.dataset.l;
    const px = (e.clientX - b.left) / b.width * W, i = Math.max(0, Math.min(vals.length - 1, Math.round((px - L) / ((W - L - 10) / Math.max(1, vals.length - 1)))));
    const x = L + i * (W - L - 10) / Math.max(1, vals.length - 1), y = 10 + (100 - vals[i]) / 100 * (190 - 34);
    const cross = svg.querySelector('.viz-cross'), dot = svg.querySelector('.viz-dot');
    cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.removeAttribute('hidden'); dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.removeAttribute('hidden'); // SVG has no .hidden property
    showTip([`${vals[i]}%`, i === vals.length - 1 ? T('now', 'jetzt') : T(`${vals.length - 1 - i} updates ago`, `vor ${vals.length - 1 - i} Aktualisierungen`)], e.clientX, e.clientY);
    return;
  }
  if (t) showTip(t.dataset.tip.split('|'), e.clientX, e.clientY);
  else if (!tipEl.hidden) { tipEl.hidden = true; document.querySelectorAll('.viz-cross,.viz-dot').forEach(n => n.setAttribute('hidden', '')); }
});
document.addEventListener('focusin', e => { const t = e.target.querySelector?.('[data-tip]'); if (t && e.target.closest('.viz-row')) { const r = t.getBoundingClientRect(); showTip(t.dataset.tip.split('|'), r.right, r.top); } });
document.addEventListener('focusout', () => { tipEl.hidden = true; });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sx]'); if (!b) return;
  tipEl.hidden = true;
  if (b.dataset.sx === 'spec') { sx.spec = sx.spec === b.dataset.k ? 'all' : b.dataset.k; render(); }
  if (b.dataset.sx === 'view') { sx.table = b.dataset.k === 'table'; render(); }
  if (b.dataset.sx === 'district') window.CC?.flyToCell(Number(b.dataset.id));
});
document.addEventListener('change', e => { if (e.target.id === 'sxSpec') { sx.spec = e.target.value; render(); } });
})();
