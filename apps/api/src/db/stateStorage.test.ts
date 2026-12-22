/**
 * Collection storage: codec, ordering, store writes and the migrations 001–010, against an in-memory MongoDB
 * stand-in (testing/memoryMongo.ts). The same flows run against a real MongoDB in CI (tests/migration).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryDb } from '../testing/memoryMongo';
import { assignOrders, decodeAll, decodeRecord, diffRecords, encodeAll, encodeRecord, storageIds } from './stateCodec';
import { CollectionStateStore, StateWriteConflictError, readCollectionState } from './collectionStateStore';
import { STATE_COLLECTIONS, STATE_META_COLLECTION } from './collections';
import {
  StateConflictError,
  commitAuthoritativeStateMutation,
  registerStatePersister,
} from './statePersistence';
import { assertStorageMode, readStorageMarker } from './storageMode';
import { MIGRATIONS } from '../migrations';
import {
  assertMigrationTarget,
  createContext,
  loadSourceState,
  migrateDown,
  migrateUp,
  migrationStatus,
  verifyApplied,
  MigrationError,
} from '../migrations/migrationRunner';
import { verifyCollectionsAgainstSource } from '../migrations/verifyMigration';

type AnyRec = Record<string, any>;

/** A v1-shaped state with the awkward cases real data has. */
function v1State(): AnyRec {
  return {
    _stateRevision: 41,
    _pendingPatchRev: 40,
    superAdminPass: 'hash-of-superadmin',
    systemWebsite: { heroTitle: 'DirectStay', paymentSettings: { defaultGstRate: 18 } },
    taxSettings: [{ id: 'tax-1', rate: 12 }], // not in the registry: stored whole
    hotels: [
      { id: 'H1', name: 'Hotel One', customGuests: [] },
      { id: 'H2', name: 'Hotel Two' },
    ],
    rooms: [
      { id: 'r101', hotelId: 'H1', roomNumber: '101', status: 'Available' },
      { id: 'r101', hotelId: 'H2', roomNumber: '101', status: 'Occupied' }, // same id, other hotel
      { id: 'r102', hotelId: 'H1', roomNumber: '102', status: 'Dirty', note: undefined },
    ],
    bookings: [
      { id: 'BK-3', hotelId: 'H1', guestName: 'Newest', checkInDate: '2026-12-03' },
      { id: 'BK-2', hotelId: 'H2', guestName: 'Middle', checkInDate: '2026-12-02' },
      { id: 'BK-1', hotelId: 'H1', guestName: 'Oldest', checkInDate: '2026-12-01' },
    ],
    expenseCategories: [
      { id: 'cat-1', hotelId: 'H1', name: 'Repairs' },
      { id: 'cat-1', hotelId: 'H1', name: 'Repairs (copy)' }, // repeated id inside one hotel
      { hotelId: 'H1', name: 'No id' },
      { _id: 'legacy-mongo-id', id: 'cat-9', hotelId: 'H2', name: 'Has _id' }, // clashing field
    ],
    invoices: [],
    posOrders: null, // registered key that is not an array
    packages: [{ id: 'PKG-1', name: 'Basic', price: 999 }],
  };
}

async function seededDb(state: AnyRec = v1State()): Promise<MemoryDb> {
  const db = new MemoryDb();
  await db.collection('pms_app_state').insertOne({ _id: 'FULL_PMS_BACKUP', data: state, updatedAt: '2026-12-03T10:00:00.000Z' });
  return db;
}

const quiet = () => undefined;

// ---------- codec ----------

test('storage ids include the hotel, number repeated ids and hash records without an id', () => {
  const s = v1State();
  assert.deepEqual(storageIds('rooms', s.rooms), ['H1|r101', 'H2|r101', 'H1|r102']);
  const ids = storageIds('expenseCategories', s.expenseCategories);
  assert.equal(ids[0], 'H1|cat-1');
  assert.equal(ids[1], 'H1|cat-1#2');
  assert.match(ids[2], /^H1\|~[0-9a-f]{16}$/);
  assert.equal(ids[3], 'H2|cat-9');
  assert.deepEqual(storageIds('hotels', s.hotels), ['H1|H1', 'H2|H2']);
});

