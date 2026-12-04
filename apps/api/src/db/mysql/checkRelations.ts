/**
 * Read-only relational integrity audit for MySQL 8.4 (Phase 2 Step 2).
 *
 * Inspects orphan child references using the typed STORED generated columns from Step 1:
 *   1. invoice -> booking / checkin (`pms_invoices`)
 *   2. payment -> booking (`doc_payment_ledger`)
 *   3. pos_order -> booking (`pms_pos_orders`, only stay/room-linked orders)
 *   4. checkin -> booking (`pms_checkins`)
 *
 * Also documents why child->parent FK constraints are deferred where legacy v1 data retains
 * historical invoices after booking deletion or writes bookings/children non-hierarchically.
 */
import type { Pool } from './pool';
import { q } from './pool';

type AnyRec = Record<string, any>;

export interface OrphanSample {
  hotelId: string | null;
  childId: string;
  bookingId: string | null;
  checkinId?: string | null;
}

export interface RelationCheckResult {
  tablePresent: boolean;
  totalRows: number;
  linkedRows: number;
  orphanCount: number;
  samples: OrphanSample[];
}

export interface RelationsAuditReport {
  checkedAt: string;
  database: string;
  relations: {
    invoiceToBookingOrCheckin: RelationCheckResult;
    paymentToBooking: RelationCheckResult;
    posOrderToBooking: RelationCheckResult;
    checkinToBooking: RelationCheckResult;
  };
  totalOrphans: number;
  fkPolicy: Array<{
    relation: string;
    enforcedInSql: boolean;
    reason: string;
  }>;
}

async function existingTables(pool: Pool, names: string[]): Promise<Set<string>> {
  if (names.length === 0) return new Set();
  const ph = names.map(() => '?').join(', ');
  const [rows] = await pool.query(
    `SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${ph})`,
    names
  );
  return new Set((rows as AnyRec[]).map((r) => String(r.t)));
}

const SAME_HOTEL = (a: string, b: string) => `(${a}.hotel_id <=> ${b}.hotel_id OR COALESCE(${a}.hotel_id, '') = COALESCE(${b}.hotel_id, ''))`;

