/**
 * 010-activate-collection-storage: switches the database to collection storage.
 *
 * Preconditions (otherwise nothing is changed):
 *  - 002–009 are applied and verified;
 *  - they copied exactly the FULL_PMS_BACKUP that is in the database now (same revision and time), i.e. nothing was
 *    written after the copy. The app must be stopped while migrating.
 *
 * Writes pms_state_meta (revision, which key is stored how) and the storage marker. From then on only a server
 * started with STATE_STORAGE=collections accepts this database. FULL_PMS_BACKUP is left as it is (frozen copy).
 * Undo: rollbackMigration.leaveCollectionStorage (exports any later changes back into FULL_PMS_BACKUP first).
 */
import { STATE_META_COLLECTION, STATE_META_ID } from '../db/collections';
import { storageKindFor } from '../db/stateCodec';
import { readStorageMarker, writeStorageMarker } from '../db/storageMode';
import { appliedMigrations, loadSourceState, MigrationError, type Migration } from './migrationRunner';
import { storedKeys } from './migrationValidator';
import { leaveCollectionStorage } from './rollbackMigration';
import { verifyCollectionsAgainstSource } from './verifyMigration';

type AnyRec = Record<string, any>;
/** Documents whose _id is a string (state keys, record ids). */
type StrIdDoc = { _id: string; [field: string]: any };

export const COPY_MIGRATION_IDS = [
  '002-migrate-hotels-users',
  '003-migrate-rooms',
  '004-migrate-bookings-stays',
  '005-migrate-guest-services',
  '006-migrate-pos',
  '007-migrate-billing',
  '008-migrate-finance',
  '009-migrate-operations',
];

const migration: Migration = {
  id: '010-activate-collection-storage',
  title: 'Switch the database to collection storage (state revision + storage marker)',
  touchesData: true,
  async up(ctx) {
    const source = await ctx.source();
    const keys = storedKeys(source.data)
      .map((k) => [k, storageKindFor(k, source.data[k])] as [string, 'records' | 'kv'])
      .sort((a, b) => a[0].localeCompare(b[0]));
    if (ctx.dryRun) return { dryRun: true, revision: source.revision, keys: keys.length };

    const applied = await appliedMigrations(ctx.db);
    for (const id of COPY_MIGRATION_IDS) {
      const h = applied.get(id);
      if (!h || h.status !== 'applied') throw new MigrationError(`${id} has not been applied`);
      if (h.sourceRevision !== source.revision || h.sourceUpdatedAt !== source.updatedAt) {
        throw new MigrationError(
          `${id} copied revision ${h.sourceRevision} (${h.sourceUpdatedAt}); the state is now revision ${source.revision} ` +
            `(${source.updatedAt}). Roll back to 001 and run the migrations again with the app stopped.`
        );
      }
    }
    // The state must not have changed while this run was copying.
    const now = await loadSourceState(ctx.db);
    if (!now || now.revision !== source.revision || now.updatedAt !== source.updatedAt) {
      throw new MigrationError('FULL_PMS_BACKUP changed during the migration run. Is the app still running? Stop it, roll back to 001 and run again.');
    }

    const meta: AnyRec = {
      _id: STATE_META_ID,
      revision: source.revision,
      hasRevision: Object.prototype.hasOwnProperty.call(source.data, '_stateRevision'),
      updatedAt: source.updatedAt || new Date().toISOString(),
      keys,
      writes: 0,
      activatedAt: new Date().toISOString(),
    };
    await ctx.db.collection<StrIdDoc>(STATE_META_COLLECTION).replaceOne({ _id: STATE_META_ID }, meta, { upsert: true });
    await writeStorageMarker(ctx.db, 'collections', migration.id, source.revision);
    return { revision: source.revision, keys: keys.length, records: keys.filter(([, k]) => k === 'records').length };
  },
  async verify(ctx) {
    const source = await ctx.source();
    const report = await verifyCollectionsAgainstSource(ctx.db, source);
    const marker = await readStorageMarker(ctx.db);
    if (marker?.mode !== 'collections') report.problems.push({ problem: 'storage marker is not "collections"' });
    report.ok = report.problems.length === 0;
    return report;
  },
  async down(ctx) {
    return leaveCollectionStorage(ctx.db, `${migration.id} (rollback)`);
  },
};

export default migration;
