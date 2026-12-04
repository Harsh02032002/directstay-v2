/**
 * Copies a DirectStay MongoDB database into an empty MySQL database, then verifies the copy record by record.
 *
 *   1. PMS state: FULL_PMS_BACKUP (or the Batch 5 per-entity collections) → tenants + pms_<entity> tables + kv + meta,
 *      in ONE transaction (all or nothing).
 *   2. Every other collection (invoice_registry, invoice_counters, payment_ledger, audit_logs, custom_guests,
 *      media_blobs, pms_sessions, idempotency_keys, notifications, mirrors ...) → doc_<collection> tables, same _id,
 *      same content, plus their unique / TTL indexes.
 *   3. Verification: every state key (whole value and per-hotel record counts + fingerprints) and every document
 *      of every collection is read back from MySQL and compared with the source. Any difference fails the migration.
 *   4. Only when verification passes: the storage marker is written. The server refuses to start on MySQL without it.
 *
 * The MongoDB source is only read. The MySQL target must be empty (use a fresh database).
 */
import type { Db } from 'mongodb';
import type { Pool } from './pool';
import { q } from './pool';
import { toDocJson } from './ejson';
import { DOC_REGISTRY_TABLE, MySqlDocDb, idKey, tableForCollection } from './docCollection';
import { MySqlStateStore, readMySqlState, readMySqlStorageMarker, writeMySqlStorageMarker } from './mysqlStateStore';
import { prepareStateSchemaForImport } from './schema';
import { STATE_COLLECTIONS, STATE_KV_COLLECTION, STATE_META_COLLECTION, DOCUMENT_ONLY_KEYS } from '../collections';
import { readCollectionState } from '../collectionStateStore';
import { hotelSummary, isPlainRecord } from '../stateCodec';

type AnyRec = Record<string, any>;

export interface MigrationReport {
  ok: boolean;
  startedAt: string;
  finishedAt: string;
  source: { database: string; format: 'document' | 'collections'; revision: number; updatedAt: string };
  state: { keys: number; records: number; perKey: Record<string, number> };
  collections: Record<string, { documents: number; indexes: string[]; indexErrors: string[] }>;
  problems: AnyRec[];
}

/** Collections that are not copied as tables: the state itself (copied into the state tables) and system ones. */
export function skippedCollection(name: string): boolean {
  if (name.startsWith('system.')) return true;
  if (name === STATE_META_COLLECTION || name === STATE_KV_COLLECTION || name === 'migration_history') return true;
  return STATE_COLLECTIONS.some((d) => d.collection === name);
}

const UNSUPPORTED_BSON = new Set(['Decimal128', 'Long', 'Int32', 'Double', 'Timestamp', 'MinKey', 'MaxKey', 'BSONRegExp', 'Code', 'DBRef', 'BSONSymbol', 'UUID']);

function findUnsupported(value: unknown, path = ''): string | null {
  if (!value || typeof value !== 'object') return null;
  const t = (value as AnyRec)._bsontype;
  if (t && UNSUPPORTED_BSON.has(t)) return `${path || '(root)'}: ${t}`;
  if (t) return null;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const r = findUnsupported(value[i], `${path}[${i}]`);
      if (r) return r;
    }
    return null;
  }
  if (value instanceof Date || Buffer.isBuffer(value)) return null;
  for (const [k, v] of Object.entries(value as AnyRec)) {
    const r = findUnsupported(v, path ? `${path}.${k}` : k);
    if (r) return r;
  }
  return null;
}

export async function readSourceState(source: Db): Promise<{ data: AnyRec; updatedAt: string; revision: number; format: 'document' | 'collections' } | null> {
  const meta = await source.collection(STATE_META_COLLECTION).findOne({ _id: 'storage' as any }).catch(() => null);
  if (meta && (meta as AnyRec).mode === 'collections') {
    const st = await readCollectionState(source);
    if (!st) return null;
    return { data: st.doc.data, updatedAt: st.doc.updatedAt, revision: Number(st.meta.revision || 0), format: 'collections' };
  }
  const doc: AnyRec | null = await source.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' as any });
  if (!doc || !doc.data || typeof doc.data !== 'object') return null;
  return { data: doc.data, updatedAt: String(doc.updatedAt || ''), revision: Number(doc.data._stateRevision || 0), format: 'document' };
}

async function assertEmptyTarget(pool: Pool): Promise<void> {
  if (await readMySqlStorageMarker(pool).catch(() => null)) {
    throw new Error('The MySQL database already holds migrated data (storage marker found). Use a new, empty database.');
  }
  const [rows] = await pool.query(
    `SELECT TABLE_NAME AS t, TABLE_ROWS AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND (TABLE_NAME LIKE 'pms\\_%' OR TABLE_NAME LIKE 'doc\\_%' OR TABLE_NAME = 'tenants')`
  );
  for (const r of rows as AnyRec[]) {
    const [c] = await pool.query(`SELECT COUNT(*) AS n FROM ${q(String(r.t))}`);
    if (Number((c as AnyRec[])[0].n) > 0 && String(r.t) !== DOC_REGISTRY_TABLE) {
      throw new Error(`The MySQL database is not empty (table ${r.t} has rows). Use a new, empty database.`);
    }
  }
}

