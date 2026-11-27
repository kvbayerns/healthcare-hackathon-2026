// Live Crisis Map: real-map incident view layered on top of the accepted mockup (index.html).
// It reuses the mockup's globals (state, render, change, effective, reportOffice, T, esc, ...).
(() => {
'use strict';

// ---------- Geo: exact inverse of the projection used to draw the overview SVG (scripts/build_bavaria_data.py) ----------
const P = BAVARIA.proj;
const toGeo = (x, y) => [P.lon0 + (x - P.ox) / (P.kx * P.s), P.lat1 - (y - P.oy) / P.s];
const rings = cells.map(c => c.path.split('Z')[0].match(/-?\d+(\.\d+)?,-?\d+(\.\d+)?/g).map(p => p.split(',').map(Number))); // outer ring, SVG space
function inside(x, y, ring) {
  let ok = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ok = !ok;
  }
  return ok;
}
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const geoCache = new Map();
function officeGeo(o) {
  let g = geoCache.get(o.id);
  if (g) return g;
  const real = o.id <= BAVARIA.offices.length && BAVARIA.offices[o.id - 1];
  if (real) { g = [real[0], real[1]]; geoCache.set(o.id, g); return g; } // OpenStreetMap location
  const ring = rings[o.cell] || rings[0], rand = rng(o.id * 7919);
  const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  for (let k = 0; k < 40; k++) { const px = x0 + rand() * (x1 - x0), py = y0 + rand() * (y1 - y0); if (inside(px, py, ring)) { x = px; y = py; break; } }
  g = toGeo(x, y); geoCache.set(o.id, g); return g;
}
const km = (a, b) => { const R = 6371, r = Math.PI / 180, dLat = (b[1]-a[1])*r, dLon = (b[0]-a[0])*r; const h = Math.sin(dLat/2)**2 + Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dLon/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
function circle(center, rKm, n = 72) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; pts.push([center[0] + rKm / (111.32 * Math.cos(center[1] * Math.PI / 180)) * Math.cos(a), center[1] + rKm / 110.57 * Math.sin(a)]); }
  return { type: 'Polygon', coordinates: [pts] };
}

// ---------- Domain helpers ----------
const TYPES = {
  flood:   ['#1e6fd9', 'Flood', 'Hochwasser'],
  power:   ['#e39b00', 'Power outage', 'Stromausfall'],
  storm:   ['#7c3aed', 'Severe storm', 'Unwetter'],
  fire:    ['#e4572e', 'Wildfire', 'Waldbrand'],
  epidemic:['#0d9488', 'Epidemic', 'Epidemie'],
  cyber:   ['#475569', 'IT / cyber outage', 'IT-/Cyberausfall'],
  defence: ['#b91c1c', 'Civil defence / war', 'Zivilschutz / Krieg'],
  other:   ['#64748b', 'Other', 'Sonstiges'],
};
const CITIES = BAVARIA.cities;
const STATUS = ['available', 'unavailable', 'unknown'], SCOL = ['#24952b', '#d94246', '#929ba7'];
const now = () => new Date().toTimeString().slice(0, 5);
const incidents = () => state.incidents || (state.incidents = []);
const feed = () => state.ccFeed || (state.ccFeed = []);
const ui = { layers: { points: true, heat: false, regions: true }, sat: false, d3: false, spec: 'all', show: [true, true, true], sel: null, draft: null, feedOpen: true };
// text is plain text (escaped when rendered); col must be a trusted colour constant.
function log(text, col = '#0646a7') { feed().unshift({ t: now(), text, col }); state.ccFeed = feed().slice(0, 40); }

let docIndex = null, docCount = -1;
function doctorsOf(officeId) {
  const all = allDoctors();
  if (!docIndex || docCount !== all.length) { docIndex = new Map(); docCount = all.length; for (const d of all) { const l = docIndex.get(d.office); l ? l.push(d) : docIndex.set(d.office, [d]); } }
  return docIndex.get(officeId) || [];
}
function inArea(inc) { const c = [inc.lon, inc.lat]; return allOffices().filter(o => km(c, officeGeo(o)) <= inc.r); }
function areaStats(offices) {
  const a = { total: offices.length, available: 0, unavailable: 0, unknown: 0, doctors: 0, spec: specialties.map(() => [0, 0]) };
  for (const o of offices) { const s = effective(o); a[s]++; for (const d of doctorsOf(o.id)) { a.doctors++; a.spec[d.specialty][0]++; if (s === 'available') a.spec[d.specialty][1]++; } }
  return a;
}
const typeName = k => T(TYPES[k][1], TYPES[k][2]);
const nearestCity = (lon, lat) => CITIES.reduce((b, c) => km([lon, lat], [c[1], c[2]]) < km([lon, lat], [b[1], b[2]]) ? c : b)[0];

