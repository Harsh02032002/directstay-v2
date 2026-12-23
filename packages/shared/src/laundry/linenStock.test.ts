import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLinenStockInOut,
  laundryModeOf,
  laundryTypesAllowed,
  linenTotal,
  moveLinen,
  normalizeLinenStock,
  withLinenStock,
  LinenStockError,
} from './linenStock';

test('moving linen never changes the total and cannot take more than is there', () => {
  let s = normalizeLinenStock({ clean: 30, dirty: 20 });
  assert.throws(() => moveLinen(s, 'dirty', 'outsideLaundry', 21, { name: 'Bedsheet' }), (e: unknown) => e instanceof LinenStockError && /Only 20 Bedsheet/.test((e as Error).message));
  s = moveLinen(s, 'dirty', 'outsideLaundry', 10);
  assert.equal(s.dirty, 10);
  assert.equal(s.outsideLaundry, 10);
  s = moveLinen(s, 'outsideLaundry', 'clean', 9);
  s = moveLinen(s, 'outsideLaundry', 'damaged', 1);
  assert.deepEqual([s.clean, s.outsideLaundry, s.damaged], [39, 0, 1]);
  assert.equal(linenTotal(s), 50);
});

test('linen in a room can only be collected from that room', () => {
  let s = normalizeLinenStock({ clean: 10 });
  s = moveLinen(s, 'clean', 'inRooms', 2, { room: '101' });
  s = moveLinen(s, 'clean', 'inRooms', 3, { room: '102' });
  assert.deepEqual(s.byRoom, { '101': 2, '102': 3 });
  assert.throws(() => moveLinen(s, 'inRooms', 'dirty', 3, { room: '101' }), LinenStockError);
  s = moveLinen(s, 'inRooms', 'dirty', 2, { room: '101' });
  assert.deepEqual(s.byRoom, { '102': 3 });
  assert.equal(s.inRooms, 3);
  assert.equal(s.dirty, 2);
  // In-room linen is not dirty stock: it cannot be sent to the laundry.
  assert.throws(() => moveLinen(s, 'dirty', 'inHouseLaundry', 3), LinenStockError);
});

test('opening stock counted "in rooms" without a room can be collected from any room', () => {
  let s = normalizeLinenStock({ inRooms: 4 });
  s = moveLinen(s, 'inRooms', 'dirty', 3, { room: '205' });
  assert.equal(s.inRooms, 1);
  assert.equal(s.dirty, 3);
});

test('whole pieces only', () => {
  const s = normalizeLinenStock({ dirty: 5 });
  assert.throws(() => moveLinen(s, 'dirty', 'clean', 1.5), LinenStockError);
  assert.throws(() => moveLinen(s, 'dirty', 'clean', 0), LinenStockError);
  assert.throws(() => moveLinen(s, 'dirty', 'clean', -2), LinenStockError);
});

test('stock in goes to clean; stock out only from clean; currentStock is the total', () => {
  const p: Record<string, any> = withLinenStock<Record<string, any>>({ id: 'p1', name: 'Towel', minimumStock: 5 }, normalizeLinenStock({ clean: 3, dirty: 7 }));
  assert.equal(p.currentStock, 10);
  assert.equal(p.status, 'Low Stock');
  const more = applyLinenStockInOut(p, 'IN', 12)!;
  assert.equal(more.linenStock.clean, 15);
  assert.equal(more.currentStock, 22);
  assert.equal(applyLinenStockInOut(p, 'OUT', 4), null);
  assert.equal(applyLinenStockInOut(p, 'OUT', 3)!.linenStock.clean, 0);
});

test('laundry mode: not chosen yet shows both workflows', () => {
  assert.equal(laundryModeOf({}), 'both');
  assert.deepEqual(laundryTypesAllowed(laundryModeOf({ laundryMode: 'inhouse' })), ['In-House']);
  assert.deepEqual(laundryTypesAllowed(laundryModeOf({ laundryMode: 'outside' })), ['Outside']);
  assert.deepEqual(laundryTypesAllowed('both'), ['In-House', 'Outside']);
});
