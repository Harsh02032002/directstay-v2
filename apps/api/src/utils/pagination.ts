import { HttpError } from '../middleware/error.middleware';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, PAGE_SIZES } from '../config/constants';
import type { PaginationMeta } from '@directstay/shared';

/**
 * Offset pagination for screens with page numbers (reservations, invoices, guests …) and cursor pagination for
 * endless, append-only lists (audit logs, payment ledger, notifications) where "page 4000" would be a slow skip.
 */
export function normalizeLimit(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_PAGE_SIZE;
  const n = Number(raw);
  if (!Number.isInteger(n) || !(PAGE_SIZES as readonly number[]).includes(n)) {
    throw new HttpError(400, 'invalid_page_size', `Page size must be one of ${PAGE_SIZES.join(', ')} (max ${MAX_PAGE_SIZE}).`);
  }
  return n;
}

export function normalizePage(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return 1;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 100_000) throw new HttpError(400, 'invalid_page', 'Page must be a whole number from 1.');
  return n;
}

export function offsetMeta(page: number, limit: number, total: number): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 };
}

/** skip/limit for a page. */
export function offsetWindow(page: number, limit: number): { skip: number; limit: number } {
  return { skip: (page - 1) * limit, limit };
}

/**
 * Cursor = the sort value and _id of the last row on the page, base64url encoded. The next page is "rows after this
 * one" in (sortField, _id) order, which an index on { hotelId, sortField, _id } answers without skipping.
 */
export interface Cursor {
  v: string | number;
  id: string;
}

export function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify([c.v, c.id]), 'utf8').toString('base64url');
}

export function decodeCursor(raw: unknown): Cursor | null {
  if (raw === undefined || raw === null || raw === '') return null;
  try {
    const arr = JSON.parse(Buffer.from(String(raw), 'base64url').toString('utf8'));
    if (!Array.isArray(arr) || arr.length !== 2) throw new Error('shape');
    const [v, id] = arr;
    if ((typeof v !== 'string' && typeof v !== 'number') || typeof id !== 'string') throw new Error('types');
    return { v, id };
  } catch {
    throw new HttpError(400, 'invalid_cursor', 'The page cursor is not valid. Reload the list.');
  }
}

/** Mongo filter for "after the cursor" in the given direction. */
export function cursorFilter(field: string, order: 'asc' | 'desc', cursor: Cursor | null): Record<string, unknown> {
  if (!cursor) return {};
  const op = order === 'desc' ? '$lt' : '$gt';
  return { $or: [{ [field]: { [op]: cursor.v } }, { [field]: cursor.v, _id: { [op]: cursor.id } }] };
}

/** Fetch limit+1 rows, then call this: it trims the extra row and builds the meta. */
export function cursorPage<T extends Record<string, any>>(rows: T[], limit: number, field: string): { data: T[]; pagination: PaginationMeta } {
  const hasNextPage = rows.length > limit;
  const data = hasNextPage ? rows.slice(0, limit) : rows;
  const last = data[data.length - 1];
  return {
    data,
    pagination: {
      limit,
      hasNextPage,
      hasPrevPage: false,
      nextCursor: hasNextPage && last ? encodeCursor({ v: last[field], id: String(last._id ?? last.id) }) : null,
    },
  };
}
