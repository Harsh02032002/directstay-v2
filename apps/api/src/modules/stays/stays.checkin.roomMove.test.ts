import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemoryDb } from '../../testing/memoryMongo';
import { executeAuthoritativeCheckIn } from './stays.checkin.service';
import type { StayOperationDeps } from './stays.repository';

function makeDb() {
  const memDb = new MemoryDb();
  return new Proxy(memDb as any, {
    get(target, prop) {
      if (prop === 'collection') {
        return (name: string) => {
          const col = target.collection(name);
          if (typeof col.createIndex !== 'function') col.createIndex = async () => '';
          return col;
        };
      }
      return target[prop];
    },
  });
}

function makeDeps(db: any): StayOperationDeps {
  return {
    db,
    rawDb: db,
    mongoClient: null,
    isSandbox: false,
    withLock: async (fn) => fn(),
    syncMemState: () => undefined,
    syncDomains: async () => undefined,
    allocateGrc: async () => ({ grcNumber: 'HRR/578/26', sequence: 578, financialYear: '2026-27' }),
    allocateInvoiceNumber: async () => ({ invoiceNumber: 'INV-0001', sequence: 1, series: 'NON_GST' as const, financialYear: '2026-27' }),
    generateAuditId: (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`,
  };
}

const checkIn = (deps: StayOperationDeps, hotelId: string, room: string, key: string) =>
  executeAuthoritativeCheckIn(deps, {
    hotelId,
    caller: { authenticated: true, role: 'Admin', hotelId, username: 'tester' },
    idempotencyKey: key,
    payload: {
      hotelId,
      bookingId: 'BKG-1',
      roomNumber: room,
      checkInDate: '2026-12-21',
      checkOutDate: '2026-12-22',
      roomRate: 1800,
      gstMode: 'non_gst',
      gstRate: 0,
      generateCheckinInvoice: false,
      checkin: {
        id: 'BKG-1', bookingId: 'BKG-1', hotelId, guestName: 'Move Guest', mobile: '9876543210', roomNumber: room,
        bookedRooms: [{ roomNumber: room, rate: 1800 }], checkInDate: '2026-12-21', checkOutDate: '2026-12-22', roomRate: 1800,
      },
    },
  });

test('checking a stay in again into another room moves every room list and frees the old room', async () => {
  const db = makeDb();
  const hotelId = 'hotel-room-move';
  await db.collection('pms_app_state').insertOne({
    _id: 'FULL_PMS_BACKUP',
    updatedAt: new Date().toISOString(),
    data: {
      _stateRevision: 1,
      hotels: [{ id: hotelId, name: 'Move Hotel', status: 'Approved', isGstEnabled: false }],
      rooms: [
        { id: 'rm-101', hotelId, number: '101', category: 'Deluxe', rate: 2000, status: 'Occupied', currentGuest: 'Move Guest' },
        { id: 'rm-201', hotelId, number: '201', category: 'Premium Standard', rate: 2200, status: 'Available' },
      ],
      // Already checked in to 101 this morning.
      bookings: [{
        id: 'BKG-1', hotelId, guestName: 'Move Guest', mobile: '9876543210', roomNumber: '101', roomNumbers: ['101'],
        bookedRooms: [{ roomNumber: '101', category: 'Deluxe', rate: 1800 }], checkInDate: '2026-12-21', checkOutDate: '2026-12-22',
        status: 'Checked In', isCheckedIn: true,
      }],
      checkins: [{
        id: 'BKG-1', bookingId: 'BKG-1', hotelId, guestName: 'Move Guest', mobile: '9876543210', roomNumber: '101',
        bookedRooms: [{ roomNumber: '101', rate: 1800 }], checkInDate: '2026-12-21', checkOutDate: '2026-12-22', status: 'Active', grcNumber: 'HRR/578/26',
      }],
      invoices: [],
      auditLogs: [],
    },
  });
  const deps = makeDeps(db);

  // Checked in again into 201 (how the desk "shifted" the guest).
  const res = await checkIn(deps, hotelId, '201', 'move-2');
  assert.equal(res.status, 200);

  // The response carries the saved booking and the hotel's rooms (what the desk reloads from).
  const bk = res.body.booking;
  assert.equal(bk.roomNumber, '201');
  assert.deepEqual(bk.roomNumbers, ['201']);
  assert.deepEqual(bk.bookedRooms.map((r: any) => r.roomNumber), ['201']);
  assert.equal(bk.bookedRooms[0].category, 'Premium Standard');
  const rooms = Object.fromEntries(res.body.rooms.map((r: any) => [r.number, r.status]));
  assert.equal(rooms['201'], 'Occupied');
  assert.equal(rooms['101'], 'Available');
});
