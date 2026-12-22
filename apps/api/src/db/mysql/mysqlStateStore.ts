/**
 * The PMS state in MySQL tables (STATE_STORAGE=mysql). Same interface as CollectionStateStore, so the server's
 * in-memory state, the routes and their business rules stay exactly as they are; only the storage changes:
 *
 *   persist(nextData) ──▶ per key: diff against what was last written ──▶ ONE InnoDB transaction:
 *        1. pms_state_meta row locked (SELECT ... FOR UPDATE): refuses a write based on an older revision than the
 *           stored one (another server process moved on) → StateWriteConflictError, nothing written
 *        2. tenants: hotels registered / renamed (foreign key target of every hotel-owned row)
 *        3. only the changed records: multi-row INSERT ... ON DUPLICATE KEY UPDATE, position updates, deletes
 *        4. changed settings values in pms_state_kv
 *        5. new revision in pms_state_meta, COMMIT
 *
 * A check-in that changes one booking writes one booking row (not the 5 MB FULL_PMS_BACKUP document). A failed
 * transaction rolls back completely and the next write re-reads the stored index first.
 */
import type { Pool, PoolConnection } from './pool';
import { q, retryOnDeadlock, withTransaction } from './pool';
import { fromDocJson, toDocJson } from './ejson';
import { DOCUMENT_ONLY_KEYS, STATE_META_ID, STORAGE_FIELDS, collectionDefForKey } from '../collections';
import { decodeRecord, diffRecords, recordJson, storageKindFor, type RecordsSnapshot, type StorageKind, type StoredRecord } from '../stateCodec';
import { StateWriteConflictError, type PersistResult, type StateDocument } from '../collectionStateStore';
import { MYSQL_STATE_KV, MYSQL_STATE_META, TENANTS_TABLE, ensureStateSchema } from './schema';
import { metrics } from '../../utils/metrics';

type AnyRec = Record<string, any>;

type KeyState =
  | { kind: 'records'; table: string; stored: Map<string, StoredRecord>; snapshot?: RecordsSnapshot }
  | { kind: 'kv'; json: string };
/** 'meta' marks where `_stateRevision` sat in the v1 document, so a load returns the keys in the same order. */
type StoredKind = StorageKind | 'meta';
const REVISION_KEY = '_stateRevision';

export const MYSQL_STORAGE_MARKER_ID = 'storage';

export interface MySqlStateMeta {
  revision: number;
  hasRevision: boolean;
  updatedAt: string;
  keys: Array<[string, StoredKind]>;
  writes: number;
}

/** Rows per INSERT statement and the byte budget of one statement (max_allowed_packet is 64 MB by default). */
const ROWS_PER_INSERT = 500;
const BYTES_PER_INSERT = 4 * 1024 * 1024;

export function tableForKey(key: string): string {
  const def = collectionDefForKey(key);
  if (!def) throw new Error(`State key "${key}" has no table`);
  return def.collection;
}

async function readMeta(conn: Pool | PoolConnection, forUpdate = false): Promise<MySqlStateMeta | null> {
  const [rows] = await conn.query(
    `SELECT \`revision\`, \`has_revision\`, \`updated_at_iso\`, \`state_keys\`, \`writes\` FROM ${q(MYSQL_STATE_META)} WHERE \`id\` = ?${forUpdate ? ' FOR UPDATE' : ''}`,
    [STATE_META_ID]
  );
  const r = (rows as AnyRec[])[0];
  if (!r) return null;
  return {
    revision: Number(r.revision || 0),
    hasRevision: Boolean(Number(r.has_revision)),
    updatedAt: String(r.updated_at_iso || ''),
    keys: r.state_keys ? (JSON.parse(r.state_keys) as Array<[string, StoredKind]>) : [],
    writes: Number(r.writes || 0),
  };
}

