#!/usr/bin/env python3
"""Build the dashboard's Bavaria dataset from open data.

Inputs (downloaded once, not committed):
  --osm     Overpass JSON of Bavarian doctor practices (amenity=doctors / healthcare=doctor|psychotherapist)
  --kreise  GeoJSON of German districts (github.com/isellsoap/deutschlandGeoJSON, 4_kreise/3_mittel, Unlicense)
Output:
  --out     SQL seed for the Quarkus dashboard database

Locations and specialties are real (© OpenStreetMap contributors, ODbL). Practice and doctor NAMES are
deliberately not copied: they are personal data, and the dashboard attaches simulated crisis statuses to them.
Availability statuses are a synthetic flood scenario.

Usage:
  python3 scripts/build_bavaria_data.py --osm doctors.json --kreise kreise.json \
    --out services/status-backend/src/main/resources/dashboard-seed.sql
Overpass query used:
  [out:json][timeout:180];area["ISO3166-2"="DE-BY"][admin_level=4]->.by;
  (nwr["amenity"="doctors"](area.by);nwr["healthcare"="doctor"](area.by);nwr["healthcare"="psychotherapist"](area.by););
  out center tags;
"""
import argparse, json, math, random

REGIONS = [  # NAME_2 in the district file -> (English, German)
    ('Oberbayern', 'Upper Bavaria', 'Oberbayern'), ('Niederbayern', 'Lower Bavaria', 'Niederbayern'),
    ('Oberpfalz', 'Upper Palatinate', 'Oberpfalz'), ('Oberfranken', 'Upper Franconia', 'Oberfranken'),
    ('Mittelfranken', 'Middle Franconia', 'Mittelfranken'), ('Unterfranken', 'Lower Franconia', 'Unterfranken'),
    ('Schwaben', 'Swabia', 'Schwaben'),
]
SPECIALTIES = [  # (English, German, OSM healthcare:speciality values)
    ('General Practice', 'Allgemeinmedizin', {'general', 'family_medicine'}),
    ('Internal Medicine', 'Innere Medizin', {'internal', 'cardiology', 'gastroenterology', 'pulmonology', 'oncology', 'nephrology', 'rheumatology', 'endocrinology', 'diabetology', 'haematology', 'angiology', 'geriatrics'}),
    ('Pediatrics', 'Kinder- und Jugendmedizin', {'paediatrics', 'pediatrics', 'neonatology'}),
    ('Gynecology', 'Gynäkologie', {'gynaecology', 'obstetrics'}),
    ('Orthopedics', 'Orthopädie', {'orthopaedics', 'trauma', 'sports_medicine'}),
    ('Ophthalmology', 'Augenheilkunde', {'ophthalmology'}),
    ('ENT', 'HNO', {'otolaryngology'}),
    ('Dermatology', 'Dermatologie', {'dermatology', 'venereology'}),
    ('Psychiatry & Psychotherapy', 'Psychiatrie & Psychotherapie', {'psychiatry', 'child_psychiatry', 'psychotherapist', 'behavior', 'psychotherapy', 'psychosomatic_medicine'}),
    ('Neurology', 'Neurologie', {'neurology', 'neurosurgery'}),
    ('Radiology', 'Radiologie', {'radiology', 'nuclear', 'radiotherapy'}),
    ('Urology', 'Urologie', {'urology'}),
    ('Surgery', 'Chirurgie', {'surgery', 'plastic_surgery', 'vascular_surgery'}),
    ('Other / not specified', 'Sonstige / k. A.', set()),
]
NOT_KVB = {'dentist', 'orthodontics', 'dental_oral_maxillo_facial_surgery', 'physiotherapy', 'chiropractic', 'naturopathy',
           'osteopathy', 'veterinary', 'occupational_therapy', 'speech_therapy', 'podiatry', 'alternative'}
