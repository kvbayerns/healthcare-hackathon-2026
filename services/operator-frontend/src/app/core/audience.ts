export interface AudienceOffice {
  id: number;
  name?: string | null;
  cell: number;
  longitude: number;
  latitude: number;
}

export interface AudienceData {
  offices: AudienceOffice[];
  doctors: { office: number; specialty: number }[];
  cells: { group: number }[];
}

type Specialty = number | 'all';
export interface Centre { longitude: number; latitude: number; name: string }
export type AudienceSelection =
  | { mode: 'region'; region: number | 'all'; specialty: Specialty }
  | { mode: 'distance'; centres: readonly Centre[]; radiusKm: number; watch: boolean; specialty: Specialty }
  | { mode: 'practices'; officeIds: readonly number[]; names: readonly string[] };

export interface AudienceResult {
  offices: AudienceOffice[];
  names: string[];
  inside: AudienceOffice[];
  watch: AudienceOffice[];
  target: { lat: number; lon: number; radiusKm: number; label: string } | null;
}

/** Great-circle distance in kilometres, with coordinates in degrees. */
export function distanceKm(a: Centre, b: Pick<AudienceOffice, 'latitude' | 'longitude'>): number {
  const radians = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * radians;
  const dLon = (b.longitude - a.longitude) * radians;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * radians) *
    Math.cos(b.latitude * radians) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function selectAudience(data: AudienceData, selection: AudienceSelection): AudienceResult {
  const result: AudienceResult = { offices: [], names: [], inside: [], watch: [], target: null };
  if (selection.mode === 'practices') {
    const ids = new Set(selection.officeIds);
    result.offices = data.offices.filter(office => ids.has(office.id));
    result.names = [...new Set(selection.names)];
    return result;
  }

  const specialtyOffices = selection.specialty === 'all' ? null : new Set(
    data.doctors.filter(doctor => doctor.specialty === selection.specialty).map(doctor => doctor.office),
  );
  const offices = data.offices.filter(office => !specialtyOffices || specialtyOffices.has(office.id));
  if (selection.mode === 'region') {
    result.offices = offices.filter(office => selection.region === 'all' || data.cells[office.cell]?.group === selection.region);
    return result;
  }

  for (const office of offices) {
    const distance = Math.min(...selection.centres.map(centre => distanceKm(centre, office)));
    if (distance <= selection.radiusKm) result.inside.push(office);
    else if (distance <= selection.radiusKm + 1) result.watch.push(office);
  }
  result.offices = selection.watch ? [...result.inside, ...result.watch] : result.inside;
  if (selection.centres.length === 1) {
    const centre = selection.centres[0];
    result.target = {
      lat: centre.latitude,
      lon: centre.longitude,
      radiusKm: Math.min(500, Math.max(0.1, selection.radiusKm + (selection.watch ? 1 : 0))),
      label: `${centre.name} · ${selection.radiusKm} km`,
    };
  }
  return result;
}
