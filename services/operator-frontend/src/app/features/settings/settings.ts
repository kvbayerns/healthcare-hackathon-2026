import { Component, inject, signal } from '@angular/core';
import { FormField, form, min, max, required, submit, validate } from '@angular/forms/signals';
import { DashboardStore } from '../../core/dashboard-store';

@Component({
  selector: 'app-settings',
  imports: [FormField],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings {
  readonly store = inject(DashboardStore);
  readonly model = signal({ threshold: this.store.state()?.threshold ?? 8 });
  readonly settingsForm = form(this.model, path => {
    required(path.threshold);
    min(path.threshold, 1);
    max(path.threshold, 168);
    validate(path.threshold, ({ value }) => Number.isInteger(value()) ? undefined : { kind: 'integer' });
  });
  save(): void {
    void submit(this.settingsForm, async () => {
      this.store.change(state => { state.threshold = this.model().threshold; });
    });
  }
}