// ---------- Campaigns (reuse the mockup's requests / surveys / messages so all pages stay in sync) ----------
const streams = {}, seen = {};
function campaign(kind, inc, offices, extra = {}) {
  const ids = offices.flatMap(o => doctorsOf(o.id).map(d => d.id));
  if (!ids.length) { notify(T('No doctors in this area.', 'Keine Ärzte in diesem Gebiet.')); return; }
  const id = Date.now(), place = inc ? inc.name : extra.place;
  if (kind === 'request') state.requests.push({ id, title: `${place}: ${T('Can you work?', 'Können Sie arbeiten?')}`, body: T('Is your practice able to operate right now?', 'Ist Ihre Praxis aktuell arbeitsfähig?'), scope: 'all', specialty: 'all', targets: ids, responses: {}, time: now(), incident: inc && inc.id });
  if (kind === 'capacity') state.surveys.unshift({ id, title: `${place}: ${T('Extra patients', 'Zusätzliche Patienten')}`, question: T('Can you take additional patients from the affected area?', 'Können Sie zusätzliche Patienten aus dem betroffenen Gebiet aufnehmen?'), scope: 'all', specialty: 'all', targets: ids, responses: {}, time: 'Now', incident: inc && inc.id, kind: 'capacity' });
  if (kind === 'survey') state.surveys.unshift({ id, title: `${place}: ${T('Survey', 'Umfrage')}`, question: extra.question, scope: 'all', specialty: 'all', targets: ids, responses: {}, time: 'Now', incident: inc && inc.id });
  if (kind === 'message') state.messages.push({ id, title: extra.title, body: extra.body, scope: 'all', specialty: 'all', targets: ids, read: 0, incident: inc && inc.id });
  log(`${{ request: T('Status request', 'Statusabfrage'), capacity: T('Capacity request', 'Kapazitätsabfrage'), survey: T('Survey', 'Umfrage'), message: T('Alert', 'Meldung') }[kind]} → ${fmt(ids.length)} ${T('doctors', 'Ärzte')} · ${place}`);
  save(); notify(T('Sent (simulation). Replies are arriving live.', 'Gesendet (Simulation). Antworten treffen live ein.'));
  stream(kind, id); refresh(); wave(inc);
}
// Simulated replies trickle in so the map and stats move live during the demo.
function stream(kind, id) {
  clearInterval(streams[id]);
  streams[id] = setInterval(() => {
    const list = kind === 'request' ? state.requests : kind === 'message' ? state.messages : state.surveys, c = list.find(x => x.id === id);
    if (!c) return clearInterval(streams[id]);
    const total = c.targets.length, batch = Math.max(1, Math.ceil(total / 14));
    if (kind === 'message') { c.read = Math.min(Math.round(total * .9), c.read + batch); if (c.read >= Math.round(total * .9)) clearInterval(streams[id]); }
    else {
      // ~12-20% never answer: non-response must stay visible, never become "unavailable".
      const open = c.targets.filter(t => !c.responses[t]), take = Math.min(batch, open.length - Math.ceil(total * (kind === 'request' ? .12 : .2)));
      if (take <= 0) { clearInterval(streams[id]); delete seen[id]; log(`${c.title}: ${T('reply window closed', 'Antwortphase beendet')}`, '#536078'); return; }
      const rand = rng(id + open.length), reported = seen[id] || (seen[id] = new Set()), before = reported.size, fresh = [];
      for (const t of open.slice(0, take)) {
        const d = doctorById(t), o = officeById(d.office), s = effective(o), r = rand();
        if (kind === 'request') {
          const ans = s === 'unavailable' ? (r < .85 ? 'unavailable' : 'available') : (r < .88 ? 'available' : 'unavailable');
          c.responses[t] = ans; if (!reported.has(o.id)) { reported.add(o.id); reportOffice(o, ans); fresh.push([officeGeo(o), ans === 'available' ? SCOL[0] : SCOL[1]]); }
        } else c.responses[t] = s === 'unavailable' ? (r < .8 ? 'no' : 'unaware') : r < .55 ? 'yes' : r < .9 ? 'no' : 'unaware';
      }
      if (kind === 'request') { state.newReports += reported.size - before; if (state.page === 'live') flash(fresh); } // one disruption per practice, not per doctor
    }
    state.updated = now(); save();
    if (state.page === 'live') refresh(); else if (['requests', 'messages', 'overview'].includes(state.page) && !$('modal').open) render();
  }, 900);
}
function simulateImpact(inc) {
  const rand = rng(inc.id), hit = inArea(inc).filter(o => effective(o) === 'available' && rand() < .6);
  hit.forEach(o => reportOffice(o, 'unavailable'));
  state.newReports += hit.length; state.updated = now();
  state.history.push(pct(aggregate(allOffices()).available, allOffices().length));
  log(`${inc.name}: ${fmt(hit.length)} ${T('practices reported unavailable', 'Praxen melden Ausfall')}`, '#d94246');
  save(); refresh();
}

