/**
 * 001-create-collections: creates the per-entity collections (pms_*), pms_state_meta / pms_state_kv and their
 * indexes. No data is copied. Undo drops only the empty collections this migration owns; a collection that still
 * holds documents is left alone (the copy migrations are undone first).
 */
import { STATE_COLLECTIONS, STATE_KV_COLLECTION, STATE_META_COLLECTION } from '../db/collections';
import { ensureStateCollectionsAndIndexes, missingIndexes } from '../db/indexes';
import type { Migration } from './migrationRunner';

const migration: Migration = {
  id: '001-create-collections',
  title: 'Create the per-entity collections and their indexes',
  touchesData: false,
  async up(ctx) {
    if (ctx.dryRun) return { collections: STATE_COLLECTIONS.length, dryRun: true };
    const created = await ensureStateCollectionsAndIndexes(ctx.db);
    for (const name of [STATE_META_COLLECTION, STATE_KV_COLLECTION]) {
      await ctx.db.createCollection(name).catch((err: any) => {
        if (err?.codeName !== 'NamespaceExists') throw err;
      });
    }
    return { created: created.collections.length, indexes: created.indexes };
  },
  async verify(ctx) {
    const missing = await missingIndexes(ctx.db);
    return { ok: missing.length === 0, problems: missing.map((m) => ({ ...m, problem: 'index missing' })) };
  },
  async down(ctx) {
    const dropped: string[] = [];
    const kept: string[] = [];
    for (const name of [...STATE_COLLECTIONS.map((c) => c.collection), STATE_KV_COLLECTION]) {
      const count = await ctx.db.collection(name).estimatedDocumentCount().catch(() => 0);
      if (count > 0) {
        kept.push(name);
        continue;
      }
      if (await ctx.db.collection(name).drop().catch(() => false)) dropped.push(name);
    }
    return { dropped: dropped.length, keptBecauseNotEmpty: kept };
  },
};

export default migration;