test('records round-trip exactly, including ones with clashing field names', () => {
  const s = v1State();
  for (const key of ['rooms', 'bookings', 'expenseCategories', 'hotels']) {
    const docs = encodeAll(key, s[key]).reverse(); // any order in
    assert.deepEqual(JSON.parse(JSON.stringify(decodeAll(docs).items)), JSON.parse(JSON.stringify(s[key])), key);
  }
  const clash = encodeRecord('expenseCategories', s.expenseCategories[3], 'H2|cat-9', 3);
  assert.deepEqual(clash.__raw, s.expenseCategories[3]);
  assert.deepEqual(decodeRecord(clash), s.expenseCategories[3]);
});

test('positions: a prepend, an append and a move keep every other position', () => {
  assert.deepEqual(assignOrders([undefined, 0, 1, 2]).orders, [-1, 0, 1, 2]);
  assert.deepEqual(assignOrders([0, 1, 2, undefined]).orders, [0, 1, 2, 3]);
  const mid = assignOrders([0, undefined, 1]).orders;
  assert.ok(mid[1] > 0 && mid[1] < 1);
  const moved = assignOrders([0, 2, 3, 1]).orders; // record at position 1 moved to the end
  assert.deepEqual(moved.slice(0, 3), [0, 2, 3]);
  assert.ok(moved[3] > 3);
  // Positions too close together: neighbours move too instead of losing precision
  const tight = assignOrders([0, undefined, 1e-7]);
  assert.equal(tight.renumbered, true);
  for (let i = 1; i < tight.orders.length; i++) assert.ok(tight.orders[i] - tight.orders[i - 1] >= 0.25, String(tight.orders));
});

test('positions: a tight spot in a big array only moves a few neighbours, never the whole table', () => {
  const n = 10_000;
  const existing: Array<number | undefined> = Array.from({ length: n }, (_, i) => i);
  // 40 inserts into the same spot (between records 5000 and 5001) used to exhaust the gap and renumber all 10,000
  let cur = existing.slice();
  let maxMoved = 0;
  for (let round = 0; round < 40; round++) {
    const next = [...cur.slice(0, 5001), undefined, ...cur.slice(5001)];
    const { orders } = assignOrders(next);
    for (let i = 1; i < orders.length; i++) assert.ok(orders[i] > orders[i - 1] && orders[i] - orders[i - 1] > 1e-6);
    let moved = 0;
    for (let i = 0; i < next.length; i++) if (next[i] !== undefined && next[i] !== orders[i]) moved++;
    maxMoved = Math.max(maxMoved, moved);
    cur = orders;
  }
  assert.ok(maxMoved <= 20, `moved ${maxMoved}`);
  // Records far away keep their positions
  assert.equal(cur[0], 0);
  assert.equal(cur[cur.length - 1], n - 1);
});

test('diff: prepending one booking writes one document; editing one writes one; removing one deletes one', () => {
  const s = v1State();
  const { stored } = decodeAll(encodeAll('bookings', s.bookings));
  const items = decodeAll(encodeAll('bookings', s.bookings)).items;

  const prepend = diffRecords('bookings', stored, [{ id: 'BK-4', hotelId: 'H2', guestName: 'Newer' }, ...items]);
  assert.equal(prepend.upserts.length, 1);
  assert.equal(prepend.moves.length, 0);
  assert.equal(prepend.deletes.length, 0);

  const edited = items.map((b) => (b.id === 'BK-2' ? { ...b, guestName: 'Changed' } : b));
  const edit = diffRecords('bookings', stored, edited);
  assert.deepEqual(edit.upserts.map((d) => d._id), ['H2|BK-2']);

  const removed = diffRecords('bookings', stored, items.filter((b) => b.id !== 'BK-1'));
  assert.deepEqual(removed.deletes, ['H1|BK-1']);
  assert.equal(removed.upserts.length, 0);
});

