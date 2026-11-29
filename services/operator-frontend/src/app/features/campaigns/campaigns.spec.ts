import { TestBed } from '@angular/core/testing';
import type { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { describe, expect, it, vi } from 'vitest';
import { DashboardStore } from '../../core/dashboard-store';
import { dashboardData, dashboardState, savedDashboard, testDashboard } from '../heatmap/test-dashboard';
import { Campaigns } from './campaigns';

async function nextRequest(http: HttpTestingController, method: string, url: string): Promise<TestRequest> {
  for (let i = 0; i < 50; i++) {
    await Promise.resolve();
    const requests = http.match(request => request.method === method && request.url === url);
    if (requests.length === 1) return requests[0];
    if (requests.length > 1) throw new Error(`Unexpected concurrent ${method} ${url}`);
  }
  throw new Error(`Expected ${method} ${url}`);
}

describe('campaign workflows', () => {
  it('keeps an unavailable backend message pending and retries until accepted', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    try {
      const data = dashboardData({ mode: { demo: false, switchUrl: null } });
      const http = await testDashboard(data, dashboardState({ lang: 'en', evidenceVersion: 1, requests: [], messages: [], reports: [], history: [] }));
      const store = TestBed.inject(DashboardStore);
      const fixture = TestBed.createComponent(Campaigns);
      fixture.componentRef.setInput('kind', 'messages');
      await fixture.whenStable();
      const sending = store.sendCampaign({ kind: 'message', title: 'Storm warning', text: 'Please check your status.', selection: { mode: 'practices', officeIds: [1], names: [] } });
      const queued = await savedDashboard(http);
      expect(queued.ccOutbox).toHaveLength(1);
      const first = await nextRequest(http, 'POST', '/api/kvb/messages');
      expect(first.request.body).toMatchObject({ title: 'Storm warning', recipients: ['Practice Alpha'] });
      first.flush('unavailable', { status: 503, statusText: 'Unavailable' });
      await sending;
      expect((await savedDashboard(http)).ccOutbox).toHaveLength(1);
      await savedDashboard(http);
      await fixture.whenStable();
      expect(fixture.nativeElement.textContent).toContain('Pending backend acceptance');

      const polling = store.poll();
      for (const url of ['/api/status', '/api/kvb/notes', '/api/kvb/disruptions']) (await nextRequest(http, 'GET', url)).flush([]);
      const retry = await nextRequest(http, 'POST', '/api/kvb/messages');
      expect(retry.request.body).toEqual(first.request.body);
      retry.flush({ id: 'm1', type: 'INFO', title: 'Storm warning' });
      const accepted = await savedDashboard(http);
      expect(accepted.ccOutbox).toEqual([]);
      await polling;
      await fixture.whenStable();
      expect(fixture.nativeElement.textContent).toContain('Accepted by backend; delivery not confirmed');
      http.verify();
      fixture.destroy();
    } finally {
      scroll.mockRestore();
      Reflect.deleteProperty(document, 'hidden');
    }
  });

  it('removes a rejected message from the outbox and labels it as rejected', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    try {
      const http = await testDashboard(dashboardData({ mode: { demo: false, switchUrl: null } }), dashboardState({ lang: 'en', evidenceVersion: 1, requests: [], messages: [], reports: [], history: [] }));
      const store = TestBed.inject(DashboardStore);
      const fixture = TestBed.createComponent(Campaigns);
      fixture.componentRef.setInput('kind', 'messages');
      await fixture.whenStable();
      const sending = store.sendCampaign({ kind: 'message', title: 'Rejected warning', text: 'Please check.', selection: { mode: 'practices', officeIds: [1], names: [] } });
      await savedDashboard(http);
      (await nextRequest(http, 'POST', '/api/kvb/messages')).flush('invalid', { status: 400, statusText: 'Bad Request' });
      expect((await savedDashboard(http)).ccOutbox).toEqual([]);
      await sending;
      await savedDashboard(http);
      await fixture.whenStable();
      expect(fixture.nativeElement.textContent).toContain('Backend rejected');
      expect(fixture.nativeElement.textContent).not.toContain('Accepted by backend');
      http.verify();
      fixture.destroy();
    } finally {
      scroll.mockRestore();
      Reflect.deleteProperty(document, 'hidden');
    }
  });

  it('displays an app response for a named practice without inventing a map location', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    try {
      const state = dashboardState({ lang: 'en', evidenceVersion: 1, reports: [], history: [], messages: [],
        requests: [{ id: 21, title: 'Can you work?', source: 'backend', remote: 'm1', remoteKind: 'request', targets: ['name:Remote Practice'], responses: {} }] });
      const http = await testDashboard(dashboardData({ mode: { demo: false, switchUrl: null } }), state);
      const store = TestBed.inject(DashboardStore);
      const fixture = TestBed.createComponent(Campaigns);
      fixture.componentRef.setInput('kind', 'requests');
      await fixture.whenStable();
      for (let i = 0; i < 10; i++) await Promise.resolve();
      const polling = store.poll();
      for (const url of ['/api/status', '/api/kvb/notes', '/api/kvb/disruptions']) (await nextRequest(http, 'GET', url)).flush([]);
      (await nextRequest(http, 'GET', '/api/kvb/messages/m1/answers')).flush({ id: 'm1', recipients: 1, answered: 1,
        counts: { 'Geöffnet': 1 }, answers: [{ practiceName: 'Remote Practice', answer: 'Geöffnet', answeredAt: '2026-01-02T00:00:00Z' }], pending: [] });
      const saved = await savedDashboard(http);
      expect(saved.overrides).toEqual({});
      await polling;
      await fixture.whenStable();
      const root: HTMLElement = fixture.nativeElement;
      expect(root.textContent).toContain('1 / 1 responses');
      expect(root.textContent).toContain('Available: 1');
      expect(root.querySelector('details')?.textContent).toContain('Remote Practice');
      expect(root.querySelector('details')?.textContent).toContain('Geöffnet');
      http.verify();
      fixture.destroy();
    } finally { Reflect.deleteProperty(document, 'hidden'); }
  });

  it('simulates only unanswered demo survey responses without replacing existing answers', async () => {
    const state = dashboardState({ lang: 'en', surveys: [{ id: 15, title: 'Impact survey', source: 'backend', targets: [1, 2], responses: { '1': 'no' } }] });
    const http = await testDashboard(dashboardData(), state);
    const fixture = TestBed.createComponent(Campaigns);
    fixture.componentRef.setInput('kind', 'messages');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Simulate survey responses')!.click();
    const saved = await savedDashboard(http);
    expect(saved.surveys[0].responses?.['1']).toBe('no');
    expect(saved.surveys[0].responses?.['2']).toBeDefined();
    await fixture.whenStable();
    expect(root.textContent).toContain('2 / 2 responses');
    http.verify();
    fixture.destroy();
  });

  it('does not offer simulated survey responses in production', async () => {
    const state = dashboardState({ lang: 'en', evidenceVersion: 1, surveys: [{ id: 16, title: 'Live survey', source: 'backend', targets: [1, 2], responses: {} }] });
    const http = await testDashboard(dashboardData({ mode: { demo: false, switchUrl: null } }), state);
    const fixture = TestBed.createComponent(Campaigns);
    fixture.componentRef.setInput('kind', 'messages');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Live survey');
    expect(fixture.nativeElement.textContent).not.toContain('Simulate survey responses');
    expect(fixture.nativeElement.textContent).toContain('0 / 2 responses');
    http.verify();
    fixture.destroy();
  });
});
