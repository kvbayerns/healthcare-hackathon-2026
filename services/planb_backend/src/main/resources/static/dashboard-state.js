'use strict';
// Persist demo evidence only when the server explicitly enables the demo.
function prepareDashboardState(state, demo) {
  if (demo === true) {
    // P0 may already have archived the original seed before demo mode was exposed.
    if (state.legacyDemo) {
      const old = state.legacyDemo;
      for (const key of ['requests', 'surveys', 'messages']) {
        const existing = new Set((state[key] || []).map(r => r.id));
        state[key] = [...(old[key] || []).filter(r => !existing.has(r.id)).map(r => { const copy = { ...r }; delete copy.remote; delete copy.remoteKind; return copy; }), ...(state[key] || [])];
      }
      for (const [key, archived] of [['overrides', 'overrides'], ['reports', 'reports'], ['history', 'history'], ['ccFeed', 'feed'], ['ccProposals', 'proposals'], ['incidents', 'incidents']]) {
        if (key === 'overrides') state.overrides = { ...(old.overrides || {}), ...(state.overrides || {}) };
        else state[key] = [...(old[archived] || []), ...(state[key] || [])];
      }
      delete state.legacyDemo;
    }
    state.demoEvidence = true;
    state.threshold = Math.min(168, Math.max(1, Number(state.threshold) || 8));
    return state;
  }
  if (state.evidenceVersion !== 1 || state.demoEvidence === true || ['requests', 'surveys', 'messages'].some(key => (state[key] || []).some(r => r.demoStream === true))) {
    const hasLegacy = ['requests', 'surveys', 'messages', 'reports', 'history', 'ccFeed', 'ccProposals', 'incidents', 'ccOutbox'].some(key => state[key]?.length) || Object.keys(state.overrides || {}).length;
    if (hasLegacy) state.legacyDemo = {
      requests: state.requests, surveys: state.surveys, messages: state.messages,
      overrides: state.overrides, reports: state.reports, history: state.history,
      feed: state.ccFeed, proposals: state.ccProposals, incidents: state.incidents,
      outbox: state.ccOutbox
    };
    // Neither provenance nor the destination server of old campaigns can be proved.
    state.requests = [];
    state.surveys = [];
    state.messages = [];
    state.ccOutbox = [];
    state.incidents = [];
    state.ccInbox = [];
    state.ccAppNames = [];
    state.proposal = 'none';
    state.evidenceVersion = 1;
    delete state.demoEvidence;
  }
  // Re-fetch evidence rather than trusting persisted responses or old status overrides.
  for (const r of [...state.requests, ...state.surveys]) { r.responses = {}; r.remoteAnswers = {}; }
  state.overrides = {};
  state.reports = [];
  state.history = [];
  state.newReports = 0;
  state.hours = 0;
  state.updated = '';
  state.ccFeed = [];
  state.ccProposals = [];
  state.threshold = Math.min(168, Math.max(1, Number(state.threshold) || 8));
  delete state.apiSince;
  delete state.notesSince;
  return state;
}