// ---------- Map ----------
let page, map, ready = false, markers = [], popup;
let styled = false; // false while a basemap swap is in flight: our sources don't exist then
const dark = () => document.documentElement.dataset.theme === 'dark';
const basemap = () => `https://tiles.openfreemap.org/styles/${dark() ? 'dark' : 'liberty'}`;
const SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
function buildPage() {
  page = document.createElement('div'); page.className = 'cc-page';
  page.innerHTML = `<div id="ccMap" class="cc-map"></div><div class="cc-panel cc-left" id="ccLeft"></div><div class="cc-panel cc-right" id="ccRight"></div><div class="cc-feed" id="ccFeed"></div><div class="cc-legend" id="ccLegend"></div><div class="cc-hint" id="ccHint" hidden></div>`;
  if (!window.maplibregl) { page.querySelector('#ccMap').innerHTML = `<div class="cc-offline">${T('Map library could not load. Check the internet connection.', 'Kartenbibliothek konnte nicht geladen werden. Internetverbindung prüfen.')}</div>`; return; }
  map = new maplibregl.Map({ container: page.querySelector('#ccMap'), style: basemap(), center: [11.45, 48.95], zoom: motionOK() ? 4.4 : 6.4, pitch: motionOK() ? 55 : 0, bearing: motionOK() ? -28 : 0, maxPitch: 75, attributionControl: { compact: true } });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
  // The free dark basemap references an icon its sprite lacks; supply a blank one instead of a console warning.
  map.on('styleimagemissing', e => { if (!map.hasImage(e.id)) map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
  // Our sources/layers are re-added after every style swap (light <-> dark basemap).
  map.on('style.load', () => {
    const firstSymbol = map.getStyle().layers.find(l => l.type === 'symbol')?.id;
    map.addSource('sat', { type: 'raster', tiles: [SAT], tileSize: 256, attribution: 'Imagery © Esri' });
    map.addLayer({ id: 'cc-sat', type: 'raster', source: 'sat', layout: { visibility: 'none' } }, firstSymbol);
    map.addSource('dem', { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: 'Terrain © Mapzen/AWS' });
    map.addSource('regions', { type: 'geojson', data: empty() });
    map.addLayer({ id: 'cc-regions', type: 'fill', source: 'regions', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': .38 } }, firstSymbol);
    map.addLayer({ id: 'cc-regions-line', type: 'line', source: 'regions', paint: { 'line-color': dark() ? '#0b1d33' : '#ffffff', 'line-width': .8, 'line-opacity': .8 } }, firstSymbol);
    map.addSource('heat', { type: 'geojson', data: empty() });
    map.addLayer({ id: 'cc-heat', type: 'heatmap', source: 'heat', layout: { visibility: 'none' }, paint: { 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 5, 8, 10, 28], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 5, .6, 10, 1.6], 'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', .2, '#ffe074', .5, '#ffbb62', .8, '#e76a64', 1, '#b3261e'] } });
    map.addSource('inc', { type: 'geojson', data: empty() });
    map.addLayer({ id: 'cc-inc', type: 'fill', source: 'inc', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['case', ['get', 'sel'], .2, .1] } });
    map.addLayer({ id: 'cc-inc-line', type: 'line', source: 'inc', paint: { 'line-color': ['get', 'c'], 'line-width': ['case', ['get', 'sel'], 3, 1.6], 'line-dasharray': ['case', ['get', 'draft'], ['literal', [2, 2]], ['literal', [1, 0]]] } });
    map.addSource('pts', { type: 'geojson', data: empty(), cluster: true, clusterRadius: 46, clusterMaxZoom: 11,
      clusterProperties: { un: ['+', ['case', ['==', ['get', 's'], 1], 1, 0]], uk: ['+', ['case', ['==', ['get', 's'], 2], 1, 0]] } });
    const ratio = ['/', ['get', 'un'], ['get', 'point_count']];
    map.addLayer({ id: 'cc-cl', type: 'circle', source: 'pts', filter: ['has', 'point_count'], paint: {
      'circle-color': ['interpolate', ['linear'], ratio, 0, '#24952b', .1, '#8bbf3c', .2, '#f1b800', .35, '#d94246'],
      'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 10, 13, 200, 20, 2000, 30], 'circle-opacity': .88,
      'circle-stroke-width': 3, 'circle-stroke-color': 'rgba(255,255,255,.75)' } });
    map.addLayer({ id: 'cc-cl-n', type: 'symbol', source: 'pts', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 12 }, paint: { 'text-color': '#fff' } });
    map.addLayer({ id: 'cc-pt', type: 'circle', source: 'pts', filter: ['!', ['has', 'point_count']], paint: {
      'circle-color': ['match', ['get', 's'], 0, SCOL[0], 1, SCOL[1], SCOL[2]], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 4, 14, 8],
      'circle-stroke-width': 1.5, 'circle-stroke-color': '#fff' } });
    map.addSource('wave', { type: 'geojson', data: empty() });
    map.addLayer({ id: 'cc-wave', type: 'line', source: 'wave', paint: { 'line-color': ['get', 'c'], 'line-width': 2.5, 'line-opacity': ['get', 'o'] } });
    map.addSource('flash', { type: 'geojson', data: empty() });
    map.addLayer({ id: 'cc-flash', type: 'circle', source: 'flash', paint: { 'circle-color': 'rgba(0,0,0,0)', 'circle-radius': ['get', 'r'], 'circle-stroke-width': 2.5, 'circle-stroke-color': ['get', 'c'], 'circle-stroke-opacity': ['get', 'o'] } });
    const sky = dark() ? ['#0b1d33', '#17345a', '#0b1d33'] : ['#9fd3e6', '#f0f9fa', '#f0f9fa'];
    try { map.setSky({ 'sky-color': sky[0], 'horizon-color': sky[1], 'fog-color': sky[2], 'sky-horizon-blend': .6, 'horizon-fog-blend': .6, 'fog-ground-blend': .7 }); } catch (e) { /* sky is cosmetic */ }
    styled = true;
    if (ready) { markerKey = ''; refreshMap(); if (ui.d3) map.setTerrain({ source: 'dem', exaggeration: 1.6 }); }
  });
  map.on('load', () => {
    map.on('click', 'cc-cl', async e => { const f = e.features[0]; if (ui.draft) return; const z = await map.getSource('pts').getClusterExpansionZoom(f.properties.cluster_id); map.easeTo({ center: f.geometry.coordinates, zoom: z + .3 }); });
    map.on('click', 'cc-pt', e => { if (!ui.draft) practicePopup(e.features[0].properties.i, e.features[0].geometry.coordinates); });
    map.on('click', e => { if (!ui.draft) return; ui.draft.lon = e.lngLat.lng; ui.draft.lat = e.lngLat.lat; if (!ui.draft.touched) ui.draft.name = `${typeName(ui.draft.type)} – ${nearestCity(ui.draft.lon, ui.draft.lat)}`; refresh(); });
    ['cc-cl', 'cc-pt'].forEach(l => { map.on('mouseenter', l, () => { if (!ui.draft) map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ui.draft ? 'crosshair' : ''; }); });
    ['mousedown', 'wheel', 'touchstart'].forEach(ev => map.on(ev, () => { if (orbiting) { orbit(false); ui.orbit = false; refresh(); } }));
    ready = true; refresh();
    if (ui.d3) apply3d(); else if (motionOK() && !ui.noIntro) map.flyTo({ center: [11.45, 48.95], zoom: 6.4, pitch: 0, bearing: 0, duration: 2600, curve: 1.2 });
  });
}
const empty = () => ({ type: 'FeatureCollection', features: [] });