// ---------- migrations ----------

test('migration targets: production-looking databases are refused unless production mode is confirmed', () => {
  assert.throws(() => assertMigrationTarget('directstay', { productionMode: false, confirmProduction: false }), MigrationError);
  assert.throws(() => assertMigrationTarget('directstay', { productionMode: true, confirmProduction: false }), /confirm-production/);
  assert.doesNotThrow(() => assertMigrationTarget('directstay', { productionMode: true, confirmProduction: true }));
  assert.doesNotThrow(() => assertMigrationTarget('directstay_test', { productionMode: false, confirmProduction: false }));
});

test('migrations 001–010 copy every key losslessly, verify, and switch the storage marker', async () => {
  const db = await seededDb();
  const ctx = createContext(db as any, null, { log: quiet });
  const done = await migrateUp(ctx, MIGRATIONS);
  assert.deepEqual(done.map((d) => d.id), MIGRATIONS.map((m) => m.id));
  assert.ok(done.every((d) => d.verify.ok));

  // Snapshot of the source taken before the first data migration
  assert.equal(db.docs('pms_state_snapshots').length, 1);
  assert.equal((await readStorageMarker(db as any))?.mode, 'collections');
  await assertStorageMode(db as any, 'collections');
  await assert.rejects(assertStorageMode(db as any, 'document'), /STATE_STORAGE=collections/);

  // Same ids in two hotels are two documents; repeated id inside one hotel is kept
  assert.deepEqual(db.docs('pms_rooms').map((d) => d._id).sort(), ['H1|r101', 'H1|r102', 'H2|r101']);
  assert.equal(db.docs('pms_expense_categories').length, 4);
  // Not-an-array and unknown keys are stored whole
  const kv = Object.fromEntries(db.docs('pms_state_kv').map((d) => [d._id, d.value]));
  assert.deepEqual(Object.keys(kv).sort(), ['posOrders', 'superAdminPass', 'systemWebsite', 'taxSettings']);
  assert.equal(kv.posOrders, null);
  // Document bookkeeping is not data
  assert.ok(!('_pendingPatchRev' in kv));

  const source = (await loadSourceState(db as any))!;
  const report = await verifyCollectionsAgainstSource(db as any, source);
  assert.equal(report.ok, true, JSON.stringify(report.problems));
  const assembled = (await readCollectionState(db as any))!.doc.data;
  assert.equal(assembled._stateRevision, 41);
  assert.deepEqual(assembled.bookings.map((b: AnyRec) => b.id), ['BK-3', 'BK-2', 'BK-1']);

  const status = await migrationStatus(db as any, MIGRATIONS);
  assert.ok(status.every((r) => r.status === 'applied'));
  // FULL_PMS_BACKUP is never modified by the migrations
  assert.equal(db.docs('pms_app_state')[0].data._stateRevision, 41);
});

test('verification names the hotel and key when a copied record is changed or missing', async () => {
  const db = await seededDb();
  const ctx = createContext(db as any, null, { log: quiet });
  await migrateUp(ctx, MIGRATIONS, { to: '003' });
  const room = db.docs('pms_rooms').find((d) => d._id === 'H2|r101')!;
  room.status = 'Tampered';
  db.collection('pms_rooms').docs = db.docs('pms_rooms').filter((d) => d._id !== 'H1|r102');
  const results = await verifyApplied(ctx, MIGRATIONS);
  const rooms = results.find((r) => r.id === '003-migrate-rooms')!;
  assert.equal(rooms.verify.ok, false);
  const problems = rooms.verify.problems.map((p) => `${p.key}:${p.hotel}:${p.problem}`);
  assert.ok(problems.includes('rooms:H2:record content differs'), problems.join(', '));
  assert.ok(problems.includes('rooms:H1:record count differs'), problems.join(', '));
});

