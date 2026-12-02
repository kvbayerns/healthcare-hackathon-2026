import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DashboardStore } from '../../core/dashboard-store';

type Availability = 'available' | 'unavailable' | 'unknown';
type Counts = { total: number; available: number; unavailable: number; unknown: number };
const emptyCounts = (): Counts => ({ total: 0, available: 0, unavailable: 0, unknown: 0 });

@Component({
  selector: 'app-heatmap',
  templateUrl: './heatmap.html',
  styleUrl: './heatmap.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Heatmap {
  readonly store = inject(DashboardStore);
  readonly embedded = input(false);
  private readonly center = signal({ x: 296.5, y: 314.5 });

  readonly zoom = computed(() => {
    const value = Number(this.store.state()?.['zoom']);
    return Number.isFinite(value) ? Math.min(2.5, Math.max(1, value)) : 1;
  });
  readonly viewBox = computed(() => {
    const width = 593 / this.zoom();
    const height = 629 / this.zoom();
    const center = this.center();
    const x = Math.max(0, Math.min(593 - width, center.x - width / 2));
    const y = Math.max(0, Math.min(629 - height, center.y - height / 2));
    return `${x} ${y} ${width} ${height}`;
  });
  readonly regionMode = computed(() => this.store.state()?.['mode'] === 'regions');
  readonly mapData = computed(() => {
    const data = this.store.data();
    const cells = data?.cells ?? [];
    const byId = new Map(cells.map((cell) => [cell.id, cell]));
    const counts = new Map(cells.map((cell) => [cell.id, emptyCounts()]));
    const regions = (data?.regions ?? []).map((name, id) => ({ id, name, counts: emptyCounts() }));
    // Status can change independently of the register, so track the snapshot as well.
    this.store.state();
    for (const office of this.store.offices()) {
      const cell = cells[office.cell] ?? byId.get(office.cell);
      if (!cell) continue;
      const status: Availability = this.store.officeStatus(office);
      const district = counts.get(cell.id)!;
      district.total++;
      district[status]++;
      const region = regions[cell.group]?.counts;
      if (region) {
        region.total++;
        region[status]++;
      }
    }
    return {
      cells: cells.map((cell) => ({ ...cell, counts: counts.get(cell.id)! })),
      regions,
    };
  });
  readonly selected = computed(() => this.mapData().cells.find(
    (cell) => cell.id === this.store.state()?.['selected'],
  ));

  percent(value: number, total: number): string {
    return total ? `${Math.round(value * 100 / total)}%` : '–';
  }

  regionName(group: number): string {
    const names = this.store.data()?.regions[group];
    return names ? this.store.text(names[0], names[1]) : String(group);
  }

  isRegionSelected(group: number): boolean {
    return String(this.store.state()?.['scope']) === String(group);
  }

  isInScope(group: number): boolean {
    const scope = this.store.state()?.['scope'];
    return scope == null || scope === 'all' || this.isRegionSelected(group);
  }

  color(counts: Counts): string {
    if (!counts.total || counts.unknown / counts.total >= 0.5) return '#a3aeb9';
    const unavailable = counts.unavailable / counts.total;
    if (unavailable >= 0.27) return '#e76a64';
    if (unavailable >= 0.14) return '#ffbb62';
    if (unavailable >= 0.07 || counts.unknown / counts.total >= 0.25) return '#ffe074';
    return unavailable < 0.035 ? '#88d66c' : '#a0df78';
  }

  selectCell(id: number, event: Event): void {
    const element = event.currentTarget as SVGGraphicsElement | null;
    if (element && typeof element.getBBox === 'function') {
      const bounds = element.getBBox();
      this.center.set({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 });
    }
    this.store.change((state) => { state['selected'] = id; });
  }

  selectRegion(id: number | 'all'): void {
    this.store.setScope(String(id));
  }

  setMode(mode: 'map' | 'regions'): void {
    this.store.change((state) => { state['mode'] = mode; });
  }

  changeZoom(amount: number): void {
    const zoom = Math.min(2.5, Math.max(1, this.zoom() + amount));
    this.store.change((state) => { state['zoom'] = zoom; });
  }
}
