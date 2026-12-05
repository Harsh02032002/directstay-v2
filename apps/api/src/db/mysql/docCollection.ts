/**
 * MySQL tables behind the collection API the routes already use (`db.collection('invoice_counters')
 * .findOneAndUpdate(...)`), so counters, registries, sessions, ledgers, audit logs ... move to MySQL without
 * rewriting the business code that calls them.
 *
 * Each collection is one InnoDB table `doc_<name>`:
 *   id_key  VARCHAR(512) PRIMARY KEY   the document _id (strings as is, other types JSON-encoded with a "~j:" prefix)
 *   seq     BIGINT AUTO_INCREMENT      insertion order (MongoDB natural order)
 *   doc     LONGTEXT                   the document as JSON (ejson.ts), key order and numbers exactly as written
 *   hotel_id                           generated from doc.hotelId, indexed: every query of a hotel uses it
 *   f_<field>                          generated + indexed for each field named in createIndex(); unique indexes are
 *                                      real UNIQUE keys (duplicate → error code 11000, as on MongoDB)
 *
 * SQL selects the candidate rows by _id / hotelId / indexed fields, then mongoQuery.ts applies the full filter with
 * MongoDB semantics. Writes lock the candidate rows (SELECT ... FOR UPDATE) inside a transaction, so `$inc` counters
 * and upserts are atomic across processes. TTL indexes (expireAfterSeconds) are emulated by a cleanup timer.
 */
import crypto from 'node:crypto';
import type { Pool, PoolConnection } from './pool';
import { q, retryOnDeadlock, withTransaction } from './pool';
import { cloneDoc, fromDocJson, toDocJson } from './ejson';
import {
  applyProjection,
  applyUpdate,
  equalityFields,
  isUpdateDocument,
  matchesFilter,
  normalizeSort,
  runPipeline,
  sortDocs,
  type SortSpec,
} from './mongoQuery';
import {
  DOC_TABLE_TYPED_EXTENSIONS,
  typedColumnSqlDef,
  typedIndexSqlDef,
  upgradeTypedTablesInPlace,
} from './typedColumns';

type AnyRec = Record<string, any>;
type Conn = Pool | PoolConnection;

export const DOC_REGISTRY_TABLE = 'doc_collections';
const MAX_KEY = 512;

/** The id used as primary key for a MongoDB _id value. */
export function idKey(id: unknown): string {
  if (typeof id === 'string') return id;
  if (id && typeof id === 'object' && typeof (id as any).toHexString === 'function') return (id as any).toHexString();
  return '~j:' + toDocJson(id);
}

export function newObjectIdHex(): string {
  const ts = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  return ts + crypto.randomBytes(8).toString('hex');
}

export function tableForCollection(name: string): string {
  const safe = name.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const base = `doc_${safe}`;
  if (base.length <= 60 && safe === name) return base;
  return `doc_${safe.slice(0, 40)}_${crypto.createHash('sha1').update(name).digest('hex').slice(0, 10)}`;
}

function fieldColumn(field: string): string {
  if (field === 'hotelId') return 'hotel_id';
  const safe = field.replace(/[^a-zA-Z0-9_]/g, '_');
  const col = `f_${safe}`;
  return col.length <= 50 && safe === field ? col : `f_${safe.slice(0, 30)}_${crypto.createHash('sha1').update(field).digest('hex').slice(0, 8)}`;
}

function jsonPath(field: string): string {
  return '$' + field.split('.').map((p) => '.' + JSON.stringify(p)).join('');
}

/** Scalar text of a field: strings as is, dates as ISO, null/missing as NULL (indexed, max 191 chars). */
function fieldExpression(field: string): string {
  const p = jsonPath(field);
  const v = `JSON_EXTRACT(\`doc\`, '${p}')`;
  return (
    `(CAST(LEFT(CASE JSON_TYPE(${v}) WHEN 'NULL' THEN NULL ` +
    `WHEN 'OBJECT' THEN JSON_UNQUOTE(JSON_EXTRACT(\`doc\`, '${p}."$date"')) ` +
    `WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(${v}) END, 191) AS CHAR(191)))`
  );
}

export function duplicateKeyError(message: string, keyValue?: AnyRec): Error {
  const err: any = new Error(`E11000 duplicate key error: ${message}`);
  err.name = 'MongoServerError';
  err.code = 11000;
  if (keyValue) err.keyValue = keyValue;
  return err;
}

function isDupError(err: any): boolean {
  return err?.errno === 1062 || err?.code === 'ER_DUP_ENTRY';
}

interface IndexInfo {
  name: string;
  key: Record<string, number>;
  unique?: boolean;
  expireAfterSeconds?: number;
}

interface Row {
  id_key: string;
  doc: string;
}

interface FindOptions {
  projection?: AnyRec;
  sort?: SortSpec;
  skip?: number;
  limit?: number;
}

