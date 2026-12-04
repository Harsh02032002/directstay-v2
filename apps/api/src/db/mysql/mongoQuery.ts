/**
 * The MongoDB query language subset the DirectStay routes use, evaluated in JavaScript on documents read from MySQL:
 * filters, update operators, projections, sorting and the few aggregation stages in use. SQL narrows the rows first
 * (by _id / hotelId / indexed fields, see docCollection.ts); this module decides exactly, with MongoDB semantics, so
 * the routes behave as they did on MongoDB.
 */

type AnyRec = Record<string, any>;

const isPlainObject = (v: unknown): v is AnyRec =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof RegExp) && !Buffer.isBuffer(v);

const isOperatorObject = (v: unknown): v is AnyRec => isPlainObject(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => k.startsWith('$'));

/** Every value reachable at a dotted path; arrays on the way are expanded (MongoDB semantics). */
export function valuesAtPath(doc: unknown, path: string): unknown[] {
  const parts = path.split('.');
  let current: unknown[] = [doc];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const next: unknown[] = [];
    for (const v of current) {
      if (Array.isArray(v)) {
        if (/^\d+$/.test(part)) {
          next.push(v[Number(part)]);
        } else {
          for (const el of v) if (isPlainObject(el) && part in el) next.push(el[part]);
        }
      } else if (isPlainObject(v)) {
        if (part in v) next.push(v[part]);
        else next.push(undefined);
      } else {
        next.push(undefined);
      }
    }
    current = next;
  }
  return current;
}

export function getPath(doc: unknown, path: string): unknown {
  let cur: any = doc;
  for (const part of path.split('.')) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[part];
  }
  return cur;
}

export function setPath(doc: AnyRec, path: string, value: unknown): void {
  const parts = path.split('.');
  let cur: any = doc;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (cur[p] === null || cur[p] === undefined || typeof cur[p] !== 'object') cur[p] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = value;
}

export function unsetPath(doc: AnyRec, path: string): void {
  const parts = path.split('.');
  let cur: any = doc;
  for (let i = 0; i < parts.length - 1; i++) {
    cur = cur?.[parts[i]];
    if (cur === null || cur === undefined || typeof cur !== 'object') return;
  }
  delete cur[parts[parts.length - 1]];
}

/** MongoDB BSON type order, used for sorting and comparisons. */
function typeRank(v: unknown): number {
  if (v === undefined || v === null) return 1;
  if (typeof v === 'number' || typeof v === 'bigint') return 2;
  if (typeof v === 'string') return 3;
  if (Array.isArray(v)) return 5;
  if (Buffer.isBuffer(v)) return 6;
  if (typeof v === 'boolean') return 8;
  if (v instanceof Date) return 9;
  if (v instanceof RegExp) return 11;
  return 4; // object
}

export function compareValues(a: unknown, b: unknown): number {
  const ra = typeRank(a);
  const rb = typeRank(b);
  if (ra !== rb) return ra - rb;
  switch (ra) {
    case 1:
      return 0;
    case 2:
      return Number(a) < Number(b) ? -1 : Number(a) > Number(b) ? 1 : 0;
    case 3:
      return (a as string) < (b as string) ? -1 : (a as string) > (b as string) ? 1 : 0;
    case 8:
      return Number(a) - Number(b);
    case 9:
      return (a as Date).getTime() - (b as Date).getTime();
    case 5: {
      const x = a as unknown[];
      const y = b as unknown[];
      for (let i = 0; i < Math.min(x.length, y.length); i++) {
        const c = compareValues(x[i], y[i]);
        if (c) return c;
      }
      return x.length - y.length;
    }
    default: {
      const sa = JSON.stringify(a);
      const sb = JSON.stringify(b);
      return sa < sb ? -1 : sa > sb ? 1 : 0;
    }
  }
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Buffer.isBuffer(a) && Buffer.isBuffer(b)) return a.equals(b);
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  if (isPlainObject(a) && isPlainObject(b)) {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && deepEqual(a[k], b[k]));
  }
  return false;
}

/** Equality the way a MongoDB query applies it: an array field matches when it equals or contains the value. */
function equalsQuery(fieldValue: unknown, expected: unknown): boolean {
  if (expected instanceof RegExp) {
    if (typeof fieldValue === 'string') return expected.test(fieldValue);
    if (Array.isArray(fieldValue)) return fieldValue.some((v) => typeof v === 'string' && expected.test(v));
    return false;
  }
  if (expected === null) return fieldValue === null || fieldValue === undefined;
  if (deepEqual(fieldValue, expected)) return true;
  if (Array.isArray(fieldValue)) return fieldValue.some((v) => deepEqual(v, expected));
  return false;
}

