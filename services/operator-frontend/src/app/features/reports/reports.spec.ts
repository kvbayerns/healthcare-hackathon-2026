import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { dashboardData, dashboardState, savedDashboard, testDashboard } from '../heatmap/test-dashboard';
import { Reports } from './reports';

describe('Reports', () => {
  it('filters by specialty and region and presents matching totals', async () => {
    const http = await testDashboard(dashboardData(), dashboardState({ lang: 'en' }));
    const fixture = TestBed.createComponent(Reports);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const select = root.querySelectorAll('select')[1];
    select.value = '1';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Table')!.click();
    await fixture.whenStable();
    const rows = root.querySelectorAll('tbody tr');
    expect([...rows[0].querySelectorAll('td')].map(cell => cell.textContent?.trim())).toEqual(['0', '0', '0', '0', '0%']);
    expect([...rows[1].querySelectorAll('td')].map(cell => cell.textContent?.trim())).toEqual(['1', '0', '1', '0', '0%']);
    const region = root.querySelectorAll('select')[0];
    region.value = '0';
    region.dispatchEvent(new Event('change', { bubbles: true }));
    expect((await savedDashboard(http))['scope']).toBe('0');
    await fixture.whenStable();
    expect(root.querySelector('.summary')?.textContent).toContain('Practice locations0');
    expect([...root.querySelectorAll('tbody tr')[1].querySelectorAll('td')].map(cell => cell.textContent?.trim())).toEqual(['0', '0', '0', '0', '0%']);
    http.verify();
  });
});
