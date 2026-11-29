// Assemble the server generator input from the two public contracts. Neither
// generated interface may silently change a shared model or replace an operation.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const output = resolve(process.argv[2] || resolve(root, 'services/status-backend/target/generated-contracts/server.json'));
const inputs = ['practice', 'operator'].map(name => resolve(root, `contracts/${name}-openapi.yaml`));
const docs = await Promise.all(inputs.map(async path => parse(await readFile(path, 'utf8'))));
const merged = {
  openapi: '3.0.3',
  info: { title: 'Plan B server API', version: docs[0].info.version },
  servers: docs[0].servers,
  paths: {},
  components: {},
};
const canonical = value => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
};
const tagNames = { practiceStatus: 'status', practiceNotes: 'notes', practiceDisruptions: 'disruptions' };
for (const doc of docs) {
  if (doc.openapi !== merged.openapi || doc.info.version !== merged.info.version) throw new Error('Public API OpenAPI versions differ');
  for (const [section, entries] of Object.entries(doc.components || {})) {
    const dest = merged.components[section] ||= {};
    for (const [name, value] of Object.entries(entries)) {
      if (name in dest && JSON.stringify(canonical(dest[name])) !== JSON.stringify(canonical(value))) {
        throw new Error(`Conflicting shared component ${section}/${name}`);
      }
      dest[name] = value;
    }
  }
  for (const [path, methods] of Object.entries(doc.paths)) {
    const dest = merged.paths[path] ||= {};
    for (const [method, operation] of Object.entries(methods)) {
      if (method in dest) throw new Error(`Duplicate operation ${method.toUpperCase()} ${path}`);
      dest[method] = {
        ...operation,
        tags: operation.tags?.map(tag => tagNames[tag] || tag),
        security: operation.security ?? doc.security,
      };
    }
  }
}
await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(merged, null, 2)}\n`);
