/**
 * Converts the v1 state (one object with an array per entity) to per-record documents and back, losslessly.
 *
 *  - A record document is the record itself plus `_id`, `__h` (hotel) and `__o` (position in the v1 array).
 *    Records that already have one of those fields are stored nested under `__raw`, so nothing is ever renamed.
 *  - `_id` is `<hotel>|<record id>`: record ids are only unique inside one hotel in v1 (`cat-1`, `PAY-<ms>` …),
 *    so the hotel is part of the key. A repeated id gets `#2`, `#3`; a record without an id gets a content hash.
 *  - `__o` keeps the v1 array order. When the array changes, existing positions are kept wherever possible (longest
 *    increasing run) and new records get positions in the gaps, so prepending one booking writes one document.
 *  - Changes are found by comparing each record's JSON with the JSON last written, never by object identity: v1 routes
 *    often change records and arrays in place, so an unchanged reference does not mean unchanged content.
 *
 * Pure functions only; MongoDB access is in collectionStateStore.ts.
 */
import { createHash } from 'node:crypto';
import { STORAGE_FIELDS, collectionDefForKey, DOCUMENT_ONLY_KEYS } from './collections';

type AnyRec = Record<string, any>;
export type StorageKind = 'records' | 'kv';

const H = STORAGE_FIELDS.hotel;
const O = STORAGE_FIELDS.order;
const RAW = STORAGE_FIELDS.raw;
const CLASHING_FIELDS = ['_id', H, O, RAW];

export function isPlainRecord(v: unknown): v is AnyRec {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
}

/** How a state key is stored: registered arrays of objects as records, everything else whole in pms_state_kv. */
export function storageKindFor(key: string, value: unknown): StorageKind {
  if (DOCUMENT_ONLY_KEYS.has(key)) throw new Error(`"${key}" is not stored`);
  if (collectionDefForKey(key) && Array.isArray(value) && value.every(isPlainRecord)) return 'records';
  return 'kv';
}

export function hotelOf(key: string, item: AnyRec): string {
  const raw = key === 'hotels' ? item.id : item.hotelId;
  return typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '';
}

function contentHash(item: AnyRec): string {
  return createHash('sha1').update(JSON.stringify(item)).digest('hex').slice(0, 16);
}

/** Storage ids for an array, in array order. Deterministic: the same array always gives the same ids. */
export function storageIds(key: string, items: AnyRec[]): string[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const hotel = hotelOf(key, item);
    const id = item.id;
    const local = typeof id === 'string' || typeof id === 'number' ? String(id) : `~${contentHash(item)}`;
    const base = `${hotel}|${local}`;
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}#${n}`;
  });
}

export function encodeRecord(key: string, item: AnyRec, id: string, order: number): AnyRec {
  const hotel = hotelOf(key, item);
  if (CLASHING_FIELDS.some((f) => Object.prototype.hasOwnProperty.call(item, f))) {
    return { _id: id, [H]: hotel, [O]: order, [RAW]: item };
  }
  return { _id: id, [H]: hotel, [O]: order, ...item };
}

export function decodeRecord(doc: AnyRec): AnyRec {
  if (Object.prototype.hasOwnProperty.call(doc, RAW)) return doc[RAW];
  const out: AnyRec = {};
  for (const k of Object.keys(doc)) {
    if (k === '_id' || k === H || k === O) continue;
    out[k] = doc[k];
  }
  return out;
}

/** Smallest gap between two positions before the whole array is renumbered (float precision guard). */
const MIN_GAP = 1e-6;

/**
 * Positions for the next array. `existing[i]` is the stored position of item i (undefined = new record).
 * Keeps the longest strictly increasing run of existing positions and fills the others in between.
 */
