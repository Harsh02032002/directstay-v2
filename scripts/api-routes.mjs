#!/usr/bin/env node
/**
 * Lists every HTTP route registered by the API (static scan of apps/api/src) and compares it with
 * docs/api-routes.json, so a route can never disappear silently while code is being moved around.
 *   node scripts/api-routes.mjs           # check (used by npm test)
 *   node scripts/api-routes.mjs --update  # accept the current list
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiSrc = path.join(root, 'apps/api/src');
const manifest = path.join(root, 'docs/api-routes.json');
const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.ts$/.test(e.name) && !/\.test\.ts$/.test(e.name)) files.push(p);
  }
};
walk(apiSrc);
const routes = [];
const re = /\b(app|router)\.(get|post|put|patch|delete|all)\(\s*(\[[^\]]*\]|"[^"]*"|'[^']*'|`[^`]*`)/g;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  let m;
  while ((m = re.exec(src))) {
    const paths = m[3].startsWith('[') ? [...m[3].matchAll(/["'`]([^"'`]+)["'`]/g)].map((x) => x[1]) : [m[3].slice(1, -1)];
    for (const p of paths) routes.push({ method: m[2].toUpperCase(), path: (m[1] === 'router' ? '(v2) ' : '') + p, file: path.relative(root, f) });
  }
  // v2 modules declare routes with defineRoute(router, MOUNT_CONST, { method: 'get', path: '/x', ... })
  const mounts = Object.fromEntries([...src.matchAll(/export const (\w+_MOUNT) = '([^']+)'/g)].map((x) => [x[1], x[2]]));
  for (const d of src.matchAll(/defineRoute\(\s*\w+\s*,\s*(\w+)\s*,\s*\{\s*method:\s*'(\w+)',\s*path:\s*'([^']*)'/g)) {
    const mount = mounts[d[1]];
    if (!mount) continue;
    routes.push({ method: d[2].toUpperCase(), path: mount + (d[3] === '/' ? '' : d[3]), file: path.relative(root, f) });
  }
}
routes.sort((a, b) => (a.path + a.method).localeCompare(b.path + b.method));
if (process.argv.includes('--update')) {
  fs.writeFileSync(manifest, JSON.stringify({ count: routes.length, routes }, null, 1) + '\n');
  console.log(`docs/api-routes.json updated: ${routes.length} routes`);
  process.exit(0);
}
const known = JSON.parse(fs.readFileSync(manifest, 'utf8')).routes;
const k = (r) => `${r.method} ${r.path}`;
const now = new Set(routes.map(k));
const before = new Set(known.map(k));
const missing = [...before].filter((x) => !now.has(x));
const added = [...now].filter((x) => !before.has(x));
console.log(`API routes: ${routes.length} (manifest ${known.length})`);
if (added.length) console.log('New routes (run with --update to accept):\n  ' + added.join('\n  '));
if (missing.length) {
  console.error('MISSING routes:\n  ' + missing.join('\n  '));
  process.exit(1);
}