const DEFERRED_SCHEMA_MIN_RECORDS = 4000;
const INSERT_ROWS = 300;
const INSERT_BYTES = 4 * 1024 * 1024;

async function copyCollection(source: Db, target: MySqlDocDb, name: string, log: (m: string) => void) {
  const col = target.collection(name);
  await target.ensureTable(name);
  const table = tableForCollection(name);
  let batch: Array<[string, string]> = [];
  let bytes = 0;
  let count = 0;
  const flush = async () => {
    if (!batch.length) return;
    await target.pool.query(`INSERT INTO ${q(table)} (\`id_key\`, \`doc\`) VALUES ${batch.map(() => '(?, ?)').join(', ')}`, batch.flat());
    batch = [];
    bytes = 0;
  };
  const cursor = source.collection(name).find({});
  const docs: AnyRec[] = typeof (cursor as any)[Symbol.asyncIterator] === 'function' ? [] : await cursor.toArray();
  const iterate = async function* () {
    if (docs.length || typeof (cursor as any)[Symbol.asyncIterator] !== 'function') {
      for (const d of docs) yield d;
      return;
    }
    for await (const d of cursor as any) yield d;
  };
  const problems: AnyRec[] = [];
  for await (const doc of iterate()) {
    const bad = findUnsupported(doc);
    if (bad) problems.push({ collection: name, _id: String(doc._id), problem: `unsupported BSON type at ${bad}` });
    const json = toDocJson(doc);
    if (batch.length >= INSERT_ROWS || (bytes > 0 && bytes + json.length > INSERT_BYTES)) await flush();
    batch.push([idKey(doc._id), json]);
    bytes += json.length;
    count++;
  }
  await flush();

  // Indexes: unique and TTL indexes keep their behaviour; the others become lookup indexes.
  const indexes: string[] = [];
  const indexErrors: string[] = [];
  const list: AnyRec[] = await (source.collection(name) as any).indexes().catch(() => []);
  for (const idx of list) {
    if (!idx?.key || idx.name === '_id_') continue;
    if (Object.values(idx.key).some((v) => typeof v === 'string')) continue; // text / 2dsphere indexes: not used
    try {
      await col.createIndex(idx.key, { name: idx.name, unique: idx.unique, expireAfterSeconds: idx.expireAfterSeconds });
      indexes.push(String(idx.name));
    } catch (err: any) {
      indexErrors.push(`${idx.name}: ${err?.message || err}`);
    }
  }
  log(`  ${name}: ${count} documents, ${indexes.length} indexes`);
  return { count, indexes, indexErrors, problems };
}

/** Compares the state stored in MySQL with the source state. */
export async function verifyState(pool: Pool, sourceData: AnyRec): Promise<AnyRec[]> {
  const problems: AnyRec[] = [];
  const stored = await readMySqlState(pool);
  if (!stored) return [{ part: 'state', problem: 'no state in MySQL' }];
  const target = stored.doc.data;
  const keys = new Set([...Object.keys(sourceData), ...Object.keys(target)]);
  for (const key of keys) {
    if (DOCUMENT_ONLY_KEYS.has(key) && key !== '_stateRevision') continue;
    const a = sourceData[key];
    const b = target[key];
    if (a === undefined && b === undefined) continue;
    if (toDocJson(a) !== toDocJson(b)) {
      const detail: AnyRec = { part: 'state', key, problem: 'value differs' };
      if (Array.isArray(a) && Array.isArray(b)) {
        detail.sourceCount = a.length;
        detail.mysqlCount = b.length;
        if (a.every(isPlainRecord) && b.every(isPlainRecord)) {
          const sa = hotelSummary(key, a);
          const sb = hotelSummary(key, b);
          detail.hotels = Array.from(new Set([...sa.keys(), ...sb.keys()]))
            .filter((h) => sa.get(h)?.hash !== sb.get(h)?.hash)
            .slice(0, 10)
            .map((h) => ({ hotel: h, source: sa.get(h)?.count ?? 0, mysql: sb.get(h)?.count ?? 0 }));
        }
      }
      problems.push(detail);
    }
  }
  const order = (o: AnyRec) => Object.keys(o).filter((k) => k !== '_pendingPatchRev' && o[k] !== undefined);
  if (JSON.stringify(order(sourceData)) !== JSON.stringify(order(target))) {
    problems.push({ part: 'state', problem: 'key order differs', source: Object.keys(sourceData).slice(0, 20), mysql: Object.keys(target).slice(0, 20) });
  }
  return problems;
}

