/**
 * A small in-memory stand-in for the MongoDB driver's Db / Collection, for unit tests of the storage code without a
 * database server. It supports exactly the operations and filter / update operators the storage, migration and
 * index code uses. Values are copied the way BSON would store them (undefined becomes null).
 *
 * Real-database behaviour (transactions, indexes, BSON limits) is tested in CI against MongoDB (tests/migration).
 */
type AnyRec = Record<string, any>;

function bsonClone(v: any): any {
  if (v === undefined) return null;
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof Date) return new Date(v.getTime());
  if (Array.isArray(v)) return v.map(bsonClone);
  const out: AnyRec = {};
  for (const k of Object.keys(v)) out[k] = bsonClone(v[k]);
  return out;
}

function cmp(a: any, b: any): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

function matchesValue(value: any, cond: any): boolean {
  if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date) && Object.keys(cond).some((k) => k.startsWith('$'))) {
    for (const [op, arg] of Object.entries(cond)) {
      if (op === '$lte' && !(value !== undefined && value !== null && cmp(value, arg) <= 0)) return false;
      if (op === '$lt' && !(value !== undefined && value !== null && cmp(value, arg) < 0)) return false;
      if (op === '$gte' && !(value !== undefined && value !== null && cmp(value, arg) >= 0)) return false;
      if (op === '$gt' && !(value !== undefined && value !== null && cmp(value, arg) > 0)) return false;
      if (op === '$exists' && (value !== undefined) !== Boolean(arg)) return false;
      if (op === '$in' && !(arg as any[]).includes(value)) return false;
      if (op === '$nin' && (arg as any[]).includes(value)) return false;
      if (op === '$ne' && value === arg) return false;
    }
    return true;
  }
  return value === cond;
}

export function matches(doc: AnyRec, filter: AnyRec = {}): boolean {
  for (const [k, cond] of Object.entries(filter)) {
    if (k === '$or') {
      if (!(cond as AnyRec[]).some((f) => matches(doc, f))) return false;
      continue;
    }
    if (k === '$and') {
      if (!(cond as AnyRec[]).every((f) => matches(doc, f))) return false;
      continue;
    }
    const value = k.split('.').reduce((acc: any, part) => (acc == null ? undefined : acc[part]), doc);
    if (!matchesValue(value, cond)) return false;
  }
  return true;
}

function applyUpdate(doc: AnyRec, update: AnyRec): void {
  for (const [k, v] of Object.entries(update.$set || {})) doc[k] = bsonClone(v);
  for (const [k, v] of Object.entries(update.$inc || {})) doc[k] = (Number(doc[k]) || 0) + Number(v);
  for (const k of Object.keys(update.$unset || {})) delete doc[k];
}

export class MemoryCollection {
  docs: AnyRec[] = [];
  indexList: AnyRec[] = [{ name: '_id_', key: { _id: 1 } }];
  /** Number of write operations that changed documents (for "how much was written" assertions). */
  writes = 0;
  /** Makes the next N write calls throw (failure injection). */
  failWrites = 0;

  constructor(readonly name: string) {}

  private checkFail() {
    if (this.failWrites > 0) {
      this.failWrites--;
      throw new Error(`injected write failure on ${this.name}`);
    }
  }

  private findIdx(filter: AnyRec) {
    return this.docs.findIndex((d) => matches(d, filter));
  }

  async findOne(filter: AnyRec = {}, opts: AnyRec = {}) {
    const d = this.docs.find((x) => matches(x, filter));
    if (!d) return null;
    const copy = bsonClone(d);
    if (opts.projection) {
      const keep = Object.keys(opts.projection).filter((k) => opts.projection[k]);
      if (keep.length) {
        const out: AnyRec = { _id: copy._id };
        for (const k of keep) if (k in copy) out[k] = copy[k];
        return out;
      }
    }
    return copy;
  }

  find(filter: AnyRec = {}) {
    let list = this.docs.filter((d) => matches(d, filter)).map(bsonClone);
    const cursor = {
      sort(spec: AnyRec) {
        const keys = Object.entries(spec);
        list = [...list].sort((a, b) => {
          for (const [k, dir] of keys) {
            const c = cmp(a[k], b[k]) * (Number(dir) < 0 ? -1 : 1);
            if (c) return c;
          }
          return 0;
        });
        return cursor;
      },
      limit(n: number) {
        list = list.slice(0, n);
        return cursor;
      },
      async toArray() {
        return list;
      },
    };
    return cursor;
  }

