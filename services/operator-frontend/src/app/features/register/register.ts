import { Component, computed, inject, signal } from '@angular/core';
import { DashboardStore } from '../../core/dashboard-store';

@Component({
  selector: 'app-register',
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class Register {
  readonly store = inject(DashboardStore);
  readonly mode = signal<'doctors' | 'offices'>('doctors');
  readonly query = signal('');
  readonly page = signal(0);
  readonly officesById = computed(() => new Map(this.store.offices().map(office => [office.id, office])));
  readonly rows = computed(() => {
    const query = this.query().trim().toLocaleLowerCase();
    if (this.mode() === 'offices') return this.store.visibleOffices()
      .filter(office => `${office.name} ${office.id}`.toLocaleLowerCase().includes(query))
      .map(office => ({ id: office.id, name: office.name, office }));
    return this.store.visibleDoctors().flatMap(doctor => {
      const office = this.officesById().get(doctor.office);
      if (!office || !`${doctor.first} ${doctor.last} ${doctor.register} ${office.name}`.toLocaleLowerCase().includes(query)) return [];
      return [{ id: doctor.id, name: `${doctor.first} ${doctor.last}`, office }];
    });
  });
  readonly maxPage = computed(() => Math.max(0, Math.ceil(this.rows().length / 20) - 1));
  readonly currentPage = computed(() => Math.min(this.page(), this.maxPage()));
  readonly visibleRows = computed(() => this.rows().slice(this.currentPage() * 20, (this.currentPage() + 1) * 20));

  setMode(mode: 'doctors' | 'offices'): void { this.mode.set(mode); this.page.set(0); }
  search(value: string): void { this.query.set(value); this.page.set(0); }
  status(status: 'available' | 'unavailable' | 'unknown'): string {
    return status === 'available' ? this.store.text('Available', 'Verfügbar') : status === 'unavailable' ? this.store.text('Not available', 'Nicht verfügbar') : this.store.text('Unknown', 'Unbekannt');
  }
}
