export interface CampaignRecord {
  id: string | number;
  title?: string;
  body?: string;
  question?: string;
  place?: string;
  time?: string;
  targets?: (number | string)[];
  rejected?: boolean;
  remoteGone?: boolean;
  source?: string;
  read?: number;
  responses?: Record<string, unknown>;
  remoteAnswers?: Record<string, unknown>;
  demoStream?: boolean;
  remote?: string | number;
  remoteKind?: string;
  [key: string]: unknown;
}

interface ArchivedDemo {
  requests?: CampaignRecord[];
  surveys?: CampaignRecord[];
  messages?: CampaignRecord[];
  overrides?: Record<string, unknown>;
  reports?: unknown[];
  history?: unknown[];
  feed?: unknown[];
  proposals?: unknown[];
  incidents?: unknown[];
  outbox?: unknown[];
}

export interface DashboardSnapshot {
  lang: string;
  threshold: number;
  hours: number;
  requests: CampaignRecord[];
  surveys: CampaignRecord[];
  messages: CampaignRecord[];
  reports: unknown[];
  history: unknown[];
  addedOffices: unknown[];
  addedDoctors: unknown[];
  linkedDoctors: unknown[];
  overrides: Record<string, unknown>;
  ccFeed?: unknown[];
  ccProposals?: unknown[];
  ccOutbox?: unknown[];
  incidents?: unknown[];
  ccInbox?: unknown[];
  ccAppNames?: unknown[];
  legacyDemo?: ArchivedDemo;
  evidenceVersion?: number;
  demoEvidence?: boolean;
  apiSince?: string;
  notesSince?: string;
  newReports?: number;
  updated?: string;
  proposal?: string;
  [key: string]: unknown;
}

/** Preserve known live data while preventing legacy synthetic evidence from appearing in production. */
export function prepareSnapshot(state: DashboardSnapshot, demo: boolean): DashboardSnapshot {
  if (demo) {
    const old = state.legacyDemo;
    if (old) {
      for (const key of ['requests', 'surveys', 'messages'] as const) {
        const existing = new Set(state[key].map(record => record.id));
        const restored = (old[key] ?? []).filter(record => !existing.has(record.id)).map(record => {
          const copy = { ...record };
          delete copy.remote;
          delete copy.remoteKind;
          return copy;
        });
        state[key] = [...restored, ...state[key]];
      }
      state.overrides = { ...old.overrides, ...state.overrides };
      state.reports = [...(old.reports ?? []), ...state.reports];
      state.history = [...(old.history ?? []), ...state.history];
      state.ccFeed = [...(old.feed ?? []), ...(state.ccFeed ?? [])];
      state.ccProposals = [...(old.proposals ?? []), ...(state.ccProposals ?? [])];
      state.incidents = [...(old.incidents ?? []), ...(state.incidents ?? [])];
      delete state.legacyDemo;
    }
    state.demoEvidence = true;
  } else {
    if (state.evidenceVersion !== 1 || state.demoEvidence === true ||
        [state.requests, state.surveys, state.messages].some(records => records.some(record => record.demoStream === true))) {
      const hasLegacy = [state.requests, state.surveys, state.messages, state.reports, state.history,
        state.ccFeed, state.ccProposals, state.incidents, state.ccOutbox].some(records => records?.length) ||
        Object.keys(state.overrides).length > 0;
      if (hasLegacy) {
        state.legacyDemo = {
          requests: state.requests, surveys: state.surveys, messages: state.messages,
          overrides: state.overrides, reports: state.reports, history: state.history,
          feed: state.ccFeed, proposals: state.ccProposals, incidents: state.incidents, outbox: state.ccOutbox,
        };
      }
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
    for (const record of [...state.requests, ...state.surveys]) {
      record.responses = {};
      record.remoteAnswers = {};
    }
    state.overrides = {};
    state.reports = [];
    state.history = [];
    state.newReports = 0;
    state.hours = 0;
    state.updated = '';
    state.ccFeed = [];
    state.ccProposals = [];
    delete state.apiSince;
    delete state.notesSince;
  }
  state.threshold = Math.min(168, Math.max(1, Number(state.threshold) || 8));
  return state;
}
