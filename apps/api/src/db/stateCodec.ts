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

/** Smallest gap between two positions (float precision guard). */
const MIN_GAP = 1e-6;
/**
 * When new positions do not fit between their neighbours, the neighbourhood is widened (a few neighbours move too)
 * until every gap is at least this big. Only that neighbourhood is rewritten, never the whole table: before, one
 * insert into a tight spot renumbered every record of the key (all hotels), i.e. an UPDATE of every row.
 */
const TARGET_GAP = 0.25;

/**
 * Positions for the next array. `existing[i]` is the stored position of item i (undefined = new record).
 * Keeps the longest strictly increasing run of existing positions and fills the others in between.
 * `renumbered` is true when kept positions next to a tight spot had to move as well (see TARGET_GAP).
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
  let renumbered = false;
  let i = 0;
  while (i < n) {
    if (keep[i]) {
      orders[i] = existing[i] as number;
      i++;
      continue;
    }
    // Run [lo, hi) of new / moved records between the kept (or already placed) neighbours lo-1 and hi.
    let lo = i;
    let hi = i;
    while (hi < n && !keep[hi]) hi++;
    const tight = () => {
      if (lo === 0 || hi === n) return false;
      return !(((existing[hi] as number) - orders[lo - 1]) / (hi - lo + 1) > MIN_GAP);
    };
    if (tight()) {
      // Widen one neighbour at a time on each side until the positions fit with room to spare.
      renumbered = true;
      let left = true;
      while (lo > 0 && hi < n) {
        const span = (existing[hi] as number) - orders[lo - 1];
        if (span / (hi - lo + 1) >= TARGET_GAP) break;
        if (left) lo--;
        else {
          hi++;
          while (hi < n && !keep[hi]) hi++;
        }
        left = !left;
      }
    }
    const m = hi - lo;
    const before = lo > 0 ? orders[lo - 1] : undefined;
    const next = hi < n ? (existing[hi] as number) : undefined;
    for (let k = 0; k < m; k++) {
      if (before === undefined && next === undefined) orders[lo + k] = k;
      else if (before === undefined) orders[lo + k] = (next as number) - (m - k);
      else if (next === undefined) orders[lo + k] = before + 1 + k;
      else orders[lo + k] = before + ((next - before) / (m + 1)) * (k + 1);
    }
    i = hi;
  }
  return { orders, renumbered };
}

/** What is stored for one record: its position and the JSON of the content last written. */
export interface StoredRecord {
  order: number;
  json: string;
  /**
   * The in-memory object whose content `json` is. State updates replace changed records with new objects (mutations
   * work on `slice()` copies of the arrays, and the v1 targeted update already compares records by reference), so
   * the same object again means the same content and is not serialised again. That keeps a save proportional to the
   * records that changed instead of to all records of all hotels.
   */
  ref?: object;
}

const refOf = (item: unknown): object | undefined => (item && typeof item === 'object' ? (item as object) : undefined);

/** STATE_DIFF_VERIFY=1 (CI): also serialise reference-equal records and fail if one was changed in place. */
export class InPlaceStateMutationError extends Error {
  constructor(key: string, id: string) {
    super(`State record ${key}/${id} was changed in place (same object, new content); replace it with a new object instead.`);
    this.name = 'InPlaceStateMutationError';
  }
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
  /**
   * The stored state after the write. Valid only after `commit()`: the fast path returns the same map it was given
   * and changes it in place when committed, so nothing is copied per save.
   */
  next: Map<string, StoredRecord>;
  /** Call once the write is stored (never on failure: the old stored state must stay as it was). */
  commit: () => void;
  /** Pass to the next diffRecords call of this key. */
  snapshot: RecordsSnapshot;
}

/** The array a diff last produced, kept for the next save's fast path. */
export interface RecordsSnapshot {
  /** Copy of the array as written (the element references; the live array may be changed in place later). */
  items: unknown[];
  /** `storageIds(key, items)` of that array. */
  ids: string[];
}

