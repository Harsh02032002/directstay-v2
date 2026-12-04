/**
 * MongoDB → MySQL migration command. Never run by the server.
 *
 *   npm run migrate:mysql -- --mongo <mongodb uri> --mysql <mysql url> [--report report.json]
 *   npm run migrate:mysql -- verify --mongo <uri> --mysql <url>      # re-compare an existing copy (read-only)
 *
 * Defaults: --mongo = MONGODB_URI, --mysql = MYSQL_URL. The MongoDB database is only read. The MySQL database must be
 * new and empty. Both database names must look like test databases (test / local / sandbox / staging / dev / qa /
 * e2e / ci) unless DIRECTSTAY_MODE=production and --confirm-production are given (stop the app and take a backup
 * first; see docs/MYSQL_MIGRATION.md). Exit code 0 = copied and verified, 1 = refused or failed.
 */
import 'dotenv/config';
import fs from 'node:fs';
import { MongoClient } from 'mongodb';
import { createMySqlPool, explainMySqlConnectError, maskMySqlUrl, mysqlDatabaseName } from './pool';
import { MySqlDocDb } from './docCollection';
import { migrateMongoToMySql, readSourceState, skippedCollection, verifyCollection, verifyState } from './migrateFromMongo';
import { readMySqlStorageMarker } from './mysqlStateStore';
import { checkMySqlRelations } from './checkRelations';
import { assertMigrationTarget, MigrationError } from '../../migrations/migrationRunner';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(name);

function mongoDbName(uri: string): string {
  const m = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  return m && m[1] ? decodeURIComponent(m[1]) : '';
}

async function main(): Promise<number> {
  const command = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'run';
  const mysqlUrl = arg('--mysql') || process.env.MYSQL_URL || '';
  if (!/^mysql:\/\//.test(mysqlUrl)) throw new MigrationError('Give the MySQL target with --mysql mysql://... (or MYSQL_URL).');

  if (command === 'check-relations') {
    const pool = createMySqlPool(mysqlUrl, { connectionLimit: 2 });
    try {
      await pool.query('SELECT 1').catch((err) => {
        throw explainMySqlConnectError(err);
      });
      const report = await checkMySqlRelations(pool);
      const out = arg('--report');
      if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report, null, 2));
      return flag('--strict') && report.totalOrphans > 0 ? 1 : 0;
    } finally {
      await pool.end().catch(() => undefined);
    }
  }

  const mongoUri = arg('--mongo') || process.env.MONGODB_URI || '';
  if (!/^mongodb(\+srv)?:\/\//.test(mongoUri)) throw new MigrationError('Give the MongoDB source with --mongo mongodb://... (or MONGODB_URI).');
  const guard = { productionMode: process.env.DIRECTSTAY_MODE === 'production', confirmProduction: flag('--confirm-production') };
  assertMigrationTarget(mongoDbName(mongoUri), guard);
  assertMigrationTarget(mysqlDatabaseName(mysqlUrl), guard);

  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 15_000 });
  const pool = createMySqlPool(mysqlUrl, { connectionLimit: 4 });
  await client.connect();
  try {
    await pool.query('SELECT 1').catch((err) => {
      throw explainMySqlConnectError(err);
    });
    const source = client.db(mongoDbName(mongoUri));
    console.log(`MongoDB ${mongoDbName(mongoUri)} → MySQL ${maskMySqlUrl(mysqlUrl)}`);
    if (command === 'verify') {
      const marker = await readMySqlStorageMarker(pool);
      const state = await readSourceState(source);
      if (!marker || !state) throw new MigrationError('Verification requires a migrated target and source PMS state.');
      const problems = await verifyState(pool, state.data);
      const target = new MySqlDocDb(pool, mysqlDatabaseName(mysqlUrl));
      const sourceNames = (await source.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name);
      const names = new Set([...sourceNames.filter((name) => !skippedCollection(name)), ...(await target.listCollectionNames())]);
      for (const name of names) {
        problems.push(...(await verifyCollection(source, target, name)));
      }
      target.close();
      console.log(JSON.stringify({ marker, ok: problems.length === 0, problems: problems.slice(0, 50) }, null, 2));
      return problems.length === 0 ? 0 : 1;
    }
    if (command !== 'run') throw new MigrationError(`Unknown command "${command}" (use: run, verify, check-relations)`);
    const report = await migrateMongoToMySql(source, pool, { sourceName: mongoDbName(mongoUri), log: (m) => console.log(m) });
    const out = arg('--report');
    if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2));
    console.log(
      JSON.stringify(
        { ok: report.ok, state: { keys: report.state.keys, records: report.state.records }, collections: Object.keys(report.collections).length, problems: report.problems.slice(0, 50) },
        null,
        2
      )
    );
    if (!report.ok) console.error('❌ Verification failed: the MySQL database is NOT marked as migrated. Fix the problems and run again on a new database.');
    else console.log('✅ Copied and verified. Start the server with STATE_STORAGE=mysql and MYSQL_URL.');
    return report.ok ? 0 : 1;
  } finally {
    await client.close().catch(() => undefined);
    await pool.end().catch(() => undefined);
  }
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(`❌ ${err instanceof MigrationError ? err.message : err?.stack || err}`);
    process.exit(1);
  }
);
