import test from 'node:test';
import assert from 'node:assert/strict';
import { findRoomConflicts, stripSyncRoomConflicts } from './roomConflicts';

const H = 'hotel-x';
const today = '2026-12-21';
const inHouse = { id: 'CI-1', bookingId: 'B-1', hotelId: H, guestName: 'Raj', roomNumber: '101, 102', checkInDate: '2026-12-20', checkOutDate: '2026-12-22', status: 'Active', isCheckedIn: true };
const reserved = { id: 'B-9', hotelId: H, guestName: 'Joseph', roomNumber: '201', checkInDate: '2026-12-24', checkOutDate: '2026-12-26', status: 'Confirmed' };
const state = () => ({ checkins: [inHouse], bookings: [{ ...inHouse, id: 'B-1', isCheckedIn: true, status: 'Checked In' }, reserved] });

test('a room held by an in-house guest cannot be given to another guest', () => {
  const c = findRoomConflicts({ state: state(), hotelId: H, rooms: ['102', '103'], checkIn: '2026-12-21', checkOut: '2026-12-22', todayIso: today });
  assert.equal(c.length, 1);
  assert.equal(c[0].room, '102');
  assert.equal(c[0].kind, 'in-house');
  assert.equal(c[0].guestName, 'Raj');
});

test('the same stay (its own check-in / booking) never blocks itself', () => {
  const c = findRoomConflicts({ state: state(), hotelId: H, rooms: ['101'], checkIn: '2026-12-20', checkOut: '2026-12-23', todayIso: today, excludeIds: ['B-1'] });
  assert.equal(c.length, 0);
});

test('reservations block only overlapping dates; check-out day is free for the next guest', () => {
  assert.equal(findRoomConflicts({ state: state(), hotelId: H, rooms: ['201'], checkIn: '2026-12-22', checkOut: '2026-12-24', todayIso: today }).length, 0);
  const c = findRoomConflicts({ state: state(), hotelId: H, rooms: ['201'], checkIn: '2026-12-25', checkOut: '2026-12-27', todayIso: today });
  assert.equal(c[0].kind, 'reservation');
});

test('checked-out, cancelled and other hotels never block; an overdue guest still does', () => {
  const s = {
    checkins: [
      { ...inHouse, id: 'CI-2', roomNumber: '301', isCheckedOut: true, status: 'Checked Out' },
      { ...inHouse, id: 'CI-3', roomNumber: '302', hotelId: 'other' },
      { ...inHouse, id: 'CI-4', roomNumber: '303', checkInDate: '2026-12-18', checkOutDate: '2026-12-20' },
    ],
    bookings: [{ ...reserved, id: 'B-5', roomNumber: '304', checkInDate: '2026-12-21', status: 'Cancelled' }],
  };
  const c = findRoomConflicts({ state: s, hotelId: H, rooms: ['301', '302', '303', '304'], checkIn: '2026-12-21', checkOut: '2026-12-22', todayIso: today });
  assert.deepEqual(c.map((x) => x.room), ['303']);
});

test('rooms of the same group booking do not block each other', () => {
  const s = { bookings: [{ ...reserved, id: 'B-G1', groupBookingId: 'GRP-1' }] };
  assert.equal(findRoomConflicts({ state: s, hotelId: H, rooms: ['201'], checkIn: '2026-12-24', checkOut: '2026-12-25', todayIso: today, excludeGroupIds: ['GRP-1'] }).length, 0);
});

test('sync: a new clashing reservation is dropped, the rest of the save stays', () => {
  const prev = state();
  const incoming = {
    bookings: [
      ...prev.bookings,
      { id: 'B-NEW', hotelId: H, guestName: 'Suresh', roomNumber: '101', checkInDate: '2026-12-21', checkOutDate: '2026-12-22', status: 'Confirmed' },
      { id: 'B-OK', hotelId: H, guestName: 'Amit', roomNumber: '105', checkInDate: '2026-12-21', checkOutDate: '2026-12-22', status: 'Confirmed' },
    ],
  };
  const out = stripSyncRoomConflicts({ incoming, prev, todayIso: today });
  assert.equal(out.length, 1);
  assert.equal(out[0].recordId, 'B-NEW');
  assert.match(out[0].message, /Room 101 is occupied by Raj/);
  assert.deepEqual(incoming.bookings.map((b: any) => b.id), ['B-1', 'B-9', 'B-OK']);
});

test('sync: moving an existing booking into a taken room keeps its saved version; payment-only edits pass', () => {
  const prev = state();
  const moved = { ...reserved, roomNumber: '102', checkInDate: '2026-12-21', checkOutDate: '2026-12-22' };
  const incoming = { bookings: [prev.bookings[0], moved] };
  const out = stripSyncRoomConflicts({ incoming, prev, todayIso: today });
  assert.equal(out.length, 1);
  assert.equal((incoming.bookings[1] as any).roomNumber, '201');

  // Existing double booking (old data): adding a payment to it must still save.
  const dupPrev = { checkins: [inHouse, { ...inHouse, id: 'CI-DUP', bookingId: 'B-DUP', guestName: 'Joseph' }] };
  const dupIncoming = { checkins: [inHouse, { ...inHouse, id: 'CI-DUP', bookingId: 'B-DUP', guestName: 'Joseph', advanceAmount: 500 }] };
  assert.equal(stripSyncRoomConflicts({ incoming: dupIncoming, prev: dupPrev, todayIso: today }).length, 0);
  assert.equal((dupIncoming.checkins[1] as any).advanceAmount, 500);
});
