import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stayRefundRoom } from './stayRefundGuard';

const refundVoucher = (extra: Record<string, unknown>) => ({
  sourceType: 'refund',
  category: 'Guest Refund',
  status: 'Issued',
  ...extra,
});

test('room 112 case: ₹4,282.40 paid, bill ₹6,981.80, nothing can be refunded', () => {
  const r = stayRefundRoom({
    stayKeys: ['GP-BKG-1'],
    stayInvoiceNumbers: ['26-27/0384'],
    payments: [{ id: 'P1', amount: 4282.4 }],
    vouchers: [],
    stayGrandTotal: 6981.8,
  });
  assert.equal(r.maxRefund, 0);
});

test('a second refund of the same money is blocked by the first voucher', () => {
  const vouchers = [refundVoucher({ id: 'VCH-REF-1', amount: 3222.4, narration: 'Refund on invoice reissue HRRNGST/0140-F' })];
  const r = stayRefundRoom({
    stayKeys: ['GP-BKG-1'],
    stayInvoiceNumbers: ['HRRNGST/0140-F', '26-27/0384'],
    payments: [{ id: 'P1', amount: 4282.4 }],
    vouchers,
    stayGrandTotal: 0,
  });
  assert.equal(r.alreadyRefunded, 3222.4);
  assert.equal(r.maxRefund, 1060);
});

test('a refund recorded as both a negative payment and a voucher counts once', () => {
  const r = stayRefundRoom({
    stayKeys: ['B1'],
    stayInvoiceNumbers: [],
    payments: [{ id: 'P1', amount: 5000 }, { id: 'REF-9', amount: -500 }],
    vouchers: [refundVoucher({ id: 'VCH-REF-9', sourceId: 'B1', amount: 500 })],
    stayGrandTotal: 4000,
  });
  assert.equal(r.alreadyRefunded, 500);
  assert.equal(r.maxRefund, 500);
});

test('cancelled vouchers and other guests refunds are ignored', () => {
  const r = stayRefundRoom({
    stayKeys: ['B1'],
    stayInvoiceNumbers: ['GST/0100'],
    payments: [{ id: 'P1', amount: 1000 }],
    vouchers: [
      refundVoucher({ id: 'V1', sourceId: 'B1', amount: 300, status: 'Cancelled' }),
      refundVoucher({ id: 'V2', sourceId: 'B2', amount: 300 }),
      { id: 'V3', sourceId: 'B1', amount: 300, category: 'Electricity', status: 'Issued' },
    ],
    stayGrandTotal: 0,
  });
  assert.equal(r.alreadyRefunded, 0);
  assert.equal(r.maxRefund, 1000);
});