/** Shared state of one database: the pool, table registry and TTL cleanup. */
export class MySqlDocDb {
  readonly isMySqlDocDb = true;
  readonly databaseName: string;
  private readonly cols = new Map<string, MySqlDocCollection>();
  private readonly tableReady = new Map<string, Promise<void>>();
  private registryReady: Promise<void> | null = null;
  private ttlTimer: NodeJS.Timeout | null = null;
  readonly ttl = new Map<string, { table: string; column: string; seconds: number }>();
  /** Collections whose state-document rows must go through the state store (guard against raw writes). */
  readonly guardedStateCollection = 'pms_app_state';

  constructor(
    readonly pool: Pool,
    databaseName: string
  ) {
    this.databaseName = databaseName;
  }

  collection(name: string): any {
    let col = this.cols.get(name);
    if (!col) {
      col = new MySqlDocCollection(this, name);
      this.cols.set(name, col);
    }
    return col;
  }

  async ensureRegistry(): Promise<void> {
    if (!this.registryReady) {
      this.registryReady = this.pool
        .query(
          `CREATE TABLE IF NOT EXISTS ${q(DOC_REGISTRY_TABLE)} (
            \`name\` VARCHAR(191) NOT NULL PRIMARY KEY,
            \`table_name\` VARCHAR(64) NOT NULL UNIQUE,
            \`created_at\` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin`
        )
        .then(() => undefined)
        .catch((err) => {
          this.registryReady = null;
          throw err;
        });
    }
    return this.registryReady;
  }

  ensureTable(name: string): Promise<void> {
    let p = this.tableReady.get(name);
    if (!p) {
      const table = tableForCollection(name);
      const ext = DOC_TABLE_TYPED_EXTENSIONS[name];
      const extCols = ext ? ext.columns.map((c) => `\n            ${typedColumnSqlDef('doc', c)},`).join('') : '';
      const extIdxs = ext ? ext.indexes.map((i) => `,\n            ${typedIndexSqlDef(i)}`).join('') : '';
      p = (async () => {
        await this.ensureRegistry();
        await this.pool.query(
          `CREATE TABLE IF NOT EXISTS ${q(table)} (
            \`id_key\` VARCHAR(${MAX_KEY}) NOT NULL,
            \`seq\` BIGINT NOT NULL AUTO_INCREMENT,
            \`doc\` LONGTEXT NOT NULL,
            \`hotel_id\` VARCHAR(191) GENERATED ALWAYS AS ${fieldExpression('hotelId')} STORED,${extCols}
            \`updated_at\` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
            PRIMARY KEY (\`id_key\`),
            UNIQUE KEY \`seq\` (\`seq\`),
            KEY \`hotel_seq\` (\`hotel_id\`, \`seq\`)${extIdxs}
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC`
        );
        if (ext) {
          await upgradeTypedTablesInPlace(this.pool, [{ table, jsonCol: 'doc', ext }]);
        }
        await this.pool.query(`INSERT IGNORE INTO ${q(DOC_REGISTRY_TABLE)} (\`name\`, \`table_name\`) VALUES (?, ?)`, [name, table]);
      })().catch((err) => {
        this.tableReady.delete(name);
        throw err;
      });
      this.tableReady.set(name, p);
    }
    return p;
  }

  async listCollectionNames(): Promise<string[]> {
    await this.ensureRegistry();
    const [rows] = await this.pool.query(`SELECT \`name\` FROM ${q(DOC_REGISTRY_TABLE)} ORDER BY \`name\``);
    return (rows as AnyRec[]).map((r) => String(r.name));
  }

  listCollections(filter?: AnyRec) {
    return {
      toArray: async () => {
        const names = await this.listCollectionNames();
        return names.filter((n) => !filter?.name || filter.name === n).map((name) => ({ name, type: 'collection' }));
      },
    };
  }

  async createCollection(name: string) {
    await this.ensureTable(name);
    return this.collection(name);
  }

  async dropCollection(name: string): Promise<boolean> {
    return this.collection(name).drop();
  }

  /** Called after a table was dropped: the next use creates it again. */
  forgetTable(name: string) {
    this.tableReady.delete(name);
    this.cols.delete(name);
  }

  /** `db.command({ ping: 1 })` and `db.admin().ping()` used by health checks. */
  async command(cmd: AnyRec): Promise<AnyRec> {
    if (cmd && ('ping' in cmd || 'hello' in cmd || 'isMaster' in cmd)) {
      await this.pool.query('SELECT 1');
      return { ok: 1 };
    }
    throw new Error(`Command ${Object.keys(cmd || {})[0]} is not supported by the MySQL storage`);
  }

  admin() {
    return { ping: () => this.command({ ping: 1 }), command: (c: AnyRec) => this.command(c) };
  }

  registerTtl(name: string, table: string, column: string, seconds: number) {
    this.ttl.set(`${table}.${column}`, { table, column, seconds });
    if (!this.ttlTimer) {
      this.ttlTimer = setInterval(() => void this.runTtlCleanup().catch(() => undefined), 60_000);
      this.ttlTimer.unref?.();
    }
  }

