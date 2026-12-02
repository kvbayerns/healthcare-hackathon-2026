import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { dashboardData, dashboardState, testDashboard } from '../heatmap/test-dashboard';
import { Register } from './register';

describe('Register', () => {
  it('switches modes, searches, paginates and shows practice status', async () => {
    const offices = Array.from({ length: 21 }, (_, i) => ({ id: i + 1, name: `Practice ${i + 1}`, cell: 0, longitude: 0, latitude: 0, age: 0, last: 'available' }));
    const http = await testDashboard(dashboardData({ practiceRecords: offices, doctors: [{ id: 1, office: 1, first: 'Ada', last: 'Example', register: '42', specialty: 0 }] }), dashboardState({ lang: 'en' }));
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('Ada Example');
    root.querySelectorAll<HTMLButtonElement>('[role="group"] button')[1].click();
    await fixture.whenStable();
    expect(root.querySelectorAll('tbody tr')).toHaveLength(20);
    expect(root.textContent).toContain('Available');
    [...root.querySelectorAll('button')].find(button => button.textContent?.includes('Next'))!.click();
    await fixture.whenStable();
    expect(root.textContent).toContain('Practice 21');
    const input = root.querySelector('input')!;
    input.value = 'Practice 2';
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(root.textContent).toContain('1 / 1');
    expect(root.querySelectorAll('tbody tr')).toHaveLength(3);
    http.verify();
  });

  it('only shows practices and doctors returned by the database, not legacy snapshot entries', async () => {
    const http = await testDashboard(dashboardData(), dashboardState({
      lang: 'en',
      addedOffices: [{ id: 99, name: 'Legacy Phantom Practice', cell: 0, longitude: 0, latitude: 0, age: 0, last: 'available' }],
      addedDoctors: [{ id: 99, office: 99, first: 'Legacy', last: 'Phantom Doctor', register: '99', specialty: 0 }],
    }));
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('A One');
    expect(root.textContent).not.toContain('Phantom Doctor');
    root.querySelectorAll<HTMLButtonElement>('[role="group"] button')[1].click();
    await fixture.whenStable();
    expect(root.textContent).toContain('Practice Alpha');
    expect(root.textContent).not.toContain('Phantom Practice');
    expect([...root.querySelectorAll('button')].map(button => button.textContent?.toLowerCase())).not.toEqual(expect.arrayContaining(['add practice', 'delete practice', 'add doctor', 'delete doctor']));
    http.verify();
  });
});
