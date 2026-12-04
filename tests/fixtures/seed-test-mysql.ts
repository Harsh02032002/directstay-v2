/**
 * Seeds an EMPTY MySQL test database with the same minimal state as seed-test-db.mjs (for running the suites against
 * STATE_STORAGE=mysql without a MongoDB source). Never overwrites: a database that already has data is left unchanged.
 *
 *   MYSQL_TEST_URL=mysql://root@127.0.0.1:3306/directstay_test npx tsx tests/fixtures/seed-test-mysql.ts
 *
 * Refuses to run unless the database name looks like a test database AND the host is local.
 */
import { createMySqlPool, mysqlDatabaseName } from '../../apps/api/src/db/mysql/pool';
import { MySqlStateStore, readMySqlStorageMarker, writeMySqlStorageMarker } from '../../apps/api/src/db/mysql/mysqlStateStore';
import { seedState } from './seedState.mjs';

const url = process.env.MYSQL_TEST_URL || '';
const name = mysqlDatabaseName(url);
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
})();
if (!/^(localhost|127\.0\.0\.1|::1|\[::1\])$/.test(host) || !/(test|local|sandbox|qa|e2e|ci)/i.test(name)) {
  console.error(`[seed] Refusing: only a local MySQL test database can be seeded (got ${host}/${name})`);
  process.exit(1);
}

async function main() {
  const pool = createMySqlPool(url, { connectionLimit: 2 });
  try {
    const store = new MySqlStateStore(pool);
    await store.ensureSchema();
    if (await readMySqlStorageMarker(pool)) {
      console.log(`[seed] ${name} already has state, left unchanged`);
    } else {
      await store.load();
      await store.persist(seedState(), { updatedAt: new Date().toISOString(), guardRevision: 1, throwOnStale: true });
      await writeMySqlStorageMarker(pool, { seededForTests: true, at: new Date().toISOString() });
      console.log(`[seed] Seeded ${name}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[seed] failed:', err);
  process.exit(1);
});
