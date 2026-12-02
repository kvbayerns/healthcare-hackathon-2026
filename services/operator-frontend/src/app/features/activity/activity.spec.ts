import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { dashboardData, dashboardState, testDashboard } from '../heatmap/test-dashboard';
import { Composer } from '../composer/composer';
import { Activity } from './activity';

@Component({ imports: [Activity, Composer], template: '<app-activity /><app-composer />' })
class ActivityHost {}

describe('practice activity', () => {
  it('filters offline practices, loads their timeline and prepares a reply', async () => {
    const http = await testDashboard(dashboardData({ mode: { demo: false, switchUrl: null } }), dashboardState({ lang: 'en', evidenceVersion: 1 }));
    const fixture = TestBed.createComponent(ActivityHost);
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/kvb/activity' }).flush([
      { username: 'online', practiceName: 'Online Practice', online: true, lastSeenAt: '2026-01-02T10:00:00Z', blocked: false, devices: 1, openDisruptions: 0, surveys: 0, answered: 0, unanswered: 0, offlineSeconds24h: 0 },
      { username: 'offline', practiceName: 'Offline Practice', online: false, lastSeenAt: '2026-01-02T08:00:00Z', blocked: false, devices: 1, openDisruptions: 1, surveys: 2, answered: 1, unanswered: 1, oldestUnansweredSeconds: 7200, offlineSeconds24h: 3600 },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const filter = [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Offline')!;
    filter.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.textContent).toContain('Offline Practice');
    expect(root.textContent).not.toContain('Online Practice');
    [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Offline Practice')!.click();
    http.expectOne({ method: 'GET', url: '/api/kvb/activity/offline/timeline' }).flush([
      { at: '2026-01-02T09:00:00Z', type: 'offline', text: 'Connection lost', durationSeconds: 3600 },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.textContent).toContain('Connection lost');
    expect(root.textContent).toContain('1 h 0 min');
    [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Send message')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Offline Practice');
    expect(dialog.querySelector<HTMLSelectElement>('select[name="mode"]')?.value).toBe('practices');
    http.verify();
    fixture.destroy();
  });
});
