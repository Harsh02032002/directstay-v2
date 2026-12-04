/** offloadDataUris: replaces inline data: URIs with media URLs and copies only what changed. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEDIA_URL_PREFIX, offloadDataUris } from './media.repository';

const bigDataUri = (seed: string) => `data:image/png;base64,${Buffer.from(seed.repeat(4000)).toString('base64')}`;

test('unchanged arrays and objects are returned as they are (no copy)', () => {
  const records = Array.from({ length: 1000 }, (_, i) => ({ id: `r${i}`, name: `n${i}` }));
  const state = { bookings: records, title: 'x' };
  const hashes = new Set<string>();
  assert.equal(offloadDataUris(state, hashes), state);
  assert.equal(hashes.size, 0);
});

test('a data: URI deep inside an array is replaced; order, other values and the input stay the same', () => {
  const uri = bigDataUri('a');
  const records = Array.from({ length: 50 }, (_, i) => ({ id: `r${i}`, z: 1, photo: i === 30 ? uri : '', a: 2 }));
  const input = { first: 1, rooms: records, last: 'end' };
  const hashes = new Set<string>();
  const out = offloadDataUris(input, hashes);
  assert.notEqual(out, input);
  assert.equal(hashes.size, 1);
  assert.deepEqual(Object.keys(out), ['first', 'rooms', 'last']);
  assert.equal(out.rooms.length, 50);
  for (let i = 0; i < 50; i++) {
    if (i === 30) {
      assert.ok(out.rooms[i].photo.startsWith(MEDIA_URL_PREFIX));
      assert.deepEqual(Object.keys(out.rooms[i]), ['id', 'z', 'photo', 'a']);
    } else {
      assert.equal(out.rooms[i], records[i]); // same object, not copied
    }
  }
  assert.equal(records[30].photo, uri); // input not changed
  assert.equal(out.last, 'end');
});
