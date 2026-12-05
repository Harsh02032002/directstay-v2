import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { MemoryDb } from '../../testing/memoryMongo';
import { isDurable, MEDIA_COLLECTION, MEDIA_URL_PREFIX } from '../media/media.repository';
import { executeAuthoritativeCheckIn } from './stays.checkin.service';
import type { StayOperationDeps } from './stays.repository';

function makeDataUri(tag: string): { uri: string; hash: string } {
  const payload = Buffer.from(`${tag}:${'x'.repeat(3000)}`).toString('base64');
  const uri = `data:image/jpeg;base64,${payload}`;
  const hash = crypto.createHash('sha1').update(uri).digest('hex');
  return { uri, hash };
}

test('executeAuthoritativeCheckIn returns /api/media/ URLs in checkin and checkins[] after persisting blobs', async () => {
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
  const hotelId = 'hotel-media-test';
  await db.collection('pms_app_state').insertOne({
    _id: 'FULL_PMS_BACKUP',
    updatedAt: new Date().toISOString(),
    data: {
      _stateRevision: 1,
      hotels: [{ id: hotelId, name: 'Media Test Hotel', status: 'Approved', isGstEnabled: false }],
      rooms: [{ id: 'rm-101', hotelId, number: '101', category: 'Deluxe', rate: 2500, status: 'Available' }],
      bookings: [],
      checkins: [],
      invoices: [],
      auditLogs: [],
    },
  });

  const front = makeDataUri('front-id');
  const back = makeDataUri('back-id');
  const companion = makeDataUri('companion-id');

  const deps: StayOperationDeps = {
    db,
    rawDb: db,
    mongoClient: null,
    isSandbox: false,
    withLock: async (fn) => fn(),
    syncMemState: () => undefined,
    syncDomains: async () => undefined,
    allocateGrc: async () => ({ grcNumber: 'GRC-0001', sequence: 1, financialYear: '2026-27' }),
    allocateInvoiceNumber: async () => ({ invoiceNumber: 'INV-0001', sequence: 1, series: 'NON_GST' as const, financialYear: '2026-27' }),
    generateAuditId: (prefix) => `${prefix}-1`,
  };

  const res = await executeAuthoritativeCheckIn(deps, {
    hotelId,
    caller: { authenticated: true, role: 'Admin', hotelId, username: 'tester' },
    idempotencyKey: `media-ci-${Date.now()}`,
    payload: {
      hotelId,
      roomNumber: '101',
      checkInDate: '2026-12-06',
      checkOutDate: '2026-12-07',
      roomRate: 2500,
      gstMode: 'non_gst',
      gstRate: 0,
      generateCheckinInvoice: false,
      checkin: {
        id: 'CI-MEDIA-1',
        hotelId,
        guestName: 'Asha Media',
        mobile: '9876543210',
        roomNumber: '101',
        checkInDate: '2026-12-06',
        checkOutDate: '2026-12-07',
        roomRate: 2500,
        idProofFileData: front.uri,
        idProofBackFileData: back.uri,
        secondaryGuests: [{ name: 'Rohan Media', idProofFileData: companion.uri }],
      },
    },
  });

  assert.equal(res.status, 200);
  const { checkin, checkins } = res.body;
  assert.equal(checkin.idProofFileData, `${MEDIA_URL_PREFIX}${front.hash}`);
  assert.equal(checkin.idProofBackFileData, `${MEDIA_URL_PREFIX}${back.hash}`);
  assert.equal(checkin.secondaryGuests[0].idProofFileData, `${MEDIA_URL_PREFIX}${companion.hash}`);

  assert.equal(Array.isArray(checkins), true);
  assert.equal(checkins.length, 1);
  assert.equal(checkins[0].idProofFileData, `${MEDIA_URL_PREFIX}${front.hash}`);
  assert.equal(checkins[0].idProofBackFileData, `${MEDIA_URL_PREFIX}${back.hash}`);
  assert.equal(checkins[0].secondaryGuests[0].idProofFileData, `${MEDIA_URL_PREFIX}${companion.hash}`);

  // All three blobs must already be stored and marked durable before the response returned.
  for (const hash of [front.hash, back.hash, companion.hash]) {
    const stored = await db.collection(MEDIA_COLLECTION).findOne({ _id: hash });
    assert.ok(stored, `blob ${hash} must be persisted before check-in response is returned`);
    assert.equal(isDurable(hash), true, `blob ${hash} must be durable before response is returned`);
  }
});
