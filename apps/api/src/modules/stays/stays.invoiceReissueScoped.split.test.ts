import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemoryDb } from '../../testing/memoryMongo';
import { executeAuthoritativeInvoiceReissue } from './stays.invoiceReissue.service';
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
  let seq = 100;
  return {
    db,
    rawDb: db,
    mongoClient: null,
    isSandbox: false,
    withLock: async (fn) => fn(),
    syncMemState: () => undefined,
    syncDomains: async () => undefined,
    allocateGrc: async () => ({ grcNumber: 'GRC/1', sequence: 1, financialYear: '2026-27' }),
    allocateInvoiceNumber: async (_db: any, opts: any) => {
      seq += 1;
      return {
        invoiceNumber: `${opts.series === 'GST' ? 'GST' : 'BOS'}/${seq}${opts.suffix || ''}`,
        sequence: seq,
        series: opts.series,
        financialYear: '2026-27',
      };
    },
    generateAuditId: (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`,
  };
}

const HOTEL = 'hotel-split-reissue';

/** A checked-out 2-night stay: room ₹1,800/night (+5% GST), one ₹540 food order posted to the room. */
function stayState(opts: { roomInclusive?: boolean; paid: number; combinedInvoice?: boolean; checkedOut?: boolean }): Record<string, any> {
  const roomRate = 1800;
  const booking: Record<string, any> = {
    id: 'BKG-S1',
    bookingNo: 'S1',
    hotelId: HOTEL,
    customerName: 'Split Guest',
    mobile: '9000000001',
    roomNumber: '103',
    roomNumbers: ['103'],
    bookedRooms: [{ roomNumber: '103', category: 'Deluxe', rate: roomRate }],
    checkInDate: '2026-12-17',
    checkOutDate: '2026-12-19',
    nights: 2,
    gstInvoice: true,
    isWithoutGst: false,
    gstRate: 5,
    taxRate: 5,
    roomRateIncludesGst: Boolean(opts.roomInclusive),
    status: opts.checkedOut === false ? 'Checked In' : 'CheckedOut',
    payments: opts.paid > 0 ? [{ id: 'PAY-1', amount: opts.paid, paymentMethod: 'Bank Transfer', date: '2026-12-17' }] : [],
  };
  const checkin: Record<string, any> = {
    id: 'BKG-S1',
    bookingId: 'BKG-S1',
    hotelId: HOTEL,
    guestName: 'Split Guest',
    roomNumber: '103',
    bookedRooms: [{ roomNumber: '103', category: 'Deluxe', rate: roomRate }],
    roomRate,
    checkInDate: '2026-12-17',
    checkOutDate: '2026-12-19',
    nights: 2,
    gstRate: 5,
    roomRateIncludesGst: Boolean(opts.roomInclusive),
    status: opts.checkedOut === false ? 'Active' : 'Checked Out',
  };
  const roomTaxable = opts.roomInclusive ? 3428.57 : 3600;
  const roomTax = opts.roomInclusive ? 171.43 : 180;
  const invoices = opts.combinedInvoice
    ? [
        {
          id: 'INV-STAY-BKG-S1',
          invoiceNumber: 'GST/100',
          hotelId: HOTEL,
          bookingId: 'BKG-S1',
          checkInId: 'BKG-S1',
          invoiceStatus: 'Finalized',
          invoiceScope: 'Booking + Other Services',
          invoiceSeries: 'GST',
          isSeparateInvoice: false,
          isWithoutGst: false,
          gstRate: 5,
          roomCharges: roomTaxable,
          roomTax,
          foodCharges: 540,
          taxAmount: r2(roomTax + 27),
          finalAmount: r2(roomTaxable + roomTax + 567),
          paidAmount: opts.paid,
          paymentHistory: opts.paid > 0 ? [{ id: 'PAY-1', amount: opts.paid, method: 'Bank Transfer' }] : [],
        },
      ]
    : [];
  return {
    _stateRevision: 1,
    hotels: [{ id: HOTEL, name: 'Split Hotel', status: 'Approved', isGstEnabled: true, gstNumber: '22AAAAA0000A1Z5' }],
    taxSettings: [{ hotelId: HOTEL, roomGstRate: 5, foodGstRate: 5 }],
    rooms: [{ id: 'rm-103', hotelId: HOTEL, number: '103', category: 'Deluxe', rate: roomRate, status: 'Available' }],
    bookings: [booking],
    checkins: [checkin],
    posOrders: [
      {
        id: 'POS-1',
        orderNumber: 'POS-1',
        hotelId: HOTEL,
        bookingId: 'BKG-S1',
        roomNumber: '103',
        date: '2026-12-18',
        items: [{ name: 'Thali', qty: 2, price: 270 }],
        subtotal: 540,
        total: 567,
        gstRate: 5,
        taxAmount: 27,
        isWithoutGst: false,
        paymentStatus: 'Unpaid',
        postToRoomBill: true,
      },
    ],
    invoices,
    vouchers: [],
    auditLogs: [],
  };
}

function r2(v: number) {
  return Math.round(v * 100) / 100;
}

async function reissue(state: Record<string, any>, payload: Record<string, any>) {
  const db = makeDb();
  await db.collection('pms_app_state').insertOne({ _id: 'FULL_PMS_BACKUP', updatedAt: new Date().toISOString(), data: state });
  const res: any = await executeAuthoritativeInvoiceReissue(makeDeps(db), {
    hotelId: HOTEL,
    caller: { authenticated: true, role: 'Admin', hotelId: HOTEL, username: 'tester' } as any,
    payload: { action: 'scoped_reissue', hotelId: HOTEL, bookingId: 'BKG-S1', ...payload },
    idempotencyKey: `k-${Math.random()}`,
  });
  const body = res.body || {};
  // What the operation changed: new + superseded invoices, new vouchers.
  return { res, body, state: { invoices: body.invoices || [], vouchers: body.vouchers || [] } };
}

const activeInvoices = (state: Record<string, any>) =>
  (state.invoices || []).filter((i: any) => i.invoiceStatus !== 'Superseded' && !i.isSuperseded);

test('a separate food bill made from the checkout bill also re-issues the room part', async () => {
  const { res, body, state } = await reissue(stayState({ paid: 3000, combinedInvoice: true }), {
    scope: 'Only Other Services',
    targetWithGst: true,
  });
  assert.equal(res.status, 200, body.error);
  assert.deepEqual(body.supersededNumbers, 'GST/100');
  const active = activeInvoices(state);
  assert.equal(active.length, 2, 'food bill + room bill stay active');
  const food = active.find((i: any) => i.foodCharges > 0);
  const room = active.find((i: any) => i.roomCharges > 0);
  assert.ok(food && room, 'both parts are billed');
  assert.equal(food.finalAmount, 567);
  assert.equal(room.roomCharges, 3600);
  assert.equal(room.roomTax, 180, 'room keeps the GST the replaced bill had');
  assert.equal(room.finalAmount, 3780);
  assert.equal(r2(food.paidAmount + room.paidAmount), 3000, 'receipts are split, never copied');
  assert.equal(food.parentInvoiceId, room.id, 'food bill points at the room bill');
  assert.equal((state.vouchers || []).length, 0);
});

test('the re-issued room part keeps a GST-inclusive room tariff inclusive', async () => {
  const { res, body, state } = await reissue(stayState({ paid: 3600, combinedInvoice: true, roomInclusive: true }), {
    scope: 'Only Other Services',
    targetWithGst: true,
  });
  assert.equal(res.status, 200, body.error);
  const room = activeInvoices(state).find((i: any) => i.roomCharges > 0);
  assert.ok(room);
  assert.equal(r2(room.roomCharges + room.roomTax), 3600, '₹1,800 × 2 including GST, no GST added on top');
});

test('a separate food bill before checkout cannot record the room money as a refund', async () => {
  const { res, body, state } = await reissue(stayState({ paid: 3000, checkedOut: false }), {
    scope: 'Only Other Services',
    targetWithGst: false,
    confirmedRefundAmount: 2433,
  });
  assert.equal(res.status, 200, body.error);
  const food = activeInvoices(state).find((i: any) => i.foodCharges > 0);
  assert.ok(food);
  assert.equal(food.refundDue || 0, 0);
  assert.equal((state.vouchers || []).filter((v: any) => v.sourceType === 'refund').length, 0, 'no refund voucher');
  assert.equal(activeInvoices(state).length, 1, 'room is billed at checkout, not here');
});

test('a real over-payment on the whole stay can still be refunded', async () => {
  // Stay total 3600 + 180 + 567 = 4347; guest paid 5000 -> 653 really over-paid.
  const { res, body, state } = await reissue(stayState({ paid: 5000, combinedInvoice: true }), {
    scope: 'Booking + Other Services',
    targetWithGst: true,
    confirmedRefundAmount: 653,
  });
  assert.equal(res.status, 200, body.error);
  const refunds = (state.vouchers || []).filter((v: any) => v.sourceType === 'refund');
  assert.equal(refunds.length, 1);
  assert.equal(refunds[0].amount, 653);
});

test('a stay refund voucher records which booking and bill it belongs to', async () => {
  const { res, body, state } = await reissue(stayState({ paid: 5000, combinedInvoice: true }), {
    scope: 'Booking + Other Services',
    targetWithGst: true,
    confirmedRefundAmount: 653,
  });
  assert.equal(res.status, 200, body.error);
  const refund = (state.vouchers || []).find((v: any) => v.sourceType === 'refund');
  assert.ok(refund);
  assert.equal(refund.bookingId, 'BKG-S1');
  assert.equal(refund.invoiceId, body.invoice.id);
  assert.equal(body.refundIssued, 653);
});

test('money already refunded in Finance for the stay is never refunded again', async () => {
  // Same over-paid stay, but the ₹653 was already given back by an earlier re-issue (voucher only, no booking id).
  const st = stayState({ paid: 5000, combinedInvoice: true });
  st.vouchers = [
    {
      id: 'VCH-REF-OLD',
      hotelId: HOTEL,
      voucherNumber: 'REF-000001',
      voucherType: 'Payment Voucher',
      status: 'Issued',
      sourceType: 'refund',
      category: 'Guest Refund',
      amount: 653,
      narration: 'Refund on invoice reissue GST/100',
    },
  ];
  const { res, body, state } = await reissue(st, {
    scope: 'Booking + Other Services',
    targetWithGst: true,
    confirmedRefundAmount: 653,
  });
  assert.equal(res.status, 200, body.error);
  const newRefunds = (state.vouchers || []).filter((v: any) => v.sourceType === 'refund' && v.id !== 'VCH-REF-OLD');
  assert.equal(newRefunds.length, 0, 'no second refund');
  assert.equal(body.refundIssued, 0);
  assert.match(String(body.refundNote || ''), /No refund recorded/);
});

test('a refund is limited to what the guest paid over the stay, even if more is confirmed', async () => {
  // Paid 4300 on a 4140 (No GST) .. 4347 (With GST) stay: switching to No GST leaves at most 160 to give back.
  const { res, body, state } = await reissue(stayState({ paid: 4300, combinedInvoice: true }), {
    scope: 'Booking + Other Services',
    targetWithGst: false,
    confirmedRefundAmount: 5000,
  });
  assert.equal(res.status, 200, body.error);
  const refunds = (state.vouchers || []).filter((v: any) => v.sourceType === 'refund');
  assert.ok(refunds.every((v: any) => v.amount <= 160), JSON.stringify(refunds.map((v: any) => v.amount)));
});

test('a With GST food bill keeps items that are 0% GST in the menu GST-free', async () => {
  // Like the POS: a 0% item (tea) goes on its own No-GST order, a 5% dish on a GST order.
  const state = stayState({ paid: 0, checkedOut: false });
  state.posOrders = [
    {
      id: 'POS-T',
      orderNumber: 'POS-T',
      hotelId: HOTEL,
      bookingId: 'BKG-S1',
      roomNumber: '103',
      date: '2026-12-17',
      items: [{ name: 'Tea', qty: 2, price: 30, taxRate: 0 }],
      subtotal: 60,
      total: 60,
      gstRate: 0,
      taxAmount: 0,
      isWithoutGst: true,
      paymentStatus: 'Unpaid',
      postToRoomBill: true,
    },
    {
      id: 'POS-D',
      orderNumber: 'POS-D',
      hotelId: HOTEL,
      bookingId: 'BKG-S1',
      roomNumber: '103',
      date: '2026-12-18',
      items: [{ name: 'Dal Khichdi', qty: 1, price: 230, taxRate: 5 }],
      subtotal: 230,
      total: 241.5,
      gstRate: 5,
      taxAmount: 11.5,
      isWithoutGst: false,
      paymentStatus: 'Unpaid',
      postToRoomBill: true,
    },
  ];
  const { res, body, state: out } = await reissue(state, { scope: 'Only Other Services', targetWithGst: true });
  assert.equal(res.status, 200, body.error);
  const food = activeInvoices(out).find((i: any) => i.foodCharges > 0);
  assert.ok(food);
  assert.equal(food.foodCharges, 290);
  assert.equal(food.taxAmount, 11.5, 'GST only on the 5% dish, the tea stays at 0%');
  assert.equal(food.finalAmount, 301.5);
});

test('a With GST food bill still adds GST on a taxable dish that was punched without GST', async () => {
  const state = stayState({ paid: 0, checkedOut: false });
  state.posOrders = [
    {
      id: 'POS-N',
      orderNumber: 'POS-N',
      hotelId: HOTEL,
      bookingId: 'BKG-S1',
      roomNumber: '103',
      date: '2026-12-18',
      items: [{ name: 'Dal Khichdi', qty: 1, price: 230, taxRate: 5 }],
      subtotal: 230,
      total: 230,
      gstRate: 0,
      taxAmount: 0,
      isWithoutGst: true,
      paymentStatus: 'Unpaid',
      postToRoomBill: true,
    },
  ];
  const { res, body, state: out } = await reissue(state, { scope: 'Only Other Services', targetWithGst: true });
  assert.equal(res.status, 200, body.error);
  const food = activeInvoices(out).find((i: any) => i.foodCharges > 0);
  assert.ok(food);
  assert.equal(food.taxAmount, 11.5, 'staff asked for a GST bill, so the 5% dish is taxed');
});
