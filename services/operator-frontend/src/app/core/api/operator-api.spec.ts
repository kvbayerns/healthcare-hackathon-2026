import { DOCUMENT } from '@angular/common';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { OperatorAuth } from '../operator-auth';
import { OperatorApi, provideOperatorApi } from './operator-api';

describe('staff authentication challenge', () => {
  it('redirects once on concurrent 401 responses, prevents a reload loop and resets after successful dashboard loading', () => {
    const redirects: string[] = [];
    const storage = window.sessionStorage;
    storage.removeItem('cc-staff-challenge');
    const location = { href: 'http://localhost/operator/', origin: 'http://localhost', assign: (url: string) => redirects.push(url) };
    const browserDocument = { defaultView: { location, sessionStorage: storage } };
    const start = () => {
      TestBed.configureTestingModule({ providers: [provideOperatorApi(), provideHttpClientTesting(), { provide: DOCUMENT, useValue: browserDocument }] });
      return { api: TestBed.inject(OperatorApi), http: TestBed.inject(HttpTestingController) };
    };
    const reject = (http: HttpTestingController, url: string) => http.expectOne(url).flush({}, { status: 401, statusText: 'Unauthorized' });
    try {
      let { api, http } = start();
      api.getDashboardData().subscribe({ error: () => {} });
      api.getDashboardState().subscribe({ error: () => {} });
      reject(http, '/api/dashboard/data');
      reject(http, '/api/dashboard/state');
      expect(redirects).toEqual(['/auth/staff']);
      http.verify();

      TestBed.resetTestingModule();
      ({ api, http } = start());
      api.getDashboardData().subscribe({ error: () => {} });
      reject(http, '/api/dashboard/data');
      expect(redirects).toEqual(['/auth/staff']);
      http.verify();

      TestBed.resetTestingModule();
      ({ api, http } = start());
      api.getDashboardData().subscribe();
      api.getDashboardState().subscribe();
      http.expectOne('/api/dashboard/data').flush({});
      http.expectOne('/api/dashboard/state').flush({});
      api.listStatus().subscribe({ error: () => {} });
      reject(http, '/api/status');
      expect(redirects).toEqual(['/auth/staff', '/auth/staff']);
      http.verify();
    } finally {
      storage.removeItem('cc-staff-challenge');
      TestBed.resetTestingModule();
    }
  });

  it('marks OIDC API requests and never falls back to the Basic challenge on a 401', () => {
    const basicRedirects: string[] = [];
    const oidcUnauthorized: string[] = [];
    const auth = {
      oidcEnabled: () => true,
      requestHeaders: () => ({ 'X-Operator-Auth': 'oidc', Authorization: 'Bearer access-token' }),
      handleUnauthorized: () => oidcUnauthorized.push('oidc'),
    };
    const browserDocument = { defaultView: { location: { href: 'http://localhost/operator/', origin: 'http://localhost', assign: (url: string) => basicRedirects.push(url) }, sessionStorage: window.sessionStorage } };
    TestBed.configureTestingModule({ providers: [provideOperatorApi(), provideHttpClientTesting(), { provide: OperatorAuth, useValue: auth }, { provide: DOCUMENT, useValue: browserDocument }] });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(OperatorApi).listStatus().subscribe({ error: () => {} });
    const request = http.expectOne('/api/status');
    expect(request.request.headers.get('X-Operator-Auth')).toBe('oidc');
    expect(request.request.headers.get('Authorization')).toBe('Bearer access-token');
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(oidcUnauthorized).toEqual(['oidc']);
    expect(basicRedirects).toEqual([]);
    http.verify();
    TestBed.resetTestingModule();
  });
});

describe('logout', () => {
  it('overwrites the cached staff credentials with invalid ones, then reopens the sign-in page', async () => {
    const calls: unknown[][] = [];
    const redirects: string[] = [];
    class FakeRequest {
      onloadend: (() => void) | null = null;
      open(...args: unknown[]) { calls.push(args); }
      send() { queueMicrotask(() => this.onloadend?.()); }
    }
    const browserDocument = {
      defaultView: { XMLHttpRequest: FakeRequest, sessionStorage: window.sessionStorage, location: { assign: (url: string) => redirects.push(url) } },
    };
    window.sessionStorage.setItem('cc-staff-challenge', '1');
    TestBed.configureTestingModule({ providers: [provideOperatorApi(), provideHttpClientTesting(), { provide: DOCUMENT, useValue: browserDocument }] });
    await TestBed.inject(OperatorApi).logout();
    expect(calls).toEqual([['GET', '/auth/staff', true, 'logout', 'logout']]);
    expect(redirects).toEqual(['/auth/staff']);
    expect(window.sessionStorage.getItem('cc-staff-challenge')).toBeNull();
    TestBed.resetTestingModule();
  });
});
