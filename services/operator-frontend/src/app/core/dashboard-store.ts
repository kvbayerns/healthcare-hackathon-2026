import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import { OperatorApi, type CreateMessageRequest, type DashboardState, type Disruption } from './api/operator-api';
import { selectAudience, type AudienceSelection } from './audience';
import { prepareSnapshot, type CampaignRecord, type DashboardSnapshot } from './state/prepare-snapshot';
import { simulateDemoTick } from './state/demo-simulation';
import type { CampaignDraft } from '../features/composer/composer';

export type { DashboardSnapshot } from './state/prepare-snapshot';
export type OfficeStatus = 'available' | 'unavailable' | 'unknown';

export interface OfficeView {
  id: number;
  name: string;
  cell: number;
  longitude: number;
  latitude: number;
  age: number;
  last: string | null;
  specialty?: number;
  cityIndex?: number;
}

export interface DoctorView {
  id: number;
  office: number;
  specialty: number;
  first: string;
  last: string;
  register: string;
  email?: string | null;
}

export interface DashboardDataView {
  mode: { demo: boolean; switchUrl: string | null };
  regions: [string, string][];
  specialties: [string, string][];
  cells: { id: number; group: number; name: string; path: string; geo?: unknown }[];
  cities: [string, number, number][];
  anchors: [number, number, string][];
  practiceRecords: OfficeView[];
  doctors: DoctorView[];
  offices: number[][];
  proj: { ox: number; oy: number; lon0: number; lat1: number; kx: number; s: number };
}

export interface InboxItem {
  key: string;
  kind: 'note' | 'status' | 'answer';
  name: string;
  text: string;
  at: string;
  read: boolean;
  remote?: string;
  status?: string;
}

interface OutboxItem {
  key: string;
  recId: number | string;
  kind: CampaignDraft['kind'];
  body: CreateMessageRequest;
  queuedNotice?: boolean;
}

function isOutboxItem(value: unknown): value is OutboxItem {
  if (!value || typeof value !== 'object') return false;
  if (!('key' in value) || typeof value.key !== 'string' || !('recId' in value) ||
      (typeof value.recId !== 'string' && typeof value.recId !== 'number') || !('kind' in value) ||
      !['request', 'capacity', 'survey', 'message'].includes(String(value.kind)) || !('body' in value) ||
      !value.body || typeof value.body !== 'object') return false;
  return 'type' in value.body && (value.body.type === 'SURVEY' || value.body.type === 'INFO') &&
    'title' in value.body && typeof value.body.title === 'string';
}

const DEMO_LINKS: [string, number, number][] = [
  ['Praxis Dr. Huber', 12.0960, 49.0180], ['Praxis Dr. Müller', 11.5755, 48.1374],
  ['Praxis Dr. Schmidt', 13.4319, 48.5667], ['Praxis Dr. Weber', 12.1289, 47.8561],
  ['Praxis Dr. Fischer', 11.0775, 49.4527], ['Praxis Dr. Wagner', 9.9534, 49.7913],
];

@Injectable({ providedIn: 'root' })
export class DashboardStore {
  private readonly api = inject(OperatorApi);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dashboardData = signal<DashboardDataView | null>(null);
  private readonly snapshot = signal<DashboardSnapshot | null>(null);
  private readonly clock = signal(Date.now());
  private saveQueue: Promise<void> = Promise.resolve();
  private toastTimer: number | undefined;
  private pollTimer: number | undefined;
  private simulationTimer: number | undefined;
  private pollBusy = false;
  private flushing: Promise<void> | null = null;
  private lastCampaignId = 0;

  readonly data = this.dashboardData.asReadonly();
  readonly state = this.snapshot.asReadonly();
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saveError = signal<string | null>(null);
  readonly toast = signal<string | null>(null);
  readonly composer = signal<{ kind: CampaignDraft['kind']; recipientName?: string; selection?: AudienceSelection } | null>(null);
  readonly online = signal(false);
  readonly connectionError = signal<string | null>(null);
  readonly disruptions = signal<Disruption[]>([]);
  readonly focusOffice = signal<number | null>(null);
  readonly inbox = computed(() => (this.snapshot()?.ccInbox ?? []) as InboxItem[]);
  readonly queued = computed(() => this.snapshot()?.ccOutbox?.length ?? 0);
  readonly demo = computed(() => this.dashboardData()?.mode.demo === true);
  private readonly linkedNames = computed(() => this.demoOfficeNames());
  readonly offices = computed(() => this.dashboardData()?.practiceRecords ?? []);
  readonly doctors = computed(() => this.dashboardData()?.doctors ?? []);
  readonly visibleOffices = computed(() => {
    const data = this.dashboardData();
    const scope = this.snapshot()?.['scope'];
    if (!data) return [];
    return scope === 'all' || scope == null ? this.offices() :
      this.offices().filter(office => data.cells[office.cell]?.group === Number(scope));
  });
  readonly visibleDoctors = computed(() => {
    const ids = new Set(this.visibleOffices().map(office => office.id));
    return this.doctors().filter(doctor => ids.has(doctor.office));
  });