CITIES = [  # fly-to list: name, lon, lat
    ('München', 11.5755, 48.1374), ('Nürnberg', 11.0775, 49.4527), ('Augsburg', 10.8978, 48.3705), ('Regensburg', 12.1016, 49.0134),
    ('Ingolstadt', 11.4250, 48.7665), ('Würzburg', 9.9534, 49.7913), ('Fürth', 10.9887, 49.4771), ('Erlangen', 11.0040, 49.5897),
    ('Bamberg', 10.8869, 49.8988), ('Bayreuth', 11.5783, 49.9456), ('Landshut', 12.1508, 48.5372), ('Passau', 13.4319, 48.5667),
    ('Rosenheim', 12.1289, 47.8561), ('Kempten', 10.3138, 47.7267), ('Aschaffenburg', 9.1355, 49.9769), ('Schweinfurt', 10.2324, 50.0492),
    ('Hof', 11.9168, 50.3135), ('Deggendorf', 12.9601, 48.8353), ('Straubing', 12.5730, 48.8777), ('Amberg', 11.8634, 49.4446),
    ('Weiden i.d.OPf.', 12.1561, 49.6768), ('Garmisch-Partenkirchen', 11.0957, 47.4917),
]
# Synthetic flood scenario along Danube / Inn: (lon, lat, radius km, peak probability of "unavailable")
HOTSPOTS = [(13.43, 48.57, 28, .55), (12.96, 48.83, 22, .45), (12.13, 47.86, 30, .42), (12.10, 49.01, 14, .30)]
W, H, PAD = 593, 629, 14


def km(a, b):
    r = math.pi / 180
    h = math.sin((b[1] - a[1]) * r / 2) ** 2 + math.cos(a[1] * r) * math.cos(b[1] * r) * math.sin((b[0] - a[0]) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def rings_of(geom):
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    return [ring for poly in polys for ring in poly]


def inside(pt, rings):  # even-odd over all rings, so holes (enclosed cities) are excluded
    x, y, ok = pt[0], pt[1], False
    for ring in rings:
        for i in range(len(ring)):
            (x1, y1), (x2, y2) = ring[i - 1][:2], ring[i][:2]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                ok = not ok
    return ok


def simplify(pts, tol):  # Douglas-Peucker
    if len(pts) < 4:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy) or 1e-12
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / norm
        if d > dmax:
            dmax, idx = d, i
    if dmax <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[:idx + 1], tol)[:-1] + simplify(pts[idx:], tol)


def simplify_ring(pts, tol):  # closed ring: start == end, so split it before Douglas-Peucker
    mid = len(pts) // 2
    return simplify(pts[:mid + 1], tol)[:-1] + simplify(pts[mid:], tol)


def specialty_of(tags):
    if tags.get('healthcare') == 'psychotherapist':
        return 8
    vals = [v.strip() for v in (tags.get('healthcare:speciality') or '').split(';') if v.strip()]
    if vals and all(v in NOT_KVB for v in vals):
        return None
    for v in vals:
        for i, (_, _, keys) in enumerate(SPECIALTIES):
            if v in keys:
                return i
    return len(SPECIALTIES) - 1


