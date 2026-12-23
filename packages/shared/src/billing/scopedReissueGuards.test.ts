import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_BILL_SETTINGS } from './billCalculator';
import { buildStayBill, invoicePartBilledWithGst, reconcileScopedStayInvoice } from './stayBilling';

test('a bill re-issued with room GST removed (food still taxed) reads as room without GST', () => {
  const mixed = { roomCharges: 1800, roomTax: 0, foodCharges: 80, gstRate: 5, isWithoutGst: false, taxAmount: 4 };
  assert.equal(invoicePartBilledWithGst(mixed, 'Only Booking'), false);
  assert.equal(invoicePartBilledWithGst(mixed, 'Only Other Services'), true);
  const full = { roomCharges: 1800, roomTax: 90, foodCharges: 80, gstRate: 5, isWithoutGst: false, taxAmount: 94 };
  assert.equal(invoicePartBilledWithGst(full, 'Only Booking'), true);
  const bos = { roomCharges: 1800, roomTax: 0, gstRate: 0, isWithoutGst: true, taxAmount: 0 };
  assert.equal(invoicePartBilledWithGst(bos, 'Only Booking'), false);
  // Older records without roomTax fall back to the invoice-level GST flags.
  assert.equal(invoicePartBilledWithGst({ roomCharges: 1800, gstRate: 5 }, 'Only Booking'), true);
});

test('refund offered on a split bill counts the part of the stay that has no bill yet', () => {
  const folio: any = {
    charges: [
      { id: 'room-1', kind: 'room', description: 'Room', amount: 3600 },
      { id: 'pos-1', kind: 'food', description: 'Food', amount: 1000, explicitGstRate: 5 },
    ],
    payments: [{ id: 'p1', amount: 4000, method: 'UPI' }],
    gstEnabled: true,
    discount: 0,
    roomNumbers: ['101'],
    nights: 2,
    checkInDate: '2026-12-17',
    checkOutDate: '2026-12-19',
    stayIds: ['B1'],
  };
  const settings = { ...DEFAULT_BILL_SETTINGS, roomGstRate: 5, foodGstRate: 5 };
  // Food bill 1050, room still to bill (3780): 4000 paid is not an over-payment.
  const food = reconcileScopedStayInvoice({ folio, scope: 'Only Other Services', withGst: true, settings, existingInvoicesForStay: [] });
  assert.equal(food.potentialExcessOverTarget, 0);
  // Once the room has its own bill, only money above both parts is excess.
  const roomInv = { id: 'INV-R', invoiceNumber: 'R/1', invoiceStatus: 'Finalized', invoiceScope: 'Only Booking', roomCharges: 3600, roomTax: 180, paidAmount: 2950, paymentHistory: [{ id: 'p1', amount: 2950 }] };
  const food2 = reconcileScopedStayInvoice({ folio, scope: 'Only Other Services', withGst: true, settings, existingInvoicesForStay: [roomInv] });
  assert.equal(food2.potentialExcessOverTarget, 0, '4000 - 2950 = 1050 = food bill, nothing extra');
});

test('the on-screen preview of a With GST food bill keeps 0% menu items GST-free', () => {
  const base = { hotelId: 'H1', bookingId: 'B1', roomNumber: '101', paymentStatus: 'Unpaid', postToRoomBill: true, date: '2026-12-18' };
  const stay = buildStayBill({
    booking: { id: 'B1', hotelId: 'H1', roomNumber: '101', checkInDate: '2026-12-17', checkOutDate: '2026-12-19', status: 'Checked In' } as any,
    checkin: null,
    posOrders: [
      { ...base, id: 'T1', orderNumber: 'T1', items: [{ name: 'Tea', qty: 1, price: 30, taxRate: 0 }], subtotal: 30, gstRate: 0, taxAmount: 0, isWithoutGst: true },
      { ...base, id: 'D1', orderNumber: 'D1', items: [{ name: 'Dal', qty: 1, price: 230, taxRate: 5 }], subtotal: 230, gstRate: 5, taxAmount: 11.5, isWithoutGst: false },
    ] as any,
    laundryOrders: [],
    waterBottles: [],
    rooms: [],
    settings: { ...DEFAULT_BILL_SETTINGS, roomGstRate: 5, foodGstRate: 5 },
    gstEnabledOverride: true,
  });
  const food = reconcileScopedStayInvoice({
    folio: stay.folio,
    scope: 'Only Other Services',
    withGst: true,
    settings: stay.settings,
    existingInvoicesForStay: [],
    forceNoGstOverride: true,
  });
  assert.equal(food.bill.totalTax, 11.5);
});