function comparable(a: unknown, b: unknown): boolean {
  return typeRank(a) === typeRank(b) && a !== undefined && a !== null;
}

function anyValue(values: unknown[], test: (v: unknown) => boolean): boolean {
  for (const v of values) {
    if (test(v)) return true;
    if (Array.isArray(v) && v.some(test)) return true;
  }
  return false;
}

function matchOperators(values: unknown[], ops: AnyRec): boolean {
  for (const [op, arg] of Object.entries(ops)) {
    switch (op) {
      case '$eq':
        if (!values.some((v) => equalsQuery(v, arg))) return false;
        break;
      case '$ne':
        if (values.some((v) => equalsQuery(v, arg))) return false;
        break;
      case '$in':
        if (!Array.isArray(arg) || !values.some((v) => arg.some((x: unknown) => equalsQuery(v, x)))) return false;
        break;
      case '$nin':
        if (Array.isArray(arg) && values.some((v) => arg.some((x: unknown) => equalsQuery(v, x)))) return false;
        break;
      case '$gt':
        if (!anyValue(values, (v) => comparable(v, arg) && compareValues(v, arg) > 0)) return false;
        break;
      case '$gte':
        if (!anyValue(values, (v) => comparable(v, arg) && compareValues(v, arg) >= 0)) return false;
        break;
      case '$lt':
        if (!anyValue(values, (v) => comparable(v, arg) && compareValues(v, arg) < 0)) return false;
        break;
      case '$lte':
        if (!anyValue(values, (v) => comparable(v, arg) && compareValues(v, arg) <= 0)) return false;
        break;
      case '$exists': {
        const exists = values.some((v) => v !== undefined);
        if (Boolean(arg) !== exists) return false;
        break;
      }
      case '$regex': {
        const re = arg instanceof RegExp ? arg : new RegExp(String(arg), String(ops.$options || ''));
        if (!values.some((v) => equalsQuery(v, re))) return false;
        break;
      }
      case '$options':
        break;
      case '$size':
        if (!values.some((v) => Array.isArray(v) && v.length === Number(arg))) return false;
        break;
      case '$not':
        if (matchOperators(values, isOperatorObject(arg) ? arg : { $regex: arg })) return false;
        break;
      case '$all':
        if (!Array.isArray(arg) || !arg.every((x: unknown) => values.some((v) => equalsQuery(v, x)))) return false;
        break;
      case '$elemMatch':
        if (
          !values.some(
            (v) =>
              Array.isArray(v) &&
              v.some((el) => (isOperatorObject(arg) ? matchOperators([el], arg) : isPlainObject(el) && matchesFilter(el, arg)))
          )
        )
          return false;
        break;
      default:
        throw new Error(`Query operator ${op} is not supported by the MySQL storage`);
    }
  }
  return true;
}

/** True when `doc` matches the MongoDB filter. */
export function matchesFilter(doc: AnyRec, filter: AnyRec | undefined | null): boolean {
  if (!filter) return true;
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or') {
      if (!Array.isArray(cond) || !cond.some((f) => matchesFilter(doc, f))) return false;
      continue;
    }
    if (key === '$and') {
      if (!Array.isArray(cond) || !cond.every((f) => matchesFilter(doc, f))) return false;
      continue;
    }
    if (key === '$nor') {
      if (Array.isArray(cond) && cond.some((f) => matchesFilter(doc, f))) return false;
      continue;
    }
    if (key === '$comment') continue;
    if (key.startsWith('$')) throw new Error(`Query operator ${key} is not supported by the MySQL storage`);
    const values = valuesAtPath(doc, key);
    if (isOperatorObject(cond)) {
      if (!matchOperators(values, cond)) return false;
    } else if (!values.some((v) => equalsQuery(v, cond))) {
      return false;
    }
  }
  return true;
}

/** Fields an upsert copies from the filter into the new document (plain equality conditions). */
export function equalityFields(filter: AnyRec | undefined | null): AnyRec {
  const out: AnyRec = {};
  if (!filter) return out;
  for (const [k, v] of Object.entries(filter)) {
    if (k === '$and' && Array.isArray(v)) {
      for (const f of v) Object.assign(out, equalityFields(f));
      continue;
    }
    if (k.startsWith('$')) continue;
    if (isOperatorObject(v)) {
      if ('$eq' in v) out[k] = v.$eq;
      continue;
    }
    if (v instanceof RegExp) continue;
    out[k] = v;
  }
  return out;
}

