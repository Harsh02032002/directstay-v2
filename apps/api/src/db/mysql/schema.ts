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

export function entityTableDdl(def: StateCollectionDef): string {
  const t = def.collection;
  const fields = lookupFields(def);
  const generated = fields.map((f) => `  ${q(lookupColumn(f))} VARCHAR(191) GENERATED ALWAYS AS ${jsonText('data', f, 191)} STORED,`);
  const indexes = fields.map((f) => `  KEY ${q(`hotel_${lookupColumn(f)}`.slice(0, 64))} (\`hotel_id\`, ${q(lookupColumn(f))}),`);
  return [
    `CREATE TABLE IF NOT EXISTS ${q(t)} (`,
    '  `pk` VARCHAR(512) NOT NULL,',
    '  `hotel_id` VARCHAR(191) NULL,',
    `  \`record_id\` VARCHAR(255) GENERATED ALWAYS AS ${jsonText('data', 'id', 255)} STORED,`,
    '  `sort_order` DOUBLE NOT NULL,',
    '  `data` LONGTEXT NOT NULL,',
    ...generated,
    '  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),',
    '  PRIMARY KEY (`pk`),',
    '  KEY `hotel_order` (`hotel_id`, `sort_order`),',
    '  KEY `hotel_record` (`hotel_id`, `record_id`),',
    '  KEY `sort_order` (`sort_order`),',
    ...indexes,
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
  return [...baseTablesDdl(), ...STATE_COLLECTIONS.map(entityTableDdl)];
}

let ensured: WeakSet<Pool> = new WeakSet();

/** Creates missing tables (idempotent, never drops or alters existing ones). */
export async function ensureStateSchema(pool: Pool): Promise<void> {
  if (ensured.has(pool)) return;
  for (const ddl of stateSchemaDdl()) await pool.query(ddl);
  ensured.add(pool);
}

export function resetSchemaCache() {
  ensured = new WeakSet();
}
