/**
 * POST /api/db/sync normalisation: unchanged check-ins / invoices keep their object identity (so the state store
 * skips them), and invoice_registry is only written for Cancelled/Superseded invoices whose row is not already
 * at that status (it used to rewrite every historical one on every sync).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryDb } from '../../testing/memoryMongo';
import { normalizeSyncedCheckinsAndInvoices } from './state.sync.invoices.service';

const legacyCtx: any = {
  allocateAtomicGrcFromDb: async () => {
    throw new Error('no new check-ins in these tests');
  },
  allocateAtomicInvoiceNumberFromDb: async () => {
    throw new Error('no number collisions in these tests');
  },
  ensureGrcRegistryIndex: async () => {},
  ensureInvoiceRegistryIndex: async () => {},
  parseGrcSeqNumber: () => 0,
  resolveFinancialYearParts: () => ({ fyLabel: '2026-27', fyShortYear: '26' }),
};

async function sync(db: MemoryDb, prevData: Record<string, any>) {
  const data = { checkins: [...prevData.checkins], invoices: [...prevData.invoices] };
  const mergedStateData: Record<string, any> = { ...prevData, ...data };
  await normalizeSyncedCheckinsAndInvoices({
    db: db as any,
    data,
    prevData,
    mergedStateData,
    caller: { username: 'admin', role: 'Admin' },
    callerHotelId: 'h1',
    explicitDeletedInvSet: new Set(),
    explicitDeletedBkgSet: new Set(),
    isSuperAdminCaller: false,
    legacyCtx,
  });
  return mergedStateData;
}

function countRegistryWrites(db: MemoryDb) {
  const col = db.collection('invoice_registry');
  const keys: string[] = [];
  const orig = col.updateOne.bind(col);
  col.updateOne = async (filter: any, update: any, opts?: any) => {
    if (update?.$set?.status) keys.push(`${filter.hotelId}::${filter.invoiceNumberUpper}`);
    return orig(filter, update, opts);
  };
  return keys;
}

const finalized = (id: string, num: string, extra: Record<string, unknown> = {}) => ({
  id, hotelId: 'h1', invoiceNumber: num, isFinalInvoice: true, invoiceStatus: 'Finalized', finalAmount: 1050, ...extra,
});

test('registry: only rows whose status differs are written; missing rows are not created', async () => {
  const db = new MemoryDb();
  const reg = db.collection('invoice_registry');
  await reg.insertOne({ _id: 'r1', hotelId: 'h1', invoiceNumberUpper: 'INV/1', status: 'Superseded', updatedAt: 'old' });
  await reg.insertOne({ _id: 'r2', hotelId: 'h1', invoiceNumberUpper: 'INV/2', status: 'Finalized', updatedAt: 'old' });
  await reg.insertOne({ _id: 'r3', hotelId: 'h1', invoiceNumberUpper: 'INV/3', status: 'Finalized', updatedAt: 'old' });
  await reg.insertOne({ _id: 'r4a', hotelId: 'h1', invoiceNumberUpper: 'INV/4', status: 'Cancelled', updatedAt: 'old' });
  await reg.insertOne({ _id: 'r4b', hotelId: 'h1', invoiceNumberUpper: 'INV/4', status: 'Finalized', updatedAt: 'old' });
  const prevData = {
    hotels: [{ id: 'h1' }],
    checkins: [],
    invoices: [
      finalized('I1', 'INV/1', { invoiceStatus: 'Superseded', isSuperseded: true }), // already Superseded: no write
      finalized('I2', 'inv/2', { invoiceStatus: 'Superseded', isSuperseded: true }), // Finalized → Superseded
      finalized('I3', 'INV/3', { invoiceStatus: 'Cancelled' }), // Finalized → Cancelled
      finalized('I4', 'INV/4', { invoiceStatus: 'Cancelled' }), // two rows for one number: always written
      finalized('I5', 'INV/5', { invoiceStatus: 'Cancelled' }), // no row: nothing written or created
      finalized('I6', 'INV/6'), // active: not a status update
    ],
  };
  const writes = countRegistryWrites(db);
  await sync(db, prevData);
  assert.deepEqual(writes, ['h1::INV/2', 'h1::INV/3', 'h1::INV/4']);
  const rows = await reg.find({}).toArray();
  const byId = Object.fromEntries(rows.map((r: any) => [r._id, r]));
  assert.equal(byId.r1.updatedAt, 'old', 'unchanged row keeps its updatedAt');
  assert.equal(byId.r2.status, 'Superseded');
  assert.equal(byId.r3.status, 'Cancelled');
  assert.equal(byId.r4a.status, 'Cancelled');
  assert.equal(rows.some((r: any) => r.invoiceNumberUpper === 'INV/5' && r.status === 'Cancelled'), false);

  // The next sync finds every row at its target status (except the ambiguous number) and writes nothing else
  writes.length = 0;
  await sync(db, prevData);
  assert.deepEqual(writes, ['h1::INV/4']);
});

test('unchanged check-ins and invoices keep their identity; ones that need fixes are new objects', async () => {
  const db = new MemoryDb();
  const okCheckin = {
    id: 'C1', hotelId: 'h1', bookingId: 'B1',
    allocatedServices: [{ id: 'A1', serviceId: 'S1', serviceName: 'Laundry', configuredAmount: 150, chargedAmount: 150, isChargeable: true }],
    extraCharges: [{ id: 'A1', amount: 150, description: 'Laundry' }],
  };
  const noExtras = { id: 'C2', hotelId: 'h1', bookingId: 'B2' };
  const wrongPrice = {
    id: 'C3', hotelId: 'h1', bookingId: 'B3',
    allocatedServices: [{ id: 'A3', serviceId: 'S1', serviceName: 'Laundry', configuredAmount: 99, chargedAmount: 99, isChargeable: true }],
    extraCharges: [{ id: 'A3', amount: 99, description: 'Laundry' }],
  };
  const draft = { id: 'I1', hotelId: 'h1', bookingId: 'B1', invoiceNumber: 'FOLIO/1', roomCharges: 1000, subtotal: 1000, gstRate: 5, gst: 50 };
  const prevData = {
    hotels: [{ id: 'h1' }],
    waterBottles: [{ id: 'S1', recordType: 'service_catalog', serviceName: 'Laundry', configuredAmount: 150, hotelId: 'h1' }],
    checkins: [okCheckin, noExtras, wrongPrice],
    invoices: [draft],
  };
  const first = await sync(db, prevData);
  assert.equal(first.checkins[0], okCheckin, 'already normalised check-in is the same object');
  assert.notEqual(first.checkins[1], noExtras);
  assert.deepEqual(first.checkins[1], { ...noExtras, allocatedServices: undefined, extraCharges: [] });
  assert.equal(first.checkins[2].allocatedServices[0].configuredAmount, 150);
  assert.equal(first.checkins[2].extraCharges[0].amount, 150);
  assert.notEqual(first.invoices[0], draft, 'draft gains its computed totals once');

  // Feed the normalised result back: nothing left to change, so every record (and the arrays) keep identity
  const second = await sync(db, { ...prevData, checkins: first.checkins, invoices: first.invoices });
  first.checkins.forEach((c: any, i: number) => assert.equal(second.checkins[i], c, `check-in ${i}`));
  assert.equal(second.invoices[0], first.invoices[0]);
  assert.deepEqual(second.invoices[0], first.invoices[0]);
});

async function syncDelete(
  db: MemoryDb,
  prevData: Record<string, any>,
  clientInvoices: any[],
  del: { inv?: string[]; bkg?: string[]; hotelId?: string }
) {
  const data = { checkins: [], invoices: clientInvoices };
  const mergedStateData: Record<string, any> = { ...prevData, ...data };
  await normalizeSyncedCheckinsAndInvoices({
    db: db as any,
    data,
    prevData,
    mergedStateData,
    caller: { username: 'owner1', role: 'Admin' },
    callerHotelId: del.hotelId || 'h1',
    explicitDeletedInvSet: new Set(del.inv || []),
    explicitDeletedBkgSet: new Set(del.bkg || []),
    isSuperAdminCaller: false,
    legacyCtx,
  });
  return mergedStateData;
}

test('deleting a guest cancels its issued bills instead of removing them; drafts still go', async () => {
  const db = new MemoryDb();
  const prevData = {
    checkins: [],
    invoices: [
      finalized('INV-A', 'GST/0376', { bookingId: 'B1' }),
      finalized('INV-OLD', 'GST/0375', { bookingId: 'B1', isSuperseded: true, invoiceStatus: 'Superseded' }),
      { id: 'FOLIO-B1', hotelId: 'h1', bookingId: 'B1', invoiceNumber: 'FOLIO/1', invoiceStatus: 'Draft' },
      finalized('INV-OTHER', 'GST/0377', { bookingId: 'B2' }),
    ],
  };
  // The client dropped everything of booking B1 (older app version).
  const out = await syncDelete(db, prevData, [prevData.invoices[3]], { bkg: ['B1'], inv: ['INV-A', 'INV-OLD', 'FOLIO-B1'] });
  const byId = new Map<string, any>(out.invoices.map((i: any) => [i.id, i]));
  assert.equal(byId.get('INV-A')?.invoiceStatus, 'Cancelled', 'issued bill kept as Cancelled');
  assert.equal(byId.get('INV-A')?.invoiceNumber, 'GST/0376', 'number kept');
  assert.equal(byId.get('INV-A')?.cancelledBy, 'owner1');
  assert.equal(byId.get('INV-A')?.finalAmount, 1050, 'amounts untouched');
  assert.equal(byId.get('INV-OLD')?.invoiceStatus, 'Superseded', 'superseded bill kept as it was');
  assert.equal(byId.has('FOLIO-B1'), false, 'draft folio removed');
  assert.equal(byId.get('INV-OTHER')?.invoiceStatus, 'Finalized', 'other guests untouched');
});

test('a client that sends the deleted guest bill as Cancelled gets the server copy cancelled, nothing else changed', async () => {
  const db = new MemoryDb();
  const prevData = { checkins: [], invoices: [finalized('INV-A', 'GST/0376', { bookingId: 'B1' })] };
  const tampered = { ...prevData.invoices[0], invoiceStatus: 'Cancelled', finalAmount: 1 };
  const out = await syncDelete(db, prevData, [tampered], { bkg: ['B1'], inv: ['INV-A'] });
  assert.equal(out.invoices.length, 1);
  assert.equal(out.invoices[0].invoiceStatus, 'Cancelled');
  assert.equal(out.invoices[0].finalAmount, 1050, 'amounts come from the saved bill, not the client');
});

test('an issued bill a client leaves out without deleting its guest is kept', async () => {
  const db = new MemoryDb();
  const prevData = {
    checkins: [],
    invoices: [{ id: 'INV-S', hotelId: 'h1', bookingId: 'B1', invoiceNumber: 'GST/0380', invoiceStatus: 'Superseded', isSuperseded: true }],
  };
  const out = await syncDelete(db, prevData, [], {});
  assert.equal(out.invoices.length, 1);
  assert.equal(out.invoices[0].invoiceStatus, 'Superseded');
});

test('another hotel cannot cancel bills by deleting a booking id', async () => {
  const db = new MemoryDb();
  const prevData = { checkins: [], invoices: [finalized('INV-A', 'GST/0376', { bookingId: 'B1' })] };
  const out = await syncDelete(db, prevData, [], { bkg: ['B1'], inv: ['INV-A'], hotelId: 'h2' });
  assert.equal(out.invoices[0].invoiceStatus, 'Finalized');
});
