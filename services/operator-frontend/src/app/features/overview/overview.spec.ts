import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { dashboardData, dashboardState, savedDashboard, testDashboard } from '../heatmap/test-dashboard';
import { Overview } from './overview';

describe('Overview', () => {
  it('shows scoped counts and reports and persists region selection', async () => {
    const http = await testDashboard();
    const fixture = TestBed.createComponent(Overview);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('Registrierte Ärzte');
    expect(root.querySelector('.availability')?.textContent).toContain('1 (33%)');
    expect(root.querySelector('.reports')?.textContent).toContain('Practice Alpha');
    expect(root.querySelector('.reports')?.textContent).toContain('Practice Gamma');
    root.querySelector<HTMLButtonElement>('app-heatmap tbody button')!.click();
    expect((await savedDashboard(http))['scope']).toBe('0');
    await fixture.whenStable();
    expect(root.querySelector('.availability')?.textContent).toContain('1 (50%)');
    expect(root.querySelector('.reports')?.textContent).not.toContain('Practice Gamma');
    expect(root.querySelector('.kpis')?.textContent).toContain('1');
    const requests = [...root.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.includes('Antworten zur Statusabfrage'))!;
    requests.click();
    expect((await savedDashboard(http))['page']).toBe('requests');
    http.verify();
  });

  it('shows illustrative history in demo mode and respects the saved language', async () => {
    const http = await testDashboard(dashboardData(), dashboardState({ lang: 'en' }));
    const fixture = TestBed.createComponent(Overview);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('h1')?.textContent).toContain('Overview');
    expect(root.textContent).toContain('Illustrative availability trend');
    expect(root.querySelector('.history')?.textContent).toContain('65%');
    http.verify();
  });

  it('does not display synthetic history or reports in live mode', async () => {
    const http = await testDashboard(dashboardData({ mode: { demo: false, switchUrl: null } }));
    const fixture = TestBed.createComponent(Overview);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).not.toContain('Illustrativer Verfügbarkeitsverlauf');
    expect(root.querySelector('.reports')?.textContent).not.toContain('Synthetic report');
    expect(root.querySelector('.availability')?.textContent).toContain('3 (100%)');
    http.verify();
  });

  it('explains an empty practice register instead of fabricating percentages', async () => {
    const http = await testDashboard(dashboardData({ practiceRecords: [], doctors: [] }));
    const fixture = TestBed.createComponent(Overview);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('Keine Praxen in dieser Region');
    expect(root.querySelector('.availability')).toBeNull();
    expect(root.querySelector('.donut')).toBeNull();
    http.verify();
  });
});