  async runTtlCleanup(now = new Date()): Promise<number> {
    let removed = 0;
    for (const { table, column, seconds } of this.ttl.values()) {
      const cutoff = new Date(now.getTime() - seconds * 1000).toISOString();
      const [res] = await this.pool.query(`DELETE FROM ${q(table)} WHERE ${q(column)} IS NOT NULL AND ${q(column)} < ? LIMIT 5000`, [cutoff]);
      removed += Number((res as AnyRec).affectedRows || 0);
    }
    return removed;
  }

  close() {
    if (this.ttlTimer) clearInterval(this.ttlTimer);
    this.ttlTimer = null;
  }
}

class DocCursor {
  private opts: FindOptions;
  private mapFn: ((d: AnyRec) => any) | null = null;
  private buffer: AnyRec[] | null = null;
  constructor(
    private readonly col: MySqlDocCollection,
    private readonly filter: AnyRec,
    opts: FindOptions
  ) {
    this.opts = { ...opts };
  }
  sort(sort: SortSpec, dir?: number) {
    this.opts.sort = typeof sort === 'string' ? { [sort]: dir ?? 1 } : sort;
    return this;
  }
  skip(n: number) {
    this.opts.skip = n;
    return this;
  }
  limit(n: number) {
    this.opts.limit = n;
    return this;
  }
  project(p: AnyRec) {
    this.opts.projection = p;
    return this;
  }
  map(fn: (d: AnyRec) => any) {
    this.mapFn = fn;
    return this;
  }
  batchSize() {
    return this;
  }
  maxTimeMS() {
    return this;
  }
  hint() {
    return this;
  }
  allowDiskUse() {
    return this;
  }
  async toArray(): Promise<any[]> {
    const docs = await this.col.findDocs(this.filter, this.opts);
    return this.mapFn ? docs.map(this.mapFn) : docs;
  }
  async forEach(fn: (d: any) => unknown) {
    for (const d of await this.toArray()) {
      if ((await fn(d)) === false) break;
    }
  }
  async next(): Promise<any> {
    if (!this.buffer) this.buffer = await this.toArray();
    return this.buffer.shift() ?? null;
  }
  async hasNext(): Promise<boolean> {
    if (!this.buffer) this.buffer = await this.toArray();
    return this.buffer.length > 0;
  }
  async close() {
    this.buffer = [];
  }
  async *[Symbol.asyncIterator]() {
    for (const d of await this.toArray()) yield d;
  }
}

