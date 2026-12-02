import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Map as LibreMap, NavigationControl, type CameraOptions, type GeoJSONSource } from 'maplibre-gl';
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon } from 'geojson';
import { selectAudience, type AudienceSelection } from '../../core/audience';
import { DashboardStore, type DashboardDataView, type OfficeStatus, type OfficeView } from '../../core/dashboard-store';
import type { Disruption } from '../../core/api/operator-api';

const TYPES = {
  flood: ['#1e6fd9', 'Flood', 'Hochwasser'],
  power: ['#d58b00', 'Power outage', 'Stromausfall'],
  storm: ['#7c3aed', 'Severe storm', 'Unwetter'],
  fire: ['#e4572e', 'Wildfire', 'Waldbrand'],
  epidemic: ['#0d9488', 'Epidemic', 'Epidemie'],
  comms: ['#475569', 'Phone / internet outage', 'Telefon-/Internetausfall'],
  chemical: ['#a16207', 'Chemical accident', 'Chemieunfall'],
  defence: ['#b91c1c', 'Civil defence / war', 'Zivilschutz / Krieg'],
  other: ['#64748b', 'Other', 'Sonstiges'],
} as const;
type IncidentType = keyof typeof TYPES;
type Reporter = { id: number; name: string; time: string };
type Incident = { id: number; type: IncidentType; lon: number; lat: number; r: number; reporter: Reporter | null; name: string; time: string; active: boolean };
type Draft = { type: IncidentType; lon: number | null; lat: number | null; r: number; name: string; reporter: Reporter | null };
type Counts = { available: number; unavailable: number; unknown: number };
type LayerName = 'points' | 'heat' | 'regions';
const COLOURS: Record<OfficeStatus, string> = { available: '#24952b', unavailable: '#d94246', unknown: '#929ba7' };
const STATUS: OfficeStatus[] = ['available', 'unavailable', 'unknown'];
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

function validIncident(value: unknown): value is Incident {
  if (!value || typeof value !== 'object') return false;
  const i = value as Record<string, unknown>;
  return typeof i['id'] === 'number' && typeof i['type'] === 'string' && i['type'] in TYPES &&
    typeof i['name'] === 'string' && typeof i['lon'] === 'number' && Number.isFinite(i['lon']) &&
    typeof i['lat'] === 'number' && Number.isFinite(i['lat']) && typeof i['r'] === 'number' &&
    Number.isFinite(i['r']) && i['r'] > 0 && typeof i['active'] === 'boolean';
}

function circle(lon: number, lat: number, radius: number): Polygon {
  const points: number[][] = [];
  const rad = Math.PI / 180;
  const angular = radius / 6371;
  const latitude = lat * rad;
  for (let i = 0; i < 72; i++) {
    const bearing = 2 * Math.PI * i / 72;
    const y = Math.asin(Math.sin(latitude) * Math.cos(angular) + Math.cos(latitude) * Math.sin(angular) * Math.cos(bearing));
    const x = lon * rad + Math.atan2(Math.sin(bearing) * Math.sin(angular) * Math.cos(latitude), Math.cos(angular) - Math.sin(latitude) * Math.sin(y));
    points.push([x / rad, y / rad]);
  }
  points.push(points[0]);
  return { type: 'Polygon', coordinates: [points] };
}

