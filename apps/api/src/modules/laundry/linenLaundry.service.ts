// Hotel linen laundry: stock by location, laundry batches (in-house and outside vendor) and their costs.
//
// Every change here runs on the server inside the state write lock (the MySQL state row is locked for the
// write), so two staff can never send or receive more pieces than there are. The browser only asks; it
// never sets the counts. Guest laundry (billed to the room) is not touched by anything in this file.

import { r2 } from '@directstay/shared/billing/billCalculator';
import { canRoleApproveExpense } from '@directstay/shared/billing/financeEngine';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  isLinenBatch,
  isLinenTracked,
  laundryLocationOf,
  laundryModeOf,
  laundryTypesAllowed,
  LAUNDRY_MODE_LABEL,
  linenBatchPending,
  linenItemPending,
  linenStockOf,
  linenTotal,
  LINEN_LOCATION_LABEL,
  LINEN_LOCATIONS,
  LinenStockError,
  moveLinen,
  normalizeLinenStock,
  removeLinen,
  withLinenStock,
  IN_HOUSE_STAGES,
  type LinenBatchItem,
  type LinenLaundryType,
  type LinenLocation,
  type LinenStock,
} from '@directstay/shared/laundry/linenStock';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import { resolveHotelRecord } from '../billing/billing.helpers';
import { AnyRec, OpHttpResult, ServerCallerCtx, StayOperationDeps, withIdempotency } from '../stays/stays.repository';

export const LINEN_ACTIONS = ['setup', 'issue', 'collect', 'send', 'stage', 'receive', 'cost', 'adjust', 'writeoff'] as const;
export type LinenAction = (typeof LINEN_ACTIONS)[number];

const MANAGER_ROLES = new Set(['SuperAdmin', 'Owner', 'Admin', 'Manager']);
const MAX_PIECES = 100_000;
const MAX_AMOUNT = 10_00_00_000;

class Reject extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra: AnyRec = {}
  ) {
    super(message);
  }
}

const belongsTo = (rec: AnyRec | null | undefined, hotelId: string) => Boolean(rec) && String(rec!.hotelId || 'hotel-1') === hotelId;
const performer = (caller: ServerCallerCtx) => `${caller.username || caller.role || 'Staff'} (${caller.role || 'Staff'})`;
const isManager = (caller: ServerCallerCtx) => MANAGER_ROLES.has(String(caller.role || ''));
const text = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
const ist = (nowIso: string) => new Date(new Date(nowIso).getTime() + 5.5 * 3600_000).toISOString().replace('T', ' ').slice(0, 19);

function wholeQty(v: unknown, label: string, allowZero = false): number {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || (!allowZero && n === 0) || n > MAX_PIECES) {
    throw new Reject(400, `${label}: enter a whole number${allowZero ? '' : ' of 1 or more'}.`);
  }
  return n;
}

function changedIn(before: AnyRec[], after: AnyRec[], hotelId: string): AnyRec[] {
  const prev = new Map<string, AnyRec>();
  for (const x of before || []) if (x?.id != null) prev.set(String(x.id), x);
  return (after || []).filter((x) => x?.id && belongsTo(x, hotelId) && prev.get(String(x.id)) !== x);
}

interface Work {
  stateData: AnyRec;
  hotelId: string;
  caller: ServerCallerCtx;
  nowIso: string;
  today: string;
  movements: AnyRec[];
  audit: AnyRec[];
  deps: StayOperationDeps;
  seq: number;
}

function productsOf(w: Work): AnyRec[] {
  return Array.isArray(w.stateData.inventoryProducts) ? w.stateData.inventoryProducts : [];
}

function findProduct(w: Work, productId: unknown): AnyRec {
  const id = text(productId, 120);
  const p = productsOf(w).find((x) => belongsTo(x, w.hotelId) && String(x.id) === id);
  if (!p) throw new Reject(404, 'This linen item was not found in the hotel inventory.');
  return p;
}

function trackedProduct(w: Work, productId: unknown): AnyRec {
  const p = findProduct(w, productId);
  if (!isLinenTracked(p)) throw new Reject(400, `${p.name || 'This item'} is not set up as linen yet. Turn on linen tracking for it first.`);
  return p;
}

