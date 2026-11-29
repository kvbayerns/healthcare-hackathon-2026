import { describe, expect, it } from 'vitest';
import { simulateDemoTick } from './demo-simulation';
import type { DashboardSnapshot } from './prepare-snapshot';
import type { OfficeView } from '../dashboard-store';

const offices: OfficeView[] = [1, 2, 3].map(id => ({ id, name: `Praxis ${id}`, cell: 0, longitude: 12, latitude: 49, age: 0, last: 'available' }));
const cells = [{ group: 0 }];
function state(): DashboardSnapshot {
  return { lang: 'de', threshold: 8, hours: 0, requests: [], surveys: [], messages: [], reports: [], history: [],
    addedOffices: [], addedDoctors: [], linkedDoctors: [], overrides: {} };
}

describe('demo campaign simulation', () => {
  it('never simulates responses in production', () => {
    const snapshot = state();
    snapshot.requests.push({ id: 1, demoStream: true, targets: [1, 2], responses: {} });
    expect(simulateDemoTick(snapshot, offices, cells, new Set(), false, 1_000)).toBe(false);
    expect(snapshot.requests[0].responses).toEqual({});
    expect(snapshot.overrides).toEqual({});
  });

  it('simulates only unlinked unanswered practices and never replaces a real status', () => {
    const snapshot = state();
    snapshot.requests.push({ id: 2, demoStream: true, targets: [1, 2, 3], responses: { '3': 'unavailable' } });
    snapshot.overrides['2'] = { last: 'available', atMs: 900 };
    expect(simulateDemoTick(snapshot, offices, cells, new Set([1]), true, 1_000)).toBe(true);
    expect(snapshot.requests[0].responses?.['1']).toBeUndefined();
    expect(snapshot.requests[0].responses?.['2']).toBeDefined();
    expect(snapshot.requests[0].responses?.['3']).toBe('unavailable');
    expect(snapshot.overrides['2']).toEqual({ last: 'available', atMs: 900 });
  });
  it('resumes saved survey responses and message-open counts in demo mode', () => {
    const snapshot = state();
    snapshot.surveys.push({ id: 3, demoStream: true, targets: [1, 2, 3], responses: { '1': 'no' } });
    snapshot.messages.push({ id: 4, demoStream: true, targets: [1, 2], read: 0 });
    expect(simulateDemoTick(snapshot, offices, cells, new Set(), true, 1_000)).toBe(true);
    expect(snapshot.surveys[0].responses?.['1']).toBe('no');
    expect(snapshot.surveys[0].responses?.['2']).toBeDefined();
    expect(snapshot.messages[0].read).toBe(1);
  });
});