// ---------- Motion (skipped entirely under prefers-reduced-motion) ----------
const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = p => 1 - Math.pow(1 - p, 3);
function animate(ms, step, done) {
  if (!motionOK()) { step(1); done?.(); return; }
  const t0 = performance.now();
  const f = t => { const p = Math.min(1, (t - t0) / ms); step(p); p < 1 ? requestAnimationFrame(f) : done?.(); };
  requestAnimationFrame(f);
}
// Ripple rings radiating from an incident centre when a campaign goes out.
function wave(inc) {
  if (!ready || !styled || !inc) return;
  const c = TYPES[inc.type][0];
  animate(2000, p => map.getSource('wave')?.setData({ type: 'FeatureCollection', features: [0, 1, 2].map(j => {
    const k = Math.min(1, Math.max(0, (p - j * .17) / .66)); if (!k || k === 1) return null;
    return { type: 'Feature', geometry: circle([inc.lon, inc.lat], inc.r * ease(k), 64), properties: { c, o: 1 - k } };
  }).filter(Boolean) }), () => map.getSource('wave')?.setData(empty()));
}
// Short flash on practices whose reply just arrived.
let flashes = [], flashing = false;
function flash(points) {
  if (!ready || !styled || !motionOK() || !points.length) return;
  const t0 = performance.now(); flashes.push(...points.map(([g, c]) => ({ g, c, t0 })));
  if (flashing) return; flashing = true;
  const f = t => {
    flashes = flashes.filter(x => t - x.t0 < 1000);
    map.getSource('flash')?.setData({ type: 'FeatureCollection', features: flashes.map(x => { const k = (t - x.t0) / 1000; return { type: 'Feature', geometry: { type: 'Point', coordinates: x.g }, properties: { c: x.c, r: 4 + 20 * ease(k), o: .75 * (1 - k) } }; }) });
    if (flashes.length) requestAnimationFrame(f); else flashing = false;
  };
  requestAnimationFrame(f);
}
// Terrain + tilt; called on toggle, or once the map is ready if 3D was chosen during loading.
function apply3d() {
  if (!styled) return;
  map.setTerrain(ui.d3 ? { source: 'dem', exaggeration: 1.6 } : null);
  map.easeTo({ pitch: ui.d3 ? 62 : 0, bearing: ui.d3 ? -18 : 0, zoom: Math.max(map.getZoom(), ui.d3 ? 8 : 0), duration: 1400 });
}
let orbiting = false;
function orbit(on) {
  orbiting = on && motionOK();
  const f = () => { if (!orbiting || !map) return; map.setBearing(map.getBearing() + .12); requestAnimationFrame(f); };
  if (orbiting) requestAnimationFrame(f);
}

function practicePopup(id, coords) {
  const o = officeById(id); if (!o) return;
  const s = effective(o), docs = doctorsOf(id), v = state.overrides[id], age = v ? state.hours - v.at : o.age + state.hours, [lon, lat] = officeGeo(o);
  popup?.remove();
  popup = new maplibregl.Popup({ offset: 10, maxWidth: '300px', className: 'cc-pop' }).setLngLat(coords).setHTML(`
    <div class="cc-pop-h"><span class="cc-chip" style="--c:${SCOL[STATUS.indexOf(s)]}">${label(s)}</span><span class="tiny muted">${s === 'unknown' && !o.last && !v ? T('never reported', 'nie gemeldet') : `${T('reported', 'gemeldet')} ${age ? `${age} h ${T('ago', 'her')}` : T('just now', 'gerade eben')}`}</span></div>
    <b>${esc(o.name)}</b><div class="tiny muted">${esc(nameGroup(grp(o)))} · ${lat.toFixed(4)}, ${lon.toFixed(4)}</div>
    <ul class="cc-docs">${docs.slice(0, 4).map(d => `<li>${esc(d.first + ' ' + d.last)} <span class="muted">· ${T(...specialties[d.specialty])}</span></li>`).join('')}</ul>
    <div class="cc-pop-a"><button class="primary" data-cc="askPractice" data-id="${id}">${T('Ask: can you work?', 'Fragen: arbeitsfähig?')}</button>
    <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lon}">${T('Street View', 'Street View')} ↗</a>
    <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}">${T('Route', 'Route')} ↗</a></div>`).addTo(map);
}

function refreshMap() {
  if (!ready || !styled) return;
  const scoped = filteredOffices(), feats = [], heat = [];
  for (const o of scoped) {
    const s = STATUS.indexOf(effective(o));
    if (!ui.show[s]) continue;
    if (ui.spec !== 'all' && !doctorsOf(o.id).some(d => d.specialty === Number(ui.spec))) continue;
    const g = officeGeo(o);
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: g }, properties: { i: o.id, s } });
    if (s === 1) heat.push({ type: 'Feature', geometry: { type: 'Point', coordinates: g }, properties: {} });
  }
  map.getSource('pts').setData({ type: 'FeatureCollection', features: feats });
  map.getSource('heat').setData({ type: 'FeatureCollection', features: heat });
  const counts = cells.map(() => ({ total: 0, available: 0, unavailable: 0, unknown: 0 }));
  for (const o of allOffices()) { const a = counts[o.cell]; a.total++; a[effective(o)]++; }
  map.getSource('regions').setData({ type: 'FeatureCollection', features: cells.filter(c => state.scope === 'all' || c.group === Number(state.scope)).map(c => ({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: c.geo }, properties: { c: cellColor(counts[c.id]), n: c.name } })) });
  ['cc-cl', 'cc-cl-n', 'cc-pt'].forEach(l => vis(l, ui.layers.points)); vis('cc-heat', ui.layers.heat); vis('cc-regions', ui.layers.regions); vis('cc-regions-line', ui.layers.regions); vis('cc-sat', ui.sat);
  refreshIncidents();
  map.getCanvas().style.cursor = ui.draft ? 'crosshair' : '';
}
const vis = (id, on) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
let markerKey = '';
function refreshIncidents() {
  if (!ready || !styled) return;
  const act = incidents().filter(i => i.active);
  const incs = act.map(i => ({ type: 'Feature', geometry: circle([i.lon, i.lat], Math.max(.05, i.r * (ui.grow && ui.grow.id === i.id ? ui.grow.k : 1))), properties: { c: TYPES[i.type][0], sel: ui.sel === i.id, draft: false } }));
  if (ui.draft && ui.draft.lon != null) incs.push({ type: 'Feature', geometry: circle([ui.draft.lon, ui.draft.lat], ui.draft.r), properties: { c: TYPES[ui.draft.type][0], sel: true, draft: true } });
  map.getSource('inc').setData({ type: 'FeatureCollection', features: incs });
  const key = act.map(i => `${i.id}:${i.type}`).join();
  if (key === markerKey) return;
  markerKey = key; markers.forEach(m => m.remove());
  markers = act.map(i => { const el = document.createElement('button'); el.className = 'cc-pulse'; el.style.setProperty('--c', TYPES[i.type][0]); el.title = i.name; el.setAttribute('aria-label', i.name); el.dataset.cc = 'select'; el.dataset.id = i.id; return new maplibregl.Marker({ element: el }).setLngLat([i.lon, i.lat]).addTo(map); });
}

