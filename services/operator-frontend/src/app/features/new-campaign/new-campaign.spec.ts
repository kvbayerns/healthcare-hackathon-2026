import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { provideOperatorApi } from '../../core/api/operator-api';
import { DashboardStore } from '../../core/dashboard-store';
import { Composer } from '../composer/composer';
import { NewCampaign } from './new-campaign';

@Component({ imports: [NewCampaign, Composer], template: '<app-new-campaign /><app-composer />' })
class CampaignHost {}

describe('NewCampaign', () => {
  it.each([
    ['de', 'Neu anlegen', ['Statusabfrage anlegen', 'Umfrage anlegen', 'Information anlegen', 'Kapazitätsabfrage anlegen']],
    ['en', 'Create new', ['Create status request', 'Create survey', 'Create information', 'Create capacity request']],
  ])('opens each campaign composer in %s', async (lang, heading, labels) => {
    TestBed.configureTestingModule({ imports: [CampaignHost], providers: [provideOperatorApi(), provideHttpClientTesting()] });
    const store = TestBed.inject(DashboardStore);
    const http = TestBed.inject(HttpTestingController);
    const initialization = store.initialize();
    http.expectOne('/api/dashboard/data').flush({ mode: { demo: false, switchUrl: null } });
    http.expectOne('/api/dashboard/state').flush({
      lang, threshold: 8, hours: 0, requests: [], surveys: [], messages: [], reports: [], history: [],
      addedOffices: [], addedDoctors: [], linkedDoctors: [], overrides: {},
    });
    await initialization;
    for (const request of http.match(() => true)) request.flush([]);

    const fixture = TestBed.createComponent(CampaignHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('h1')?.textContent?.trim()).toBe(heading);
    const buttons = Array.from(root.querySelectorAll('button'));
    expect(buttons.map(button => button.textContent?.trim())).toEqual(labels);
    for (const [index, kind] of ['request', 'survey', 'message', 'capacity'].entries()) {
      buttons[index].click();
      await fixture.whenStable();
      const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
      expect(dialog).toBeTruthy();
      expect(dialog.querySelector<HTMLSelectElement>('select[name="kind"]')?.value).toBe(kind);
      dialog.querySelector<HTMLButtonElement>('button[aria-label="' + (lang === 'de' ? 'Schließen' : 'Close') + '"]')!.click();
      await fixture.whenStable();
    }
    fixture.destroy();
  });
});
