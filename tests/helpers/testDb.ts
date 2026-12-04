/**
 * Database handle for the DB-backed regression tests, for both storages:
 *
 *  - default: the MongoDB test database (TEST_MONGODB_URI), exactly as before;
 *  - TEST_STORAGE=mysql: the MySQL test database (MYSQL_TEST_URL) the API server under test uses. The tests keep their
 *    `db.collection(...)` code: collections are the MySQL tables, and the state document (FULL_PMS_BACKUP) is read
 *    from / written to the MySQL state tables.
 *
 * Refuses anything that does not look like a test database.
 */
import { MongoClient, type Db } from 'mongodb';
import { createMySqlPool, mysqlDatabaseName } from '../../apps/api/src/db/mysql/pool';
import { MySqlDocDb } from '../../apps/api/src/db/mysql/docCollection';
import { fromDocJson } from '../../apps/api/src/db/mysql/ejson';
import { MySqlStateStore, readMySqlState } from '../../apps/api/src/db/mysql/mysqlStateStore';
import { applyUpdate, matchesFilter } from '../../apps/api/src/db/mysql/mongoQuery';
import { collectionDefForKey } from '../../apps/api/src/db/collections';

const TEST_DB = /(test|local|sandbox|staging|dev|qa|e2e|ci)/i;

export function testStorage(): 'mongodb' | 'mysql' {
  return process.env.TEST_STORAGE === 'mysql' ? 'mysql' : 'mongodb';
}

export interface TestDbHandle {
  db: Db;
  close(): Promise<void>;
}

function stateCollection(pool: ReturnType<typeof createMySqlPool>, docs: MySqlDocDb) {
  const isState = (filter: any) => !filter || !filter._id || filter._id === 'FULL_PMS_BACKUP';
  const load = async () => {
    const st = await readMySqlState(pool);
    return st ? { _id: 'FULL_PMS_BACKUP', data: st.doc.data, updatedAt: st.doc.updatedAt } : null;
  };
  const save = async (doc: any) => {
    const store = new MySqlStateStore(pool);
    const current = await store.load();
    const rev = Number(current?.data?._stateRevision || 0);
    // A write from outside the servers counts as a new revision, so running API servers reload it before their next write.
    const data = { ...(doc.data || {}), _stateRevision: rev + 1 };
    await store.persist(data, { updatedAt: new Date().toISOString(), guardRevision: rev });
  };
  const raw = docs.collection('pms_app_state');
  return {
    async findOne(filter?: any, opts?: any) {
      if (!isState(filter)) return raw.findOne(filter, opts);
      const doc = await load();
      return doc && (!filter || matchesFilter(doc, filter)) ? doc : null;
    },
    async updateOne(filter: any, update: any, opts?: any) {
      if (!isState(filter)) return raw.updateOne(filter, update, opts);
      const doc = await load();
      if (!doc) return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
      applyUpdate(doc, update, false);
      await save(doc);
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
    async replaceOne(filter: any, replacement: any, opts?: any) {
      if (!isState(filter)) return raw.replaceOne(filter, replacement, opts);
      await save(replacement);
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
    find: (filter?: any, opts?: any) => raw.find({ ...(filter || {}), _id: { $ne: 'FULL_PMS_BACKUP' } }, opts),
    deleteMany: (filter?: any) => raw.deleteMany({ ...(filter || {}), _id: { $ne: 'FULL_PMS_BACKUP' } }),
    countDocuments: async (filter?: any) => (isState(filter) ? ((await load()) ? 1 : 0) : raw.countDocuments(filter)),
  };
}

/** Opens the test database. `mongoUri` / `dbName` are used in MongoDB mode (unchanged behaviour). */
export async function openTestDb(mongoUri: string, dbName: string): Promise<TestDbHandle> {
  if (testStorage() === 'mysql') {
    const url = process.env.MYSQL_TEST_URL || '';
    const name = mysqlDatabaseName(url);
    if (!url || !TEST_DB.test(name)) throw new Error(`MYSQL_TEST_URL missing or not a test database (${name || 'none'})`);
    const pool = createMySqlPool(url, { connectionLimit: 4 });
    const docs = new MySqlDocDb(pool, name);
    const state = stateCollection(pool, docs);
    const db = new Proxy(docs as any, {
      get(target, prop) {
        if (prop === 'collection') return (n: string) => (n === 'pms_app_state' ? state : target.collection(n));
        const v = target[prop];
        return typeof v === 'function' ? v.bind(target) : v;
      },
    }) as unknown as Db;
    return {
      db,
      async close() {
        docs.close();
        await pool.end().catch(() => undefined);
      },
    };
  }
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  return { db: client.db(dbName), close: () => client.close() };
}

/**
 * Queries authoritative entity records: reads the SQL `pms_<entity>` table directly in MySQL mode
 * (instead of deleted mirror tables) and the domain collection in MongoDB mode.
 */
export async function readAuthoritativeEntities(
  db: Db,
  entityKey: string,
  filter: Record<string, any> = {},
  mongoCollectionName?: string
): Promise<any[]> {
  if (testStorage() === 'mysql') {
    const def = collectionDefForKey(entityKey);
    if (!def) throw new Error(`Unknown entity key for authoritative MySQL lookup: ${entityKey}`);
    const pool = (db as any).pool;
    if (!pool || typeof pool.query !== 'function') {
      throw new Error('Expected MySqlDocDb pool on test db in MySQL mode');
    }
    const hotelFilter = typeof filter.hotelId === 'string' ? filter.hotelId : null;
    const [rows] = hotelFilter
      ? await pool.query(`SELECT data FROM \`${def.collection}\` WHERE hotel_id = ? ORDER BY sort_order, pk`, [hotelFilter])
      : await pool.query(`SELECT data FROM \`${def.collection}\` ORDER BY sort_order, pk`);
    const docs = (rows as Array<{ data: string }>).map((r) => fromDocJson<Record<string, any>>(r.data));
    // Strip mirror-only `_id` filter keys when callers query by record id in MongoDB mirror style.
    const cleanFilter: Record<string, any> = {};
    for (const [k, v] of Object.entries(filter || {})) {
      if (k === '_id' && !('id' in filter)) cleanFilter.id = v;
      else cleanFilter[k] = v;
    }
    return Object.keys(cleanFilter).length > 0 ? docs.filter((d) => matchesFilter(d, cleanFilter)) : docs;
  }
  return db.collection(mongoCollectionName || entityKey).find(filter).toArray();
}

export async function findOneAuthoritativeEntity(
  db: Db,
  entityKey: string,
  filter: Record<string, any> = {},
  mongoCollectionName?: string
): Promise<any | null> {
  const rows = await readAuthoritativeEntities(db, entityKey, filter, mongoCollectionName);
  return rows[0] || null;
}
