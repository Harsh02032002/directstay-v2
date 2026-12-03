/**
 * Checks the v1 state before it is copied, and compares a copy with its source afterwards.
 *
 * Findings are reported, never "fixed": repeated ids, records without an id and clashing field names are all stored
 * losslessly by the codec (see db/stateCodec.ts), so they are warnings. Only things that cannot be stored stop the
 * migration (a single record above MongoDB's 16 MB document limit).
 */
import { BSON } from 'mongodb';
import { collectionDefForKey, DOCUMENT_ONLY_KEYS, STORAGE_FIELDS } from '../db/collections';
import { fingerprint, hotelOf, hotelSummary, isPlainRecord, storageKindFor, type StorageKind } from '../db/stateCodec';

type AnyRec = Record<string, any>;

/** MongoDB's limit is 16 MiB; leave room for the storage fields. */
const MAX_RECORD_BYTES = 16 * 1024 * 1024 - 64 * 1024;

export interface KeyValidation {
  key: string;
  kind: StorageKind;
  records: number;
  hotels: number;
  /** Ids used more than once inside one hotel (stored as id#2, id#3, order kept). */
  repeatedIds: Array<{ hotel: string; id: string; times: number }>;
  withoutId: number;
  /** Records that have a field named _id / __h / __o / __raw (stored nested, unchanged). */
  nested: number;
  tooLarge: Array<{ hotel: string; id: string; bytes: number }>;
  /** Registered key whose value is not an array of objects (stored whole in pms_state_kv). */
  notAnArrayOfObjects: boolean;
}

export function validateKey(key: string, value: unknown): KeyValidation {
  const kind = storageKindFor(key, value);
  const out: KeyValidation = {
    key,
    kind,
    records: 0,
    hotels: 0,
    repeatedIds: [],
    withoutId: 0,
    nested: 0,
    tooLarge: [],
    notAnArrayOfObjects: Boolean(collectionDefForKey(key)) && kind === 'kv',
  };
  if (kind !== 'records') {
    const bytes = BSON.calculateObjectSize({ value } as AnyRec);
    if (bytes > MAX_RECORD_BYTES) out.tooLarge.push({ hotel: '', id: key, bytes });
    return out;
  }
  const items = value as AnyRec[];
  out.records = items.length;
  const counts = new Map<string, number>();
  const hotels = new Set<string>();
  for (const item of items) {
    const hotel = hotelOf(key, item);
    hotels.add(hotel);
    const id = item.id;
    if (typeof id === 'string' || typeof id === 'number') {
      const k = `${hotel}|${String(id)}`;
      counts.set(k, (counts.get(k) || 0) + 1);
    } else {
      out.withoutId++;
    }
    if (['_id', STORAGE_FIELDS.hotel, STORAGE_FIELDS.order, STORAGE_FIELDS.raw].some((f) => Object.prototype.hasOwnProperty.call(item, f))) {
      out.nested++;
    }
    const bytes = BSON.calculateObjectSize(item);
    if (bytes > MAX_RECORD_BYTES) out.tooLarge.push({ hotel, id: String(id ?? '(no id)'), bytes });
  }
  out.hotels = hotels.size;
  for (const [k, times] of counts) {
    if (times > 1) {
      const [hotel, ...rest] = k.split('|');
      out.repeatedIds.push({ hotel, id: rest.join('|'), times });
    }
  }
  return out;
}

/** Keys of a state that are stored (everything except document bookkeeping such as _stateRevision). */
export function storedKeys(data: AnyRec): string[] {
  return Object.keys(data).filter((k) => !DOCUMENT_ONLY_KEYS.has(k) && data[k] !== undefined);
}

export interface Mismatch {
  key: string;
  hotel?: string;
  problem: string;
  expected?: unknown;
  actual?: unknown;
}

/**
 * Compares a value read back from the collections with the source. Arrays are compared per hotel (count and
 * content hash) so a report says which hotel differs, and then as a whole (catches order changes).
 */
export function compareKey(key: string, source: unknown, copy: unknown): Mismatch[] {
  const out: Mismatch[] = [];
  if (Array.isArray(source) && source.every(isPlainRecord)) {
    if (!Array.isArray(copy)) return [{ key, problem: 'copy is not an array', expected: 'array', actual: typeof copy }];
    const a = hotelSummary(key, source);
    const b = hotelSummary(key, copy as AnyRec[]);
    for (const hotel of new Set([...a.keys(), ...b.keys()])) {
      const x = a.get(hotel);
      const y = b.get(hotel);
      if (!x || !y || x.count !== y.count) {
        out.push({ key, hotel, problem: 'record count differs', expected: x?.count ?? 0, actual: y?.count ?? 0 });
      } else if (x.hash !== y.hash) {
        out.push({ key, hotel, problem: 'record content differs' });
      }
    }
    if (out.length === 0 && fingerprint(source) !== fingerprint(copy)) out.push({ key, problem: 'record order differs' });
    return out;
  }
  if (fingerprint(source) !== fingerprint(copy)) out.push({ key, problem: 'value differs' });
  return out;
}
