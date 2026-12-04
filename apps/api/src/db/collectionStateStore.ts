/**
 * The PMS state stored as one collection per entity (STATE_STORAGE=collections).
 *
 * It keeps the interface of the v1 document (`{ data, updatedAt }`) so the existing routes keep working unchanged,
 * while every write becomes a small per-record delta:
 *
 *   persist(nextData) ──▶ per key: diff against what was last written ──▶ one transaction:
 *        1. pms_state_meta: revision compare-and-set (refuses if another process wrote a newer revision)
 *        2. bulk replace / move / delete of only the changed records in pms_<entity>
 *        3. whole values for non-array keys in pms_state_kv
 *
 * Writes are serialized inside the store. On any failure nothing in memory changes and the next write re-reads the
 * stored record index first, so a half-applied write (no transaction support) is repaired by the next write.
 *
 * Change detection compares JSON with what was last written (stateCodec.ts explains why not references). A
 * background flush compares every key; an authoritative write passes the keys it changed and compares only those
 * (the next flush picks up anything else).
 */
import type { ClientSession, Db, MongoClient } from 'mongodb';
import {
  DOCUMENT_ONLY_KEYS,
  STATE_KV_COLLECTION,
  STATE_META_COLLECTION,
  STATE_META_ID,
  STORAGE_FIELDS,
  collectionDefForKey,
} from './collections';
import { decodeAll, diffRecords, recordJson, storageKindFor, type RecordsSnapshot, type StorageKind, type StoredRecord } from './stateCodec';

type AnyRec = Record<string, any>;
/** Documents whose _id is a string (state keys, record ids). */
type StrIdDoc = { _id: string; [field: string]: any };

export interface StateDocument {
  _id: 'FULL_PMS_BACKUP';
  data: AnyRec;
  updatedAt: string;
}

export interface StateMeta {
  _id: string;
  revision: number;
  hasRevision: boolean;
  updatedAt: string;
  /** [stateKey, kind] for every key present in the state. */
  keys: Array<[string, StorageKind]>;
  /** Writes since the switch to collection storage (0 = the state document is still identical). */
  writes?: number;
}

export class StateWriteConflictError extends Error {
  readonly code = 'state_conflict';
  constructor(
    message: string,
    readonly storedRevision: number
  ) {
    super(message);
    this.name = 'StateWriteConflictError';
  }
}

type KeyState =
  | { kind: 'records'; collection: string; stored: Map<string, StoredRecord>; snapshot?: RecordsSnapshot }
  | { kind: 'kv'; json: string };

interface PlannedWrite {
  collection: string;
  ops: AnyRec[];
}

export interface PersistResult {
  written: boolean;
  /** Set when the write was skipped because a newer revision is already stored. */
  skipped?: 'stale';
  revision: number;
  /** Number of record / value documents written or deleted. */
  documents: number;
}

export interface CollectionStateStoreOptions {
  client?: MongoClient | null;
  /** Use multi-document transactions (replica set / Atlas). */
  transactions: boolean;
  /** Documents per bulkWrite call. */
  batchSize?: number;
  /** Parallel collection reads while loading. */
  loadConcurrency?: number;
}

const ORDER = STORAGE_FIELDS.order;

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

export function collectionForKey(key: string): string {
  const def = collectionDefForKey(key);
  if (!def) throw new Error(`State key "${key}" has no collection`);
  return def.collection;
}

/** Reads the stored state of a database in collection storage (no caching). Null when there is none. */
export async function readCollectionState(
  db: Db,
  concurrency = 8
): Promise<{ doc: StateDocument; meta: StateMeta; keys: Map<string, KeyState> } | null> {
  const meta = (await db.collection<StateMeta>(STATE_META_COLLECTION).findOne({ _id: STATE_META_ID })) as StateMeta | null;
  if (!meta) return null;
  const kvDocs = await db.collection<StrIdDoc>(STATE_KV_COLLECTION).find({}).toArray();
  const kvByKey = new Map<string, unknown>(kvDocs.map((d) => [String(d._id), d.value]));
  const keys = new Map<string, KeyState>();
  const data: AnyRec = {};
  const entries = Array.isArray(meta.keys) ? meta.keys : [];
  const loaded = await mapLimit(entries, concurrency, async ([key, kind]) => {
    if (kind === 'records') {
      const collection = collectionForKey(key);
      const docs = await db.collection<StrIdDoc>(collection).find({}).sort({ [ORDER]: 1 }).toArray();
      const { items, stored, snapshot } = decodeAll(docs);
      return { key, value: items as unknown, state: { kind: 'records', collection, stored, snapshot } as KeyState };
    }
    const value = kvByKey.get(key);
    return { key, value, state: { kind: 'kv', json: recordJson(value) } as KeyState };
  });
  for (const { key, value, state } of loaded) {
    keys.set(key, state);
    data[key] = value;
  }
  if (meta.hasRevision) data._stateRevision = meta.revision;
  return { doc: { _id: 'FULL_PMS_BACKUP', data, updatedAt: meta.updatedAt }, meta, keys };
}

