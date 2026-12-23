import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSettledFoodInvoiceSummaryForStay } from './undoCheckoutLifecycle';

const foodBill = (extra: Record<string, unknown>) => ({
  id: 'INV-FOOD-1',
  invoiceNumber: '26-27/0414-F',
  bookingId: 'BKG-201',
  invoiceScope: 'food_only',
  isSeparateInvoice: true,
  invoiceStatus: 'Finalized',
  isFinalInvoice: true,
  finalAmount: 643.65,
  ...extra,
});

test('an unpaid separate food bill shows what is still to collect', () => {
  const s = getSettledFoodInvoiceSummaryForStay([foodBill({ paidAmount: 0, paymentStatus: 'Unpaid' })], ['BKG-201']);
  assert.equal(s.hasSettledFoodInvoice, true);
  assert.equal(s.pendingFoodDue, 643.65);
  assert.deepEqual(s.pendingFoodInvoiceNumbers, ['26-27/0414-F']);
});

test('a part-paid food bill shows the rest; a paid one shows nothing', () => {
  const part = getSettledFoodInvoiceSummaryForStay([foodBill({ paidAmount: 600 })], ['BKG-201']);
  assert.equal(part.pendingFoodDue, 43.65);
  const paid = getSettledFoodInvoiceSummaryForStay([foodBill({ paidAmount: 643.65, paymentStatus: 'Paid' })], ['BKG-201']);
  assert.equal(paid.pendingFoodDue, 0);
  assert.deepEqual(paid.pendingFoodInvoiceNumbers, []);
});

test('a superseded food bill and another stay are not counted', () => {
  const s = getSettledFoodInvoiceSummaryForStay(
    [foodBill({ invoiceStatus: 'Superseded', isSuperseded: true }), foodBill({ id: 'INV-FOOD-2', bookingId: 'BKG-999' })],
    ['BKG-201']
  );
  assert.equal(s.pendingFoodDue, 0);
});