// ---------- Panels ----------
const bar = a => `<div class="cc-stack" role="img" aria-label="${pct(a.available, a.total)}% ${label('available')}">${STATUS.map((s, i) => `<i style="width:${a.total ? a[s] / a.total * 100 : 0}%;background:${SCOL[i]}"></i>`).join('')}</div>`;
const tog = (on, attr, text, col) => `<button class="cc-tog ${on ? 'on' : ''}" ${attr} aria-pressed="${on}">${col ? `<i class="dot" style="background:${col}"></i>` : ''}${text}</button>`;
function leftPanel() {
  return `<h3>${T('Layers', 'Ebenen')}</h3><div class="cc-tgrid">
    ${tog(ui.layers.points, 'data-cc="layer" data-k="points"', T('Practices', 'Praxen'))}${tog(ui.layers.heat, 'data-cc="layer" data-k="heat"', T('Outage heat', 'Ausfall-Heatmap'))}
    ${tog(ui.layers.regions, 'data-cc="layer" data-k="regions"', T('Regions', 'Regionen'))}${tog(ui.sat, 'data-cc="sat"', T('Satellite', 'Satellit'))}</div>
    <button class="cc-3d ${ui.d3 ? 'on' : ''}" data-cc="d3" aria-pressed="${ui.d3}"><b>3D</b> ${ui.d3 ? T('Terrain view on', '3D-Gelände an') : T('Terrain & buildings', 'Gelände & Gebäude')}</button>
    ${ui.d3 ? `<button class="cc-tog cc-orbit ${ui.orbit ? 'on' : ''}" data-cc="orbit" aria-pressed="${!!ui.orbit}">${ui.orbit ? T('Stop orbit', 'Rotation stoppen') : T('Orbit camera', 'Kamera rotieren')}</button>` : ''}
    <h3>${T('Status', 'Status')}</h3><div class="cc-tgrid">${STATUS.map((s, i) => tog(ui.show[i], `data-cc="show" data-k="${i}"`, label(s), SCOL[i])).join('')}</div>
    <h3>${T('Specialty', 'Fachgruppe')}</h3><select class="select" id="ccSpec">${specOptions(ui.spec)}</select>
    <h3>${T('Fly to', 'Springen zu')}</h3><select class="select" id="ccCity"><option value="">${T('Choose a city…', 'Stadt wählen…')}</option>${CITIES.map((c, i) => `<option value="${i}">${esc(c[0])}</option>`).join('')}</select>
    <button class="link cc-reset" data-cc="home">${T('Reset view to Bavaria', 'Ansicht Bayern')}</button>`;
}
function rightPanel() {
  if (ui.draft) return draftPanel();
  const inc = incidents().find(i => i.id === ui.sel);
  if (inc) return incidentPanel(inc);
  const a = aggregate(filteredOffices()), act = incidents().filter(i => i.active);
  return `<div class="cc-head"><h2>${T('Situation', 'Lage')} – ${esc(nameGroup(state.scope === 'all' ? 'all' : Number(state.scope)))}</h2><span class="cc-livedot">${T('Live', 'Live')}</span></div>
    <div class="cc-big"><b>${pct(a.available, a.total)}%</b><span>${T('of practices available', 'der Praxen verfügbar')}<br><span class="tiny muted">${fmt(a.available)} / ${fmt(a.total)}</span></span></div>${bar(a)}
    <div class="cc-kgrid"><div><b style="color:${SCOL[1]}">${fmt(a.unavailable)}</b>${label('unavailable')}</div><div><b>${fmt(a.unknown)}</b>${label('unknown')}</div><div><b style="color:var(--blue)">${fmt(act.length)}</b>${T('Active incidents', 'Aktive Lagen')}</div></div>
    <button class="primary cc-wide" data-cc="new">+ ${T('New incident', 'Neue Lage')}</button>
    <h3>${T('Active incidents', 'Aktive Lagen')}</h3>
    ${act.length ? act.map(i => { const s = areaStats(inArea(i)); return `<button class="cc-inc" data-cc="select" data-id="${i.id}" style="--c:${TYPES[i.type][0]}"><span class="cc-chip">${typeName(i.type)}</span><b>${esc(i.name)}</b><span class="tiny muted">${i.r} km · ${fmt(s.total)} ${T('practices', 'Praxen')} · ${pct(s.available, s.total)}% ${T('available', 'verfügbar')}</span>${bar(s)}</button>`; }).join('') : `<p class="muted tiny">${T('No active incidents. Create one to target doctors in an affected area.', 'Keine aktiven Lagen. Legen Sie eine an, um Ärzte im betroffenen Gebiet anzusprechen.')}</p>`}`;
}
function draftPanel() {
  const d = ui.draft, placed = d.lon != null, s = placed ? areaStats(inArea(d)) : null;
  return `<div class="cc-head"><h2>${T('New incident', 'Neue Lage')}</h2><button class="round" data-cc="cancel" title="${T('Cancel', 'Abbrechen')}" aria-label="${T('Cancel', 'Abbrechen')}">✕</button></div>
    <h3>${T('Type', 'Art')}</h3><div class="cc-types">${Object.keys(TYPES).map(k => `<button class="cc-type ${d.type === k ? 'on' : ''}" style="--c:${TYPES[k][0]}" data-cc="type" data-k="${k}" aria-pressed="${d.type === k}">${typeName(k)}</button>`).join('')}</div>
    <h3>${T('Affected area', 'Betroffenes Gebiet')}</h3>
    ${placed ? '' : `<div class="banner cc-pulse-text">${T('Click on the map to set the centre of the affected area.', 'Klicken Sie in die Karte, um das Zentrum des Gebiets zu setzen.')}</div>`}
    <label class="cc-range">${T('Radius', 'Radius')} <b id="ccRval">${d.r} km</b><input type="range" id="ccRadius" min="2" max="80" step="1" value="${d.r}"></label>
    <label class="cc-label">${T('Name', 'Name')}<input id="ccName" maxlength="80" value="${esc(d.name || '')}" placeholder="${T('e.g. Flood – Passau', 'z. B. Hochwasser – Passau')}"></label>
    <div id="ccDraftStats">${s ? draftStats(s) : ''}</div>
    <button class="primary cc-wide" data-cc="activate" ${placed ? '' : 'disabled'}>${T('Activate incident', 'Lage aktivieren')}</button>`;
}
const draftStats = s => `<div class="cc-kgrid"><div><b>${fmt(s.total)}</b>${T('Practices', 'Praxen')}</div><div><b>${fmt(s.doctors)}</b>${T('Doctors', 'Ärzte')}</div><div><b style="color:${SCOL[0]}">${pct(s.available, s.total)}%</b>${label('available')}</div></div>${bar(s)}`;
function incidentPanel(inc) {
  const offices = inArea(inc), s = areaStats(offices), c = [inc.lon, inc.lat];
  const camp = [...state.requests.filter(r => r.incident === inc.id).map(r => ['request', r]), ...state.surveys.filter(r => r.incident === inc.id).map(r => [r.kind || 'survey', r]), ...state.messages.filter(r => r.incident === inc.id).map(r => ['message', r])].sort((a, b) => b[1].id - a[1].id);
  const near = inc.active ? allOffices().filter(o => effective(o) === 'available').map(o => [o, km(c, officeGeo(o))]).filter(x => x[1] > inc.r).sort((a, b) => a[1] - b[1]).slice(0, 5) : [];
  return `<div class="cc-head"><button class="round" data-cc="back" title="${T('Back', 'Zurück')}" aria-label="${T('Back', 'Zurück')}">←</button><div class="grow"><span class="cc-chip" style="--c:${TYPES[inc.type][0]}">${typeName(inc.type)}</span><h2>${esc(inc.name)}</h2><span class="tiny muted">${T('since', 'seit')} ${inc.time} · ${T('radius', 'Radius')} ${inc.r} km${inc.active ? '' : ' · ' + T('resolved', 'beendet')}</span></div></div>
    <div class="cc-big"><b style="color:${s.available / (s.total || 1) < .6 ? SCOL[1] : SCOL[0]}">${pct(s.available, s.total)}%</b><span>${T('available in area', 'verfügbar im Gebiet')}<br><span class="tiny muted">${fmt(s.available)} / ${fmt(s.total)} ${T('practices', 'Praxen')} · ${fmt(s.doctors)} ${T('doctors', 'Ärzte')}</span></span></div>${bar(s)}
    <div class="cc-kgrid"><div><b style="color:${SCOL[0]}">${fmt(s.available)}</b>${label('available')}</div><div><b style="color:${SCOL[1]}">${fmt(s.unavailable)}</b>${label('unavailable')}</div><div><b>${fmt(s.unknown)}</b>${label('unknown')}</div></div>
    ${inc.active ? `<h3>${T('Reach doctors in this area', 'Ärzte im Gebiet erreichen')}</h3><div class="cc-actions">
      <button data-cc="ask" data-k="request"><b>${T('Can you work?', 'Arbeitsfähig?')}</b><span>${T('Status request', 'Statusabfrage')}</span></button>
      <button data-cc="ask" data-k="capacity"><b>${T('Extra patients?', 'Mehr Patienten?')}</b><span>${T('Capacity request', 'Kapazitätsabfrage')}</span></button>
      <button data-cc="alert"><b>${T('Send alert', 'Meldung senden')}</b><span>${T('Information message', 'Information')}</span></button>
      <button data-cc="survey"><b>${T('Quick survey', 'Kurzumfrage')}</b><span>${T('Yes / No / Unaware', 'Ja / Nein / Unklar')}</span></button></div>` : ''}
    ${camp.length ? `<h3>${T('Communication', 'Kommunikation')}</h3>${camp.map(([k, r]) => campRow(k, r)).join('')}` : ''}
    <h3>${T('Availability by specialty', 'Verfügbarkeit nach Fachgruppe')}</h3>${s.spec.map((v, i) => v[0] ? `<div class="cc-spec"><span>${T(...specialties[i])}</span><div class="bar"><i style="width:${pct(v[1], v[0])}%"></i></div><b>${pct(v[1], v[0])}%</b></div>` : '').join('')}
    ${near.length ? `<h3>${T('Nearest available practices outside the area', 'Nächste verfügbare Praxen außerhalb')}</h3>${near.map(([o, d]) => `<button class="cc-near" data-cc="fly" data-id="${o.id}"><i class="dot" style="background:${SCOL[0]}"></i><span class="grow">${esc(o.name)}</span><span class="tiny muted">${d.toFixed(1)} km</span></button>`).join('')}` : ''}
    ${inc.active ? `<div class="cc-demo"><span class="tiny muted">${T('Demo', 'Demo')}</span><button data-cc="impact">${T('Simulate impact', 'Auswirkung simulieren')}</button><button data-cc="resolve">${T('Resolve incident', 'Lage beenden')}</button></div>` : ''}`;
}
function campRow(kind, r) {
  const total = r.targets.length;
  if (kind === 'message') return `<div class="cc-camp"><div class="row between"><b>${esc(r.title)}</b><span class="tiny muted">${pct(r.read, total)}% ${T('opened', 'geöffnet')}</span></div><div class="bar"><i style="width:${pct(r.read, total)}%"></i></div></div>`;
  const v = Object.values(r.responses), n = v.length, cnt = k => v.filter(x => x === k).length;
  const parts = kind === 'request' ? [[cnt('available'), SCOL[0], T('can work', 'arbeitsfähig')], [cnt('unavailable'), SCOL[1], T('cannot', 'nicht')]]
    : [[cnt('yes'), kind === 'capacity' ? SCOL[0] : '#c34a43', kind === 'capacity' ? T('can take more', 'nehmen mehr auf') : T('yes', 'ja')], [cnt('no'), kind === 'capacity' ? '#c34a43' : SCOL[0], T('no', 'nein')], [cnt('unaware'), '#d99b18', T('unaware', 'unklar')]];
  return `<div class="cc-camp"><div class="row between"><b>${esc(r.title)}</b><span class="tiny muted">${fmt(n)} / ${fmt(total)} · ${pct(n, total)}%</span></div>
    <div class="cc-stack">${parts.map(p => `<i style="width:${total ? p[0] / total * 100 : 0}%;background:${p[1]}"></i>`).join('')}</div>
    <div class="cc-camp-l">${parts.map(p => `<span><i class="dot" style="background:${p[1]}"></i>${fmt(p[0])} ${p[2]}</span>`).join('')}<span class="muted">${fmt(total - n)} ${T('pending', 'offen')}</span></div></div>`;
}
const legend = () => `${STATUS.map((s, i) => `<span><i class="dot" style="background:${SCOL[i]}"></i>${label(s)}</span>`).join('')}<span class="muted" title="${T('Cluster colour: green → red = rising share of unavailable practices', 'Clusterfarbe: grün → rot = steigender Anteil nicht verfügbarer Praxen')}">${T('Clusters ⓘ', 'Cluster ⓘ')}</span>`;
const feedHtml = () => `<button class="cc-feed-h" data-cc="feed" aria-expanded="${ui.feedOpen}"><span class="cc-livedot">${T('Live activity', 'Live-Aktivität')}</span><span>${ui.feedOpen ? '▾' : '▴'}</span></button>${ui.feedOpen ? `<ol>${feed().slice(0, 7).map(f => `<li><i class="dot" style="background:${f.col}"></i><span class="grow">${esc(f.text)}</span><span class="tiny muted">${f.t}</span></li>`).join('') || `<li class="muted">${T('Waiting for events…', 'Warte auf Ereignisse…')}</li>`}</ol>` : ''}`;

