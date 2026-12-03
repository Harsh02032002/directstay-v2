import { HttpError } from '../middleware/error.middleware';
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH } from '../config/constants';

/** Escapes user text for use inside a RegExp (prevents regex injection and catastrophic patterns). */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Trimmed search text, or null when too short to be worth a query. */
export function normalizeSearch(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const q = raw.trim().replace(/\s+/g, ' ');
  if (q.length < MIN_SEARCH_LENGTH) return null;
  if (q.length > MAX_SEARCH_LENGTH) throw new HttpError(400, 'search_too_long', `Search text can be at most ${MAX_SEARCH_LENGTH} characters.`);
  return q;
}

/**
 * Search filter over the given fields.
 *  - default: case-insensitive "starts with" (fine on hotel-filtered sets of a few thousand rows);
 *  - `lowercased`: the fields hold lower-cased copies (e.g. `search.name`), so a case-sensitive anchored regex
 *    is used, which a { hotelId, field } index answers with a range scan;
 *  - `contains`: match anywhere (small sets only).
 */
export function searchFilter(
  q: string | null,
  fields: string[],
  opts: { contains?: boolean; lowercased?: boolean } = {}
): Record<string, unknown> {
  if (!q || !fields.length) return {};
  const text = opts.lowercased ? q.toLowerCase() : q;
  const pattern = opts.contains ? escapeRegex(text) : `^${escapeRegex(text)}`;
  return { $or: fields.map((f) => ({ [f]: opts.lowercased ? { $regex: pattern } : { $regex: pattern, $options: 'i' } })) };
}

/** Only whitelisted fields can be sorted on (each one indexed); anything else is refused, not ignored. */
export function resolveSort(
  raw: { sort?: unknown; order?: unknown },
  allowed: Record<string, string>,
  fallback: { field: string; order: 'asc' | 'desc' }
): { field: string; order: 'asc' | 'desc'; mongo: Record<string, 1 | -1> } {
  const key = typeof raw.sort === 'string' && raw.sort ? raw.sort : null;
  const order = raw.order === 'asc' || raw.order === 'desc' ? raw.order : fallback.order;
  if (key && !Object.prototype.hasOwnProperty.call(allowed, key)) {
    throw new HttpError(400, 'invalid_sort', `Cannot sort by "${key}". Allowed: ${Object.keys(allowed).join(', ')}.`);
  }
  const field = key ? allowed[key] : fallback.field;
  const dir = order === 'asc' ? 1 : -1;
  return { field, order, mongo: { [field]: dir, _id: dir } };
}

/** Inclusive YYYY-MM-DD range on a date-string field (dates are stored as ISO strings in DirectStay). */
export function dateRangeFilter(field: string, from?: string, to?: string): Record<string, unknown> {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (from && !re.test(from)) throw new HttpError(400, 'invalid_date', 'from must be YYYY-MM-DD.');
  if (to && !re.test(to)) throw new HttpError(400, 'invalid_date', 'to must be YYYY-MM-DD.');
  if (from && to && from > to) throw new HttpError(400, 'invalid_date_range', '"from" is after "to".');
  if (!from && !to) return {};
  const range: Record<string, string> = {};
  if (from) range.$gte = from;
  // "to" includes the whole day, also for full ISO timestamps (2026-12-03T18:00:00Z < 2026-12-03￿)
  if (to) range.$lte = `${to}￿`;
  return { [field]: range };
}
