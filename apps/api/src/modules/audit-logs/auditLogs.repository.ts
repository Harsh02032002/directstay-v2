/**
 * Audit logs live in the append-only `audit_logs` collection, not inside FULL_PMS_BACKUP.
 *
 * Keeping ~1.3 MB of ever-growing logs in the single state document made every state write and every cold start
 * slower, and every audit write bumped the state revision (which made concurrent check-ins fall back to big
 * uploads). Writes here are idempotent (`$setOnInsert` keyed by the log id) and never modify history.
 *
 * Retention: logs older than AUDIT_LOG_RETENTION_DAYS (default 3, the owner's decision) are deleted by a background
 * job (see startAuditLogRetentionJob); the nightly database backup keeps the older copies.
 */
import type { Db } from 'mongodb';
import { findRecentAuditLogsForDedupeSql, mysqlPoolFromDb, queryAuditLogsSql } from '../../db/mysql/mysqlReadRepositories';

type AnyRec = Record<string, any>;

export const AUDIT_LOG_COLLECTION = 'audit_logs';
const APPEND_CHUNK = 500;

export const DEFAULT_AUDIT_LOG_RETENTION_DAYS = 3;

/** Days of audit logs to keep. AUDIT_LOG_RETENTION_DAYS overrides the default; 0 turns the clean-up off. */
export function auditLogRetentionDays(raw: string | undefined = process.env.AUDIT_LOG_RETENTION_DAYS): number {
  if (raw === undefined || String(raw).trim() === '') return DEFAULT_AUDIT_LOG_RETENTION_DAYS;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : DEFAULT_AUDIT_LOG_RETENTION_DAYS;
}

/** Logs written before this moment are older than the retention period. */
export function auditLogCutoff(now: Date, days: number): Date {
  return new Date(now.getTime() - days * 86_400_000);
}

const DELETE_BATCH = 5000;

/**
 * Deletes audit logs older than `cutoff`. Logs without a readable date are kept. Returns how many were deleted.
 * On MySQL it deletes in batches through the indexed log_datetime column, so no long table lock.
 */
export async function deleteAuditLogsOlderThan(db: Db, cutoff: Date): Promise<number> {
  const cutoffIso = cutoff.toISOString();
  const pool = mysqlPoolFromDb(db);
  if (pool) {
    // log_datetime holds the date-time text of dateTime / timestamp ("2026-12-26 09:15:00.000").
    const cutoffSql = cutoffIso.replace('T', ' ').replace('Z', '');
    let deleted = 0;
    for (let i = 0; i < 1000; i += 1) {
      const [res] = await pool.query(
        'DELETE FROM doc_audit_logs WHERE log_datetime IS NOT NULL AND log_datetime < ? LIMIT ?',
        [cutoffSql, DELETE_BATCH]
      );
      const n = Number((res as AnyRec)?.affectedRows || 0);
      deleted += n;
      if (n < DELETE_BATCH) break;
    }
    return deleted;
  }
  const res = await db.collection(AUDIT_LOG_COLLECTION).deleteMany({
    $or: [{ dateTime: { $lt: cutoffIso } }, { dateTime: { $exists: false }, timestamp: { $lt: cutoffIso } }],
  });
  return Number(res?.deletedCount || 0);
}

/**
 * Runs the audit-log clean-up shortly after start and then every few hours. Never throws; a failed run is
 * logged and retried at the next tick. Returns a stop function for graceful shutdown.
 */
export function startAuditLogRetentionJob(params: {
  getDb: () => Promise<Db>;
  days?: number;
  firstRunDelayMs?: number;
  intervalMs?: number;
  log?: (msg: string) => void;
}): { stop: () => void; runOnce: () => Promise<number> } {
  const days = params.days ?? auditLogRetentionDays();
  const log = params.log || ((msg: string) => console.log(msg));
  let stopped = false;
  let running = false;
  const runOnce = async (): Promise<number> => {
    if (stopped || running || days <= 0) return 0;
    running = true;
    try {
      const db = await params.getDb();
      const n = await deleteAuditLogsOlderThan(db, auditLogCutoff(new Date(), days));
      if (n > 0) log(`[audit-logs] deleted ${n} audit log(s) older than ${days} day(s)`);
      return n;
    } catch (e: any) {
      log(`[audit-logs] clean-up failed: ${e?.message || e}`);
      return 0;
    } finally {
      running = false;
    }
  };
  if (days <= 0) return { stop: () => {}, runOnce };
  const first = setTimeout(() => void runOnce(), params.firstRunDelayMs ?? 2 * 60_000);
  const timer = setInterval(() => void runOnce(), params.intervalMs ?? 6 * 60 * 60_000);
  first.unref?.();
  timer.unref?.();
  return {
    stop: () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(timer);
    },
    runOnce,
  };
}

/** Idempotently appends audit entries (by id). Throws if MongoDB rejects the write. */
export async function appendAuditLogDocs(db: Db, entries: AnyRec[]): Promise<number> {
  const valid = (Array.isArray(entries) ? entries : []).filter((e) => e && e.id);
  if (valid.length === 0) return 0;
  const col = db.collection(AUDIT_LOG_COLLECTION);
  const nowIso = new Date().toISOString();
  let written = 0;
  for (let i = 0; i < valid.length; i += APPEND_CHUNK) {
    const chunk = valid.slice(i, i + APPEND_CHUNK);
    await col.bulkWrite(
      chunk.map((item) => {
        const { _id, ...rest } = item;
        return {
          updateOne: {
            filter: { _id: String(item.id) as any },
            update: { $setOnInsert: { ...rest, _id: String(item.id), persistedAt: item.persistedAt || nowIso } },
            upsert: true,
          },
        };
      }),
      { ordered: false }
    );
    written += chunk.length;
  }
  return written;
}

