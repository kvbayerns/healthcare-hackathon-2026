import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideOperatorApi } from '../../core/api/operator-api';
import type { Disruption } from '../../core/api/operator-api';
import { DashboardStore, type DashboardDataView, type OfficeView, type DoctorView } from '../../core/dashboard-store';
import type { DashboardSnapshot } from '../../core/state/prepare-snapshot';

export function dashboardData(overrides: Partial<DashboardDataView> = {}): DashboardDataView {
  return {
    mode: { demo: true, switchUrl: null },
    regions: [['First region', 'Erste Region'], ['Second region', 'Zweite Region']],
    specialties: [['General', 'Allgemein'], ['Dental', 'Zahn']],
    cells: [
      { id: 0, group: 0, name: 'District Alpha', path: 'M0,0 L100,0 L0,100 Z' },
      { id: 1, group: 1, name: 'District Beta', path: 'M100,100 L200,100 L100,200 Z' },
    ],
    anchors: [[40, 40, 'First region'], [140, 140, 'Second region']],
    cities: [], offices: [], proj: { ox: 0, oy: 0, lon0: 0, lat1: 0, kx: 1, s: 1 },
    practiceRecords: [
      { id: 1, cell: 0, name: 'Practice Alpha', longitude: 11, latitude: 48, age: 0, last: 'available' },
      { id: 2, cell: 0, name: 'Practice Beta', longitude: 11, latitude: 48, age: 0, last: null },
      { id: 3, cell: 1, name: 'Practice Gamma', longitude: 12, latitude: 49, age: 0, last: 'unavailable' },
    ] satisfies OfficeView[],
    doctors: [
      { id: 1, office: 1, specialty: 0, first: 'A', last: 'One', register: '1' },
      { id: 2, office: 3, specialty: 1, first: 'B', last: 'Two', register: '2' },
    ] satisfies DoctorView[],
    ...overrides,
  };
}

export function dashboardState(overrides: Partial<DashboardSnapshot> = {}): DashboardSnapshot {
  return {
    lang: 'de', threshold: 8, hours: 0, scope: 'all', mode: 'map', zoom: 1, selected: null,
    requests: [{ id: 1, title: 'Update', titleDE: 'Aktualisierung', targets: [1, 2], responses: { '1': 'available' } }],
    surveys: [], messages: [{ id: 2 }], reports: [
      { name: 'Practice Alpha', group: 0, status: 'available', time: '10:00' },
      { name: 'Practice Gamma', group: 1, status: 'unavailable', time: '11:00' },
      { name: 'Synthetic report', group: 0, status: 'available', time: '12:00', synthetic: true },
    ], history: [65, 75], overrides: {}, addedOffices: [], addedDoctors: [], linkedDoctors: [],
    ...overrides,
  };
}

export async function testDashboard(data = dashboardData(), state = dashboardState(), disruptions: Disruption[] = []): Promise<HttpTestingController> {
  TestBed.configureTestingModule({ providers: [provideOperatorApi(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const loading = TestBed.inject(DashboardStore).initialize();
  http.expectOne({ method: 'GET', url: '/api/dashboard/data' }).flush(data);
  http.expectOne({ method: 'GET', url: '/api/dashboard/state' }).flush(state);
  await loading;
  for (const url of ['/api/status', '/api/kvb/notes', '/api/kvb/disruptions']) {
    const request = http.match(req => req.method === 'GET' && req.url === url);
    for (const item of request) item.flush(url === '/api/kvb/disruptions' ? disruptions : []);
  }
  for (const request of http.match(req => req.method === 'GET' && /\/api\/kvb\/messages\/[^/]+\/answers$/.test(req.url))) {
    request.flush({ id: request.request.url.split('/')[4], recipients: 0, answered: 0, counts: {}, answers: [], pending: [] });
  }
  return http;
}

export async function savedDashboard(http: HttpTestingController): Promise<DashboardSnapshot> {
  for (let i = 0; i < 10; i++) {
    await Promise.resolve();
    const requests = http.match(req => req.method === 'PUT' && req.url === '/api/dashboard/state');
    if (requests.length) {
      if (requests.length !== 1) throw new Error('Expected one dashboard state write');
      const request = requests[0];
      const body = request.request.body as DashboardSnapshot;
      request.flush(null);
      return body;
    }
  }
  throw new Error('Expected a dashboard state write');
}
