/**
 * Shared steps of the copy migrations (002–009): copy the state keys of one domain from FULL_PMS_BACKUP into their
 * collections, verify the copy record by record, and remove it again.
 *
 * Copies are exact and repeatable: re-running a copy replaces every document by `_id` and removes documents that
 * are no longer in the source, so the collection always ends up equal to the source. FULL_PMS_BACKUP is only read.
 */
import type { Db } from 'mongodb';
import {
  STATE_COLLECTIONS,
  STATE_KV_COLLECTION,
  collectionDefForKey,
  type MigrationDomain,
} from '../db/collections';
import { decodeAll, encodeAll, storageKindFor } from '../db/stateCodec';
import { compareKey, storedKeys, validateKey, type KeyValidation, type Mismatch } from './migrationValidator';
import { MigrationError, type Migration, type MigrationContext, type VerifyReport } from './migrationRunner';

type AnyRec = Record<string, any>;
/** Documents whose _id is a string (state keys, record ids). */
type StrIdDoc = { _id: string; [field: string]: any };

const BATCH = 500;

/** Keys a domain migration owns: its registered keys, plus (for `withUnregistered`) every key the registry does not know. */
export function domainKeys(domain: MigrationDomain, data: AnyRec, withUnregistered: boolean): string[] {
  const keys = STATE_COLLECTIONS.filter((c) => c.domain === domain).map((c) => c.key);
  if (withUnregistered) {
    for (const k of storedKeys(data)) if (!collectionDefForKey(k)) keys.push(k);
  }
  return keys;
}

async function clearRecords(db: Db, key: string): Promise<number> {
  const def = collectionDefForKey(key);
  if (!def) return 0;
  return (await db.collection(def.collection).deleteMany({})).deletedCount;
}

async function writeKey(db: Db, key: string, value: unknown, present: boolean): Promise<number> {
  const def = collectionDefForKey(key);
  const kv = db.collection<StrIdDoc>(STATE_KV_COLLECTION);
  if (!present) {
    await kv.deleteOne({ _id: key });
    await clearRecords(db, key);
    return 0;
  }
  const kind = storageKindFor(key, value);
  if (kind === 'kv') {
    await kv.replaceOne({ _id: key }, { _id: key, value, updatedAt: new Date().toISOString() }, { upsert: true });
    await clearRecords(db, key);
    return 1;
  }
  const col = db.collection<StrIdDoc>(def!.collection);
  const docs = encodeAll(key, value as AnyRec[]);
  for (let i = 0; i < docs.length; i += BATCH) {
    await col.bulkWrite(
      docs.slice(i, i + BATCH).map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })),
      { ordered: false }
    );
  }
  const ids = docs.map((d) => d._id);
  await col.deleteMany({ _id: { $nin: ids } });
  await kv.deleteOne({ _id: key });
  return docs.length;
}

/** Reads one key back from the collections in the same shape it has in the state. */
export async function readKey(db: Db, key: string): Promise<{ records: AnyRec[] | null; kv: { present: boolean; value: unknown } }> {
  const def = collectionDefForKey(key);
  const kvDoc = await db.collection<StrIdDoc>(STATE_KV_COLLECTION).findOne({ _id: key });
  let records: AnyRec[] | null = null;
  if (def) {
    const docs = await db.collection<StrIdDoc>(def.collection).find({}).toArray();
    records = docs.length ? decodeAll(docs).items : [];
  }
  return { records, kv: { present: Boolean(kvDoc), value: kvDoc?.value } };
}

export async function verifyKeys(db: Db, keys: string[], data: AnyRec): Promise<VerifyReport> {
  const problems: Mismatch[] = [];
  const summary: AnyRec = {};
  for (const key of keys) {
    const present = Object.prototype.hasOwnProperty.call(data, key) && data[key] !== undefined;
    const back = await readKey(db, key);
    if (!present) {
      if ((back.records && back.records.length) || back.kv.present) problems.push({ key, problem: 'copy has data the source does not have' });
      continue;
    }
    const kind = storageKindFor(key, data[key]);
    if (kind === 'records') {
      if (back.kv.present) problems.push({ key, problem: 'also stored as a whole value' });
      problems.push(...compareKey(key, data[key], back.records ?? []));
      summary[key] = { records: (back.records ?? []).length };
    } else {
      if (back.records && back.records.length) problems.push({ key, problem: 'also stored as records' });
      if (!back.kv.present) problems.push({ key, problem: 'value missing' });
      else problems.push(...compareKey(key, data[key], back.kv.value));
      summary[key] = { value: true };
    }
  }
  return { ok: problems.length === 0, problems, summary };
}

export function copyDomainMigration(
  id: string,
  title: string,
  domain: MigrationDomain,
  opts: { withUnregistered?: boolean } = {}
): Migration {
  const withUnregistered = Boolean(opts.withUnregistered);
  return {
    id,
    title,
    touchesData: true,
    async up(ctx: MigrationContext) {
      const source = await ctx.source();
      const keys = domainKeys(domain, source.data, withUnregistered);
      const validations: KeyValidation[] = [];
      for (const key of keys) {
        const present = Object.prototype.hasOwnProperty.call(source.data, key) && source.data[key] !== undefined;
        if (present) {
          const v = validateKey(key, source.data[key]);
          validations.push(v);
          if (v.tooLarge.length) {
            throw new MigrationError(`${key}: record(s) above the 16 MB document limit`, { tooLarge: v.tooLarge });
          }
        }
      }
      if (!ctx.dryRun) {
        for (const key of keys) {
          const present = Object.prototype.hasOwnProperty.call(source.data, key) && source.data[key] !== undefined;
          const written = await writeKey(ctx.db, key, source.data[key], present);
          ctx.log(`  ${key}: ${present ? `${written} document(s)` : 'not in the state (collection emptied)'}`);
        }
      }
      return {
        sourceRevision: source.revision,
        sourceUpdatedAt: source.updatedAt,
        keys: validations.map((v) => ({
          key: v.key,
          kind: v.kind,
          records: v.records,
          hotels: v.hotels,
          ...(v.repeatedIds.length ? { repeatedIds: v.repeatedIds.slice(0, 50), repeatedIdCount: v.repeatedIds.length } : {}),
          ...(v.withoutId ? { withoutId: v.withoutId } : {}),
          ...(v.nested ? { storedNested: v.nested } : {}),
          ...(v.notAnArrayOfObjects ? { storedWhole: true } : {}),
        })),
      };
    },
    async verify(ctx: MigrationContext) {
      const source = await ctx.source();
      return verifyKeys(ctx.db, domainKeys(domain, source.data, withUnregistered), source.data);
    },
    async down(ctx: MigrationContext) {
      const cleared: AnyRec = {};
      for (const def of STATE_COLLECTIONS.filter((c) => c.domain === domain)) {
        cleared[def.key] = await clearRecords(ctx.db, def.key);
        await ctx.db.collection<StrIdDoc>(STATE_KV_COLLECTION).deleteOne({ _id: def.key });
      }
      if (withUnregistered) {
        const registered = STATE_COLLECTIONS.map((c) => c.key);
        const res = await ctx.db.collection<StrIdDoc>(STATE_KV_COLLECTION).deleteMany({ _id: { $nin: registered } });
        cleared.unregisteredValues = res.deletedCount;
      }
      return { cleared };
    },
  };
}
