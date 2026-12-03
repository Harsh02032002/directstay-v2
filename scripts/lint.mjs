#!/usr/bin/env node
/**
 * Lint gate. Runs ESLint over the repo and compares the result with scripts/lint-baseline.json
 * (problem counts per file and rule, recorded from the code moved from v1).
 *
 *   node scripts/lint.mjs              # fail if any file/rule count grows, or a new file has problems
 *   node scripts/lint.mjs --update     # rewrite the baseline (only after fixing problems, never to hide new ones)
 */
import { ESLint } from 'eslint';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baselinePath = path.join(root, 'scripts/lint-baseline.json');
const eslint = new ESLint({ cwd: root });
const results = await eslint.lintFiles(['apps/*/src/**/*.{ts,tsx}', 'packages/*/src/**/*.ts', 'scripts/*.{mjs,ts}', 'tests/**/*.{ts,mjs}']);

const counts = {};
for (const r of results) {
  const rel = path.relative(root, r.filePath).split(path.sep).join('/');
  for (const m of r.messages) {
    const rule = m.ruleId || (m.fatal ? 'parse-error' : 'unknown');
    counts[rel] ??= {};
    counts[rel][rule] = (counts[rel][rule] || 0) + 1;
  }
}

if (process.argv.includes('--update')) {
  const sorted = Object.fromEntries(Object.keys(counts).sort().map((k) => [k, counts[k]]));
  fs.writeFileSync(baselinePath, JSON.stringify(sorted, null, 1) + '\n');
  console.log(`Lint baseline written: ${Object.keys(sorted).length} files with known problems.`);
  process.exit(0);
}

const baseline = fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')) : {};
const regressions = [];
for (const [file, rules] of Object.entries(counts)) {
  for (const [rule, n] of Object.entries(rules)) {
    const allowed = baseline[file]?.[rule] || 0;
    if (n > allowed) regressions.push({ file, rule, n, allowed });
  }
}
const total = Object.values(counts).reduce((a, r) => a + Object.values(r).reduce((x, y) => x + y, 0), 0);
const baseTotal = Object.values(baseline).reduce((a, r) => a + Object.values(r).reduce((x, y) => x + y, 0), 0);
console.log(`ESLint: ${results.length} files, ${total} known problems (baseline ${baseTotal}).`);
if (regressions.length) {
  const formatter = await eslint.loadFormatter('stylish');
  const offending = new Set(regressions.map((r) => r.file));
  console.log(formatter.format(results.filter((r) => offending.has(path.relative(root, r.filePath).split(path.sep).join('/')))));
  for (const r of regressions) console.error(`NEW: ${r.file} ${r.rule}: ${r.n} (baseline ${r.allowed})`);
  process.exit(1);
}
console.log('No new lint problems.');