/** Reads the whole stored state (no caching). Null when the database holds no state yet. */
export async function readMySqlState(
  pool: Pool
): Promise<{ doc: StateDocument; meta: MySqlStateMeta; keys: Map<string, KeyState>; keyOrder: string[] } | null> {
  const meta = await readMeta(pool);
  if (!meta) return null;
  const [kvRows] = await pool.query(`SELECT \`state_key\`, \`value\` FROM ${q(MYSQL_STATE_KV)}`);
  const kvByKey = new Map<string, unknown>((kvRows as AnyRec[]).map((r) => [String(r.state_key), fromDocJson(r.value)]));
  const keys = new Map<string, KeyState>();
  const data: AnyRec = {};
  await Promise.all(
    meta.keys.map(async ([key, kind]) => {
      if (kind === 'meta') return;
      if (kind === 'records') {
        const table = tableForKey(key);
        const [rows] = await pool.query(`SELECT \`pk\`, \`sort_order\`, \`data\` FROM ${q(table)} ORDER BY \`sort_order\`, \`pk\``);
        const items: AnyRec[] = [];
        const ids: string[] = [];
        const stored = new Map<string, StoredRecord>();
        for (const r of rows as AnyRec[]) {
          const item = fromDocJson<AnyRec>(r.data);
          items.push(item);
          ids.push(String(r.pk));
          stored.set(String(r.pk), { order: Number(r.sort_order), json: recordJson(item), ref: item });
        }
        keys.set(key, { kind: 'records', table, stored, snapshot: { items: items.slice(), ids } });
        data[key] = items;
      } else {
        const value = kvByKey.get(key);
        keys.set(key, { kind: 'kv', json: recordJson(value) });
        data[key] = value;
      }
    })
  );
  // Same key order as the meta list (the order the v1 document had)
  const ordered: AnyRec = {};
  for (const [key, kind] of meta.keys) {
    if (kind === 'meta') {
      if (key === REVISION_KEY && meta.hasRevision) ordered[REVISION_KEY] = meta.revision;
    } else {
      ordered[key] = data[key];
    }
  }
  if (meta.hasRevision && !(REVISION_KEY in ordered)) ordered[REVISION_KEY] = meta.revision;
  return { doc: { _id: 'FULL_PMS_BACKUP', data: ordered, updatedAt: meta.updatedAt }, meta, keys, keyOrder: meta.keys.map(([k]) => k) };
}

export async function readMySqlStorageMarker(pool: Pool): Promise<{ mode: string; info: AnyRec } | null> {
  const [rows] = await pool.query(`SELECT \`mode\`, \`info\` FROM ${q(MYSQL_STATE_META)} WHERE \`id\` = ?`, [MYSQL_STORAGE_MARKER_ID]);
  const r = (rows as AnyRec[])[0];
  return r ? { mode: String(r.mode || ''), info: r.info ? JSON.parse(r.info) : {} } : null;
}

export async function writeMySqlStorageMarker(pool: Pool, info: AnyRec): Promise<void> {
  await pool.query(
    `INSERT INTO ${q(MYSQL_STATE_META)} (\`id\`, \`mode\`, \`info\`) VALUES (?, 'mysql', ?) AS new ON DUPLICATE KEY UPDATE \`mode\` = new.\`mode\`, \`info\` = new.\`info\``,
    [MYSQL_STORAGE_MARKER_ID, JSON.stringify(info)]
  );
}

interface TableWrite {
  table: string;
  upserts: Array<{ pk: string; hotel: string | null; order: number; json: string }>;
  moves: Array<{ pk: string; order: number }>;
  deletes: string[];
}

export class MySqlStateStore {
  private keys = new Map<string, KeyState>();
  private keyOrder: string[] = [];
  private revision = 0;
  private updatedAt = '';
  private indexed = false;
  private chain: Promise<unknown> = Promise.resolve();
  private lastWrite: { at: string; documents: number; ms: number } | null = null;

  constructor(private readonly pool: Pool) {}

  async ensureSchema(): Promise<void> {
    await ensureStateSchema(this.pool);
  }

  async head(): Promise<{ revision: number; updatedAt: string } | null> {
    const meta = await readMeta(this.pool);
    return meta ? { revision: meta.revision, updatedAt: meta.updatedAt } : null;
  }

  load(): Promise<StateDocument | null> {
    return this.serialized(() => this.loadUnlocked());
  }

  /**
   * Reads the meta row and reloads when another process stored a newer revision (or a newer updatedAt at the same
   * revision), or after a failed write. Returns the reloaded state, or null when the caller is current
   * (same contract as CollectionStateStore.syncIfBehind).
   */
  async syncIfBehind(localRevision: number, localUpdatedAt = ''): Promise<StateDocument | null> {
    const head = await this.head();
    if (!head) return null;
    const isBehind =
      !this.indexed ||
      head.revision > localRevision ||
      (head.revision === localRevision && Boolean(head.updatedAt) && head.updatedAt > localUpdatedAt);
    return isBehind ? this.load() : null;
  }

  persist(
    data: AnyRec,
    opts: { updatedAt: string; guardRevision: number; throwOnStale?: boolean; onlyKeys?: Set<string> }
  ): Promise<PersistResult> {
    return this.serialized(() => this.persistUnlocked(data, opts));
  }

