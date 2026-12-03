/**
 * Runs the storage migrations in order, records each in `migration_history`, verifies each one right after it ran
 * and undoes it when the verification fails.
 *
 * Never runs at server start. Only the CLI (migrations/cli.ts) calls it, against a database chosen explicitly:
 *  - outside DIRECTSTAY_MODE=production only test databases are accepted (same rule as the server sandbox);
 *  - in production, `--confirm-production` is required and the app must be stopped (see docs/DATABASE_MIGRATION.md);
 *  - a lock document stops two runs at the same time;
 *  - a full copy of FULL_PMS_BACKUP is saved in pms_state_snapshots before the first data migration.
 */
import os from 'node:os';
import type { Db, MongoClient } from 'mongodb';
import { MIGRATION_HISTORY_COLLECTION } from '../db/collections';
import { saveStateSnapshot } from './stateBackup';

type AnyRec = Record<string, any>;

export interface SourceState {
  data: AnyRec;
  updatedAt: string;
  revision: number;
}

export interface MigrationContext {
  db: Db;
  client: MongoClient | null;
  dryRun: boolean;
  /** The FULL_PMS_BACKUP document, read once per run. Throws when there is none. */
  source(): Promise<SourceState>;
  log(message: string, extra?: AnyRec): void;
}

export interface VerifyReport {
  ok: boolean;
  problems: AnyRec[];
  summary?: AnyRec;
}

export interface Migration {
  id: string;
  title: string;
  /** True when the migration copies data (a state snapshot is taken before the first one). */
  touchesData: boolean;
  up(ctx: MigrationContext): Promise<AnyRec>;
  verify(ctx: MigrationContext): Promise<VerifyReport>;
  down(ctx: MigrationContext): Promise<AnyRec>;
}

export interface HistoryEntry {
  _id: string;
  title: string;
  status: 'applied' | 'failed' | 'rolled_back';
  appliedAt?: string;
  rolledBackAt?: string;
  durationMs?: number;
  report?: AnyRec;
  verify?: VerifyReport;
  sourceRevision?: number;
  sourceUpdatedAt?: string;
  host: string;
}

const LOCK_ID = '__lock';
const LOCK_STALE_MS = 30 * 60 * 1000;
const TEST_DB_PATTERN = /(test|local|sandbox|staging|dev|qa|e2e)/i;

export class MigrationError extends Error {
  constructor(
    message: string,
    readonly details?: AnyRec
  ) {
    super(message);
    this.name = 'MigrationError';
  }
}

/** Refuses production-looking databases unless production mode was chosen and confirmed. */
export function assertMigrationTarget(dbName: string, opts: { productionMode: boolean; confirmProduction: boolean }): void {
  if (!dbName) throw new MigrationError('The MongoDB URI has no database name.');
  if (opts.productionMode) {
    if (!opts.confirmProduction) {
      throw new MigrationError(
        `DIRECTSTAY_MODE=production: add --confirm-production to migrate "${dbName}". Stop the app and take a backup first.`
      );
    }
    return;
  }
  if (!TEST_DB_PATTERN.test(dbName)) {
    throw new MigrationError(
      `Refusing to migrate "${dbName}": it does not look like a test database (test / local / sandbox / staging / dev / qa / e2e).`
    );
  }
}

export async function loadSourceState(db: Db): Promise<SourceState | null> {
  const doc: AnyRec | null = await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' as any });
  if (!doc || !doc.data || typeof doc.data !== 'object') return null;
  return { data: doc.data, updatedAt: String(doc.updatedAt || ''), revision: Number(doc.data._stateRevision || 0) };
}

export function createContext(db: Db, client: MongoClient | null, opts: { dryRun?: boolean; log?: MigrationContext['log'] } = {}): MigrationContext {
  let cached: Promise<SourceState> | null = null;
  return {
    db,
    client,
    dryRun: Boolean(opts.dryRun),
    source() {
      if (!cached) {
        cached = loadSourceState(db).then((s) => {
          if (!s) throw new MigrationError('There is no FULL_PMS_BACKUP document to migrate.');
          return s;
        });
      }
      return cached;
    },
    log: opts.log || (() => undefined),
  };
}

function history(db: Db) {
  return db.collection<HistoryEntry & AnyRec>(MIGRATION_HISTORY_COLLECTION);
}

async function acquireLock(db: Db, owner: string): Promise<void> {
  const now = Date.now();
  try {
    await history(db).insertOne({ _id: LOCK_ID, owner, at: new Date(now).toISOString(), atMs: now } as any);
  } catch (err: any) {
    if (err?.code !== 11000) throw err;
    const lock: AnyRec | null = await history(db).findOne({ _id: LOCK_ID });
    const age = now - Number(lock?.atMs || 0);
    if (age < LOCK_STALE_MS) {
      throw new MigrationError(`Another migration run holds the lock (${lock?.owner}, since ${lock?.at}).`);
    }
    // A run that died more than 30 minutes ago: take the lock over atomically.
    const taken = await history(db).findOneAndUpdate(
      { _id: LOCK_ID, atMs: lock?.atMs } as any,
      { $set: { owner, at: new Date(now).toISOString(), atMs: now } }
    );
    if (!taken) throw new MigrationError('Another migration run took the lock.');
  }
}

async function releaseLock(db: Db, owner: string): Promise<void> {
  await history(db).deleteOne({ _id: LOCK_ID, owner } as any).catch(() => undefined);
}

export async function appliedMigrations(db: Db): Promise<Map<string, HistoryEntry>> {
  const rows = await history(db).find({ _id: { $ne: LOCK_ID } } as any).toArray();
  return new Map(rows.map((r) => [String(r._id), r as HistoryEntry]));
}