@Component({
  selector: 'app-live-map',
  styleUrl: './live-map.scss',
  templateUrl: './live-map.html',
})
export class LiveMap {
  readonly store = inject(DashboardStore);
  private readonly destroy = inject(DestroyRef);
  private readonly mapElement = viewChild.required<ElementRef<HTMLDivElement>>('map');
  private map: LibreMap | null = null;
  private mapReady = false;
  readonly mapLoaded = signal(false);
  readonly terrain = signal(false);
  readonly mapError = signal(false);
  readonly layers = signal<Record<LayerName, boolean>>({ points: true, heat: false, regions: true });
  readonly statuses = signal<Record<OfficeStatus, boolean>>({ available: true, unavailable: true, unknown: true });
  readonly specialty = signal('all');
  readonly search = signal('');
  readonly listPage = signal(0);
  readonly selectedOfficeId = signal<number | null>(null);
  readonly selectedIncidentId = signal<number | null>(null);
  readonly draft = signal<Draft | null>(null);
  readonly watch = signal(true);
  readonly closingDisruption = signal<string | null>(null);
  readonly types = Object.entries(TYPES) as [IncidentType, readonly [string, string, string]][];
  readonly statusList = STATUS;
  readonly incidents = computed(() => (this.store.state()?.incidents ?? []).filter(validIncident));
  readonly activeIncidents = computed(() => this.incidents().filter(i => i.active));
  readonly selectedIncident = computed(() => this.incidents().find(i => i.id === this.selectedIncidentId()) ?? null);
  readonly selectedOffice = computed(() => this.store.offices().find(o => o.id === this.selectedOfficeId()) ?? null);
  readonly selectedDoctors = computed(() => this.store.doctors().filter(d => d.office === this.selectedOfficeId()));
  readonly displayedOffices = computed(() => {
    const spec = this.specialty();
    const ids = spec === 'all' ? null : new Set(this.store.doctors().filter(d => d.specialty === Number(spec)).map(d => d.office));
    const statuses = this.statuses();
    return this.store.visibleOffices().filter(o => statuses[this.store.officeStatus(o)] && (!ids || ids.has(o.id)));
  });
  readonly matchingOffices = computed(() => {
    const q = this.search().trim().toLocaleLowerCase();
    return q ? this.displayedOffices().filter(o => this.store.practiceNameFor(o).toLocaleLowerCase().includes(q)) : this.displayedOffices();
  });
  readonly listOffices = computed(() => this.matchingOffices().slice(this.listPage() * 50, (this.listPage() + 1) * 50));
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.matchingOffices().length / 50)));
  readonly totals = computed(() => this.count(this.store.visibleOffices()));
  readonly area = computed(() => {
    const i = this.selectedIncident() ?? this.draft();
    if (!i || i.lon == null || i.lat == null) return null;
    const data = this.store.data();
    if (!data) return null;
    const selection: AudienceSelection = { mode: 'distance', centres: [{ longitude: i.lon, latitude: i.lat, name: i.name }], radiusKm: i.r, watch: this.watch(), specialty: 'all' };
    return selectAudience({ offices: this.store.offices(), doctors: this.store.doctors(), cells: data.cells }, selection);
  });
  readonly areaCounts = computed(() => this.count((this.area()?.inside ?? []) as OfficeView[]));
  readonly areaDoctors = computed(() => {
    const ids = new Set((this.area()?.inside ?? []).map(o => o.id));
    return this.store.doctors().filter(d => ids.has(d.office)).length;
  });

  constructor() {
    afterNextRender(() => this.initMap());
    effect(() => {
      const offices = this.displayedOffices();
      const data = this.store.data();
      const all = this.store.offices();
      const scope = this.store.state()?.['scope'];
      const incidents = this.activeIncidents();
      const selected = this.selectedIncidentId();
      const draft = this.draft();
      const layers = this.layers();
      this.updateMap(offices, all, data, scope, incidents, selected, draft, layers);
    });
    effect(() => {
      const id = this.store.focusOffice();
      if (id === null || !this.store.data() || !this.store.state()) return;
      const office = this.store.offices().find(item => item.id === id);
      untracked(() => {
        if (office && Number.isFinite(office.longitude) && Number.isFinite(office.latitude)) {
          this.draft.set(null);
          this.selectOffice(office);
        } else {
          this.store.notify(this.store.text('This practice has no linked map location.', 'Für diese Praxis ist kein Kartenstandort verknüpft.'));
        }
        this.store.focusOffice.set(null);
      });
    });
    this.destroy.onDestroy(() => { this.map?.remove(); this.map = null; });
  }

  private initMap(): void {
    try {
      const office = this.selectedOffice();
      const hasLocation = office && Number.isFinite(office.longitude) && Number.isFinite(office.latitude);
      const map = new LibreMap({ container: this.mapElement().nativeElement, style: 'https://tiles.openfreemap.org/styles/liberty', center: hasLocation ? [office.longitude, office.latitude] : [11.45, 48.95], zoom: hasLocation ? 13 : 6.4, attributionControl: { compact: true } });
      this.map = map;
      map.addControl(new NavigationControl(), 'top-left');
      map.on('error', () => this.mapError.set(true));
      map.on('load', () => {
        map.addSource('regions', { type: 'geojson', data: EMPTY });
        map.addLayer({ id: 'regions-fill', type: 'fill', source: 'regions', paint: { 'fill-color': ['get', 'colour'], 'fill-opacity': 0.3 } });
        map.addLayer({ id: 'regions-line', type: 'line', source: 'regions', paint: { 'line-color': '#fff', 'line-width': 1 } });
        map.addSource('heat', { type: 'geojson', data: EMPTY });
        map.addLayer({ id: 'heat', type: 'heatmap', source: 'heat', paint: { 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 5, 8, 10, 28], 'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.2, '#ffe074', 0.5, '#ffbb62', 0.8, '#e76a64', 1, '#b3261e'] } });
        map.addSource('areas', { type: 'geojson', data: EMPTY });
        map.addLayer({ id: 'areas-fill', type: 'fill', source: 'areas', paint: { 'fill-color': ['get', 'colour'], 'fill-opacity': 0.15 } });
        map.addLayer({ id: 'areas-line', type: 'line', source: 'areas', filter: ['!', ['get', 'watch']], paint: { 'line-color': ['get', 'colour'], 'line-width': 2 } });
        map.addLayer({ id: 'areas-watch', type: 'line', source: 'areas', filter: ['get', 'watch'], paint: { 'line-color': '#d39800', 'line-width': 2, 'line-dasharray': [2, 2] } });
        map.addSource('practices', { type: 'geojson', data: EMPTY, cluster: true, clusterRadius: 46, clusterMaxZoom: 11 });
        map.addLayer({ id: 'clusters', type: 'circle', source: 'practices', filter: ['has', 'point_count'], paint: { 'circle-color': '#315d92', 'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 10, 13, 200, 21, 2000, 30], 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } });
        map.addLayer({ id: 'cluster-count', type: 'symbol', source: 'practices', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12 }, paint: { 'text-color': '#fff' } });
        map.addLayer({ id: 'practice', type: 'circle', source: 'practices', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': ['get', 'colour'], 'circle-radius': 6, 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } });
        map.addSource('incidents', { type: 'geojson', data: EMPTY });
        map.addLayer({ id: 'incident-marker', type: 'circle', source: 'incidents', paint: { 'circle-color': ['get', 'colour'], 'circle-radius': 9, 'circle-stroke-width': 3, 'circle-stroke-color': '#fff' } });
        this.mapReady = true;
        this.mapLoaded.set(true);
        this.updateMap(this.displayedOffices(), this.store.offices(), this.store.data(), this.store.state()?.['scope'], this.activeIncidents(), this.selectedIncidentId(), this.draft(), this.layers());
      });
      map.on('click', async event => {
        if (!this.mapReady) return;
        const features = map.queryRenderedFeatures(event.point, { layers: ['incident-marker', 'practice', 'clusters'] });
        const feature = features[0];
        if (feature?.layer.id === 'clusters') {
          const source = map.getSource('practices') as GeoJSONSource;
          const zoom = await source.getClusterExpansionZoom(Number(feature.properties['cluster_id']));
          if (feature.geometry.type === 'Point') this.moveTo({ center: feature.geometry.coordinates as [number, number], zoom });
        } else if (feature?.layer.id === 'practice') {
          const office = this.store.offices().find(o => o.id === Number(feature.properties['id']));
          if (office) this.selectOffice(office);
        } else if (feature?.layer.id === 'incident-marker' && !this.draft()) {
          this.selectIncident(Number(feature.properties['id']));
        } else if (this.draft()) {
          this.placeDraft(event.lngLat.lng, event.lngLat.lat);
        }
      });
    } catch {
      this.mapError.set(true);
    }
  }

  private updateMap(offices: OfficeView[], all: OfficeView[], data: DashboardDataView | null, scope: unknown, incidents: Incident[], selected: number | null, draft: Draft | null, layers: Record<LayerName, boolean>): void {
    const map = this.map;
    if (!map || !this.mapReady || !data) return;
    const points: Feature[] = [];
    const heat: Feature[] = [];
    for (const o of offices) {
      if (!Number.isFinite(o.longitude) || !Number.isFinite(o.latitude)) continue;
      const status = this.store.officeStatus(o);
      const point: Feature = { type: 'Feature', geometry: { type: 'Point', coordinates: [o.longitude, o.latitude] }, properties: { id: o.id, colour: COLOURS[status] } };
      points.push(point);
      if (status === 'unavailable') heat.push(point);
    }
    const counts = new Map<number, Counts>();
    for (const o of all) {
      const count = counts.get(o.cell) ?? { available: 0, unavailable: 0, unknown: 0 };
      count[this.store.officeStatus(o)]++;
      counts.set(o.cell, count);
    }
    const regions: Feature[] = [];
    for (const cell of data.cells) {
      if ((scope != null && scope !== 'all' && cell.group !== Number(scope)) || !Array.isArray(cell.geo)) continue;
      const count = counts.get(cell.id) ?? { available: 0, unavailable: 0, unknown: 0 };
      const total = count.available + count.unavailable + count.unknown;
      const colour = count.unknown ? COLOURS.unknown : !total ? '#cbd5e1' : count.unavailable / total > 0.3 ? COLOURS.unavailable : count.unavailable / total > 0.1 ? '#e6b338' : COLOURS.available;
      regions.push({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: cell.geo as MultiPolygon['coordinates'] }, properties: { colour, name: cell.name } });
    }
    const areas: Feature<Polygon>[] = [];
    const markers: Feature[] = [];
    for (const i of incidents) {
      areas.push({ type: 'Feature', geometry: circle(i.lon, i.lat, i.r), properties: { colour: TYPES[i.type][0], watch: false } });
      if (i.id === selected) areas.push({ type: 'Feature', geometry: circle(i.lon, i.lat, i.r + 1), properties: { colour: '#d39800', watch: true } });
      markers.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [i.lon, i.lat] }, properties: { id: i.id, colour: TYPES[i.type][0] } });
    }
    if (draft && draft.lon != null && draft.lat != null) {
      areas.push({ type: 'Feature', geometry: circle(draft.lon, draft.lat, draft.r), properties: { colour: TYPES[draft.type][0], watch: false } });
      areas.push({ type: 'Feature', geometry: circle(draft.lon, draft.lat, draft.r + 1), properties: { colour: '#d39800', watch: true } });
    }
    const set = (id: string, features: Feature<Geometry>[]) => (map.getSource(id) as GeoJSONSource).setData({ type: 'FeatureCollection', features });
    set('regions', regions); set('heat', heat); set('practices', points); set('areas', areas); set('incidents', markers);
    for (const [ids, visible] of [[['regions-fill', 'regions-line'], layers.regions], [['heat'], layers.heat], [['clusters', 'cluster-count', 'practice'], layers.points]] as const) {
      for (const id of ids) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
    }
    map.getCanvas().style.cursor = draft ? 'crosshair' : '';
  }

  count(offices: OfficeView[]): Counts {
    const result: Counts = { available: 0, unavailable: 0, unknown: 0 };
    for (const office of offices) result[this.store.officeStatus(office)]++;
    return result;
  }
  statusLabel(status: OfficeStatus): string {
    return status === 'available' ? this.store.text('Available', 'Verfügbar') : status === 'unavailable' ? this.store.text('Unavailable', 'Nicht verfügbar') : this.store.text('Unknown', 'Unbekannt');
  }
  typeLabel(type: IncidentType): string { return this.store.text(TYPES[type][1], TYPES[type][2]); }
  toggleLayer(layer: LayerName): void { this.layers.update(value => ({ ...value, [layer]: !value[layer] })); }
  toggleTerrain(): void {
    const map = this.map;
    if (!map || !this.mapReady) return;
    const enabled = !this.terrain();
    try {
      if (enabled && !map.getSource('app-terrain')) map.addSource('app-terrain', { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: 'Terrain © Mapzen/AWS' });
      map.setTerrain(enabled ? { source: 'app-terrain', exaggeration: 1.6 } : null);
      this.terrain.set(enabled);
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) map.easeTo({ pitch: enabled ? 62 : 0, bearing: enabled ? -18 : 0, zoom: Math.max(map.getZoom(), enabled ? 8 : 0) });
    } catch { this.mapError.set(true); }
  }
  private moveTo(options: CameraOptions): void {
    if (!this.map) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.map.jumpTo(options);
    else this.map.flyTo(options);
  }
  toggleStatus(status: OfficeStatus): void { this.statuses.update(value => ({ ...value, [status]: !value[status] })); this.listPage.set(0); }
  setSpecialty(event: Event): void { this.specialty.set((event.target as HTMLSelectElement).value); this.listPage.set(0); }
  setSearch(event: Event): void { this.search.set((event.target as HTMLInputElement).value); this.listPage.set(0); }
  goCity(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (!value) return;
    const city = this.store.data()?.cities[Number(value)];
    if (city) this.moveTo({ center: [city[1], city[2]], zoom: 11 });
  }
  home(): void { this.moveTo({ center: [11.45, 48.95], zoom: 6.4 }); }
  selectOffice(office: OfficeView): void {
    if (this.draft()) {
      this.placeDraft(office.longitude, office.latitude, { id: office.id, name: this.store.practiceNameFor(office), time: this.localTime() });
    } else {
      this.selectedOfficeId.set(office.id);
      this.selectedIncidentId.set(null);
    }
    if (Number.isFinite(office.longitude) && Number.isFinite(office.latitude)) this.moveTo({ center: [office.longitude, office.latitude], zoom: 13 });
  }
  startDraft(): void {
    this.selectedIncidentId.set(null); this.selectedOfficeId.set(null);
    this.draft.set({ type: 'flood', lon: null, lat: null, r: 5, name: '', reporter: null });
  }
  private localTime(): string { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
  placeDraft(lon: number, lat: number, reporter: Reporter | null = null): void {
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) return;
    this.draft.update(d => d ? { ...d, lon, lat, reporter } : null);
  }
  setDraftField(field: 'name' | 'type' | 'r' | 'lon' | 'lat', event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.draft.update(d => {
      if (!d) return null;
      if (field === 'name') return { ...d, name: value };
      if (field === 'type') return { ...d, type: value in TYPES ? value as IncidentType : 'other' };
      if (field === 'r') return { ...d, r: Math.min(50, Math.max(0.5, Number(value) || 0.5)) };
      const n = value === '' ? null : Number(value);
      return { ...d, [field]: n != null && Number.isFinite(n) && Math.abs(n) <= (field === 'lon' ? 180 : 90) ? n : null, reporter: null };
    });
  }
  setReporterTime(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draft.update(d => d?.reporter ? { ...d, reporter: { ...d.reporter, time: value } } : d);
  }

  fromDisruption(disruption: Disruption): void {
    const office = this.store.officeForPractice(disruption.practiceName);
    if (!office) return;
    const reported = new Date(disruption.reportedAt);
    const local = new Date(reported.getTime() - reported.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    const type: IncidentType = disruption.kind in TYPES ? disruption.kind as IncidentType : 'other';
    this.selectedIncidentId.set(null);
    this.selectedOfficeId.set(null);
    this.draft.set({ type, lon: office.longitude, lat: office.latitude, r: 5,
      name: `${this.typeLabel(type)} · ${disruption.practiceName}`,
      reporter: { id: office.id, name: disruption.practiceName, time: local } });
  }

  async closeDisruption(disruption: Disruption): Promise<void> {
    if (this.closingDisruption() || !globalThis.confirm(this.store.text(
      `Close the disruption of ${disruption.practiceName}? The practice sees it as resolved.`,
      `Störung von ${disruption.practiceName} schließen? Die Praxis sieht sie als behoben.`))) return;
    this.closingDisruption.set(disruption.id);
    try { await this.store.closeDisruption(disruption.id); }
    catch { this.store.notify(this.store.text('Could not close the disruption.', 'Die Störung konnte nicht geschlossen werden.')); }
    finally { this.closingDisruption.set(null); }
  }
  createIncident(): void {
    const draft = this.draft();
    if (!draft || draft.lon == null || draft.lat == null || !draft.name.trim()) return;
    const incident: Incident = { ...draft, id: Date.now(), lon: draft.lon, lat: draft.lat, name: draft.name.trim(), time: new Date().toTimeString().slice(0, 5), active: true };
    this.store.change(state => {
      state.incidents = [...(state.incidents ?? []), incident];
      state.ccFeed = [{ t: incident.time, text: `${this.store.text('Incident activated', 'Lage aktiviert')}: ${incident.name}`, col: TYPES[incident.type][0] }, ...(state.ccFeed ?? [])].slice(0, 40);
    });
    this.draft.set(null); this.selectIncident(incident.id);
  }
  selectIncident(id: number): void {
    this.draft.set(null); this.selectedOfficeId.set(null); this.selectedIncidentId.set(id);
    const incident = this.incidents().find(i => i.id === id);
    if (incident) this.moveTo({ center: [incident.lon, incident.lat], zoom: Math.max(7, 11 - Math.log2(incident.r / 3)) });
  }
  resolveIncident(incident: Incident): void {
    if (!globalThis.confirm(this.store.text('Resolve this incident?', 'Diese Lage beenden?'))) return;
    this.store.change(state => {
      state.incidents = (state.incidents ?? []).map(value => validIncident(value) && value.id === incident.id ? { ...value, active: false } : value);
      state.ccFeed = [{ t: new Date().toTimeString().slice(0, 5), text: `${this.store.text('Incident resolved', 'Lage beendet')}: ${incident.name}`, col: COLOURS.available }, ...(state.ccFeed ?? [])].slice(0, 40);
    });
  }
  simulateImpact(incident: Incident): void {
    if (!this.store.demo()) return;
    const affected = (this.area()?.inside ?? []) as OfficeView[];
    const eligible = affected.filter(o => this.store.officeStatus(o) === 'available' && ((Math.imul(o.id, 7919) ^ incident.id) >>> 0) % 10 < 6);
    let changed = 0;
    this.store.change(state => {
      for (const office of eligible) {
        const previous = state.overrides[String(office.id)] as { synthetic?: boolean; atMs?: number } | undefined;
        if (previous && previous.synthetic !== true && Number.isFinite(previous.atMs)) continue;
        state.overrides[String(office.id)] = { last: 'unavailable', atMs: Date.now(), synthetic: true };
        state.reports.unshift({ name: office.name, group: this.store.data()?.cells[office.cell]?.group, status: 'unavailable', time: 'Now', synthetic: true });
        changed++;
      }
      state.newReports = (state.newReports ?? 0) + changed;
      state.updated = new Date().toTimeString().slice(0, 5);
      state.ccFeed = [{ t: state.updated, text: `${incident.name}: ${changed} ${this.store.text('simulated unavailable practices', 'simulierte Praxisausfälle')}`, col: COLOURS.unavailable }, ...(state.ccFeed ?? [])].slice(0, 40);
    });
  }
  compose(kind: 'request' | 'capacity' | 'survey' | 'message', incident: Incident): void {
    const selection: AudienceSelection = { mode: 'distance', centres: [{ longitude: incident.lon, latitude: incident.lat, name: incident.name }], radiusKm: incident.r, watch: this.watch(), specialty: 'all' };
    this.store.openComposer(kind, undefined, selection);
  }
  askOffice(office: OfficeView): void {
    this.store.openComposer('request', undefined, { mode: 'practices', officeIds: [office.id], names: [] });
  }
}
