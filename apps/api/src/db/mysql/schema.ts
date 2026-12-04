/**
 * MySQL schema of the PMS state (STATE_STORAGE=mysql). Replaces the FULL_PMS_BACKUP document.
 *
 *   tenants              one row per hotel; every hotel-owned row references it (FOREIGN KEY ... ON DELETE RESTRICT)
 *   pms_<entity>         one table per state array (55: bookings, rooms, invoices, pos_orders, expenses, ...),
 *                        one row per record:
 *                          pk          "<hotelId>|<recordId>"  (record ids are only unique inside a hotel in v1)
 *                          hotel_id    FK → tenants, NULL for platform records (packages, website pages)
 *                          record_id   the record's own id (generated from the JSON, indexed with hotel_id)
 *                          sort_order  position in the v1 list (the app relies on that order, e.g. newest first)
 *                          data        the record exactly as the app wrote it (JSON text, lossless)
 *                          f_<field>   generated + indexed lookup columns (booking status, check-in date,
 *                                      invoice number, room number, ...)
 *   pms_state_kv         settings and other non-list values of the state, one row per key
 *   pms_state_meta       state revision (optimistic concurrency between processes) and the storage marker
 *
 * Tables are utf8mb4 with binary collation: ids compare exactly as on MongoDB ("INV-1" ≠ "inv-1", no trailing-space
 * equality).
 */
import type { Pool } from './pool';
import { q } from './pool';
import { STATE_COLLECTIONS, STORAGE_FIELDS, type StateCollectionDef } from '../collections';
import {
  DOC_TABLE_TYPED_EXTENSIONS,
  typedColumnSqlDef,
  typedIndexSqlDef,
  upgradeTypedTablesInPlace,
  type TypedTableExt,
} from './typedColumns';

export const TENANTS_TABLE = 'tenants';
export const MYSQL_STATE_META = 'pms_state_meta';
export const MYSQL_STATE_KV = 'pms_state_kv';
export const TABLE_OPTIONS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC';

function jsonText(column: string, field: string, len: number): string {
  const p = '$' + field.split('.').map((x) => '.' + JSON.stringify(x)).join('');
  const v = `JSON_EXTRACT(${q(column)}, '${p}')`;
  return `(CAST(LEFT(CASE JSON_TYPE(${v}) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(${v}) END, ${len}) AS CHAR(${len})))`;
}

export function lookupColumn(field: string): string {
  return `f_${field.replace(/[^a-zA-Z0-9_]/g, '_')}`.slice(0, 60);
}

/** Lookup fields of an entity table (from the index definitions in collections.ts). */
export function lookupFields(def: StateCollectionDef): string[] {
  const out: string[] = [];
  for (const idx of def.indexes || []) {
    for (const f of Object.keys(idx.key)) {
      if (f === 'id' || f.startsWith('__') || f === STORAGE_FIELDS.hotel || out.includes(f)) continue;
      out.push(f);
    }
  }
  return out;
}