test('activation is refused when the state changed after it was copied', async () => {
  const db = await seededDb();
  await migrateUp(createContext(db as any, null, { log: quiet }), MIGRATIONS, { to: '009' });
  const doc = db.docs('pms_app_state')[0];
  doc.data.bookings.unshift({ id: 'BK-LATE', hotelId: 'H1' });
  doc.data._stateRevision = 42;
  doc.updatedAt = '2026-12-03T10:05:00.000Z';
  await assert.rejects(migrateUp(createContext(db as any, null, { log: quiet }), MIGRATIONS), /copied revision 41/);
  assert.equal(await readStorageMarker(db as any), null);
});

test('a second migration run is refused while the first holds the lock', async () => {
  const db = await seededDb();
  await db.collection('migration_history').insertOne({ _id: '__lock', owner: 'other-host', at: new Date().toISOString(), atMs: Date.now() });
  await assert.rejects(migrateUp(createContext(db as any, null, { log: quiet }), MIGRATIONS), /holds the lock/);
});

// ---------- store ----------

async function migratedStore() {
  const db = await seededDb();
  await migrateUp(createContext(db as any, null, { log: quiet }), MIGRATIONS);
  const store = new CollectionStateStore(db as any, { transactions: false });
  const doc = (await store.load())!;
  return { db, store, doc };
}

test('store: loading gives back the v1 state; prepending one booking writes one record document', async () => {
  const { db, store, doc } = await migratedStore();
  const expected = JSON.parse(JSON.stringify(v1State()));
  delete expected._pendingPatchRev;
  expected.rooms[2].note = null; // BSON stores undefined as null (as FULL_PMS_BACKUP did)
  assert.deepEqual(doc.data, expected);

  db.resetWriteCounts();
  const next = { ...doc.data, _stateRevision: 42, bookings: [{ id: 'BK-4', hotelId: 'H1', guestName: 'Walk-in' }, ...doc.data.bookings] };
  const res = await store.persist(next, { updatedAt: '2026-12-03T11:00:00.000Z', guardRevision: 41 });
  assert.equal(res.written, true);
  assert.equal(res.documents, 1);
  assert.deepEqual(db.writeCounts(), { pms_bookings: 1, [STATE_META_COLLECTION]: 1 });

  const reread = (await readCollectionState(db as any))!.doc.data;
  assert.deepEqual(reread.bookings.map((b: AnyRec) => b.id), ['BK-4', 'BK-3', 'BK-2', 'BK-1']);
  assert.equal(reread._stateRevision, 42);
  assert.equal(db.docs(STATE_META_COLLECTION).find((d) => d._id === 'state')!.writes, 1);
});

test('store: unchanged state writes nothing; settings, removed keys and kind changes are stored', async () => {
  const { db, store, doc } = await migratedStore();
  db.resetWriteCounts();
  const same = await store.persist(doc.data, { updatedAt: 'x', guardRevision: 41 });
  assert.equal(same.written, false);
  assert.deepEqual(db.writeCounts(), {});

  const next: AnyRec = { ...doc.data, _stateRevision: 42 };
  next.systemWebsite = { ...doc.data.systemWebsite, heroTitle: 'New title' };
  delete next.taxSettings;
  next.posOrders = [{ id: 'POS-1', hotelId: 'H1', total: 250 }]; // was null (kv) → now records
  next.packages = 'not-an-array-any-more'; // records → kv
  await store.persist(next, { updatedAt: 'y', guardRevision: 41 });

  const reread = (await readCollectionState(db as any))!.doc.data;
  assert.equal(reread.systemWebsite.heroTitle, 'New title');
  assert.ok(!('taxSettings' in reread));
  assert.deepEqual(reread.posOrders, [{ id: 'POS-1', hotelId: 'H1', total: 250 }]);
  assert.equal(reread.packages, 'not-an-array-any-more');
  assert.equal(db.docs('pms_packages').length, 0);
  assert.ok(!db.docs('pms_state_kv').some((d) => d._id === 'posOrders'));
});