export function isUpdateDocument(update: AnyRec): boolean {
  return Object.keys(update).some((k) => k.startsWith('$'));
}

/** Applies MongoDB update operators to `doc` in place. */
export function applyUpdate(doc: AnyRec, update: AnyRec, isInsert: boolean): void {
  for (const [op, spec] of Object.entries(update)) {
    if (!spec || typeof spec !== 'object') continue;
    switch (op) {
      case '$set':
        for (const [p, v] of Object.entries(spec)) setPath(doc, p, v);
        break;
      case '$setOnInsert':
        if (isInsert) for (const [p, v] of Object.entries(spec)) setPath(doc, p, v);
        break;
      case '$unset':
        for (const p of Object.keys(spec)) unsetPath(doc, p);
        break;
      case '$inc':
        for (const [p, v] of Object.entries(spec)) setPath(doc, p, (Number(getPath(doc, p)) || 0) + Number(v || 0));
        break;
      case '$mul':
        for (const [p, v] of Object.entries(spec)) setPath(doc, p, (Number(getPath(doc, p)) || 0) * Number(v || 0));
        break;
      case '$max':
        for (const [p, v] of Object.entries(spec)) {
          const cur = getPath(doc, p);
          if (cur === undefined || cur === null || compareValues(v, cur) > 0) setPath(doc, p, v);
        }
        break;
      case '$min':
        for (const [p, v] of Object.entries(spec)) {
          const cur = getPath(doc, p);
          if (cur === undefined || cur === null || compareValues(v, cur) < 0) setPath(doc, p, v);
        }
        break;
      case '$push':
      case '$addToSet':
        for (const [p, v] of Object.entries(spec)) {
          const cur = getPath(doc, p);
          const arr: unknown[] = Array.isArray(cur) ? cur : [];
          const items: unknown[] = isPlainObject(v) && Array.isArray((v as AnyRec).$each) ? (v as AnyRec).$each : [v];
          const position = isPlainObject(v) && typeof (v as AnyRec).$position === 'number' ? (v as AnyRec).$position : undefined;
          let toAdd = items;
          if (op === '$addToSet') toAdd = items.filter((it, i) => !arr.some((x) => deepEqual(x, it)) && items.findIndex((y) => deepEqual(y, it)) === i);
          if (position === undefined) arr.push(...toAdd);
          else arr.splice(position, 0, ...toAdd);
          if (isPlainObject(v) && typeof (v as AnyRec).$slice === 'number') {
            const s = (v as AnyRec).$slice as number;
            const sliced = s >= 0 ? arr.slice(0, s) : arr.slice(s);
            arr.length = 0;
            arr.push(...sliced);
          }
          setPath(doc, p, arr);
        }
        break;
      case '$pull':
        for (const [p, cond] of Object.entries(spec)) {
          const cur = getPath(doc, p);
          if (!Array.isArray(cur)) continue;
          setPath(
            doc,
            p,
            cur.filter((el) =>
              isOperatorObject(cond) ? !matchOperators([el], cond) : isPlainObject(cond) && isPlainObject(el) ? !matchesFilter(el, cond) : !deepEqual(el, cond)
            )
          );
        }
        break;
      case '$currentDate':
        for (const p of Object.keys(spec)) setPath(doc, p, new Date());
        break;
      case '$rename':
        for (const [from, to] of Object.entries(spec)) {
          const v = getPath(doc, from);
          if (v !== undefined) {
            unsetPath(doc, from);
            setPath(doc, String(to), v);
          }
        }
        break;
      default:
        throw new Error(`Update operator ${op} is not supported by the MySQL storage`);
    }
  }
}

/** MongoDB projection (inclusion or exclusion, dotted paths for inclusion). */
export function applyProjection(doc: AnyRec, projection: AnyRec | undefined | null): AnyRec {
  if (!projection || Object.keys(projection).length === 0) return doc;
  const entries = Object.entries(projection);
  const inclusive = entries.some(([k, v]) => k !== '_id' && (v === 1 || v === true));
  if (inclusive) {
    const out: AnyRec = {};
    if (projection._id !== 0 && projection._id !== false && '_id' in doc) out._id = doc._id;
    for (const [k, v] of entries) {
      if (k === '_id' || !(v === 1 || v === true)) continue;
      const val = getPath(doc, k);
      if (val !== undefined) setPath(out, k, val);
    }
    return out;
  }
  const out: AnyRec = { ...doc };
  for (const [k, v] of entries) if (v === 0 || v === false) unsetPath(out, k);
  return out;
}

export type SortSpec = AnyRec | Array<[string, 1 | -1]> | undefined | null;