function refresh() {
  if (!page || state.page !== 'live') return;
  // Only touch panels whose markup changed, so open dropdowns and focus survive live ticks.
  const put = (sel, html) => { const el = page.querySelector(sel); if (el._html !== html) { const top = el.scrollTop; el.innerHTML = el._html = html; el.scrollTop = top; } };
  put('#ccLeft', leftPanel()); put('#ccRight', rightPanel()); put('#ccFeed', feedHtml()); put('#ccLegend', legend());
  refreshMap();
}

// ---------- Hook into the mockup's renderer ----------
icons.live = '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/>';
navs.splice(1, 0, ['live', 'live', 'Live Crisis Map', 'Live-Lagekarte']);
const baseRender = render;
let lastPage = null, lastScope = state.scope;
render = function () {
  baseRender();
  const content = $('content');
  if (state.page !== lastPage) { content.classList.add('cc-enter'); lastPage = state.page; }
  if (state.page === 'overview') overviewStrip(content);
  if (state.page !== 'live') return;
  content.classList.add('cc-full');
  if (!page) buildPage();
  content.replaceChildren(page);
  map?.resize();
  if (lastScope !== state.scope && map) { lastScope = state.scope; const a = anchors[Number(state.scope)]; a ? map.flyTo({ center: toGeo(a[0], a[1]), zoom: 8.4 }) : map.flyTo({ center: [11.45, 48.95], zoom: 6.4 }); }
  refresh();
};
function overviewStrip(content) {
  const act = incidents().filter(i => i.active);
  const el = document.createElement('button');
  el.className = 'cc-strip'; el.dataset.page = 'live';
  el.innerHTML = act.length
    ? `<span class="cc-livedot">${fmt(act.length)} ${T('active incident(s)', 'aktive Lage(n)')}</span><span class="grow">${act.slice(0, 3).map(i => `<b style="color:${TYPES[i.type][0]}">${esc(i.name)}</b> · ${pct(areaStats(inArea(i)).available, inArea(i).length)}% ${T('available', 'verfügbar')}`).join(' &nbsp;|&nbsp; ')}</span><span>${T('Open live crisis map', 'Live-Lagekarte öffnen')} →</span>`
    : `<span class="cc-livedot">${T('Live Crisis Map', 'Live-Lagekarte')}</span><span class="grow">${T('Mark an affected area on the real map and reach the doctors inside it in seconds.', 'Betroffenes Gebiet auf der echten Karte markieren und die Ärzte darin in Sekunden erreichen.')}</span><span>${T('Open', 'Öffnen')} →</span>`;
  content.prepend(el);
}