/**
 * Which of these ids already have a row in `audit_logs` (primary-key lookup). Returns null when the lookup fails,
 * so callers fall back to treating every entry as unknown.
 */
export async function findStoredAuditLogIds(db: Db, ids: string[]): Promise<Set<string> | null> {
  const unique = [...new Set(ids.filter((id) => typeof id === 'string' && id))];
  const found = new Set<string>();
  if (unique.length === 0) return found;
  try {
    const col = db.collection(AUDIT_LOG_COLLECTION);
    for (let i = 0; i < unique.length; i += APPEND_CHUNK) {
      const rows = await col
        .find({ _id: { $in: unique.slice(i, i + APPEND_CHUNK) as any[] } }, { projection: { _id: 1 } })
        .toArray();
      for (const r of rows) found.add(String(r._id));
    }
    return found;
  } catch {
    return null;
  }
}

let indexesEnsured = false;
export async function ensureAuditLogIndexes(db: Db): Promise<void> {
  if (indexesEnsured) return;
  const col = db.collection(AUDIT_LOG_COLLECTION);
  await Promise.all([
    col.createIndex({ hotelId: 1, dateTime: -1 }, { name: 'hotelId_dateTime' }),
    col.createIndex({ hotelId: 1, timestamp: -1 }, { name: 'hotelId_timestamp' }),
    col.createIndex({ dateTime: -1 }, { name: 'dateTime' }),
    col.createIndex({ hotelId: 1, requestId: 1 }, { name: 'hotelId_requestId', sparse: true }),
  ]);
  indexesEnsured = true;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface AuditLogQuery {
  /** Empty/undefined = all hotels (SuperAdmin only). */
  hotelId?: string;
  limit?: number;
  skip?: number;
  /** Only logs strictly older than this ISO time (cursor pagination). */
  before?: string;
  from?: string;
  to?: string;
  search?: string;
  action?: string;
  performedBy?: string;
}

export function buildAuditLogFilter(q: AuditLogQuery): AnyRec {
  const and: AnyRec[] = [];
  if (q.hotelId) and.push({ hotelId: q.hotelId });
  const dt: AnyRec = {};
  if (q.before) dt.$lt = String(q.before);
  if (q.from) dt.$gte = String(q.from);
  if (q.to) dt.$lte = String(q.to).length <= 10 ? `${q.to}T23:59:59.999Z` : String(q.to);
  if (Object.keys(dt).length > 0) and.push({ dateTime: dt });
  const search = String(q.search || '').trim();
  if (search) {
    const re = { $regex: escapeRegex(search), $options: 'i' };
    and.push({ $or: [{ action: re }, { details: re }, { performedBy: re }, { id: re }, { dateTime: re }] });
  }
  const action = String(q.action || '').trim();
  if (action && action.toLowerCase() !== 'all') {
    and.push({ action: { $regex: escapeRegex(action), $options: 'i' } });
  }
  const performer = String(q.performedBy || '').trim();
  if (performer && performer.toLowerCase() !== 'all') {
    const re = { $regex: escapeRegex(performer), $options: 'i' };
    and.push({ $or: [{ performedBy: re }, { actorRole: re }, { actorUsername: re }] });
  }
  return and.length === 0 ? {} : and.length === 1 ? and[0] : { $and: and };
}

/** `withTotal: false` skips counting (total is then -1), for callers that only show the logs. */
export async function queryAuditLogs(
  db: Db,
  q: AuditLogQuery,
  opts: { withTotal?: boolean } = {}
): Promise<{ logs: AnyRec[]; total: number }> {
  const pool = mysqlPoolFromDb(db);
  if (pool) {
    return queryAuditLogsSql(pool, q, opts);
  }
  const filter = buildAuditLogFilter(q);
  const limit = Math.max(1, Math.min(500, Number(q.limit) || 100));
  const skip = Math.max(0, Number(q.skip) || 0);
  const col = db.collection(AUDIT_LOG_COLLECTION);
  const [docs, total] = await Promise.all([
    col.find(filter, { projection: { _id: 0 } }).sort({ dateTime: -1 }).skip(skip).limit(limit).toArray(),
    opts.withTotal === false ? Promise.resolve(-1) : col.countDocuments(filter),
  ]);
  return { logs: docs as AnyRec[], total };
}

/** Recent logs of a hotel used for duplicate detection (same requestId, or same action+details within seconds). */
export async function findRecentAuditLogsForDedupe(
  db: Db,
  params: { hotelId: string; requestIds: string[]; sinceIso: string }
): Promise<AnyRec[]> {
  const pool = mysqlPoolFromDb(db);
  if (pool) {
    // MySQL: indexed read instead of scanning every audit log of the hotel (slow for SUPERADMIN)
    const rows = await findRecentAuditLogsForDedupeSql(pool, params);
    if (rows) return rows;
  }
  const or: AnyRec[] = [{ dateTime: { $gte: params.sinceIso } }];
  const reqIds = params.requestIds.filter(Boolean);
  if (reqIds.length > 0) or.push({ requestId: { $in: reqIds } });
  return (await db
    .collection(AUDIT_LOG_COLLECTION)
    .find({ hotelId: params.hotelId, $or: or }, { projection: { _id: 0 } })
    .limit(500)
    .toArray()) as AnyRec[];
}
