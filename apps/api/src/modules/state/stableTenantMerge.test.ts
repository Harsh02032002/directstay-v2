import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeOwnItemsInPlace } from './stableTenantMerge';

const own = (item: any) => item.hotelId === 'A';
const rec = (hotelId: string, id: string, v = 0) => ({ id, hotelId, v });
const old = (prev: any[], ownNew: any[]) => [...prev.filter((i) => i && i.hotelId !== 'A'), ...ownNew];
const project = (arr: any[], hid: string) => arr.filter((i) => i.hotelId === hid);

test('stable merge: unchanged sync keeps the array exactly as it was (no moved records)', () => {
  const prev = [rec('A', '1'), rec('B', '1'), rec('A', '2'), rec('C', '1'), rec('A', '3'), rec('B', '2')];
  const ownNew = project(prev, 'A').map((i) => ({ ...i }));
  const out = mergeOwnItemsInPlace(prev, own, ownNew)!;
  assert.deepEqual(out, prev);
  assert.equal(out[1], prev[1]); // other hotels' records are the same objects
  // The old merge moved all of hotel A's records to the end
  assert.notDeepEqual(old(prev, ownNew).map((i) => i.id + i.hotelId), prev.map((i) => i.id + i.hotelId));
});

test('stable merge: edits stay in place, new records go next to their neighbour, removed ones are dropped', () => {
  const prev = [rec('B', '1'), rec('A', '1'), rec('A', '2'), rec('C', '1'), rec('A', '3')];
  const ownNew = [rec('A', 'new-first'), rec('A', '1', 9), rec('A', '3'), rec('A', 'new-last')];
  const out = mergeOwnItemsInPlace(prev, own, ownNew)!;
  assert.deepEqual(out.map((i) => `${i.hotelId}${i.id}`), ['B1', 'Anew-first', 'A1', 'C1', 'A3', 'Anew-last']);
  assert.equal(out.find((i) => i.id === '1' && i.hotelId === 'A').v, 9);
});

test('stable merge: falls back (null) when the client reordered or ids are missing / repeated', () => {
  const prev = [rec('A', '1'), rec('B', '1'), rec('A', '2')];
  assert.equal(mergeOwnItemsInPlace(prev, own, [rec('A', '2'), rec('A', '1')]), null);
  assert.equal(mergeOwnItemsInPlace(prev, own, [rec('A', '1'), { hotelId: 'A' }]), null);
  assert.equal(mergeOwnItemsInPlace(prev, own, [rec('A', '1'), rec('A', '1')]), null);
  assert.equal(mergeOwnItemsInPlace([rec('A', '1'), rec('A', '1')], own, [rec('A', '1')]), null);
});

test('stable merge: every hotel reads exactly what the old merge gave (random cases)', () => {
  let seed = 7;
  const rnd = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  };
  for (let round = 0; round < 500; round++) {
    const prev: any[] = [];
    let ids = 0;
    for (let i = 0; i < 2 + rnd(30); i++) prev.push(rec(['A', 'B', 'C'][rnd(3)], String(ids++)));
    if (rnd(5) === 0) prev.splice(rnd(prev.length), 0, null, { id: 'x' + round }); // junk and a record without hotel
    let ownNew = project(prev.filter(Boolean), 'A').filter(() => rnd(5) !== 0).map((i) => (rnd(3) ? i : { ...i, v: 1 }));
    for (let k = rnd(4); k > 0; k--) ownNew.splice(rnd(ownNew.length + 1), 0, rec('A', 'n' + ids++));
    if (rnd(6) === 0 && ownNew.length > 1) ownNew = ownNew.reverse();
    const out = mergeOwnItemsInPlace(prev, own, ownNew);
    const expected = old(prev, ownNew);
    if (!out) continue;
    assert.equal(out.length, expected.length);
    for (const h of ['A', 'B', 'C', undefined]) assert.deepEqual(project(out, h as any), project(expected, h as any));
  }
});

test('stable merge: STATE_SYNC_STABLE_MERGE=0 switches it off', () => {
  process.env.STATE_SYNC_STABLE_MERGE = '0';
  try {
    assert.equal(mergeOwnItemsInPlace([rec('A', '1')], own, [rec('A', '1')]), null);
  } finally {
    delete process.env.STATE_SYNC_STABLE_MERGE;
  }
});