/** Typed STORED generated columns + query indexes keyed by state key (Step 1 of MySQL Phase 2). */
export const PMS_TABLE_TYPED_EXTENSIONS: Record<string, TypedTableExt> = {
  bookings: {
    columns: [
      { name: 'booking_no', kind: 'varchar', paths: ['bookingNo'], length: 128 },
      { name: 'guest_name', kind: 'varchar', paths: ['guestName', 'customerName'], length: 191 },
      { name: 'mobile', kind: 'varchar', paths: ['mobile'], length: 32 },
      { name: 'room_number', kind: 'varchar', paths: ['roomNumber'], length: 64 },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'payment_status', kind: 'varchar', paths: ['paymentStatus'], length: 64 },
      { name: 'booking_source', kind: 'varchar', paths: ['bookingSource'], length: 64 },
      { name: 'is_checked_in', kind: 'bool', paths: ['isCheckedIn'] },
      { name: 'is_checked_out', kind: 'bool', paths: ['isCheckedOut'] },
      { name: 'check_in_date', kind: 'date', paths: ['checkInDate'] },
      { name: 'check_out_date', kind: 'date', paths: ['checkOutDate'] },
      { name: 'booking_date', kind: 'date', paths: ['bookingDate', 'createdAt', 'checkInDate'] },
      { name: 'total_amount', kind: 'decimal', paths: ['totalAmount', 'bookingAmount'] },
      { name: 'advance_amount', kind: 'decimal', paths: ['advanceAmount'] },
      { name: 'gst_amount', kind: 'decimal', paths: ['gstAmount'] },
      { name: 'refund_amount', kind: 'decimal', paths: ['refundAmount'] },
    ],
    indexes: [
      { name: 'idx_hotel_check_in_date', columns: ['hotel_id', 'check_in_date'] },
      { name: 'idx_hotel_check_out_date', columns: ['hotel_id', 'check_out_date'] },
      { name: 'idx_hotel_booking_date', columns: ['hotel_id', 'booking_date'] },
      { name: 'idx_hotel_status', columns: ['hotel_id', 'status'] },
      { name: 'idx_hotel_booking_no', columns: ['hotel_id', 'booking_no'] },
      { name: 'idx_hotel_mobile', columns: ['hotel_id', 'mobile'] },
    ],
  },
  checkins: {
    columns: [
      { name: 'booking_id', kind: 'varchar', paths: ['bookingId'], length: 191 },
      { name: 'grc_number', kind: 'varchar', paths: ['grcNumber'], length: 128 },
      { name: 'guest_name', kind: 'varchar', paths: ['guestName', 'customerName'], length: 191 },
      { name: 'mobile', kind: 'varchar', paths: ['mobile'], length: 32 },
      { name: 'room_number', kind: 'varchar', paths: ['roomNumber'], length: 64 },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'is_checked_out', kind: 'bool', paths: ['isCheckedOut'] },
      { name: 'check_in_date', kind: 'date', paths: ['checkInDate'] },
      { name: 'check_out_date', kind: 'date', paths: ['checkOutDate'] },
      { name: 'checked_out_at', kind: 'datetime', paths: ['checkedOutDateTime'] },
      { name: 'room_rate', kind: 'decimal', paths: ['roomRate'] },
      { name: 'total_amount', kind: 'decimal', paths: ['totalAmount'] },
      { name: 'base_amount', kind: 'decimal', paths: ['baseAmount'] },
      { name: 'tax_amount', kind: 'decimal', paths: ['taxAmount', 'gstAmount'] },
      { name: 'advance_amount', kind: 'decimal', paths: ['advanceAmount'] },
      { name: 'pending_amount', kind: 'decimal', paths: ['pendingAmount'] },
    ],
    indexes: [
      { name: 'idx_hotel_booking_id', columns: ['hotel_id', 'booking_id'] },
      { name: 'idx_hotel_check_in_date', columns: ['hotel_id', 'check_in_date'] },
      { name: 'idx_hotel_check_out_date', columns: ['hotel_id', 'check_out_date'] },
      { name: 'idx_hotel_status', columns: ['hotel_id', 'status'] },
      { name: 'idx_hotel_checked_out', columns: ['hotel_id', 'is_checked_out'] },
    ],
  },
  invoices: {
    columns: [
      { name: 'invoice_number', kind: 'varchar', paths: ['invoiceNumber'], length: 128 },
      { name: 'booking_id', kind: 'varchar', paths: ['bookingId'], length: 191 },
      { name: 'checkin_id', kind: 'varchar', paths: ['checkInId'], length: 191 },
      { name: 'guest_name', kind: 'varchar', paths: ['guestName', 'customerName'], length: 191 },
      { name: 'room_number', kind: 'varchar', paths: ['roomNumber'], length: 64 },
      { name: 'invoice_type', kind: 'varchar', paths: ['invoiceType'], length: 64 },
      { name: 'invoice_status', kind: 'varchar', paths: ['invoiceStatus'], length: 64 },
      { name: 'payment_status', kind: 'varchar', paths: ['paymentStatus'], length: 64 },
      { name: 'is_credit_note', kind: 'bool', paths: ['isCreditNote'] },
      { name: 'is_superseded', kind: 'bool', paths: ['isSuperseded'] },
      { name: 'is_without_gst', kind: 'bool', paths: ['isWithoutGst'] },
      { name: 'invoice_date', kind: 'date', paths: ['invoiceDate', 'dateCreated', 'date', 'checkOutDate', 'checkInDate'] },
      { name: 'check_in_date', kind: 'date', paths: ['checkInDate'] },
      { name: 'check_out_date', kind: 'date', paths: ['checkOutDate'] },
      { name: 'subtotal', kind: 'decimal', paths: ['subtotal'] },
      { name: 'gst_amount', kind: 'decimal', paths: ['gst', 'taxAmount', 'totalTax'] },
      { name: 'discount_amount', kind: 'decimal', paths: ['discount', 'discountAmount'] },
      { name: 'final_amount', kind: 'decimal', paths: ['finalAmount', 'totalAmount', 'grandTotal'] },
      { name: 'amount_paid', kind: 'decimal', paths: ['amountPaid', 'paidAmount', 'advancePaid'] },
      { name: 'pending_amount', kind: 'decimal', paths: ['pendingAmount', 'balanceDue'] },
    ],
    indexes: [
      { name: 'idx_hotel_invoice_date', columns: ['hotel_id', 'invoice_date'] },
      { name: 'idx_hotel_check_out_date', columns: ['hotel_id', 'check_out_date'] },
      { name: 'idx_hotel_booking_id', columns: ['hotel_id', 'booking_id'] },
      { name: 'idx_hotel_checkin_id', columns: ['hotel_id', 'checkin_id'] },
      { name: 'idx_hotel_invoice_number', columns: ['hotel_id', 'invoice_number'] },
      { name: 'idx_hotel_invoice_status', columns: ['hotel_id', 'invoice_status'] },
    ],
  },
  posOrders: {
    columns: [
      { name: 'order_number', kind: 'varchar', paths: ['orderNumber'], length: 128 },
      { name: 'checkin_id', kind: 'varchar', paths: ['checkInId', 'checkinId'], length: 191 },
      { name: 'linked_invoice_id', kind: 'varchar', paths: ['linkedInvoiceId'], length: 191 },
      { name: 'room_number', kind: 'varchar', paths: ['roomNumber'], length: 64 },
      { name: 'table_no', kind: 'varchar', paths: ['tableNo', 'tableNumber'], length: 64 },
      { name: 'order_type', kind: 'varchar', paths: ['orderType'], length: 64 },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'payment_status', kind: 'varchar', paths: ['paymentStatus'], length: 64 },
      { name: 'payment_method', kind: 'varchar', paths: ['paymentMethod'], length: 64 },
      { name: 'order_date', kind: 'date', paths: ['date', 'createdAt', 'dateTime'] },
      { name: 'subtotal', kind: 'decimal', paths: ['subtotal'] },
      { name: 'tax_amount', kind: 'decimal', paths: ['taxAmount'] },
      { name: 'discount_amount', kind: 'decimal', paths: ['discount'] },
      { name: 'grand_total', kind: 'decimal', paths: ['grandTotal'] },
    ],
    indexes: [
      { name: 'idx_hotel_order_date', columns: ['hotel_id', 'order_date'] },
      { name: 'idx_hotel_status', columns: ['hotel_id', 'status'] },
      { name: 'idx_hotel_payment_status', columns: ['hotel_id', 'payment_status'] },
      { name: 'idx_hotel_checkin_id', columns: ['hotel_id', 'checkin_id'] },
      { name: 'idx_hotel_linked_invoice', columns: ['hotel_id', 'linked_invoice_id'] },
    ],
  },
  expenses: {
    columns: [
      { name: 'expense_no', kind: 'varchar', paths: ['expenseNo'], length: 128 },
      { name: 'category', kind: 'varchar', paths: ['category'], length: 128 },
      { name: 'vendor_id', kind: 'varchar', paths: ['vendorId'], length: 191 },
      { name: 'payment_status', kind: 'varchar', paths: ['paymentStatus'], length: 64 },
      { name: 'approval_status', kind: 'varchar', paths: ['approvalStatus', 'status'], length: 64 },
      { name: 'payment_method', kind: 'varchar', paths: ['paymentMethod'], length: 64 },
      { name: 'expense_date', kind: 'date', paths: ['date'] },
      { name: 'base_amount', kind: 'decimal', paths: ['baseAmount'] },
      { name: 'tax_amount', kind: 'decimal', paths: ['taxAmount', 'gstAmount'] },
      { name: 'total_amount', kind: 'decimal', paths: ['amount'] },
      { name: 'amount_paid', kind: 'decimal', paths: ['amountPaid'] },
      { name: 'outstanding_amount', kind: 'decimal', paths: ['outstandingAmount'] },
    ],
    indexes: [
      { name: 'idx_hotel_expense_date', columns: ['hotel_id', 'expense_date'] },
      { name: 'idx_hotel_payment_status', columns: ['hotel_id', 'payment_status'] },
      { name: 'idx_hotel_approval_status', columns: ['hotel_id', 'approval_status'] },
      { name: 'idx_hotel_vendor_id', columns: ['hotel_id', 'vendor_id'] },
    ],
  },
  rooms: {
    columns: [
      { name: 'room_number', kind: 'varchar', paths: ['roomNumber'], length: 64 },
      { name: 'room_type', kind: 'varchar', paths: ['roomType', 'category'], length: 128 },
      { name: 'floor', kind: 'varchar', paths: ['floor'], length: 64 },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'price', kind: 'decimal', paths: ['price'] },
    ],
    indexes: [{ name: 'idx_hotel_room_status', columns: ['hotel_id', 'status'] }],
  },
  dailyClosings: {
    columns: [
      { name: 'closing_date', kind: 'date', paths: ['date'] },
      { name: 'closing_type', kind: 'varchar', paths: ['closingType'], length: 64 },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'opening_cash', kind: 'decimal', paths: ['openingCash'] },
      { name: 'closing_cash_system', kind: 'decimal', paths: ['closingCashSystem', 'expectedClosing'] },
      { name: 'closing_cash_actual', kind: 'decimal', paths: ['closingCashActual', 'physicalCounted'] },
      { name: 'discrepancy', kind: 'decimal', paths: ['discrepancy'] },
    ],
    indexes: [{ name: 'idx_hotel_closing_date', columns: ['hotel_id', 'closing_date'] }],
  },
  pettyCash: {
    columns: [
      { name: 'txn_date', kind: 'date', paths: ['date'] },
      { name: 'txn_type', kind: 'varchar', paths: ['type'], length: 32 },
      { name: 'amount', kind: 'decimal', paths: ['amount'] },
    ],
    indexes: [{ name: 'idx_hotel_txn_date', columns: ['hotel_id', 'txn_date'] }],
  },
  vouchers: {
    columns: [
      { name: 'voucher_date', kind: 'date', paths: ['date'] },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'amount', kind: 'decimal', paths: ['amount'] },
    ],
    indexes: [{ name: 'idx_hotel_voucher_date', columns: ['hotel_id', 'voucher_date'] }],
  },
  vendorBills: {
    columns: [
      { name: 'bill_date', kind: 'date', paths: ['date'] },
      { name: 'vendor_id', kind: 'varchar', paths: ['vendorId'], length: 191 },
      { name: 'status', kind: 'varchar', paths: ['paymentStatus', 'status'], length: 64 },
      { name: 'amount', kind: 'decimal', paths: ['amount', 'grandTotal'] },
    ],
    indexes: [{ name: 'idx_hotel_bill_date', columns: ['hotel_id', 'bill_date'] }],
  },
  ownerPayments: {
    columns: [
      { name: 'payment_date', kind: 'date', paths: ['date'] },
      { name: 'amount', kind: 'decimal', paths: ['amount'] },
    ],
    indexes: [{ name: 'idx_hotel_owner_pay_date', columns: ['hotel_id', 'payment_date'] }],
  },
  reimbursements: {
    columns: [
      { name: 'reimb_date', kind: 'date', paths: ['date'] },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'amount', kind: 'decimal', paths: ['amount'] },
    ],
    indexes: [{ name: 'idx_hotel_reimb_date', columns: ['hotel_id', 'reimb_date'] }],
  },
  miscIncome: {
    columns: [
      { name: 'income_date', kind: 'date', paths: ['date'] },
      { name: 'amount', kind: 'decimal', paths: ['amount'] },
    ],
    indexes: [{ name: 'idx_hotel_income_date', columns: ['hotel_id', 'income_date'] }],
  },
  inventoryPurchases: {
    columns: [
      { name: 'purchase_date', kind: 'date', paths: ['date'] },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'grand_total', kind: 'decimal', paths: ['grandTotal'] },
    ],
    indexes: [{ name: 'idx_hotel_purchase_date', columns: ['hotel_id', 'purchase_date'] }],
  },
  laundryOrders: {
    columns: [
      { name: 'order_date', kind: 'date', paths: ['date'] },
      { name: 'payment_status', kind: 'varchar', paths: ['paymentStatus'], length: 64 },
      { name: 'total_amount', kind: 'decimal', paths: ['totalAmount'] },
    ],
    indexes: [{ name: 'idx_hotel_laundry_date', columns: ['hotel_id', 'order_date'] }],
  },
  waterBottles: {
    columns: [
      { name: 'entry_date', kind: 'date', paths: ['date', 'createdAt'] },
      { name: 'amount', kind: 'decimal', paths: ['amount', 'totalAmount'] },
    ],
    indexes: [{ name: 'idx_hotel_water_date', columns: ['hotel_id', 'entry_date'] }],
  },
  posAdvanceBookings: {
    columns: [
      { name: 'booking_date', kind: 'date', paths: ['date', 'eventDate'] },
      { name: 'status', kind: 'varchar', paths: ['status'], length: 64 },
      { name: 'amount', kind: 'decimal', paths: ['advanceAmount', 'totalAmount'] },
    ],
    indexes: [{ name: 'idx_hotel_pos_adv_date', columns: ['hotel_id', 'booking_date'] }],
  },
};

