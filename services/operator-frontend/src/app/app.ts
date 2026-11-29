import { DOCUMENT } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { DashboardStore, type InboxItem } from './core/dashboard-store';
import { OperatorApi } from './core/api/operator-api';
import { OperatorAuth } from './core/operator-auth';
import { Overview } from './features/overview/overview';
import { Heatmap } from './features/heatmap/heatmap';
import { LiveMap } from './features/live-map/live-map';
import { Activity } from './features/activity/activity';
import { Register } from './features/register/register';
import { Reports } from './features/reports/reports';
import { Settings } from './features/settings/settings';
import { Campaigns } from './features/campaigns/campaigns';
import { Composer } from './features/composer/composer';
import { NewCampaign } from './features/new-campaign/new-campaign';

type NoticeFilter = 'all' | 'unread' | 'note' | 'status' | 'answer';

@Component({
  selector: 'app-root',
  imports: [Overview, Heatmap, LiveMap, Activity, Register, Reports, Settings, Campaigns, Composer, NewCampaign],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  readonly store = inject(DashboardStore);
  private readonly document = inject(DOCUMENT);
  private readonly api = inject(OperatorApi);
  readonly auth = inject(OperatorAuth);
  readonly navGroups = [
    { en: 'Situation', de: 'Lage', items: [
      { page: 'overview', en: 'Overview', de: 'Übersicht', icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
      { page: 'live', en: 'Crisis map', de: 'Lagekarte', icon: 'M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2' },
      { page: 'map', en: 'Map (heatmap)', de: 'Karte (Heatmap)', icon: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14' },
      { page: 'activity', en: 'Practice activity', de: 'Praxis-Aktivität', icon: 'M3 12h4l3-8 4 16 3-8h4' },
    ] },
    { en: 'Communication', de: 'Kommunikation', items: [
      { page: 'messages', en: 'Message campaigns', de: 'Meldungen', icon: 'M3 6h18v12H3zM3 7l9 6 9-6' },
      { page: 'requests', en: 'Status requests', de: 'Statusabfragen', icon: 'M4 4h16v12H8l-4 4zM9 10l2 2 4-4' },
      { page: 'add', en: 'Create new', de: 'Neu anlegen', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M8 12h8' },
    ] },
    { en: 'Administration', de: 'Verwaltung', items: [
      { page: 'register', en: 'Practices & doctors', de: 'Praxen & Ärzte', icon: 'M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
      { page: 'reports', en: 'Reports & statistics', de: 'Berichte & Statistik', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
      { page: 'settings', en: 'Settings', de: 'Einstellungen', icon: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6' },
    ] },
  ];
  readonly navigation = this.navGroups.flatMap(group => group.items);
  readonly icons = {
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',
    bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
  };
  readonly notificationsOpen = signal(false);
  readonly noticeFilter = signal<NoticeFilter>('all');
  readonly noticeFilters: { key: NoticeFilter; en: string; de: string }[] = [
    { key: 'all', en: 'All', de: 'Alle' },
    { key: 'unread', en: 'Unread', de: 'Ungelesen' },
    { key: 'note', en: 'Messages', de: 'Nachrichten' },
    { key: 'status', en: 'Reports', de: 'Meldungen' },
    { key: 'answer', en: 'Answers', de: 'Antworten' },
  ];
  readonly dialog = signal<'palette' | 'help' | 'account' | null>(null);
  readonly query = signal('');
  readonly modeNotice = signal('');
  readonly scope = computed(() => String(this.store.state()?.['scope'] ?? 'all'));
  readonly unread = computed(() => this.store.inbox().filter(item => !item.read).length);
  readonly notices = computed(() => this.store.inbox().filter(item => {
    const filter = this.noticeFilter();
    return filter === 'all' || (filter === 'unread' ? !item.read : item.kind === filter);
  }));
  readonly commands = computed(() => {
    const q = this.query().trim().toLocaleLowerCase();
    return this.navigation.filter(item => `${item.en} ${item.de}`.toLocaleLowerCase().includes(q));
  });

  ngOnInit(): void {
    void this.auth.initialize().then(ready => {
      if (!ready) return;
      void this.store.initialize().then(() => {
        const theme = this.store.state()?.['theme'];
        this.document.documentElement.dataset['theme'] = theme === 'dark' ? 'dark' : 'light';
      });
    });
  }

  @HostListener('document:keydown', ['$event'])
  onKey(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.query.set('');
      this.dialog.set('palette');
    } else if (event.key === 'Escape') {
      this.dialog.set(null);
      this.notificationsOpen.set(false);
    }
  }

  setLanguage(lang: 'de' | 'en'): void { this.store.change(state => { state.lang = lang; }); }
  setRegion(event: Event): void { this.store.setScope((event.target as HTMLSelectElement).value); }
  setTheme(): void {
    const theme = this.document.documentElement.dataset['theme'] === 'dark' ? 'light' : 'dark';
    this.document.documentElement.dataset['theme'] = theme;
    this.store.change(state => { state['theme'] = theme; });
  }
  goto(page: string): void { this.dialog.set(null); this.store.navigate(page); }

  logout(): void { if (this.auth.oidcEnabled()) void this.auth.logout(); else void this.api.logout(); }

  switchMode(): void {
    const destination = this.store.data()?.mode.switchUrl;
    try {
      if (destination) {
        const url = new URL(destination);
        if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) {
          this.document.defaultView?.location.assign(url.href);
          return;
        }
      }
    } catch { /* Invalid configuration is shown below. */ }
    this.modeNotice.set(this.store.text('Switch unavailable: configure DASHBOARD_OTHER_MODE_URL.', 'Wechsel nicht verfügbar: DASHBOARD_OTHER_MODE_URL konfigurieren.'));
  }

  async markRead(item: InboxItem): Promise<void> {
    try { await this.store.markRead(item); }
    catch { this.store.notify(this.store.text('Could not mark message as read.', 'Nachricht konnte nicht als gelesen markiert werden.')); }
  }
  async markAllRead(): Promise<void> { for (const item of this.store.inbox().filter(item => !item.read)) await this.markRead(item); }
  async reply(item: InboxItem): Promise<void> {
    if (!item.read) await this.markRead(item);
    this.notificationsOpen.set(false);
    this.store.openComposer('message', item.name);
  }
  showOnMap(item: InboxItem): void {
    const office = this.store.officeForPractice(item.name);
    if (!office) return;
    this.notificationsOpen.set(false);
    this.store.focusOffice.set(office.id);
    this.store.navigate('live');
  }
}
