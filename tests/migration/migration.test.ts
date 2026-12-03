/**
 * Storage migrations against a real MongoDB (CI job db-tests, document mode, after the v1 suites have filled the
 * test database with records created by real check-ins, payments, invoices, POS orders ...).
 *
 * The state document of the CI test database is copied into a separate scratch database, which is migrated,
 * verified, written through the collection store (with real transactions), rolled back and dropped. The CI test
 * database itself is only read.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { MongoClient, type Db } from 'mongodb';
import { skipReason, testDbName } from '../helpers/testEnv';
import { MIGRATIONS } from '../../apps/api/src/migrations';
import { createContext, loadSourceState, migrateDown, migrateUp, migrationStatus } from '../../apps/api/src/migrations/migrationRunner';
import { verifyCollectionsAgainstSource } from '../../apps/api/src/migrations/verifyMigration';
import { CollectionStateStore, readCollectionState } from '../../apps/api/src/db/collectionStateStore';
import { STATE_COLLECTIONS } from '../../apps/api/src/db/collections';
import { assertStorageMode, readStorageMarker } from '../../apps/api/src/db/storageMode';
import { isReplicaSetTransactionsSupported } from '../../apps/api/src/db/statePersistence';

const skip = skipReason();
const SCRATCH_DB = 'directstay_ci_migration_test';
const quiet = () => undefined;

type AnyRec = Record<string, any>;

async function withScratch(fn: (db: Db, client: MongoClient, source: AnyRec) => Promise<void>) {
  const client = new MongoClient(process.env.TEST_MONGODB_URI || '', { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  const scratch = client.db(SCRATCH_DB);
  try {
    const sourceDoc: AnyRec | null = await client.db(testDbName()).collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' as any });
    assert.ok(sourceDoc?.data, 'the CI test database has a state document');
    await scratch.dropDatabase();
    await scratch.collection('pms_app_state').insertOne(sourceDoc as any);
    await fn(scratch, client, sourceDoc!);
  } finally {
    await scratch.dropDatabase().catch(() => undefined);
    await client.close();
  }
}

test('migrations 001–010 on data created by the v1 suites: copy, verify, transactional writes, rollback', { skip: skip || false }, async () => {
  await withScratch(async (db, client, sourceDoc) => {
    const recordKeys = Object.keys(sourceDoc.data).filter((k) => Array.isArray(sourceDoc.data[k]) && sourceDoc.data[k].length > 0);
    assert.ok(recordKeys.length >= 5, `the v1 suites left data to migrate (${recordKeys.join(', ')})`);

    const done = await migrateUp(createContext(db, client, { log: quiet }), MIGRATIONS);
    assert.deepEqual(done.map((d) => d.id), MIGRATIONS.map((m) => m.id));
    for (const d of done) assert.equal(d.verify.ok, true, `${d.id}: ${JSON.stringify(d.verify.problems.slice(0, 5))}`);
    assert.ok((await migrationStatus(db, MIGRATIONS)).every((r) => r.status === 'applied'));
    await assertStorageMode(db, 'collections');

    // Every record is in its collection, with the indexes
    for (const key of recordKeys) {
      const def = STATE_COLLECTIONS.find((c) => c.key === key);
      if (!def || !sourceDoc.data[key].every((r: unknown) => r && typeof r === 'object' && !Array.isArray(r))) continue;
      assert.equal(await db.collection(def.collection).countDocuments(), sourceDoc.data[key].length, key);
      const idx = (await db.collection(def.collection).indexes()).map((i) => i.name);
      assert.ok(idx.includes('hotel_order'), `${def.collection} has its indexes`);
    }
    const source = (await loadSourceState(db))!;
    const compare = await verifyCollectionsAgainstSource(db, source);
    assert.equal(compare.ok, true, JSON.stringify(compare.problems.slice(0, 5)));

    // Writes through the store use a real transaction and change only what changed
    const transactions = await isReplicaSetTransactionsSupported(client);
    assert.equal(transactions, true, 'CI MongoDB is a replica set');
    const store = new CollectionStateStore(db, { client, transactions });
    const doc = (await store.load())!;
    const booking = { id: `BK-MIG-${Date.now()}`, hotelId: 'hotel-ci-admin', guestName: 'Migration Test', status: 'Confirmed' };
    const next = { ...doc.data, _stateRevision: source.revision + 1, bookings: [booking, ...(doc.data.bookings || [])] };
    const res = await store.persist(next, { updatedAt: new Date().toISOString(), guardRevision: source.revision });
    assert.equal(res.written, true);
    assert.equal(res.documents, 1, 'one new booking = one document written');
    const stored = await db.collection('pms_bookings').findOne({ _id: `hotel-ci-admin|${booking.id}` as any });
    assert.equal(stored?.guestName, 'Migration Test');

    // A second process writing on an old base is refused by the database check (no lost update)
    const other = new CollectionStateStore(db, { client, transactions });
    await other.load();
    await store.persist({ ...next, _stateRevision: source.revision + 2 }, { updatedAt: new Date().toISOString(), guardRevision: source.revision + 1 });
    await assert.rejects(
      other.persist({ ...doc.data, _stateRevision: source.revision + 1, bookings: [] }, { updatedAt: new Date().toISOString(), guardRevision: source.revision + 1 }),
      /Another process stored revision/
    );
    assert.ok(await db.collection('pms_bookings').countDocuments() > 0, 'the refused write deleted nothing');

    // Rollback exports the newer state back into FULL_PMS_BACKUP
    const undone = await migrateDown(createContext(db, client, { log: quiet }), MIGRATIONS, { to: '001' });
    assert.equal(undone[0].id, '010-activate-collection-storage');
    assert.ok(undone[0].report.exported, 'changes made after the switch were exported');
    const back = (await loadSourceState(db))!;
    assert.equal(back.revision, source.revision + 2);
    assert.equal(back.data.bookings[0].id, booking.id);
    assert.equal(JSON.stringify(back.data.hotels), JSON.stringify(source.data.hotels), 'everything else unchanged');
    assert.equal((await readStorageMarker(db))?.mode, 'document');
    assert.equal(await readCollectionState(db), null);
  });
});

test('the migration command refuses a database that does not look like a test database', { skip: skip || false }, () => {
  const run = spawnSync('npx', ['tsx', 'apps/api/src/migrations/cli.ts', 'status', '--uri', 'mongodb://127.0.0.1:27017/directstay'], {
    encoding: 'utf8',
    env: { ...process.env, DIRECTSTAY_MODE: '' },
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr + run.stdout, /does not look like a test database/);
});