function entityTableDefinitions(def: StateCollectionDef) {
  const fields = lookupFields(def);
  const ext = PMS_TABLE_TYPED_EXTENSIONS[def.key];
  const extCols = ext ? ext.columns.map((c) => `  ${typedColumnSqlDef('data', c)},`) : [];
  const extIndexes = ext ? ext.indexes.map((i) => `  ${typedIndexSqlDef(i)},`) : [];
  const generated = fields.map((f) => `  ${q(lookupColumn(f))} VARCHAR(191) GENERATED ALWAYS AS ${jsonText('data', f, 191)} STORED,`);
  const indexes = fields.map((f) => `  KEY ${q(`hotel_${lookupColumn(f)}`.slice(0, 64))} (\`hotel_id\`, ${q(lookupColumn(f))}),`);
  const recordId = `  \`record_id\` VARCHAR(255) GENERATED ALWAYS AS ${jsonText('data', 'id', 255)} STORED,`;
  const secondaryIndexes = [
    '  KEY `hotel_record` (`hotel_id`, `record_id`),',
    '  KEY `sort_order` (`sort_order`),',
    ...indexes,
    ...extIndexes,
  ];
  return { recordId, generated: [...generated, ...extCols], secondaryIndexes };
}

export function entityTableDdl(def: StateCollectionDef, deferGenerated = false): string {
  const t = def.collection;
  const { recordId, generated, secondaryIndexes } = entityTableDefinitions(def);
  return [
    `CREATE TABLE IF NOT EXISTS ${q(t)} (`,
    '  `pk` VARCHAR(512) NOT NULL,',
    '  `hotel_id` VARCHAR(191) NULL,',
    ...(deferGenerated ? [] : [recordId]),
    '  `sort_order` DOUBLE NOT NULL,',
    '  `data` LONGTEXT NOT NULL,',
    ...(deferGenerated ? [] : generated),
    '  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),',
    '  PRIMARY KEY (`pk`),',
    '  KEY `hotel_order` (`hotel_id`, `sort_order`),',
    ...(deferGenerated ? [] : secondaryIndexes),
    `  CONSTRAINT ${q(`fk_${t}_tenant`.slice(0, 64))} FOREIGN KEY (\`hotel_id\`) REFERENCES ${q(TENANTS_TABLE)} (\`hotel_id\`) ON UPDATE CASCADE ON DELETE RESTRICT`,
    `) ${TABLE_OPTIONS}`,
  ].join('\n');
}