// ---------- Events ----------
function startDraft() { popup?.remove(); ui.sel = null; ui.draft = { type: 'flood', r: 15, lon: null, lat: null, name: '', touched: false }; refresh(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cc]'); if (!b || b.disabled) return;
  const k = b.dataset.k, id = Number(b.dataset.id), inc = incidents().find(i => i.id === ui.sel);
  const act = {
    layer: () => ui.layers[k] = !ui.layers[k],
    sat: () => ui.sat = !ui.sat,
    show: () => ui.show[k] = !ui.show[k],
    feed: () => ui.feedOpen = !ui.feedOpen,
    home: () => map?.flyTo({ center: [11.45, 48.95], zoom: 6.4, pitch: 0, bearing: 0 }),
    d3: () => { ui.d3 = !ui.d3; if (!ui.d3) { ui.orbit = false; orbit(false); } if (ready) apply3d(); },
    orbit: () => { ui.orbit = !ui.orbit; orbit(ui.orbit); },
    new: startDraft,
    cancel: () => ui.draft = null,
    type: () => { ui.draft.type = k; if (!ui.draft.touched && ui.draft.lon != null) ui.draft.name = `${typeName(k)} – ${nearestCity(ui.draft.lon, ui.draft.lat)}`; },
    activate: () => {
      const d = ui.draft, i = { id: Date.now(), type: d.type, lon: d.lon, lat: d.lat, r: d.r, name: (d.name || '').trim() || `${typeName(d.type)} – ${nearestCity(d.lon, d.lat)}`, time: now(), active: true };
      incidents().push(i); ui.draft = null; ui.sel = i.id; ui.grow = { id: i.id, k: 0 };
      animate(1100, p => { ui.grow.k = ease(p); refreshIncidents(); }, () => { ui.grow = null; refreshIncidents(); }); log(`${T('Incident activated', 'Lage aktiviert')}: ${i.name}`, TYPES[i.type][0]); save();
      map?.flyTo({ center: [i.lon, i.lat], zoom: Math.max(7, 11 - Math.log2(i.r / 3)) });
    },
    select: () => { ui.draft = null; ui.sel = id; const i = incidents().find(x => x.id === id); if (i && map) map.flyTo({ center: [i.lon, i.lat], zoom: Math.max(7, 11 - Math.log2(i.r / 3)) }); },
    back: () => ui.sel = null,
    ask: () => campaign(k, inc, inArea(inc)),
    alert: () => alertModal(inc),
    survey: () => surveyModal(inc),
    impact: () => simulateImpact(inc),
    resolve: () => { if (confirm(T('Resolve this incident?', 'Diese Lage beenden?'))) { inc.active = false; log(`${T('Incident resolved', 'Lage beendet')}: ${inc.name}`, '#24952b'); save(); } },
    fly: () => { const o = officeById(id); const g = officeGeo(o); map.flyTo({ center: g, zoom: 13 }); map.once('moveend', () => practicePopup(id, g)); },
    askPractice: () => { const o = officeById(id); popup?.remove(); campaign('request', null, [o], { place: o.name }); },
  }[b.dataset.cc];
  if (!act) return;
  act(); refresh();
});
document.addEventListener('input', e => {
  if (e.target.id === 'ccRadius' && ui.draft) { ui.draft.r = Number(e.target.value); $('ccRval').textContent = `${ui.draft.r} km`; if (ui.draft.lon != null) $('ccDraftStats').innerHTML = draftStats(areaStats(inArea(ui.draft))); refreshIncidents(); }
  if (e.target.id === 'ccName' && ui.draft) { ui.draft.name = e.target.value; ui.draft.touched = true; }
});
document.addEventListener('change', e => {
  if (e.target.id === 'ccSpec') { ui.spec = e.target.value; refresh(); }
  if (e.target.id === 'ccCity' && e.target.value !== '') { const c = CITIES[Number(e.target.value)]; map?.flyTo({ center: [c[1], c[2]], zoom: 11 }); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.draft && state.page === 'live' && !$('modal').open) { ui.draft = null; refresh(); } });

