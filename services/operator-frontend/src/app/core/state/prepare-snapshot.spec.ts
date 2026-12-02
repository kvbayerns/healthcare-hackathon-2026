import { describe, expect, it } from 'vitest';
import { prepareSnapshot, type DashboardSnapshot } from './prepare-snapshot';

function snapshot(): DashboardSnapshot {
  return {
    lang: 'de', threshold: 8, hours: 0,
    requests: [], surveys: [], messages: [], reports: [], history: [],
    addedOffices: [], addedDoctors: [], linkedDoctors: [], overrides: {},
  };
}

describe('dashboard snapshot preparation', () => {
  it('archives untrusted demo campaigns and never replays their outbox in production', () => {
    const state = snapshot();
    state.requests = [{ id: 1, demoStream: true, responses: { '1': 'available' } }];
    state.ccOutbox = [{ message: 'old' }];
    state.apiSince = '2026-01-01T00:00:00Z';
    state['unrecognized'] = { preserved: true };

    prepareSnapshot(state, false);

    expect(state.requests).toEqual([]);
    expect(state.ccOutbox).toEqual([]);
    expect(state.legacyDemo?.requests?.[0]?.id).toBe(1);
    expect(state.legacyDemo?.outbox).toEqual([{ message: 'old' }]);
    expect(state.apiSince).toBeUndefined();
    expect(state['unrecognized']).toEqual({ preserved: true });
  });

  it('restores archived demo records without duplicate IDs or remote delivery state', () => {
    const state = snapshot();
    state.requests = [{ id: 1, title: 'current' }];
    state.legacyDemo = {
      requests: [{ id: 1, title: 'duplicate' }, { id: 2, remote: 'stale', remoteKind: 'request' }],
      overrides: { '1': { last: 'available' } },
    };
    state.overrides = { '1': { last: 'unavailable' } };

    prepareSnapshot(state, true);

    expect(state.requests).toEqual([{ id: 2 }, { id: 1, title: 'current' }]);
    expect(state.overrides['1']).toEqual({ last: 'unavailable' });
    expect(state.demoEvidence).toBe(true);
    expect(state.legacyDemo).toBeUndefined();
  });

  it('clears stale responses but retains current campaigns on a trusted production reload', () => {
    const state = snapshot();
    state.evidenceVersion = 1;
    state.requests = [{ id: 4, responses: { '1': 'available' }, remoteAnswers: { p: 'yes' } }];
    state.reports = [{ name: 'Old report' }];

    prepareSnapshot(state, false);

    expect(state.requests).toEqual([{ id: 4, responses: {}, remoteAnswers: {} }]);
    expect(state.reports).toEqual([]);
  });
});
