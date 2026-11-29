import {
  ActivityApi, Configuration, DashboardApi, DisruptionsApi, FetchError, KvbApi,
  NotesApi, ResponseError, StatusApi
} from '@generated';
import type { ApiResponse, CreateMessageRequest, DashboardState } from '@generated';

const failedRequests = new WeakMap<Response, { method: string; path: string }>();
const fetchApi: typeof fetch = async (url, init) => {
  const response = await fetch(url, init);
  if (response.status < 200 || response.status >= 300) {
    const requestUrl = new URL(String(url), window.location.href);
    failedRequests.set(response, { method: init?.method || 'GET', path: requestUrl.pathname + requestUrl.search });
  }
  return response;
};

// Browser-managed Basic credentials are sent only to this page's origin.
const config = new Configuration({
  basePath: window.location.origin,
  credentials: 'same-origin',
  fetchApi,
  headers: { Accept: 'application/json' }
});
const dashboard = new DashboardApi(config);
const status = new StatusApi(config);
const messages = new KvbApi(config);
const notes = new NotesApi(config);
const disruptions = new DisruptionsApi(config);
const activity = new ActivityApi(config);
const csrf = 'XMLHttpRequest' as const;

// Use the generated operations and raw JSON: the dashboard keeps unknown snapshot fields,
// and its existing date cursors and rendering use the exact strings returned by the server.
async function request<T>(operation: Promise<ApiResponse<T>>, json = true, showRequest = false): Promise<any> {
  try {
    const response = await operation;
    return json && response.raw.status !== 204 ? await response.raw.json() : null;
  } catch (error) {
    if (error instanceof ResponseError) {
      const details = failedRequests.get(error.response);
      const message = showRequest && details ? `${details.method} ${details.path} → ${error.response.status}` : `HTTP ${error.response.status}`;
      throw Object.assign(new Error(message), { status: error.response.status });
    }
    if (error instanceof FetchError) throw error.cause;
    throw error;
  }
}

// Generator date parameters serialize via toISOString(). Preserve sub-millisecond cursor
// precision rather than rounding a server timestamp through JavaScript's Date.
const cursor = (value: string): Date => ({ toISOString: () => value } as Date);

const operatorClient = {
  getDashboardData: () => request(dashboard.getDashboardDataRaw({ cache: 'no-store' })),
  getDashboardState: () => request(dashboard.getDashboardStateRaw({ cache: 'no-store' })),
  saveDashboardState: (snapshot: DashboardState) => request(dashboard.saveDashboardStateRaw({ xRequestedWith: csrf, dashboardState: snapshot }), false),
  listStatus: (since: string) => request(status.listStatusRaw({ since: cursor(since) }), true, true),
  createKvbMessage: (body: CreateMessageRequest) => request(messages.createKvbMessageRaw({ xRequestedWith: csrf, createMessageRequest: body }), true, true),
  getKvbMessageAnswers: (id: string) => request(messages.getKvbMessageAnswersRaw({ id }), true, true),
  listKvbNotes: (since: string) => request(notes.listKvbNotesRaw({ since: cursor(since) }), true, true),
  markKvbNoteRead: (id: string) => request(notes.markKvbNoteReadRaw({ id, xRequestedWith: csrf }), false, true),
  listKvbDisruptions: () => request(disruptions.listKvbDisruptionsRaw({ state: 'open' }), true, true),
  resolveKvbDisruption: (id: string) => request(disruptions.resolveKvbDisruptionRaw({ id, xRequestedWith: csrf }), true, true),
  listPracticeActivity: () => request(activity.listPracticeActivityRaw()),
  getPracticeTimeline: (username: string) => request(activity.getPracticeTimelineRaw({ username }))
};

Object.assign(window, { OperatorClient: operatorClient });
