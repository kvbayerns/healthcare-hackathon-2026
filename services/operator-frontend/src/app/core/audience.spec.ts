import { describe, expect, it } from 'vitest';
import { selectAudience, type AudienceData } from './audience';

const data: AudienceData = {
  offices: [
    { id: 1, name: 'Praxis Nord', cell: 0, longitude: 12, latitude: 49 },
    { id: 2, name: 'Praxis Rand', cell: 0, longitude: 12, latitude: 49.013 },
    { id: 3, name: 'Praxis Süd', cell: 1, longitude: 12, latitude: 49.1 },
  ],
  doctors: [
    { office: 1, specialty: 0 }, { office: 2, specialty: 1 }, { office: 3, specialty: 1 },
  ],
  cells: [{ group: 0 }, { group: 1 }],
};

describe('campaign recipients', () => {
  it('filters a region by the doctors specialty', () => {
    const result = selectAudience(data, { mode: 'region', region: 0, specialty: 1 });
    expect(result.offices.map(office => office.name)).toEqual(['Praxis Rand']);
    expect(result.target).toBeNull();
  });

  it('includes the one kilometre watch zone only when requested', () => {
    const centre = { longitude: 12, latitude: 49, name: 'Nord' };
    const request = { mode: 'distance', centres: [centre], radiusKm: 1, watch: false, specialty: 'all' } as const;
    const inside = selectAudience(data, request);
    expect(inside.offices.map(office => office.name)).toEqual(['Praxis Nord']);
    expect(inside.watch.map(office => office.name)).toEqual(['Praxis Rand']);
    const withWatch = selectAudience(data, { ...request, watch: true });
    expect(withWatch.offices.map(office => office.name)).toEqual(['Praxis Nord', 'Praxis Rand']);
    expect(withWatch.target).toEqual({ lat: 49, lon: 12, radiusKm: 2, label: 'Nord · 1 km' });
  });

  it('keeps named recipients without inventing a location and deduplicates names', () => {
    const result = selectAudience(data, { mode: 'practices', officeIds: [1, 1], names: ['Praxis ohne Standort', 'Praxis ohne Standort'] });
    expect(result.offices.map(office => office.id)).toEqual([1]);
    expect(result.names).toEqual(['Praxis ohne Standort']);
    expect(result.target).toBeNull();
  });

  it('does not send an arbitrary geographic target for multiple centres', () => {
    const result = selectAudience(data, { mode: 'distance', centres: [
      { longitude: 12, latitude: 49, name: 'Nord' },
      { longitude: 12, latitude: 49.1, name: 'Süd' },
    ], radiusKm: 1, watch: false, specialty: 'all' });
    expect(result.offices.map(office => office.id)).toEqual([1, 3]);
    expect(result.target).toBeNull();
  });
});
