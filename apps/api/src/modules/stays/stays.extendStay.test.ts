import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemoryDb } from '../../testing/memoryMongo';
import { executeExtendStay, executeLateCheckOut } from './stays.extendStay.service';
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
    allocateGrc: async () => ({ grcNumber: 'GRC/1/26', sequence: 1, financialYear: '2026-27' }),
    allocateInvoiceNumber: async () => ({ invoiceNumber: 'INV-0001', sequence: 1, series: 'NON_GST' as const, financialYear: '2026-27' }),
    generateAuditId: (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`,
  };
}

const HOTEL = 'hotel-extend';
const admin = { authenticated: true, role: 'Admin', hotelId: HOTEL, username: 'owner' };
const reception = { authenticated: true, role: 'Reception', hotelId: HOTEL, username: 'desk' };

async function seed(extra: { checkin?: Record<string, any>; bookings?: any[]; hotel?: Record<string, any> } = {}) {
  const db = makeDb();
  await db.collection('pms_app_state').insertOne({
    _id: 'FULL_PMS_BACKUP',
    updatedAt: new Date().toISOString(),
    data: {
      _stateRevision: 1,
      hotels: [{ id: HOTEL, name: 'Extend Hotel', status: 'Approved', isGstEnabled: false, checkOutTime: '12:00 PM', ...(extra.hotel || {}) }],
      rooms: [
        { id: 'rm-101', hotelId: HOTEL, number: '101', category: 'Deluxe', rate: 2000, status: 'Occupied', currentGuest: 'Asha Rao' },
        { id: 'rm-102', hotelId: HOTEL, number: '102', category: 'Deluxe', rate: 2000, status: 'Available' },
      ],
      bookings: [
        {
          id: 'BKG-1', hotelId: HOTEL, guestName: 'Asha Rao', mobile: '9876543210', roomNumber: '101', roomNumbers: ['101'],
          bookedRooms: [{ roomNumber: '101', category: 'Deluxe', rate: 2000 }], checkInDate: '2026-12-21', checkOutDate: '2026-12-22',
          status: 'Checked In', isCheckedIn: true, bookingSource: 'Walk-in',
          payments: [{ id: 'P-1', amount: 1500, paymentMethod: 'Cash', paymentType: 'Advance Deposit', dateTime: '2026-12-21' }],
        },
        ...(extra.bookings || []),
      ],
      checkins: [
        {
          id: 'BKG-1', bookingId: 'BKG-1', hotelId: HOTEL, guestName: 'Asha Rao', mobile: '9876543210', roomNumber: '101',
          checkInDate: '2026-12-21', checkOutDate: '2026-12-22', arrivalTime: '12:30', roomRate: 2000, isWithoutGst: true,
          status: 'Active', grcNumber: 'GRC/1/26', bookingSource: 'Walk-in',
          payments: [{ id: 'P-1', amount: 1500, paymentMethod: 'Cash', paymentType: 'Advance Deposit', dateTime: '2026-12-21' }],
          ...(extra.checkin || {}),
        },
      ],
      invoices: [],
      auditLogs: [],
    },
  });
  return makeDeps(db);
}

test('extend by one night at a new rate keeps the same stay and bills night-wise', async () => {
  const deps = await seed();
  const res = await executeExtendStay(deps, {
    hotelId: HOTEL,
    caller: reception,
    idempotencyKey: 'ext-1',
    payload: { stayId: 'BKG-1', newCheckOutDate: '2026-12-23', nightRates: [{ date: '2026-12-22', rate: 1800 }] },
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const { checkin, booking, bill } = res.body;
  assert.equal(checkin.id, 'BKG-1');
  assert.equal(booking.id, 'BKG-1');
  assert.equal(checkin.checkOutDate, '2026-12-23');
  assert.equal(booking.checkOutDate, '2026-12-23');
  assert.equal(checkin.nights, 2);
  assert.equal(checkin.roomRate, 2000, 'agreed rate is kept');
  assert.deepEqual(checkin.nightRates, [{ from: '2026-12-22', rate: 1800 }]);
  assert.equal(checkin.grcNumber, 'GRC/1/26');
  assert.equal(checkin.bookingSource, 'Walk-in');
  assert.equal(checkin.payments.length, 1, 'payments untouched');
  assert.deepEqual(res.body.nightRows, [{ date: '2026-12-21', rate: 2000 }, { date: '2026-12-22', rate: 1800 }]);
  assert.equal(bill.subtotal, 3800);
  assert.equal(bill.balance, 2300);
  assert.equal(checkin.pendingAmount, 2300);
  assert.equal(booking.dueAmount, 2300);
  assert.equal(res.body.checkins.length, 1, 'no second check-in');
  assert.match(res.body.auditLogs[0].details, /21-12-2026|22-12-2026 ₹1,800/);
  assert.equal(res.body.auditLogs[0].action, 'Stay Extended');

  // Same request again (retry): replayed, not applied twice.
  const again = await executeExtendStay(deps, {
    hotelId: HOTEL,
    caller: reception,
    idempotencyKey: 'ext-1',
    payload: { stayId: 'BKG-1', newCheckOutDate: '2026-12-23', nightRates: [{ date: '2026-12-22', rate: 1800 }] },
  });
  assert.equal(again.status, 200);
  assert.equal(again.body.checkin.nights, 2);
});

test('late check-out at 4 PM adds one fee line, no extra night: 2,000 + 1,800 + 1,000 = 4,800', async () => {
  const deps = await seed({ checkin: { checkOutDate: '2026-12-23', nights: 2, nightRates: [{ from: '2026-12-22', rate: 1800 }] } });
  const res = await executeLateCheckOut(deps, {
    hotelId: HOTEL,
    caller: reception,
    idempotencyKey: 'late-1',
    payload: { stayId: 'BKG-1', checkOutTime: '16:00', charge: 1000 },
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const { checkin, bill, charges } = res.body;
  assert.equal(checkin.lateCheckOutTime, '16:00');
  assert.equal(checkin.lateCheckOutCharge, 1000);
  assert.equal(checkin.checkOutDate, '2026-12-23', 'no extra night');
  const room = charges.filter((l: any) => l.kind === 'room');
  assert.deepEqual(room.map((l: any) => [l.rate, l.nights, l.amount]), [[2000, 1, 2000], [1800, 1, 1800]]);
  const late = charges.filter((l: any) => l.kind === 'late_checkout');
  assert.equal(late.length, 1);
  assert.equal(late[0].amount, 1000);
  assert.equal(bill.subtotal, 4800);
  assert.equal(bill.balance, 3300, '4,800 less the 1,500 advance');
  assert.match(res.body.auditLogs[0].details, /4:00 PM/);
});

test('late check-out replaces a typed-in late line instead of adding a second one', async () => {
  const deps = await seed({
    checkin: { extraCharges: [{ id: 'x1', category: 'Late Check-Out', description: 'Late Checkout Fee (Post 12 PM)', amount: 500 }] },
  });
  const res = await executeLateCheckOut(deps, { hotelId: HOTEL, caller: reception, payload: { stayId: 'BKG-1', checkOutTime: '15:00', charge: 800 } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const late = res.body.charges.filter((l: any) => l.kind === 'late_checkout');
  assert.deepEqual(late.map((l: any) => l.amount), [800]);
});

test('hotel policy decides the fee; only a manager can change it', async () => {
  const deps = await seed({ hotel: { lateCheckOutEnabled: true, lateCheckOutType: 'hourly', lateCheckOutHourlyRate: 250 } });
  const quote = await executeLateCheckOut(deps, { hotelId: HOTEL, caller: reception, payload: { stayId: 'BKG-1', checkOutTime: '4:00 PM' } });
  assert.equal(quote.status, 200, JSON.stringify(quote.body));
  assert.equal(quote.body.checkin.lateCheckOutCharge, 1000, '4 hours after 12 PM at 250/hr');

  const deps2 = await seed({ hotel: { lateCheckOutEnabled: true, lateCheckOutType: 'hourly', lateCheckOutHourlyRate: 250 } });
  const refused = await executeLateCheckOut(deps2, { hotelId: HOTEL, caller: reception, payload: { stayId: 'BKG-1', checkOutTime: '16:00', charge: 600 } });
  assert.equal(refused.status, 403);
  const allowed = await executeLateCheckOut(deps2, { hotelId: HOTEL, caller: admin, payload: { stayId: 'BKG-1', checkOutTime: '16:00', charge: 600, reason: 'Regular guest' } });
  assert.equal(allowed.status, 200, JSON.stringify(allowed.body));
  assert.equal(allowed.body.checkin.lateCheckOutCharge, 600);
  assert.match(allowed.body.auditLogs[0].details, /policy ₹1,000/);
});

test('extension is refused when the room is reserved for the added night', async () => {
  const deps = await seed({
    bookings: [{
      id: 'BKG-2', hotelId: HOTEL, guestName: 'Next Guest', mobile: '9000000000', roomNumber: '101', roomNumbers: ['101'],
      checkInDate: '2026-12-22', checkOutDate: '2026-12-24', status: 'Confirmed',
    }],
  });
  const res = await executeExtendStay(deps, { hotelId: HOTEL, caller: reception, payload: { stayId: 'BKG-1', newCheckOutDate: '2026-12-23' } });
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'ROOM_ALREADY_TAKEN');
  assert.match(res.body.error, /Next Guest/);
});

test('front desk cannot change the rate of a night already on the stay', async () => {
  const deps = await seed();
  const res = await executeExtendStay(deps, {
    hotelId: HOTEL,
    caller: reception,
    payload: { stayId: 'BKG-1', newCheckOutDate: '2026-12-22', nightRates: [{ date: '2026-12-21', rate: 1500 }] },
  });
  assert.equal(res.status, 403);
  const ok = await executeExtendStay(deps, {
    hotelId: HOTEL,
    caller: admin,
    payload: { stayId: 'BKG-1', nightRates: [{ date: '2026-12-21', rate: 1500 }] },
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.checkin.roomRate, 2000);
  assert.deepEqual(ok.body.checkin.nightRates, [{ from: '2026-12-21', rate: 1500 }]);
  assert.equal(ok.body.bill.subtotal, 1500);
  assert.equal(ok.body.auditLogs[0].action, 'Night Tariff Changed');
  assert.match(ok.body.auditLogs[0].details, /₹2,000 → ₹1,500/);
});

test('another hotel cannot extend this stay', async () => {
  const deps = await seed();
  const res = await executeExtendStay(deps, {
    hotelId: 'hotel-other',
    caller: { authenticated: true, role: 'Admin', hotelId: 'hotel-other', username: 'x' },
    payload: { stayId: 'BKG-1', newCheckOutDate: '2026-12-23' },
  });
  assert.equal(res.status, 404);
});
