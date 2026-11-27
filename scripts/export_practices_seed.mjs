// Export the dashboard dataset (data/bavaria.js) as the backend's seed file, with exactly the ids, names and
// synthetic doctors app.js builds in the browser, so dashboard and database agree.
//   node scripts/export_practices_seed.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import vm from 'node:vm';
const res = new URL('../services/status-backend/src/main/resources/', import.meta.url);
const ctx = {}; vm.runInNewContext(readFileSync(new URL('META-INF/resources/data/bavaria.js', res), 'utf8').replace('const BAVARIA', 'BAVARIA'), ctx);
const B = ctx.BAVARIA;
const practices = [], doctors = [];
let serial = 0;
for (const c of B.cells) for (let j = 0; j < c.total; j++) { // same order as app.js: by district, then position
  const id = ++serial, m = B.offices[id - 1];
  practices.push({ id, name: `Praxis ${B.cityNames[m[3]]} · ${String(id).padStart(4, '0')}`, city: B.cityNames[m[3]],
    district: c.name, region: B.regions[c.group][1], lon: m[0], lat: m[1], specialty: m[2] });
  doctors.push({ id, practiceId: id, firstName: 'Demo', lastName: `Doctor ${String(id).padStart(5, '0')}`, specialty: m[2], register: `DEMO-${id}` });
}
const NO = practices.length, EXTRA = Math.round(NO * .38); // app.js: ~1.4 doctors per practice
for (let i = NO + 1; i <= NO + EXTRA; i++) {
  const office = 1 + ((i - NO - 1) * 17) % NO;
  doctors.push({ id: i, practiceId: office, firstName: 'Demo', lastName: `Doctor ${String(i).padStart(5, '0')}`, specialty: doctors[office - 1].specialty, register: `DEMO-${i}` });
}
mkdirSync(new URL('seed/', res), { recursive: true });
const out = { source: B.source, specialties: B.specialties.map(s => s[1]), practices, doctors };
writeFileSync(new URL('seed/bavaria-practices.json', res), JSON.stringify(out));
console.log(`${practices.length} practices, ${doctors.length} doctors → seed/bavaria-practices.json`);
