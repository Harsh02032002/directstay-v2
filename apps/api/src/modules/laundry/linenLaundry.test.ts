import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { MemoryDb } from '../../testing/memoryMongo';
import { registerStatePersister } from '../../db/statePersistence';
import { executeLinenAction } from './linenLaundry.service';
import { protectServerLinenOnSync } from './linenSyncGuard';
import type { StayOperationDeps } from '../stays/stays.repository';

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

/** A real write lock (one change at a time), like the server's state write lock. */
function mutex() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(fn: () => Promise<T>): Promise<T> => {
    const run = tail.then(fn, fn);
    tail = run.catch(() => undefined);
    return run;
  };
}

function makeDeps(db: any): StayOperationDeps {
  return {
    db,
    rawDb: db,
    mongoClient: null,
    isSandbox: false,
    withLock: mutex(),
    syncMemState: () => undefined,
    syncDomains: async () => undefined,
    allocateGrc: async () => ({ grcNumber: 'GRC/1/26', sequence: 1, financialYear: '2026-27' }),
    allocateInvoiceNumber: async () => ({ invoiceNumber: 'INV-0001', sequence: 1, series: 'NON_GST' as const, financialYear: '2026-27' }),
    generateAuditId: (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`,
  };
}

const HOTEL = 'hotel-linen';
const manager = { authenticated: true, role: 'Manager', hotelId: HOTEL, username: 'mgr' };
const housekeeping = { authenticated: true, role: 'Housekeeping', hotelId: HOTEL, username: 'hk' };

// Like the MySQL store: every commit writes the whole state document.
let currentDb: any = null;
registerStatePersister(async (data, info) => {
  await currentDb.collection('pms_app_state').updateOne({ _id: 'FULL_PMS_BACKUP' }, { $set: { data, updatedAt: info.nowIso } });
});
after(() => registerStatePersister(null));

async function seed(hotel: Record<string, any> = {}) {
  const db = makeDb();
  currentDb = db;
  await db.collection('pms_app_state').insertOne({
    _id: 'FULL_PMS_BACKUP',
    updatedAt: new Date().toISOString(),
    data: {
      _stateRevision: 1,
      hotels: [{ id: HOTEL, name: 'Linen Hotel', status: 'Approved', ...hotel }],
      rooms: [
        { id: 'rm-101', hotelId: HOTEL, number: '101', status: 'Occupied' },
        { id: 'rm-102', hotelId: HOTEL, number: '102', status: 'Available' },
      ],
      inventoryProducts: [
        { id: 'BS', hotelId: HOTEL, name: 'Bedsheet', code: 'BS-1', unit: 'Pcs', currentStock: 50, minimumStock: 5, status: 'In Stock' },
        { id: 'TW', hotelId: HOTEL, name: 'Towel', code: 'TW-1', unit: 'Pcs', currentStock: 40, minimumStock: 5, status: 'In Stock' },
        { id: 'OTHER', hotelId: 'hotel-other', name: 'Bedsheet', unit: 'Pcs', currentStock: 9 },
      ],
      inventorySuppliers: [{ id: 'SUP-1', hotelId: HOTEL, name: 'City Dhobi', mobile: '', gst: '', address: '' }],
      inventoryStockMovements: [],
      laundryOrders: [],
      expenses: [],
      auditLogs: [],
    },
  });
  return { db, deps: makeDeps(db) };
}

let key = 0;
const act = (deps: StayOperationDeps, action: string, payload: Record<string, any>, caller: any = housekeeping) =>
  executeLinenAction(deps, { action, hotelId: HOTEL, caller, payload, idempotencyKey: `k-${++key}` });

async function state(db: any) {
  const doc = await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' });
  return doc.data;
}
const product = async (db: any, id: string) => (await state(db)).inventoryProducts.find((p: any) => p.id === id);

test('the full flow: set up, rooms, send, partial return, damaged, cost once, totals always right', async () => {
  const { db, deps } = await seed();

  const notAllowed = await act(deps, 'setup', { productId: 'BS', opening: { clean: 30, dirty: 20 } });
  assert.equal(notAllowed.status, 403);

  const setup = await act(deps, 'setup', { productId: 'BS', opening: { clean: 30, dirty: 20 } }, manager);
  assert.equal(setup.status, 200, JSON.stringify(setup.body));
  let bs = await product(db, 'BS');
  assert.equal(bs.linenTracked, true);
  assert.equal(bs.currentStock, 50);
  assert.deepEqual([bs.linenStock.clean, bs.linenStock.dirty], [30, 20]);

  // 20 dirty: 21 cannot be sent.
  const tooMany = await act(deps, 'send', { laundryType: 'Outside', vendorId: 'SUP-1', items: [{ productId: 'BS', qty: 21 }] });
  assert.equal(tooMany.status, 409);
  assert.match(tooMany.body.error, /Only 20 Bedsheet in Dirty Stock/);

  // Linen in an occupied room is not dirty stock until housekeeping collects it.
  assert.equal((await act(deps, 'issue', { roomNumber: '101', items: [{ productId: 'BS', qty: 2 }] })).status, 200);
  bs = await product(db, 'BS');
  assert.deepEqual([bs.linenStock.clean, bs.linenStock.inRooms, bs.linenStock.byRoom['101']], [28, 2, 2]);
  assert.equal((await act(deps, 'collect', { roomNumber: '101', items: [{ productId: 'BS', qty: 2 }] })).status, 200);
  bs = await product(db, 'BS');
  assert.deepEqual([bs.linenStock.inRooms, bs.linenStock.dirty], [0, 22]);

  const sent = await act(deps, 'send', { laundryType: 'Outside', vendorId: 'SUP-1', items: [{ productId: 'BS', qty: 10 }], ratePerPiece: { BS: 15 } });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  const order = sent.body.order;
  assert.equal(order.orderNumber, 'LIN-0001');
  assert.equal(order.vendorName, 'City Dhobi');
  assert.equal(order.estimatedAmount, 150);
  bs = await product(db, 'BS');
  assert.deepEqual([bs.linenStock.dirty, bs.linenStock.outsideLaundry, bs.currentStock], [12, 10, 50]);

  // Partial return, then 9 clean + 1 damaged in total.
  const part = await act(deps, 'receive', { orderId: order.id, items: [{ productId: 'BS', cleanQty: 6 }] });
  assert.equal(part.status, 200);
  assert.equal(part.body.order.linenStatus, 'Partially Returned');
  const tooBack = await act(deps, 'receive', { orderId: order.id, items: [{ productId: 'BS', cleanQty: 4, damagedQty: 1 }] });
  assert.equal(tooBack.status, 409);
  const rest = await act(deps, 'receive', { orderId: order.id, items: [{ productId: 'BS', cleanQty: 3, damagedQty: 1 }] });
  assert.equal(rest.status, 200);
  assert.equal(rest.body.order.linenStatus, 'Returned');
  bs = await product(db, 'BS');
  assert.deepEqual(
    [bs.linenStock.clean, bs.linenStock.dirty, bs.linenStock.outsideLaundry, bs.linenStock.damaged, bs.currentStock],
    [37, 12, 0, 1, 50]
  );

  // Laundry cost: one expense per batch, linked to the vendor.
  const cost = await act(deps, 'cost', { orderId: order.id, amount: 150, billNumber: 'CD-77' }, manager);
  assert.equal(cost.status, 200, JSON.stringify(cost.body));
  assert.equal(cost.body.expense.category, 'Laundry');
  assert.equal(cost.body.expense.vendorId, 'SUP-1');
  assert.equal(cost.body.expense.amount, 150);
  assert.equal(cost.body.expense.outstandingAmount, 150);
  assert.equal(cost.body.expense.approvalStatus, 'Approved');
  assert.equal(cost.body.expense.sourceType, 'laundry_bill');
  const again = await act(deps, 'cost', { orderId: order.id, amount: 150 }, manager);
  assert.equal(again.status, 409);
  const st = await state(db);
  assert.equal(st.expenses.filter((e: any) => e.sourceId === order.id).length, 1);

  // Write-off of the damaged piece leaves the stock.
  assert.equal((await act(deps, 'writeoff', { productId: 'BS', from: 'damaged', qty: 1, reason: 'torn' })).status, 403);
  const wo = await act(deps, 'writeoff', { productId: 'BS', from: 'damaged', qty: 1, reason: 'torn' }, manager);
  assert.equal(wo.status, 200);
  bs = await product(db, 'BS');
  assert.deepEqual([bs.linenStock.damaged, bs.currentStock], [0, 49]);

  // Every change has a movement and an audit entry; other hotels are untouched.
  const fin = await state(db);
  assert.ok(fin.inventoryStockMovements.filter((m: any) => m.productId === 'BS').length >= 7);
  assert.ok(fin.inventoryStockMovements.every((m: any) => m.serverManaged === true));
  assert.equal(fin.inventoryProducts.find((p: any) => p.id === 'OTHER').currentStock, 9);
});

test('two staff sending at the same time cannot send more than there is', async () => {
  const { db, deps } = await seed();
  await act(deps, 'setup', { productId: 'TW', opening: { clean: 20, dirty: 20 } }, manager);
  const [a, b] = await Promise.all([
    act(deps, 'send', { laundryType: 'In-House', assignedStaff: 'Ravi', items: [{ productId: 'TW', qty: 15 }] }),
    act(deps, 'send', { laundryType: 'In-House', assignedStaff: 'Sita', items: [{ productId: 'TW', qty: 15 }] }),
  ]);
  const ok = [a, b].filter((r) => r.status === 200);
  const refused = [a, b].filter((r) => r.status === 409);
  assert.equal(ok.length, 1);
  assert.equal(refused.length, 1);
  const tw = await product(db, 'TW');
  assert.deepEqual([tw.linenStock.dirty, tw.linenStock.inHouseLaundry, tw.currentStock], [5, 15, 40]);
});

test('the same request sent twice moves the stock once', async () => {
  const { db, deps } = await seed();
  await act(deps, 'setup', { productId: 'TW', opening: { clean: 10, dirty: 10 } }, manager);
  const payload = { laundryType: 'In-House', assignedStaff: 'Ravi', items: [{ productId: 'TW', qty: 4 }] };
  const r1 = await executeLinenAction(deps, { action: 'send', hotelId: HOTEL, caller: housekeeping, payload, idempotencyKey: 'same-key' });
  const r2 = await executeLinenAction(deps, { action: 'send', hotelId: HOTEL, caller: housekeeping, payload, idempotencyKey: 'same-key' });
  assert.equal(r1.status, 200);
  assert.equal(r2.status, 200);
  const tw = await product(db, 'TW');
  assert.equal(tw.linenStock.dirty, 6);
  assert.equal((await state(db)).laundryOrders.length, 1);
});

test('in-house batch: staff, washing stages, cost by any staff is pending approval', async () => {
  const { db, deps } = await seed({ laundryMode: 'inhouse' });
  await act(deps, 'setup', { productId: 'TW', opening: { dirty: 8 } }, manager);
  // Only dirty given: the other 32 of the 40 towels are clean.
  assert.deepEqual([(await product(db, 'TW')).linenStock.clean, (await product(db, 'TW')).currentStock], [32, 40]);
  const outside = await act(deps, 'send', { laundryType: 'Outside', vendorName: 'X', items: [{ productId: 'TW', qty: 2 }] });
  assert.equal(outside.status, 400);
  assert.match(outside.body.error, /In-House Laundry/);
  const noStaff = await act(deps, 'send', { laundryType: 'In-House', items: [{ productId: 'TW', qty: 2 }] });
  assert.equal(noStaff.status, 400);
  const sent = await act(deps, 'send', { laundryType: 'In-House', assignedStaff: 'Ravi', items: [{ productId: 'TW', qty: 8 }] });
  assert.equal(sent.status, 200);
  const st = await act(deps, 'stage', { orderId: sent.body.order.id, stage: 'Ironing' });
  assert.equal(st.status, 200);
  assert.equal(st.body.order.stage, 'Ironing');
  const cost = await act(deps, 'cost', { orderId: sent.body.order.id, amount: 60, notes: 'detergent' });
  assert.equal(cost.status, 200);
  assert.equal(cost.body.expense.approvalStatus, 'Pending');
  assert.equal(cost.body.expense.vendorName, 'In-House Laundry');
  const done = await act(deps, 'receive', { orderId: sent.body.order.id, items: [{ productId: 'TW', cleanQty: 7, missingQty: 1 }] });
  assert.equal(done.status, 200);
  const tw = await product(db, 'TW');
  assert.deepEqual([tw.linenStock.clean, tw.linenStock.missing, tw.linenStock.inHouseLaundry, tw.currentStock], [39, 1, 0, 40]);
});

test('a stale browser save cannot overwrite linen counts or delete batches; a new stock in lands in clean once', async () => {
  const { db, deps } = await seed();
  await act(deps, 'setup', { productId: 'BS', opening: { clean: 30, dirty: 20 } }, manager);
  const sent = await act(deps, 'send', { laundryType: 'Outside', vendorName: 'Dhobi', items: [{ productId: 'BS', qty: 10 }] });
  const prev = await state(db);

  // A browser opened before the batch: old counts, no batch, plus a new purchase of 5 and a stock out of 99.
  const stale = {
    inventoryProducts: prev.inventoryProducts.map((p: any) =>
      p.id === 'BS' ? { ...p, currentStock: 55, linenStock: { clean: 35, dirty: 20 } } : p.id === 'TW' ? { ...p, linenTracked: true, linenStock: { clean: 999 } } : p
    ),
    laundryOrders: [],
    inventoryStockMovements: [
      { id: 'mov-new-in', type: 'IN', productId: 'BS', productName: 'Bedsheet', quantity: 5, hotelId: HOTEL },
      { id: 'mov-new-out', type: 'OUT', productId: 'BS', productName: 'Bedsheet', quantity: 99, hotelId: HOTEL },
    ],
  };
  const changed = new Set(Object.keys(stale));
  const out = protectServerLinenOnSync(stale, prev, changed);
  const bs = stale.inventoryProducts.find((p: any) => p.id === 'BS');
  assert.deepEqual([bs.linenStock.clean, bs.linenStock.dirty, bs.linenStock.outsideLaundry, bs.currentStock], [35, 10, 10, 55]);
  const tw = stale.inventoryProducts.find((p: any) => p.id === 'TW');
  assert.equal(tw.linenTracked, false);
  assert.equal(tw.linenStock, undefined);
  assert.deepEqual(stale.laundryOrders.map((o: any) => o.id), [sent.body.order.id]);
  assert.ok(stale.inventoryStockMovements.some((m: any) => m.serverManaged));
  assert.ok(!stale.inventoryStockMovements.some((m: any) => m.id === 'mov-new-out'));
  assert.equal(out.rejected.length, 1);

  // The same stock in sent again (already saved) is not added twice.
  const saved = { ...prev, inventoryProducts: stale.inventoryProducts, inventoryStockMovements: stale.inventoryStockMovements };
  const again = { inventoryStockMovements: stale.inventoryStockMovements };
  protectServerLinenOnSync(again, saved, new Set(['inventoryStockMovements']));
  assert.equal((again as any).inventoryProducts, undefined);
});