test('store: an older snapshot is skipped, an authoritative write on a stale base is refused', async () => {
  const { store, doc } = await migratedStore();
  await store.persist({ ...doc.data, _stateRevision: 43 }, { updatedAt: 'a', guardRevision: 43 });
  const stale = await store.persist({ ...doc.data, _stateRevision: 42, rooms: [] }, { updatedAt: 'b', guardRevision: 42 });
  assert.equal(stale.skipped, 'stale');
  await assert.rejects(
    store.persist({ ...doc.data, _stateRevision: 43 }, { updatedAt: 'c', guardRevision: 42, throwOnStale: true }),
    StateWriteConflictError
  );
});

test('store: a newer revision written by another process is detected by the database check', async () => {
  const { db, store, doc } = await migratedStore();
  db.docs(STATE_META_COLLECTION).find((d) => d._id === 'state')!.revision = 50; // another server wrote
  await assert.rejects(
    store.persist({ ...doc.data, _stateRevision: 42, rooms: [] }, { updatedAt: 'a', guardRevision: 41 }),
    /Another process stored revision 50/
  );
  assert.equal(db.docs('pms_rooms').length, 3, 'nothing written');
});

test('store: a write that fails half-way is repaired by the next write', async () => {
  const { db, store, doc } = await migratedStore();
  const next = { ...doc.data, _stateRevision: 42, rooms: doc.data.rooms.slice(1), bookings: [] };
  db.collection('pms_rooms').failWrites = 1; // bookings may be written, rooms fail (no transaction here)
  await assert.rejects(store.persist(next, { updatedAt: 'a', guardRevision: 41 }), /injected write failure/);
  // The next flush of the same state completes it
  await store.persist(next, { updatedAt: 'b', guardRevision: 42 });
  const reread = (await readCollectionState(db as any))!.doc.data;
  assert.deepEqual(reread.rooms, JSON.parse(JSON.stringify(next.rooms)));
  assert.deepEqual(reread.bookings, []);
});

// ---------- rollback ----------

test('rollback: changes made in collection storage are exported back into FULL_PMS_BACKUP', async () => {
  const { db, store, doc } = await migratedStore();
  const next = { ...doc.data, _stateRevision: 42, bookings: [{ id: 'BK-NEW', hotelId: 'H2' }, ...doc.data.bookings] };
  await store.persist(next, { updatedAt: '2026-12-03T12:00:00.000Z', guardRevision: 41 });

  const undone = await migrateDown(createContext(db as any, null, { log: quiet }), MIGRATIONS, { to: '001' });
  assert.equal(undone[0].id, '010-activate-collection-storage');
  assert.equal(undone[0].report.writesSinceSwitch, 1);

  const back = db.docs('pms_app_state').find((d) => d._id === 'FULL_PMS_BACKUP')!;
  assert.equal(back.data._stateRevision, 42);
  assert.deepEqual(back.data.bookings.map((b: AnyRec) => b.id), ['BK-NEW', 'BK-3', 'BK-2', 'BK-1']);
  assert.equal(back.data.superAdminPass, 'hash-of-superadmin');
  assert.equal((await readStorageMarker(db as any))?.mode, 'document');
  await assertStorageMode(db as any, 'document');
  for (const def of STATE_COLLECTIONS) assert.equal(db.docs(def.collection).length, 0, def.collection);
  // The pre-export document was kept
  assert.equal(db.docs('pms_state_snapshots').length, 2);
});