/** Puts the new product in the list, versioned so the inventory table row is written too. */
function saveProduct(w: Work, before: AnyRec, stock: LinenStock): AnyRec {
  const next = stampEntityVersion<AnyRec>(withLinenStock({ ...before, updatedAt: w.nowIso }, stock), before, w.nowIso);
  w.stateData.inventoryProducts = productsOf(w).map((x) => (x === before ? next : x));
  return next;
}

function movement(
  w: Work,
  p: AnyRec,
  qty: number,
  kind: { type: 'IN' | 'OUT' | 'MOVE'; from?: LinenLocation; to?: LinenLocation },
  before: LinenStock,
  after: LinenStock,
  extra: { reason: string; roomNumber?: string; laundryOrderId?: string; referenceType?: string; referenceId?: string }
) {
  w.seq += 1;
  w.movements.push({
    id: `LSM-${Date.now()}-${w.seq}-${Math.random().toString(36).slice(2, 6)}`,
    hotelId: w.hotelId,
    type: kind.type,
    productId: p.id,
    productName: p.name,
    quantity: qty,
    unit: p.unit,
    date: w.today,
    createdAt: w.nowIso,
    reason: extra.reason,
    department: 'Housekeeping',
    fromLocation: kind.from,
    toLocation: kind.to,
    roomNumber: extra.roomNumber,
    laundryOrderId: extra.laundryOrderId,
    referenceType: extra.referenceType || (extra.laundryOrderId ? 'Linen Laundry' : 'Linen'),
    referenceId: extra.referenceId || extra.laundryOrderId,
    previousStock: linenTotal(before),
    newStock: linenTotal(after),
    previousLocationStock: before,
    newLocationStock: after,
    performedBy: performer(w.caller),
    serverManaged: true,
  });
}

function addAudit(w: Work, action: string, details: string, entityId?: string) {
  w.audit.push({
    id: w.deps.generateAuditId('AUD-LIN'),
    hotelId: w.hotelId,
    timestamp: w.nowIso,
    dateTime: w.nowIso,
    action,
    module: 'Laundry',
    performedBy: performer(w.caller),
    actorRole: w.caller.role || 'Staff',
    entityId,
    details,
  });
}

/** Applies one location move for one item, with its movement record. */
function moveItem(w: Work, productId: unknown, from: LinenLocation, to: LinenLocation, qty: number, extra: Parameters<typeof movement>[6]) {
  const p = trackedProduct(w, productId);
  const before = linenStockOf(p);
  let after: LinenStock;
  try {
    after = moveLinen(before, from, to, qty, { name: p.name, room: extra.roomNumber });
  } catch (err) {
    if (err instanceof LinenStockError) throw new Reject(409, err.message, { code: 'NOT_ENOUGH_STOCK' });
    throw err;
  }
  const saved = saveProduct(w, p, after);
  movement(w, saved, qty, { type: 'MOVE', from, to }, before, after, extra);
  return saved;
}

function itemList(payload: AnyRec, label = 'Quantity'): Array<{ productId: string; qty: number }> {
  const raw: AnyRec[] = Array.isArray(payload.items) ? payload.items : [];
  const merged = new Map<string, number>();
  for (const it of raw) {
    const id = text(it?.productId, 120);
    if (!id) continue;
    const q = wholeQty(it?.qty ?? it?.quantity, label, true);
    if (q > 0) merged.set(id, (merged.get(id) || 0) + q);
  }
  if (!merged.size) throw new Reject(400, 'Choose at least one linen item and a quantity.');
  return [...merged].map(([productId, qty]) => ({ productId, qty }));
}

function roomOf(w: Work, payload: AnyRec): string {
  const room = text(payload.roomNumber, 30);
  if (!room) throw new Reject(400, 'Choose the room.');
  const rooms: AnyRec[] = Array.isArray(w.stateData.rooms) ? w.stateData.rooms : [];
  if (!rooms.some((r) => belongsTo(r, w.hotelId) && String(r.number) === room)) throw new Reject(404, `Room ${room} was not found.`);
  return room;
}

function ordersOf(w: Work): AnyRec[] {
  return Array.isArray(w.stateData.laundryOrders) ? w.stateData.laundryOrders : [];
}