def write_seed(data, out):
    """Export the dashboard's fictional register and map data as portable SQL."""
    def sql(value):
        if value is None:
            return 'NULL'
        if isinstance(value, str):
            return "'" + value.replace("'", "''") + "'"
        return str(value)

    offices = []
    doctors = []
    serial = 0
    for cell in data['cells']:
        for j in range(cell['total']):
            serial += 1
            lon, lat, specialty, city = data['offices'][serial - 1]
            status = 'available' if j < cell['available'] else 'unavailable' if j < cell['available'] + cell['unavailable'] else 'unknown'
            age = 8 + j % 13 if status == 'unknown' else j % 8
            last = (None if j % 3 == 0 else ('available' if j % 2 else 'unavailable')) if status == 'unknown' else status
            offices.append((serial, cell['id'], f"Praxis {data['cityNames'][city]} · {serial:04d}", last, age, lon, lat, specialty, city, last, age))
            doctors.append((serial, 'Demo', f'Doctor {serial:05d}', '', specialty, serial, f'DEMO-{serial}'))
    # Match the original JS Math.round, including the half-up case.
    extra = math.floor(serial * .38 + .5)
    for i in range(serial + 1, serial + extra + 1):
        office = 1 + ((i - serial - 1) * 17) % serial
        doctors.append((i, 'Demo', f'Doctor {i:05d}', '', doctors[office - 1][4], office, f'DEMO-{i}'))
    metadata = {k: v for k, v in data.items() if k != 'offices'}
    survey_ids = [d[0] for d in doctors if data['cells'][offices[d[5] - 1][1]]['flood']][:1000]
    answered = math.floor(serial * .818 + .5)
    state = {
        'lang': 'en', 'threshold': 8, 'hours': 0, 'scope': 'all', 'page': 'overview', 'mode': 'map',
        'zoom': 1, 'selected': None, 'addedDoctors': [], 'addedOffices': [], 'overrides': {},
        'reports': [{'name': n, 'group': g, 'status': s, 'time': t} for n, g, s, t in [
            ('Praxis München-Schwabing', 0, 'available', '08:34'), ('Praxis Passau', 1, 'unavailable', '08:32'),
            ('Praxis Landshut', 1, 'available', '08:28'), ('Praxis Garmisch-Partenkirchen', 0, 'unknown', '08:25'),
            ('Praxis Deggendorf', 1, 'unavailable', '08:24')]],
        'requests': [{'id': 1, 'title': 'Regional availability check', 'titleDE': 'Regionale Statusabfrage',
                      'scope': 'all', 'specialty': 'all', 'targets': list(range(1, serial + 1)),
                      'responses': {str(i + 1): 'unavailable' if i % 10 == 0 else 'available' for i in range(answered)}, 'time': '07:10'}],
        'messages': [], 'linkedDoctors': [],
        'surveys': [{'id': 1, 'title': 'Flood impact survey', 'titleDE': 'Hochwasserbefragung',
                     'question': 'Are you affected by the flood?', 'questionDE': 'Sind Sie vom Hochwasser betroffen?',
                     'scope': 'all', 'scopeLabel': 'Danube / Inn flood districts', 'scopeLabelDE': 'Hochwasser-Landkreise Donau / Inn',
                     'specialty': 'all', 'targets': survey_ids,
                     'responses': {str(id): 'yes' if i < 180 else 'no' if i < 600 else 'unaware' for i, id in enumerate(survey_ids[:680])},
                     'time': '08:15', 'seed': True}],
        'history': [69, 70, 69, 71, 70, 71, 70, 71], 'newReports': 4, 'proposal': 'none',
        'search': '', 'listPage': 0, 'registerMode': 'doctors', 'topic': 'all', 'updated': '08:38'
    }
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write('-- Generated from open map data; names, doctors and availability are fictional.\n')
        fh.write('INSERT INTO dashboard_metadata (id, data) VALUES (1, ' + sql(json.dumps(metadata, ensure_ascii=False, separators=(',', ':'))) + ');\n')
        fh.write('INSERT INTO dashboard_state (id, data, initial_data) VALUES (1, ' + sql(json.dumps(state, ensure_ascii=False, separators=(',', ':'))) + ', ' + sql(json.dumps(state, ensure_ascii=False, separators=(',', ':'))) + ');\n')
        for table, columns, rows in [
            ('dashboard_office', 'id, cell, name, last_status, age, longitude, latitude, specialty, city_index, initial_last, initial_age', offices),
            ('dashboard_doctor', 'id, first_name, last_name, email, specialty, office_id, register_id', doctors),
        ]:
            for start in range(0, len(rows), 200):
                values = ','.join('(' + ','.join(sql(v) for v in row) + ')' for row in rows[start:start + 200])
                fh.write(f'INSERT INTO {table} ({columns}) VALUES {values};\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--osm', required=True); ap.add_argument('--kreise', required=True); ap.add_argument('--out', required=True)
    a = ap.parse_args()
    osm = json.load(open(a.osm, encoding='utf-8'))
    kreise = [f for f in json.load(open(a.kreise, encoding='utf-8'))['features'] if f['properties']['NAME_1'] == 'Bayern']
    # Landkreise first, cities after, so enclosed cities draw on top of the Landkreis around them.
    kreise.sort(key=lambda f: (f['properties']['TYPE_3'] != 'Landkreise', f['properties']['NAME_3']))
    region_idx = {r[0]: i for i, r in enumerate(REGIONS)}

    allpts = [p[:2] for f in kreise for ring in rings_of(f['geometry']) for p in ring]
    lon0, lon1 = min(p[0] for p in allpts), max(p[0] for p in allpts)
    lat0, lat1 = min(p[1] for p in allpts), max(p[1] for p in allpts)
    kx = math.cos(math.radians((lat0 + lat1) / 2))
    s = min((W - 2 * PAD) / ((lon1 - lon0) * kx), (H - 2 * PAD) / (lat1 - lat0))
    ox, oy = (W - (lon1 - lon0) * kx * s) / 2, (H - (lat1 - lat0) * s) / 2
    proj = lambda lon, lat: (ox + (lon - lon0) * kx * s, oy + (lat1 - lat) * s)

    cells = []
    for i, f in enumerate(kreise):
        p = f['properties']
        rings = rings_of(f['geometry'])
        svg = [simplify_ring([proj(*q[:2]) for q in r], .55) for r in rings]
        polys = f['geometry']['coordinates'] if f['geometry']['type'] == 'MultiPolygon' else [f['geometry']['coordinates']]
        geo = [[simplify_ring([tuple(q[:2]) for q in r], .002) for r in poly] for poly in polys]  # MultiPolygon: parts + holes
        name = p['NAME_3'].replace(' Städte', '')
        cells.append({'id': i, 'name': name, 'city': p['TYPE_3'] != 'Landkreise', 'group': region_idx[p['NAME_2']],
                      'path': ' '.join('M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in r) + ' Z' for r in svg if len(r) > 2),
                      'geo': [[[[round(x, 4), round(y, 4)] for x, y in r] for r in poly if len(r) > 3] for poly in geo], '_rings': rings})

    rand = random.Random(2026)
    seen, practices, skipped = set(), [], {'not_kvb': 0, 'outside': 0, 'duplicate': 0}
    for e in osm['elements']:
        tags = e.get('tags', {})
        lon, lat = (e['lon'], e['lat']) if e['type'] == 'node' else (e['center']['lon'], e['center']['lat'])
        sp = specialty_of(tags)
        if sp is None:
            skipped['not_kvb'] += 1; continue
        key = (round(lon, 5), round(lat, 5), sp)
        if key in seen:
            skipped['duplicate'] += 1; continue
        seen.add(key)
        cell = next((c['id'] for c in cells if inside((lon, lat), c['_rings'])), None)
        if cell is None:
            skipped['outside'] += 1; continue
        city = tags.get('addr:city') or cells[cell]['name']
        risk = max((peak * max(0, 1 - km((lon, lat), (hx, hy)) / r) for hx, hy, r, peak in HOTSPOTS), default=0)
        u = rand.random()
        status = 1 if u < .03 + risk else 2 if u < .03 + risk + .13 else 0  # 0 available, 1 unavailable, 2 unknown
        practices.append((cell, status, round(lon, 5), round(lat, 5), sp, city))

    practices.sort(key=lambda p: (p[0], p[1]))  # app.js assigns statuses by order inside each cell
    city_names = sorted({p[5] for p in practices})
    cidx = {c: i for i, c in enumerate(city_names)}
    for c in cells:
        mine = [p for p in practices if p[0] == c['id']]
        c['total'] = len(mine)
        c['available'], c['unavailable'], c['unknown'] = (sum(p[1] == k for p in mine) for k in (0, 1, 2))
        c['flood'] = bool(mine) and c['unavailable'] / len(mine) > .18
        del c['_rings']

    anchors = []
    for i, r in enumerate(REGIONS):  # label position = area-weighted centroid of the region's districts
        sx = sy = sa = 0
        for c in cells:
            if c['group'] != i:
                continue
            for seg in c['path'].split('Z'):
                pts = [tuple(map(float, q.split(','))) for q in seg.replace('M', '').replace('L', '').split()]
                if len(pts) < 3:
                    continue
                ar = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1])) / 2
                cx = sum((x1 + x2) * (x1 * y2 - x2 * y1) for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]))
                cy = sum((y1 + y2) * (x1 * y2 - x2 * y1) for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]))
                if abs(ar) > 1:
                    sx += cx / 6; sy += cy / 6; sa += ar
        anchors.append([round(sx / sa), round(sy / sa), r[1]])

    data = {
        'source': f"Practice locations & specialties: © OpenStreetMap contributors (ODbL), snapshot {osm.get('osm3s', {}).get('timestamp_osm_base', '')[:10]}. "
                  "District boundaries: deutschlandGeoJSON (Unlicense). Names and availability are fictional.",
        'regions': [[r[1], r[2]] for r in REGIONS], 'anchors': anchors,
        'specialties': [[s_[0], s_[1]] for s_ in SPECIALTIES], 'cities': CITIES, 'cityNames': city_names,
        'proj': {'lon0': lon0, 'lat1': lat1, 'kx': kx, 's': s, 'ox': ox, 'oy': oy},
        'cells': cells, 'offices': [[p[2], p[3], p[4], cidx[p[5]]] for p in practices],
    }
    # Self-check: every practice is in exactly one cell and the per-cell counts add up.
    assert sum(c['total'] for c in cells) == len(practices) > 1000
    assert all(c['available'] + c['unavailable'] + c['unknown'] == c['total'] for c in cells)
    assert len({c['group'] for c in cells}) == 7 and len(cells) == 96
    write_seed(data, a.out)
    print(f"{len(practices)} practices in {len(cells)} districts; skipped {skipped}; "
          f"flood districts: {[c['name'] for c in cells if c['flood']]}")


if __name__ == '__main__':
    main()
