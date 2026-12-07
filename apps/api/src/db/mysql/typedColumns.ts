/**
 * Shared MySQL 8.4 typed STORED generated column and index definitions + idempotent in-place schema upgrader.
 *
 * Used by both `pms_*` state entity tables (`schema.ts`, JSON column `data`) and `doc_*` side-collection
 * tables (`docCollection.ts`, JSON column `doc`) so existing Phase 1 databases upgrade cleanly in place without
 * rewriting rows or risking strict-mode conversion errors on legacy/malformed strings.
 */
import type { Pool } from './pool';
import { q } from './pool';

type AnyRec = Record<string, any>;

export type TypedColKind = 'varchar' | 'date' | 'datetime' | 'decimal' | 'bool' | 'sortText';

export interface TypedColumnSpec {
  name: string;
  kind: TypedColKind;
  /** Primary JSON field plus optional fallback aliases (checked in order with COALESCE). */
  paths: string[];
  length?: number;
}

export interface TypedIndexSpec {
  name: string;
  columns: string[];
}

export interface TypedTableExt {
  columns: TypedColumnSpec[];
  indexes: TypedIndexSpec[];
}

function jsonPath(field: string): string {
  return '$' + field.split('.').map((p) => '.' + JSON.stringify(p)).join('');
}

/** Deterministic extraction of scalar text from a JSON field (handles STRING, numeric scalar, or `{$date}` wrapper). */
function singlePathTextExpr(jsonCol: string, field: string, maxLen = 255): string {
  const p = jsonPath(field);
  const ext = `JSON_EXTRACT(${q(jsonCol)}, '${p}')`;
  const dateInner = `JSON_EXTRACT(${q(jsonCol)}, '${p}."$date"')`;
  return (
    `(CASE JSON_TYPE(${ext})` +
    ` WHEN 'STRING' THEN LEFT(NULLIF(TRIM(JSON_UNQUOTE(${ext})), ''), ${maxLen})` +
    ` WHEN 'OBJECT' THEN CASE WHEN JSON_TYPE(${dateInner}) = 'STRING' THEN LEFT(NULLIF(TRIM(JSON_UNQUOTE(${dateInner})), ''), ${maxLen}) ELSE NULL END` +
    ` WHEN 'INTEGER' THEN LEFT(JSON_UNQUOTE(${ext}), ${maxLen})` +
    ` WHEN 'DOUBLE' THEN LEFT(JSON_UNQUOTE(${ext}), ${maxLen})` +
    ` WHEN 'DECIMAL' THEN LEFT(JSON_UNQUOTE(${ext}), ${maxLen})` +
    ` ELSE NULL END)`
  );
}

/** Deterministic extraction of clean numeric string candidate for DECIMAL(12,2) conversion. */
function singlePathNumberExpr(jsonCol: string, field: string): string {
  const p = jsonPath(field);
  const ext = `JSON_EXTRACT(${q(jsonCol)}, '${p}')`;
  const unq = `TRIM(JSON_UNQUOTE(${ext}))`;
  return (
    `(CASE` +
    ` WHEN JSON_TYPE(${ext}) IN ('INTEGER', 'DOUBLE', 'DECIMAL') AND ${unq} REGEXP '^-?[0-9]{1,10}(\\.[0-9]+)?$' THEN CAST(${ext} AS DECIMAL(12,2))` +
    ` WHEN JSON_TYPE(${ext}) = 'STRING' AND ${unq} REGEXP '^-?[0-9]{1,10}(\\.[0-9]+)?$' THEN CAST(${unq} AS DECIMAL(12,2))` +
    ` ELSE NULL END)`
  );
}

/** Deterministic extraction of boolean flag (true/1 -> 1, false/0 -> 0, missing -> NULL). */
function singlePathBoolExpr(jsonCol: string, field: string): string {
  const p = jsonPath(field);
  const ext = `JSON_EXTRACT(${q(jsonCol)}, '${p}')`;
  return (
    `(CASE` +
    ` WHEN ${ext} = TRUE THEN 1` +
    ` WHEN ${ext} = FALSE THEN 0` +
    ` WHEN JSON_TYPE(${ext}) = 'INTEGER' AND JSON_UNQUOTE(${ext}) IN ('1', '0') THEN CAST(JSON_UNQUOTE(${ext}) AS UNSIGNED)` +
    ` WHEN JSON_TYPE(${ext}) = 'STRING' AND LOWER(TRIM(JSON_UNQUOTE(${ext}))) IN ('true', '1') THEN 1` +
    ` WHEN JSON_TYPE(${ext}) = 'STRING' AND LOWER(TRIM(JSON_UNQUOTE(${ext}))) IN ('false', '0') THEN 0` +
    ` ELSE NULL END)`
  );
}

