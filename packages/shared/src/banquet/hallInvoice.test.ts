import assert from 'node:assert/strict';
import test from 'node:test';
import { banquetBill, buildHallBookingRecord, normalizeHall } from './banquet';
import { buildHallInvoiceRecord, findHallInvoice, hasOwnHallBill, hallOnlyQuote } from './hallInvoice';
import { buildStayBill } from '../billing/stayBilling';
import { invoiceRecordToPrintHtml } from '../print/pdfDownload';
import { INVOICE_DESIGN_OPTIONS } from '../print/invoiceDesigns';

const hotel = { id: 'h1', name: 'Test Hotel', isGstEnabled: true, defaultGstRate: 5, gstNumber: '27ABCDE1234F1Z5' };
const hall = normalizeHall({ id: 'H1', name: 'Grand Hall', capacity: 200, fullDayRent: 25000, perPlateRate: 500, gstRate: 18 });

function hallBooking(over: { gstRate?: number; advance?: number; discount?: number } = {}) {
  const bill = banquetBill({ hallRent: 25000, guests: 100, focPax: 10, plateRate: 500, discount: over.discount ?? 1000, gstRate: over.gstRate ?? 18 });
  return {
    bill,
    record: buildHallBookingRecord({
      hotelId: 'h1', existing: [], todayStr: '2026-12-30', nowIso: '2026-12-30T06:00:00Z', timeLabel: '11:30 AM', recordedBy: 'Admin', hall,
      eventName: 'Sharma Wedding', eventType: 'Wedding', eventDate: '2027-01-15', slot: 'full', startTime: '', endTime: '', guests: 100, focPax: 10,
      plateRate: 500, menu: '', bill, hostName: 'Rajesh Sharma', mobile: '9876543210', companyName: '', gstNumber: '', notes: '',
      advanceAmount: over.advance ?? 20000, paymentMethod: 'UPI',
    }),
  };
}

test('hall invoice has the same total, GST and balance as the hall booking', () => {
  const { bill, record } = hallBooking();
  assert.equal(hasOwnHallBill(record), true);
  assert.equal(hasOwnHallBill({ ...record, billedOnStay: true }), false);
  const inv = buildHallInvoiceRecord({ booking: record, hotel, hotelId: 'h1', id: 'INV-HALL-1', invoiceNumber: 'GST-0007' });
  assert.equal(inv.finalAmount, bill.total);
  assert.equal(inv.gst, bill.gstAmount);
  assert.equal(inv.gstRate, 18);
  assert.equal(inv.paidAmount, 20000);
  assert.equal(inv.pendingAmount, record.balanceAmount);
  assert.equal(inv.roomCharges, 0);
  assert.equal(inv.invoiceStatus, 'Generated');
  assert.equal(findHallInvoice([inv], record.id), inv);
  assert.equal(findHallInvoice([{ ...inv, invoiceStatus: 'Cancelled' }], record.id), undefined);
});

test('a fully paid hall invoice is final, and one without GST is a bill of supply', () => {
  const { bill, record } = hallBooking({ gstRate: 0, advance: 10 ** 9 });
  const inv = buildHallInvoiceRecord({ booking: record, hotel, hotelId: 'h1', id: 'i', invoiceNumber: 'BOS-0001' });
  assert.equal(inv.finalAmount, bill.total);
  assert.equal(inv.gst, 0);
  assert.equal(inv.invoiceType, 'Bill of Supply');
  assert.equal(inv.invoiceStatus, 'Finalized');
});

test('every print design shows the hall and event, not a room stay', () => {
  const inv = buildHallInvoiceRecord({ booking: hallBooking().record, hotel, hotelId: 'h1', id: 'i', invoiceNumber: 'GST-0007', dateCreated: '2026-12-30' });
  for (const design of INVOICE_DESIGN_OPTIONS) {
    const html = invoiceRecordToPrintHtml(inv as any, { ...hotel, invoiceDesign: design.id }, null, null, 'all', []);
    const text = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    for (const want of ['Banquet Hall: Grand Hall (Full Day)', 'Banquet Food: 90', 'Sharma Wedding', 'GST-0007']) {
      assert.ok(text.includes(want), `${design.id}: missing "${want}"`);
    }
    for (const no of ['Check-in', 'Check In:', 'Night(s)', 'Nights', 'Room No', 'No of Rooms', 'Arrival']) {
      assert.ok(!text.includes(no), `${design.id}: still prints "${no}"`);
    }
  }
});

