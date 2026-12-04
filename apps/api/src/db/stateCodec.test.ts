/**
 * diffRecords skips serialising records that are the same object as last time (saves stay proportional to the
 * records that changed); STATE_DIFF_VERIFY=1 catches a record that was changed in place.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InPlaceStateMutationError, decodeAll, diffRecords, diffStats, encodeAll, type RecordDiff } from './stateCodec';

function storedFor(items: Array<Record<string, any>>) {
  return decodeAll(encodeAll('bookings', items)).stored;
}

test('unchanged objects are not re-serialised; replaced objects are written', () => {
  const items = Array.from({ length: 1000 }, (_, i) => ({ id: `b${i}`, hotelId: 'h1', amount: i }));
  const first = diffRecords('bookings', new Map(), items);
  assert.equal(first.upserts.length, 1000);

  // Same objects, one replaced with a new object (as the mutations do)
  const next = items.slice();
  next[10] = { ...next[10], amount: 999 };
  const second = diffRecords('bookings', first.next, next);
  assert.deepEqual(second.upserts.map((d) => d._id), ['h1|b10']);
  assert.equal(second.moves.length, 0);
  assert.equal(second.deletes.length, 0);
  assert.equal(second.next.get('h1|b11')!.ref, items[11]);
});

test('records loaded from storage are compared by content the first time', () => {
  const items = [{ id: 'a', hotelId: 'h1', n: 1 }];
  const stored = storedFor(items);
  const copy = [{ id: 'a', hotelId: 'h1', n: 1 }]; // a different object with the same content
  assert.equal(diffRecords('bookings', stored, copy).upserts.length, 0);
  const changed = [{ id: 'a', hotelId: 'h1', n: 2 }];
  assert.equal(diffRecords('bookings', stored, changed).upserts.length, 1);
});

test('STATE_DIFF_VERIFY=1 fails on a record changed in place', () => {
  const items = [{ id: 'a', hotelId: 'h1', n: 1 }];
  const first = diffRecords('bookings', new Map(), items);
  items[0].n = 2; // in-place change: same object, new content
  const old = process.env.STATE_DIFF_VERIFY;
  process.env.STATE_DIFF_VERIFY = '1';
  try {
    assert.throws(() => diffRecords('bookings', first.next, items), InPlaceStateMutationError);
  } finally {
    if (old === undefined) delete process.env.STATE_DIFF_VERIFY;
    else process.env.STATE_DIFF_VERIFY = old;
  }
});

/** Applies a diff to a fake table and decodes it again: what a reload would return. */
function applyToTable(table: Map<string, Record<string, any>>, diff: RecordDiff) {
  for (const doc of diff.upserts) table.set(String(doc._id), doc);
  for (const mv of diff.moves) table.set(mv._id, { ...table.get(mv._id)!, __o: mv.order });
  for (const id of diff.deletes) table.delete(id);
}

function withVerify<T>(fn: () => T): T {
  const old = process.env.STATE_DIFF_VERIFY;
  process.env.STATE_DIFF_VERIFY = '1';
  try {
    return fn();
  } finally {
    if (old === undefined) delete process.env.STATE_DIFF_VERIFY;
    else process.env.STATE_DIFF_VERIFY = old;
  }
}

test('fast diff with snapshot: only the changed window is written', () => {
  const items = Array.from({ length: 5000 }, (_, i) => ({ id: `b${i}`, hotelId: `h${i % 50}`, amount: i }));
  const first = diffRecords('bookings', new Map(), items);
  // check-in: replace one record and prepend a new one (the shapes the mutations produce)
  const next = items.slice();
  next[2500] = { ...next[2500], amount: -1 };
  next.unshift({ id: 'new1', hotelId: 'h3', amount: 7 });
  const fastBefore = diffStats.fast;
  const second = withVerify(() => diffRecords('bookings', first.next, next, first.snapshot));
  assert.equal(diffStats.fast, fastBefore + 1, 'took the fast path');
  second.commit();
  assert.deepEqual(second.upserts.map((d) => d._id).sort(), ['h0|b2500', 'h3|new1']);
  assert.equal(second.moves.length, 0);
  assert.equal(second.deletes.length, 0);
  assert.equal(second.snapshot.ids.length, 5001);
  // nothing changed: no writes
  const third = withVerify(() => diffRecords('bookings', second.next, next.slice(), second.snapshot));
  assert.equal(third.upserts.length + third.moves.length + third.deletes.length, 0);
});