test('rollback right after activation leaves FULL_PMS_BACKUP untouched', async () => {
  const { db } = await migratedStore();
  const before = JSON.stringify(db.docs('pms_app_state')[0]);
  const undone = await migrateDown(createContext(db as any, null, { log: quiet }), MIGRATIONS, { to: '001' });
  assert.equal(undone[0].report.exported, null);
  assert.equal(JSON.stringify(db.docs('pms_app_state')[0]), before);
});

// ---------- multi-process sync & authoritative mutations ----------

test('store.syncIfBehind: reloads when another process advances revision or updatedAt, and skips when current', async () => {
  const { db, store: storeA, doc: docA } = await migratedStore();
  const storeB = new CollectionStateStore(db as any, { transactions: false });
  const docB = (await storeB.load())!;

  // Nothing changed yet: syncIfBehind is a cheap no-op
  assert.equal(await storeA.syncIfBehind(41, docA.updatedAt), null);

  // Process B writes two revisions (like server-3031 advancing while server-3000 is idle)
  const b1 = {
    ...docB.data,
    _stateRevision: 42,
    bookings: [{ id: 'BK-PROC-B', hotelId: 'H1', guestName: 'From B' }, ...docB.data.bookings],
  };
  await storeB.persist(b1, { updatedAt: '2026-12-03T11:00:00.000Z', guardRevision: 41 });
  const b2 = { ...b1, _stateRevision: 43 };
  await storeB.persist(b2, { updatedAt: '2026-12-03T11:01:00.000Z', guardRevision: 42 });

  // Without syncing, Process A's stale base (41) is refused with StateWriteConflictError
  await assert.rejects(
    storeA.persist(
      { ...docA.data, _stateRevision: 42, rooms: docA.data.rooms },
      { updatedAt: '2026-12-03T11:02:00.000Z', guardRevision: 41, throwOnStale: true, onlyKeys: new Set(['rooms']) }
    ),
    StateWriteConflictError
  );

  // Syncing before write reloads revision 43 (including Process B's booking), so Process A's write succeeds
  const refreshed = await storeA.syncIfBehind(41, docA.updatedAt);
  assert.ok(refreshed, 'syncIfBehind must reload when remote revision is newer');
  assert.equal(refreshed.data._stateRevision, 43);
  assert.equal(refreshed.data.bookings[0].id, 'BK-PROC-B');

  const aNext = {
    ...refreshed.data,
    _stateRevision: 44,
    bookings: [{ id: 'BK-PROC-A', hotelId: 'H2', guestName: 'From A' }, ...refreshed.data.bookings],
  };
  const res = await storeA.persist(aNext, {
    updatedAt: '2026-12-03T11:03:00.000Z',
    guardRevision: 43,
    throwOnStale: true,
    onlyKeys: new Set(['bookings']),
  });
  assert.equal(res.written, true);
  assert.equal(res.revision, 44);

  // Non-revision-bumping write (same revision, newer updatedAt) is also detected by Process B
  const aSameRev = {
    ...aNext,
    notifications: [{ id: 'NTF-1', hotelId: 'H2', title: 'Ping' }],
  };
  await storeA.persist(aSameRev, { updatedAt: '2026-12-03T11:04:00.000Z', guardRevision: 44 });
  const bRefreshed = await storeB.syncIfBehind(44, '2026-12-03T11:03:00.000Z');
  assert.ok(bRefreshed, 'syncIfBehind must detect newer updatedAt at the same revision');
  assert.deepEqual(bRefreshed.data.notifications, [{ id: 'NTF-1', hotelId: 'H2', title: 'Ping' }]);
  assert.equal(bRefreshed.data.bookings[0].id, 'BK-PROC-A');
  assert.equal(bRefreshed.data.bookings[1].id, 'BK-PROC-B');
});

