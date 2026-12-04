/**
 * MySQL storage against a real MySQL server (skipped unless MYSQL_TEST_URL points to a database whose name contains
 * "test"). CI job db-tests (mysql) runs it on MySQL 8.4.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createMySqlPool, mysqlDatabaseName, type Pool } from './pool';
import { MySqlDocDb } from './docCollection';
import { MySqlStateStore, readMySqlState } from './mysqlStateStore';
import { ensureStateSchema, resetSchemaCache, stateSchemaDdl } from './schema';
import { StateWriteConflictError } from '../collectionStateStore';
import { STATE_COLLECTIONS } from '../collections';
import { MemoryDb } from '../../testing/memoryMongo';
import { migrateMongoToMySql } from './migrateFromMongo';
import { readMySqlStorageMarker } from './mysqlStateStore';
import { checkMySqlRelations } from './checkRelations';

const url = process.env.MYSQL_TEST_URL || '';
const skip = !url ? 'MYSQL_TEST_URL is not set' : !/test/i.test(mysqlDatabaseName(url)) ? 'MYSQL_TEST_URL must name a test database' : '';

let pool: Pool;

async function dropAll(p: Pool) {
  const [rows] = await p.query(`SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()`);
  await p.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const r of rows as any[]) await p.query(`DROP TABLE IF EXISTS \`${r.t}\``);
  await p.query('SET FOREIGN_KEY_CHECKS = 1');
  resetSchemaCache();
}

describe('MySQL storage', { skip: skip || false }, () => {
  before(async () => {
    pool = createMySqlPool(url, { connectionLimit: 20 });
    await dropAll(pool);
  });
  after(async () => {
    await pool?.end();
  });

  test('collections: insert, unique index (E11000), find with MongoDB filters, sort, skip, limit', async () => {
    const db = new MySqlDocDb(pool, mysqlDatabaseName(url));
    const col = db.collection('invoice_registry');
    await col.createIndex({ hotelId: 1, invoiceNumberUpper: 1 }, { unique: true, name: 'uniq_hotel_invoice_number' });
    const created = new Date('2026-01-02T03:04:05.678Z');
    const doc: any = { hotelId: 'h1', invoiceNumberUpper: 'INV-1', amount: 100, createdAt: created };
    const r = await col.insertOne(doc);
    assert.ok(typeof r.insertedId === 'string' && r.insertedId.length === 24, 'ObjectId-like _id');
    assert.equal(doc._id, r.insertedId, 'insertOne sets _id on the passed document, as the MongoDB driver does');
    await assert.rejects(col.insertOne({ hotelId: 'h1', invoiceNumberUpper: 'INV-1' }), (e: any) => e.code === 11000);
    await col.insertOne({ hotelId: 'h1', invoiceNumberUpper: 'inv-1', amount: 5 }); // case-sensitive like MongoDB
    await col.insertOne({ hotelId: 'h2', invoiceNumberUpper: 'INV-1', amount: 7, tags: ['a', 'b'] });

    const found = await col.findOne({ _id: r.insertedId });
    assert.ok(found.createdAt instanceof Date && found.createdAt.getTime() === created.getTime(), 'dates keep their type');
    assert.equal(await col.countDocuments({ hotelId: 'h1' }), 2);
    assert.equal((await col.find({ $or: [{ amount: { $gt: 50 } }, { tags: 'b' }] }).toArray()).length, 2);
    assert.equal((await col.find({ invoiceNumberUpper: { $regex: '^inv', $options: 'i' } }).toArray()).length, 3);
    assert.equal((await col.find({ tags: { $exists: false } }).toArray()).length, 2);
    const sorted = await col.find({}, { projection: { _id: 0, amount: 1 } }).sort({ amount: -1 }).skip(1).limit(1).toArray();
    assert.deepEqual(sorted, [{ amount: 7 }]);
    assert.deepEqual(
      (await col.find({ hotelId: 'h1' }).limit(1).toArray()).map((d: any) => d.amount),
      [100],
      'natural (insertion) order'
    );
    const idx = await col.indexes();
    assert.ok(idx.some((i: any) => i.name === 'uniq_hotel_invoice_number' && i.unique));
  });

  test('collections: atomic $inc counters with upsert under 40 concurrent requests', async () => {
    const db = new MySqlDocDb(pool, mysqlDatabaseName(url));
    const counters = db.collection('invoice_counters');
    const results = await Promise.all(
      Array.from({ length: 40 }, () =>
        counters.findOneAndUpdate({ _id: 'h1|INV|2026' }, { $inc: { seq: 1 }, $setOnInsert: { hotelId: 'h1' } }, { upsert: true, returnDocument: 'after' })
      )
    );
    const seqs = results.map((d: any) => d.seq).sort((a: number, b: number) => a - b);
    assert.deepEqual(seqs, Array.from({ length: 40 }, (_, i) => i + 1), 'every number handed out exactly once');
    assert.equal((await counters.findOne({ _id: 'h1|INV|2026' })).seq, 40);
    const upd = await counters.updateOne({ _id: 'h1|INV|2026' }, { $max: { seq: 10 } });
    assert.equal(upd.modifiedCount, 0, '$max below the current value changes nothing');
    await counters.updateOne({ _id: 'h1|INV|2026' }, { $max: { seq: 100 }, $set: { 'meta.by': 'test' } });
    const after = await counters.findOne({ _id: 'h1|INV|2026' });
    assert.equal(after.seq, 100);
    assert.equal(after.meta.by, 'test');
  });

  test('collections: replace upserts, bulkWrite, deletes, aggregate, TTL', async () => {
    const db = new MySqlDocDb(pool, mysqlDatabaseName(url));
    const mirror = db.collection('bookings');
    await mirror.bulkWrite(
      [
        { replaceOne: { filter: { _id: 'B1' }, replacement: { id: 'B1', hotelId: 'h1', name: 'Asha' }, upsert: true } },
        { replaceOne: { filter: { _id: 'B2' }, replacement: { id: 'B2', hotelId: 'h1', name: 'Ravi' }, upsert: true } },
      ],
      { ordered: false }
    );
    await mirror.replaceOne({ _id: 'B1' }, { id: 'B1', hotelId: 'h1', name: 'Asha K' }, { upsert: true });
    assert.equal((await mirror.findOne({ _id: 'B1' })).name, 'Asha K');
    await mirror.deleteMany({ _id: { $nin: ['B1'] } });
    assert.deepEqual((await mirror.find({}).toArray()).map((d: any) => d._id), ['B1']);

    const guests = db.collection('custom_guests');
    await guests.insertMany([
      { _id: 'h1|g1', hotelId: 'h1', name: 'Zed', idProofFileData: 'x' },
      { _id: 'h1|g2', hotelId: 'h1', name: 'Amy' },
      { _id: 'h1|g3', hotelId: 'h1', name: 'Bob', deletedAt: '2026-01-01' },
    ]);
    const hasPhoto = (f: string) => ({ $gt: [{ $ifNull: ['$' + f, ''] }, ''] });
    const rows = await guests
      .aggregate([
        { $match: { hotelId: 'h1', deletedAt: { $exists: false } } },
        { $sort: { name: 1 } },
        { $skip: 0 },
        { $limit: 10 },
        { $addFields: { hasIdProof: { $or: [hasPhoto('idProofFileData'), hasPhoto('idProofBackFileData')] } } },
        { $project: { name: 1, hasIdProof: 1 } },
      ])
      .toArray();
    assert.deepEqual(rows, [
      { _id: 'h1|g2', name: 'Amy', hasIdProof: false },
      { _id: 'h1|g1', name: 'Zed', hasIdProof: true },
    ]);

    const keys = db.collection('idempotency_keys');
    await keys.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_expiresAt' });
    await keys.insertOne({ _id: 'old', expiresAt: new Date(Date.now() - 60_000) });
    await keys.insertOne({ _id: 'new', expiresAt: new Date(Date.now() + 60_000) });
    await db.runTtlCleanup();
    assert.deepEqual((await keys.find({}).toArray()).map((d: any) => d._id), ['new']);
    db.close();
  });

  test('state: one table per entity, lossless load, one changed booking = one row written', async () => {
    await ensureStateSchema(pool);
    const [tables] = await pool.query(`SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'pms\\_%'`);
    assert.ok(Number((tables as any[])[0].n) >= STATE_COLLECTIONS.length, 'every entity has its table');
    assert.ok(stateSchemaDdl().every((d) => d.includes('InnoDB')));

    const store = new MySqlStateStore(pool);
    assert.equal(await store.load(), null);
    const bookings = Array.from({ length: 50 }, (_, i) => ({ id: `BK-${i}`, hotelId: i % 2 ? 'h1' : 'h2', guestName: `Guest ${i}`, status: 'Confirmed', amount: i * 10.5 }));
    const data: any = {
      _stateRevision: 1,
      hotels: [
        { id: 'h1', name: 'Hotel One', status: 'Approved' },
        { id: 'h2', name: 'Hotel Two', status: 'Approved' },
      ],
      bookings,
      packages: [{ id: 'P1', name: 'Gold' }],
      superAdminPass: 'x',
      settings: { gst: { rate: 12 } },
      rooms: [{ id: 'R1', hotelId: 'h1', roomNumber: '101', __o: 'clash' }],
    };
    const first = await store.persist(data, { updatedAt: '2026-01-01T00:00:00.000Z', guardRevision: 0 });
    assert.equal(first.written, true);

    const loaded = (await new MySqlStateStore(pool).load())!;
    assert.equal(JSON.stringify(loaded.data), JSON.stringify(data), 'identical content and key order');

    const [tenants] = await pool.query('SELECT hotel_id, name, source FROM tenants ORDER BY hotel_id');
    assert.deepEqual(
      (tenants as any[]).map((t) => [t.hotel_id, t.name, t.source]),
      [
        ['h1', 'Hotel One', 'hotel'],
        ['h2', 'Hotel Two', 'hotel'],
      ]
    );
    await assert.rejects(pool.query(`INSERT INTO pms_bookings (pk, hotel_id, sort_order, data) VALUES ('x|1', 'nope', 0, '{}')`), /foreign key/i);
    const [byStatus] = await pool.query(`SELECT COUNT(*) AS n FROM pms_bookings WHERE hotel_id = 'h1' AND f_status = 'Confirmed'`);
    assert.equal(Number((byStatus as any[])[0].n), 25, 'indexed lookup columns');

    const next = { ...data, _stateRevision: 2, bookings: [{ ...bookings[0], status: 'CheckedIn' }, ...bookings.slice(1)] };
    const res = await store.persist(next, { updatedAt: '2026-01-01T00:01:00.000Z', guardRevision: 1 });
    assert.equal(res.documents, 1, 'only the changed booking is written');
    const prepend = { ...next, _stateRevision: 3, bookings: [{ id: 'BK-NEW', hotelId: 'h1' }, ...next.bookings] };
    assert.equal((await store.persist(prepend, { updatedAt: '2026-01-01T00:02:00.000Z', guardRevision: 2 })).documents, 1, 'prepend = one row');
    const reloaded = (await readMySqlState(pool))!;
    assert.deepEqual(reloaded.doc.data.bookings.slice(0, 2).map((b: any) => b.id), ['BK-NEW', 'BK-0']);
    assert.equal(reloaded.doc.data.bookings[1].status, 'CheckedIn');

    // A second server process working on an old revision is refused; nothing is written.
    const other = new MySqlStateStore(pool);
    await other.load();
    await store.persist({ ...prepend, _stateRevision: 4, settings: { gst: { rate: 18 } } }, { updatedAt: '2026-01-01T00:03:00.000Z', guardRevision: 3 });
    await assert.rejects(
      other.persist({ ...prepend, _stateRevision: 4, bookings: [] }, { updatedAt: '2026-01-01T00:04:00.000Z', guardRevision: 3, throwOnStale: true }),
      (e: any) => e instanceof StateWriteConflictError
    );
    const final = (await readMySqlState(pool))!;
    assert.equal(final.doc.data.bookings.length, 51, 'the refused write deleted nothing');
    assert.deepEqual(final.doc.data.settings, { gst: { rate: 18 } });
    assert.equal(final.meta.revision, 4);
  });

  test('migration: MongoDB → empty MySQL, verified record by record, marker only after verification', async () => {
    await dropAll(pool);
    const mongo = new MemoryDb('directstay_unit_test');
    const data: any = {
      superAdminPass: 'hash',
      hotels: [{ id: 'hotel-a', name: 'A', status: 'Approved' }],
      bookings: [
        { id: 'BK-2', hotelId: 'hotel-a', guestName: 'Two', amount: 2240.5 },
        { id: 'BK-1', hotelId: 'hotel-a', guestName: 'One', nested: { at: '2026-04-01' } },
        { id: 'BK-1', hotelId: 'hotel-a', guestName: 'Duplicate id kept' },
        { guestName: 'No id' },
      ],
      invoices: [{ id: 'INV-1', hotelId: 'hotel-a', invoiceNumber: 'INV/1/2026-27', totalAmount: 1120 }],
      settingsByHotel: { 'hotel-a': { theme: 'dark' } },
      _stateRevision: 7,
    };
    await mongo.collection('pms_app_state').insertOne({ _id: 'FULL_PMS_BACKUP', data, updatedAt: '2026-05-01T10:00:00.000Z' });
    await mongo.collection('invoice_counters').insertOne({ _id: 'hotel-a|INV|2026-27', hotelId: 'hotel-a', seq: 41 });
    await mongo.collection('audit_logs').insertOne({ _id: 'AUD-1', hotelId: 'hotel-a', action: 'Login', createdAt: new Date('2026-05-01T10:00:00Z') });
    await mongo.collection('audit_logs').createIndexes([{ name: 'hotelId_dateTime', key: { hotelId: 1, dateTime: -1 } }]);
    await mongo.collection('bookings').insertOne({ _id: 'BK-1', id: 'BK-1', hotelId: 'hotel-a' }); // v1 mirror

    const report = await migrateMongoToMySql(mongo as any, pool, { sourceName: 'directstay_unit_test' });
    assert.equal(report.ok, true, JSON.stringify(report.problems));
    assert.equal(report.state.records, 6);
    assert.deepEqual(Object.keys(report.collections).sort(), ['audit_logs', 'bookings', 'invoice_counters', 'pms_app_state']);
    assert.equal((await readMySqlStorageMarker(pool))?.mode, 'mysql');

    const state = (await readMySqlState(pool))!;
    assert.equal(JSON.stringify(state.doc.data), JSON.stringify(data), 'the state is identical, including duplicates and records without id');
    const docs = new MySqlDocDb(pool, 'directstay_unit_test');
    assert.equal((await docs.collection('invoice_counters').findOne({ _id: 'hotel-a|INV|2026-27' })).seq, 41);
    const log = await docs.collection('audit_logs').findOne({ hotelId: 'hotel-a' });
    assert.ok(log.createdAt instanceof Date);
    assert.ok((await docs.collection('audit_logs').indexes()).some((i: any) => i.name === 'hotelId_dateTime'));
    docs.close();

    await assert.rejects(migrateMongoToMySql(mongo as any, pool), /already holds migrated data/);
  });

  test('typed generated columns: safe SQL types (DATE, DATETIME, DECIMAL, TINYINT, VARCHAR) and idempotent in-place upgrade', async () => {
    await dropAll(pool);
    // Simulate an older Phase 1 database without Step 1 typed columns or indexes
    await pool.query(`CREATE TABLE tenants (hotel_id VARCHAR(191) NOT NULL PRIMARY KEY, name VARCHAR(255) NULL, status VARCHAR(64) NULL, source ENUM('hotel','record') NOT NULL DEFAULT 'hotel', created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC`);
    await pool.query(`INSERT INTO tenants (hotel_id, name) VALUES ('h1', 'Hotel One')`);
    await pool.query(`CREATE TABLE pms_bookings (pk VARCHAR(512) NOT NULL PRIMARY KEY, hotel_id VARCHAR(191) NULL, record_id VARCHAR(255) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.id'))) STORED, sort_order DOUBLE NOT NULL, data LONGTEXT NOT NULL, updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), KEY hotel_order (hotel_id, sort_order)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC`);
    await pool.query(
      `INSERT INTO pms_bookings (pk, hotel_id, sort_order, data) VALUES (?, 'h1', 0, ?), (?, 'h1', 1, ?)`,
      [
        'h1|BK-OK',
        JSON.stringify({ id: 'BK-OK', hotelId: 'h1', bookingNo: 'BK-NO-1', guestName: 'Asha', mobile: '9876543210', status: 'Confirmed', checkInDate: '2024-02-29', checkOutDate: '2024-03-02', totalAmount: 3500.75, advanceAmount: '1000.25', isCheckedIn: true }),
        'h1|BK-ODD',
        JSON.stringify({ id: 'BK-ODD', hotelId: 'h1', status: 'Confirmed', checkInDate: '2026-02-31', checkOutDate: 'TBD', totalAmount: 'N/A', advanceAmount: '' }),
      ]
    );

    // Phase 1 doc_payment_ledger without typed columns
    await pool.query(`CREATE TABLE doc_payment_ledger (id_key VARCHAR(512) NOT NULL PRIMARY KEY, seq BIGINT NOT NULL AUTO_INCREMENT UNIQUE KEY, doc LONGTEXT NOT NULL, hotel_id VARCHAR(191) GENERATED ALWAYS AS (NULLIF(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.hotelId')), '')) STORED, updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC`);
    await pool.query(`INSERT INTO doc_payment_ledger (id_key, doc) VALUES ('h1|PAY-1', ?)`, [JSON.stringify({ hotelId: 'h1', paymentId: 'PAY-1', bookingId: 'BK-OK', date: '2026-04-06', amount: 1500.5, signedAmount: -250.25, entryType: 'refund', direction: 'out', modeBucket: 'cash' })]);

    await ensureStateSchema(pool);
    await ensureStateSchema(pool); // idempotent on second call

    const [bkRows] = await pool.query(`SELECT pk, booking_no, check_in_date, check_out_date, total_amount, advance_amount, is_checked_in FROM pms_bookings ORDER BY sort_order`);
    const okRow = (bkRows as any[])[0];
    const oddRow = (bkRows as any[])[1];
    assert.equal(okRow.booking_no, 'BK-NO-1');
    assert.equal(okRow.check_in_date, '2024-02-29');
    assert.equal(okRow.check_out_date, '2024-03-02');
    assert.equal(okRow.total_amount, '3500.75');
    assert.equal(okRow.advance_amount, '1000.25');
    assert.equal(Number(okRow.is_checked_in), 1);
    assert.equal(oddRow.check_in_date, null, 'invalid calendar date degrades safely to NULL');
    assert.equal(oddRow.check_out_date, null);
    assert.equal(oddRow.total_amount, null, 'non-numeric string degrades safely to NULL');

    const docs = new MySqlDocDb(pool, mysqlDatabaseName(url));
    await docs.ensureTable('audit_logs');
    await docs.collection('audit_logs').insertOne({ _id: 'AUD-T1', hotelId: 'h1', action: 'Check-In', performedBy: 'admin', dateTime: '2026-04-06 09:15' });
    await docs.collection('audit_logs').insertOne({ _id: 'AUD-T2', hotelId: 'h1', action: 'Login', performedBy: 'admin', timestamp: '2026-04-06T14:22:10.450Z' });
    const [audRows] = await pool.query(`SELECT id_key, action_text, log_datetime, log_date FROM doc_audit_logs ORDER BY id_key`);
    assert.equal((audRows as any[])[0].log_datetime, '2026-04-06 09:15:00.000');
    assert.equal((audRows as any[])[0].log_date, '2026-04-06');
    assert.equal((audRows as any[])[1].log_datetime, '2026-04-06 14:22:10.450');

    const [payRows] = await pool.query(`SELECT payment_id, payment_date, amount, signed_amount, entry_type FROM doc_payment_ledger`);
    assert.equal((payRows as any[])[0].payment_date, '2026-04-06');
    assert.equal((payRows as any[])[0].amount, '1500.50');
    assert.equal((payRows as any[])[0].signed_amount, '-250.25');

    const [idxRows] = await pool.query(`SELECT DISTINCT INDEX_NAME AS i FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('pms_bookings', 'pms_invoices', 'doc_payment_ledger', 'doc_audit_logs')`);
    const names = new Set((idxRows as any[]).map((r) => r.i));
    assert.ok(names.has('idx_hotel_check_in_date'));
    assert.ok(names.has('idx_hotel_invoice_date'));
    assert.ok(names.has('idx_hotel_payment_date'));
    assert.ok(names.has('idx_hotel_log_datetime'));
    docs.close();
  });

  test('check-relations: reports orphan counts for invoice, payment, pos_order, and checkin accurately', async () => {
    await dropAll(pool);
    await ensureStateSchema(pool);
    const store = new MySqlStateStore(pool);
    await store.load();
    await store.persist(
      {
        _stateRevision: 1,
        hotels: [{ id: 'h1', name: 'Hotel One', status: 'Approved' }],
        bookings: [{ id: 'BK-VALID', hotelId: 'h1', status: 'Confirmed', checkInDate: '2026-04-05' }],
        checkins: [
          { id: 'CHK-VALID', bookingId: 'BK-VALID', hotelId: 'h1', checkInDate: '2026-04-05' },
          { id: 'CHK-WALKIN', hotelId: 'h1', checkInDate: '2026-04-05' },
          { id: 'CHK-ORPHAN', bookingId: 'BK-MISSING-C', hotelId: 'h1', checkInDate: '2026-04-05' },
        ],
        invoices: [
          { id: 'INV-VALID', bookingId: 'BK-VALID', hotelId: 'h1', invoiceDate: '2026-04-05', finalAmount: 1000 },
          { id: 'INV-WALKIN', checkInId: 'CHK-WALKIN', hotelId: 'h1', invoiceDate: '2026-04-05', finalAmount: 500 },
          { id: 'INV-ORPHAN', bookingId: 'BK-MISSING-I', hotelId: 'h1', invoiceDate: '2026-04-05', finalAmount: 750 },
        ],
        posOrders: [
          { id: 'POS-DINEIN', hotelId: 'h1', orderType: 'Dine In', grandTotal: 200 },
          { id: 'POS-VALID', hotelId: 'h1', checkInId: 'CHK-WALKIN', grandTotal: 300 },
          { id: 'POS-ORPHAN', hotelId: 'h1', bookingId: 'BK-MISSING-P', grandTotal: 400 },
        ],
      },
      { updatedAt: new Date().toISOString(), guardRevision: 0 }
    );
    const docs = new MySqlDocDb(pool, mysqlDatabaseName(url));
    await docs.collection('payment_ledger').insertMany([
      { _id: 'h1|PAY-VALID', hotelId: 'h1', paymentId: 'PAY-VALID', bookingId: 'BK-VALID', amount: 500, date: '2026-04-05' },
      { _id: 'h1|PAY-ORPHAN', hotelId: 'h1', paymentId: 'PAY-ORPHAN', bookingId: 'BK-MISSING-L', amount: 250, date: '2026-04-05' },
    ]);

    const rep = await checkMySqlRelations(pool);
    assert.equal(rep.relations.invoiceToBookingOrCheckin.orphanCount, 1);
    assert.equal(rep.relations.invoiceToBookingOrCheckin.samples[0].childId, 'INV-ORPHAN');
    assert.equal(rep.relations.paymentToBooking.orphanCount, 1);
    assert.equal(rep.relations.paymentToBooking.samples[0].childId, 'PAY-ORPHAN');
    assert.equal(rep.relations.posOrderToBooking.orphanCount, 1);
    assert.equal(rep.relations.posOrderToBooking.samples[0].childId, 'POS-ORPHAN');
    assert.equal(rep.relations.checkinToBooking.orphanCount, 1);
    assert.equal(rep.relations.checkinToBooking.samples[0].childId, 'CHK-ORPHAN');
    assert.equal(rep.totalOrphans, 4);
    assert.ok(rep.fkPolicy.some((f) => f.relation.includes('tenants') && f.enforcedInSql));
    docs.close();
  });
});