export class CollectionStateStore {
  private keys = new Map<string, KeyState>();
  private revision = 0;
  private updatedAt = '';
  private indexed = false;
  private chain: Promise<unknown> = Promise.resolve();
  private readonly batchSize: number;
  private readonly loadConcurrency: number;
  private lastWrite: { at: string; documents: number; ms: number } | null = null;

  constructor(
    private readonly db: Db,
    private readonly opts: CollectionStateStoreOptions
  ) {
    this.batchSize = opts.batchSize ?? 500;
    this.loadConcurrency = opts.loadConcurrency ?? 8;
  }

  /** Revision and time of the stored state (cheap: one small document). */
  async head(): Promise<{ revision: number; updatedAt: string } | null> {
    const meta = await this.db
      .collection<StateMeta>(STATE_META_COLLECTION)
      .findOne({ _id: STATE_META_ID }, { projection: { revision: 1, updatedAt: 1 } });
    return meta ? { revision: Number(meta.revision || 0), updatedAt: String(meta.updatedAt || '') } : null;
  }

  /** Loads the whole state and remembers it as the base for the next write. */
  load(): Promise<StateDocument | null> {
    return this.serialized(() => this.loadUnlocked());
  }

  /**
   * Checks the tiny `pms_state_meta` head document and reloads the store when another process stored a newer
   * revision (or newer updatedAt at the same revision), or when the local record index was invalidated after an
   * error. Returns the reloaded StateDocument, or null when the caller's state is already current.
   */
  async syncIfBehind(localRevision: number, localUpdatedAt = ''): Promise<StateDocument | null> {
    const head = await this.head();
    if (!head) return null;
    const isBehind =
      !this.indexed ||
      head.revision > localRevision ||
      (head.revision === localRevision && Boolean(head.updatedAt) && head.updatedAt > localUpdatedAt);
    if (!isBehind) return null;
    return this.load();
  }

  /**
   * Writes `data` as the new state. `guardRevision`: the write is refused when the stored revision is newer than
   * this (another write already moved on). Background flushes pass the snapshot revision and get `skipped`;
   * authoritative writes pass their base revision and get a StateWriteConflictError from the database check.
   */
  persist(
    data: AnyRec,
    opts: { updatedAt: string; guardRevision: number; throwOnStale?: boolean; onlyKeys?: Set<string> }
  ): Promise<PersistResult> {
    return this.serialized(() => this.persistUnlocked(data, opts));
  }

  stats() {
    let records = 0;
    for (const s of this.keys.values()) if (s.kind === 'records') records += s.stored.size;
    return { keys: this.keys.size, records, revision: this.revision, lastWrite: this.lastWrite };
  }

  private serialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async loadUnlocked(): Promise<StateDocument | null> {
    const result = await readCollectionState(this.db, this.loadConcurrency);
    if (!result) {
      this.keys = new Map();
      this.revision = 0;
      this.updatedAt = '';
      this.indexed = true;
      return null;
    }
    this.keys = result.keys;
    this.revision = Number(result.meta.revision || 0);
    this.updatedAt = result.meta.updatedAt;
    this.indexed = true;
    return result.doc;
  }

