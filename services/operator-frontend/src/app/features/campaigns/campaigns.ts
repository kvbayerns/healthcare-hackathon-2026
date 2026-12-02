import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { DashboardStore } from '../../core/dashboard-store';
import type { CampaignRecord } from '../../core/state/prepare-snapshot';

@Component({
  selector: 'app-campaigns',
  template: `
    <header><h1>{{ kind() === 'requests' ? t('Status requests','Statusabfragen') : t('Message campaigns','Meldungskampagnen') }}</h1><div>
      @if (kind() === 'requests') { <button type="button" (click)="store.openComposer('request')">{{ t('New request','Neue Abfrage') }}</button> }
      @else { <button type="button" (click)="store.openComposer('survey')">{{ t('New survey','Neue Umfrage') }}</button> <button type="button" (click)="store.openComposer('message')">{{ t('New message','Neue Meldung') }}</button> }
    </div></header>
    @for (record of records(); track record.id) {
      <article><h2>{{ localized(record, 'title') }}</h2>
        @if (content(record)) { <p class="content">{{ content(record) }}</p> }
        <p class="muted">{{ string(record['time']) }} · {{ delivery(record) }} · {{ targets(record).length }} {{ record['source'] === 'backend' || kind() === 'messages' ? t('targeted practices','adressierte Praxen') : t('targeted doctors','adressierte Ärzte') }}</p>
        @if (kind() === 'messages') { <p>{{ store.demo() && record.demoStream ? number(record['read']) + ' ' + t('simulated openings','simulierte Öffnungen') : t('Opening counts unavailable','Öffnungszahlen nicht verfügbar') }}</p> }
        @else {
          <p>{{ responseCount(record) }} / {{ targets(record).length }} {{ t('responses','Antworten') }}</p>
          <div class="stats"><span>{{ t('Available','Arbeitsfähig') }}: {{ count(record, 'available') }}</span><span>{{ t('Unavailable','Nicht arbeitsfähig') }}: {{ count(record, 'unavailable') }}</span><span>{{ t('No response','Keine Antwort') }}: {{ pending(record) }}</span></div>
          <ng-container [ngTemplateOutlet]="answers" [ngTemplateOutletContext]="{ $implicit: record }" />
        }
      </article>
    } @empty { <p>{{ t('No campaigns yet.','Noch keine Kampagnen.') }}</p> }
    @if (kind() === 'messages') {
      <header><h2>{{ t('Surveys & response statistics','Umfragen & Antwortstatistik') }}</h2><button type="button" (click)="store.openComposer('survey')">{{ t('New survey','Neue Umfrage') }}</button></header>
      @for (survey of surveys(); track survey.id) {
        <article><h2>{{ localized(survey, 'title') }}</h2><p class="content">{{ localized(survey, 'question') }}</p><p class="muted">{{ delivery(survey) }}</p>
          <p>{{ responseCount(survey) }} / {{ targets(survey).length }} {{ t('responses','Antworten') }}</p>
          <div class="stats"><span>{{ t('Yes','Ja') }}: {{ count(survey, 'yes') }}</span><span>{{ t('No','Nein') }}: {{ count(survey, 'no') }}</span><span>{{ t('Unaware','Unklar') }}: {{ count(survey, 'unaware') }}</span><span>{{ t('No response','Keine Antwort') }}: {{ pending(survey) }}</span></div>
          @if (store.demo()) { <button type="button" (click)="store.simulateSurvey(survey.id)">{{ t('Simulate survey responses','Umfrageantworten simulieren') }}</button> }
          <ng-container [ngTemplateOutlet]="answers" [ngTemplateOutletContext]="{ $implicit: survey }" />
        </article>
      } @empty { <p>{{ t('No surveys yet.','Noch keine Umfragen.') }}</p> }
    }
    <ng-template #answers let-record>
      @if (answerEntries(record).length) { <details><summary>{{ t('Answers','Antworten') }}</summary><ul>@for (answer of answerEntries(record); track answer.name) { <li><strong>{{ answer.name }}</strong>: {{ answer.value }} <button type="button" (click)="store.openComposer('message', answer.name)">{{ t('Reply','Antworten') }}</button></li> }</ul></details> }
    </ng-template>
  `,
  imports: [NgTemplateOutlet],
  styles: `:host{display:block}header{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;margin-bottom:1.25rem}header h1,header h2{margin:0}header div{display:flex;gap:.5rem;flex-wrap:wrap}header div button:first-child{background:var(--accent);border-color:var(--accent);color:var(--accent-fg);font-weight:600}header:not(:first-child){margin-top:2rem}article{background:var(--surface);border:1px solid var(--border);border-left:4px solid var(--teal-d);border-radius:var(--radius);box-shadow:var(--shadow);padding:1.1rem 1.25rem;margin:0 0 1rem}article h2{font-size:1.05rem;margin-bottom:.4rem}.muted{color:var(--subtle);font-size:.85rem}.content{white-space:pre-wrap}.stats{display:flex;flex-wrap:wrap;gap:.5rem;margin:.5rem 0}.stats span{padding:.2rem .7rem;border-radius:99px;background:var(--surface-2);border:1px solid var(--border);font-size:.82rem;font-weight:600;font-variant-numeric:tabular-nums}ul{list-style:none;padding:0;margin:.5rem 0 0}li{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.45rem 0;border-top:1px solid var(--border)}li button{min-height:1.9rem;padding:.2rem .6rem;font-size:.82rem}details{margin-top:.75rem}`,
})
export class Campaigns {
  readonly store = inject(DashboardStore);
  readonly kind = input.required<'messages' | 'requests'>();
  readonly records = computed(() => [...(this.kind() === 'messages' ? this.store.state()?.messages ?? [] : this.store.state()?.requests ?? [])].reverse());
  readonly surveys = computed(() => [...(this.store.state()?.surveys ?? [])].reverse());
  t(en: string, de: string): string { return this.store.text(en, de); }
  string(value: unknown): string { return typeof value === 'string' || typeof value === 'number' ? String(value) : ''; }
  number(value: unknown): number { return typeof value === 'number' ? value : 0; }
  localized(record: CampaignRecord, key: string): string { return this.store.state()?.lang === 'de' && record[key + 'DE'] ? this.string(record[key + 'DE']) : this.string(record[key]); }
  content(record: CampaignRecord): string { return this.localized(record, 'body') || this.localized(record, 'question'); }
  targets(record: CampaignRecord): unknown[] { return Array.isArray(record['targets']) ? record['targets'] : []; }
  responseCount(record: CampaignRecord): number { return this.targets(record).filter(id => record.responses?.[String(id)] !== undefined).length; }
  count(record: CampaignRecord, value: string): number { return this.targets(record).filter(id => record.responses?.[String(id)] === value).length; }
  pending(record: CampaignRecord): number { return Math.max(0, this.targets(record).length - this.responseCount(record)); }
  delivery(record: CampaignRecord): string {
    if (this.store.demo() && !record['source'] && !record.remote) return this.t('Demo history · simulated','Demo-Verlauf · simuliert');
    const status = record['rejected'] ? this.t('Backend rejected','Vom Backend abgelehnt') : record.remote ? this.t('Accepted by backend; delivery not confirmed','Vom Backend angenommen; Zustellung nicht bestätigt') : this.t('Pending backend acceptance','Backend-Annahme ausstehend');
    return this.store.demo() && record.demoStream ? status + ' · ' + this.t('demo responses may be simulated','Demo-Antworten können simuliert sein') : status;
  }
  answerEntries(record: CampaignRecord): { name: string; value: string }[] {
    return Object.entries(record.remoteAnswers ?? {}).map(([name, value]) => ({ name, value: this.string(value) }));
  }
}