function coalesceTextExpr(jsonCol: string, paths: string[], maxLen = 255): string {
  const parts = paths.map((p) => singlePathTextExpr(jsonCol, p, maxLen));
  return parts.length === 1 ? parts[0] : `COALESCE(${parts.join(', ')})`;
}

/**
 * Valid Gregorian YYYY-MM-DD condition on a text expression `t` (prevents MySQL 8.4 strict mode
 * ER_TRUNCATED_WRONG_VALUE on invalid strings like '2026-02-31', 'TBD', '0000-00-00', or '').
 */
function isValidYmdPrefix(t: string): string {
  const yr = `CAST(LEFT(${t}, 4) AS UNSIGNED)`;
  return (
    `(${t} REGEXP '^([0-9]{4}-((0[13578]|1[02])-(0[1-9]|[12][0-9]|3[01])|(0[469]|11)-(0[1-9]|[12][0-9]|30)|02-(0[1-9]|1[0-9]|2[0-8])))($|[T ])'` +
    ` OR (${t} REGEXP '^[0-9]{4}-02-29($|[T ])' AND ${yr} > 0 AND ((MOD(${yr}, 4) = 0 AND MOD(${yr}, 100) <> 0) OR MOD(${yr}, 400) = 0)))`
  );
}

/**
 * Exact text sort key of one JSON field: the string value, or the string inside a `{$date}` wrapper, else ''.
 * Same value and collation (utf8mb4_bin) as the expression the audit-log query sorts by, so an index on it returns
 * rows in the same order. NULL when the key is longer than `maxLen`, so callers can detect that and fall back.
 */
export function exactSortTextExpr(jsonCol: string, field: string): string {
  const p = jsonPath(field);
  const ext = `JSON_EXTRACT(${q(jsonCol)}, '${p}')`;
  const dateInner = `JSON_EXTRACT(${q(jsonCol)}, '${p}."$date"')`;
  return (
    `COALESCE((CASE JSON_TYPE(${ext})` +
    ` WHEN 'STRING' THEN JSON_UNQUOTE(${ext})` +
    ` WHEN 'OBJECT' THEN CASE WHEN JSON_TYPE(${dateInner}) = 'STRING' THEN JSON_UNQUOTE(${dateInner}) ELSE NULL END` +
    ` ELSE NULL END), '')`
  );
}

export function typedColumnSqlDef(jsonCol: string, spec: TypedColumnSpec): string {
  if (spec.kind === 'sortText') {
    // VIRTUAL: adding it to an existing table is instant; only its index stores values (built online).
    const len = spec.length ?? 255;
    const k = exactSortTextExpr(jsonCol, spec.paths[0]);
    return (
      `${q(spec.name)} VARCHAR(${len}) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin GENERATED ALWAYS AS ` +
      `(CASE WHEN CHAR_LENGTH(${k}) <= ${len} THEN CAST(${k} AS CHAR(${len})) ELSE NULL END) VIRTUAL`
    );
  }
  if (spec.kind === 'varchar') {
    const len = spec.length ?? 191;
    const expr = coalesceTextExpr(jsonCol, spec.paths, len);
    return `${q(spec.name)} VARCHAR(${len}) GENERATED ALWAYS AS (CAST(${expr} AS CHAR(${len}))) STORED`;
  }
  if (spec.kind === 'date') {
    const t = coalesceTextExpr(jsonCol, spec.paths, 40);
    return `${q(spec.name)} DATE GENERATED ALWAYS AS (CASE WHEN ${isValidYmdPrefix(t)} THEN CAST(LEFT(${t}, 10) AS DATE) ELSE NULL END) STORED`;
  }
  if (spec.kind === 'datetime') {
    const t = coalesceTextExpr(jsonCol, spec.paths, 40);
    const ymdOk = isValidYmdPrefix(t);
    const hasHms = `${t} REGEXP '^.{10}[T ]([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\\.[0-9]+)?(Z|[+-].*)?$'`;
    const hasHm = `${t} REGEXP '^.{10}[T ]([01][0-9]|2[0-3]):[0-5][0-9]$'`;
    const onlyDate = `${t} REGEXP '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`;
    const hmsFrac = `RPAD(SUBSTR(SUBSTRING_INDEX(SUBSTRING_INDEX(SUBSTR(${t}, 21), 'Z', 1), '+', 1), 1, 3), 3, '0')`;
    const dtHms =
      `CASE WHEN SUBSTR(${t}, 20, 1) = '.' AND SUBSTR(${t}, 21, 1) REGEXP '[0-9]'` +
      ` THEN CAST(CONCAT(REPLACE(LEFT(${t}, 19), 'T', ' '), '.', ${hmsFrac}) AS DATETIME(3))` +
      ` ELSE CAST(REPLACE(LEFT(${t}, 19), 'T', ' ') AS DATETIME(3)) END`;
    return (
      `${q(spec.name)} DATETIME(3) GENERATED ALWAYS AS (` +
      `CASE WHEN NOT ${ymdOk} THEN NULL` +
      ` WHEN ${hasHms} THEN ${dtHms}` +
      ` WHEN ${hasHm} THEN CAST(CONCAT(REPLACE(LEFT(${t}, 16), 'T', ' '), ':00') AS DATETIME(3))` +
      ` WHEN ${onlyDate} THEN CAST(CONCAT(${t}, ' 00:00:00') AS DATETIME(3))` +
      ` ELSE NULL END) STORED`
    );
  }
  if (spec.kind === 'decimal') {
    const parts = spec.paths.map((p) => singlePathNumberExpr(jsonCol, p));
    const expr = parts.length === 1 ? parts[0] : `COALESCE(${parts.join(', ')})`;
    return `${q(spec.name)} DECIMAL(12,2) GENERATED ALWAYS AS (${expr}) STORED`;
  }
  const parts = spec.paths.map((p) => singlePathBoolExpr(jsonCol, p));
  const expr = parts.length === 1 ? parts[0] : `COALESCE(${parts.join(', ')})`;
  return `${q(spec.name)} TINYINT(1) GENERATED ALWAYS AS (${expr}) STORED`;
}

