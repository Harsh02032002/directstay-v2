import test from 'node:test';
import assert from 'node:assert/strict';
import { stayInvoicePrintDate } from './stayBilling';

test('room bill date is the checkout date, not the day the bill was made', () => {
  // checkout 16 Dec, bill made on 17 Dec (back date)
  assert.equal(stayInvoicePrintDate({ checkOutDate: '2026-12-16' }, '2026-12-17T10:00:00.000Z'), '2026-12-16');
  // early-morning checkout 19 Dec, bill made the night before (future date)
  assert.equal(stayInvoicePrintDate({ checkOutDate: '2026-12-19T09:13' }, '2026-12-18'), '2026-12-19');
});

test('food-only bills and stays without a checkout date keep their own date', () => {
  assert.equal(stayInvoicePrintDate({ checkOutDate: '2026-12-16' }, '2026-12-17', true), '2026-12-17');
  assert.equal(stayInvoicePrintDate({ checkOutDate: '' }, '2026-12-17'), '2026-12-17');
  assert.equal(stayInvoicePrintDate({}, undefined), undefined);
});
