/**
 * Storage marker: which format a database's PMS state is in. Written only by the migrations
 * (010-activate-collection-storage sets "collections", rollback sets it back to "document").
 *
 * The server checks it against STATE_STORAGE before reading or writing any state. A mismatch stops the server: a
 * migrated database written in the old single-document format (or the reverse) would silently lose every change made
 * in the other format.
 */
import type { Db } from 'mongodb';
import { STATE_META_COLLECTION, STORAGE_MARKER_ID } from './collections';

export type StateStorageMode = 'document' | 'collections';

export interface StorageMarker {
  _id: string;
  mode: StateStorageMode;
  changedAt: string;
  /** Migration or tool that set the marker. */
  by: string;
  /** State revision at the moment of the switch. */
  revision?: number;
}

export class StorageModeMismatchError extends Error {
  readonly code = 'storage_mode_mismatch';
  constructor(
    readonly requested: StateStorageMode,
    readonly stored: StateStorageMode
  ) {
    super(
      requested === 'collections'
        ? 'STATE_STORAGE=collections, but this database still keeps the state in the FULL_PMS_BACKUP document. ' +
            'Run the migrations first (npm run migrate -- up), or start with STATE_STORAGE=document.'
        : 'This database keeps the state in per-entity collections (it was migrated). Start with ' +
            'STATE_STORAGE=collections, or move it back first (npm run migrate -- rollback-storage).'
    );
    this.name = 'StorageModeMismatchError';
  }
}

export async function readStorageMarker(db: Db): Promise<StorageMarker | null> {
  return (await db.collection<StorageMarker>(STATE_META_COLLECTION).findOne({ _id: STORAGE_MARKER_ID })) as StorageMarker | null;
}

/** The mode the database is in: the marker, or "document" when no migration has run. */
export async function storedStorageMode(db: Db): Promise<StateStorageMode> {
  const marker = await readStorageMarker(db);
  return marker?.mode === 'collections' ? 'collections' : 'document';
}

/** Throws StorageModeMismatchError unless the database is in the requested mode. */
export async function assertStorageMode(db: Db, requested: StateStorageMode): Promise<void> {
  const stored = await storedStorageMode(db);
  if (stored !== requested) throw new StorageModeMismatchError(requested, stored);
}

export async function writeStorageMarker(
  db: Db,
  mode: StateStorageMode,
  by: string,
  revision?: number
): Promise<StorageMarker> {
  const marker: StorageMarker = { _id: STORAGE_MARKER_ID, mode, changedAt: new Date().toISOString(), by, ...(revision !== undefined ? { revision } : {}) };
  await db.collection<StorageMarker>(STATE_META_COLLECTION).replaceOne({ _id: STORAGE_MARKER_ID }, marker, { upsert: true });
  return marker;
}