function findBatch(w: Work, orderId: unknown): AnyRec {
  const id = text(orderId, 120);
  const o = ordersOf(w).find((x) => belongsTo(x, w.hotelId) && (String(x.id) === id || String(x.orderNumber) === id));
  if (!o || !isLinenBatch(o)) throw new Reject(404, 'This laundry batch was not found.');
  return o;
}

function saveBatch(w: Work, before: AnyRec | null, next: AnyRec): AnyRec {
  const saved = stampEntityVersion<AnyRec>({ ...next, updatedAt: w.nowIso }, before, w.nowIso);
  w.stateData.laundryOrders = before ? ordersOf(w).map((x) => (x === before ? saved : x)) : [saved, ...ordersOf(w)];
  return saved;
}

function nextBatchNumber(w: Work): string {
  let max = 0;
  for (const o of ordersOf(w)) {
    if (!belongsTo(o, w.hotelId)) continue;
    const m = /^LIN-(\d+)$/.exec(String(o.orderNumber || ''));
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `LIN-${String(max + 1).padStart(4, '0')}`;
}

const itemsSummary = (items: AnyRec[]) => items.map((i) => `${i.quantity}× ${i.name}`).join(', ');

// ------------------------------------------------------------------ actions

/** Owner / Admin / Manager: turn linen tracking on for an inventory item and set where its pieces are now. */
function doSetup(w: Work, payload: AnyRec) {
  if (!isManager(w.caller)) throw new Reject(403, 'Only an Owner, Admin or Manager can set up linen stock.');
  const p = findProduct(w, payload.productId);
  if (payload.tracked === false) {
    if (!isLinenTracked(p)) throw new Reject(400, `${p.name} is not tracked as linen.`);
    const s = linenStockOf(p);
    const busy = s.inRooms + s.dirty + s.inHouseLaundry + s.outsideLaundry;
    if (busy > 0) throw new Reject(409, `${p.name} still has ${busy} pieces in rooms, dirty or at the laundry. Bring them back to Clean first.`);
    const next = stampEntityVersion<AnyRec>({ ...p, linenTracked: false, currentStock: s.clean, updatedAt: w.nowIso }, p, w.nowIso);
    w.stateData.inventoryProducts = productsOf(w).map((x) => (x === p ? next : x));
    addAudit(w, 'Linen Tracking Turned Off', `${p.name}: linen tracking turned off; stock kept at ${s.clean} clean.`, p.id);
    return { product: next };
  }
  const already = isLinenTracked(p);
  const opening = (payload.opening && typeof payload.opening === 'object' ? payload.opening : {}) as AnyRec;
  const before = already ? linenStockOf(p) : normalizeLinenStock({ clean: Math.max(0, Math.floor(Number(p.currentStock) || 0)) });
  const next = normalizeLinenStock({ ...before, byRoom: before.byRoom });
  if (already) {
    // Once tracked, counts change only through the actions, except a manager recount of clean / damaged.
    for (const loc of ['clean', 'damaged'] as const) {
      if (opening[loc] !== undefined) next[loc] = wholeQty(opening[loc], LINEN_LOCATION_LABEL[loc], true);
    }
  } else {
    for (const loc of ['clean', 'inRooms', 'dirty', 'damaged'] as const) {
      if (opening[loc] !== undefined) next[loc] = wholeQty(opening[loc], LINEN_LOCATION_LABEL[loc], true);
    }
    // Clean not given: the rest of the item's current stock is clean, so the total stays what it was.
    if (opening.clean === undefined) next.clean = Math.max(0, linenTotal(before) - next.inRooms - next.dirty - next.damaged);
  }
  const saved = saveProduct(w, p, next);
  const oldTotal = already ? linenTotal(before) : Math.max(0, Math.floor(Number(p.currentStock) || 0));
  const diff = linenTotal(next) - oldTotal;
  if (diff !== 0) {
    movement(w, saved, Math.abs(diff), { type: diff > 0 ? 'IN' : 'OUT' }, before, next, {
      reason: already ? 'Linen recount by manager' : 'Opening linen count',
      referenceType: 'Linen Setup',
    });
  }
  const split = LINEN_LOCATIONS.filter((l) => next[l] > 0)
    .map((l) => `${LINEN_LOCATION_LABEL[l]} ${next[l]}`)
    .join(', ');
  addAudit(
    w,
    already ? 'Linen Stock Recounted' : 'Linen Tracking Turned On',
    `${p.name}: ${split || 'no pieces'} (total ${linenTotal(next)}${diff ? `, ${diff > 0 ? '+' : ''}${diff} vs before` : ''}).`,
    p.id
  );
  return { product: saved };
}

/** Housekeeping puts clean linen in a room. */
function doIssue(w: Work, payload: AnyRec) {
  const room = roomOf(w, payload);
  const items = itemList(payload);
  const names: string[] = [];
  for (const it of items) {
    const p = moveItem(w, it.productId, 'clean', 'inRooms', it.qty, { reason: `Placed in Room ${room}`, roomNumber: room });
    names.push(`${it.qty}× ${p.name}`);
  }
  addAudit(w, 'Linen Placed in Room', `Room ${room}: ${names.join(', ')} from Clean Stock.`);
  return {};
}

/** Housekeeping collects used linen from a room: it becomes dirty stock, ready for laundry. */
function doCollect(w: Work, payload: AnyRec) {
  const room = roomOf(w, payload);
  const items = itemList(payload);
  const names: string[] = [];
  for (const it of items) {
    const p = moveItem(w, it.productId, 'inRooms', 'dirty', it.qty, { reason: `Collected from Room ${room}`, roomNumber: room });
    names.push(`${it.qty}× ${p.name}`);
  }
  addAudit(w, 'Dirty Linen Collected', `Room ${room}: ${names.join(', ')} moved to Dirty Stock.`);
  return {};
}

/** Sends dirty linen to the in-house laundry or an outside vendor, as one batch. */
function doSend(w: Work, payload: AnyRec) {
  const hotel = resolveHotelRecord(w.stateData, w.hotelId);
  const mode = laundryModeOf(hotel);
  const type: LinenLaundryType = payload.laundryType === 'Outside' ? 'Outside' : payload.laundryType === 'In-House' ? 'In-House' : (null as any);
  if (!type) throw new Reject(400, 'Choose In-House Laundry or Outside Laundry.');
  if (!laundryTypesAllowed(mode).includes(type)) {
    throw new Reject(400, `This hotel is set to ${LAUNDRY_MODE_LABEL[mode]}. Change it in Property Setup → Laundry Settings.`);
  }
  let vendorId: string | undefined;
  let vendorName: string | undefined;
  let assignedStaff: string | undefined;
  if (type === 'Outside') {
    vendorId = text(payload.vendorId, 120) || undefined;
    vendorName = text(payload.vendorName, 120);
    if (vendorId) {
      const sup = (Array.isArray(w.stateData.inventorySuppliers) ? w.stateData.inventorySuppliers : []).find(
        (s: AnyRec) => belongsTo(s, w.hotelId) && String(s.id) === vendorId
      );
      if (!sup) throw new Reject(404, 'This laundry vendor was not found.');
      vendorName = String(sup.name || vendorName || '');
    }
    if (!vendorName) throw new Reject(400, 'Choose or type the laundry vendor.');
  } else {
    assignedStaff = text(payload.assignedStaff, 120);
    if (!assignedStaff) throw new Reject(400, 'Choose the staff member who will wash this batch.');
  }
  const rate = payload.ratePerPiece && typeof payload.ratePerPiece === 'object' ? (payload.ratePerPiece as AnyRec) : {};
  const items = itemList(payload);
  const orderNumber = nextBatchNumber(w);
  const orderId = `LNB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const to = laundryLocationOf(type);
  const linenItems: LinenBatchItem[] = [];
  const legacyItems: AnyRec[] = [];
  for (const it of items) {
    const p = moveItem(w, it.productId, 'dirty', to, it.qty, {
      reason: `Sent to ${type === 'Outside' ? vendorName : 'In-House Laundry'} (${orderNumber})`,
      laundryOrderId: orderId,
    });
    const unit = Math.max(0, r2(Number(rate[it.productId]) || 0));
    linenItems.push({ productId: p.id, name: p.name, quantity: it.qty, cleanQty: 0, damagedQty: 0, missingQty: 0 });
    legacyItems.push({ itemId: p.id, name: p.name, unitPrice: unit, quantity: it.qty, total: r2(unit * it.qty), returnedQty: 0 });
  }
  const estimate = r2(legacyItems.reduce((s, i) => s + i.total, 0));
  const order = saveBatch(w, null, {
    id: orderId,
    orderNumber,
    hotelId: w.hotelId,
    orderType: 'Hotel Linen Laundry',
    serverManaged: true,
    laundryType: type,
    vendorId,
    vendorName: type === 'Outside' ? vendorName : 'In-House Laundry',
    assignedStaff,
    items: legacyItems,
    linenItems,
    totalAmount: estimate,
    estimatedAmount: estimate,
    paymentStatus: 'Pending',
    deliveryStatus: 'Pending',
    linenStatus: 'Sent',
    stage: 'Sent',
    date: w.today,
    createdAt: w.nowIso,
    notes: text(payload.notes, 500) || undefined,
    handledBy: performer(w.caller),
    history: [{ at: w.nowIso, by: performer(w.caller), action: 'Sent', details: itemsSummary(linenItems) }],
  });
  addAudit(
    w,
    'Linen Sent to Laundry',
    `${orderNumber}: ${itemsSummary(linenItems)} sent to ${type === 'Outside' ? `${vendorName} (outside)` : `In-House Laundry, assigned to ${assignedStaff}`}.`,
    orderId
  );
  return { order };
}

/** In-house batches: washing → drying → ironing → ready. Only a record; stock moves when pieces are received. */
function doStage(w: Work, payload: AnyRec) {
  const o = findBatch(w, payload.orderId);
  if (o.laundryType !== 'In-House') throw new Reject(400, 'Washing stages are for in-house laundry batches.');
  const stage = String(payload.stage || '');
  if (!(IN_HOUSE_STAGES as readonly string[]).includes(stage)) throw new Reject(400, 'Choose a valid washing stage.');
  if (linenBatchPending(o) <= 0) throw new Reject(409, `${o.orderNumber} is already completed.`);
  const assignedStaff = text(payload.assignedStaff, 120) || o.assignedStaff;
  const order = saveBatch(w, o, {
    ...o,
    stage,
    assignedStaff,
    deliveryStatus: stage === 'Ready' ? 'Ready for Delivery' : stage === 'Ironing' ? 'Ironing' : stage === 'Sent' ? 'Pending' : 'In Wash',
    history: [...(o.history || []), { at: w.nowIso, by: performer(w.caller), action: `Stage: ${stage}`, details: assignedStaff ? `Staff ${assignedStaff}` : '' }],
  });
  addAudit(w, 'Laundry Stage Updated', `${o.orderNumber}: ${stage}${assignedStaff ? ` (staff ${assignedStaff})` : ''}.`, o.id);
  return { order };
}

/** Pieces come back from the laundry: clean → Clean Stock, damaged → Damaged, missing → Missing. Partial returns allowed. */
function doReceive(w: Work, payload: AnyRec) {
  const o = findBatch(w, payload.orderId);
  const from = laundryLocationOf(o.laundryType === 'Outside' ? 'Outside' : 'In-House');
  const raw: AnyRec[] = Array.isArray(payload.items) ? payload.items : [];
  const linenItems: LinenBatchItem[] = (o.linenItems as LinenBatchItem[]).map((i) => ({ ...i }));
  const lines: string[] = [];
  let total = 0;
  for (const r of raw) {
    const item = linenItems.find((i) => String(i.productId) === text(r?.productId, 120));
    if (!item) throw new Reject(400, 'An item that is not in this batch was entered.');
    const clean = wholeQty(r?.cleanQty, `${item.name} clean`, true);
    const damaged = wholeQty(r?.damagedQty, `${item.name} damaged`, true);
    const missing = wholeQty(r?.missingQty, `${item.name} missing`, true);
    const sum = clean + damaged + missing;
    if (!sum) continue;
    const pending = linenItemPending(item);
    if (sum > pending) throw new Reject(409, `${item.name}: only ${pending} still at the laundry in ${o.orderNumber}; you entered ${sum}.`, { code: 'MORE_THAN_SENT' });
    for (const [to, q] of [
      ['clean', clean],
      ['damaged', damaged],
      ['missing', missing],
    ] as Array<[LinenLocation, number]>) {
      if (q > 0) moveItem(w, item.productId, from, to, q, { reason: `Received from ${o.vendorName || 'laundry'} (${o.orderNumber}) as ${LINEN_LOCATION_LABEL[to]}`, laundryOrderId: o.id });
    }
    item.cleanQty = (item.cleanQty || 0) + clean;
    item.damagedQty = (item.damagedQty || 0) + damaged;
    item.missingQty = (item.missingQty || 0) + missing;
    total += sum;
    lines.push(`${item.name}: ${clean} clean${damaged ? `, ${damaged} damaged` : ''}${missing ? `, ${missing} missing` : ''}`);
  }
  if (!total) throw new Reject(400, 'Enter how many pieces came back.');
  const pendingAfter = linenItems.reduce((s, i) => s + linenItemPending(i), 0);
  const order = saveBatch(w, o, {
    ...o,
    linenItems,
    items: (o.items || []).map((li: AnyRec) => {
      const m = linenItems.find((i) => String(i.productId) === String(li.itemId));
      return m ? { ...li, returnedQty: (m.cleanQty || 0) + (m.damagedQty || 0) + (m.missingQty || 0) } : li;
    }),
    linenStatus: pendingAfter > 0 ? 'Partially Returned' : 'Returned',
    stage: pendingAfter > 0 ? o.stage : 'Completed',
    deliveryStatus: pendingAfter > 0 ? o.deliveryStatus : 'Delivered',
    lastReturnedAt: w.nowIso,
    completedAt: pendingAfter > 0 ? o.completedAt : w.nowIso,
    history: [...(o.history || []), { at: w.nowIso, by: performer(w.caller), action: 'Received', details: lines.join('; ') }],
  });
  addAudit(w, 'Linen Received from Laundry', `${o.orderNumber}: ${lines.join('; ')}. ${pendingAfter > 0 ? `${pendingAfter} still pending.` : 'Batch complete.'}`, o.id);
  return { order };
}

/** Confirms the laundry cost: one Laundry expense per batch in the Financial Hub. Payments use the Finance pay screen. */
function doCost(w: Work, payload: AnyRec) {
  const o = findBatch(w, payload.orderId);
  const expenses: AnyRec[] = Array.isArray(w.stateData.expenses) ? w.stateData.expenses : [];
  const existing = expenses.find(
    (e) => belongsTo(e, w.hotelId) && ((e.sourceType === 'laundry_bill' && String(e.sourceId) === String(o.id)) || String(e.id) === String(o.expenseId || ''))
  );
  if (existing && !existing.isDeleted && existing.status !== 'Rejected' && existing.approvalStatus !== 'Rejected') {
    throw new Reject(409, `${o.orderNumber} already has its laundry expense ${existing.expenseNo || existing.id} (₹${existing.amount}). Change it in Finance → Expenses.`, {
      code: 'EXPENSE_EXISTS',
      expenseId: existing.id,
    });
  }
  const amount = Number(payload.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) throw new Reject(400, 'Enter the laundry bill amount.');
  const total = r2(amount);
  const isOutside = o.laundryType === 'Outside';
  const billNo = text(payload.billNumber, 60) || undefined;
  const canApprove = canRoleApproveExpense(w.caller.role || '');
  const payNow = canApprove && payload.paidNow === true;
  const method = text(payload.paymentMethod, 40) || 'Cash';
  const count = expenses.filter((e) => belongsTo(e, w.hotelId)).length;
  const id = `EXP-LIN-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const desc = isOutside
    ? `Laundry bill ${billNo ? `${billNo} ` : ''}from ${o.vendorName} for ${o.orderNumber} (${itemsSummary(o.linenItems)})`
    : `In-house laundry cost for ${o.orderNumber} (${itemsSummary(o.linenItems)})${text(payload.notes, 200) ? `: ${text(payload.notes, 200)}` : ''}`;
  const approval = canApprove ? 'Approved' : 'Pending';
  const expense: AnyRec = {
    id,
    hotelId: w.hotelId,
    expenseNo: `EXP-${1000 + count + 1}`,
    department: 'Housekeeping',
    category: 'Laundry',
    subcategory: isOutside ? 'Outside Laundry Vendor' : 'In-House Laundry',
    vendorId: o.vendorId,
    vendorName: isOutside ? o.vendorName : 'In-House Laundry',
    invoiceReference: billNo,
    date: w.today,
    dueDate: text(payload.dueDate, 10) || w.today,
    description: desc,
    baseAmount: total,
    taxRate: 0,
    taxAmount: 0,
    gstAmount: 0,
    amount: total,
    amountPaid: payNow ? total : 0,
    outstandingAmount: payNow ? 0 : total,
    paymentSource: payNow ? (method === 'Cash' ? 'Cash Drawer' : 'Bank Account') : 'Bank Account',
    paymentMethod: method,
    paymentStatus: payNow ? 'Paid' : 'Unpaid',
    paidDate: payNow ? w.today : undefined,
    paidBy: payNow ? w.caller.username || w.caller.role : undefined,
    approvalStatus: approval,
    status: approval,
    approvedBy: canApprove ? w.caller.username || w.caller.role : undefined,
    approvedDate: canApprove ? w.today : undefined,
    notes: text(payload.notes, 500) || undefined,
    createdBy: w.caller.username || w.caller.role,
    sourceType: 'laundry_bill',
    sourceId: o.id,
    idempotencyKey: `laundry_bill:${o.id}`,
    auditHistory: [
      {
        action: 'Laundry Expense Recorded',
        status: `${approval} / ${payNow ? 'Paid' : 'Unpaid'}`,
        performedBy: performer(w.caller),
        dateTime: ist(w.nowIso),
        notes: desc,
      },
    ],
    createdAt: w.nowIso,
    updatedAt: w.nowIso,
  };
  w.stateData.expenses = [expense, ...expenses];
  const order = saveBatch(w, o, {
    ...o,
    totalAmount: total,
    billAmount: total,
    billNumber: billNo,
    expenseId: id,
    costConfirmedAt: w.nowIso,
    history: [...(o.history || []), { at: w.nowIso, by: performer(w.caller), action: 'Cost confirmed', details: `₹${total} → ${expense.expenseNo}` }],
  });
  addAudit(
    w,
    'Laundry Expense Created',
    `${o.orderNumber}: ₹${total} laundry expense ${expense.expenseNo} (${approval}, ${payNow ? `paid ${method}` : 'unpaid'})${isOutside ? ` for ${o.vendorName}` : ''}.`,
    id
  );
  return { order, expense };
}

/** Owner / Admin / Manager: damaged repaired, missing found, etc. Laundry places move only through batches. */
function doAdjust(w: Work, payload: AnyRec) {
  if (!isManager(w.caller)) throw new Reject(403, 'Only an Owner, Admin or Manager can move linen between places by hand.');
  const from = String(payload.from) as LinenLocation;
  const to = String(payload.to) as LinenLocation;
  const allowed: LinenLocation[] = ['clean', 'dirty', 'damaged', 'missing'];
  if (!allowed.includes(from) || !allowed.includes(to) || from === to) {
    throw new Reject(400, 'Choose two of Clean, Dirty, Damaged, Missing. Rooms and laundry change only through their own steps.');
  }
  const reason = text(payload.reason, 300);
  if (!reason) throw new Reject(400, 'Write the reason for this change.');
  const qty = wholeQty(payload.qty, 'Quantity');
  const p = moveItem(w, payload.productId, from, to, qty, { reason: `Manager change: ${reason}`, referenceType: 'Linen Adjustment' });
  addAudit(w, 'Linen Moved by Manager', `${p.name}: ${qty} from ${LINEN_LOCATION_LABEL[from]} to ${LINEN_LOCATION_LABEL[to]}. Reason: ${reason}.`, p.id);
  return { product: p };
}

/** Owner / Admin / Manager: damaged or missing pieces leave the stock for good. */
function doWriteOff(w: Work, payload: AnyRec) {
  if (!isManager(w.caller)) throw new Reject(403, 'Only an Owner, Admin or Manager can write off linen.');
  const from = String(payload.from) as LinenLocation;
  if (from !== 'damaged' && from !== 'missing') throw new Reject(400, 'Only damaged or missing linen can be written off.');
  const reason = text(payload.reason, 300);
  if (!reason) throw new Reject(400, 'Write the reason for the write-off.');
  const qty = wholeQty(payload.qty, 'Quantity');
  const p = trackedProduct(w, payload.productId);
  const before = linenStockOf(p);
  let after: LinenStock;
  try {
    after = removeLinen(before, from, qty, p.name);
  } catch (err) {
    if (err instanceof LinenStockError) throw new Reject(409, err.message, { code: 'NOT_ENOUGH_STOCK' });
    throw err;
  }
  const saved = saveProduct(w, p, after);
  movement(w, saved, qty, { type: 'OUT', from }, before, after, { reason: `Written off (${LINEN_LOCATION_LABEL[from]}): ${reason}`, referenceType: 'Linen Write-off' });
  addAudit(w, 'Linen Written Off', `${p.name}: ${qty} ${LINEN_LOCATION_LABEL[from].toLowerCase()} written off. Reason: ${reason}.`, p.id);
  return { product: saved };
}

const RUN: Record<LinenAction, (w: Work, payload: AnyRec) => AnyRec> = {
  setup: doSetup,
  issue: doIssue,
  collect: doCollect,
  send: doSend,
  stage: doStage,
  receive: doReceive,
  cost: doCost,
  adjust: doAdjust,
  writeoff: doWriteOff,
};

/**
 * POST /api/laundry/linen/:action
 * setup | issue | collect | send | stage | receive | cost | adjust | writeoff
 */
export async function executeLinenAction(
  deps: StayOperationDeps,
  params: { action: string; hotelId: string; caller: ServerCallerCtx; payload: AnyRec; idempotencyKey?: string; expectedRevision?: number | null }
) {
  const action = params.action as LinenAction;
  if (!(LINEN_ACTIONS as readonly string[]).includes(action)) {
    return { status: 404, body: { success: false, error: 'Unknown laundry action.' } };
  }
  const { hotelId, caller, payload } = params;
  const exec = await withIdempotency(deps, hotelId, `linen_${action}`, params.idempotencyKey, async () => {
    const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
      db: deps.db,
      rawDb: deps.rawDb,
      mongoClient: deps.mongoClient,
      isSandbox: deps.isSandbox,
      withLock: deps.withLock,
      expectedRevision: params.expectedRevision,
      changedKeys: new Set(['inventoryProducts', 'inventoryStockMovements', 'laundryOrders', 'expenses', 'auditLogs']),
      syncMemState: deps.syncMemState,
      syncDomains: deps.syncDomains,
      mutate: async (stateData, ctx) => {
        const productsBefore: AnyRec[] = Array.isArray(stateData.inventoryProducts) ? [...stateData.inventoryProducts] : [];
        const ordersBefore: AnyRec[] = Array.isArray(stateData.laundryOrders) ? [...stateData.laundryOrders] : [];
        const expensesBefore: AnyRec[] = Array.isArray(stateData.expenses) ? [...stateData.expenses] : [];
        const w: Work = { stateData, hotelId, caller, nowIso: ctx.nowIso, today: getTodayIst(), movements: [], audit: [], deps, seq: 0 };
        let out: AnyRec;
        try {
          out = RUN[action](w, payload || {});
        } catch (err) {
          if (err instanceof Reject) {
            return { abortPersist: true, result: { status: err.status, body: { success: false, error: err.message, ...err.extra } } };
          }
          throw err;
        }
        if (w.movements.length) {
          const prev: AnyRec[] = Array.isArray(stateData.inventoryStockMovements) ? stateData.inventoryStockMovements : [];
          stateData.inventoryStockMovements = [...w.movements, ...prev];
        }
        stateData.auditLogs = [...w.audit, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];
        return {
          result: {
            status: 200,
            body: {
              success: true,
              mergeMode: 'upsert',
              stateRevision: ctx.revision,
              ...out,
              inventoryProducts: changedIn(productsBefore, stateData.inventoryProducts as AnyRec[], hotelId),
              inventoryStockMovements: w.movements,
              laundryOrders: changedIn(ordersBefore, stateData.laundryOrders as AnyRec[], hotelId),
              expenses: changedIn(expensesBefore, stateData.expenses as AnyRec[], hotelId),
              auditLogs: w.audit,
            },
          },
        };
      },
    });
    return committed.result;
  });
  return exec.payload;
}