export function typedIndexSqlDef(spec: TypedIndexSpec): string {
  return `KEY ${q(spec.name)} (${spec.columns.map(q).join(', ')})`;
}

/**
 * Idempotent in-place schema upgrade for existing databases:
 * reads existing columns & indexes from information_schema in 2 queries and runs
 * `ALTER TABLE ... ADD COLUMN / ADD INDEX` only for missing entries.
 */
export async function upgradeTypedTablesInPlace(
  pool: Pool,
  entries: Array<{ table: string; jsonCol: string; ext: TypedTableExt }>
): Promise<void> {
  if (entries.length === 0) return;
  const tableNames = Array.from(new Set(entries.map((e) => e.table)));
  const placeholders = tableNames.map(() => '?').join(', ');

  const [tableRows] = await pool.query(
    `SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})`,
    tableNames
  );
  const existingTables = new Set((tableRows as AnyRec[]).map((r) => String(r.t)));
  const presentEntries = entries.filter((e) => existingTables.has(e.table));
  if (presentEntries.length === 0) return;

  const presentNames = presentEntries.map((e) => e.table);
  const ph = presentNames.map(() => '?').join(', ');
  const [[colRows], [idxRows]] = await Promise.all([
    pool.query(
      `SELECT TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${ph})`,
      presentNames
    ),
    pool.query(
      `SELECT TABLE_NAME AS t, INDEX_NAME AS i FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${ph})`,
      presentNames
    ),
  ]);

  const colsByTable = new Map<string, Set<string>>();
  for (const r of colRows as AnyRec[]) {
    const t = String(r.t);
    if (!colsByTable.has(t)) colsByTable.set(t, new Set());
    colsByTable.get(t)!.add(String(r.c));
  }
  const idxByTable = new Map<string, Set<string>>();
  for (const r of idxRows as AnyRec[]) {
    const t = String(r.t);
    if (!idxByTable.has(t)) idxByTable.set(t, new Set());
    idxByTable.get(t)!.add(String(r.i));
  }

  for (const { table, jsonCol, ext } of presentEntries) {
    const haveCols = colsByTable.get(table) || new Set<string>();
    const haveIdxs = idxByTable.get(table) || new Set<string>();
    const adds: string[] = [];
    for (const c of ext.columns) {
      if (!haveCols.has(c.name)) {
        adds.push(`ADD COLUMN ${typedColumnSqlDef(jsonCol, c)}`);
      }
    }
    for (const i of ext.indexes) {
      if (!haveIdxs.has(i.name)) {
        adds.push(`ADD ${typedIndexSqlDef(i)}`);
      }
    }
    if (adds.length > 0) {
      await pool.query(`ALTER TABLE ${q(table)} ${adds.join(', ')}`);
    }
  }
}

