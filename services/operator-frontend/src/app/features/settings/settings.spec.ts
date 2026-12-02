import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { dashboardData, dashboardState, savedDashboard, testDashboard } from '../heatmap/test-dashboard';
import { Settings } from './settings';

describe('Settings', () => {
  it('validates and persists the freshness threshold', async () => {
    const http = await testDashboard(dashboardData(), dashboardState({ lang: 'en', threshold: 8 }));
    const fixture = TestBed.createComponent(Settings);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector('input')!;
    expect(input.value).toBe('8');
    input.value = '169';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(root.textContent).toContain('between 1 and 168');
    expect(http.match(req => req.method === 'PUT' && req.url === '/api/dashboard/state')).toHaveLength(0);
    input.value = '3';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect((await savedDashboard(http)).threshold).toBe(3);
    await fixture.whenStable();
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(input.value).toBe('3');
    http.verify();
  });
});
