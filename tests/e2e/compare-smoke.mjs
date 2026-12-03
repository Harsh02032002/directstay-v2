#!/usr/bin/env node
// Compares two ui-smoke.json files (v1 vs v2). Exit code 1 when any screen differs or has errors in v2.
//   node tests/e2e/compare-smoke.mjs v1.json v2.json            # strict (both runs on the same day)
//   node tests/e2e/compare-smoke.mjs baseline.json new.json --ci  # date-independent: screens reachable, no errors
import fs from 'node:fs';
const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ci = process.argv.includes('--ci');
const [a, b] = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const keys = ci
  ? ['clicked', 'popup', 'errorScreen']
  : ['clicked', 'popup', 'title', 'headings', 'buttons', 'inputs', 'tables', 'textLength', 'errorScreen'];
let diffs = 0;
const byPath = new Map(a.map((r) => [r.path.join(' > '), r]));
for (const r of b) {
  const k = r.path.join(' > ');
  const o = byPath.get(k);
  const pick = (x) => JSON.stringify(Object.fromEntries(keys.map((key) => [key, x?.[key]])));
  if (!o || pick(o) !== pick(r)) {
    diffs++;
    console.log(`DIFF ${k}\n  v1 ${o ? pick(o) : '(missing)'}\n  v2 ${pick(r)}`);
  }
  if (r.errors?.length) console.log(`ERRORS ${k}: ${r.errors.join(' | ')}`);
}
const errs = b.filter((r) => r.errors?.length || r.errorScreen).length;
console.log(`${b.length} screens compared, ${diffs} differ, ${errs} with errors in v2`);
process.exit(diffs || errs ? 1 : 0);
