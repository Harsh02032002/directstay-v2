import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isQrOrderAwaitingResponse } from './qrOrderAlerts';

const today = '2026-12-26';
// As the QR menu saves it (server copy).
const qr = (extra: Record<string, unknown> = {}) => ({
  id: 'ORD-1',
  hotelId: 'hotel-a',
  orderNumber: 'QR-2026-1234',
  updatedBy: 'Digital QR Menu',
  status: 'KOT Sent',
  kitchenStatus: 'Pending',
  paymentStatus: 'Unpaid',
  date: today,
  ...extra,
});

test('a new guest QR order waits for an answer', () => {
  assert.equal(isQrOrderAwaitingResponse(qr(), 'hotel-a', today), true);
  // POS screen copy: kotStatus carries the stage, dateTime the date.
  assert.equal(
    isQrOrderAwaitingResponse({ id: 'ORD-1', orderNumber: 'QR-2026-1234', kotStatus: 'Pending', paymentStatus: 'Unpaid', dateTime: today }, 'hotel-a', today),
    true
  );
});

test('accepting, rejecting or paying ends the wait', () => {
  for (const stage of ['Kitchen Accepted', 'Preparing', 'Ready', 'Served', 'Cancelled']) {
    assert.equal(isQrOrderAwaitingResponse(qr({ kitchenStatus: stage, kotStatus: stage }), 'hotel-a', today), false, stage);
  }
  assert.equal(isQrOrderAwaitingResponse(qr({ status: 'Cancelled' }), 'hotel-a', today), false);
  assert.equal(isQrOrderAwaitingResponse(qr({ voidedAt: '2026-12-26T10:00:00Z' }), 'hotel-a', today), false);
  assert.equal(isQrOrderAwaitingResponse(qr({ paymentStatus: 'Paid' }), 'hotel-a', today), false);
  assert.equal(isQrOrderAwaitingResponse(qr({ isHeld: true }), 'hotel-a', today), false);
});

test('stage is read the way the POS screen reads it', () => {
  // Only "KOT Sent" without a kitchen stage: waiting.
  assert.equal(isQrOrderAwaitingResponse(qr({ kitchenStatus: undefined }), 'hotel-a', today), true);
  // No stage and no status at all: the POS shows it as served, so no beep.
  assert.equal(isQrOrderAwaitingResponse(qr({ kitchenStatus: undefined, status: undefined }), 'hotel-a', today), false);
});

test('staff orders, other hotels and earlier days are not counted', () => {
  assert.equal(isQrOrderAwaitingResponse(qr({ orderNumber: 'POS-5521', updatedBy: 'Harsh' }), 'hotel-a', today), false);
  assert.equal(isQrOrderAwaitingResponse(qr(), 'hotel-b', today), false);
  assert.equal(isQrOrderAwaitingResponse(qr({ date: '2026-12-25' }), 'hotel-a', today), false);
  assert.equal(isQrOrderAwaitingResponse(null, 'hotel-a', today), false);
});
