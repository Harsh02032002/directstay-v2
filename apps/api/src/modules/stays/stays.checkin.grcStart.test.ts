import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemoryDb } from '../../testing/memoryMongo';
import { executeAuthoritativeCheckIn } from './stays.checkin.service';
import type { StayOperationDeps } from './stays.repository';

test('server check-in passes the hotel "Next GRC #" as the GRC floor', async () => {
  const memDb = new MemoryDb();
  const db = new Proxy(memDb as any, {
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
  const hotelId = 'hotel-grc-start';
  await db.collection('pms_app_state').insertOne({
    _id: 'FULL_PMS_BACKUP',
    updatedAt: new Date().toISOString(),
    data: {
      _stateRevision: 1,
      hotels: [{ id: hotelId, name: 'GRC Hotel', status: 'Approved', isGstEnabled: false, grcPrefix: 'HRR', nextGrcSequence: 530 }],
      rooms: [{ id: 'rm-101', hotelId, number: '101', category: 'Deluxe', rate: 2500, status: 'Available' }],
      bookings: [],
      checkins: [],
      invoices: [],
      auditLogs: [],
    },
  });

  let seen: any = null;
  const deps: StayOperationDeps = {
    db,
    rawDb: db,
    mongoClient: null,
    isSandbox: false,
    withLock: async (fn) => fn(),
    syncMemState: () => undefined,
    syncDomains: async () => undefined,
    allocateGrc: async (_db, opts) => {
      seen = opts;
      return { grcNumber: `HRR/${opts.minSeq}/26`, sequence: Number(opts.minSeq), financialYear: '2026-27' };
    },
    allocateInvoiceNumber: async () => ({ invoiceNumber: 'INV-0001', sequence: 1, series: 'NON_GST' as const, financialYear: '2026-27' }),
    generateAuditId: (prefix) => `${prefix}-1`,
  };

  const res = await executeAuthoritativeCheckIn(deps, {
    hotelId,
    caller: { authenticated: true, role: 'Admin', hotelId, username: 'tester' },
    idempotencyKey: `grc-start-${Date.now()}`,
    payload: {
      hotelId,
      roomNumber: '101',
      checkInDate: '2026-12-16',
      checkOutDate: '2026-12-17',
      roomRate: 2500,
      gstMode: 'non_gst',
      gstRate: 0,
      generateCheckinInvoice: false,
      checkin: { id: 'CI-GRC-1', hotelId, guestName: 'Test Guest', mobile: '9876543210', roomNumber: '101', checkInDate: '2026-12-16', checkOutDate: '2026-12-17', roomRate: 2500 },
    },
  });

  assert.equal(res.status, 200);
  assert.equal(seen?.prefix, 'HRR');
  assert.equal(seen?.minSeq, 530);
  assert.equal(res.body.checkin.grcNumber, 'HRR/530/26');
});
