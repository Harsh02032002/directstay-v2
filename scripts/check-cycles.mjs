#!/usr/bin/env node
/**
 * Circular import check. Builds the import graph of the web app, the API and the shared package with esbuild's
 * metafile (no output written) and lists every import cycle (strongly connected component). Cycles already present
 * in the code moved from v1 are recorded in scripts/cycles-baseline.json; a NEW cycle fails CI.
 *
 *   node scripts/check-cycles.mjs            # check
 *   node scripts/check-cycles.mjs --update   # rewrite the baseline (only when a cycle was removed)
 */
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const entries = ['apps/web/src/main.tsx', 'apps/api/src/legacy/main.ts', 'apps/api/src/index.ts'];

const graph = new Map();
for (const entry of entries) {
  const result = await esbuild.build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    write: false,
    metafile: true,
    platform: entry.startsWith('apps/web') ? 'browser' : 'node',
    format: 'esm',
    packages: 'external',
    logLevel: 'silent',
    loader: { '.css': 'empty', '.svg': 'empty', '.png': 'empty', '.jpg': 'empty', '.webp': 'empty' },
    plugins: [
      {
        // workspace package: follow it as source so cycles through packages/shared are seen
        name: 'workspace-shared',
        setup(b) {
          b.onResolve({ filter: /^@directstay\/shared(\/.*)?$/ }, (args) => {
            const sub = args.path.replace(/^@directstay\/shared\/?/, '') || 'index';
            return { path: path.join(root, 'packages/shared/src', `${sub}.ts`) };
          });
        },
      },
    ],
  });
  for (const [file, info] of Object.entries(result.metafile.inputs)) {
    if (file.includes('node_modules')) continue;
    const deps = graph.get(file) || new Set();
    for (const imp of info.imports) if (!imp.external && !imp.path.includes('node_modules')) deps.add(imp.path);
    graph.set(file, deps);
  }
}

// Tarjan's strongly connected components
let index = 0;
const stack = [];
const meta = new Map();
const cycles = [];
function strong(v) {
  meta.set(v, { index, low: index, on: true });
  index++;
  stack.push(v);
  for (const w of graph.get(v) || []) {
    if (!meta.has(w)) {
      strong(w);
      meta.get(v).low = Math.min(meta.get(v).low, meta.get(w).low);
    } else if (meta.get(w).on) {
      meta.get(v).low = Math.min(meta.get(v).low, meta.get(w).index);
    }
  }
  if (meta.get(v).low === meta.get(v).index) {
    const comp = [];
    let w;
    do {
      w = stack.pop();
      meta.get(w).on = false;
      comp.push(w);
    } while (w !== v);
    if (comp.length > 1) cycles.push(comp.sort());
  }
}
for (const v of graph.keys()) if (!meta.has(v)) strong(v);

const key = (c) => c.join(' <-> ');
const found = cycles.map(key).sort();
const baselinePath = path.join(root, 'scripts/cycles-baseline.json');
if (process.argv.includes('--update')) {
  fs.writeFileSync(baselinePath, JSON.stringify({ note: 'Import cycles inherited from v1. Remove entries as cycles are broken; never add new ones.', cycles: found }, null, 1) + '\n');
  console.log(`Cycle baseline written: ${found.length} cycle group(s).`);
  process.exit(0);
}
const baseline = new Set(fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')).cycles : []);
const fresh = found.filter((c) => !baseline.has(c));
console.log(`Import graph: ${graph.size} files, ${found.length} cycle group(s) (${baseline.size} known).`);
if (fresh.length) {
  for (const c of fresh) console.error(`NEW import cycle: ${c}`);
  process.exit(1);
}
console.log('No new import cycles.');