export function normalizeSort(sort: SortSpec): Array<[string, number]> {
  if (!sort) return [];
  if (Array.isArray(sort)) return sort.map(([k, d]): [string, number] => [k, Number(d) < 0 ? -1 : 1]);
  return Object.entries(sort).map(([k, d]): [string, number] => [k, d === -1 || d === 'desc' || d === 'descending' ? -1 : 1]);
}

export function sortDocs<T extends AnyRec>(docs: T[], sort: SortSpec): T[] {
  const spec = normalizeSort(sort);
  if (!spec.length) return docs;
  return [...docs].sort((a, b) => {
    for (const [k, dir] of spec) {
      const c = compareValues(sortKey(getPath(a, k), dir), sortKey(getPath(b, k), dir));
      if (c) return c * dir;
    }
    return 0;
  });
}

/** For arrays MongoDB sorts by the smallest element ascending and the largest descending. */
function sortKey(v: unknown, dir: number): unknown {
  if (!Array.isArray(v) || v.length === 0) return v;
  return [...v].sort(compareValues)[dir > 0 ? 0 : v.length - 1];
}

/** Aggregation expressions used in $addFields / $project. */
export function evalExpression(expr: unknown, doc: AnyRec): unknown {
  if (typeof expr === 'string' && expr.startsWith('$')) return getPath(doc, expr.slice(1));
  if (Array.isArray(expr)) return expr.map((e) => evalExpression(e, doc));
  if (!isPlainObject(expr)) return expr;
  const keys = Object.keys(expr);
  if (keys.length === 1 && keys[0].startsWith('$')) {
    const op = keys[0];
    const args = (Array.isArray(expr[op]) ? expr[op] : [expr[op]]).map((a: unknown) => evalExpression(a, doc));
    switch (op) {
      case '$or':
        return args.some(Boolean);
      case '$and':
        return args.every(Boolean);
      case '$not':
        return !args[0];
      case '$ifNull':
        return args.find((a: unknown) => a !== null && a !== undefined) ?? args[args.length - 1];
      case '$gt':
        return compareValues(args[0], args[1]) > 0;
      case '$gte':
        return compareValues(args[0], args[1]) >= 0;
      case '$lt':
        return compareValues(args[0], args[1]) < 0;
      case '$lte':
        return compareValues(args[0], args[1]) <= 0;
      case '$eq':
        return deepEqual(args[0], args[1]);
      case '$ne':
        return !deepEqual(args[0], args[1]);
      case '$cond':
        return args[0] ? args[1] : args[2];
      case '$size':
        return Array.isArray(args[0]) ? args[0].length : 0;
      case '$literal':
        return expr[op];
      default:
        throw new Error(`Aggregation operator ${op} is not supported by the MySQL storage`);
    }
  }
  const out: AnyRec = {};
  for (const k of keys) out[k] = evalExpression(expr[k], doc);
  return out;
}

/** The aggregation stages the routes use. */
export function runPipeline(docs: AnyRec[], pipeline: AnyRec[]): AnyRec[] {
  let rows = docs;
  for (const stage of pipeline) {
    const [name] = Object.keys(stage);
    const arg = stage[name];
    switch (name) {
      case '$match':
        rows = rows.filter((d) => matchesFilter(d, arg));
        break;
      case '$sort':
        rows = sortDocs(rows, arg);
        break;
      case '$skip':
        rows = rows.slice(Number(arg) || 0);
        break;
      case '$limit':
        rows = rows.slice(0, Number(arg) || 0);
        break;
      case '$addFields':
      case '$set':
        rows = rows.map((d) => {
          const out = { ...d };
          for (const [k, e] of Object.entries(arg as AnyRec)) setPath(out, k, evalExpression(e, d));
          return out;
        });
        break;
      case '$project': {
        const spec = arg as AnyRec;
        const computed = Object.entries(spec).filter(([, v]) => !(v === 0 || v === 1 || v === true || v === false));
        rows = rows.map((d) => {
          const plain = Object.fromEntries(Object.entries(spec).filter(([, v]) => v === 0 || v === 1 || v === true || v === false));
          const out = computed.length && Object.keys(plain).length === 0 ? (spec._id === 0 ? {} : { _id: d._id }) : applyProjection(d, plain);
          for (const [k, e] of computed) setPath(out, k, evalExpression(e, d));
          return out;
        });
        break;
      }
      case '$count':
        rows = [{ [String(arg)]: rows.length }];
        break;
      default:
        throw new Error(`Aggregation stage ${name} is not supported by the MySQL storage`);
    }
  }
  return rows;
}
