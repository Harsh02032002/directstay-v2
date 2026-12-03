#!/usr/bin/env node
/**
 * Type-checks every workspace and compares the errors with scripts/typecheck-baseline.json.
 * v1 never had React type definitions installed, so ~90 type mismatches in the migrated screens were invisible there.
 * They are recorded in the baseline (runtime is unaffected); CI fails only on NEW errors.
 *   node scripts/typecheck.mjs            # check
 *   node scripts/typecheck.mjs --update   # rewrite the baseline after fixing errors
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baselineFile = path.join(root, 'scripts/typecheck-baseline.json');
const workspaces = ['packages/shared', 'apps/api', 'apps/web'];
const found = [];
for (const ws of workspaces) {
  const r = spawnSync('npx', ['tsc', '--noEmit', '-p', '.'], { cwd: path.join(root, ws), encoding: 'utf8' });
  for (const line of `${r.stdout}${r.stderr}`.split('\n')) {
    const m = line.match(/^(.+?)\(\d+,\d+\): (error TS\d+: .*)$/);
    if (m) found.push(`${ws}/${m[1]} :: ${m[2]}`);
  }
}
const count = (list) => list.reduce((acc, k) => ((acc[k] = (acc[k] || 0) + 1), acc), {});
if (process.argv.includes('--update')) {
  fs.writeFileSync(baselineFile, JSON.stringify({ total: found.length, errors: count(found) }, null, 1) + '\n');
  console.log(`Baseline updated: ${found.length} known errors`);
  process.exit(0);
}
const base = fs.existsSync(baselineFile) ? JSON.parse(fs.readFileSync(baselineFile, 'utf8')).errors : {};
const now = count(found);
const added = Object.entries(now).filter(([k, n]) => n > (base[k] || 0));
const fixed = Object.entries(base).filter(([k, n]) => (now[k] || 0) < n);
console.log(`Type errors: ${found.length} (baseline ${Object.values(base).reduce((a, b) => a + b, 0)})`);
if (fixed.length) console.log(`Fixed since baseline: ${fixed.length} (run with --update to lower the baseline)`);
if (added.length) {
  console.error('NEW type errors:\n' + added.map(([k]) => '  ' + k).join('\n'));
  process.exit(1);
}
console.log('No new type errors.');
