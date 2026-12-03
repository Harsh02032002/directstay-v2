/**
 * Moves a database from collection storage back to the single FULL_PMS_BACKUP document.
 *
 * If anything was written since the switch (`pms_state_meta.writes` > 0), the current state is assembled from the
 * collections and written into FULL_PMS_BACKUP first, after the old document has been saved in pms_state_snapshots.
 * The written document is read back and compared before the storage marker is switched, so a failed export leaves
 * the database in collection storage, unchanged.
 */
import type { Db } from 'mongodb';
import { STATE_META_COLLECTION, STATE_META_ID } from '../db/collections';
import { readCollectionState } from '../db/collectionStateStore';
import { readStorageMarker, writeStorageMarker } from '../db/storageMode';
import { saveStateSnapshot } from './stateBackup';
import { loadSourceState, MigrationError } from './migrationRunner';
import { verifyCollectionsAgainstSource } from './verifyMigration';

type AnyRec = Record<string, any>;
/** Documents whose _id is a string (state keys, record ids). */
type StrIdDoc = { _id: string; [field: string]: any };

export async function exportCollectionsToDocument(db: Db): Promise<{ snapshot: string | null; revision: number; keys: number }> {
  const stored = await readCollectionState(db);
  if (!stored) throw new MigrationError('There is no state in the collections to export.');
  const snapshot = await saveStateSnapshot(db, `pre-export-to-document__${new Date().toISOString()}`);
  await db.collection<StrIdDoc>('pms_app_state').replaceOne(
    { _id: 'FULL_PMS_BACKUP' },
    { _id: 'FULL_PMS_BACKUP', data: stored.doc.data, updatedAt: stored.doc.updatedAt || new Date().toISOString() },
    { upsert: true }
  );
  const written = await loadSourceState(db);
  if (!written) throw new MigrationError('FULL_PMS_BACKUP could not be read back after the export.');
  const check = await verifyCollectionsAgainstSource(db, written);
  if (!check.ok) {
    throw new MigrationError('FULL_PMS_BACKUP differs from the collections after the export', { problems: check.problems.slice(0, 50) });
  }
  return { snapshot, revision: Number(stored.meta.revision || 0), keys: stored.meta.keys.length };
}

/** Undo of migration 010. Safe to call twice. */
export async function leaveCollectionStorage(db: Db, by: string): Promise<AnyRec> {
  const marker = await readStorageMarker(db);
  const meta: AnyRec | null = await db.collection<StrIdDoc>(STATE_META_COLLECTION).findOne({ _id: STATE_META_ID });
  let exported: AnyRec | null = null;
  if (meta && Number(meta.writes || 0) > 0) exported = await exportCollectionsToDocument(db);
  await db.collection<StrIdDoc>(STATE_META_COLLECTION).deleteOne({ _id: STATE_META_ID });
  await writeStorageMarker(db, 'document', by, meta ? Number(meta.revision || 0) : undefined);
  return {
    previousMode: marker?.mode ?? 'document',
    writesSinceSwitch: Number(meta?.writes || 0),
    exported,
  };
}