/** Compares every document of a collection with its MySQL copy. */
export async function verifyCollection(source: Db, target: MySqlDocDb, name: string): Promise<AnyRec[]> {
  const problems: AnyRec[] = [];
  const table = tableForCollection(name);
  const filter = name === 'pms_app_state' ? { _id: { $ne: 'FULL_PMS_BACKUP' } as any } : {};
  const docs: AnyRec[] = await source.collection(name).find(filter).toArray();
  if (name === 'pms_app_state' && !docs.length) {
    const [tables] = await target.pool.query(
      'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [table]
    );
    if (!(tables as AnyRec[]).length) return problems;
  }
  const [rows] = await target.pool.query(`SELECT \`id_key\`, \`doc\` FROM ${q(table)}`);
  const byKey = new Map<string, string>((rows as AnyRec[]).map((r) => [String(r.id_key), String(r.doc)]));
  let seen = 0;
  for (const doc of docs) {
    seen++;
    const key = idKey(doc._id);
    const copy = byKey.get(key);
    if (copy === undefined) problems.push({ collection: name, _id: key, problem: 'missing in MySQL' });
    else if (copy !== toDocJson(doc)) problems.push({ collection: name, _id: key, problem: 'content differs' });
    if (problems.length > 50) break;
  }
  if (seen !== byKey.size) problems.push({ collection: name, problem: 'document count differs', source: seen, mysql: byKey.size });
  return problems;
}

/** First state write shared by the migration and its seeded benchmark. */
export async function writeInitialMySqlState(
  pool: Pool,
  data: AnyRec,
  opts: { updatedAt: string; guardRevision: number }
): Promise<void> {
  await assertEmptyTarget(pool);
  const largeKeys = new Set(STATE_COLLECTIONS
    .filter(({ key }) => Array.isArray(data[key]) && data[key].length >= DEFERRED_SCHEMA_MIN_RECORDS)
    .map(({ key }) => key));
  const finishSchema = await prepareStateSchemaForImport(pool, largeKeys);
  try {
    const store = new MySqlStateStore(pool);
    await store.persist(data, { ...opts, throwOnStale: true });
  } finally {
    await finishSchema();
  }
}

export async function migrateMongoToMySql(
  source: Db,
  pool: Pool,
  opts: { sourceName?: string; log?: (m: string) => void } = {}
): Promise<MigrationReport> {
  const log = opts.log || (() => undefined);
  const startedAt = new Date().toISOString();
  const problems: AnyRec[] = [];

  const state = await readSourceState(source);
  if (!state) throw new Error('The MongoDB database has no PMS state (FULL_PMS_BACKUP) to migrate.');
  const unsupported = findUnsupported(state.data);
  if (unsupported) throw new Error(`The state contains a value MySQL storage cannot keep exactly: ${unsupported}`);

  log(`State: ${Object.keys(state.data).length} keys, revision ${state.revision} (${state.format} format)`);

  // 1. State, one transaction, followed by any deferred schema work.
  await writeInitialMySqlState(pool, state.data, {
    updatedAt: state.updatedAt || new Date().toISOString(),
    guardRevision: state.revision,
  });
  const perKey: Record<string, number> = {};
  let records = 0;
  for (const [k, v] of Object.entries(state.data)) {
    if (Array.isArray(v)) {
      perKey[k] = v.length;
      records += v.length;
    }
  }

  // 2. Other collections
  const target = new MySqlDocDb(pool, opts.sourceName || source.databaseName);
  const names = ((await source.listCollections().toArray()) as AnyRec[]).map((c) => String(c.name)).filter((n) => !skippedCollection(n)).sort();
  const collections: MigrationReport['collections'] = {};
  for (const name of names) {
    if (name === 'pms_app_state') {
      // Other documents in pms_app_state (snapshots) are copied; FULL_PMS_BACKUP itself is the state above.
      const others = await source.collection(name).find({ _id: { $ne: 'FULL_PMS_BACKUP' } as any }).toArray();
      if (others.length) {
        await target.ensureTable(name);
        for (const d of others) {
          await target.pool.query(`INSERT INTO ${q(tableForCollection(name))} (\`id_key\`, \`doc\`) VALUES (?, ?)`, [idKey(d._id), toDocJson(d)]);
        }
      }
      collections[name] = { documents: others.length, indexes: [], indexErrors: [] };
      continue;
    }
    const r = await copyCollection(source, target, name, log);
    collections[name] = { documents: r.count, indexes: r.indexes, indexErrors: r.indexErrors };
    problems.push(...r.problems);
    for (const e of r.indexErrors) problems.push({ collection: name, problem: `index not created: ${e}` });
  }
  target.close();

  // 3. Verification
  log('Verifying ...');
  problems.push(...(await verifyState(pool, state.data)));
  for (const name of names) {
    problems.push(...(await verifyCollection(source, target, name)));
  }

  const ok = problems.length === 0;
  const report: MigrationReport = {
    ok,
    startedAt,
    finishedAt: new Date().toISOString(),
    source: { database: opts.sourceName || source.databaseName, format: state.format, revision: state.revision, updatedAt: state.updatedAt },
    state: { keys: Object.keys(state.data).length, records, perKey },
    collections,
    problems,
  };
  // 4. Marker only after a clean verification
  if (ok) {
    await writeMySqlStorageMarker(pool, {
      migratedFrom: report.source,
      at: report.finishedAt,
      records,
      collections: Object.fromEntries(Object.entries(collections).map(([k, v]) => [k, v.documents])),
    });
  }
  return report;
}
