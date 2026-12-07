/**
 * MySQL storage against a real MySQL server (skipped unless MYSQL_TEST_URL points to a database whose name contains
 * "test"). CI job db-tests (mysql) runs it on MySQL 8.4.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createMySqlPool, mysqlDatabaseName, type Pool } from './pool';
import { MySqlDocDb } from './docCollection';
import { MySqlStateStore, readMySqlState } from './mysqlStateStore';
import { ensureStateSchema, prepareStateSchemaForImport, resetSchemaCache, stateSchemaDdl } from './schema';
import { StateWriteConflictError } from '../collectionStateStore';
import { STATE_COLLECTIONS } from '../collections';
import { MemoryDb } from '../../testing/memoryMongo';
import { migrateMongoToMySql } from './migrateFromMongo';
import { readMySqlStorageMarker } from './mysqlStateStore';
import { checkMySqlRelations } from './checkRelations';
import { syncAllDomainCollections, syncCollectionDocs, syncTouchedCollectionDocs } from '../../legacy/core';
import {
  countSuperAdminOverviewSql,
  findRecentAuditLogsForDedupeSql,
  queryAllNotificationsSql,
  queryAuditLogsSql,
  queryBookingsPageSql,
  queryExpensesRangeSql,
  queryGuestsPageSql,
  queryInvoicesSql,
  queryModuleCollectionSql,
  queryPaymentLedgerSql,
  queryTenantRecordsSql,
} from './mysqlReadRepositories';
import { queryAuditLogs } from '../../modules/audit-logs/auditLogs.repository';
import { mongoGuestsRepository } from '../../modules/guests/guests.repository';
import { listCustomGuests } from '../../modules/guests/customGuests.repository';
import {
  buildAuthoritativeDailyCollectionReport,
  buildAuthoritativeHubSummary,
} from '../../modules/finance/finance.service';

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
    await ensureStateSchema(pool);
    const [[freshBookings]] = (await pool.query('SHOW CREATE TABLE pms_bookings')) as any;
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
        ...Array.from({ length: 4000 }, (_, i) => ({ id: 'BK-BULK-' + i, hotelId: 'hotel-a', guestName: 'Bulk fixture' })),
      ],
      invoices: [{ id: 'INV-1', hotelId: 'hotel-a', invoiceNumber: 'INV/1/2026-27', totalAmount: 1120 }],
      settingsByHotel: { 'hotel-a': { theme: 'dark' } },
      _stateRevision: 7,
    };
    await mongo.collection('pms_app_state').insertOne({ _id: 'FULL_PMS_BACKUP', data, updatedAt: '2026-05-01T10:00:00.000Z' });
    await mongo.collection('pms_app_state').insertOne({ _id: 'snapshot-1', data: { hotels: data.hotels } });
    await mongo.collection('invoice_counters').insertOne({ _id: 'hotel-a|INV|2026-27', hotelId: 'hotel-a', seq: 41 });
    await mongo.collection('audit_logs').insertOne({ _id: 'AUD-1', hotelId: 'hotel-a', action: 'Login', createdAt: new Date('2026-05-01T10:00:00Z') });
    await mongo.collection('audit_logs').createIndexes([{ name: 'hotelId_dateTime', key: { hotelId: 1, dateTime: -1 } }]);
    await mongo.collection('bookings').insertOne({ _id: 'BK-1', id: 'BK-1', hotelId: 'hotel-a' }); // v1 mirror

    const finishSchema = await prepareStateSchemaForImport(pool, new Set(['bookings']));
    const [[stagedBookings]] = (await pool.query('SHOW CREATE TABLE pms_bookings')) as any;
    assert.doesNotMatch(stagedBookings['Create Table'], /GENERATED ALWAYS/);
    await assert.rejects(migrateMongoToMySql(mongo as any, pool), /not empty/);
    await finishSchema();
    const [[finishedBookings]] = (await pool.query('SHOW CREATE TABLE pms_bookings')) as any;
    assert.deepEqual(finishedBookings, freshBookings);
    await dropAll(pool);

    const report = await migrateMongoToMySql(mongo as any, pool, { sourceName: 'directstay_unit_test' });
    assert.equal(report.ok, true, JSON.stringify(report.problems));
    assert.equal(report.state.records, 4006);
    assert.equal(report.collections.pms_app_state.documents, 1);
    const [[loadedBookings]] = (await pool.query('SHOW CREATE TABLE pms_bookings')) as any;
    assert.deepEqual(loadedBookings, freshBookings);
    assert.deepEqual(Object.keys(report.collections).sort(), ['audit_logs', 'bookings', 'invoice_counters', 'pms_app_state']);
    assert.equal((await readMySqlStorageMarker(pool))?.mode, 'mysql');

    const state = (await readMySqlState(pool))!;
    assert.equal(JSON.stringify(state.doc.data), JSON.stringify(data), 'the state is identical, including duplicates and records without id');
    const docs = new MySqlDocDb(pool, 'directstay_unit_test');
    assert.deepEqual(await docs.collection('pms_app_state').findOne({ _id: 'snapshot-1' }), { _id: 'snapshot-1', data: { hotels: data.hotels } });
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

  test('audit logs: indexed duplicate-check read returns the same rows as the generic $or filter', async () => {
    const docs = new MySqlDocDb(pool, mysqlDatabaseName(url));
    await docs.ensureTable('audit_logs');
    await pool.query('DELETE FROM doc_audit_logs');
    const since = '2026-04-06T10:00:00.000Z';
    const dateTimes: unknown[] = [
      '2026-04-06T10:00:00.000Z', '2026-04-06T10:00:05.123Z', '2026-04-06T09:59:59.999Z', '2026-04-07', 'zzz', '',
      '2026-04-06T10:00:00.000', '2026-04-06T10:00:00.000Z ',
      { $date: '2026-04-07T00:00:00.000Z' }, 1800000000000, null, undefined,
    ];
    const requestIds: unknown[] = ['req-a', 'req-b', 'REQ-A', 'req-a ', '', 42, { $date: 'req-a' }, undefined];
    let n = 0;
    for (const hotelId of ['h1', 'SUPERADMIN', undefined]) {
      for (const dateTime of dateTimes) {
        for (const requestId of requestIds) {
          const doc: Record<string, unknown> = { _id: `AUD-${n}`, id: `AUD-${n}`, action: 'X', details: `row ${n}` };
          if (hotelId) doc.hotelId = hotelId;
          if (dateTime !== undefined) doc.dateTime = dateTime;
          if (requestId !== undefined) doc.requestId = requestId;
          await pool.query('INSERT INTO doc_audit_logs (id_key, doc) VALUES (?, ?)', [`AUD-${n}`, JSON.stringify(doc)]);
          n++;
        }
      }
    }
    const generic = async (hotelId: string, reqIds: string[]) => {
      const or: Record<string, unknown>[] = [{ dateTime: { $gte: since } }];
      if (reqIds.length > 0) or.push({ requestId: { $in: reqIds } });
      const rows = await docs.collection('audit_logs').find({ hotelId, $or: or }, { projection: { _id: 0 } }).limit(500).toArray();
      return rows.map((r: any) => r.id).sort();
    };
    for (const hotelId of ['h1', 'SUPERADMIN', 'nope']) {
      for (const reqIds of [[], ['req-a'], ['req-a', 'REQ-A', 'missing']]) {
        const fast = await findRecentAuditLogsForDedupeSql(pool, { hotelId, requestIds: reqIds, sinceIso: since });
        assert.ok(fast, 'indexed path is available');
        assert.deepEqual(fast!.map((r) => r.id).sort(), await generic(hotelId, reqIds), `hotel ${hotelId} requestIds ${reqIds.join(',')}`);
        assert.ok(fast!.every((r) => !('_id' in r)), 'no _id in the returned logs');
      }
    }
    assert.equal(
      await findRecentAuditLogsForDedupeSql(pool, { hotelId: 'h1', requestIds: ['x'.repeat(129)], sinceIso: since }),
      null,
      'a requestId longer than the index falls back to the generic query'
    );
    docs.close();
  });

  test('audit logs: the latest-N index path returns exactly the full-sort order (odd dateTime values, ties, long keys)', async () => {
    const docs = new MySqlDocDb(pool, mysqlDatabaseName(url));
    await docs.ensureTable('audit_logs');
    await pool.query('DELETE FROM doc_audit_logs');
    const [cols] = await pool.query(
      `SELECT COLLATION_NAME AS coll FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'doc_audit_logs' AND COLUMN_NAME = 'log_sort_dt'`
    );
    assert.equal((cols as any[])[0]?.coll, 'utf8mb4_bin', 'sort key column exists with the collation of the full-sort expression');

    const odd: unknown[] = [
      '2026-04-06T10:00:00.000Z', '2026-04-06T10:00:00.000Z', '2026-04-06T10:00:00.000Z ', '2026-04-06 09:15', '', '   ',
      'abc', 'ABC', 'Zebra', 'éclair', '😀 emoji', 'ﬀ ligature', 1700000000, 12.5, true, false, null, undefined,
      { $date: '2026-04-07T00:00:00.000Z' }, { $date: 12345 }, {}, ['2026-04-08'], '2026-04-05T23:59:59.999Z',
    ];
    const insert = async (i: number, dateTime: unknown, hotelId: string | undefined) => {
      const doc: Record<string, unknown> = { _id: `AUD-${i}`, id: `AUD-${i}`, action: 'Check-In', details: `row ${i}` };
      if (hotelId) doc.hotelId = hotelId;
      if (dateTime !== undefined) doc.dateTime = dateTime;
      await pool.query('INSERT INTO doc_audit_logs (id_key, doc) VALUES (?, ?)', [`AUD-${i}`, JSON.stringify(doc)]);
    };
    let n = 0;
    for (const hotelId of ['h1', 'h2', undefined]) for (const v of odd) await insert(n++, v, hotelId);

    // The full-table sort the query used before (and still uses with other filters)
    const dtExpr =
      `CASE JSON_TYPE(JSON_EXTRACT(doc, '$.dateTime'))` +
      ` WHEN 'STRING' THEN JSON_UNQUOTE(JSON_EXTRACT(doc, '$.dateTime'))` +
      ` WHEN 'OBJECT' THEN CASE WHEN JSON_TYPE(JSON_EXTRACT(doc, '$.dateTime."$date"')) = 'STRING' THEN JSON_UNQUOTE(JSON_EXTRACT(doc, '$.dateTime."$date"')) ELSE NULL END` +
      ` ELSE NULL END`;
    const fullSortIds = async (hotelId: string | undefined, limit: number, skip: number) => {
      const [rows] = await pool.query(
        `SELECT doc FROM doc_audit_logs ${hotelId ? 'WHERE hotel_id = ?' : ''} ORDER BY COALESCE((${dtExpr}), '') DESC, seq DESC LIMIT ? OFFSET ?`,
        hotelId ? [hotelId, limit, skip] : [limit, skip]
      );
      return (rows as any[]).map((r) => JSON.parse(r.doc).id);
    };
    const check = async () => {
      for (const [hotelId, limit, skip] of [
        [undefined, 250, 0], ['h1', 250, 0], ['h2', 5, 3], [undefined, 7, 10], ['h1', 1, 0], ['nope', 10, 0],
      ] as Array<[string | undefined, number, number]>) {
        const got = await queryAuditLogsSql(pool, { hotelId, limit, skip });
        assert.deepEqual(got.logs.map((l) => l.id), await fullSortIds(hotelId, limit, skip), `same order for hotel ${hotelId ?? 'all'} limit ${limit} skip ${skip}`);
        const [[cnt]] = (await pool.query(`SELECT COUNT(*) AS c FROM doc_audit_logs ${hotelId ? 'WHERE hotel_id = ?' : ''}`, hotelId ? [hotelId] : [])) as any;
        assert.equal(got.total, Number(cnt.c));
        const noTotal = await queryAuditLogsSql(pool, { hotelId, limit, skip }, { withTotal: false });
        assert.equal(noTotal.total, -1);
        assert.deepEqual(noTotal.logs, got.logs);
      }
    };
    await check();
    // A key longer than the indexed 255 characters switches to the full sort, so the order stays identical
    await insert(n++, `2026-04-09T00:00:00.000Z${'x'.repeat(300)}`, 'h1');
    await insert(n++, `2026-04-09T00:00:00.000Z${'x'.repeat(299)}`, 'h1');
    const [[overflow]] = (await pool.query('SELECT COUNT(*) AS c FROM doc_audit_logs WHERE log_sort_dt IS NULL')) as any;
    assert.equal(Number(overflow.c), 2);
    await check();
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

  test('SQL read paths with pagination (bookings, audit-logs, guests, invoices, payments, modules, finance) match in-memory parity', async () => {
    await dropAll(pool);
    await ensureStateSchema(pool);
    const seed: Record<string, any> = {
      _stateRevision: 42,
      hotels: [
        { id: 'hotel-ci-admin', name: 'CI Test Hotel', status: 'Approved', isGstEnabled: true, defaultGstRate: 12, foodGstRate: 5 },
        { id: 'hotel-b', name: 'Second Hotel', status: 'Approved', isGstEnabled: true, defaultGstRate: 12 },
      ],
      rooms: [
        { id: 'r101', hotelId: 'hotel-ci-admin', roomNumber: '101', roomType: 'Deluxe', price: 3000, status: 'Occupied' },
        { id: 'r102', hotelId: 'hotel-ci-admin', roomNumber: '102', roomType: 'Deluxe', price: 3000, status: 'Available' },
        { id: 'rb1', hotelId: 'hotel-b', roomNumber: '201', roomType: 'Suite', price: 5000, status: 'Available' },
      ],
      bookings: [
        { id: 'BK-1', bookingNo: 'BK1001', hotelId: 'hotel-ci-admin', customerName: 'Asha Sharma', mobile: '9876500001', roomNumber: '101', roomNumbers: ['101'], checkInDate: '2026-04-05', checkOutDate: '2026-04-07', status: 'Confirmed', isCheckedIn: true, isCheckedOut: false, totalAmount: 6000, advanceAmount: 2000, payments: [{ id: 'P1', amount: 2000, method: 'Cash', date: '2026-04-05' }] },
        { id: 'BK-2', bookingNo: 'BK1002', hotelId: 'hotel-ci-admin', customerName: 'Vikram Mehta', mobile: '9876500002', roomNumber: '102', roomNumbers: ['102'], checkInDate: '2026-04-08', checkOutDate: '2026-04-10', status: 'Confirmed', isCheckedIn: false, isCheckedOut: false, totalAmount: 3000, advanceAmount: 500 },
        { id: 'BK-3', bookingNo: 'BK1003', hotelId: 'hotel-ci-admin', customerName: 'Neha Nair', mobile: '9876500003', roomNumber: '101', roomNumbers: ['101', '102'], checkInDate: '2026-04-01', checkOutDate: '2026-04-06', status: 'Checked Out', isCheckedIn: true, isCheckedOut: true, totalAmount: 4500, advanceAmount: 4500 },
        { id: 'BK-B1', bookingNo: 'BKB99', hotelId: 'hotel-b', customerName: 'Other Hotel Guest', mobile: '9999988888', roomNumber: '201', checkInDate: '2026-04-05', checkOutDate: '2026-04-06', status: 'Confirmed', isCheckedIn: false },
      ],
      checkins: [
        { id: 'BK-1', bookingId: 'BK-1', hotelId: 'hotel-ci-admin', guestName: 'Asha Sharma', mobile: '9876500001', roomNumber: '101', roomRate: 3000, totalAmount: 6000, advanceAmount: 2000, cashAmountPaid: 2000, onlineAmountPaid: 0, pendingAmount: 4000, checkInDate: '2026-04-05', checkOutDate: '2026-04-07', isCheckedOut: false, status: 'CheckedIn', payments: [{ id: 'P1', amount: 2000, method: 'Cash', date: '2026-04-05' }] },
        { id: 'BK-3', bookingId: 'BK-3', hotelId: 'hotel-ci-admin', guestName: 'Neha Nair', mobile: '9876500003', roomNumber: '101', roomRate: 2000, totalAmount: 4500, advanceAmount: 4500, cashAmountPaid: 0, onlineAmountPaid: 4500, pendingAmount: 0, checkInDate: '2026-04-01', checkOutDate: '2026-04-06', checkedOutDateTime: '2026-04-06T11:00:00.000Z', isCheckedOut: true, status: 'CheckedOut', payments: [{ id: 'P3', amount: 4500, method: 'UPI', date: '2026-04-06' }] },
      ],
      invoices: [
        { id: 'INV-1', invoiceNumber: 'INV/26-27/001', bookingId: 'BK-3', hotelId: 'hotel-ci-admin', guestName: 'Neha Nair', roomNumber: '101', checkInDate: '2026-04-01', checkOutDate: '2026-04-06', dateCreated: '2026-04-06', invoiceStatus: 'Finalized', paymentStatus: 'Paid', finalAmount: 4500, totalAmount: 4500, gst: 482.14, roomCharges: 4017.86 },
        { id: 'INV-2', invoiceNumber: 'INV/26-27/002', bookingId: 'BK-1', hotelId: 'hotel-ci-admin', guestName: 'Asha Sharma', roomNumber: '101', checkInDate: '2026-04-05', checkOutDate: '2026-04-07', dateCreated: '2026-04-07', invoiceStatus: 'Draft', paymentStatus: 'Unpaid', finalAmount: 6000, totalAmount: 6000, gst: 642.86, roomCharges: 5357.14 },
        { id: 'INV-B1', invoiceNumber: 'B/001', bookingId: 'BK-B1', hotelId: 'hotel-b', guestName: 'Other Hotel Guest', dateCreated: '2026-04-05', invoiceStatus: 'Finalized', finalAmount: 5000 },
      ],
      expenses: [
        { id: 'EXP-1', hotelId: 'hotel-ci-admin', category: 'Maintenance', description: 'AC Gas', date: '2026-04-05', amount: 1200, paymentMethod: 'Cash', paymentStatus: 'Paid', approvalStatus: 'Approved' },
        { id: 'EXP-2', hotelId: 'hotel-ci-admin', category: 'Kitchen', description: 'Vegetables', date: '2026-04-06', amount: 800, paymentMethod: 'UPI', paymentStatus: 'Paid', approvalStatus: 'Approved' },
        { id: 'EXP-B1', hotelId: 'hotel-b', category: 'Supplies', description: 'Soap', date: '2026-04-05', amount: 500, paymentMethod: 'Cash' },
      ],
      posOrders: [
        { id: 'POS-1', orderNumber: 'POS-01', hotelId: 'hotel-ci-admin', orderType: 'Dine In', date: '2026-04-06', grandTotal: 550, subtotal: 523.81, taxAmount: 26.19, status: 'Completed', paymentStatus: 'Paid', paymentMethod: 'Cash' },
      ],
      dailyClosings: [
        { id: 'DC-1', hotelId: 'hotel-ci-admin', date: '2026-04-05', openingCash: 1000, closingCashActual: 1800, closingCashSystem: 1800, status: 'Balanced' },
      ],
      staff: [
        { id: 'STF-1', hotelId: 'hotel-ci-admin', name: 'Ramesh', username: 'ramesh', password: 'secret-password', role: 'Reception' },
        { id: 'STF-B1', hotelId: 'hotel-b', name: 'Other Staff', username: 'other', password: 'secret-password-b', role: 'Admin' },
      ],
      packages: [
        { id: 'PKG-1', name: 'Monthly' },
        { id: 'PKG-2', name: 'Yearly' },
      ],
      notifications: [
        { id: 'NTF-2', hotelId: 'hotel-b', title: 'B Alert', message: 'Check room', createdAt: '2026-04-06 11:00', recipientRole: 'Admin', isRead: false },
        { id: 'NTF-1', hotelId: 'hotel-ci-admin', title: 'A Alert', message: 'Check in', createdAt: '2026-04-06 10:00', recipientRole: 'Admin', isRead: false },
      ],
      handovers: [], ownerPayments: [], reimbursements: [], pettyCash: [], cashBankAccounts: [],
      vouchers: [], vendors: [], vendorBills: [], miscIncome: [], inventoryPurchases: [],
      inventorySuppliers: [], posAdvanceBookings: [], laundryOrders: [], waterBottles: [],
    };
    const store = new MySqlStateStore(pool);
    await store.load();
    await store.persist(seed, { updatedAt: '2026-04-06T12:00:00.000Z', guardRevision: 0 });
    const docs = new MySqlDocDb(pool, mysqlDatabaseName(url));
    // Non-SQL proxy over the exact same data (exercises legacy FULL_PMS_BACKUP / collection paths)
    const legacyDb: any = new Proxy(docs as any, {
      get(target, prop) {
        if (prop === 'isMySqlDocDb') return false;
        if (prop === 'collection') {
          return (name: string) =>
            name === 'pms_app_state'
              ? {
                  findOne: async () => ({
                    _id: 'FULL_PMS_BACKUP',
                    data: structuredClone(seed),
                    updatedAt: '2026-04-06T12:00:00.000Z',
                  }),
                }
              : target.collection(name);
        }
        const v = target[prop];
        return typeof v === 'function' ? v.bind(target) : v;
      },
    });

    const auditDocs = [
      { _id: 'A1', id: 'A1', hotelId: 'hotel-ci-admin', action: 'Check-In Created', details: 'Room 101 Asha', performedBy: 'harsh (Admin)', actorRole: 'Admin', actorUsername: 'harsh', dateTime: '2026-04-05T10:00:00.000Z' },
      { _id: 'A2', id: 'A2', hotelId: 'hotel-ci-admin', action: 'Payment Recorded', details: 'Cash ₹2000', performedBy: 'ravi (Reception)', actorRole: 'Admin', actorUsername: 'ravi', dateTime: '2026-04-05T15:30:00.000Z' },
      { _id: 'A3', id: 'A3', hotelId: 'hotel-ci-admin', action: 'Invoice Finalized', details: 'INV/26-27/001 Neha', performedBy: 'harsh (Admin)', actorRole: 'Admin', actorUsername: 'harsh', dateTime: '2026-04-06T11:05:00.000Z' },
      { _id: 'AB', id: 'AB', hotelId: 'hotel-b', action: 'Login', details: 'Other hotel', performedBy: 'other', actorRole: 'Admin', actorUsername: 'other', dateTime: '2026-04-06T12:00:00.000Z' },
    ];
    await docs.collection('audit_logs').insertMany(structuredClone(auditDocs));

    const guestDocs = [
      { _id: 'hotel-ci-admin::G1', id: 'G1', hotelId: 'hotel-ci-admin', name: 'Asha Sharma', mobile: '9876500001', companyName: 'Acme Corp', email: 'asha@acme.com', idProofFileData: 'data:image/png;base64,AAAA', createdAt: '2026-04-05', updatedAt: '2026-04-05T10:00:00Z' },
      { _id: 'hotel-ci-admin::G2', id: 'G2', hotelId: 'hotel-ci-admin', name: 'Vikram Mehta', mobile: '9876500002', email: 'vikram@test.com', createdAt: '2026-04-06', updatedAt: '2026-04-06T10:00:00Z' },
      { _id: 'hotel-ci-admin::G3', id: 'G3', hotelId: 'hotel-ci-admin', name: 'Deleted Guest', mobile: '9876500099', deletedAt: '2026-04-06T12:00:00Z', updatedAt: '2026-04-06T12:00:00Z' },
      { _id: 'hotel-b::GB', id: 'GB', hotelId: 'hotel-b', name: 'Asha Hotel B', mobile: '9876500001', createdAt: '2026-04-05', updatedAt: '2026-04-05T10:00:00Z' },
    ];
    await docs.collection('custom_guests').insertMany(structuredClone(guestDocs));

    const payDocs = [
      { _id: 'hotel-ci-admin::P1', hotelId: 'hotel-ci-admin', paymentId: 'P1', stayKey: 'BK-1', bookingId: 'BK-1', checkinId: 'BK-1', entryType: 'advance', direction: 'in', amount: 2000, signedAmount: 2000, modeBucket: 'cash', date: '2026-04-05' },
      { _id: 'hotel-ci-admin::P3', hotelId: 'hotel-ci-admin', paymentId: 'P3', stayKey: 'BK-3', bookingId: 'BK-3', checkinId: 'BK-3', invoiceId: 'INV-1', entryType: 'settlement', direction: 'in', amount: 4500, signedAmount: 4500, modeBucket: 'upi', date: '2026-04-06' },
      { _id: 'hotel-b::PB', hotelId: 'hotel-b', paymentId: 'PB', stayKey: 'BK-B1', bookingId: 'BK-B1', entryType: 'advance', direction: 'in', amount: 1000, signedAmount: 1000, modeBucket: 'cash', date: '2026-04-05' },
    ];
    await docs.collection('payment_ledger').insertMany(structuredClone(payDocs));

    // 1. Bookings pagination & tab/search counts
    const selectedDate = '2026-04-06';
    for (const [tab, search, page, limit] of [
      ['all', '', 1, 2],
      ['upcoming', '', 1, 10],
      ['inhouse', '', 1, 10],
      ['checkout', '', 1, 10],
      ['all', '102', 1, 10],
      ['all', 'nair', 1, 10],
    ] as const) {
      const sqlOut = await queryBookingsPageSql(pool, { hotelId: 'hotel-ci-admin', page, limit, tab, search, selectedDate });
      const rawHotel = (seed.bookings as any[]).filter((b) => !b.hotelId || b.hotelId === 'hotel-ci-admin');
      let memFiltered = rawHotel;
      if (tab === 'upcoming') memFiltered = memFiltered.filter((b) => !b.isCheckedIn && b.status === 'Confirmed');
      if (tab === 'inhouse') memFiltered = memFiltered.filter((b) => b.isCheckedIn && !b.isCheckedOut);
      if (tab === 'checkout') memFiltered = memFiltered.filter((b) => b.isCheckedOut || b.checkOutDate === selectedDate);
      if (search) {
        const s = search.toLowerCase();
        memFiltered = memFiltered.filter(
          (b) =>
            String(b.customerName || '').toLowerCase().includes(s) ||
            String(b.bookingNo || '').toLowerCase().includes(s) ||
            String(b.mobile || '').includes(s) ||
            String(b.roomNumber || '').includes(s) ||
            (Array.isArray(b.roomNumbers) && b.roomNumbers.some((rn: any) => String(rn).toLowerCase().includes(s)))
        );
      }
      assert.equal(sqlOut.total, memFiltered.length);
      assert.deepEqual(sqlOut.items, memFiltered.slice((page - 1) * limit, page * limit));
      assert.deepEqual(sqlOut.counts, { today: 3, upcoming: 1, checkin: 1, checkout: 1, all: 3 });
    }

    // 2. Audit logs SQL filtering parity (action, performedBy, from/to, before, search)
    for (const q of [
      { hotelId: 'hotel-ci-admin', limit: 10, skip: 0 },
      { hotelId: 'hotel-ci-admin', action: 'payment', limit: 10, skip: 0 },
      { hotelId: 'hotel-ci-admin', performedBy: 'harsh', limit: 10, skip: 0 },
      { hotelId: 'hotel-ci-admin', from: '2026-04-05', to: '2026-04-05', limit: 10, skip: 0 },
      { hotelId: 'hotel-ci-admin', before: '2026-04-06T00:00:00.000Z', limit: 1, skip: 0 },
      { hotelId: 'hotel-ci-admin', search: 'Neha', limit: 10, skip: 0 },
    ]) {
      const sqlOut = await queryAuditLogsSql(pool, q);
      const memOut = await queryAuditLogs(legacyDb, q);
      assert.equal(sqlOut.total, memOut.total);
      assert.deepEqual(sqlOut.logs, memOut.logs);
    }

    // 3. Guests pagination & list parity
    const sqlRepo = mongoGuestsRepository(docs as any);
    const memRepo = mongoGuestsRepository(legacyDb);
    for (const q of [
      { skip: 0, limit: 1, q: null, sort: { name: 1 as const, _id: 1 as const } },
      { skip: 0, limit: 10, q: '00001', sort: { name: 1 as const, _id: 1 as const } },
      { skip: 0, limit: 10, q: 'acme', sort: { name: 1 as const, _id: 1 as const } },
    ]) {
      const a = await sqlRepo.page('hotel-ci-admin', q);
      const b = await memRepo.page('hotel-ci-admin', q);
      assert.equal(a.total, b.total);
      assert.deepEqual(a.rows, b.rows);
      for (const row of a.rows) assert.equal((row as any).idProofFileData, undefined);
    }
    assert.equal((await queryGuestsPageSql(pool, 'hotel-ci-admin', { skip: 0, limit: 10, q: 'asha', sort: { name: 1 } })).rows[0].hasIdProof, true);
    assert.deepEqual(await listCustomGuests(docs as any, 'hotel-ci-admin'), await listCustomGuests(legacyDb, 'hotel-ci-admin'));

    // 4. Invoices, payments, expenses, module collections & finance hub / daily collection report parity
    assert.equal((await queryInvoicesSql(pool, 'hotel-ci-admin', { fromDate: '2026-04-06', toDate: '2026-04-06', page: 1, limit: 10 })).items[0].id, 'INV-1');
    assert.equal((await queryPaymentLedgerSql(pool, 'hotel-ci-admin', { fromDate: '2026-04-06', toDate: '2026-04-06', page: 1, limit: 10 })).items[0].paymentId, 'P3');
    assert.equal((await queryExpensesRangeSql(pool, 'hotel-ci-admin', { fromDate: '2026-04-05', toDate: '2026-04-05' }))[0].id, 'EXP-1');
    assert.equal((await queryModuleCollectionSql(pool, 'invoices', 'hotel-ci-admin', { page: 1, limit: 1 }))?.items[0].id, 'INV-1');

    const hubSql = await buildAuthoritativeHubSummary(docs as any, { hotelId: 'hotel-ci-admin', fromDate: '2026-04-05', toDate: '2026-04-06', date: '2026-04-06' });
    const hubMem = await buildAuthoritativeHubSummary(legacyDb, { hotelId: 'hotel-ci-admin', fromDate: '2026-04-05', toDate: '2026-04-06', date: '2026-04-06' });
    assert.deepEqual(hubSql, hubMem);

    const colSql = await buildAuthoritativeDailyCollectionReport(docs as any, { hotelId: 'hotel-ci-admin', fromDate: '2026-04-05', toDate: '2026-04-06' });
    const colMem = await buildAuthoritativeDailyCollectionReport(legacyDb, { hotelId: 'hotel-ci-admin', fromDate: '2026-04-05', toDate: '2026-04-06' });
    assert.deepEqual(colSql, colMem);

    // 5. Remaining mirror-replacement SQL readers parity (tenant records, superadmin overview, notifications)
    for (const [key, colName] of [
      ['rooms', 'rooms'],
      ['bookings', 'bookings'],
      ['invoices', 'invoices'],
      ['expenses', 'expenses'],
      ['staff', 'staff'],
      ['hotels', 'hotels'],
      ['packages', 'packages'],
      ['notifications', 'notifications'],
    ] as const) {
      const arr: any[] = seed[key] || [];
      if (arr.length > 0) {
        await docs.collection(colName).insertMany(arr.map((it) => ({ ...it, _id: it.id })));
      }
    }
    const stripMirrorMeta = (arr: any[]) => arr.map(({ _id: _mId, ...rest }) => rest);
    const [mRooms, mBookings, mInvoices, mExpenses, mStaff] = await Promise.all([
      docs.collection('rooms').find({ hotelId: 'hotel-ci-admin' }).toArray(),
      docs.collection('bookings').find({ hotelId: 'hotel-ci-admin' }).toArray(),
      docs.collection('invoices').find({ hotelId: 'hotel-ci-admin' }).toArray(),
      docs.collection('expenses').find({ hotelId: 'hotel-ci-admin' }).toArray(),
      docs.collection('staff').find({ hotelId: 'hotel-ci-admin' }, { projection: { password: 0 } }).toArray(),
    ]);
    const tenantSql = await queryTenantRecordsSql(pool, 'hotel-ci-admin');
    assert.deepEqual(tenantSql, {
      rooms: stripMirrorMeta(mRooms),
      bookings: stripMirrorMeta(mBookings),
      invoices: stripMirrorMeta(mInvoices),
      expenses: stripMirrorMeta(mExpenses),
      staff: stripMirrorMeta(mStaff),
    });
    assert.equal((tenantSql.staff[0] as any).password, undefined);

    const overviewSql = await countSuperAdminOverviewSql(pool);
    const [mHotelsCount, mPackagesCount] = await Promise.all([
      docs.collection('hotels').countDocuments(),
      docs.collection('packages').countDocuments(),
    ]);
    assert.deepEqual(overviewSql, { hotelsCount: mHotelsCount, packagesCount: mPackagesCount });

    const notifsSql = await queryAllNotificationsSql(pool);
    const mNotifs = await docs.collection('notifications').find({}).sort({ createdAt: -1 }).limit(500).toArray();
    assert.deepEqual(notifsSql, stripMirrorMeta(mNotifs));

    docs.close();
  });

  test('MySQL mode skips mirror writes (keeping audit_logs), while non-MySQL modes still sync mirrors', async () => {
    await dropAll(pool);
    await ensureStateSchema(pool);
    const docs = new MySqlDocDb(pool, mysqlDatabaseName(url));
    const sampleState = {
      hotels: [{ id: 'h1', name: 'H1', username: 'admin1', password: 'pw1', status: 'Approved' }],
      rooms: [{ id: 'r1', hotelId: 'h1', roomNumber: '101' }],
      bookings: [{ id: 'b1', hotelId: 'h1', guestName: 'Guest 1' }],
      checkins: [{ id: 'c1', hotelId: 'h1', bookingId: 'b1' }],
      invoices: [{ id: 'i1', hotelId: 'h1', bookingId: 'b1' }],
      expenses: [{ id: 'e1', hotelId: 'h1', amount: 100 }],
      notifications: [{ id: 'n1', hotelId: 'h1', title: 'Hi', message: 'World' }],
      dailyClosings: [{ id: 'dc1', hotelId: 'h1', date: '2026-04-06' }],
      auditLogs: [{ id: 'AUD-1', hotelId: 'h1', action: 'Login', performedBy: 'admin1' }],
    };

    await syncAllDomainCollections(docs as any, sampleState);
    await syncCollectionDocs(docs as any, 'bookings', sampleState.bookings);
    await syncCollectionDocs(docs as any, 'audit_logs', sampleState.auditLogs);
    await syncTouchedCollectionDocs(docs as any, 'invoices', sampleState.invoices, []);
    await syncTouchedCollectionDocs(docs as any, 'audit_logs', [{ id: 'AUD-2', hotelId: 'h1', action: 'Check-In', performedBy: 'admin1' }], []);

    const [tables] = await pool.query(`SHOW TABLES LIKE 'doc_%'`);
    const docTableNames = new Set((tables as Array<Record<string, string>>).map((r) => Object.values(r)[0]));
    assert.ok(docTableNames.has('doc_audit_logs'), 'audit_logs (sole historical copy) must keep being written in MySQL mode');
    for (const forbidden of [
      'doc_bookings',
      'doc_rooms',
      'doc_checkins',
      'doc_invoices',
      'doc_expenses',
      'doc_hotels',
      'doc_notifications',
      'doc_user',
      'doc_daily_closings',
    ]) {
      assert.equal(docTableNames.has(forbidden), false, `mirror table ${forbidden} must not be created/written in MySQL mode`);
    }
    assert.equal(await docs.collection('audit_logs').countDocuments({}), 2);

    // Non-MySQL modes (MemoryDb stands in for document/collections) remain unchanged.
    const mem = new MemoryDb();
    await syncAllDomainCollections(mem as any, sampleState);
    assert.equal(await mem.collection('bookings').countDocuments({}), 1);
    assert.equal(await mem.collection('hotels').countDocuments({}), 1);
    assert.equal(await mem.collection('user').countDocuments({}), 2);
    assert.equal(await mem.collection('audit_logs').countDocuments({}), 1);

    docs.close();
  });
});