export function baseTablesDdl(): string[] {
  return [
    `CREATE TABLE IF NOT EXISTS ${q(TENANTS_TABLE)} (
  \`hotel_id\` VARCHAR(191) NOT NULL,
  \`name\` VARCHAR(255) NULL,
  \`status\` VARCHAR(64) NULL,
  \`source\` ENUM('hotel', 'record') NOT NULL DEFAULT 'hotel',
  \`created_at\` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updated_at\` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`hotel_id\`)
) ${TABLE_OPTIONS}`,
    `CREATE TABLE IF NOT EXISTS ${q(MYSQL_STATE_META)} (
  \`id\` VARCHAR(32) NOT NULL,
  \`revision\` BIGINT NOT NULL DEFAULT 0,
  \`has_revision\` TINYINT(1) NOT NULL DEFAULT 0,
  \`updated_at_iso\` VARCHAR(40) NOT NULL DEFAULT '',
  \`state_keys\` LONGTEXT NULL,
  \`writes\` BIGINT NOT NULL DEFAULT 0,
  \`mode\` VARCHAR(32) NULL,
  \`info\` LONGTEXT NULL,
  \`changed_at\` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`)
) ${TABLE_OPTIONS}`,
    `CREATE TABLE IF NOT EXISTS ${q(MYSQL_STATE_KV)} (
  \`state_key\` VARCHAR(191) NOT NULL,
  \`value\` LONGTEXT NOT NULL,
  \`updated_at_iso\` VARCHAR(40) NOT NULL DEFAULT '',
  PRIMARY KEY (\`state_key\`)
) ${TABLE_OPTIONS}`,
  ];
}

