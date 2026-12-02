import { DOCUMENT } from '@angular/common';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { App } from '../app';
import { dashboardData, dashboardState } from '../features/heatmap/test-dashboard';
import { provideOperatorApi } from './api/operator-api';
import { DashboardStore } from './dashboard-store';

describe('deployment mode switch', () => {
  it('navigates to the configured other deployment without altering the current data', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    const destinations: string[] = [];
    const location = { href: window.location.href, origin: window.location.origin, assign: (url: string) => destinations.push(url) };
    const windowBoundary = new Proxy(window, { get(target, key) {
      if (key === 'location') return location;
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    } });
    const documentBoundary = new Proxy(document, { get(target, key) {
      if (key === 'defaultView') return windowBoundary;
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    } });
    try {
      TestBed.configureTestingModule({ providers: [provideOperatorApi(), provideHttpClientTesting(), { provide: DOCUMENT, useValue: documentBoundary }] });
      const http = TestBed.inject(HttpTestingController);
      const data = dashboardData({ mode: { demo: true, switchUrl: 'https://other.example/operator/' } });
      const state = dashboardState({ lang: 'en' });
      const initializing = TestBed.inject(DashboardStore).initialize();
      http.expectOne('/api/dashboard/data').flush(data);
      http.expectOne('/api/dashboard/state').flush(state);
      await initializing;
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      http.expectOne('/auth/oidc/config').flush({ enabled: false, authority: '', clientId: '' });
      await fixture.componentInstance.auth.initialize();
      http.expectOne('/api/dashboard/data').flush(data);
      http.expectOne('/api/dashboard/state').flush(state);
      await fixture.whenStable();
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Switch to production')!.click();
      expect(destinations).toEqual(['https://other.example/operator/']);
      http.verify();
      fixture.destroy();
    } finally { Reflect.deleteProperty(document, 'hidden'); }
  });
});