test('fast diff matches the full diff and round-trips (random changes, duplicate ids, records without id)', () => {
  let seed = 12345;
  const rnd = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  };
  let counter = 0;
  const make = (): Record<string, any> => {
    const r = rnd(20);
    if (r === 0) return { hotelId: `h${rnd(3)}`, note: `noid-${rnd(4)}` }; // no id: content-hash id
    if (r === 1) return { id: `dup${rnd(3)}`, hotelId: 'h1', v: counter++ }; // duplicate ids
    return { id: `r${counter++}`, hotelId: `h${rnd(3)}`, v: rnd(1000) };
  };
  let items: Array<Record<string, any>> = Array.from({ length: 200 }, make);
  let diff = diffRecords('bookings', new Map(), items);
  const table = new Map<string, Record<string, any>>();
  applyToTable(table, diff);
  withVerify(() => {
    const before = { ...diffStats };
    for (let step = 0; step < 1500; step++) {
      const nextItems = items.slice();
      const ops = 1 + rnd(3);
      for (let o = 0; o < ops; o++) {
        const op = rnd(8);
        const at = rnd(nextItems.length + 1);
        if (op === 0) nextItems.splice(at, 0, make()); // insert
        else if ((op === 1 || op >= 6) && nextItems.length) nextItems.splice(Math.min(at, nextItems.length - 1), 1); // delete
        else if (op === 2 && nextItems.length) {
          const i = Math.min(at, nextItems.length - 1);
          nextItems[i] = { ...nextItems[i], v: rnd(1000) }; // replace with a new object
        } else if (op === 3 && nextItems.length > 1) {
          const [moved] = nextItems.splice(rnd(nextItems.length), 1); // move
          nextItems.splice(rnd(nextItems.length + 1), 0, moved);
        } else if (op === 4) nextItems.unshift(make());
        else nextItems.push(make());
      }
      diff = diffRecords('bookings', diff.next, nextItems, diff.snapshot); // throws if it differs from the full diff
      applyToTable(table, diff);
      diff.commit();
      items = nextItems;
      const docs = [...table.values()];
      const decoded = decodeAll(docs).items;
      assert.equal(JSON.stringify(decoded), JSON.stringify(items), `round trip at step ${step}`);
    }
    const fast = diffStats.fast - before.fast;
    const full = diffStats.full - before.full;
    assert.ok(fast > full, `fast path used for most saves (fast ${fast}, full ${full})`);
    assert.ok(full > 0, 'fallbacks were exercised too');
  });
});

test('fast diff changes nothing stored until commit (a failed write keeps the old state)', () => {
  const items = Array.from({ length: 300 }, (_, i) => ({ id: `b${i}`, hotelId: 'h1', amount: i }));
  const first = diffRecords('bookings', new Map(), items);
  const before = new Map(first.next);
  const next = items.slice();
  next[100] = { ...next[100], amount: -1 };
  next.splice(200, 1);
  next.unshift({ id: 'new', hotelId: 'h1', amount: 1 });
  const second = withVerify(() => diffRecords('bookings', first.next, next, first.snapshot));
  assert.equal(second.upserts.length, 2);
  assert.deepEqual(second.deletes, ['h1|b200']);
  // not committed (the write failed): stored map unchanged
  assert.deepEqual([...first.next.entries()], [...before.entries()]);
  second.commit();
  assert.equal(second.next.get('h1|b100')!.json, JSON.stringify(next[101]));
  assert.ok(!second.next.has('h1|b200'));
  assert.ok(second.next.has('h1|new'));
});
