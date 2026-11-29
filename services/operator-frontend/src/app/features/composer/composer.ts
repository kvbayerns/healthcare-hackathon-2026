import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DashboardStore } from '../../core/dashboard-store';
import { selectAudience, type AudienceSelection, type Centre } from '../../core/audience';

export interface CampaignDraft {
  kind: 'request' | 'capacity' | 'survey' | 'message';
  title: string;
  text: string;
  selection: AudienceSelection;
}

@Component({
  selector: 'app-composer',
  imports: [FormsModule],
  template: `
    @if (store.composer()) {
      <div class="backdrop" (click)="close()">
        <section class="dialog" role="dialog" aria-modal="true" [attr.aria-label]="t('Send campaign','Kampagne senden')" (click)="$event.stopPropagation()">
          <header><h2>{{ t('Send message / status request', 'Meldung / Statusabfrage senden') }}</h2><button type="button" (click)="close()" [attr.aria-label]="t('Close','Schließen')">×</button></header>
          <form (ngSubmit)="send()">
            <div class="columns"><div class="fields">
              <label>{{ t('Type','Art') }}<select [ngModel]="kind()" (ngModelChange)="setKind($event)" name="kind">
                <option value="request">{{ t('Status request','Statusabfrage') }}</option><option value="capacity">{{ t('Capacity','Kapazität') }}</option><option value="survey">{{ t('Survey','Umfrage') }}</option><option value="message">{{ t('Information','Information') }}</option>
              </select></label>
              <label>{{ t('Recipients','Empfänger') }}<select [ngModel]="mode()" (ngModelChange)="mode.set($event)" name="mode"><option value="region">{{ t('By region','Nach Region') }}</option><option value="distance">{{ t('By distance','Nach Entfernung') }}</option><option value="practices">{{ t('Individual practices','Einzelne Praxen') }}</option></select></label>
              @if (mode() === 'region') {
                <label>{{ t('Region','Region') }}<select [ngModel]="region()" (ngModelChange)="region.set($event)" name="region"><option value="all">{{ t('All regions','Alle Regionen') }}</option>@for (r of store.data()?.regions ?? []; track $index) { <option [value]="$index">{{ t(r[0],r[1]) }}</option> }</select></label>
              }
              @if (mode() === 'distance') {
                <label>{{ t('Add centre','Mittelpunkt hinzufügen') }}<select #centre (change)="addCentre(centre.value); centre.value = ''"><option value="">{{ t('Choose a city, incident or practice','Stadt, Lage oder Praxis wählen') }}</option>@for (c of centres(); track $index) { <option [value]="$index">{{ c.name }}</option> }</select></label>
                <div class="chips">@for (c of selectedCentres(); track $index) { <button type="button" (click)="removeCentre($index)">{{ c.name }} ×</button> }</div>
                <label>{{ t('Radius','Umkreis') }}: {{ radius() }} km<input type="range" min="0.5" max="50" step="0.5" [ngModel]="radius()" (ngModelChange)="radius.set(+$event)" name="radius"></label>
                <label class="check"><input type="checkbox" [ngModel]="watch()" (ngModelChange)="watch.set($event)" name="watch"> {{ t('Include watch zone (+1 km)','Beobachtungszone einbeziehen (+1 km)') }}</label>
              }
              @if (mode() !== 'practices') { <label>{{ t('Specialty','Fachgruppe') }}<select [ngModel]="specialty()" (ngModelChange)="specialty.set($event)" name="specialty"><option value="all">{{ t('All specialties','Alle Fachgruppen') }}</option>@for (s of store.data()?.specialties ?? []; track $index) { <option [value]="$index">{{ t(s[0],s[1]) }}</option> }</select></label> }
              @if (mode() === 'practices') {
                <label>{{ t('Find practice','Praxis suchen') }}<input [ngModel]="query()" (ngModelChange)="query.set($event)" name="query" autocomplete="off"></label>
                <div class="picker">@for (p of choices(); track p.key) { <label class="check"><input type="checkbox" [checked]="isPicked(p.key)" (change)="toggle(p.key)"> {{ p.name }} @if (p.id === null) { <small>({{ t('no map location','ohne Kartenstandort') }})</small> }</label> } @empty { <p>{{ t('No matching practices','Keine passenden Praxen') }}</p> }</div>
              }
              <label>{{ t('Title','Titel') }}<input required maxlength="120" [ngModel]="title()" (ngModelChange)="title.set($event)" name="title"></label>
              <label>{{ kind() === 'message' ? t('Message','Meldung') : t('Question','Frage') }} ({{ text().length }} / {{ kind() === 'message' ? 2000 : 120 }})<textarea required [attr.maxlength]="kind() === 'message' ? 2000 : 120" [ngModel]="text()" (ngModelChange)="text.set($event)" name="text" rows="4"></textarea></label>
              <p>{{ kind() === 'message' ? t('Information only; no answer expected.','Nur Information; keine Antwort erwartet.') : kind() === 'request' ? t('App answers: Open / Limited / Closed.','Antworten in der App: Geöffnet / Eingeschränkt / Geschlossen.') : t('App answers: Yes / No / Unaware.','Antworten in der App: Ja / Nein / Unklar.') }}</p>
            </div><aside aria-live="polite"><h3>{{ t('Recipient preview','Empfängervorschau') }}</h3>
              <svg viewBox="0 0 593 629" role="img" [attr.aria-label]="t('Recipient map','Empfängerkarte')">@for (cell of store.data()?.cells ?? []; track cell.id) { <path [attr.d]="cell.path" /> } @for (o of audience().offices; track o.id) { @if (hasLocation(o.longitude, o.latitude)) { <circle [attr.cx]="x(o.longitude)" [attr.cy]="y(o.latitude)" r="1.5" /> } }</svg>
              <p><strong>{{ audience().offices.length + audience().names.length }}</strong> {{ t('practices selected','Praxen ausgewählt') }}</p>
              @if (mode() === 'distance') { <p>{{ audience().inside.length }} {{ t('inside radius','im Radius') }} · {{ audience().watch.length }} {{ t('in watch zone','in der Beobachtungszone') }} @if (!watch()) { ({{ t('excluded','ausgeschlossen') }}) }</p> }
              @if (audience().names.length) { <p>{{ t('Without map location','Ohne Kartenstandort') }}: {{ audience().names.join(', ') }}</p> }
              <button type="submit" [disabled]="sending() || !title().trim() || !text().trim() || title().length > 120 || text().length > (kind() === 'message' ? 2000 : 120) || audience().offices.length + audience().names.length === 0">{{ sending() ? t('Sending…','Wird gesendet…') : t('Send','Senden') }}</button>
              @if (error()) { <p role="alert">{{ error() }}</p> }
            </aside></div>
          </form>
        </section>
      </div>
    }
  `,
  styles: `.backdrop{position:fixed;inset:0;background:#00122680;backdrop-filter:blur(3px);z-index:1000;display:grid;place-items:center;padding:1rem}.dialog{background:var(--surface);color:var(--fg);border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow-lg);max-width:1040px;width:100%;max-height:94vh;overflow:auto;padding:1.25rem 1.5rem 1.5rem;animation:rise .18s var(--ease)}header{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding-bottom:1rem;margin-bottom:1.25rem;border-bottom:1px solid var(--border)}header h2{margin:0;font-size:1.15rem}header button{width:2.3rem;height:2.3rem;padding:0;border-color:transparent;border-radius:50%;font-size:1.3rem;background:transparent}.columns{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:1.5rem}.fields,label{display:grid;gap:.4rem}.fields{gap:1rem}label{font-size:.85rem;font-weight:600}input:not([type=checkbox]):not([type=range]),select,textarea{width:100%;font-weight:400}textarea{resize:vertical}.check{display:flex;align-items:center;gap:.5rem;font-weight:500}.picker{display:grid;gap:.15rem;max-height:13rem;overflow:auto;padding:.5rem .75rem;border:1px solid var(--border);border-radius:var(--radius-sm)}.chips{display:flex;flex-wrap:wrap;gap:.35rem}.chips button{min-height:1.8rem;padding:.15rem .7rem;border-radius:99px;background:var(--selected);font-size:.82rem}aside{align-self:start;position:sticky;top:0;padding:1rem 1.1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface-2)}aside h3{margin:0 0 .75rem}aside button[type=submit]{width:100%;min-height:2.6rem;margin-top:.5rem}svg{width:100%;max-height:300px;border-radius:var(--radius-sm);background:var(--surface)}path{fill:var(--surface-2);stroke:var(--border-strong);stroke-width:.4}circle{fill:var(--teal-d)}p{white-space:pre-wrap;font-size:.88rem;color:var(--subtle)}p strong{color:var(--fg);font-size:1.4rem}@media(max-width:760px){.columns{grid-template-columns:1fr}aside{position:static}}`,
})
export class Composer {
  readonly store = inject(DashboardStore);
  readonly kind = signal<CampaignDraft['kind']>('request');
  readonly mode = signal<AudienceSelection['mode']>('region');
  readonly region = signal<string>('all');
  readonly specialty = signal<string>('all');
  readonly radius = signal(5);
  readonly watch = signal(true);
  readonly selectedCentres = signal<readonly Centre[]>([]);
  readonly picked = signal<readonly string[]>([]);
  readonly query = signal('');
  readonly title = signal('');
  readonly text = signal('');
  readonly sending = signal(false);
  readonly error = signal('');
  readonly centres = computed<Centre[]>(() => {
    const data = this.store.data();
    const cities = (data?.cities ?? []).map(([name, longitude, latitude]) => ({ name, longitude, latitude }));
    const offices = this.store.offices().filter(o => Number.isFinite(o.longitude) && Number.isFinite(o.latitude)).map(o => ({ name: this.store.practiceNameFor(o), longitude: o.longitude, latitude: o.latitude }));
    const incidents = (this.store.state()?.incidents ?? []).flatMap(value => {
      if (!value || typeof value !== 'object') return [];
      const i = value as Record<string, unknown>;
      return i['active'] && typeof i['name'] === 'string' && typeof i['lon'] === 'number' && typeof i['lat'] === 'number' ? [{ name: i['name'], longitude: i['lon'], latitude: i['lat'] }] : [];
    });
    return [...incidents, ...cities, ...offices];
  });
  readonly choices = computed(() => {
    const q = this.query().trim().toLocaleLowerCase();
    const names = [...new Set([...(this.store.state()?.ccAppNames ?? []).filter((n): n is string => typeof n === 'string'), ...this.picked().filter(k => k.startsWith('n:')).map(k => k.slice(2))])];
    const offices = this.store.offices();
    const entries = [...names.filter(n => this.picked().includes(`n:${n}`) || !offices.some(o => this.store.practiceNameFor(o) === n)).map(name => ({ key: `n:${name}`, name, id: null as number | null })), ...offices.map(o => ({ key: `o:${o.id}`, name: this.store.practiceNameFor(o), id: o.id as number | null }))];
    const selected = entries.filter(p => this.picked().includes(p.key));
    const matches = q.length < 2 ? [] : entries.filter(p => !this.picked().includes(p.key) && p.name.toLocaleLowerCase().includes(q)).slice(0, 100);
    return [...selected, ...matches];
  });
  readonly selection = computed<AudienceSelection>(() => {
    const specialty = this.specialty() === 'all' ? 'all' : Number(this.specialty());
    if (this.mode() === 'region') return { mode: 'region', region: this.region() === 'all' ? 'all' : Number(this.region()), specialty };
    if (this.mode() === 'distance') return { mode: 'distance', centres: this.selectedCentres(), radiusKm: this.radius(), watch: this.watch(), specialty };
    return { mode: 'practices', officeIds: this.picked().filter(k => k.startsWith('o:')).map(k => Number(k.slice(2))), names: this.picked().filter(k => k.startsWith('n:')).map(k => k.slice(2)) };
  });
  readonly audience = computed(() => selectAudience({ offices: this.store.offices(), doctors: this.store.doctors(), cells: this.store.data()?.cells ?? [] }, this.selection()));
  constructor() {
    effect(() => {
      const opening = this.store.composer();
      if (!opening) return;
      untracked(() => {
        this.kind.set(opening.kind); this.defaults(opening.kind); this.error.set(''); this.query.set('');
        const s = opening.selection;
        this.mode.set(s?.mode ?? (opening.recipientName ? 'practices' : 'region'));
        this.region.set(s?.mode === 'region' ? String(s.region) : 'all');
        this.specialty.set(s && s.mode !== 'practices' ? String(s.specialty) : 'all');
        this.selectedCentres.set(s?.mode === 'distance' ? s.centres : []);
        this.radius.set(s?.mode === 'distance' ? s.radiusKm : 5); this.watch.set(s?.mode === 'distance' ? s.watch : true);
        const office = opening.recipientName && this.store.offices().find(o => this.store.practiceNameFor(o) === opening.recipientName);
        this.picked.set(s?.mode === 'practices' ? [...s.officeIds.map(id => `o:${id}`), ...s.names.map(n => `n:${n}`)] : opening.recipientName ? [office ? `o:${office.id}` : `n:${opening.recipientName}`] : []);
        if (opening.recipientName) { this.title.set(this.t('Reply from the KVB','Antwort der KVB')); this.text.set(''); }
      });
    });
  }
  t(en: string, de: string): string { return this.store.text(en, de); }
  defaults(kind: CampaignDraft['kind']): void {
    const defaults = { request: [this.t('Can you work?','Können Sie arbeiten?'), this.t('Is your practice able to operate right now?','Ist Ihre Praxis aktuell arbeitsfähig?')], capacity: [this.t('Extra patients','Zusätzliche Patienten'), this.t('Can you take additional patients from the affected area?','Können Sie zusätzliche Patienten aus dem betroffenen Gebiet aufnehmen?')], survey: [this.t('Survey','Umfrage'), this.t('Are you affected by the current incident?','Sind Sie von der aktuellen Lage betroffen?')], message: [this.t('Information from the KVB','Information der KVB'), this.t('Please report your practice status in the app.','Bitte melden Sie Ihren Praxisstatus in der App.')] };
    this.title.set(defaults[kind][0]); this.text.set(defaults[kind][1]);
  }
  setKind(kind: CampaignDraft['kind']): void { this.kind.set(kind); this.defaults(kind); }
  addCentre(index: string): void { if (index !== '') { const c = this.centres()[Number(index)]; if (c && !this.selectedCentres().some(x => x.name === c.name && x.longitude === c.longitude && x.latitude === c.latitude)) this.selectedCentres.update(cs => [...cs, c]); } }
  removeCentre(index: number): void { this.selectedCentres.update(cs => cs.filter((_, i) => i !== index)); }
  isPicked(key: string): boolean { return this.picked().includes(key); }
  toggle(key: string): void { this.picked.update(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key]); }
  hasLocation(lon: number, lat: number): boolean { return Number.isFinite(lon) && Number.isFinite(lat); }
  x(lon: number): number { const p = this.store.data()?.proj; return p ? p.ox + (lon - p.lon0) * p.kx * p.s : 0; }
  y(lat: number): number { const p = this.store.data()?.proj; return p ? p.oy + (p.lat1 - lat) * p.s : 0; }
  close(): void { if (!this.sending()) this.store.composer.set(null); }
  async send(): Promise<void> {
    if (this.sending() || !this.title().trim() || !this.text().trim() || this.title().length > 120 || this.text().length > (this.kind() === 'message' ? 2000 : 120) || !this.audience().offices.length && !this.audience().names.length) return;
    this.sending.set(true); this.error.set('');
    try { await this.store.sendCampaign({ kind: this.kind(), title: this.title().trim(), text: this.text().trim(), selection: this.selection() }); this.store.composer.set(null); }
    catch { this.error.set(this.t('Campaign could not be sent. Please try again.','Kampagne konnte nicht gesendet werden. Bitte erneut versuchen.')); }
    finally { this.sending.set(false); }
  }
}
