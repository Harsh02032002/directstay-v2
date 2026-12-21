import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeAuthoritativeBookingPricing } from './billing.booking.service';

const hotelId = 'hotel-early-test';
const stateData = {
  hotels: [
    {
      id: hotelId,
      name: 'Early Test Hotel',
      checkInTime: '12:00',
      checkOutTime: '11:00',
      earlyCheckInEnabled: true,
      earlyCheckInType: 'hourly',
      earlyCheckInHourlyRate: 100,
      earlyCheckInFixedRate: 500,
      defaultGstRate: 5,
    },
  ],
  rooms: [{ id: `${hotelId}-701`, hotelId, number: '701', category: 'Deluxe', rate: 1000 }],
};
const base = {
  roomNumber: '701',
  checkInDate: '2026-12-21',
  checkOutDate: '2026-12-22',
  checkInTime: '07:00 AM',
  bookedRooms: [{ roomNumber: '701', rate: 1000 }],
};
const price = (extra: Record<string, unknown>) =>
  computeAuthoritativeBookingPricing({ stateData, hotelId, allowExplicitZeroOrOverride: true, payload: { ...base, ...extra } });

test('early check-in: worked out from the arrival time when the desk sends no amount, and reported back', () => {
  const p = price({});
  assert.equal(p.earlyCheckInFee, 500); // 07:00 -> 12:00 = 5 h x Rs 100
  assert.ok(p.charges.some((c) => c.kind === 'early_checkin' && c.amount === 500));
});

test('early check-in: an amount from the desk wins, and 0 means waived', () => {
  assert.equal(price({ earlyCheckInCharge: 300 }).earlyCheckInFee, 300);
  const waived = price({ earlyCheckInCharge: 0 });
  assert.equal(waived.earlyCheckInFee, 0);
  assert.ok(!waived.charges.some((c) => c.kind === 'early_checkin'));
});