test('collections authoritative mutation: catches up with another process, persists revised invoices to collections (leaving FULL_PMS_BACKUP frozen), and still rejects stale expectedRevision', async () => {
  const { db, store: storeA, doc: initialDoc } = await migratedStore();
  const storeB = new CollectionStateStore(db as any, { transactions: false });
  const docB = (await storeB.load())!;

  // Process B advances DB from 41 -> 42
  await storeB.persist(
    { ...docB.data, _stateRevision: 42, hotels: [...docB.data.hotels, { id: 'H3', name: 'Hotel Three' }] },
    { updatedAt: '2026-12-03T12:00:00.000Z', guardRevision: 41 }
  );

  // Process A still holds stale rev 41 in RAM, plus a fake wrapped db backed by memDoc
  let memDoc = initialDoc;
  const fakeWrappedDb: any = {
    collection(name: string) {
      if (name === 'pms_app_state') {
        return {
          findOne: async () => ({ _id: 'FULL_PMS_BACKUP', data: { ...memDoc.data }, updatedAt: memDoc.updatedAt }),
        };
      }
      return db.collection(name);
    },
  };

  const withSyncLock = async <T>(fn: () => Promise<T>): Promise<T> => {
    const refreshed = await storeA.syncIfBehind(Number(memDoc.data._stateRevision || 0), memDoc.updatedAt);
    if (refreshed) memDoc = refreshed;
    return fn();
  };

  registerStatePersister(async (data, info) => {
    try {
      await storeA.persist(data, {
        updatedAt: info.nowIso,
        guardRevision: info.baseRevision,
        throwOnStale: true,
        onlyKeys: info.changedKeys,
      });
    } catch (err) {
      if (err instanceof StateWriteConflictError) {
        throw new StateConflictError('Conflict', err.storedRevision);
      }
      throw err;
    }
  });

  try {
    // 1. Authoritative invoice write on Process A succeeds (no 409) after syncing to rev 42 -> 43
    const out = await commitAuthoritativeStateMutation({
      db: fakeWrappedDb,
      rawDb: db as any,
      withLock: withSyncLock,
      changedKeys: new Set(['invoices']),
      syncMemState: (data, updatedAt) => {
        memDoc = { _id: 'FULL_PMS_BACKUP', data: { ...data }, updatedAt };
      },
      syncDomains: async () => undefined,
      mutate: async (stateData) => {
        stateData.invoices = [
          { id: 'INV-REV-2', hotelId: 'H3', invoiceNumber: 'H3B-0002', totalAmount: 8500, isSuperseded: false },
          { id: 'INV-REV-1', hotelId: 'H3', invoiceNumber: 'H3B-0001', totalAmount: 8000, isSuperseded: true },
        ];
        return { result: 'ok' };
      },
    });
    assert.equal(out.revision, 43);

    // Persisted in collections (readCollectionState), while FULL_PMS_BACKUP stays frozen at rev 41
    const live = (await readCollectionState(db as any))!.doc.data;
    assert.equal(live._stateRevision, 43);
    assert.equal(live.hotels.some((h: AnyRec) => h.id === 'H3'), true);
    const activeInvs = live.invoices.filter((i: AnyRec) => i.hotelId === 'H3' && !i.isSuperseded);
    assert.equal(activeInvs.length, 1);
    assert.equal(activeInvs[0].totalAmount, 8500);
    assert.equal(db.docs('pms_app_state')[0].data._stateRevision, 41, 'FULL_PMS_BACKUP stays frozen in collections mode');

    // 2. Explicit stale expectedRevision is still rejected with 409 StateConflictError
    await assert.rejects(
      commitAuthoritativeStateMutation({
        db: fakeWrappedDb,
        rawDb: db as any,
        withLock: withSyncLock,
        expectedRevision: 41,
        changedKeys: new Set(['invoices']),
        syncMemState: () => undefined,
        syncDomains: async () => undefined,
        mutate: async () => ({ result: 'should-not-run' }),
      }),
      (err: any) => err instanceof StateConflictError && err.status === 409
    );
  } finally {
    registerStatePersister(null);
  }
});
