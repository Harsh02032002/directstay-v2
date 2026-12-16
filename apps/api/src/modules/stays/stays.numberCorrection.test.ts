import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemoryDb } from '../../testing/memoryMongo';
import { executeNumberCorrection } from './stays.numberCorrection.service';
import type { StayOperationDeps } from './stays.repository';

const H = 'hotel-num';
const NOW = Date.parse('2026-12-16T10:00:00.000Z');

async function setup() {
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
  await db.collection('pms_app_state').insertOne({
    _id: 'FULL_PMS_BACKUP',
    updatedAt: new Date(NOW).toISOString(),
    data: {
      _stateRevision: 1,
      hotels: [{ id: H, name: 'Num Hotel' }],
      invoices: [
        { id: 'INV-A', hotelId: H, invoiceNumber: 'HRR/26-27/0337', invoiceStatus: 'Finalized', invoiceSeries: 'GST', totalAmount: 2528.77, createdAt: '2026-12-16T09:00:00.000Z', financialYear: '2026-27' },
        { id: 'INV-OLD', hotelId: H, invoiceNumber: 'HRR-0500', invoiceStatus: 'Finalized', invoiceSeries: 'GST', createdAt: '2026-12-01T09:00:00.000Z' },
        { id: 'INV-X', hotelId: H, invoiceNumber: 'HRRNGST/0104', invoiceStatus: 'Finalized', invoiceSeries: 'NON_GST', createdAt: '2026-12-16T08:00:00.000Z' },
      ],
      checkins: [
        { id: 'CI-1', hotelId: H, grcNumber: 'HRR/358/26', bookingId: 'B-1', updatedAt: '2026-12-16T07:45:00.000Z' },
        { id: 'CI-2', hotelId: H, grcNumber: 'HRR/359/26', bookingId: 'B-2', updatedAt: '2026-12-16T07:47:00.000Z' },
      ],
      bookings: [
        { id: 'B-1', hotelId: H, grcNumber: 'HRR/358/26' },
        { id: 'B-2', hotelId: H, grcNumber: 'HRR/359/26' },
      ],
      auditLogs: [],
    },
  });
  let latest: any = null;
  const deps: StayOperationDeps = {
    db,
    rawDb: db,
    mongoClient: null,
    isSandbox: false,
    withLock: async (fn) => fn(),
    syncMemState: (data) => {
      latest = data;
    },
    syncDomains: async () => undefined,
    allocateGrc: async () => ({ grcNumber: '', sequence: 0, financialYear: '' }),
    allocateInvoiceNumber: async () => ({ invoiceNumber: '', sequence: 0, series: 'GST' as const, financialYear: '' }),
    generateAuditId: (p) => `${p}-1`,
  };
  const state = async () => latest || (await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' })).data;
  return { db, deps, state };
}

const admin = { authenticated: true, role: 'Admin', hotelId: H, username: 'owner' };

test('renumbers a recent invoice and GRCs, keeps amounts, writes registry', async () => {
  const { db, deps, state } = await setup();
  const out = await executeNumberCorrection(deps, {
    hotelId: H,
    caller: admin,
    nowMs: NOW,
    payload: {
      reason: 'Continue old software series',
      invoices: [{ invoiceId: 'INV-A', newNumber: '26-27/0337' }],
      grcs: [
        { checkinId: 'CI-1', newGrc: 'HRR/530/26' },
        { checkinId: 'CI-2', newGrc: 'HRR/531/26' },
      ],
    },
  });
  assert.equal(out.status, 200, JSON.stringify(out.body));
  const s = await state();
  const inv = s.invoices.find((i: any) => i.id === 'INV-A');
  assert.equal(inv.invoiceNumber, '26-27/0337');
  assert.equal(inv.previousInvoiceNumber, 'HRR/26-27/0337');
  assert.equal(inv.totalAmount, 2528.77);
  assert.deepEqual(s.checkins.map((c: any) => c.grcNumber), ['HRR/530/26', 'HRR/531/26']);
  assert.deepEqual(s.bookings.map((b: any) => b.grcNumber), ['HRR/530/26', 'HRR/531/26']);
  const reg = await db.collection('invoice_registry').findOne({ hotelId: H, invoiceNumberUpper: '26-27/0337' });
  assert.ok(reg, 'new invoice number must be registered');
  assert.equal(await db.collection('invoice_registry').findOne({ hotelId: H, invoiceNumberUpper: 'HRR/26-27/0337' }), null);
  assert.ok(await db.collection('grc_registry').findOne({ hotelId: H, grcNumberUpper: 'HRR/531/26' }));
});

test('rejects non-admins, old invoices and numbers already in use', async () => {
  const { deps, state } = await setup();
  const staff = await executeNumberCorrection(deps, {
    hotelId: H, caller: { ...admin, role: 'Staff' }, nowMs: NOW,
    payload: { reason: 'test reason', invoices: [{ invoiceId: 'INV-A', newNumber: '26-27/0337' }] },
  });
  assert.equal(staff.status, 403);
  const old = await executeNumberCorrection(deps, {
    hotelId: H, caller: admin, nowMs: NOW,
    payload: { reason: 'test reason', invoices: [{ invoiceId: 'INV-OLD', newNumber: '26-27/0300' }] },
  });
  assert.equal(old.status, 409);
  const dup = await executeNumberCorrection(deps, {
    hotelId: H, caller: admin, nowMs: NOW,
    payload: { reason: 'test reason', invoices: [{ invoiceId: 'INV-A', newNumber: 'HRRNGST/0104' }] },
  });
  assert.equal(dup.status, 409);
  const s = await state();
  assert.equal(s.invoices.find((i: any) => i.id === 'INV-A').invoiceNumber, 'HRR/26-27/0337');
});
