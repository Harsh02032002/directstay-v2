#!/usr/bin/env node
/**
 * Runs the regression tests migrated from v1 (tests/legacy) and writes tests/legacy-results.json.
 *
 *   node tests/run-legacy.mjs                 # unit/static tests only (safe anywhere, used by CI)
 *   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/directstay_test node tests/run-legacy.mjs --db
 *                                             # + tests that write to a database (test database only!)
 *   node tests/run-legacy.mjs --server        # + tests that call a locally running API (localhost:3000 / 3031)
 *
 * Safety: DB tests get MONGODB_URI from TEST_MONGODB_URI only, and only when its database name looks like a test
 * database. A production URI in .env is never used (the tests' own dotenv.config() does not override it).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'tests/legacy');
const args = new Set(process.argv.slice(2));
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

// Tests that write to MongoDB
const DB_TESTS = new Set([
  'qa-backend-db-audit.test.ts',
  'qa-sandbox-hotel.ts',
  'test-invoice-numbering.ts',
  'test-phase3-operations.ts',
  'test-phase4-invoice-lifecycle.ts',
  'test-phase5-payments-undo-sync.ts',
  'test-phase6-finance-and-tariff.ts',
  'test-phase7-acceptance-20-scenarios.ts',
]);
// Tests that call a running API server on localhost
const SERVER_TESTS = new Set(['test-finance-e2e.mjs', 'verify-ota-complete.mjs', 'test-phase2-backend-billing.ts']);
// Not a test: aggregates the others
const SKIP = new Set(['run-all-functional-tests.ts']);

const TEST_DB = /(test|local|sandbox|staging|dev|qa|e2e)/i;
function dbName(uri) {
  const m = String(uri || '').match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  return m ? decodeURIComponent(m[1]) : '';
}

const files = fs
  .readdirSync(dir)
  .filter((f) => /\.(ts|mjs)$/.test(f) && !SKIP.has(f))
  .filter((f) => only.length === 0 || only.some((o) => f.includes(o)))
  .sort();

const results = [];
for (const f of files) {
  const kind = DB_TESTS.has(f) ? 'db' : SERVER_TESTS.has(f) ? 'server' : 'unit';
  const env = { ...process.env, MONGODB_URI: '', MONGO_URI: '', FORCE_COLOR: '0' };
  if (kind === 'db') {
    if (!args.has('--db')) {
      results.push({ file: f, kind, status: 'SKIPPED', note: 'needs --db and TEST_MONGODB_URI' });
      continue;
    }
    // TEST_STORAGE=mysql: the tests read the MySQL test database (MYSQL_TEST_URL) through tests/helpers/testDb.ts; the
    // MongoDB URI they receive is only used for their "not production" name checks and is never connected to.
    const mysqlName = (String(process.env.MYSQL_TEST_URL || '').match(/^mysql:\/\/[^/]+\/([^?]+)/) || [])[1] || '';
    if (process.env.TEST_STORAGE === 'mysql' && !TEST_DB.test(mysqlName)) {
      results.push({ file: f, kind, status: 'SKIPPED', note: `MYSQL_TEST_URL missing or not a test database (${mysqlName || 'none'})` });
      continue;
    }
    const uri = process.env.TEST_STORAGE === 'mysql' ? process.env.TEST_MONGODB_URI || `mongodb://127.0.0.1:27017/${mysqlName}` : process.env.TEST_MONGODB_URI || '';
    const name = dbName(uri);
    if (!uri || !TEST_DB.test(name)) {
      results.push({ file: f, kind, status: 'SKIPPED', note: `TEST_MONGODB_URI missing or not a test database (${name || 'none'})` });
      continue;
    }
    env.MONGODB_URI = uri;
    env.MONGODB_DB_NAME = name;
  }
  if (kind === 'server' && !args.has('--server')) {
    results.push({ file: f, kind, status: 'SKIPPED', note: 'needs --server (a local API on localhost)' });
    continue;
  }
  const started = Date.now();
  const runner = f.endsWith('.mjs') ? ['node', [path.join(dir, f)]] : ['npx', ['tsx', path.join(dir, f)]];
  const r = spawnSync(runner[0], runner[1], { cwd: root, env, encoding: 'utf8', timeout: 180_000 });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const status = r.status === 0 ? 'PASSED' : 'FAILED';
  results.push({
    file: f,
    kind,
    status,
    ms: Date.now() - started,
    tail: status === 'FAILED' ? out.trim().split('\n').slice(-12).join('\n') : undefined,
  });
  console.log(`${status === 'PASSED' ? '✅' : '❌'} ${f} (${Date.now() - started} ms)`);
}

const summary = results.reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {});
fs.writeFileSync(path.join(root, 'tests/legacy-results.json'), JSON.stringify({ summary, results }, null, 2) + '\n');
for (const r of results.filter((x) => x.status === 'SKIPPED')) console.log(`⏭  ${r.file} — ${r.note}`);
console.log('\nSummary:', JSON.stringify(summary));

// Known failures inherited from v1 (they fail identically in v1). Anything else failing is a regression.
const KNOWN_V1_FAILURES = new Set(
  JSON.parse(fs.readFileSync(path.join(root, 'tests/legacy-known-failures.json'), 'utf8')).files || []
);
const regressions = results.filter((r) => r.status === 'FAILED' && !KNOWN_V1_FAILURES.has(r.file));
if (regressions.length) {
  console.error('\nRegressions (not failing in v1):', regressions.map((r) => r.file).join(', '));
  process.exit(1);
}