test('hall booked with a room reservation is on the room bill before check-in, once', () => {
  const booking = {
    id: 'B1', roomNumber: '101', checkInDate: '2027-01-15', checkOutDate: '2027-01-16', bookingAmount: 2000,
    bookedServices: [
      { serviceId: 'banquet-hall-rent', serviceName: 'Banquet Hall: Grand Hall (Full Day)', amount: 25000 },
      { serviceId: 'banquet-food', serviceName: 'Banquet Food: 90 × ₹500', amount: 45000 },
    ],
  };
  const extra = booking.bookedServices.map((s) => ({ id: `bsvc-${s.serviceId}`, kind: 'service' as const, description: s.serviceName, amount: s.amount, sourceKey: `bsvc:${s.serviceId}` }));
  for (const additionalCharges of [undefined, extra]) {
    const { bill } = buildStayBill({ booking, rooms: [], hotelSettings: hotel, additionalCharges } as any);
    assert.equal(bill.subtotal, 72000);
    assert.equal(bill.chargeLines.filter((l) => l.description.startsWith('Banquet')).length, 2);
  }
});

test('hall-only quote: extras, GST modes, guest pays and NC match the invoice total', () => {
  const base = { hallName: 'Big hall', hallRent: 15000, foodAmount: 6000, extras: [{ description: 'Decoration', amount: 2000 }], gstRate: 18 };
  const extra = hallOnlyQuote({ ...base, gstMode: 'gst_extra' });
  assert.equal(extra.subtotal, 23000);
  assert.equal(extra.gstAmount, 4140);
  assert.equal(extra.total, 27140);
  const none = hallOnlyQuote({ ...base, gstMode: 'non_gst' });
  assert.equal(none.total, 23000);
  assert.equal(none.gstAmount, 0);
  const incl = hallOnlyQuote({ ...base, gstMode: 'including_gst' });
  assert.ok(Math.abs(incl.total - 23000) <= 0.011, String(incl.total));
  const incl2 = hallOnlyQuote({ hallRent: 20000, foodAmount: 6000, extras: [{ description: 'Decoration', amount: 2000 }], gstRate: 18, gstMode: 'including_gst' });
  assert.equal(incl2.total, 28000);
  const incl3 = hallOnlyQuote({ hallRent: 20000, foodAmount: 6000, extras: [], gstRate: 18, gstMode: 'including_gst', discount: 1000 });
  assert.ok(Math.abs(incl3.total - 25000) <= 0.011, String(incl3.total));
  const target = hallOnlyQuote({ ...base, gstMode: 'gst_extra', targetTotal: 25000 });
  assert.equal(target.total, 25000);
  for (const t of [19999, 20001.5, 24567.89]) assert.ok(Math.abs(hallOnlyQuote({ ...base, gstMode: 'gst_extra', targetTotal: t }).total - t) <= 0.011);
  const nc = hallOnlyQuote({ ...base, gstMode: 'gst_extra', nc: true });
  assert.equal(nc.total, 0);
  // The saved booking prints the same total on the hall invoice.
  const inv = buildHallInvoiceRecord({
    booking: { id: 'B1', hallId: 'h1', hallName: 'Big hall', eventDate: '2026-12-30', slot: 'full', hallRent: extra.hallRent, foodAmount: extra.foodAmount, extraCharges: extra.extraCharges, gstRate: extra.rate, discount: extra.discount, totalAmount: extra.total, payments: [] },
    hotelId: 'h', id: 'I1', invoiceNumber: 'GST-1',
  });
  assert.equal(Number(inv.grandTotal ?? inv.totalAmount), 27140);
  assert.ok(JSON.stringify(inv).includes('Decoration'));
});

test('multi-day hall booking blocks every day and prints the date range', async () => {
  const { findHallClash } = await import('./banquet');
  const held = [{ id: 'b1', hallId: 'H', eventDate: '2027-01-19', eventEndDate: '2027-01-21', days: 3, slot: 'full', status: 'Confirmed', bookingNumber: 'FAB-1' }];
  for (const date of ['2027-01-19', '2027-01-20', '2027-01-21']) {
    assert.ok(findHallClash(held, { hallId: 'H', date, slot: 'hourly', start: '10:00', end: '12:00' }), date);
  }
  assert.equal(findHallClash(held, { hallId: 'H', date: '2027-01-22', slot: 'full', start: '', end: '' }), undefined);
  assert.ok(findHallClash(held, { hallId: 'H', date: '2027-01-17', endDate: '2027-01-19', slot: 'full', start: '', end: '' }));
  assert.equal(findHallClash(held, { hallId: 'H', date: '2027-01-15', endDate: '2027-01-18', slot: 'full', start: '', end: '' }), undefined);
  const inv = buildHallInvoiceRecord({ booking: { ...held[0], hallName: 'Big', hallRent: 60000, foodAmount: 0, gstRate: 18, payments: [] }, hotelId: 'h', id: 'i', invoiceNumber: 'GST-1' } as any);
  assert.equal(inv.checkOutDate, '2027-01-21');
  assert.equal(inv.nights, 3);
});