/** STATE_DIFF_VERIFY=1 (CI): the fast diff did not produce the same stored result as the full diff. */
export class StateDiffMismatchError extends Error {
  constructor(key: string, detail: string) {
    super(`Fast state diff for ${key} differs from the full diff: ${detail}`);
    this.name = 'StateDiffMismatchError';
  }
}

/** How many diffs took the fast path / the full diff (tests and benchmarks). */
export const diffStats = { fast: 0, full: 0 };

/**
 * Minimal writes that turn the stored records of one key into `items`.
 *
 * With the snapshot of the previous save, the arrays are aligned by object identity and only the changed windows
 * are examined (records that are the same object at the same place are skipped), so a check-in in one hotel costs
 * about the same with 1 or 500 hotels. Whenever the shortcut cannot prove it gives the same result (duplicate ids, positions that would need
 * renumbering, a large change) it falls back to the full diff. STATE_DIFF_VERIFY=1 runs both and compares them.
 */
export function diffRecords(
  key: string,
  stored: Map<string, StoredRecord>,
  items: AnyRec[],
  snapshot?: RecordsSnapshot
): RecordDiff {
  const fast = snapshot ? diffAgainstSnapshot(key, stored, items, snapshot) : null;
  if (!fast) {
    diffStats.full++;
    return diffFull(key, stored, items);
  }
  diffStats.fast++;
  if (process.env.STATE_DIFF_VERIFY === '1') assertSameAsFull(key, stored, items, fast.diff, fast.applyTo);
  return fast.diff;
}

function diffFull(key: string, stored: Map<string, StoredRecord>, items: AnyRec[]): RecordDiff {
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
    const json = jsonFor(key, id, prev, item);
    next.set(id, { order, json, ref: refOf(item) });
    if (!prev || prev.json !== json) upserts.push(encodeRecord(key, item, id, order));
    else if (prev.order !== order) moves.push({ _id: id, order });
  }
  const deletes: string[] = [];
  for (const id of stored.keys()) if (!next.has(id)) deletes.push(id);
  return { upserts, moves, deletes, next, commit: noop, snapshot: { items: items.slice(), ids } };
}

const noop = () => {};

/** JSON of a record; reuses the stored JSON when it is the same object as last time. */
function jsonFor(key: string, id: string, prev: StoredRecord | undefined, item: unknown): string {
  if (prev && prev.ref !== undefined && prev.ref === item) {
    if (process.env.STATE_DIFF_VERIFY === '1' && recordJson(item) !== prev.json) throw new InPlaceStateMutationError(key, id);
    return prev.json;
  }
  return recordJson(item);
}

/** Storage id of a record that occurs once (no `#n` suffix). */
function baseId(key: string, item: AnyRec): string {
  const id = item.id;
  const local = typeof id === 'string' || typeof id === 'number' ? String(id) : `~${contentHash(item)}`;
  return `${hotelOf(key, item)}|${local}`;
}

/** How far ahead the fast diff looks to re-align the arrays after a change. */
const RESYNC_LOOKAHEAD = 32;

interface DiffWindow {
  /** New-array range [np, ne) replaces old-array range [op, oe); everything between windows is unchanged. */
  np: number;
  ne: number;
  op: number;
  oe: number;
}

/** Aligns the new array with the previous one by object identity. Null when the change is too large or unclear. */
function changedWindows(items: unknown[], old: unknown[]): DiffWindow[] | null {
  const n = items.length;
  const m = old.length;
  const windows: DiffWindow[] = [];
  let budget = Math.max(64, n >> 2);
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && items[i] === old[j]) {
      i++;
      j++;
      continue;
    }
    let found = false;
    for (let d = 1; d <= RESYNC_LOOKAHEAD && !found; d++) {
      for (let a = 0; a <= d; a++) {
        const ii = i + a;
        const jj = j + d - a;
        if (ii < n && jj < m && items[ii] === old[jj]) {
          windows.push({ np: i, ne: ii, op: j, oe: jj });
          i = ii;
          j = jj;
          found = true;
          break;
        }
      }
    }
    if (!found) {
      if (n - i + (m - j) > 2 * RESYNC_LOOKAHEAD) return null;
      windows.push({ np: i, ne: n, op: j, oe: m });
      i = n;
      j = m;
    }
    const w = windows[windows.length - 1];
    budget -= w.ne - w.np + (w.oe - w.op);
    if (budget < 0) return null;
  }
  return windows;
}