  stats() {
    let records = 0;
    for (const s of this.keys.values()) if (s.kind === 'records') records += s.stored.size;
    return { engine: 'mysql', keys: this.keys.size, records, revision: this.revision, lastWrite: this.lastWrite };
  }

  private serialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async loadUnlocked(): Promise<StateDocument | null> {
    const result = await readMySqlState(this.pool);
    if (!result) {
      this.keys = new Map();
      this.keyOrder = [];
      this.revision = 0;
      this.updatedAt = '';
      this.indexed = true;
      return null;
    }
    this.keys = result.keys;
    this.keyOrder = result.keyOrder;
    this.revision = result.meta.revision;
    this.updatedAt = result.meta.updatedAt;
    this.indexed = true;
    return result.doc;
  }

  private async persistUnlocked(
    data: AnyRec,
    opts: { updatedAt: string; guardRevision: number; throwOnStale?: boolean; onlyKeys?: Set<string> }
  ): Promise<PersistResult> {
    if (!this.indexed) {
      const t = performance.now();
      await this.loadUnlocked();
      metrics.recordTiming('mysql.persist.reindexMs', performance.now() - t);
    }
    const diffStarted = performance.now();
    const guard = Number.isFinite(opts.guardRevision) ? opts.guardRevision : 0;
    if (this.revision > guard) {
      if (opts.throwOnStale) {
        throw new StateWriteConflictError(`Stored state revision ${this.revision} is newer than ${guard}`, this.revision);
      }
      return { written: false, skipped: 'stale', revision: this.revision, documents: 0 };
    }

    const hasRevision = Object.prototype.hasOwnProperty.call(data, '_stateRevision');
    const nextRevision = hasRevision ? Number(data._stateRevision) || 0 : this.revision;
    const nextKeys = new Map<string, KeyState>();
    // Stored-record changes are applied only once the new state is accepted (see RecordDiff.commit).
    const commits: Array<() => void> = [];
    const writes: TableWrite[] = [];
    const kvUpserts: Array<{ key: string; json: string }> = [];
    const kvDeletes: string[] = [];
    const clears: string[] = [];
    const tenants = new Map<string, { name: string | null; status: string | null; source: 'hotel' | 'record' }>();
    let documents = 0;

    const order: string[] = [...this.keyOrder];
    const known = new Set(order);
    for (const k of [...this.keys.keys(), ...Object.keys(data)]) {
      if (!known.has(k)) {
        known.add(k);
        order.push(k);
      }
    }
    for (const key of order) {
      if (DOCUMENT_ONLY_KEYS.has(key)) continue;
      const prev = this.keys.get(key);
      if (opts.onlyKeys && !opts.onlyKeys.has(key)) {
        if (prev) nextKeys.set(key, prev);
        continue;
      }
      const value = data[key];
      const present = Object.prototype.hasOwnProperty.call(data, key) && value !== undefined;
      if (!present) {
        if (prev?.kind === 'records') clears.push(prev.table);
        if (prev?.kind === 'kv') kvDeletes.push(key);
        continue;
      }
      const kind = storageKindFor(key, value);
      if (kind === 'records') {
        const table = tableForKey(key);
        if (prev?.kind === 'kv') kvDeletes.push(key);
        const stored = prev?.kind === 'records' ? prev.stored : new Map<string, StoredRecord>();
        const diff = diffRecords(key, stored, value as AnyRec[], prev?.kind === 'records' ? prev.snapshot : undefined);
        const tw: TableWrite = {
          table,
          upserts: diff.upserts.map((doc) => {
            const item = decodeRecord(doc);
            const hotel = String(doc[STORAGE_FIELDS.hotel] || '') || null;
            if (hotel) {
              if (key === 'hotels') {
                tenants.set(hotel, {
                  name: item.name != null ? String(item.name).slice(0, 255) : null,
                  status: item.status != null ? String(item.status).slice(0, 64) : null,
                  source: 'hotel',
                });
              } else if (!tenants.has(hotel)) {
                tenants.set(hotel, { name: null, status: null, source: 'record' });
              }
            }
            return { pk: String(doc._id), hotel, order: Number(doc[STORAGE_FIELDS.order]), json: toDocJson(item) };
          }),
          moves: diff.moves.map((m) => ({ pk: m._id, order: m.order })),
          deletes: diff.deletes,
        };
        const n = tw.upserts.length + tw.moves.length + tw.deletes.length;
        if (n) writes.push(tw);
        if (n >= 1000) {
          // [perf] a save that rewrites a whole table is the usual cause of a slow write: say which key and which
          // field names changed in the first rewritten record (names only, never values)
          let fields = '';
          const first = diff.upserts[0];
          const before = first ? stored.get(String(first._id))?.json : undefined;
          if (first && before) {
            try {
              const a = JSON.parse(before) as AnyRec;
              const b = decodeRecord(first);
              const names = new Set([...Object.keys(a), ...Object.keys(b)]);
              fields = [...names].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).slice(0, 12).join(',');
            } catch {
              fields = '?';
            }
          }
          console.warn(`[perf] large state write: ${key} upserts=${tw.upserts.length} moves=${tw.moves.length} deletes=${tw.deletes.length} of ${(value as AnyRec[]).length} changedFields=${fields}`);
        }
        documents += n;
        nextKeys.set(key, { kind: 'records', table, stored: diff.next, snapshot: diff.snapshot });
        commits.push(diff.commit);
      } else {
        if (prev?.kind === 'records') clears.push(prev.table);
        const json = recordJson(value);
        if (!(prev?.kind === 'kv' && prev.json === json)) kvUpserts.push({ key, json: toDocJson(value) });
        nextKeys.set(key, { kind: 'kv', json });
      }
    }
    documents += kvUpserts.length + kvDeletes.length + clears.length;

