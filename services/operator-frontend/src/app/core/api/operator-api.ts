import { DOCUMENT } from '@angular/common';
import {
  HttpErrorResponse,
  HttpResponse,
  provideHttpClient,
  withFetch,
  withInterceptors,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { Injectable, inject, makeEnvironmentProviders } from '@angular/core';
import { map, tap, type Observable } from 'rxjs';
import { ActivityService } from './generated/api/activity.service';
import { DashboardService } from './generated/api/dashboard.service';
import { DisruptionsService } from './generated/api/disruptions.service';
import { KvbService } from './generated/api/kvb.service';
import { NotesService } from './generated/api/notes.service';
import { StatusService } from './generated/api/status.service';
import { OperatorAuth } from '../operator-auth';
import { BASE_PATH } from './generated/variables';
import type {
  AnswerReport,
  CreateMessageRequest,
  DashboardData,
  DashboardState,
  Disruption,
  MessageSummary,
  PracticeActivity,
  PracticeNote,
  PracticeStatus,
  TimelineEvent,
} from './generated/model/models';

export type * from './generated/model/models';

const CSRF_HEADER = 'XMLHttpRequest' as const;
const CHALLENGE_KEY = 'cc-staff-challenge';

@Injectable({ providedIn: 'root' })
class StaffChallenge {
  private readonly window = inject(DOCUMENT).defaultView;
  private challenged = false;
  private dashboardDataLoaded = false;
  private dashboardStateLoaded = false;

  onUnauthorized(): void {
    if (!this.window || this.challenged) return;
    this.challenged = true;
    try {
      if (this.window.sessionStorage.getItem(CHALLENGE_KEY)) return;
      this.window.sessionStorage.setItem(CHALLENGE_KEY, '1');
    } catch {
      // The in-memory guard still prevents concurrent redirects if storage is unavailable.
    }
    this.window.location.assign('/auth/staff');
  }

  onDashboardLoaded(path: string): void {
    if (this.challenged) return;
    if (path === '/api/dashboard/data') this.dashboardDataLoaded = true;
    if (path === '/api/dashboard/state') this.dashboardStateLoaded = true;
    if (!this.dashboardDataLoaded || !this.dashboardStateLoaded) return;
    try {
      this.window?.sessionStorage.removeItem(CHALLENGE_KEY);
    } catch {
      // Storage is not always available, e.g. in a restricted browser context.
    }
    this.challenged = false;
  }
}

const operatorInterceptor: HttpInterceptorFn = (request, next) => {
  const window = inject(DOCUMENT).defaultView;
  const challenge = inject(StaffChallenge);
  const auth = inject(OperatorAuth);
  if (!window) return next(request);

  const url = new URL(request.url, window.location.href);
  if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
    return next(request);
  }

  const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(request.method.toUpperCase());
  const headers: Record<string, string> = { Accept: 'application/json', ...auth.requestHeaders() };
  if (isWrite) headers['X-Requested-With'] = CSRF_HEADER;
  const dashboardRead = request.method === 'GET' &&
    (url.pathname === '/api/dashboard/data' || url.pathname === '/api/dashboard/state');
  const apiRequest = request.clone({
    setHeaders: headers,
    credentials: 'same-origin',
    withCredentials: false,
    ...(dashboardRead ? { cache: 'no-store' as const } : {}),
  });

  return next(apiRequest).pipe(tap({
    next: event => {
      if (dashboardRead && event instanceof HttpResponse) challenge.onDashboardLoaded(url.pathname);
    },
    error: error => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        if (auth.oidcEnabled()) auth.handleUnauthorized();
        else challenge.onUnauthorized();
      }
    },
  }));
};

/** Install once in the application injector; API URLs stay relative to the page origin. */
export function provideOperatorApi() {
  return makeEnvironmentProviders([
    { provide: BASE_PATH, useValue: '' },
    provideHttpClient(withFetch(), withInterceptors([operatorInterceptor])),
  ]);
}

@Injectable({ providedIn: 'root' })
export class OperatorApi {
  private readonly document = inject(DOCUMENT);
  private readonly dashboard = inject(DashboardService);
  private readonly status = inject(StatusService);
  private readonly kvb = inject(KvbService);
  private readonly notes = inject(NotesService);
  private readonly disruptions = inject(DisruptionsService);
  private readonly activity = inject(ActivityService);

  /**
   * Legacy sign-in uses HTTP Basic, so the server holds no session. This method is used only when
   * runtime OIDC is disabled; it replaces cached Basic credentials with invalid ones and reopens
   * the challenge page.
   */
  async logout(): Promise<void> {
    const window = this.document.defaultView;
    if (!window) return;
    await new Promise<void>(resolve => {
      const request = new window.XMLHttpRequest();
      request.open('GET', '/auth/staff', true, 'logout', 'logout');
      request.onloadend = () => resolve();
      request.send();
    });
    try { window.sessionStorage.removeItem(CHALLENGE_KEY); } catch { /* storage unavailable */ }
    window.location.assign('/auth/staff');
  }

  getDashboardData(): Observable<DashboardData> {
    return this.dashboard.getDashboardData();
  }

  getDashboardState(): Observable<DashboardState> {
    return this.dashboard.getDashboardState();
  }

  saveDashboardState(snapshot: DashboardState): Observable<void> {
    return this.dashboard.saveDashboardState(CSRF_HEADER, snapshot).pipe(map(() => undefined));
  }

  listStatus(since?: string): Observable<PracticeStatus[]> {
    return this.status.listStatus(since);
  }

  createKvbMessage(body: CreateMessageRequest): Observable<MessageSummary> {
    return this.kvb.createKvbMessage(CSRF_HEADER, body);
  }

  getKvbMessageAnswers(id: string): Observable<AnswerReport> {
    return this.kvb.getKvbMessageAnswers(id);
  }

  listKvbNotes(since?: string): Observable<PracticeNote[]> {
    return this.notes.listKvbNotes(since);
  }

  markKvbNoteRead(id: string): Observable<void> {
    return this.notes.markKvbNoteRead(id, CSRF_HEADER).pipe(map(() => undefined));
  }

  listKvbDisruptions(state: 'open' | 'resolved' | 'all' = 'open'): Observable<Disruption[]> {
    return this.disruptions.listKvbDisruptions(state);
  }

  resolveKvbDisruption(id: string): Observable<Disruption> {
    return this.disruptions.resolveKvbDisruption(id, CSRF_HEADER);
  }

  listPracticeActivity(): Observable<PracticeActivity[]> {
    return this.activity.listPracticeActivity();
  }

  getPracticeTimeline(username: string): Observable<TimelineEvent[]> {
    return this.activity.getPracticeTimeline(username);
  }
}
