import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { dashboardData, savedDashboard, testDashboard } from './test-dashboard';
import { Heatmap } from './heatmap';

describe('Heatmap', () => {
  it('shows district geography, selects a district and zooms', async () => {
    const http = await testDashboard();
    const fixture = TestBed.createComponent(Heatmap);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const path = root.querySelector('path.district')!;
    expect(path.getAttribute('d')).toBe('M0,0 L100,0 L0,100 Z');
    expect(path.getAttribute('aria-label')).toContain('District Alpha');
    path.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect((await savedDashboard(http))['selected']).toBe(0);
    await fixture.whenStable();
    expect(root.querySelector('.detail')?.textContent).toContain('District Alpha');
    expect(root.querySelector('.detail')?.textContent).toContain('1 verfügbar');
    const svg = root.querySelector('.map-box svg')!;
    const original = svg.getAttribute('viewBox');
    root.querySelector<HTMLButtonElement>('[aria-label="Vergrößern"]')!.click();
    expect((await savedDashboard(http))['zoom']).toBe(1.25);
    await fixture.whenStable();
    expect(svg.getAttribute('viewBox')).not.toBe(original);
    http.verify();
  });

  it('selects regions and districts without using the map', async () => {
    const http = await testDashboard();
    const fixture = TestBed.createComponent(Heatmap);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const row = root.querySelector('tbody tr')!;
    expect(row.textContent).toContain('Erste Region');
    expect(row.textContent).toContain('50%');
    row.querySelector<HTMLButtonElement>('button')!.click();
    expect((await savedDashboard(http))['scope']).toBe('0');
    await fixture.whenStable();
    expect(row.querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
    root.querySelectorAll<HTMLButtonElement>('.mode button')[1].click();
    expect((await savedDashboard(http))['mode']).toBe('regions');
    await fixture.whenStable();
    expect(root.querySelector('.map-box')).toBeNull();
    const district = root.querySelector<HTMLButtonElement>('details tbody button')!;
    district.click();
    expect((await savedDashboard(http))['selected']).toBe(0);
    await fixture.whenStable();
    expect(root.querySelector('.detail')?.textContent).toContain('District Alpha');
    expect(district.getAttribute('aria-pressed')).toBe('true');
    http.verify();
  });

  it('shows an empty state and no percentages for missing practices', async () => {
    const http = await testDashboard(dashboardData({ cells: [], practiceRecords: [], doctors: [] }));
    const fixture = TestBed.createComponent(Heatmap);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('Keine Landkreisgrenzen verfügbar');
    expect(root.querySelector('tbody tr')?.textContent).toContain('–');
    http.verify();
  });
});
