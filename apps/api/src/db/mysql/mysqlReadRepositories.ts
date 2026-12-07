/**
 * Direct MySQL SQL read & paginated query repositories (Phase 2 Step 3).
 *
 * Used only when `stateStorageMode() === 'mysql'` (detected safely via `mysqlPoolFromDb(db)`).
 * Queries InnoDB tables with `WHERE hotel_id = ?`, Step 1 typed STORED columns, and SQL
 * `LIMIT/OFFSET` pagination without loading FULL_PMS_BACKUP or scanning all hotels' records.
 */
import type { Pool } from './pool';
import { q } from './pool';
import { fromDocJson } from './ejson';
import { collectionDefForKey, STATE_META_ID } from '../collections';
import { MYSQL_STATE_META } from './schema';

type AnyRec = Record<string, any>;

export function mysqlPoolFromDb(db: unknown): Pool | null {
  if (!db || typeof db !== 'object') return null;
  const candidate = db as AnyRec;
  if (candidate.isMySqlDocDb === true && candidate.pool && typeof candidate.pool.query === 'function') {
    return candidate.pool as Pool;
  }
  return null;
}

function escapeLike(raw: string): string {
  return raw.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

function isNoTableError(err: any): boolean {
  return err?.code === 'ER_NO_SUCH_TABLE' || err?.errno === 1146;
}

function isUnknownColumnError(err: any): boolean {
  return err?.code === 'ER_BAD_FIELD_ERROR' || err?.errno === 1054;
}

function hotelOrDefaultWhere(col: string, hotelId: string): { clause: string; args: string[] } {
  if (hotelId === 'hotel-1') {
    return { clause: `(${col} = ? OR ${col} IS NULL OR ${col} = '')`, args: [hotelId] };
  }
  return { clause: `${col} = ?`, args: [hotelId] };
}

function hotelOrEmptyWhere(col: string, hotelId: string): { clause: string; args: string[] } {
  return { clause: `(${col} = ? OR ${col} IS NULL OR ${col} = '')`, args: [hotelId] };
}

function jsonText(jsonCol: string, field: string): string {
  const path = '$.' + JSON.stringify(field);
  return `COALESCE(CASE JSON_TYPE(JSON_EXTRACT(${q(jsonCol)}, '${path}')) WHEN 'NULL' THEN '' WHEN 'OBJECT' THEN '' WHEN 'ARRAY' THEN '' ELSE JSON_UNQUOTE(JSON_EXTRACT(${q(jsonCol)}, '${path}')) END, '')`;
}

export interface BookingsPageQueryParams {
  hotelId: string;
  page: number;
  limit: number;
  tab: string;
  search: string;
  selectedDate: string;
}

export interface BookingsPageResult {
  items: AnyRec[];
  total: number;
  counts: {
    today: number;
    upcoming: number;
    checkin: number;
    checkout: number;
    all: number;
  };
}

/** Direct SQL query + counts + LIMIT/OFFSET pagination for `GET /api/bookings`. */
export async function queryBookingsPageSql(
  pool: Pool,
  params: BookingsPageQueryParams
): Promise<BookingsPageResult> {
  const { hotelId, page, limit, tab, search, selectedDate } = params;
  const hWhere = hotelOrEmptyWhere('hotel_id', hotelId);

  const upcomingCond = `COALESCE(is_checked_in, 0) = 0 AND status = 'Confirmed'`;
  const checkinCond = `COALESCE(is_checked_in, 0) = 1 AND COALESCE(is_checked_out, 0) = 0`;
  const checkoutCond = `(COALESCE(is_checked_out, 0) = 1 OR (check_out_date IS NOT NULL AND check_out_date = ?) OR ${jsonText('data', 'checkOutDate')} = ?)`;

  const [countRows] = await pool.query(
    `SELECT
       COUNT(*) AS totalAll,
       SUM(CASE WHEN ${upcomingCond} THEN 1 ELSE 0 END) AS upcomingCnt,
       SUM(CASE WHEN ${checkinCond} THEN 1 ELSE 0 END) AS checkinCnt,
       SUM(CASE WHEN ${checkoutCond} THEN 1 ELSE 0 END) AS checkoutCnt
     FROM pms_bookings
     WHERE ${hWhere.clause}`,
    [selectedDate, selectedDate, ...hWhere.args]
  );
  const cRow = (countRows as AnyRec[])[0] || {};
  const allCnt = Number(cRow.totalAll || 0);
  const counts = {
    today: allCnt,
    upcoming: Number(cRow.upcomingCnt || 0),
    checkin: Number(cRow.checkinCnt || 0),
    checkout: Number(cRow.checkoutCnt || 0),
    all: allCnt,
  };

  const whereParts: string[] = [hWhere.clause];
  const whereArgs: any[] = [...hWhere.args];

  if (tab === 'upcoming') {
    whereParts.push(upcomingCond);
  } else if (tab === 'checkin' || tab === 'inhouse') {
    whereParts.push(checkinCond);
  } else if (tab === 'checkout' || tab === 'departures') {
    whereParts.push(checkoutCond);
    whereArgs.push(selectedDate, selectedDate);
  }

  const cleanSearch = search.trim().toLowerCase();
  if (cleanSearch) {
    const pat = `%${escapeLike(cleanSearch)}%`;
    whereParts.push(
      `(` +
        `LOWER(${jsonText('data', 'customerName')}) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(COALESCE(booking_no, '')) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(COALESCE(mobile, '')) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(COALESCE(room_number, '')) LIKE ? ESCAPE '\\\\'` +
        ` OR (JSON_TYPE(JSON_EXTRACT(data, '$.roomNumbers')) = 'ARRAY' AND EXISTS (` +
          `SELECT 1 FROM JSON_TABLE(JSON_EXTRACT(data, '$.roomNumbers'), '$[*]' COLUMNS (rn VARCHAR(128) PATH '$')) jt ` +
          `WHERE LOWER(COALESCE(jt.rn, '')) LIKE ? ESCAPE '\\\\'` +
        `))` +
      `)`
    );
    whereArgs.push(pat, pat, pat, pat, pat);
  }

  const whereSql = whereParts.join(' AND ');
  const offset = (page - 1) * limit;
  const [[totRow], [dataRows]] = (await Promise.all([
    pool.query(`SELECT COUNT(*) AS n FROM pms_bookings WHERE ${whereSql}`, whereArgs),
    pool.query(
      `SELECT data FROM pms_bookings WHERE ${whereSql} ORDER BY sort_order, pk LIMIT ? OFFSET ?`,
      [...whereArgs, limit, offset]
    ),
  ])) as [[AnyRec[], any], [AnyRec[], any]];

  return {
    items: (dataRows as AnyRec[]).map((r) => fromDocJson<AnyRec>(r.data)),
    total: Number((totRow as AnyRec[])[0]?.n || 0),
    counts,
  };
}

export interface AuditLogSqlQuery {
  hotelId?: string;
  limit?: number;
  skip?: number;
  before?: string;
  from?: string;
  to?: string;
  search?: string;
  action?: string;
  performedBy?: string;
}

/**
 * Direct SQL query + filters + pagination on `doc_audit_logs` (moves hotelId, before/from/to,
 * action, performedBy, and text search completely into MySQL SQL).
 */
export async function queryAuditLogsSql(
  pool: Pool,
  query: AuditLogSqlQuery,
  opts: { withTotal?: boolean } = {}
): Promise<{ logs: AnyRec[]; total: number }> {
  const withTotal = opts.withTotal !== false;
  const limit = Math.max(1, Math.min(500, Number(query.limit) || 100));
  const skip = Math.max(0, Number(query.skip) || 0);
  const where: string[] = [];
  const args: any[] = [];

  if (query.hotelId) {
    where.push('hotel_id = ?');
    args.push(query.hotelId);
  }

  const dtExpr =
    `CASE JSON_TYPE(JSON_EXTRACT(doc, '$.dateTime'))` +
    ` WHEN 'STRING' THEN JSON_UNQUOTE(JSON_EXTRACT(doc, '$.dateTime'))` +
    ` WHEN 'OBJECT' THEN CASE WHEN JSON_TYPE(JSON_EXTRACT(doc, '$.dateTime."$date"')) = 'STRING' THEN JSON_UNQUOTE(JSON_EXTRACT(doc, '$.dateTime."$date"')) ELSE NULL END` +
    ` ELSE NULL END`;
  if (query.before) {
    const b = String(query.before);
    where.push(`(${dtExpr}) IS NOT NULL AND (${dtExpr}) < ?`);
    args.push(b);
  }
  if (query.from) {
    const f = String(query.from);
    where.push(`(${dtExpr}) IS NOT NULL AND (${dtExpr}) >= ?`);
    args.push(f);
    if (/^\d{4}-\d{2}-\d{2}/.test(f)) {
      where.push(`(log_date IS NULL OR log_date >= ?)`);
      args.push(f.slice(0, 10));
    }
  }
  if (query.to) {
    const tRaw = String(query.to);
    const tBound = tRaw.length <= 10 ? `${tRaw}T23:59:59.999Z` : tRaw;
    where.push(`(${dtExpr}) IS NOT NULL AND (${dtExpr}) <= ?`);
    args.push(tBound);
    if (/^\d{4}-\d{2}-\d{2}/.test(tRaw)) {
      where.push(`(log_date IS NULL OR log_date <= ?)`);
      args.push(tRaw.slice(0, 10));
    }
  }

  const search = String(query.search || '').trim();
  if (search) {
    const pat = `%${escapeLike(search.toLowerCase())}%`;
    where.push(
      `(` +
        `LOWER(COALESCE(action_text, '')) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(${jsonText('doc', 'details')}) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(${jsonText('doc', 'performedBy')}) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(COALESCE(log_id, '')) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(${jsonText('doc', 'dateTime')}) LIKE ? ESCAPE '\\\\'` +
      `)`
    );
    args.push(pat, pat, pat, pat, pat);
  }

  const action = String(query.action || '').trim();
  if (action && action.toLowerCase() !== 'all') {
    const pat = `%${escapeLike(action.toLowerCase())}%`;
    where.push(`LOWER(COALESCE(action_text, '')) LIKE ? ESCAPE '\\\\'`);
    args.push(pat);
  }

  const performer = String(query.performedBy || '').trim();
  if (performer && performer.toLowerCase() !== 'all') {
    const pat = `%${escapeLike(performer.toLowerCase())}%`;
    where.push(
      `(` +
        `LOWER(${jsonText('doc', 'performedBy')}) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(COALESCE(actor_role, '')) LIKE ? ESCAPE '\\\\'` +
        ` OR LOWER(COALESCE(actor_username, '')) LIKE ? ESCAPE '\\\\'` +
      `)`
    );
    args.push(pat, pat, pat);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const sortExpr = `COALESCE((${dtExpr}), '')`;
  const toLog = (r: AnyRec) => {
    const d = fromDocJson<AnyRec>(r.doc);
    delete d._id;
    return d;
  };
  const countQuery = (): Promise<any> =>
    withTotal ? pool.query(`SELECT COUNT(*) AS n FROM doc_audit_logs ${whereSql}`, args) : Promise.resolve([[{ n: -1 }]]);

  // "Latest N" (only a hotel filter, e.g. the state screen): read N rows from the log_sort_dt index instead of
  // sorting the whole table. log_sort_dt holds exactly `sortExpr` (same value and collation), so the order is
  // identical; it is NULL only for keys over 255 characters, and then (or before the column exists) the full
  // sort below runs.
  if (where.length === (query.hotelId ? 1 : 0)) {
    try {
      const [[cntRows], [docRows], [overflowRows]] = (await Promise.all([
        countQuery(),
        pool.query(`SELECT doc FROM doc_audit_logs ${whereSql} ORDER BY log_sort_dt DESC, seq DESC LIMIT ? OFFSET ?`, [
          ...args,
          limit,
          skip,
        ]),
        pool.query('SELECT 1 AS x FROM doc_audit_logs WHERE log_sort_dt IS NULL LIMIT 1'),
      ])) as [[AnyRec[], any], [AnyRec[], any], [AnyRec[], any]];
      if ((overflowRows as AnyRec[]).length === 0) {
        return { logs: (docRows as AnyRec[]).map(toLog), total: Number((cntRows as AnyRec[])[0]?.n || 0) };
      }
    } catch (err) {
      if (isNoTableError(err)) return { logs: [], total: 0 };
      if (!isUnknownColumnError(err)) throw err;
    }
  }

  try {
    const [[cntRows], [docRows]] = (await Promise.all([
      countQuery(),
      pool.query(
        `SELECT doc FROM doc_audit_logs ${whereSql} ORDER BY ${sortExpr} DESC, seq DESC LIMIT ? OFFSET ?`,
        [...args, limit, skip]
      ),
    ])) as [[AnyRec[], any], [AnyRec[], any]];

    return {
      logs: (docRows as AnyRec[]).map(toLog),
      total: Number((cntRows as AnyRec[])[0]?.n || 0),
    };
  } catch (err) {
    if (isNoTableError(err)) return { logs: [], total: 0 };
    throw err;
  }
}

/** Longest requestId the indexed `log_request_id` column holds (longer ones are NULL there). */
export const AUDIT_REQUEST_ID_INDEX_MAX = 128;

/**
 * Same rows as the MongoDB-style filter
 *   { hotelId, $or: [{ dateTime: { $gte: sinceIso } }, { requestId: { $in: requestIds } }] }  (limit 500)
 * used by the duplicate check of POST /api/audit-logs, but read through the (hotel_id, log_sort_dt) and
 * (hotel_id, log_request_id) indexes instead of scanning every audit log of the hotel. Like the filter, the
 * dateTime branch only matches string values and the requestId branch only exact string matches.
 * Returns null when the indexed columns are missing (older schema) or a requestId is too long for the index,
 * so the caller falls back to the generic query.
 */
export async function findRecentAuditLogsForDedupeSql(
  pool: Pool,
  params: { hotelId: string; requestIds: string[]; sinceIso: string }
): Promise<AnyRec[] | null> {
  const reqIds = [...new Set(params.requestIds.filter((r) => typeof r === 'string' && r))];
  if (reqIds.some((r) => r.length > AUDIT_REQUEST_ID_INDEX_MAX)) return null;
  // The indexed columns use utf8mb4_bin, which ignores trailing spaces ("PAD SPACE"); the CAST(... AS BINARY)
  // re-check keeps the exact byte comparison of the generic filter while the index narrows the rows.
  const dtText = `JSON_UNQUOTE(JSON_EXTRACT(doc, '$.dateTime'))`;
  const reqText = `JSON_UNQUOTE(JSON_EXTRACT(doc, '$.requestId'))`;
  const parts: string[] = [
    `(SELECT seq, doc FROM doc_audit_logs WHERE hotel_id = ? AND log_sort_dt >= ?` +
      ` AND JSON_TYPE(JSON_EXTRACT(doc, '$.dateTime')) = 'STRING' AND CAST(${dtText} AS BINARY) >= CAST(? AS BINARY))`,
  ];
  const args: any[] = [params.hotelId, params.sinceIso, params.sinceIso];
  if (reqIds.length > 0) {
    const ph = reqIds.map(() => '?').join(', ');
    const binPh = reqIds.map(() => 'CAST(? AS BINARY)').join(', ');
    parts.push(
      `(SELECT seq, doc FROM doc_audit_logs WHERE hotel_id = ? AND log_request_id IN (${ph})` +
        ` AND JSON_TYPE(JSON_EXTRACT(doc, '$.requestId')) = 'STRING' AND CAST(${reqText} AS BINARY) IN (${binPh}))`
    );
    args.push(params.hotelId, ...reqIds, ...reqIds);
  }
  try {
    const [rows] = await pool.query(`${parts.join(' UNION ')} ORDER BY seq LIMIT 500`, args);
    return (rows as AnyRec[]).map((r) => {
      const d = fromDocJson<AnyRec>(r.doc);
      delete d._id;
      return d;
    });
  } catch (err) {
    if (isNoTableError(err)) return [];
    if (isUnknownColumnError(err)) return null;
    throw err;
  }
}

export interface GuestsPageSqlQuery {
  skip: number;
  limit: number;
  q: string | null;
  sort: Record<string, 1 | -1>;
}

/** Direct SQL paginated guest query (strips ID images via JSON_REMOVE inside SQL). */
export async function queryGuestsPageSql(
  pool: Pool,
  hotelId: string,
  query: GuestsPageSqlQuery
): Promise<{ rows: AnyRec[]; total: number }> {
  const where: string[] = ['hotel_id = ?', 'deleted_at IS NULL'];
  const args: any[] = [hotelId];

  if (query.q) {
    const rawQ = query.q;
    const digits = rawQ.replace(/\D/g, '');
    if (digits.length >= 3 && digits.length === rawQ.replace(/[\s+()-]/g, '').length) {
      where.push(`COALESCE(mobile, '') LIKE ? ESCAPE '\\\\'`);
      args.push(`%${escapeLike(digits)}%`);
    } else {
      const prefix = `${escapeLike(rawQ.toLowerCase())}%`;
      where.push(
        `(` +
          `LOWER(COALESCE(guest_name, '')) LIKE ? ESCAPE '\\\\'` +
          ` OR LOWER(${jsonText('doc', 'companyName')}) LIKE ? ESCAPE '\\\\'` +
          ` OR LOWER(${jsonText('doc', 'email')}) LIKE ? ESCAPE '\\\\'` +
        `)`
      );
      args.push(prefix, prefix, prefix);
    }
  }

  const sortEntries = Object.entries(query.sort || {});
  const orderParts: string[] = [];
  for (const [field, dir] of sortEntries) {
    const d = dir === -1 ? 'DESC' : 'ASC';
    if (field === 'name') orderParts.push(`guest_name ${d}`);
    else if (field === 'updatedAt') orderParts.push(`${jsonText('doc', 'updatedAt')} ${d}`);
    else if (field === '_id') orderParts.push(`id_key ${d}`);
    else orderParts.push(`${jsonText('doc', field)} ${d}`);
  }
  if (!orderParts.some((p) => p.startsWith('id_key '))) orderParts.push('id_key ASC');

  const whereSql = where.join(' AND ');
  const hasPhotoExpr =
    `CASE WHEN COALESCE(` +
    `NULLIF(CASE JSON_TYPE(JSON_EXTRACT(doc, '$.idProofFileData')) WHEN 'STRING' THEN JSON_UNQUOTE(JSON_EXTRACT(doc, '$.idProofFileData')) ELSE NULL END, ''), ` +
    `NULLIF(CASE JSON_TYPE(JSON_EXTRACT(doc, '$.idProofBackFileData')) WHEN 'STRING' THEN JSON_UNQUOTE(JSON_EXTRACT(doc, '$.idProofBackFileData')) ELSE NULL END, '')` +
    `) IS NOT NULL THEN 1 ELSE 0 END`;

  try {
    const [[cntRows], [docRows]] = (await Promise.all([
      pool.query(`SELECT COUNT(*) AS n FROM doc_custom_guests WHERE ${whereSql}`, args),
      pool.query(
        `SELECT JSON_REMOVE(doc, '$.idProofFileData', '$.idProofBackFileData') AS summary_doc, ${hasPhotoExpr} AS hasIdProof ` +
          `FROM doc_custom_guests WHERE ${whereSql} ORDER BY ${orderParts.join(', ')} LIMIT ? OFFSET ?`,
        [...args, query.limit, query.skip]
      ),
    ])) as [[AnyRec[], any], [AnyRec[], any]];

    const rows = (docRows as AnyRec[]).map((r) => {
      const parsed = fromDocJson<AnyRec>(r.summary_doc);
      delete parsed._id;
      delete parsed.deletedAt;
      parsed.hasIdProof = Boolean(Number(r.hasIdProof) || parsed.hasIdProof);
      return parsed;
    });
    return { rows, total: Number((cntRows as AnyRec[])[0]?.n || 0) };
  } catch (err) {
    if (isNoTableError(err)) return { rows: [], total: 0 };
    throw err;
  }
}

/** Direct SQL list of live custom guests for `GET /api/custom-guests`. */
export async function listCustomGuestsSql(pool: Pool, hotelId: string): Promise<AnyRec[]> {
  try {
    const [rows] = await pool.query(
      `SELECT doc FROM doc_custom_guests WHERE hotel_id = ? AND deleted_at IS NULL ` +
        `ORDER BY ${jsonText('doc', 'createdAt')} DESC, ${jsonText('doc', 'updatedAt')} DESC, seq ASC`,
      [hotelId]
    );
    return (rows as AnyRec[]).map((r) => {
      const d = fromDocJson<AnyRec>(r.doc);
      delete d._id;
      return d;
    });
  } catch (err) {
    if (isNoTableError(err)) return [];
    throw err;
  }
}

/** Direct SQL query (with optional date range & LIMIT/OFFSET pagination) for `pms_invoices`. */
export async function queryInvoicesSql(
  pool: Pool,
  hotelId: string,
  opts: { fromDate?: string; toDate?: string; bookingId?: string; status?: string; page?: number; limit?: number } = {}
): Promise<{ items: AnyRec[]; total: number }> {
  const hWhere = hotelOrDefaultWhere('hotel_id', hotelId);
  const where: string[] = [hWhere.clause];
  const args: any[] = [...hWhere.args];

  if (opts.fromDate && opts.toDate) {
    where.push(`(invoice_date BETWEEN ? AND ? OR check_in_date BETWEEN ? AND ? OR check_out_date BETWEEN ? AND ?)`);
    args.push(opts.fromDate, opts.toDate, opts.fromDate, opts.toDate, opts.fromDate, opts.toDate);
  } else if (opts.fromDate) {
    where.push(`(invoice_date >= ? OR check_in_date >= ? OR check_out_date >= ?)`);
    args.push(opts.fromDate, opts.fromDate, opts.fromDate);
  } else if (opts.toDate) {
    where.push(`(invoice_date <= ? OR check_in_date <= ? OR check_out_date <= ?)`);
    args.push(opts.toDate, opts.toDate, opts.toDate);
  }
  if (opts.bookingId) {
    where.push(`booking_id = ?`);
    args.push(opts.bookingId);
  }
  if (opts.status) {
    where.push(`invoice_status = ?`);
    args.push(opts.status);
  }

  const whereSql = where.join(' AND ');
  const usePaging = opts.page !== undefined && opts.limit !== undefined;
  const page = Math.max(1, Number(opts.page || 1));
  const limit = Math.min(200, Math.max(1, Number(opts.limit || 25)));
  const offset = (page - 1) * limit;

  const [[cntRows], [docRows]] = (await Promise.all([
    usePaging ? pool.query(`SELECT COUNT(*) AS n FROM pms_invoices WHERE ${whereSql}`, args) : Promise.resolve([[{ n: -1 }], null]),
    pool.query(
      `SELECT data FROM pms_invoices WHERE ${whereSql} ORDER BY sort_order, pk` + (usePaging ? ' LIMIT ? OFFSET ?' : ''),
      usePaging ? [...args, limit, offset] : args
    ),
  ])) as [[AnyRec[], any], [AnyRec[], any]];

  const items = (docRows as AnyRec[]).map((r) => fromDocJson<AnyRec>(r.data));
  return { items, total: usePaging ? Number((cntRows as AnyRec[])[0]?.n || 0) : items.length };
}

/** Direct SQL query (with optional date range & LIMIT/OFFSET pagination) for `doc_payment_ledger`. */
export async function queryPaymentLedgerSql(
  pool: Pool,
  hotelId: string,
  opts: {
    fromDate?: string;
    toDate?: string;
    bookingId?: string;
    checkinId?: string;
    invoiceId?: string;
    stayKey?: string;
    entryType?: string;
    page?: number;
    limit?: number;
  } = {}
): Promise<{ items: AnyRec[]; total: number }> {
  const where: string[] = ['hotel_id = ?'];
  const args: any[] = [hotelId];

  if (opts.fromDate) {
    where.push('payment_date >= ?');
    args.push(opts.fromDate);
  }
  if (opts.toDate) {
    where.push('payment_date <= ?');
    args.push(opts.toDate);
  }
  if (opts.bookingId) {
    where.push('booking_id = ?');
    args.push(opts.bookingId);
  }
  if (opts.checkinId) {
    where.push('checkin_id = ?');
    args.push(opts.checkinId);
  }
  if (opts.invoiceId) {
    where.push('invoice_id = ?');
    args.push(opts.invoiceId);
  }
  if (opts.stayKey) {
    where.push('stay_key = ?');
    args.push(opts.stayKey);
  }
  if (opts.entryType) {
    where.push('entry_type = ?');
    args.push(opts.entryType);
  }

  const whereSql = where.join(' AND ');
  const usePaging = opts.page !== undefined && opts.limit !== undefined;
  const page = Math.max(1, Number(opts.page || 1));
  const limit = Math.min(200, Math.max(1, Number(opts.limit || 25)));
  const offset = (page - 1) * limit;

  try {
    const [[cntRows], [docRows]] = (await Promise.all([
      usePaging ? pool.query(`SELECT COUNT(*) AS n FROM doc_payment_ledger WHERE ${whereSql}`, args) : Promise.resolve([[{ n: -1 }], null]),
      pool.query(
        `SELECT doc FROM doc_payment_ledger WHERE ${whereSql} ORDER BY payment_date DESC, seq DESC` +
          (usePaging ? ' LIMIT ? OFFSET ?' : ''),
        usePaging ? [...args, limit, offset] : args
      ),
    ])) as [[AnyRec[], any], [AnyRec[], any]];

    const items = (docRows as AnyRec[]).map((r) => {
      const d = fromDocJson<AnyRec>(r.doc);
      delete d._id;
      return d;
    });
    return { items, total: usePaging ? Number((cntRows as AnyRec[])[0]?.n || 0) : items.length };
  } catch (err) {
    if (isNoTableError(err)) return { items: [], total: 0 };
    throw err;
  }
}

/** Direct SQL query + optional pagination for `GET /api/pms/modules/:collection`. */
export async function queryModuleCollectionSql(
  pool: Pool,
  colKey: string,
  hotelId: string,
  opts: { page?: number; limit?: number } = {}
): Promise<{ items: AnyRec[]; total: number } | null> {
  const def = collectionDefForKey(colKey);
  if (!def) return null;
  const table = def.collection;
  const hWhere = hotelOrEmptyWhere('hotel_id', hotelId);
  const usePaging = opts.page !== undefined && opts.limit !== undefined;
  const page = Math.max(1, Number(opts.page || 1));
  const limit = Math.min(100, Math.max(1, Number(opts.limit || 25)));
  const offset = (page - 1) * limit;

  const [[cntRows], [docRows]] = (await Promise.all([
    usePaging ? pool.query(`SELECT COUNT(*) AS n FROM ${q(table)} WHERE ${hWhere.clause}`, hWhere.args) : Promise.resolve([[{ n: -1 }], null]),
    pool.query(
      `SELECT data FROM ${q(table)} WHERE ${hWhere.clause} ORDER BY sort_order, pk` + (usePaging ? ' LIMIT ? OFFSET ?' : ''),
      usePaging ? [...hWhere.args, limit, offset] : hWhere.args
    ),
  ])) as [[AnyRec[], any], [AnyRec[], any]];

  const items = (docRows as AnyRec[]).map((r) => fromDocJson<AnyRec>(r.data));
  return { items, total: usePaging ? Number((cntRows as AnyRec[])[0]?.n || 0) : items.length };
}

/** Direct SQL range query for `pms_expenses` using the indexed `(hotel_id, expense_date)` column. */
export async function queryExpensesRangeSql(
  pool: Pool,
  hotelId: string,
  opts: { fromDate?: string; toDate?: string } = {}
): Promise<AnyRec[]> {
  const hWhere = hotelOrDefaultWhere('hotel_id', hotelId);
  const where: string[] = [hWhere.clause];
  const args: any[] = [...hWhere.args];
  if (opts.fromDate) {
    where.push('expense_date >= ?');
    args.push(opts.fromDate);
  }
  if (opts.toDate) {
    where.push('expense_date <= ?');
    args.push(opts.toDate);
  }
  const [rows] = await pool.query(
    `SELECT data FROM pms_expenses WHERE ${where.join(' AND ')} ORDER BY sort_order, pk`,
    args
  );
  return (rows as AnyRec[]).map((r) => fromDocJson<AnyRec>(r.data));
}

async function loadTableForHotel(pool: Pool, stateKey: string, hotelId: string): Promise<AnyRec[]> {
  const def = collectionDefForKey(stateKey);
  if (!def) return [];
  const hWhere = hotelOrDefaultWhere('hotel_id', hotelId);
  const [rows] = await pool.query(
    `SELECT data FROM ${q(def.collection)} WHERE ${hWhere.clause} ORDER BY sort_order, pk`,
    hWhere.args
  );
  return (rows as AnyRec[])
    .map((r) => fromDocJson<AnyRec>(r.data))
    .filter((x) => x && !x.isDemoData);
}

export async function findDailyClosingsDocTableSql(pool: Pool, hotelId: string): Promise<AnyRec[]> {
  try {
    const [rows] = await pool.query(`SELECT doc FROM doc_daily_closings WHERE hotel_id = ?`, [hotelId]);
    return (rows as AnyRec[]).map((r) => {
      const d = fromDocJson<AnyRec>(r.doc);
      delete d._id;
      return d;
    });
  } catch (err) {
    if (isNoTableError(err)) return [];
    throw err;
  }
}

async function loadExactTableForHotel(pool: Pool, stateKey: string, hotelId: string): Promise<AnyRec[]> {
  const def = collectionDefForKey(stateKey);
  if (!def) return [];
  const [rows] = await pool.query(
    `SELECT data FROM ${q(def.collection)} WHERE hotel_id = ? ORDER BY sort_order, pk`,
    [hotelId]
  );
  return (rows as AnyRec[]).map((r) => fromDocJson<AnyRec>(r.data));
}

/** Direct SQL query for `GET /api/tenant/:hotelId/records` without touching mirror collections. */
export async function queryTenantRecordsSql(
  pool: Pool,
  hotelId: string
): Promise<{
  rooms: AnyRec[];
  bookings: AnyRec[];
  invoices: AnyRec[];
  expenses: AnyRec[];
  staff: AnyRec[];
}> {
  const [rooms, bookings, invoices, expenses, rawStaff] = await Promise.all([
    loadExactTableForHotel(pool, 'rooms', hotelId),
    loadExactTableForHotel(pool, 'bookings', hotelId),
    loadExactTableForHotel(pool, 'invoices', hotelId),
    loadExactTableForHotel(pool, 'expenses', hotelId),
    loadExactTableForHotel(pool, 'staff', hotelId),
  ]);
  const staff = rawStaff.map((s) => {
    if (!s || typeof s !== 'object' || !('password' in s)) return s;
    const { password: _pw, ...safe } = s;
    return safe;
  });
  return { rooms, bookings, invoices, expenses, staff };
}

/** Counts valid records (non-empty `id`) in `pms_hotels` and `pms_packages` for `/api/superadmin/overview`. */
export async function countSuperAdminOverviewSql(pool: Pool): Promise<{
  hotelsCount: number;
  packagesCount: number;
}> {
  const countValid = async (table: string): Promise<number> => {
    const [rows] = await pool.query(
      `SELECT COUNT(*) AS n FROM ${q(table)} WHERE ${jsonText('data', 'id')} NOT IN ('', '0', 'false')`
    );
    return Number((rows as AnyRec[])[0]?.n || 0);
  };
  const [hotelsCount, packagesCount] = await Promise.all([
    countValid('pms_hotels'),
    countValid('pms_packages'),
  ]);
  return { hotelsCount, packagesCount };
}

/** Direct SQL read of `pms_notifications` (newest-first, up to 500) replacing `doc_notifications` fallback. */
export async function queryAllNotificationsSql(pool: Pool): Promise<AnyRec[]> {
  const [rows] = await pool.query(`SELECT data FROM pms_notifications ORDER BY sort_order, pk LIMIT 500`);
  return (rows as AnyRec[]).map((r) => fromDocJson<AnyRec>(r.data));
}

/**
 * Loads ONLY the requested hotel's operational tables + revision from MySQL for Finance Hub
 * and Daily Collection reports (O(1 hotel) SQL reads instead of loading all hotels' 55 tables).
 */
/** The state revision (bumped by every state write), the same value loadHotelFinanceDataSql returns. */
export async function readStateRevisionSql(pool: Pool): Promise<number> {
  const [rows] = await pool.query(`SELECT revision FROM ${q(MYSQL_STATE_META)} WHERE id = ?`, [STATE_META_ID]);
  return Number((rows as AnyRec[])[0]?.revision || 0);
}

export async function loadHotelFinanceDataSql(
  pool: Pool,
  hotelId: string
): Promise<{
  stateRevision: number;
  hotel: AnyRec | null;
  dailyClosingsFromState: AnyRec[];
  colClosings: AnyRec[];
  slice: {
    rooms: AnyRec[];
    bookings: AnyRec[];
    checkins: AnyRec[];
    invoices: AnyRec[];
    expenses: AnyRec[];
    inventoryPurchases: AnyRec[];
    inventorySuppliers: AnyRec[];
    pettyCash: AnyRec[];
    cashBankAccounts: AnyRec[];
    vouchers: AnyRec[];
    vendors: AnyRec[];
    ownerPayments: AnyRec[];
    reimbursements: AnyRec[];
    handovers: AnyRec[];
    auditLogs: AnyRec[];
    miscIncome: AnyRec[];
    vendorBills: AnyRec[];
    posOrders: AnyRec[];
    posAdvanceBookings: AnyRec[];
    laundryOrders: AnyRec[];
    waterBottles: AnyRec[];
  };
}> {
  const [
    metaRes,
    hotelsRowsRes,
    dailyClosingsFromState,
    colClosings,
    rooms,
    bookings,
    checkins,
    invoices,
    expenses,
    inventoryPurchases,
    inventorySuppliers,
    pettyCash,
    cashBankAccounts,
    vouchers,
    vendors,
    ownerPayments,
    reimbursements,
    handovers,
    auditLogs,
    miscIncome,
    vendorBills,
    posOrders,
    posAdvanceBookings,
    laundryOrders,
    waterBottles,
  ] = await Promise.all([
    pool.query(`SELECT revision FROM ${q(MYSQL_STATE_META)} WHERE id = ?`, [STATE_META_ID]),
    pool.query(`SELECT data FROM pms_hotels WHERE record_id = ? OR hotel_id = ? ORDER BY sort_order, pk LIMIT 5`, [
      hotelId,
      hotelId,
    ]),
    loadTableForHotel(pool, 'dailyClosings', hotelId),
    findDailyClosingsDocTableSql(pool, hotelId),
    loadTableForHotel(pool, 'rooms', hotelId),
    loadTableForHotel(pool, 'bookings', hotelId),
    loadTableForHotel(pool, 'checkins', hotelId),
    loadTableForHotel(pool, 'invoices', hotelId),
    loadTableForHotel(pool, 'expenses', hotelId),
    loadTableForHotel(pool, 'inventoryPurchases', hotelId),
    loadTableForHotel(pool, 'inventorySuppliers', hotelId),
    loadTableForHotel(pool, 'pettyCash', hotelId),
    loadTableForHotel(pool, 'cashBankAccounts', hotelId),
    loadTableForHotel(pool, 'vouchers', hotelId),
    loadTableForHotel(pool, 'vendors', hotelId),
    loadTableForHotel(pool, 'ownerPayments', hotelId),
    loadTableForHotel(pool, 'reimbursements', hotelId),
    loadTableForHotel(pool, 'handovers', hotelId),
    loadTableForHotel(pool, 'auditLogs', hotelId),
    loadTableForHotel(pool, 'miscIncome', hotelId),
    loadTableForHotel(pool, 'vendorBills', hotelId),
    loadTableForHotel(pool, 'posOrders', hotelId),
    loadTableForHotel(pool, 'posAdvanceBookings', hotelId),
    loadTableForHotel(pool, 'laundryOrders', hotelId),
    loadTableForHotel(pool, 'waterBottles', hotelId),
  ]);

  const metaRows = metaRes[0] as AnyRec[];
  const stateRevision = Number(metaRows[0]?.revision || 0);
  const hotelDocs = (hotelsRowsRes[0] as AnyRec[]).map((r) => fromDocJson<AnyRec>(r.data));
  let hotel = hotelDocs.find((h) => h && h.id === hotelId) || null;
  if (!hotel) {
    const [allHotels] = await pool.query(`SELECT data FROM pms_hotels ORDER BY sort_order, pk LIMIT 1`);
    const first = (allHotels as AnyRec[])[0];
    hotel = first ? fromDocJson<AnyRec>(first.data) : null;
  }

  return {
    stateRevision,
    hotel,
    dailyClosingsFromState,
    colClosings,
    slice: {
      rooms,
      bookings,
      checkins,
      invoices,
      expenses,
      inventoryPurchases,
      inventorySuppliers,
      pettyCash,
      cashBankAccounts,
      vouchers,
      vendors,
      ownerPayments,
      reimbursements,
      handovers,
      auditLogs,
      miscIncome,
      vendorBills,
      posOrders,
      posAdvanceBookings,
      laundryOrders,
      waterBottles,
    },
  };
}