export interface StatusRow {
  id: string;
  title: string;
  status: HistoryEntry['status'] | 'pending';
  appliedAt?: string;
}

export async function migrationStatus(db: Db, migrations: Migration[]): Promise<StatusRow[]> {
  const applied = await appliedMigrations(db);
  return migrations.map((m) => {
    const h = applied.get(m.id);
    return { id: m.id, title: m.title, status: h?.status ?? 'pending', appliedAt: h?.appliedAt };
  });
}

const isApplied = (h?: HistoryEntry) => h?.status === 'applied';

/** Applies pending migrations in order (up to and including `to`). Stops at the first failure. */
export async function migrateUp(
  ctx: MigrationContext,
  migrations: Migration[],
  opts: { to?: string } = {}
): Promise<Array<{ id: string; report: AnyRec; verify: VerifyReport }>> {
  const owner = `${os.hostname()}:${process.pid}:${Date.now()}`;
  if (!ctx.dryRun) await acquireLock(ctx.db, owner);
  const done: Array<{ id: string; report: AnyRec; verify: VerifyReport }> = [];
  try {
    const applied = await appliedMigrations(ctx.db);
    let snapshotTaken = false;
    for (const m of migrations) {
      if (isApplied(applied.get(m.id))) {
        if (opts.to && m.id.startsWith(opts.to)) break;
        continue;
      }
      if (m.touchesData && !snapshotTaken && !ctx.dryRun) {
        const snap = await saveStateSnapshot(ctx.db, 'pre-collection-storage');
        ctx.log('state snapshot saved', { snapshot: snap });
        snapshotTaken = true;
      }
      const started = Date.now();
      ctx.log(`${m.id} ${m.title}: running${ctx.dryRun ? ' (dry run)' : ''}`);
      let report: AnyRec;
      try {
        report = await m.up(ctx);
      } catch (err: any) {
        if (!ctx.dryRun) await recordFailure(ctx, m, started, { error: String(err?.message || err) });
        throw err;
      }
      if (ctx.dryRun) {
        done.push({ id: m.id, report, verify: { ok: true, problems: [], summary: { dryRun: true } } });
        if (opts.to && m.id.startsWith(opts.to)) break;
        continue;
      }
      const verify = await m.verify(ctx);
      const source = await ctx.source().catch(() => null);
      if (!verify.ok) {
        ctx.log(`${m.id}: verification FAILED, undoing`, { problems: verify.problems.slice(0, 20) });
        await m.down(ctx).catch((err) => ctx.log(`${m.id}: undo failed`, { error: String(err?.message || err) }));
        await recordFailure(ctx, m, started, report, verify);
        throw new MigrationError(`${m.id} failed verification`, { problems: verify.problems.slice(0, 50) });
      }
      await history(ctx.db).replaceOne(
        { _id: m.id },
        {
          _id: m.id,
          title: m.title,
          status: 'applied',
          appliedAt: new Date().toISOString(),
          durationMs: Date.now() - started,
          report,
          verify,
          sourceRevision: source?.revision,
          sourceUpdatedAt: source?.updatedAt,
          host: os.hostname(),
        },
        { upsert: true }
      );
      ctx.log(`${m.id}: applied and verified in ${Date.now() - started} ms`);
      done.push({ id: m.id, report, verify });
      if (opts.to && m.id.startsWith(opts.to)) break;
    }
    return done;
  } finally {
    if (!ctx.dryRun) await releaseLock(ctx.db, owner);
  }
}

async function recordFailure(ctx: MigrationContext, m: Migration, started: number, report: AnyRec, verify?: VerifyReport) {
  await history(ctx.db).replaceOne(
    { _id: m.id },
    {
      _id: m.id,
      title: m.title,
      status: 'failed',
      durationMs: Date.now() - started,
      report,
      ...(verify ? { verify } : {}),
      host: os.hostname(),
    },
    { upsert: true }
  );
}

/** Undoes applied migrations in reverse order, down to (but not including) `to`. Without `to`: all of them. */
export async function migrateDown(
  ctx: MigrationContext,
  migrations: Migration[],
  opts: { to?: string } = {}
): Promise<Array<{ id: string; report: AnyRec }>> {
  const owner = `${os.hostname()}:${process.pid}:${Date.now()}`;
  await acquireLock(ctx.db, owner);
  const undone: Array<{ id: string; report: AnyRec }> = [];
  try {
    const applied = await appliedMigrations(ctx.db);
    for (const m of [...migrations].reverse()) {
      if (opts.to && m.id.startsWith(opts.to)) break;
      const h = applied.get(m.id);
      if (!h || h.status === 'rolled_back') continue;
      ctx.log(`${m.id} ${m.title}: undoing`);
      const report = await m.down(ctx);
      await history(ctx.db).updateOne(
        { _id: m.id },
        { $set: { status: 'rolled_back', rolledBackAt: new Date().toISOString(), rollbackReport: report } }
      );
      undone.push({ id: m.id, report });
    }
    return undone;
  } finally {
    await releaseLock(ctx.db, owner);
  }
}

/** Re-runs the verification of every applied migration (read-only). */
export async function verifyApplied(ctx: MigrationContext, migrations: Migration[]): Promise<Array<{ id: string; verify: VerifyReport }>> {
  const applied = await appliedMigrations(ctx.db);
  const out: Array<{ id: string; verify: VerifyReport }> = [];
  for (const m of migrations) {
    if (!isApplied(applied.get(m.id))) continue;
    out.push({ id: m.id, verify: await m.verify(ctx) });
  }
  return out;
}
