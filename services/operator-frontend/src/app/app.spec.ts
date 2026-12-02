import { TestBed } from '@angular/core/testing';
import type { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { describe, expect, it } from 'vitest';
import { App } from './app';
import { dashboardData, dashboardState, savedDashboard, testDashboard } from './features/heatmap/test-dashboard';

async function nextStateWrite(http: HttpTestingController): Promise<TestRequest> {
  for (let i = 0; i < 50; i++) {
    await Promise.resolve();
    const requests = http.match(request => request.method === 'PUT' && request.url === '/api/dashboard/state');
    if (requests.length === 1) return requests[0];
    if (requests.length > 1) throw new Error('Concurrent dashboard writes');
  }
  throw new Error('Expected dashboard state write');
}

describe('notifications', () => {
  it('marks a practice note read on the backend before updating the dashboard', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    try {
      const data = dashboardData();
      const state = dashboardState({ lang: 'en', ccInbox: [{ key: 'note-1', kind: 'note', remote: 'n1', name: 'Practice Alpha', text: 'Generator needs fuel', at: '2026-01-02T10:00:00Z', read: false }] });
      const http = await testDashboard(data, state);
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      http.expectOne('/auth/oidc/config').flush({ enabled: false, authority: '', clientId: '' });
      await fixture.componentInstance.auth.initialize();
      http.expectOne({ method: 'GET', url: '/api/dashboard/data' }).flush(data);
      http.expectOne({ method: 'GET', url: '/api/dashboard/state' }).flush(state);
      await fixture.whenStable();
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      [...root.querySelectorAll('button')].find(button => button.textContent?.includes('Notifications'))!.click();
      await fixture.whenStable();
      fixture.detectChanges();
      const notice = [...root.querySelectorAll('li')].find(item => item.textContent?.includes('Generator needs fuel'))!;
      expect(notice.textContent).toContain('Practice Alpha');
      [...notice.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Mark read')!.click();
      http.expectOne({ method: 'POST', url: '/api/kvb/notes/n1/read' }).flush(null, { status: 204, statusText: 'No Content' });
      const saved = await savedDashboard(http);
      expect((saved.ccInbox?.[0] as { read: boolean }).read).toBe(true);
      await fixture.whenStable();
      fixture.detectChanges();
      expect(notice.textContent).not.toContain('Mark read');
      http.verify();
      fixture.destroy();
    } finally { Reflect.deleteProperty(document, 'hidden'); }
  });
});

describe('dashboard persistence', () => {
  it('reports a failed save and serializes the next settings change', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    try {
      const data = dashboardData();
      const state = dashboardState({ lang: 'en', page: 'settings', threshold: 8 });
      const http = await testDashboard(data, state);
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      http.expectOne('/auth/oidc/config').flush({ enabled: false, authority: '', clientId: '' });
      await fixture.componentInstance.auth.initialize();
      http.expectOne({ method: 'GET', url: '/api/dashboard/data' }).flush(data);
      http.expectOne({ method: 'GET', url: '/api/dashboard/state' }).flush(state);
      await fixture.whenStable();
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      const input = root.querySelector<HTMLInputElement>('#threshold')!;
      const form = root.querySelector('form')!;
      input.value = '3';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      const first = await nextStateWrite(http);
      expect(first.request.body.threshold).toBe(3);
      input.value = '4';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await Promise.resolve();
      expect(http.match(request => request.method === 'PUT' && request.url === '/api/dashboard/state')).toHaveLength(0);
      first.flush('unavailable', { status: 503, statusText: 'Unavailable' });
      const second = await nextStateWrite(http);
      expect(second.request.body.threshold).toBe(4);
      second.flush(null, { status: 204, statusText: 'No Content' });
      await fixture.whenStable();
      fixture.detectChanges();
      expect(root.querySelector('[role="status"]')?.textContent).toContain('Could not save dashboard changes.');
      expect(input.value).toBe('4');
      http.verify();
      fixture.destroy();
    } finally { Reflect.deleteProperty(document, 'hidden'); }
  });
});