function diffAgainstSnapshot(
  key: string,
  stored: Map<string, StoredRecord>,
  items: AnyRec[],
  snap: RecordsSnapshot
): { diff: RecordDiff; applyTo: (map: Map<string, StoredRecord>) => void } | null {
  const old = snap.items;
  const m = old.length;
  const n = items.length;
  if (snap.ids.length !== m || stored.size !== m) return null;
  const windows = changedWindows(items, old);
  if (!windows) return null;
  if (!windows.length) {
    return {
      diff: { upserts: [], moves: [], deletes: [], next: stored, commit: noop, snapshot: { items: items.slice(), ids: snap.ids } },
      applyTo: noop,
    };
  }

  // Ids outside the windows stay valid only if no id inside a window occurs twice anywhere in the array.
  const oldMid = new Set<string>();
  for (const w of windows) {
    for (let j = w.op; j < w.oe; j++) {
      const it = old[j];
      if (!it || typeof it !== 'object') return null;
      const id = snap.ids[j];
      if (baseId(key, it as AnyRec) !== id || stored.has(`${id}#2`) || !stored.has(id)) return null;
      oldMid.add(id);
    }
  }
  const newMid = new Set<string>();
  const windowIds: string[][] = [];
  for (const w of windows) {
    const list: string[] = [];
    for (let i = w.np; i < w.ne; i++) {
      const it = items[i];
      if (!it || typeof it !== 'object') return null;
      const id = baseId(key, it);
      if (newMid.has(id) || stored.has(`${id}#2`) || (stored.has(id) && !oldMid.has(id))) return null;
      newMid.add(id);
      list.push(id);
    }
    windowIds.push(list);
  }

  // Positions: the unchanged neighbours of each window keep theirs; the window is placed between them.
  const windowOrders: number[][] = [];
  for (let wi = 0; wi < windows.length; wi++) {
    const w = windows[wi];
    const before = w.np > 0 ? stored.get(snap.ids[w.op - 1])?.order : undefined;
    const after = w.ne < n ? stored.get(snap.ids[w.oe])?.order : undefined;
    if ((w.np > 0 && before === undefined) || (w.ne < n && after === undefined)) return null;
    const existing: Array<number | undefined> = windowIds[wi].map((id) => stored.get(id)?.order);
    if (before !== undefined) existing.unshift(before);
    if (after !== undefined) existing.push(after);
    const { orders, renumbered } = assignOrders(existing);
    if (renumbered) return null;
    if (before !== undefined && orders[0] !== before) return null;
    if (after !== undefined && orders[orders.length - 1] !== after) return null;
    for (let k = 1; k < orders.length; k++) if (!(orders[k] > orders[k - 1])) return null;
    windowOrders.push(before !== undefined ? orders.slice(1) : orders);
  }

  const upserts: AnyRec[] = [];
  const moves: Array<{ _id: string; order: number }> = [];
  const deletes: string[] = [];
  const sets: Array<[string, StoredRecord]> = [];
  for (const id of oldMid) if (!newMid.has(id)) deletes.push(id);
  const ids: string[] = [];
  let oldPos = 0;
  for (let wi = 0; wi < windows.length; wi++) {
    const w = windows[wi];
    for (let j = oldPos; j < w.op; j++) ids.push(snap.ids[j]);
    oldPos = w.oe;
    const list = windowIds[wi];
    for (let k = 0; k < list.length; k++) {
      const id = list[k];
      const item = items[w.np + k];
      const order = windowOrders[wi][k];
      const prev = stored.get(id);
      const json = jsonFor(key, id, prev, item);
      sets.push([id, { order, json, ref: refOf(item) }]);
      if (!prev || prev.json !== json) upserts.push(encodeRecord(key, item, id, order));
      else if (prev.order !== order) moves.push({ _id: id, order });
      ids.push(id);
    }
  }
  for (let j = oldPos; j < m; j++) ids.push(snap.ids[j]);
  const applyTo = (map: Map<string, StoredRecord>) => {
    for (const id of deletes) map.delete(id);
    for (const [id, rec] of sets) map.set(id, rec);
  };
  let committed = false;
  const commit = () => {
    if (committed) return;
    committed = true;
    applyTo(stored);
  };
  return { diff: { upserts, moves, deletes, next: stored, commit, snapshot: { items: items.slice(), ids } }, applyTo };
}

