import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DashboardStore } from '../../core/dashboard-store';
import { Heatmap } from '../heatmap/heatmap';

type Report = { name: string; group: number; status: string; time: string; synthetic?: boolean };

function report(value: unknown): value is Report {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row['name'] === 'string' && typeof row['group'] === 'number'
    && typeof row['status'] === 'string' && typeof row['time'] === 'string';
}

@Component({
  selector: 'app-overview',
  imports: [Heatmap],
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Overview {
  readonly store = inject(DashboardStore);
  readonly counts = computed(() => {
    this.store.state();
    const counts = { total: 0, available: 0, unavailable: 0, unknown: 0 };
    for (const office of this.store.visibleOffices()) {
      counts.total++;
      counts[this.store.officeStatus(office)]++;
    }
    return counts;
  });
  readonly doctorCount = computed(() => this.store.visibleDoctors().length);
  readonly recentReports = computed(() => {
    const state = this.store.state();
    const scope = state?.['scope'];
    return (state?.reports ?? []).filter(report)
      .filter((row) => (this.store.demo() || row.synthetic !== true)
        && (scope == null || scope === 'all' || row.group === Number(scope)))
      .slice(0, 5);
  });
  readonly latestRequest = computed(() => {
    const requests = this.store.state()?.requests ?? [];
    const request = requests[requests.length - 1];
    if (!request) return null;
    const targets = Array.isArray(request['targets']) ? request['targets'].length : 0;
    const responses = request.responses ? Object.keys(request.responses).length : 0;
    const en = typeof request['title'] === 'string' ? request['title'] : '';
    const de = typeof request['titleDE'] === 'string' ? request['titleDE'] : en;
    return { title: this.store.text(en, de), targets, responses };
  });
  readonly history = computed(() => {
    if (!this.store.demo() || this.store.state()?.['scope'] !== 'all') return [];
    return (this.store.state()?.history ?? []).filter(
      (value): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100,
    ).slice(-8);
  });
  readonly historyPoints = computed(() => {
    const values = this.history();
    return values.map((value, i) => `${20 + i * (260 / Math.max(1, values.length - 1))},${110 - value}`).join(' ');
  });

  percent(value: number, total: number): string {
    return total ? `${Math.round(value * 100 / total)}%` : '–';
  }

  statusLabel(status: string): string {
    return status === 'available' ? this.store.text('Available', 'Verfügbar')
      : status === 'unavailable' ? this.store.text('Not available', 'Nicht verfügbar')
      : this.store.text('Unknown', 'Unbekannt');
  }
}