function alertModal(inc) {
  modal(T('Send alert to doctors in area', 'Meldung an Ärzte im Gebiet'), `<form id="ccAlert" class="formgrid"><label class="wide">${T('Title', 'Titel')}<input name="title" required maxlength="100" value="${esc(inc.name)}"></label>
    <label class="wide">${T('Message', 'Meldung')}<textarea name="body" required rows="4">${T(`Incident in your area (${typeName(inc.type)}). Please report your practice status in the app and follow the instructions of the local authorities.`, `Lage in Ihrem Gebiet (${typeName(inc.type)}). Bitte melden Sie Ihren Praxisstatus in der App und folgen Sie den Anweisungen der örtlichen Behörden.`)}</textarea></label>
    <div class="wide banner">${fmt(areaStats(inArea(inc)).doctors)} ${T('doctors in the area will receive this message (simulation, no real push).', 'Ärzte im Gebiet erhalten diese Meldung (Simulation, kein echter Push).')}</div><button class="primary wide">${T('Send alert', 'Meldung senden')}</button></form>`);
}
function surveyModal(inc) {
  modal(T('Quick survey for doctors in area', 'Kurzumfrage für Ärzte im Gebiet'), `<form id="ccSurvey" class="formgrid"><label class="wide">${T('Question', 'Frage')}<textarea name="question" required rows="2" maxlength="250">${T(`Are you affected by the ${typeName(inc.type).toLowerCase()}?`, `Sind Sie von der Lage (${typeName(inc.type)}) betroffen?`)}</textarea></label>
    <div class="wide banner">${T('Fixed answer options: Yes / No / Unaware.', 'Feste Antwortoptionen: Ja / Nein / Unklar.')}</div><button class="primary wide">${T('Publish survey', 'Umfrage veröffentlichen')}</button></form>`);
}
document.addEventListener('submit', e => {
  const f = e.target; if (!['ccAlert', 'ccSurvey'].includes(f.id)) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), inc = incidents().find(i => i.id === ui.sel);
  if (!inc) return;
  $('modal').close();
  f.id === 'ccAlert' ? campaign('message', inc, inArea(inc), { title: v.title.trim(), body: v.body.trim() }) : campaign('survey', inc, inArea(inc), { question: v.question.trim() });
});

// Resume streams for campaigns still mid-flight after a reload.
state.requests.filter(r => r.incident !== undefined && Object.keys(r.responses).length < r.targets.length * .88).forEach(r => stream('request', r.id));
window.CC = { flyToCell: id => {
    state.page = 'live'; render();
    ui.noIntro = true; const pts = cells[id].geo.flat(3), xs = pts.filter((_, i) => i % 2 === 0), ys = pts.filter((_, i) => i % 2);
    map?.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 80, pitch: ui.d3 ? 55 : 0, bearing: 0, duration: motionOK() ? 1600 : 0 });
  }, setTheme: () => { if (!map) return; styled = false; map.setTerrain(null); map.setStyle(basemap(), { diff: false }); }, get pitch() { return map?.getPitch(); }, cities: CITIES, newIncident: () => { state.page = 'live'; render(); startDraft(); }, flyTo: i => { ui.noIntro = true; state.page = 'live'; render(); const c = CITIES[i]; map?.flyTo({ center: [c[1], c[2]], zoom: 11 }); } };
if (location.hash === '#live') state.page = 'live';
render();
})();
