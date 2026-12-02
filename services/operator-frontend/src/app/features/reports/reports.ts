import { Component, computed, inject, signal } from '@angular/core';
import { DashboardStore, type OfficeView } from '../../core/dashboard-store';

type Counts = { total: number; available: number; unavailable: number; unknown: number };
type Campaign = { title?: string; titleDE?: string; question?: string; questionDE?: string; targets?: (string | number)[]; responses?: Record<string, unknown> };

@Component({
  selector: 'app-reports',
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
})
export class Reports {
  readonly store = inject(DashboardStore);
  readonly specialty = signal('all');
  readonly table = signal(false);
  readonly scope = computed(() => String(this.store.state()?.['scope'] ?? 'all'));
  readonly offices = computed(() => {
    const spec = this.specialty();
    if (spec === 'all') return this.store.visibleOffices();
    const ids = new Set(this.store.doctors().filter(d => d.specialty === Number(spec)).map(d => d.office));
    return this.store.visibleOffices().filter(o => ids.has(o.id));
  });
  readonly totals = computed(() => this.count(this.offices()));
  readonly doctorCount = computed(() => {
    const ids = new Set(this.offices().map(o => o.id));
    return this.store.doctors().filter(d => ids.has(d.office)).length;
  });
  readonly regions = computed(() => (this.store.data()?.regions ?? []).map((name, index) => ({
    index, name: this.store.text(...name), counts: this.count(this.offices().filter(o => this.store.data()?.cells[o.cell]?.group === index)),
  })));
  readonly districts = computed(() => {
    const grouped = new Map<number, OfficeView[]>();
    for (const office of this.offices()) {
      const group = grouped.get(office.cell) ?? [];
      group.push(office); grouped.set(office.cell, group);
    }
    return [...grouped].map(([cell, offices]) => ({ cell, name: this.store.data()?.cells[cell]?.name ?? String(cell), counts: this.count(offices) }))
      .filter(row => row.counts.total >= 5).sort((a, b) => b.counts.unavailable / b.counts.total - a.counts.unavailable / a.counts.total).slice(0, 10);
  });
  readonly specialties = computed(() => {
    const offices = new Map(this.store.visibleOffices().map(o => [o.id, o]));
    const doctors = this.store.visibleDoctors();
    return (this.store.data()?.specialties ?? []).map((name, index) => {
      const matched = doctors.filter(d => d.specialty === index).flatMap(d => { const office = offices.get(d.office); return office ? [office] : []; });
      return { index, name: this.store.text(...name), counts: this.count(matched) };
    }).filter(row => row.counts.total > 0);
  });
  readonly trend = computed(() => {
    const history = (this.store.state()?.history ?? []).filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).slice(-11);
    return [...history, this.percent(this.totals().available, this.totals().total)];
  });
  readonly request = computed(() => {
    const requests = this.store.state()?.requests ?? [];
    const request = requests[requests.length - 1] as Campaign | undefined;
    if (!request) return null;
    const targets = request.targets ?? [];
    const responses = request.responses ?? {};
    return { title: this.store.text(request.title ?? '', request.titleDE ?? request.title ?? ''), total: targets.length, responded: Object.keys(responses).length, available: Object.values(responses).filter(v => v === 'available').length };
  });
  readonly survey = computed(() => {
    const survey = this.store.state()?.surveys?.[0] as Campaign | undefined;
    if (!survey) return null;
    const targets = survey.targets ?? [];
    const responses = survey.responses ?? {};
    const counts = { yes: 0, no: 0, unaware: 0, pending: 0 };
    for (const id of targets) {
      const value = responses[String(id)];
      if (value === 'yes' || value === 'no' || value === 'unaware') counts[value]++;
      else counts.pending++;
    }
    return { title: this.store.text(survey.question ?? '', survey.questionDE ?? survey.question ?? ''), total: targets.length, counts };
  });
  count(offices: OfficeView[]): Counts {
    const result: Counts = { total: 0, available: 0, unavailable: 0, unknown: 0 };
    for (const office of offices) { result.total++; result[this.store.officeStatus(office)]++; }
    return result;
  }
  percent(value: number, total: number): number { return total ? Math.round(value * 100 / total) : 0; }
  setRegion(event: Event): void { this.store.setScope((event.target as HTMLSelectElement).value); }
  toggleSpecialty(index: number): void { const value = String(index); this.specialty.set(this.specialty() === value ? 'all' : value); }
  setSpecialty(event: Event): void { this.specialty.set((event.target as HTMLSelectElement).value); }
}
