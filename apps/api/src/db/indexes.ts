/**
 * Indexes of the per-entity state collections. Created by migration 001 and checked again on every migration run.
 * `createIndexes` is idempotent: an index that already exists with the same definition is left as it is.
 *
 * Indexes of the collections that were already authoritative (invoice_registry, payment_ledger, audit_logs, ...)
 * are created by their own modules at startup; docs/DATABASE_INDEXES.md lists both.
 */
import type { Db } from 'mongodb';
import {
  RECORD_COLLECTION_INDEXES,
  STATE_COLLECTIONS,
  MIGRATION_HISTORY_COLLECTION,
  type IndexDef,
} from './collections';

export interface CollectionIndexPlan {
  collection: string;
  indexes: IndexDef[];
}

export function stateIndexPlan(): CollectionIndexPlan[] {
  const plan: CollectionIndexPlan[] = STATE_COLLECTIONS.map((def) => ({
    collection: def.collection,
    indexes: [...RECORD_COLLECTION_INDEXES, ...(def.indexes || [])],
  }));
  plan.push({ collection: MIGRATION_HISTORY_COLLECTION, indexes: [{ name: 'status_appliedAt', key: { status: 1, appliedAt: -1 } }] });
  return plan;
}

async function existingCollections(db: Db): Promise<Set<string>> {
  const list = await db.listCollections({}, { nameOnly: true }).toArray();
  return new Set(list.map((c) => c.name));
}

/** Creates missing collections and indexes. Returns what was created. */
export async function ensureStateCollectionsAndIndexes(db: Db): Promise<{ collections: string[]; indexes: number }> {
  const existing = await existingCollections(db);
  const created: string[] = [];
  let indexes = 0;
  for (const { collection, indexes: defs } of stateIndexPlan()) {
    if (!existing.has(collection)) {
      await db.createCollection(collection).catch((err: any) => {
        if (err?.codeName !== 'NamespaceExists') throw err;
      });
      created.push(collection);
    }
    if (defs.length) {
      await db.collection(collection).createIndexes(
        defs.map((i) => ({
          key: i.key,
          name: i.name,
          ...(i.unique ? { unique: true } : {}),
          ...(i.partialFilterExpression ? { partialFilterExpression: i.partialFilterExpression } : {}),
        }))
      );
      indexes += defs.length;
    }
  }
  return { collections: created, indexes };
}

/** Index names per collection that are missing (used by verification). */
export async function missingIndexes(db: Db): Promise<Array<{ collection: string; index: string }>> {
  const missing: Array<{ collection: string; index: string }> = [];
  for (const { collection, indexes } of stateIndexPlan()) {
    const have = new Set(
      (await db.collection(collection).indexes().catch(() => [] as Array<{ name?: string }>)).map((i) => String(i.name))
    );
    for (const i of indexes) if (!have.has(i.name)) missing.push({ collection, index: i.name });
  }
  return missing;
}