/** Verification mode: the fast diff must leave storage exactly as the full diff would (content and array order). */
function assertSameAsFull(
  key: string,
  stored: Map<string, StoredRecord>,
  items: AnyRec[],
  fast: RecordDiff,
  applyTo: (map: Map<string, StoredRecord>) => void
): void {
  const full = diffFull(key, stored, items);
  const fail = (detail: string) => {
    throw new StateDiffMismatchError(key, detail);
  };
  // What the stored map will hold after commit, built on a copy (the real map must not change before the write).
  const after = new Map(stored);
  applyTo(after);
  if (fast.snapshot.ids.join('\n') !== full.snapshot.ids.join('\n')) fail('storage ids');
  if (after.size !== full.next.size) fail(`record count ${after.size} vs ${full.next.size}`);
  for (const [id, rec] of full.next) {
    const f = after.get(id);
    if (!f) fail(`missing ${id}`);
    else if (f.json !== rec.json) fail(`content of ${id}`);
  }
  let last = -Infinity;
  for (const id of fast.snapshot.ids) {
    const order = after.get(id)!.order;
    if (!(order > last)) fail(`position of ${id}`);
    last = order;
  }
  const sortedIds = (list: string[]) => [...list].sort().join('\n');
  if (sortedIds(fast.upserts.map((d) => String(d._id))) !== sortedIds(full.upserts.map((d) => String(d._id)))) fail('upserts');
  if (sortedIds(fast.deletes) !== sortedIds(full.deletes)) fail('deletes');
  // Every stored position that changed must be written (as an upsert or a move).
  const written = new Set([...fast.upserts.map((d) => String(d._id)), ...fast.moves.map((mv) => mv._id)]);
  for (const [id, rec] of after) {
    const prev = stored.get(id);
    if (prev && prev.order !== rec.order && !written.has(id)) fail(`unwritten move of ${id}`);
  }
}

/** Documents for a whole array (migration / first write). */
export function encodeAll(key: string, items: AnyRec[]): AnyRec[] {
  const ids = storageIds(key, items);
  return items.map((item, i) => encodeRecord(key, item, ids[i], i));
}

/** Rebuilds the array from documents (any order in, v1 order out). */
export function decodeAll(docs: AnyRec[]): { items: AnyRec[]; stored: Map<string, StoredRecord>; snapshot: RecordsSnapshot } {
  const sorted = [...docs].sort((a, b) => Number(a[O]) - Number(b[O]) || String(a._id).localeCompare(String(b._id)));
  const items: AnyRec[] = [];
  const ids: string[] = [];
  const stored = new Map<string, StoredRecord>();
  for (const doc of sorted) {
    const item = decodeRecord(doc);
    items.push(item);
    ids.push(String(doc._id));
    stored.set(String(doc._id), { order: Number(doc[O]), json: recordJson(item), ref: refOf(item) });
  }
  return { items, stored, snapshot: { items: items.slice(), ids } };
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