  async initialize(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const { data, state } = await firstValueFrom(forkJoin({
        data: this.api.getDashboardData(),
        state: this.api.getDashboardState(),
      }));
      this.dashboardData.set(data as unknown as DashboardDataView);
      this.snapshot.set(prepareSnapshot(state as unknown as DashboardSnapshot, data.mode.demo === true));
      this.document.documentElement.lang = state.lang;
      this.startPolling();
    } catch (error) {
      this.loadError.set(error instanceof Error ? error.message : String(error));
    } finally {
      this.loading.set(false);
    }
  }

  text(en: string, de: string): string {
    return this.snapshot()?.lang === 'de' ? de : en;
  }

  officeStatus(office: OfficeView): OfficeStatus {
    const state = this.snapshot();
    if (!state) return 'unknown';
    const raw = state.overrides[String(office.id)];
    const override = raw && typeof raw === 'object' ? raw as Record<string, unknown> : null;
    if (override?.['synthetic'] === true && !this.demo()) return 'unknown';
    const status = override?.['last'] ?? office.last;
    if (status !== 'available' && status !== 'unavailable') return 'unknown';
    const atMs = override?.['atMs'];
    if (typeof atMs === 'number' && Number.isFinite(atMs)) {
      return this.clock() - atMs < state.threshold * 3_600_000 ? status : 'unknown';
    }
    if (!this.demo()) return 'unknown';
    const at = override?.['at'];
    const age = typeof at === 'number' ? state.hours - at : office.age + state.hours;
    return Number.isFinite(age) && age < state.threshold ? status : 'unknown';
  }

  /** Clone every snapshot at enqueue time so concurrent UI changes retain write order. */
  change(update: (state: DashboardSnapshot) => void): void {
    const current = this.snapshot();
    if (!current) return;
    const next = structuredClone(current);
    update(next);
    this.commitSnapshot(next);
  }

  private commitSnapshot(next: DashboardSnapshot): void {
    this.snapshot.set(next);
    this.document.documentElement.lang = next.lang;
    const outgoing = structuredClone(next) as unknown as DashboardState;
    this.saveQueue = this.saveQueue.then(async () => {
      await firstValueFrom(this.api.saveDashboardState(outgoing));
      this.saveError.set(null);
    }).catch(error => {
      this.saveError.set(error instanceof Error ? error.message : String(error));
      this.notify(this.text('Could not save dashboard changes.', 'Dashboard-Änderungen konnten nicht gespeichert werden.'));
    });
  }

  setScope(scope: string): void {
    this.change(state => {
      state['scope'] = scope;
      state['selected'] = null;
      state['listPage'] = 0;
    });
  }

  navigate(page: string): void {
    this.change(state => {
      state['page'] = page;
      state['search'] = '';
      state['listPage'] = 0;
    });
    this.document.defaultView?.scrollTo({ top: 0, behavior: 'instant' });
  }

  notify(message: string): void {
    this.toast.set(message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 3200);
  }

  openComposer(kind: CampaignDraft['kind'], recipientName?: string, selection?: AudienceSelection): void {
    this.composer.set({ kind, recipientName, selection });
  }

  practiceNameFor(office: OfficeView): string {
    return this.linkedNames().get(office.id) ?? office.name;
  }

  private demoOfficeNames(): Map<number, string> {
    const offices = this.dashboardData()?.practiceRecords ?? [];
    const names = new Map<number, string>();
    if (!this.demo()) return names;
    for (const [name, longitude, latitude] of DEMO_LINKS) {
      let nearest: OfficeView | undefined;
      let distance = Infinity;
      for (const office of offices) {
        const d = (office.longitude - longitude) ** 2 + (office.latitude - latitude) ** 2;
        if (d < distance) { distance = d; nearest = office; }
      }
      if (nearest) names.set(nearest.id, name);
    }
    return names;
  }

  async sendCampaign(draft: CampaignDraft): Promise<void> {
    const data = this.data();
    if (!data || !this.state()) throw new Error('Dashboard is not loaded');
    const selected = selectAudience({ offices: this.offices(), doctors: this.doctors(), cells: data.cells }, draft.selection);
    const officeNames = selected.offices.map(office => this.linkedNames().get(office.id) ?? office.name);
    if (officeNames.some(name => !name)) throw new Error(this.text('A selected practice has no name.', 'Eine ausgewählte Praxis hat keinen Namen.'));
    const recipients = [...new Set([...officeNames.filter((name): name is string => typeof name === 'string'), ...selected.names])];
    if (!recipients.length) throw new Error(this.text('Select at least one practice.', 'Wählen Sie mindestens eine Praxis.'));
    const title = draft.title.trim();
    const text = draft.text.trim();
    const survey = draft.kind !== 'message';
    if (!title || !text || title.length > 120 || text.length > (survey ? 120 : 2000)) {
      throw new Error(this.text('Check the title and message length.', 'Prüfen Sie Titel und Textlänge.'));
    }
    const body: CreateMessageRequest = {
      type: survey ? 'SURVEY' : 'INFO',
      title: survey ? text : title,
      body: survey ? (selected.target?.label ?? title) : text,
      options: survey ? (draft.kind === 'request' ? ['Geöffnet', 'Eingeschränkt', 'Geschlossen'] : ['Ja', 'Nein', 'Unklar']) : [],
      recipients,
      target: selected.target,
    };
    const id = this.lastCampaignId = Math.max(Date.now(), this.lastCampaignId + 1);
    const kind = draft.kind;
    const record: CampaignRecord = {
      id, title, source: 'backend', targets: [...selected.offices.map(office => office.id), ...selected.names.map(name => `name:${name}`)],
      responses: {}, time: new Date().toLocaleTimeString(), ...(this.demo() ? { demoStream: true } : {}),
      ...(kind === 'message' || kind === 'request' ? { body: text } : { question: text }),
      ...(kind === 'capacity' ? { kind: 'capacity' } : {}),
    };
    const job: OutboxItem = { key: crypto.randomUUID(), recId: id, kind, body };
    this.change(state => {
      if (kind === 'request') state.requests.push(record);
      else if (kind === 'message') state.messages.push(record);
      else state.surveys.unshift(record);
      (state.ccOutbox ??= []).push(job);
    });
    await this.saveQueue;
    if (this.saveError()) throw new Error(this.text('Could not save the pending message.', 'Die wartende Nachricht konnte nicht gespeichert werden.'));
    this.notify(this.text('Message queued for the backend; delivery is not yet confirmed.', 'Nachricht für das Backend vorgemerkt; Zustellung noch nicht bestätigt.'));
    await this.flushOutbox();
    this.navigate(kind === 'request' ? 'requests' : 'messages');
  }

  private flushOutbox(): Promise<void> {
    if (this.flushing) return this.flushing;
    this.flushing = this.deliverOutbox().finally(() => { this.flushing = null; });
    return this.flushing;
  }

  private async deliverOutbox(): Promise<void> {
    while (true) {
      const job = this.state()?.ccOutbox?.[0];
      if (!job) return;
      if (!isOutboxItem(job)) {
        this.notify(this.text('A queued message is invalid and cannot be sent.', 'Eine wartende Nachricht ist ungültig und kann nicht gesendet werden.'));
        return;
      }
      try {
        const response = await firstValueFrom(this.api.createKvbMessage(job.body));
        this.change(state => {
          const record = [...state.requests, ...state.surveys, ...state.messages].find(item => item.id === job.recId);
          if (record) { record.remote = response.id; record.remoteKind = job.kind; record.remoteGone = false; record.rejected = false; }
          state.ccOutbox = (state.ccOutbox ?? []).filter(entry => !isOutboxItem(entry) || entry.key !== job.key);
        });
        if (job.queuedNotice) this.notify(this.text('Queued message accepted by backend; delivery is not confirmed.', 'Wartende Nachricht vom Backend angenommen; Zustellung nicht bestätigt.'));
      } catch (error) {
        if (error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500 && error.status !== 401) {
          this.change(state => {
            const record = [...state.requests, ...state.surveys, ...state.messages].find(item => item.id === job.recId);
            if (record) record.rejected = true;
            state.ccOutbox = (state.ccOutbox ?? []).filter(entry => !isOutboxItem(entry) || entry.key !== job.key);
          });
          this.notify(this.text('The backend rejected the message. Nothing was delivered.', 'Das Backend hat die Nachricht abgelehnt. Nichts zugestellt.'));
        } else {
          if (!job.queuedNotice) {
            this.change(state => {
              const pending = (state.ccOutbox ?? []).find(entry => isOutboxItem(entry) && entry.key === job.key);
              if (!isOutboxItem(pending)) return;
              if (pending) pending.queuedNotice = true;
            });
            this.notify(this.text('Message queued; the backend could not accept it yet.', 'Nachricht vorgemerkt; das Backend konnte sie noch nicht annehmen.'));
          }
          return;
        }
      }
      await this.saveQueue;
      if (this.saveError()) return;
    }
  }

  private startPolling(): void {
    if (this.pollTimer !== undefined) clearInterval(this.pollTimer);
    if (this.simulationTimer !== undefined) clearInterval(this.simulationTimer);
    this.pollTimer = setInterval(() => { this.refreshClock(); void this.poll(); }, 4000);
    if (this.demo()) this.simulationTimer = setInterval(() => this.advanceDemo(), 900);
    this.destroyRef.onDestroy(() => { clearInterval(this.pollTimer); clearInterval(this.simulationTimer); });
    void this.poll();
  }

  private advanceDemo(): void {
    const current = this.state();
    if (!current || !this.demo() || ![current.requests, current.surveys, current.messages].some(records => records.some(record => record.demoStream && !record['demoStreamDone']))) return;
    const next = structuredClone(current);
    if (simulateDemoTick(next, this.offices(), this.data()?.cells ?? [], new Set(this.linkedNames().keys()), true, Date.now())) this.commitSnapshot(next);
  }

  simulateSurvey(id: CampaignRecord['id']): void {
    if (!this.demo()) return;
    const survey = this.state()?.surveys.find(item => item.id === id);
    if (!survey) return;
    const linked = this.linkedNames();
    const offices = new Set(this.offices().map(office => office.id));
    const pending = (survey.targets ?? []).filter((target): target is number =>
      typeof target === 'number' && offices.has(target) && !linked.has(target) && survey.responses?.[String(target)] === undefined);
    if (!pending.length) return;
    this.change(state => {
      const current = state.surveys.find(item => item.id === id);
      if (!current) return;
      current.responses ??= {};
      const values = ['yes', 'no', 'no', 'no', 'unaware'];
      for (const target of pending) current.responses[String(target)] = values[((Math.imul(target, 7919) ^ Number(id)) >>> 0) % values.length];
    });
  }

  async poll(): Promise<void> {
    if (this.pollBusy || this.document.hidden || !this.state()) return;
    this.pollBusy = true;
    try {
      const state = this.state();
      if (!state) return;
      const since = state.apiSince ?? new Date(Date.now() - 86_400_000).toISOString();
      const notesSince = state.notesSince ?? new Date(Date.now() - 86_400_000).toISOString();
      const pendingAnswers = [...state.requests, ...state.surveys].filter(record => record.remote && !record.remoteGone && record.remoteKind !== 'message');
      const results = await Promise.allSettled([
        this.pollStatuses(since), this.pollNotes(notesSince), this.pollDisruptions(),
        ...pendingAnswers.map(record => this.pollAnswers(record)),
      ]);
      const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
      this.online.set(failures.length === 0);
      this.connectionError.set(failures.length ? failures.map(result => String(result.reason)).join(' · ') : null);
      await this.flushOutbox();
    } finally {
      this.pollBusy = false;
    }
  }

  private async pollStatuses(since: string): Promise<void> {
    const rows = await firstValueFrom(this.api.listStatus(since));
    if (!rows.length) return;
    this.change(state => {
      for (const row of [...rows].reverse()) {
        if (!state.apiSince || row.updatedAt > state.apiSince) state.apiSince = row.updatedAt;
        const status = row.status === 'CLOSED' ? 'unavailable' : 'available';
        this.addInbox(state, { key: `s${row.id}@${row.updatedAt}`, kind: 'status', name: row.practiceName,
          text: row.message ?? '', status: row.status, at: row.updatedAt, read: false });
        const office = this.findLinkedOffice(row.practiceName);
        if (office) this.applyStatus(state, office, status, row.updatedAt, row.practiceName, row.status === 'LIMITED');
        else state.reports.unshift({ name: row.practiceName, status, time: row.updatedAt });
        state.updated = row.updatedAt;
      }
    });
  }

  private async pollNotes(since: string): Promise<void> {
    const rows = await firstValueFrom(this.api.listKvbNotes(since));
    if (!rows.length) return;
    this.change(state => {
      for (const note of [...rows].reverse()) {
        if (!state.notesSince || note.sentAt > state.notesSince) state.notesSince = note.sentAt;
        this.addInbox(state, { key: `n${note.id}@${note.sentAt}`, kind: 'note', remote: note.id,
          name: note.practiceName, text: note.text, at: note.sentAt, read: note.read });
      }
    });
  }

  private async pollDisruptions(): Promise<void> {
    this.disruptions.set(await firstValueFrom(this.api.listKvbDisruptions()));
  }

  private async pollAnswers(record: CampaignRecord): Promise<void> {
    try {
      const report = await firstValueFrom(this.api.getKvbMessageAnswers(String(record.remote)));
      if (!report.answers.length) return;
      this.change(state => {
        const current = [...state.requests, ...state.surveys].find(item => item.id === record.id);
        if (!current) return;
        current.remoteAnswers ??= {};
        current.responses ??= {};
        for (const answer of report.answers) {
          if (current.remoteAnswers[answer.practiceName] === answer.answer) continue;
          current.remoteAnswers[answer.practiceName] = answer.answer;
          this.addInbox(state, { key: `a${current.remote}:${answer.practiceName}:${answer.answer}@${answer.answeredAt}`,
            kind: 'answer', name: answer.practiceName, text: `${answer.answer} · ${current.title ?? ''}`, at: answer.answeredAt, read: false });
          const office = this.findLinkedOffice(answer.practiceName);
          const target = office && current.targets?.includes(office.id) ? office.id : `name:${answer.practiceName}`;
          const values: Record<string, string> = current.remoteKind === 'request'
            ? { 'Geöffnet': 'available', 'Eingeschränkt': 'available', 'Geschlossen': 'unavailable' }
            : { 'Ja': 'yes', 'Nein': 'no', 'Unklar': 'unaware' };
          const value = values[answer.answer];
          if (value && current.targets?.includes(target)) current.responses[String(target)] = value;
          if (office && current.remoteKind === 'request' && (value === 'available' || value === 'unavailable')) {
            this.applyStatus(state, office, value, answer.answeredAt, answer.practiceName, answer.answer === 'Eingeschränkt');
          }
        }
      });
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 404) throw error;
      this.change(state => {
        const current = [...state.requests, ...state.surveys].find(item => item.id === record.id);
        if (current) current.remoteGone = true;
      });
    }
  }

  private findLinkedOffice(name: string): OfficeView | undefined {
    const linked = this.linkedNames();
    return this.offices().find(office => linked.get(office.id) === name);
  }

  officeForPractice(name: string): OfficeView | undefined {
    return this.findLinkedOffice(name);
  }

  private addInbox(state: DashboardSnapshot, item: InboxItem): void {
    const inbox = (state.ccInbox ??= []) as InboxItem[];
    if (inbox.some(entry => entry.key === item.key)) return;
    inbox.unshift(item);
    state.ccInbox = inbox.slice(0, 200);
    const names = (state.ccAppNames ??= []) as string[];
    if (!names.includes(item.name)) names.push(item.name);
  }

  private applyStatus(state: DashboardSnapshot, office: OfficeView, status: 'available' | 'unavailable', at: string, name: string, limited: boolean): void {
    const atMs = Date.parse(at);
    const previous = state.overrides[String(office.id)];
    if (!Number.isFinite(atMs)) return;
    if (previous && typeof previous === 'object' && 'atMs' in previous && typeof previous.atMs === 'number' &&
        (!('synthetic' in previous) || previous.synthetic !== true) && previous.atMs > atMs) return;
    state.overrides[String(office.id)] = { last: status, atMs, limited };
    state.reports.unshift({ name, group: this.data()?.cells[office.cell]?.group, status, time: at });
    state.reports = state.reports.slice(0, 100);
  }

  async markRead(item: InboxItem): Promise<void> {
    if (item.kind === 'note' && item.remote) await firstValueFrom(this.api.markKvbNoteRead(item.remote));
    this.change(state => {
      const found = ((state.ccInbox ?? []) as InboxItem[]).find(entry => entry.key === item.key);
      if (found) found.read = true;
    });
  }

  async closeDisruption(id: string): Promise<void> {
    await firstValueFrom(this.api.resolveKvbDisruption(id));
    this.disruptions.update(items => items.filter(item => item.id !== id));
    this.change(state => {
      state.ccProposals = (state.ccProposals ?? []).filter(item =>
        !item || typeof item !== 'object' || !('disruptionId' in item) || item.disruptionId !== id);
    });
  }
  /** Re-evaluate time-sensitive availability without changing the saved snapshot. */
  refreshClock(): void {
    this.clock.set(Date.now());
  }
}
