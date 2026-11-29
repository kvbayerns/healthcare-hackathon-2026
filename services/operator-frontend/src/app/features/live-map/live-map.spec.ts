import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { dashboardData, dashboardState, savedDashboard, testDashboard } from '../heatmap/test-dashboard';
import { LiveMap } from './live-map';

describe('app disruption reports', () => {
  it('keeps an open disruption on backend failure and removes it after confirmation', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      const disruption = { id: 'd1', practiceName: 'Practice without location', kind: 'power' as const, note: 'Backup failed', reportedAt: '2026-01-01T10:00:00Z' };
      const http = await testDashboard(dashboardData(), dashboardState({ lang: 'en' }), [disruption]);
      const fixture = TestBed.createComponent(LiveMap);
      await fixture.whenStable();
      const root: HTMLElement = fixture.nativeElement;
      const list = root.querySelector('[aria-label="App disruption reports"]')!;
      expect(list.textContent).toContain('Practice without location');
      expect(list.textContent).toContain('Backup failed');
      const close = [...list.querySelectorAll('button')].find(button => button.textContent?.includes('Close disruption'))!;
      close.click();
      http.expectOne({ method: 'POST', url: '/api/kvb/disruptions/d1/resolve' }).flush('unavailable', { status: 503, statusText: 'Unavailable' });
      await fixture.whenStable();
      expect(list.textContent).toContain('Practice without location');
      expect(close.disabled).toBe(false);
      close.click();
      http.expectOne({ method: 'POST', url: '/api/kvb/disruptions/d1/resolve' }).flush({ ...disruption, resolvedAt: '2026-01-01T11:00:00Z', resolvedBy: 'kvb' });
      await savedDashboard(http);
      await fixture.whenStable();
      expect(list.textContent).not.toContain('Practice without location');
      expect(list.textContent).toContain('No open disruptions.');
      http.verify();
      fixture.destroy();
    } finally {
      confirm.mockRestore();
      Reflect.deleteProperty(document, 'hidden');
    }
  });
});