    if (documents === 0 && nextRevision === this.revision) {
      for (const c of commits) c();
      this.keys = nextKeys;
      this.updatedAt = opts.updatedAt;
      return { written: false, revision: this.revision, documents: 0 };
    }

    const keysList: Array<[string, StoredKind]> = [];
    for (const k of order) {
      if (k === REVISION_KEY && hasRevision) keysList.push([k, 'meta']);
      else if (nextKeys.has(k)) keysList.push([k, nextKeys.get(k)!.kind]);
    }
    const started = Date.now();
    metrics.recordTiming('mysql.persist.diffMs', performance.now() - diffStarted);
    let upserts = 0;
    let moves = 0;
    let upsertBytes = 0;
    for (const tw of writes) {
      upserts += tw.upserts.length;
      moves += tw.moves.length;
      for (const u of tw.upserts) upsertBytes += u.json.length;
    }
    metrics.recordTiming('mysql.persist.upserts', upserts);
    metrics.recordTiming('mysql.persist.moves', moves);
    metrics.recordTiming('mysql.persist.upsertKB', upsertBytes / 1024);
    const apply = (conn: PoolConnection) => this.applyWrite(conn, { guard, nextRevision, hasRevision, updatedAt: opts.updatedAt, keysList, writes, kvUpserts, kvDeletes, clears, tenants });

    try {
      await retryOnDeadlock(() => withTransaction(this.pool, apply));
    } catch (err) {
      this.indexed = false;
      throw err;
    }

