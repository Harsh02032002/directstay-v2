/**
 * Read-only comparison of the state in the collections with the FULL_PMS_BACKUP document, key by key and hotel by
 * hotel (record counts, content hashes, order). Used by migration 010 and by `npm run migrate -- verify`.
 */
import type { Db } from 'mongodb';
import { readCollectionState } from '../db/collectionStateStore';
import { storedKeys, compareKey, type Mismatch } from './migrationValidator';
import type { SourceState, VerifyReport } from './migrationRunner';

export async function verifyCollectionsAgainstSource(db: Db, source: SourceState): Promise<VerifyReport> {
  const stored = await readCollectionState(db);
  if (!stored) return { ok: false, problems: [{ problem: 'pms_state_meta has no state record' }] };
  const problems: Mismatch[] = [];
  const copy = stored.doc.data;
  const keys = new Set<string>([...storedKeys(source.data), ...storedKeys(copy)]);
  let records = 0;
  for (const key of keys) {
    if (!(key in source.data)) {
      problems.push({ key, problem: 'only in the collections' });
      continue;
    }
    if (!(key in copy)) {
      problems.push({ key, problem: 'missing from the collections' });
      continue;
    }
    problems.push(...compareKey(key, source.data[key], copy[key]));
    if (Array.isArray(copy[key])) records += copy[key].length;
  }
  const srcHasRev = Object.prototype.hasOwnProperty.call(source.data, '_stateRevision');
  if (srcHasRev && Number(copy._stateRevision) !== source.revision) {
    problems.push({ key: '_stateRevision', problem: 'revision differs', expected: source.revision, actual: copy._stateRevision });
  }
  return { ok: problems.length === 0, problems, summary: { keys: keys.size, records, revision: stored.meta.revision } };
}
