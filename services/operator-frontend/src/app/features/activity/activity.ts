import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { OperatorApi, type PracticeActivity, type TimelineEvent } from '../../core/api/operator-api';
import { DashboardStore } from '../../core/dashboard-store';

type Filter = 'all' | 'offline' | 'noreply' | 'disruption' | 'never' | 'blocked';

@Component({
  selector: 'app-activity',
  templateUrl: './activity.html',
  styleUrl: './activity.scss',
})
export class Activity implements OnInit, OnDestroy {
  readonly store = inject(DashboardStore);
  private readonly api = inject(OperatorApi);
  private timer: number | undefined;
  readonly rows = signal<PracticeActivity[] | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly filter = signal<Filter>('all');
  readonly open = signal<string | null>(null);
  readonly timeline = signal<TimelineEvent[] | null>(null);
  readonly filters: { key: Filter; en: string; de: string }[] = [
    { key: 'all', en: 'All', de: 'Alle' },
    { key: 'offline', en: 'Offline', de: 'Offline' },
    { key: 'noreply', en: 'No reply > 1 h', de: 'Keine Antwort > 1 h' },
    { key: 'disruption', en: 'Open disruptions', de: 'Offene Störungen' },
    { key: 'never', en: 'Never signed in', de: 'Nie angemeldet' },
    { key: 'blocked', en: 'Blocked', de: 'Gesperrt' },
  ];
  readonly visible = computed(() => (this.rows() ?? []).filter(row => this.matches(row, this.filter())));
  readonly selected = computed(() => (this.rows() ?? []).find(row => row.username === this.open()));

  ngOnInit(): void {
    void this.refresh();
    this.timer = setInterval(() => { if (!document.hidden) void this.refresh(); }, 15_000);
  }
  ngOnDestroy(): void { clearInterval(this.timer); }

  matches(row: PracticeActivity, filter: Filter): boolean {
    switch (filter) {
      case 'offline': return !row.online && !!row.lastSeenAt;
      case 'noreply': return (row.oldestUnansweredSeconds ?? 0) > 3600;
      case 'disruption': return row.openDisruptions > 0;
      case 'never': return !row.lastSeenAt;
      case 'blocked': return row.blocked;
      default: return true;
    }
  }

  async refresh(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      this.rows.set(await firstValueFrom(this.api.listPracticeActivity()));
      const name = this.open();
      if (name) {
        const events = await firstValueFrom(this.api.getPracticeTimeline(name));
        if (this.open() === name) this.timeline.set(events);
      }
      this.error.set('');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : String(error));
    } finally { this.busy.set(false); }
  }

  async showTimeline(username: string): Promise<void> {
    if (this.open() === username) { this.open.set(null); this.timeline.set(null); return; }
    this.open.set(username);
    this.timeline.set(null);
    try {
      const events = await firstValueFrom(this.api.getPracticeTimeline(username));
      if (this.open() === username) this.timeline.set(events);
    } catch (error) { this.error.set(error instanceof Error ? error.message : String(error)); }
  }

  showOnMap(name: string): void {
    const office = this.store.officeForPractice(name);
    if (!office) return;
    this.store.focusOffice.set(office.id);
    this.store.navigate('live');
  }

  duration(seconds: number | null | undefined): string {
    if (seconds == null) return '–';
    const s = Math.max(0, Math.round(seconds));
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : m ? `${m} min` : `${s} s`;
  }

  when(iso: string | null | undefined): string {
    return iso ? new Date(iso).toLocaleString(this.store.state()?.lang === 'de' ? 'de-DE' : 'en-GB') : this.store.text('never', 'nie');
  }
}