/** Side-collection (`doc_*`) typed columns + indexes (payment_ledger, audit_logs, custom_guests). */
export const DOC_TABLE_TYPED_EXTENSIONS: Record<string, TypedTableExt> = {
  payment_ledger: {
    columns: [
      { name: 'payment_id', kind: 'varchar', paths: ['paymentId'], length: 128 },
      { name: 'stay_key', kind: 'varchar', paths: ['stayKey'], length: 191 },
      { name: 'booking_id', kind: 'varchar', paths: ['bookingId'], length: 191 },
      { name: 'checkin_id', kind: 'varchar', paths: ['checkinId'], length: 191 },
      { name: 'invoice_id', kind: 'varchar', paths: ['invoiceId'], length: 191 },
      { name: 'entry_type', kind: 'varchar', paths: ['entryType'], length: 64 },
      { name: 'direction', kind: 'varchar', paths: ['direction'], length: 16 },
      { name: 'mode_bucket', kind: 'varchar', paths: ['modeBucket'], length: 32 },
      { name: 'payment_date', kind: 'date', paths: ['date', 'createdAt'] },
      { name: 'amount', kind: 'decimal', paths: ['amount'] },
      { name: 'signed_amount', kind: 'decimal', paths: ['signedAmount'] },
    ],
    indexes: [
      { name: 'idx_hotel_payment_date', columns: ['hotel_id', 'payment_date'] },
      { name: 'idx_hotel_booking_id', columns: ['hotel_id', 'booking_id'] },
      { name: 'idx_hotel_checkin_id', columns: ['hotel_id', 'checkin_id'] },
      { name: 'idx_hotel_entry_type', columns: ['hotel_id', 'entry_type'] },
    ],
  },
  audit_logs: {
    columns: [
      { name: 'log_id', kind: 'varchar', paths: ['id'], length: 128 },
      { name: 'action_text', kind: 'varchar', paths: ['action'], length: 191 },
      { name: 'performed_by', kind: 'varchar', paths: ['performedBy', 'user'], length: 191 },
      { name: 'actor_role', kind: 'varchar', paths: ['actorRole', 'role'], length: 64 },
      { name: 'actor_username', kind: 'varchar', paths: ['actorUsername'], length: 128 },
      { name: 'entity_type', kind: 'varchar', paths: ['entityType'], length: 64 },
      { name: 'entity_id', kind: 'varchar', paths: ['entityId'], length: 191 },
      { name: 'log_datetime', kind: 'datetime', paths: ['dateTime', 'timestamp', 'persistedAt', 'createdAt'] },
      { name: 'log_date', kind: 'date', paths: ['dateTime', 'timestamp', 'persistedAt', 'createdAt'] },
      // Exact sort key of the "newest first" list (dateTime), so the latest N logs come from an index
      { name: 'log_sort_dt', kind: 'sortText', paths: ['dateTime'], length: 255 },
      // Exact requestId (VIRTUAL, so adding it to a big table is instant), for the duplicate check of POST /api/audit-logs
      { name: 'log_request_id', kind: 'sortText', paths: ['requestId'], length: 128 },
    ],
    indexes: [
      { name: 'idx_log_sort_dt', columns: ['log_sort_dt', 'seq'] },
      { name: 'idx_hotel_log_sort_dt', columns: ['hotel_id', 'log_sort_dt', 'seq'] },
      { name: 'idx_hotel_log_request_id', columns: ['hotel_id', 'log_request_id'] },
      { name: 'idx_hotel_log_datetime', columns: ['hotel_id', 'log_datetime'] },
      { name: 'idx_hotel_log_date', columns: ['hotel_id', 'log_date'] },
      { name: 'idx_hotel_action_text', columns: ['hotel_id', 'action_text'] },
      { name: 'idx_hotel_performed_by', columns: ['hotel_id', 'performed_by'] },
    ],
  },
  custom_guests: {
    columns: [
      { name: 'guest_id', kind: 'varchar', paths: ['id'], length: 128 },
      { name: 'guest_name', kind: 'varchar', paths: ['name'], length: 191 },
      { name: 'mobile', kind: 'varchar', paths: ['mobile'], length: 32 },
      { name: 'deleted_at', kind: 'varchar', paths: ['deletedAt'], length: 40 },
    ],
    indexes: [
      { name: 'idx_hotel_guest_live_name', columns: ['hotel_id', 'deleted_at', 'guest_name'] },
      { name: 'idx_hotel_guest_mobile', columns: ['hotel_id', 'mobile'] },
    ],
  },
};