/** Full DDL (docs/mysql/schema.sql is generated from this). */
export function stateSchemaDdl(): string[] {
  return [...baseTablesDdl(), ...STATE_COLLECTIONS.map((def) => entityTableDdl(def))];
}

let ensured: WeakSet<Pool> = new WeakSet();

/** Creates missing tables and upgrades existing tables in place with typed columns & indexes (idempotent). */
export async function ensureStateSchema(pool: Pool): Promise<void> {
  if (ensured.has(pool)) return;
  for (const ddl of stateSchemaDdl()) await pool.query(ddl);
  const upgrades: Array<{ table: string; jsonCol: string; ext: TypedTableExt }> = [];
  for (const def of STATE_COLLECTIONS) {
    const ext = PMS_TABLE_TYPED_EXTENSIONS[def.key];
    if (ext) upgrades.push({ table: def.collection, jsonCol: 'data', ext });
  }
  for (const [colName, ext] of Object.entries(DOC_TABLE_TYPED_EXTENSIONS)) {
    upgrades.push({ table: `doc_${colName}`, jsonCol: 'doc', ext });
  }
  await upgradeTypedTablesInPlace(pool, upgrades);
  ensured.add(pool);
}

/**
 * Uses the normal schema for existing databases and small copies. A brand-new
 * database can defer generated columns and their indexes on large entities.
 * Keep the primary key and tenant FK active throughout. The pending row blocks
 * a retry on a target interrupted before its full schema was restored.
 */