  private async persistUnlocked(
    data: AnyRec,
    opts: { updatedAt: string; guardRevision: number; throwOnStale?: boolean; onlyKeys?: Set<string> }
  ): Promise<PersistResult> {
    if (!this.indexed) await this.loadUnlocked();
    const guard = Number.isFinite(opts.guardRevision) ? opts.guardRevision : 0;
    if (this.revision > guard) {
      if (opts.throwOnStale) {
        throw new StateWriteConflictError(`Stored state revision ${this.revision} is newer than ${guard}`, this.revision);
      }
      return { written: false, skipped: 'stale', revision: this.revision, documents: 0 };
    }

    const hasRevision = Object.prototype.hasOwnProperty.call(data, '_stateRevision');
    const nextRevision = hasRevision ? Number(data._stateRevision) || 0 : this.revision;
    const nextKeys = new Map<string, KeyState>();
    // Stored-record changes are applied only once the new state is accepted (see RecordDiff.commit).
    const commits: Array<() => void> = [];
    const writes: PlannedWrite[] = [];
    const kvOps: AnyRec[] = [];
    const clears: string[] = [];
    let documents = 0;

    const allKeys = new Set<string>([...this.keys.keys(), ...Object.keys(data)]);
    for (const key of allKeys) {
      if (DOCUMENT_ONLY_KEYS.has(key)) continue;
      const prev = this.keys.get(key);
      if (opts.onlyKeys && !opts.onlyKeys.has(key)) {
        if (prev) nextKeys.set(key, prev);
        continue;
      }
      const value = data[key];
      const present = Object.prototype.hasOwnProperty.call(data, key) && value !== undefined;
      if (!present) {
        if (prev?.kind === 'records') clears.push(prev.collection);
        if (prev?.kind === 'kv') kvOps.push({ deleteOne: { filter: { _id: key } } });
        continue;
      }
      const kind = storageKindFor(key, value);
      if (kind === 'records') {
        const collection = collectionForKey(key);
        if (prev?.kind === 'kv') kvOps.push({ deleteOne: { filter: { _id: key } } });
        const stored = prev?.kind === 'records' ? prev.stored : new Map<string, StoredRecord>();
        const diff = diffRecords(key, stored, value as AnyRec[], prev?.kind === 'records' ? prev.snapshot : undefined);
        const ops: AnyRec[] = [
          ...diff.upserts.map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })),
          ...diff.moves.map((m) => ({ updateOne: { filter: { _id: m._id }, update: { $set: { [ORDER]: m.order } } } })),
          ...diff.deletes.map((id) => ({ deleteOne: { filter: { _id: id } } })),
        ];
        if (ops.length) writes.push({ collection, ops });
        documents += ops.length;
        nextKeys.set(key, { kind: 'records', collection, stored: diff.next, snapshot: diff.snapshot });
        commits.push(diff.commit);
      } else {
        if (prev?.kind === 'records') clears.push(prev.collection);
        const json = recordJson(value);
        if (!(prev?.kind === 'kv' && prev.json === json)) {
          kvOps.push({ replaceOne: { filter: { _id: key }, replacement: { _id: key, value, updatedAt: opts.updatedAt }, upsert: true } });
        }
        nextKeys.set(key, { kind: 'kv', json });
      }
    }
    documents += kvOps.length + clears.length;

    if (documents === 0 && nextRevision === this.revision) {
      for (const c of commits) c();
      this.keys = nextKeys;
      this.updatedAt = opts.updatedAt;
      return { written: false, revision: this.revision, documents: 0 };
    }

    const meta: Omit<StateMeta, '_id' | 'writes'> = {
      revision: nextRevision,
      hasRevision,
      updatedAt: opts.updatedAt,
      keys: Array.from(nextKeys.entries())
        .map(([k, s]) => [k, s.kind] as [string, StorageKind])
        .sort((a, b) => a[0].localeCompare(b[0])),
    };

    const started = Date.now();
    const apply = async (session?: ClientSession) => {
      const metaCol = this.db.collection<StrIdDoc>(STATE_META_COLLECTION);
      const cas = await metaCol.updateOne(
        { _id: STATE_META_ID, $or: [{ revision: { $lte: guard } }, { revision: { $exists: false } }] },
        { $set: meta, $inc: { writes: 1 } },
        { session }
      );
      if (!cas.matchedCount) {
        const existing = await metaCol.findOne({ _id: STATE_META_ID }, { session, projection: { revision: 1 } });
        if (existing) {
          throw new StateWriteConflictError(
            `Another process stored revision ${existing.revision} (this write is based on ${guard})`,
            Number(existing.revision || 0)
          );
        }
        await metaCol.insertOne({ _id: STATE_META_ID, ...meta, writes: 1 }, { session });
      }
      for (const collection of clears) await this.db.collection(collection).deleteMany({}, { session });
      for (const w of writes) {
        for (let i = 0; i < w.ops.length; i += this.batchSize) {
          await this.db.collection(w.collection).bulkWrite(w.ops.slice(i, i + this.batchSize) as any, { ordered: true, session });
        }
      }
      for (let i = 0; i < kvOps.length; i += this.batchSize) {
        await this.db.collection(STATE_KV_COLLECTION).bulkWrite(kvOps.slice(i, i + this.batchSize) as any, { ordered: true, session });
      }
    };

    try {
      if (this.opts.transactions && this.opts.client) {
        const session = this.opts.client.startSession();
        try {
          await session.withTransaction(() => apply(session));
        } finally {
          await session.endSession().catch(() => undefined);
        }
      } else {
        await apply();
      }
    } catch (err) {
      // Memory still describes the last successful write; re-read the record index before the next write in case
      // part of this one reached the database (no-transaction mode).
      this.indexed = false;
      throw err;
    }

    for (const c of commits) c();
    this.keys = nextKeys;
    this.revision = nextRevision;
    this.updatedAt = opts.updatedAt;
    this.lastWrite = { at: opts.updatedAt, documents, ms: Date.now() - started };
    return { written: true, revision: nextRevision, documents };
  }
}