export class MySqlDocCollection {
  readonly collectionName: string;
  readonly table: string;
  /** field → column for indexed fields (hotelId always). */
  private readonly columns = new Map<string, string>([['hotelId', 'hotel_id']]);
  private columnsLoaded: Promise<void> | null = null;
  private ddlChain: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly dbRef: MySqlDocDb,
    name: string
  ) {
    this.collectionName = name;
    this.table = tableForCollection(name);
  }

  get dbName() {
    return this.dbRef.databaseName;
  }

  private async ready(): Promise<void> {
    await this.dbRef.ensureTable(this.collectionName);
    if (!this.columnsLoaded) {
      this.columnsLoaded = (async () => {
        const [rows] = await this.dbRef.pool.query(
          `SELECT COLUMN_NAME AS c, GENERATION_EXPRESSION AS g FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME LIKE 'f\\_%'`,
          [this.table]
        );
        for (const r of rows as AnyRec[]) {
          const m = String(r.g || '').match(/json_extract\(`doc`,_utf8mb4\\?'\$\.(.+?)\\?'\)/i);
          const field = m ? m[1].split('.').map((p) => p.replace(/^\\?"|\\?"$/g, '')).join('.') : '';
          if (field && !field.endsWith('$date') && !this.columns.has(field)) this.columns.set(field, String(r.c));
        }
      })().catch((err) => {
        this.columnsLoaded = null;
        throw err;
      });
    }
    await this.columnsLoaded;
  }

  private guard(filter: AnyRec | undefined) {
    if (this.collectionName === this.dbRef.guardedStateCollection && filter && filter._id === 'FULL_PMS_BACKUP') {
      throw new Error('FULL_PMS_BACKUP is not stored in MySQL: read and write the state through the state store');
    }
  }

  /** SQL condition that selects a superset of the matching rows, and whether it is exact. */
  private plan(filter: AnyRec | undefined): { where: string; params: unknown[]; exact: boolean } {
    const conds: string[] = [];
    const params: unknown[] = [];
    let exact = true;
    for (const [k, v] of Object.entries(filter || {})) {
      if (k.startsWith('$')) {
        exact = false;
        continue;
      }
      const column = k === '_id' ? 'id_key' : this.columns.get(k);
      const plainEq = v === null || typeof v !== 'object' || v instanceof Date || (k === '_id' && typeof (v as any)?.toHexString === 'function');
      if (column && k === '_id' && plainEq && v !== null && v !== undefined) {
        conds.push('`id_key` = ?');
        params.push(idKey(v));
        continue;
      }
      if (column && k === '_id' && v && typeof v === 'object' && Object.keys(v).length === 1 && Array.isArray((v as AnyRec).$in)) {
        const ids = (v as AnyRec).$in as unknown[];
        if (ids.length === 0) {
          conds.push('FALSE');
          continue;
        }
        conds.push(`\`id_key\` IN (${ids.map(() => '?').join(',')})`);
        params.push(...ids.map(idKey));
        continue;
      }
      if (column && k !== '_id' && typeof v === 'string') {
        conds.push(`${q(column)} = ?`);
        params.push(v.slice(0, 191));
        if (v.length >= 191) exact = false;
        continue;
      }
      if (
        column &&
        k !== '_id' &&
        v &&
        typeof v === 'object' &&
        Object.keys(v).length === 1 &&
        Array.isArray((v as AnyRec).$in) &&
        (v as AnyRec).$in.length > 0 &&
        (v as AnyRec).$in.every((x: unknown) => typeof x === 'string' && x.length < 191)
      ) {
        conds.push(`${q(column)} IN (${(v as AnyRec).$in.map(() => '?').join(',')})`);
        params.push(...(v as AnyRec).$in);
        continue;
      }
      exact = false;
    }
    return { where: conds.length ? `WHERE ${conds.join(' AND ')}` : '', params, exact };
  }

  private async selectRows(conn: Conn, filter: AnyRec | undefined, forUpdate: boolean, sqlLimit?: number, sqlSkip?: number): Promise<Row[]> {
    const { where, params } = this.plan(filter);
    const limit = sqlLimit !== undefined ? ` LIMIT ${Math.max(0, Math.floor(sqlLimit))}` + (sqlSkip ? ` OFFSET ${Math.max(0, Math.floor(sqlSkip))}` : '') : '';
    const [rows] = await conn.query(
      `SELECT \`id_key\`, \`doc\` FROM ${q(this.table)} ${where} ORDER BY \`seq\`${limit}${forUpdate ? ' FOR UPDATE' : ''}`,
      params
    );
    return rows as Row[];
  }

  async findDocs(filter: AnyRec | undefined, opts: FindOptions = {}): Promise<AnyRec[]> {
    this.guard(filter);
    await this.ready();
    const { exact } = this.plan(filter);
    const sort = normalizeSort(opts.sort);
    // Without a sort (natural order) an exact SQL condition can also apply skip/limit.
    const pushLimit = exact && sort.length === 0 && (opts.limit || opts.skip);
    const rows = await this.selectRows(
      this.dbRef.pool,
      filter,
      false,
      pushLimit ? (opts.limit ? opts.limit : 2 ** 53) : undefined,
      pushLimit ? opts.skip : undefined
    );
    let docs = rows.map((r) => fromDocJson<AnyRec>(r.doc));
    if (!exact) docs = docs.filter((d) => matchesFilter(d, filter || {}));
    if (sort.length) docs = sortDocs(docs, opts.sort);
    if (!pushLimit) {
      if (opts.skip) docs = docs.slice(opts.skip);
      if (opts.limit) docs = docs.slice(0, opts.limit);
    }
    return opts.projection ? docs.map((d) => applyProjection(d, opts.projection)) : docs;
  }

  find(filter: AnyRec = {}, opts: AnyRec = {}) {
    return new DocCursor(this, filter, { projection: opts.projection, sort: opts.sort, skip: opts.skip, limit: opts.limit });
  }

  async findOne(filter: AnyRec = {}, opts: AnyRec = {}) {
    const docs = await this.findDocs(filter, { projection: opts.projection, sort: opts.sort, skip: opts.skip, limit: 1 });
    return docs[0] ?? null;
  }

  async countDocuments(filter: AnyRec = {}, opts: AnyRec = {}): Promise<number> {
    this.guard(filter);
    await this.ready();
    const { where, params, exact } = this.plan(filter);
    if (exact && !opts.skip && !opts.limit) {
      const [rows] = await this.dbRef.pool.query(`SELECT COUNT(*) AS n FROM ${q(this.table)} ${where}`, params);
      return Number((rows as AnyRec[])[0]?.n || 0);
    }
    return (await this.findDocs(filter, { skip: opts.skip, limit: opts.limit })).length;
  }

  async estimatedDocumentCount(): Promise<number> {
    return this.countDocuments({});
  }

  async distinct(field: string, filter: AnyRec = {}): Promise<unknown[]> {
    const out: unknown[] = [];
    const seen = new Set<string>();
    for (const d of await this.findDocs(filter)) {
      const v = d[field];
      for (const x of Array.isArray(v) ? v : [v]) {
        if (x === undefined) continue;
        const k = toDocJson(x);
        if (!seen.has(k)) {
          seen.add(k);
          out.push(x);
        }
      }
    }
    return out;
  }

  aggregate(pipeline: AnyRec[] = []) {
    const run = async () => {
      const first = pipeline[0];
      const prefilter = first && first.$match ? first.$match : {};
      const docs = await this.findDocs(prefilter);
      return runPipeline(docs, first && first.$match ? pipeline.slice(1) : pipeline);
    };
    return {
      toArray: run,
      async *[Symbol.asyncIterator]() {
        for (const d of await run()) yield d;
      },
    };
  }

  private async insertRow(conn: Conn, doc: AnyRec): Promise<void> {
    try {
      await conn.query(`INSERT INTO ${q(this.table)} (\`id_key\`, \`doc\`) VALUES (?, ?)`, [idKey(doc._id), toDocJson(doc)]);
    } catch (err) {
      if (isDupError(err)) throw duplicateKeyError(`${this.collectionName} ${(err as any).sqlMessage || ''}`, { _id: doc._id });
      throw err;
    }
  }

  private async updateRow(conn: Conn, key: string, doc: AnyRec): Promise<void> {
    try {
      await conn.query(`UPDATE ${q(this.table)} SET \`doc\` = ? WHERE \`id_key\` = ?`, [toDocJson(doc), key]);
    } catch (err) {
      if (isDupError(err)) throw duplicateKeyError(`${this.collectionName} ${(err as any).sqlMessage || ''}`, { _id: doc._id });
      throw err;
    }
  }

  /** Puts _id first, as MongoDB stores it. */
  private withId(id: unknown, body: AnyRec): AnyRec {
    const { _id: _ignored, ...rest } = body;
    return { _id: id, ...rest };
  }

  async insertOne(doc: AnyRec, _opts?: AnyRec) {
    await this.ready();
    if (doc._id === undefined) doc._id = newObjectIdHex();
    this.guard({ _id: doc._id });
    await this.insertRow(this.dbRef.pool, this.withId(doc._id, doc));
    return { acknowledged: true, insertedId: doc._id };
  }

  async insertMany(docs: AnyRec[], opts: AnyRec = {}) {
    await this.ready();
    const insertedIds: Record<number, unknown> = {};
    const errors: any[] = [];
    for (let i = 0; i < docs.length; i++) {
      const doc = docs[i];
      if (doc._id === undefined) doc._id = newObjectIdHex();
      try {
        await this.insertRow(this.dbRef.pool, this.withId(doc._id, doc));
        insertedIds[i] = doc._id;
      } catch (err) {
        if (opts.ordered === false) errors.push(err);
        else throw err;
      }
    }
    if (errors.length) throw errors[0];
    return { acknowledged: true, insertedCount: Object.keys(insertedIds).length, insertedIds };
  }

  /**
   * Core of every update: in one transaction, lock the candidate rows, apply the change to the matching ones and, for
   * an upsert without a match, insert. A duplicate key on the upsert insert (two processes upserting the same new
   * document) retries once, and the second attempt updates the row the other process inserted.
   */
  private async modify(
    filter: AnyRec,
    change: (doc: AnyRec, isInsert: boolean) => AnyRec | null,
    opts: { many?: boolean; upsert?: boolean; sort?: SortSpec; deleteMatched?: boolean }
  ): Promise<{ matched: number; modified: number; upsertedId?: unknown; before: AnyRec[]; after: AnyRec[] }> {
    this.guard(filter);
    await this.ready();
    const attempt = () =>
      withTransaction(this.dbRef.pool, async (conn) => {
        const rows = await this.selectRows(conn, filter, true);
        let matched = rows.map((r) => ({ key: r.id_key, doc: fromDocJson<AnyRec>(r.doc) })).filter((r) => matchesFilter(r.doc, filter));
        if (opts.sort) {
          const order = sortDocs(matched.map((m) => m.doc), opts.sort);
          matched = order.map((d) => matched.find((m) => m.doc === d)!);
        }
        if (!opts.many) matched = matched.slice(0, 1);
        const before: AnyRec[] = [];
        const after: AnyRec[] = [];
        let modified = 0;
        if (matched.length) {
          if (opts.deleteMatched) {
            const keys = matched.map((m) => m.key);
            await conn.query(`DELETE FROM ${q(this.table)} WHERE \`id_key\` IN (${keys.map(() => '?').join(',')})`, keys);
            return { matched: matched.length, modified: matched.length, before: matched.map((m) => m.doc), after: [] };
          }
          for (const m of matched) {
            const prevJson = toDocJson(m.doc);
            before.push(cloneDoc(m.doc));
            const next = change(cloneDoc(m.doc), false);
            if (!next) continue;
            const stored = this.withId(m.doc._id, next);
            const nextJson = toDocJson(stored);
            if (nextJson !== prevJson) {
              await this.updateRow(conn, m.key, stored);
              modified++;
            }
            after.push(stored);
          }
          return { matched: matched.length, modified, before, after };
        }
        if (!opts.upsert || opts.deleteMatched) return { matched: 0, modified: 0, before, after };
        const base = cloneDoc(equalityFields(filter));
        const created = change(base, true);
        if (!created) return { matched: 0, modified: 0, before, after };
        const id = created._id !== undefined ? created._id : newObjectIdHex();
        const doc = this.withId(id, created);
        await this.insertRow(conn, doc);
        return { matched: 0, modified: 0, upsertedId: id, before, after: [doc] };
      });
    try {
      return await retryOnDeadlock(attempt);
    } catch (err) {
      if (opts.upsert && (err as any)?.code === 11000) return retryOnDeadlock(attempt);
      throw err;
    }
  }

  private updater(update: AnyRec | AnyRec[]) {
    if (Array.isArray(update)) throw new Error('Update pipelines are not supported by the MySQL storage');
    if (!isUpdateDocument(update)) throw new Error('Update document requires atomic operators');
    return (doc: AnyRec, isInsert: boolean) => {
      applyUpdate(doc, update, isInsert);
      return doc;
    };
  }

  async updateOne(filter: AnyRec, update: AnyRec, opts: AnyRec = {}) {
    // Fast path for `{ _id }` upserts with only `$setOnInsert` (e.g. content-addressed
    // `media_blobs` and idempotent `audit_logs`): check existence without reading the
    // full JSON blob or opening a locking transaction, and insert directly when absent.
    if (
      opts.upsert &&
      !Array.isArray(update) &&
      update &&
      typeof update === 'object' &&
      isUpdateDocument(update) &&
      Object.keys(update).length === 1 &&
      '$setOnInsert' in update &&
      filter &&
      Object.keys(filter).length === 1 &&
      filter._id !== undefined &&
      filter._id !== null &&
      typeof filter._id !== 'object'
    ) {
      this.guard(filter);
      await this.ready();
      const key = idKey(filter._id);
      const [existing] = (await this.dbRef.pool.query(
        `SELECT 1 FROM ${q(this.table)} WHERE \`id_key\` = ? LIMIT 1`,
        [key]
      )) as any[];
      if (existing.length > 0) {
        return { acknowledged: true, matchedCount: 1, modifiedCount: 0, upsertedCount: 0, upsertedId: null };
      }
      const base = cloneDoc(equalityFields(filter));
      applyUpdate(base, update, true);
      const id = base._id !== undefined ? base._id : filter._id;
      const doc = this.withId(id, base);
      try {
        await retryOnDeadlock(() => this.insertRow(this.dbRef.pool, doc));
        return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 1, upsertedId: id };
      } catch (err) {
        if ((err as any)?.code === 11000) {
          // Concurrent insert with the same _id -> match existing; secondary unique-index conflict -> rethrow E11000.
          const [raced] = (await this.dbRef.pool.query(
            `SELECT 1 FROM ${q(this.table)} WHERE \`id_key\` = ? LIMIT 1`,
            [idKey(id)]
          )) as any[];
          if (raced.length > 0) {
            return { acknowledged: true, matchedCount: 1, modifiedCount: 0, upsertedCount: 0, upsertedId: null };
          }
        }
        throw err;
      }
    }
    const r = await this.modify(filter, this.updater(update), { upsert: opts.upsert, sort: opts.sort });
    return { acknowledged: true, matchedCount: r.matched, modifiedCount: r.modified, upsertedCount: r.upsertedId !== undefined ? 1 : 0, upsertedId: r.upsertedId ?? null };
  }

  async updateMany(filter: AnyRec, update: AnyRec, opts: AnyRec = {}) {
    const r = await this.modify(filter, this.updater(update), { many: true, upsert: opts.upsert });
    return { acknowledged: true, matchedCount: r.matched, modifiedCount: r.modified, upsertedCount: r.upsertedId !== undefined ? 1 : 0, upsertedId: r.upsertedId ?? null };
  }

  async replaceOne(filter: AnyRec, replacement: AnyRec, opts: AnyRec = {}) {
    if (isUpdateDocument(replacement)) throw new Error('Replacement document must not contain atomic operators');
    this.guard(filter);
    await this.ready();
    // Fast path for `{ _id }` upserts (mirror collections, registries): one statement, no read.
    if (opts.upsert && filter && Object.keys(filter).length === 1 && filter._id !== undefined && typeof filter._id !== 'object') {
      const doc = this.withId(filter._id, replacement);
      const [res] = await retryOnDeadlock(() =>
        this.dbRef.pool.query(
          `INSERT INTO ${q(this.table)} (\`id_key\`, \`doc\`) VALUES (?, ?) AS new ON DUPLICATE KEY UPDATE \`doc\` = new.\`doc\``,
          [idKey(filter._id), toDocJson(doc)]
        )
      ).catch((err) => {
        if (isDupError(err)) throw duplicateKeyError(`${this.collectionName} ${(err as any).sqlMessage || ''}`);
        throw err;
      });
      const affected = Number((res as AnyRec).affectedRows || 0);
      // affectedRows: 1 = inserted, 2 = updated, 0 = unchanged
      return { acknowledged: true, matchedCount: affected === 1 ? 0 : 1, modifiedCount: affected === 2 ? 1 : 0, upsertedCount: affected === 1 ? 1 : 0, upsertedId: affected === 1 ? filter._id : null };
    }
    const r = await this.modify(filter, (doc, isInsert) => (isInsert ? { ...(doc._id !== undefined ? { _id: doc._id } : {}), ...replacement } : { _id: doc._id, ...replacement }), {
      upsert: opts.upsert,
    });
    return { acknowledged: true, matchedCount: r.matched, modifiedCount: r.modified, upsertedCount: r.upsertedId !== undefined ? 1 : 0, upsertedId: r.upsertedId ?? null };
  }

  private result(doc: AnyRec | null, opts: AnyRec, raw?: AnyRec) {
    const value = doc && opts.projection ? applyProjection(doc, opts.projection) : doc;
    if (opts.includeResultMetadata) return { value, ok: 1, lastErrorObject: raw || {} };
    return value;
  }

  async findOneAndUpdate(filter: AnyRec, update: AnyRec, opts: AnyRec = {}) {
    const r = await this.modify(filter, this.updater(update), { upsert: opts.upsert, sort: opts.sort });
    const returnAfter = opts.returnDocument === 'after' || opts.returnOriginal === false;
    const doc = returnAfter ? (r.after[0] ?? null) : (r.before[0] ?? null);
    return this.result(doc, opts, { n: r.matched || (r.upsertedId !== undefined ? 1 : 0), updatedExisting: r.matched > 0, upserted: r.upsertedId });
  }

  async findOneAndReplace(filter: AnyRec, replacement: AnyRec, opts: AnyRec = {}) {
    const r = await this.modify(filter, (doc, isInsert) => (isInsert ? { ...(doc._id !== undefined ? { _id: doc._id } : {}), ...replacement } : { _id: doc._id, ...replacement }), {
      upsert: opts.upsert,
      sort: opts.sort,
    });
    const returnAfter = opts.returnDocument === 'after' || opts.returnOriginal === false;
    return this.result(returnAfter ? (r.after[0] ?? null) : (r.before[0] ?? null), opts);
  }

  async findOneAndDelete(filter: AnyRec, opts: AnyRec = {}) {
    const r = await this.modify(filter, () => null, { deleteMatched: true, sort: opts.sort });
    return this.result(r.before[0] ?? null, opts);
  }

  async deleteOne(filter: AnyRec = {}) {
    const r = await this.modify(filter, () => null, { deleteMatched: true });
    return { acknowledged: true, deletedCount: r.matched };
  }

  async deleteMany(filter: AnyRec = {}) {
    this.guard(filter && Object.keys(filter).length ? filter : undefined);
    await this.ready();
    if (!filter || Object.keys(filter).length === 0) {
      const [res] = await this.dbRef.pool.query(`DELETE FROM ${q(this.table)}`);
      return { acknowledged: true, deletedCount: Number((res as AnyRec).affectedRows || 0) };
    }
    const r = await this.modify(filter, () => null, { deleteMatched: true, many: true });
    return { acknowledged: true, deletedCount: r.matched };
  }

  async bulkWrite(ops: AnyRec[], opts: AnyRec = {}) {
    const res = { ok: 1, insertedCount: 0, matchedCount: 0, modifiedCount: 0, deletedCount: 0, upsertedCount: 0, upsertedIds: {} as Record<number, unknown> };
    const errors: any[] = [];
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      try {
        if (op.insertOne) {
          await this.insertOne(op.insertOne.document);
          res.insertedCount++;
        } else if (op.replaceOne) {
          const r = await this.replaceOne(op.replaceOne.filter, op.replaceOne.replacement, op.replaceOne);
          res.matchedCount += r.matchedCount;
          res.modifiedCount += r.modifiedCount;
          if (r.upsertedCount) {
            res.upsertedCount++;
            res.upsertedIds[i] = r.upsertedId;
          }
        } else if (op.updateOne || op.updateMany) {
          const spec = op.updateOne || op.updateMany;
          const r = op.updateOne ? await this.updateOne(spec.filter, spec.update, spec) : await this.updateMany(spec.filter, spec.update, spec);
          res.matchedCount += r.matchedCount;
          res.modifiedCount += r.modifiedCount;
          if (r.upsertedCount) {
            res.upsertedCount++;
            res.upsertedIds[i] = r.upsertedId;
          }
        } else if (op.deleteOne) {
          res.deletedCount += (await this.deleteOne(op.deleteOne.filter)).deletedCount;
        } else if (op.deleteMany) {
          res.deletedCount += (await this.deleteMany(op.deleteMany.filter)).deletedCount;
        } else {
          throw new Error(`bulkWrite operation ${Object.keys(op)[0]} is not supported by the MySQL storage`);
        }
      } catch (err) {
        if (opts.ordered === false) {
          errors.push(Object.assign(err as object, { index: i }));
          continue;
        }
        throw err;
      }
    }
    if (errors.length) {
      const e: any = new Error(`bulkWrite: ${errors.length} operation(s) failed: ${errors[0]?.message}`);
      e.code = errors[0]?.code;
      e.writeErrors = errors;
      e.result = res;
      throw e;
    }
    return res;
  }

  /** Adds generated columns + an index for the fields; unique indexes are enforced by MySQL. */
  async createIndex(keys: Record<string, number | string>, opts: AnyRec = {}): Promise<string> {
    await this.ready();
    const fields = Object.keys(keys);
    const name = String(opts.name || fields.map((f) => `${f}_${keys[f]}`).join('_')).slice(0, 64);
    const run = async () => {
      const [existing] = await this.dbRef.pool.query(
        `SELECT DISTINCT INDEX_NAME AS n FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [this.table]
      );
      const names = new Set((existing as AnyRec[]).map((r) => String(r.n)));
      const cols: string[] = [];
      const alters: string[] = [];
      for (const f of fields) {
        if (f === '_id') {
          cols.push('id_key');
          continue;
        }
        const col = fieldColumn(f);
        if (!this.columns.has(f)) {
          const [c] = await this.dbRef.pool.query(
            `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
            [this.table, col]
          );
          if (!(c as AnyRec[]).length) alters.push(`ADD COLUMN ${q(col)} VARCHAR(191) GENERATED ALWAYS AS ${fieldExpression(f)} STORED`);
          this.columns.set(f, col);
        }
        cols.push(col);
      }
      if (opts.expireAfterSeconds !== undefined && fields.length === 1) {
        this.dbRef.registerTtl(this.collectionName, this.table, cols[0], Number(opts.expireAfterSeconds) || 0);
      }
      const onlyId = cols.length === 1 && cols[0] === 'id_key';
      if (!onlyId && !names.has(name)) {
        alters.push(`ADD ${opts.unique ? 'UNIQUE ' : ''}INDEX ${q(name)} (${cols.map(q).join(', ')})`);
      }
      if (alters.length) {
        try {
          await this.dbRef.pool.query(`ALTER TABLE ${q(this.table)} ${alters.join(', ')}`);
        } catch (err) {
          if (isDupError(err)) throw duplicateKeyError(`cannot create unique index ${name} on ${this.collectionName}`);
          if ((err as any)?.errno !== 1061 && (err as any)?.errno !== 1060) throw err; // index / column already exists
        }
      }
      return name;
    };
    const p = this.ddlChain.then(run, run);
    this.ddlChain = p.catch(() => undefined);
    return p;
  }

  async createIndexes(specs: Array<{ key: Record<string, number>; name?: string; unique?: boolean; expireAfterSeconds?: number }>) {
    const out: string[] = [];
    for (const s of specs) out.push(await this.createIndex(s.key, s));
    return out;
  }

  async indexes(): Promise<IndexInfo[]> {
    await this.ready();
    const [rows] = await this.dbRef.pool.query(
      `SELECT INDEX_NAME AS n, COLUMN_NAME AS c, NON_UNIQUE AS nu, SEQ_IN_INDEX AS s FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY INDEX_NAME, SEQ_IN_INDEX`,
      [this.table]
    );
    const byCol = new Map<string, string>([['id_key', '_id']]);
    for (const [f, c] of this.columns) byCol.set(c, f);
    const out = new Map<string, IndexInfo>();
    for (const r of rows as AnyRec[]) {
      const n = r.n === 'PRIMARY' ? '_id_' : String(r.n);
      if (!out.has(n)) out.set(n, { name: n, key: {}, ...(Number(r.nu) === 0 && n !== '_id_' ? { unique: true } : {}) });
      out.get(n)!.key[byCol.get(String(r.c)) || String(r.c)] = 1;
    }
    return Array.from(out.values());
  }

  listIndexes() {
    return { toArray: () => this.indexes() };
  }

  async indexExists(name: string): Promise<boolean> {
    return (await this.indexes()).some((i) => i.name === name);
  }

  async dropIndex(name: string) {
    await this.ready();
    await this.dbRef.pool.query(`ALTER TABLE ${q(this.table)} DROP INDEX ${q(name)}`).catch(() => undefined);
  }

  async drop(): Promise<boolean> {
    await this.dbRef.pool.query(`DROP TABLE IF EXISTS ${q(this.table)}`);
    await this.dbRef.ensureRegistry();
    await this.dbRef.pool.query(`DELETE FROM ${q(DOC_REGISTRY_TABLE)} WHERE \`name\` = ?`, [this.collectionName]);
    this.dbRef.forgetTable(this.collectionName);
    return true;
  }
}
