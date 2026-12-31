import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPosMonthlySalesReport, daysOfMonth, shiftMonth } from './monthlySalesReport';

const o = (id: string, dt: string, extra: Record<string, unknown>) =>
  ({ id, orderNumber: id, dateTime: dt, orderType: 'Dine In', items: [], kotStatus: 'Served', ...extra }) as any;

const orders = [
  o('A1', '2026-12-01 10:00', { subtotal: 1000, taxAmount: 50, grandTotal: 1050, gstRate: 5, paymentStatus: 'Paid', paymentMethod: 'Cash' }),
  o('A2', '2026-12-01 12:00', {
    subtotal: 2000,
    taxAmount: 100,
    grandTotal: 2100,
    gstRate: 5,
    paymentStatus: 'Paid',
    paymentMethod: 'UPI',
    customerGstin: '27AAPFU0939F1ZV',
    companyName: 'ABC Pvt',
  }),
  o('A3', '2026-12-05 09:00', { subtotal: 1000, taxAmount: 180, grandTotal: 1180, paymentStatus: 'Unpaid (Room Folio)', roomNumber: '101' }),
  o('A4', '2026-12-06 09:00', { subtotal: 500, taxAmount: 0, grandTotal: 500, isWithoutGst: true, paymentStatus: 'Unpaid' }),
  o('A5', '2026-12-06 10:00', { subtotal: 300, taxAmount: 15, grandTotal: 315, kotStatus: 'Cancelled' }),
  o('X1', '2026-11-30 23:00', { subtotal: 900, taxAmount: 45, grandTotal: 945, paymentStatus: 'Paid' }),
];

test('monthly POS report: totals, GST rate-wise, B2B / B2C split and without-GST bills', () => {
  const r = buildPosMonthlySalesReport({ orders, month: '2026-12', upTo: '2026-12-29' });
  assert.equal(r.bills, 4);
  assert.equal(r.netSales, 4830);
  assert.equal(r.taxable, 4500);
  assert.equal(r.tax, 330);
  assert.equal(r.cgst + r.sgst, 330);
  assert.equal(r.collected, 3150);
  assert.equal(r.roomBill, 1180);
  assert.equal(r.due, 500);
  assert.equal(r.cancelledBills, 1);
  assert.deepEqual(
    r.gstRates.map((x) => [x.rate, x.bills, x.taxable, x.tax]),
    [
      [5, 2, 3000, 150],
      [18, 1, 1000, 180],
    ]
  );
  assert.deepEqual(r.b2b.map((b) => [b.orderNumber, b.gstin, b.taxable, b.cgst, b.sgst]), [['A2', '27AAPFU0939F1ZV', 2000, 50, 50]]);
  assert.deepEqual(r.b2c.map((b) => [b.rate, b.bills, b.taxable]), [
    [5, 1, 1000],
    [18, 1, 1000],
  ]);
  assert.deepEqual(r.withoutGst, { bills: 1, total: 500 });
  assert.equal(r.days.length, 29);
});

test('month helpers', () => {
  assert.equal(daysOfMonth('2027-02').length, 28);
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
});

test('monthly POS report: an Including-GST bill of 450 shows taxable 428.57 + CGST 10.71 + SGST 10.72 = 450', () => {
  const incl = [o('I1', '2026-12-10 13:00', { subtotal: 428.57, taxAmount: 21.43, grandTotal: 450, gstRate: 5, pricesIncludeGst: true, paymentStatus: 'Paid', paymentMethod: 'Cash' })];
  const r = buildPosMonthlySalesReport({ orders: incl, month: '2026-12', upTo: '2026-12-29' });
  assert.equal(r.netSales, 450);
  assert.equal(r.taxable, 428.57);
  assert.equal(r.tax, 21.43);
  assert.equal(Math.round((r.taxable + r.cgst + r.sgst) * 100) / 100, 450);
  assert.deepEqual(r.gstRates.map((x) => [x.rate, x.taxable, x.tax, x.total]), [[5, 428.57, 21.43, 450]]);
});