export async function checkMySqlRelations(pool: Pool, sampleLimit = 50): Promise<RelationsAuditReport> {
  const [dbRows] = await pool.query('SELECT DATABASE() AS d');
  const database = String((dbRows as AnyRec[])[0]?.d || '');
  const present = await existingTables(pool, [
    'pms_bookings',
    'pms_checkins',
    'pms_invoices',
    'pms_pos_orders',
    'doc_payment_ledger',
  ]);
  const hasBookings = present.has('pms_bookings');
  const hasCheckins = present.has('pms_checkins');

  const emptyResult = (): RelationCheckResult => ({
    tablePresent: false,
    totalRows: 0,
    linkedRows: 0,
    orphanCount: 0,
    samples: [],
  });

  // 1. pms_invoices -> pms_bookings or pms_checkins
  let invoiceRes = emptyResult();
  if (present.has('pms_invoices')) {
    const [[tot]] = (await pool.query(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN COALESCE(NULLIF(booking_id,''), NULLIF(checkin_id,'')) IS NOT NULL THEN 1 ELSE 0 END) AS linked FROM pms_invoices`
    )) as [AnyRec[], any];
    const hasBkgCond = hasBookings
      ? `EXISTS (SELECT 1 FROM pms_bookings b WHERE ${SAME_HOTEL('b', 'inv')} AND b.record_id = inv.booking_id)`
      : '0 = 1';
    const hasChkCond = hasCheckins
      ? `EXISTS (SELECT 1 FROM pms_checkins c WHERE ${SAME_HOTEL('c', 'inv')} AND (c.record_id = inv.checkin_id OR c.record_id = inv.booking_id OR c.booking_id = inv.booking_id))`
      : '0 = 1';
    const whereOrphan = `COALESCE(NULLIF(inv.booking_id,''), NULLIF(inv.checkin_id,'')) IS NOT NULL AND NOT (${hasBkgCond}) AND NOT (${hasChkCond})`;
    const [[cnt]] = (await pool.query(`SELECT COUNT(*) AS n FROM pms_invoices inv WHERE ${whereOrphan}`)) as [AnyRec[], any];
    const [samples] = await pool.query(
      `SELECT inv.hotel_id AS hotelId, COALESCE(inv.record_id, inv.pk) AS childId, inv.booking_id AS bookingId, inv.checkin_id AS checkinId FROM pms_invoices inv WHERE ${whereOrphan} ORDER BY inv.sort_order LIMIT ?`,
      [sampleLimit]
    );
    invoiceRes = {
      tablePresent: true,
      totalRows: Number(tot?.total || 0),
      linkedRows: Number(tot?.linked || 0),
      orphanCount: Number(cnt?.n || 0),
      samples: (samples as AnyRec[]).map((r) => ({
        hotelId: r.hotelId ? String(r.hotelId) : null,
        childId: String(r.childId),
        bookingId: r.bookingId ? String(r.bookingId) : null,
        checkinId: r.checkinId ? String(r.checkinId) : null,
      })),
    };
  }

  // 2. doc_payment_ledger -> pms_bookings
  let paymentRes = emptyResult();
  if (present.has('doc_payment_ledger')) {
    const [[tot]] = (await pool.query(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN NULLIF(booking_id,'') IS NOT NULL THEN 1 ELSE 0 END) AS linked FROM doc_payment_ledger`
    )) as [AnyRec[], any];
    const hasBkgCond = hasBookings
      ? `EXISTS (SELECT 1 FROM pms_bookings b WHERE ${SAME_HOTEL('b', 'p')} AND b.record_id = p.booking_id)`
      : '0 = 1';
    const whereOrphan = `NULLIF(p.booking_id,'') IS NOT NULL AND NOT (${hasBkgCond})`;
    const [[cnt]] = (await pool.query(`SELECT COUNT(*) AS n FROM doc_payment_ledger p WHERE ${whereOrphan}`)) as [AnyRec[], any];
    const [samples] = await pool.query(
      `SELECT p.hotel_id AS hotelId, COALESCE(NULLIF(p.payment_id,''), p.id_key) AS childId, p.booking_id AS bookingId, p.checkin_id AS checkinId FROM doc_payment_ledger p WHERE ${whereOrphan} ORDER BY p.seq LIMIT ?`,
      [sampleLimit]
    );
    paymentRes = {
      tablePresent: true,
      totalRows: Number(tot?.total || 0),
      linkedRows: Number(tot?.linked || 0),
      orphanCount: Number(cnt?.n || 0),
      samples: (samples as AnyRec[]).map((r) => ({
        hotelId: r.hotelId ? String(r.hotelId) : null,
        childId: String(r.childId),
        bookingId: r.bookingId ? String(r.bookingId) : null,
        checkinId: r.checkinId ? String(r.checkinId) : null,
      })),
    };
  }

  // 3. pms_pos_orders (linked to a room booking/stay) -> pms_bookings or pms_checkins
  let posRes = emptyResult();
  if (present.has('pms_pos_orders')) {
    const bkgJson = `NULLIF(TRIM(JSON_UNQUOTE(JSON_EXTRACT(o.data, '$.bookingId'))), '')`;
    const isLinkedExpr = `(${bkgJson} IS NOT NULL OR NULLIF(o.checkin_id, '') IS NOT NULL)`;
    const [[tot]] = (await pool.query(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN ${isLinkedExpr} THEN 1 ELSE 0 END) AS linked FROM pms_pos_orders o`
    )) as [AnyRec[], any];
    const hasBkgCond = hasBookings
      ? `EXISTS (SELECT 1 FROM pms_bookings b WHERE ${SAME_HOTEL('b', 'o')} AND (b.record_id = ${bkgJson} OR b.record_id = o.checkin_id))`
      : '0 = 1';
    const hasChkCond = hasCheckins
      ? `EXISTS (SELECT 1 FROM pms_checkins c WHERE ${SAME_HOTEL('c', 'o')} AND (c.record_id = o.checkin_id OR c.booking_id = ${bkgJson} OR c.record_id = ${bkgJson}))`
      : '0 = 1';
    const whereOrphan = `${isLinkedExpr} AND NOT (${hasBkgCond}) AND NOT (${hasChkCond})`;
    const [[cnt]] = (await pool.query(`SELECT COUNT(*) AS n FROM pms_pos_orders o WHERE ${whereOrphan}`)) as [AnyRec[], any];
    const [samples] = await pool.query(
      `SELECT o.hotel_id AS hotelId, COALESCE(o.record_id, o.pk) AS childId, ${bkgJson} AS bookingId, o.checkin_id AS checkinId FROM pms_pos_orders o WHERE ${whereOrphan} ORDER BY o.sort_order LIMIT ?`,
      [sampleLimit]
    );
    posRes = {
      tablePresent: true,
      totalRows: Number(tot?.total || 0),
      linkedRows: Number(tot?.linked || 0),
      orphanCount: Number(cnt?.n || 0),
      samples: (samples as AnyRec[]).map((r) => ({
        hotelId: r.hotelId ? String(r.hotelId) : null,
        childId: String(r.childId),
        bookingId: r.bookingId ? String(r.bookingId) : null,
        checkinId: r.checkinId ? String(r.checkinId) : null,
      })),
    };
  }

  // 4. pms_checkins -> pms_bookings
  let checkinRes = emptyResult();
  if (present.has('pms_checkins')) {
    const [[tot]] = (await pool.query(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN NULLIF(booking_id,'') IS NOT NULL THEN 1 ELSE 0 END) AS linked FROM pms_checkins`
    )) as [AnyRec[], any];
    const hasBkgCond = hasBookings
      ? `EXISTS (SELECT 1 FROM pms_bookings b WHERE ${SAME_HOTEL('b', 'c')} AND b.record_id = c.booking_id)`
      : '0 = 1';
    const whereOrphan = `NULLIF(c.booking_id,'') IS NOT NULL AND NOT (${hasBkgCond})`;
    const [[cnt]] = (await pool.query(`SELECT COUNT(*) AS n FROM pms_checkins c WHERE ${whereOrphan}`)) as [AnyRec[], any];
    const [samples] = await pool.query(
      `SELECT c.hotel_id AS hotelId, COALESCE(c.record_id, c.pk) AS childId, c.booking_id AS bookingId FROM pms_checkins c WHERE ${whereOrphan} ORDER BY c.sort_order LIMIT ?`,
      [sampleLimit]
    );
    checkinRes = {
      tablePresent: true,
      totalRows: Number(tot?.total || 0),
      linkedRows: Number(tot?.linked || 0),
      orphanCount: Number(cnt?.n || 0),
      samples: (samples as AnyRec[]).map((r) => ({
        hotelId: r.hotelId ? String(r.hotelId) : null,
        childId: String(r.childId),
        bookingId: r.bookingId ? String(r.bookingId) : null,
      })),
    };
  }

  void q;
  const totalOrphans =
    invoiceRes.orphanCount + paymentRes.orphanCount + posRes.orphanCount + checkinRes.orphanCount;

  return {
    checkedAt: new Date().toISOString(),
    database,
    relations: {
      invoiceToBookingOrCheckin: invoiceRes,
      paymentToBooking: paymentRes,
      posOrderToBooking: posRes,
      checkinToBooking: checkinRes,
    },
    totalOrphans,
    fkPolicy: [
      {
        relation: 'pms_* -> tenants(hotel_id)',
        enforcedInSql: true,
        reason: 'Enforced on all 55 entity tables (ON DELETE RESTRICT ON UPDATE CASCADE); tenants are always inserted first in MySqlStateStore transactions.',
      },
      {
        relation: 'pms_invoices -> pms_bookings / pms_checkins',
        enforcedInSql: false,
        reason: 'v1/v2 retain historical tax invoices after booking deletion/archival (confirmed in CI seedState: 4 seeded invoices reference bk-ci-hist-1/2 with no pms_bookings rows). Also supports standalone/POS invoices without bookingId.',
      },
      {
        relation: 'doc_payment_ledger -> pms_bookings',
        enforcedInSql: false,
        reason: 'doc_payment_ledger is written via docCollection separate from MySqlStateStore, walk-in stays may carry checkin_id only, and pms_bookings.record_id is non-unique across legacy duplicates.',
      },
      {
        relation: 'pms_pos_orders -> pms_bookings / pms_checkins',
        enforcedInSql: false,
        reason: 'Walk-in/Dine-In/Takeaway orders have NULL booking/checkin IDs, and pms_bookings.record_id is not a UNIQUE key when legacy duplicates exist.',
      },
      {
        relation: 'pms_checkins -> pms_bookings',
        enforcedInSql: false,
        reason: 'MySqlStateStore deletes state tables in registry order (bookings before checkins), which would cause InnoDB FK failures on booking cascade delete without write-order refactoring.',
      },
    ],
  };
}