export function assignOrders(existing: Array<number | undefined>): { orders: number[]; renumbered: boolean } {
  const n = existing.length;
  // Longest strictly increasing subsequence over the defined positions (patience sorting, O(n log n)).
  const tailsVal: number[] = [];
  const tailsIdx: number[] = [];
  const prevIdx = new Array<number>(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const v = existing[i];
    if (v === undefined || !Number.isFinite(v)) continue;
    let lo = 0;
    let hi = tailsVal.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tailsVal[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prevIdx[i] = tailsIdx[lo - 1];
    tailsVal[lo] = v;
    tailsIdx[lo] = i;
  }
  const keep = new Array<boolean>(n).fill(false);
  let cur = tailsIdx.length ? tailsIdx[tailsIdx.length - 1] : -1;
  while (cur >= 0) {
    keep[cur] = true;
    cur = prevIdx[cur];
  }

  const orders = new Array<number>(n);
  let i = 0;
  let lastKept: number | undefined;
  while (i < n) {
    if (keep[i]) {
      orders[i] = existing[i] as number;
      lastKept = orders[i];
      i++;
      continue;
    }
    let j = i;
    while (j < n && !keep[j]) j++;
    const m = j - i;
    const next = j < n ? (existing[j] as number) : undefined;
    for (let k = 0; k < m; k++) {
      if (lastKept === undefined && next === undefined) orders[i + k] = k;
      else if (lastKept === undefined) orders[i + k] = (next as number) - (m - k);
      else if (next === undefined) orders[i + k] = lastKept + 1 + k;
      else {
        const step = (next - lastKept) / (m + 1);
        if (!(step > MIN_GAP)) return { orders: existing.map((_, idx) => idx), renumbered: true };
        orders[i + k] = lastKept + step * (k + 1);
      }
    }
    i = j;
  }
  return { orders, renumbered: false };
}

/** What is stored for one record: its position and the JSON of the content last written. */
export interface StoredRecord {
  order: number;
  json: string;
}

export function recordJson(item: unknown): string {
  return JSON.stringify(item) ?? 'undefined';
}

export interface RecordDiff {
  /** Full documents to write (new or changed records). */
  upserts: AnyRec[];
  /** Records whose content is unchanged but whose position moved. */
  moves: Array<{ _id: string; order: number }>;
  deletes: string[];
  /** The stored state after the write. */
  next: Map<string, StoredRecord>;
}

/** Minimal writes that turn the stored records of one key into `items`. */
export function diffRecords(key: string, stored: Map<string, StoredRecord>, items: AnyRec[]): RecordDiff {
  const ids = storageIds(key, items);
  const { orders } = assignOrders(ids.map((id) => stored.get(id)?.order));
  const upserts: AnyRec[] = [];
  const moves: Array<{ _id: string; order: number }> = [];
  const next = new Map<string, StoredRecord>();
  for (let i = 0; i < items.length; i++) {
    const id = ids[i];
    const item = items[i];
    const order = orders[i];
    const prev = stored.get(id);
    const json = recordJson(item);
    next.set(id, { order, json });
    if (!prev || prev.json !== json) upserts.push(encodeRecord(key, item, id, order));
    else if (prev.order !== order) moves.push({ _id: id, order });
  }
  const deletes: string[] = [];
  for (const id of stored.keys()) if (!next.has(id)) deletes.push(id);
  return { upserts, moves, deletes, next };
}

/** Documents for a whole array (migration / first write). */
export function encodeAll(key: string, items: AnyRec[]): AnyRec[] {
  const ids = storageIds(key, items);
  return items.map((item, i) => encodeRecord(key, item, ids[i], i));
}

/** Rebuilds the array from documents (any order in, v1 order out). */
export function decodeAll(docs: AnyRec[]): { items: AnyRec[]; stored: Map<string, StoredRecord> } {
  const sorted = [...docs].sort((a, b) => Number(a[O]) - Number(b[O]) || String(a._id).localeCompare(String(b._id)));
  const items: AnyRec[] = [];
  const stored = new Map<string, StoredRecord>();
  for (const doc of sorted) {
    const item = decodeRecord(doc);
    items.push(item);
    stored.set(String(doc._id), { order: Number(doc[O]), json: recordJson(item) });
  }
  return { items, stored };
}

/** Stable fingerprint of a value for verification (same content → same hash). */
export function fingerprint(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex');
}

/** Per-hotel record counts and fingerprints of one state array (what verification compares). */
export function hotelSummary(key: string, items: AnyRec[]): Map<string, { count: number; hash: string }> {
  const groups = new Map<string, AnyRec[]>();
  for (const item of items) {
    const h = isPlainRecord(item) ? hotelOf(key, item) : '';
    if (!groups.has(h)) groups.set(h, []);
    groups.get(h)!.push(item);
  }
  const out = new Map<string, { count: number; hash: string }>();
  for (const [h, list] of groups) out.set(h, { count: list.length, hash: fingerprint(list) });
  return out;
}