  async insertOne(doc: AnyRec) {
    this.checkFail();
    if (this.docs.some((d) => d._id === doc._id)) {
      const err: any = new Error(`E11000 duplicate key ${this.name} _id ${doc._id}`);
      err.code = 11000;
      throw err;
    }
    this.docs.push(bsonClone(doc));
    this.writes++;
    return { acknowledged: true, insertedId: doc._id };
  }

  async replaceOne(filter: AnyRec, doc: AnyRec, opts: AnyRec = {}) {
    this.checkFail();
    const i = this.findIdx(filter);
    if (i >= 0) {
      this.docs[i] = bsonClone({ ...doc, _id: this.docs[i]._id });
      this.writes++;
      return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
    }
    if (opts.upsert) {
      this.docs.push(bsonClone(doc._id === undefined ? { ...doc, _id: filter._id } : doc));
      this.writes++;
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
    }
    return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
  }

  async updateOne(filter: AnyRec, update: AnyRec, opts: AnyRec = {}) {
    this.checkFail();
    const i = this.findIdx(filter);
    if (i >= 0) {
      applyUpdate(this.docs[i], update);
      this.writes++;
      return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
    }
    if (opts.upsert) {
      const created: AnyRec = {};
      for (const [k, v] of Object.entries(filter)) if (!k.startsWith('$')) created[k] = v;
      applyUpdate(created, update);
      this.docs.push(created);
      this.writes++;
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
    }
    return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
  }

  async findOneAndUpdate(filter: AnyRec, update: AnyRec) {
    const i = this.findIdx(filter);
    if (i < 0) return null;
    applyUpdate(this.docs[i], update);
    this.writes++;
    return bsonClone(this.docs[i]);
  }

  async deleteOne(filter: AnyRec) {
    this.checkFail();
    const i = this.findIdx(filter);
    if (i >= 0) {
      this.docs.splice(i, 1);
      this.writes++;
      return { deletedCount: 1 };
    }
    return { deletedCount: 0 };
  }

  async deleteMany(filter: AnyRec = {}) {
    this.checkFail();
    const before = this.docs.length;
    this.docs = this.docs.filter((d) => !matches(d, filter));
    const deletedCount = before - this.docs.length;
    if (deletedCount) this.writes++;
    return { deletedCount };
  }

  async bulkWrite(ops: AnyRec[]) {
    this.checkFail();
    for (const op of ops) {
      if (op.replaceOne) await this.replaceOne(op.replaceOne.filter, op.replaceOne.replacement, op.replaceOne);
      else if (op.updateOne) await this.updateOne(op.updateOne.filter, op.updateOne.update, op.updateOne);
      else if (op.deleteOne) await this.deleteOne(op.deleteOne.filter);
      else if (op.insertOne) await this.insertOne(op.insertOne.document);
      else throw new Error(`unsupported bulk op ${Object.keys(op)[0]}`);
    }
    return { ok: 1 };
  }

  async countDocuments(filter: AnyRec = {}) {
    return this.docs.filter((d) => matches(d, filter)).length;
  }

  async estimatedDocumentCount() {
    return this.docs.length;
  }

  async createIndexes(defs: AnyRec[]) {
    for (const d of defs) if (!this.indexList.some((i) => i.name === d.name)) this.indexList.push({ name: d.name, key: d.key });
    return defs.map((d) => d.name);
  }

  async indexes() {
    return this.indexList.map((i) => ({ ...i }));
  }
}

export class MemoryDb {
  readonly collections = new Map<string, MemoryCollection>();
  dropped: string[] = [];

  constructor(readonly databaseName = 'directstay_unit_test') {}

  collection(name: string): any {
    if (!this.collections.has(name)) this.collections.set(name, new MemoryCollection(name));
    const col: any = this.collections.get(name)!;
    col.drop = async () => {
      this.collections.delete(name);
      this.dropped.push(name);
      return true;
    };
    return col;
  }

  async createCollection(name: string) {
    if (this.collections.has(name)) {
      const err: any = new Error(`Collection ${name} already exists`);
      err.codeName = 'NamespaceExists';
      throw err;
    }
    this.collection(name);
    return this.collection(name);
  }

  listCollections() {
    const names = Array.from(this.collections.keys());
    return { toArray: async () => names.map((name) => ({ name })) };
  }

  /** Raw documents of a collection (no copy) for assertions. */
  docs(name: string): AnyRec[] {
    return this.collections.get(name)?.docs ?? [];
  }

  /** Total write operations per collection since the last reset. */
  writeCounts(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [n, c] of this.collections) if (c.writes) out[n] = c.writes;
    return out;
  }

  resetWriteCounts(): void {
    for (const c of this.collections.values()) c.writes = 0;
  }
}