export async function prepareStateSchemaForImport(pool: Pool, largeKeys: ReadonlySet<string>): Promise<() => Promise<void>> {
  const [tables] = await pool.query('SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() LIMIT 1');
  const deferred = (tables as unknown[]).length ? new Set<string>() : largeKeys;
  const pending = 'schema-import-pending';
  // A unique row also prevents cooperating import commands from staging or
  // writing the same target concurrently.
  for (const ddl of baseTablesDdl()) await pool.query(ddl);
  await pool.query('INSERT INTO ' + q(MYSQL_STATE_META) + ' (id) VALUES (?)', [pending]);
  const [otherMeta] = await pool.query('SELECT 1 FROM ' + q(MYSQL_STATE_META) + ' WHERE id <> ? LIMIT 1', [pending]);
  if ((otherMeta as unknown[]).length) {
    await pool.query('DELETE FROM ' + q(MYSQL_STATE_META) + ' WHERE id = ?', [pending]);
    throw new Error('Another import has written state to this target. Use a new, empty database.');
  }
  if (deferred.size) {
    for (const def of STATE_COLLECTIONS) await pool.query(entityTableDdl(def, deferred.has(def.key)));
  } else {
    await ensureStateSchema(pool);
  }

  return async () => {
    for (const def of STATE_COLLECTIONS) {
      if (!deferred.has(def.key)) continue;
      const { recordId, generated, secondaryIndexes } = entityTableDefinitions(def);
      const addColumn = (line: string, after: string) => 'ADD COLUMN ' + line.trim().slice(0, -1) + ' AFTER ' + after;
      const columns = [addColumn(recordId, q('hotel_id'))];
      let previous = q('data');
      for (const line of generated) {
        columns.push(addColumn(line, previous));
        previous = line.trim().split(' ', 1)[0];
      }
      const indexes = secondaryIndexes.map((line) => 'ADD ' + line.trim().slice(0, -1));
      await pool.query('ALTER TABLE ' + q(def.collection) + ' ' + [...columns, ...indexes].join(', '));
    }
    await pool.query('DELETE FROM ' + q(MYSQL_STATE_META) + ' WHERE id = ?', [pending]);
  };
}

export function resetSchemaCache() {
  ensured = new WeakSet();
}