    for (const c of commits) c();
    this.keys = nextKeys;
    this.keyOrder = keysList.map(([k]) => k);
    this.revision = nextRevision;
    this.updatedAt = opts.updatedAt;
    this.lastWrite = { at: opts.updatedAt, documents, ms: Date.now() - started };
    metrics.recordTiming('mysql.persist.txMs', this.lastWrite.ms);
    return { written: true, revision: nextRevision, documents };
  }

  private async applyWrite(
    conn: PoolConnection,
    w: {
      guard: number;
      nextRevision: number;
      hasRevision: boolean;
      updatedAt: string;
      keysList: Array<[string, StoredKind]>;
      writes: TableWrite[];
      kvUpserts: Array<{ key: string; json: string }>;
      kvDeletes: string[];
      clears: string[];
      tenants: Map<string, { name: string | null; status: string | null; source: 'hotel' | 'record' }>;
    }
  ): Promise<void> {
    // 1. Revision check under a row lock: two processes can never both write on the same base.
    const lockStarted = performance.now();
    const meta = await readMeta(conn, true);
    metrics.recordTiming('mysql.persist.metaLockMs', performance.now() - lockStarted);
    if (meta && meta.revision > w.guard) {
      throw new StateWriteConflictError(`Another process stored revision ${meta.revision} (this write is based on ${w.guard})`, meta.revision);
    }

    // 2. Tenants first (foreign key target)
    const tenantRows = Array.from(w.tenants.entries());
    for (let i = 0; i < tenantRows.length; i += ROWS_PER_INSERT) {
      const chunk = tenantRows.slice(i, i + ROWS_PER_INSERT);
      await conn.query(
        `INSERT INTO ${q(TENANTS_TABLE)} (\`hotel_id\`, \`name\`, \`status\`, \`source\`) VALUES ${chunk.map(() => '(?, ?, ?, ?)').join(', ')}
         AS new ON DUPLICATE KEY UPDATE
           \`name\` = IF(new.\`source\` = 'hotel', new.\`name\`, ${q(TENANTS_TABLE)}.\`name\`),
           \`status\` = IF(new.\`source\` = 'hotel', new.\`status\`, ${q(TENANTS_TABLE)}.\`status\`),
           \`source\` = IF(new.\`source\` = 'hotel', 'hotel', ${q(TENANTS_TABLE)}.\`source\`)`,
        chunk.flatMap(([id, t]) => [id, t.name, t.status, t.source])
      );
    }

    // 3. Records
    for (const table of w.clears) await conn.query(`DELETE FROM ${q(table)}`);
    for (const tw of w.writes) {
      let batch: TableWrite['upserts'] = [];
      let bytes = 0;
      const flush = async () => {
        if (!batch.length) return;
        await conn.query(
          `INSERT INTO ${q(tw.table)} (\`pk\`, \`hotel_id\`, \`sort_order\`, \`data\`) VALUES ${batch.map(() => '(?, ?, ?, ?)').join(', ')}
           AS new ON DUPLICATE KEY UPDATE \`hotel_id\` = new.\`hotel_id\`, \`sort_order\` = new.\`sort_order\`, \`data\` = new.\`data\``,
          batch.flatMap((u) => [u.pk, u.hotel, u.order, u.json])
        );
        batch = [];
        bytes = 0;
      };
      for (const u of tw.upserts) {
        if (batch.length >= ROWS_PER_INSERT || (bytes > 0 && bytes + u.json.length > BYTES_PER_INSERT)) await flush();
        batch.push(u);
        bytes += u.json.length + u.pk.length;
      }
      await flush();
      for (let i = 0; i < tw.moves.length; i += ROWS_PER_INSERT) {
        const chunk = tw.moves.slice(i, i + ROWS_PER_INSERT);
        await conn.query(
          `UPDATE ${q(tw.table)} SET \`sort_order\` = CASE \`pk\` ${chunk.map(() => 'WHEN ? THEN ?').join(' ')} END WHERE \`pk\` IN (${chunk.map(() => '?').join(', ')})`,
          [...chunk.flatMap((m) => [m.pk, m.order]), ...chunk.map((m) => m.pk)]
        );
      }
      for (let i = 0; i < tw.deletes.length; i += ROWS_PER_INSERT) {
        const chunk = tw.deletes.slice(i, i + ROWS_PER_INSERT);
        await conn.query(`DELETE FROM ${q(tw.table)} WHERE \`pk\` IN (${chunk.map(() => '?').join(', ')})`, chunk);
      }
    }

    // 4. Settings values
    for (const kv of w.kvUpserts) {
      await conn.query(
        `INSERT INTO ${q(MYSQL_STATE_KV)} (\`state_key\`, \`value\`, \`updated_at_iso\`) VALUES (?, ?, ?)
         AS new ON DUPLICATE KEY UPDATE \`value\` = new.\`value\`, \`updated_at_iso\` = new.\`updated_at_iso\``,
        [kv.key, kv.json, w.updatedAt]
      );
    }
    if (w.kvDeletes.length) {
      await conn.query(`DELETE FROM ${q(MYSQL_STATE_KV)} WHERE \`state_key\` IN (${w.kvDeletes.map(() => '?').join(', ')})`, w.kvDeletes);
    }

    // 5. New revision
    await conn.query(
      `INSERT INTO ${q(MYSQL_STATE_META)} (\`id\`, \`revision\`, \`has_revision\`, \`updated_at_iso\`, \`state_keys\`, \`writes\`) VALUES (?, ?, ?, ?, ?, 1)
       AS new ON DUPLICATE KEY UPDATE \`revision\` = new.\`revision\`, \`has_revision\` = new.\`has_revision\`,
         \`updated_at_iso\` = new.\`updated_at_iso\`, \`state_keys\` = new.\`state_keys\`, \`writes\` = ${q(MYSQL_STATE_META)}.\`writes\` + 1`,
      [STATE_META_ID, w.nextRevision, w.hasRevision ? 1 : 0, w.updatedAt, JSON.stringify(w.keysList)]
    );
  }
}
