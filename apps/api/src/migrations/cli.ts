/**
 * Storage migration command line. Never run by the server.
 *
 *   npm run migrate -- status
 *   npm run migrate -- up [--to 007] [--dry-run]
 *   npm run migrate -- verify                 # re-check every applied migration (read-only)
 *   npm run migrate -- compare                # collections vs FULL_PMS_BACKUP, key by key (read-only)
 *   npm run migrate -- down --to 001          # undo migrations after 001 (newest first)
 *   npm run migrate -- rollback-storage       # = down --to 001: back to FULL_PMS_BACKUP, later changes exported
 *
 * Options: --uri <mongodb uri> (default: MONGODB_URI), --confirm-production (required with DIRECTSTAY_MODE=production).
 * Exit code 0 = done, 1 = refused or failed (details printed). See docs/DATABASE_MIGRATION.md.
 */
import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { isReplicaSetTransactionsSupported } from '../db/statePersistence';
import { MIGRATIONS } from './index';
import {
  assertMigrationTarget,
  createContext,
  loadSourceState,
  migrateDown,
  migrateUp,
  migrationStatus,
  verifyApplied,
  MigrationError,
} from './migrationRunner';
import { verifyCollectionsAgainstSource } from './verifyMigration';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(name);

function dbNameOf(uri: string): string {
  const m = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  return m && m[1] ? decodeURIComponent(m[1]) : '';
}

function print(label: string, value: unknown) {
  console.log(`${label}${value === undefined ? '' : ' ' + JSON.stringify(value, null, 2)}`);
}

async function main(): Promise<number> {
  const command = process.argv[2] || 'status';
  const uri = (arg('--uri') || process.env.MONGODB_URI || '').trim();
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    console.error('Set MONGODB_URI or pass --uri mongodb://…/<test database>.');
    return 1;
  }
  const dbName = dbNameOf(uri);
  assertMigrationTarget(dbName, {
    productionMode: String(process.env.DIRECTSTAY_MODE || '').toLowerCase() === 'production',
    confirmProduction: flag('--confirm-production'),
  });

  const client = new MongoClient(uri, { appName: 'directstay-migrations', serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  try {
    const db = client.db(dbName);
    const ctx = createContext(db, client, {
      dryRun: flag('--dry-run'),
      log: (msg, extra) => console.log(extra ? `${msg} ${JSON.stringify(extra)}` : msg),
    });
    console.log(`Database: ${dbName}  (transactions: ${(await isReplicaSetTransactionsSupported(client)) ? 'yes' : 'no'})`);
    switch (command) {
      case 'status': {
        for (const row of await migrationStatus(db, MIGRATIONS)) {
          console.log(`${row.status.padEnd(12)} ${row.id}  ${row.title}${row.appliedAt ? `  (${row.appliedAt})` : ''}`);
        }
        return 0;
      }
      case 'up': {
        const done = await migrateUp(ctx, MIGRATIONS, { to: arg('--to') });
        if (!done.length) console.log('Nothing to do: every migration is applied.');
        for (const d of done) print(`✔ ${d.id}`, d.report);
        return 0;
      }
      case 'verify': {
        const results = await verifyApplied(ctx, MIGRATIONS);
        let ok = true;
        for (const r of results) {
          ok = ok && r.verify.ok;
          console.log(`${r.verify.ok ? '✔' : '✘'} ${r.id}`);
          if (!r.verify.ok) print('  problems:', r.verify.problems.slice(0, 50));
        }
        return ok ? 0 : 1;
      }
      case 'compare': {
        const source = await loadSourceState(db);
        if (!source) throw new MigrationError('There is no FULL_PMS_BACKUP document.');
        const report = await verifyCollectionsAgainstSource(db, source);
        print(report.ok ? '✔ identical' : '✘ different', report.ok ? report.summary : report.problems.slice(0, 100));
        return report.ok ? 0 : 1;
      }
      case 'down':
      case 'rollback-storage': {
        const to = command === 'rollback-storage' ? '001' : arg('--to');
        if (!to) throw new MigrationError('down needs --to <id> (the last migration to keep), e.g. --to 001');
        const undone = await migrateDown(ctx, MIGRATIONS, { to });
        if (!undone.length) console.log('Nothing to undo.');
        for (const u of undone) print(`↩ ${u.id}`, u.report);
        return 0;
      }
      default:
        console.error(`Unknown command "${command}". Use status | up | verify | compare | down | rollback-storage.`);
        return 1;
    }
  } finally {
    await client.close();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(err instanceof MigrationError ? `✘ ${err.message}` : err);
    if (err?.details) console.error(JSON.stringify(err.details, null, 2));
    process.exit(1);
  });
