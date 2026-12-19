import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectStayCharges, nightAuditCheckInDate, stayNights } from './folioCollector';
import { calculateEarlyCheckIn } from '../dates/stayTimeUtils';

test('arrival before 6 AM is billed from the previous date night', () => {
  // In 16-Dec 03:00, out 17-Dec: nights of 15-Dec and 16-Dec
  assert.equal(stayNights('2026-12-16', '2026-12-17', undefined, '03:00 AM'), 2);
  // In 16-Dec 00:30 (midnight), out 17-Dec 10 PM: 2 nights
  assert.equal(stayNights('2026-12-16', '2026-12-17', undefined, '12:30 AM'), 2);
  assert.equal(stayNights('2026-12-16', '2026-12-17', undefined, '00:30'), 2);
  // 6 AM or later: normal
  assert.equal(stayNights('2026-12-16', '2026-12-17', undefined, '06:00 AM'), 1);
  assert.equal(stayNights('2026-12-16', '2026-12-17', undefined, '02:00 PM'), 1);
  // No time known: unchanged
  assert.equal(stayNights('2026-12-16', '2026-12-17'), 1);
  // Same day, before 6 AM: one night (of the previous date)
  assert.equal(stayNights('2026-12-16', '2026-12-16', undefined, '03:00 AM'), 1);
  assert.equal(nightAuditCheckInDate('2026-01-01', '01:00 AM'), '2025-12-31');
  assert.equal(nightAuditCheckInDate('2026-12-16', '2026-12-16T03:10:00+05:30'), '2026-12-15');
});

test('folio uses the arrival time for nights', () => {
  const folio = collectStayCharges({
    booking: null,
    checkin: { id: 'c1', checkInDate: '2026-12-16', checkOutDate: '2026-12-17', arrivalTime: '03:00 AM', roomNumber: '101', roomRate: 2000 },
    payments: [],
    posOrders: [],
    extraCharges: [],
    settings: {},
  } as any);
  assert.equal(folio.nights, 2);
});

test('no early check-in charge on top of the extra night for arrivals before 6 AM', () => {
  const s = { earlyCheckInEnabled: true, checkInTime: '12:00 PM', earlyCheckInType: 'hourly', earlyCheckInHourlyRate: 100 } as any;
  assert.equal(calculateEarlyCheckIn('03:00 AM', s).chargeAmount, 0);
  assert.equal(calculateEarlyCheckIn('09:00 AM', s).chargeAmount, 300);
});

test('invoice duration label counts a 3 AM arrival from the previous night', async () => {
  const { resolveStayDurationInfo } = await import('./stayBilling');
  const info = resolveStayDurationInfo({ checkInDate: '2026-12-18', checkInTime: '03:00 AM', checkOutDate: '2026-12-19', billableNights: 2 });
  assert.ok(!/Early Check-Out/i.test(info.durationLabel), info.durationLabel);
  assert.match(info.durationLabel, /^2 Nights/);
});

test('manual billable nights override wins over dates (early check-in billed as 2 nights)', () => {
  const base = { id: 'c2', checkInDate: '2026-12-16', checkOutDate: '2026-12-17', arrivalTime: '07:00 AM', roomNumber: '101', roomRate: 1000 };
  const auto = collectStayCharges({ booking: null, checkin: base, payments: [], posOrders: [], extraCharges: [], settings: {} } as any);
  assert.equal(auto.nights, 1);
  const manual = collectStayCharges({ booking: null, checkin: { ...base, billableNightsOverride: 2 }, payments: [], posOrders: [], extraCharges: [], settings: {} } as any);
  assert.equal(manual.nights, 2);
  const roomTotal = manual.charges.filter((c: any) => c.kind === 'room').reduce((s: number, c: any) => s + Number(c.amount), 0);
  assert.equal(roomTotal, 2000);
});

test('per-night rate changes split room charges (continue stay at a new rate)', () => {
  const folio = collectStayCharges({
    booking: null,
    checkin: {
      id: 'c3', checkInDate: '2026-12-16', checkOutDate: '2026-12-21', roomNumber: '101', roomRate: 1000,
      nightRates: [{ from: '2026-12-17', rate: 900 }],
    },
    payments: [], posOrders: [], extraCharges: [], settings: {},
  } as any);
  assert.equal(folio.nights, 5);
  const rooms = folio.charges.filter((c: any) => c.kind === 'room');
  assert.equal(rooms.reduce((s: number, c: any) => s + Number(c.amount), 0), 1000 + 4 * 900);
});

test('applyBillableNightsOverride sets and clears', async () => {
  const { applyBillableNightsOverride, billableNightsOverrideOf } = await import('./folioCollector');
  const c: any = {};
  applyBillableNightsOverride(undefined, c);
  assert.equal('billableNightsOverride' in c, false);
  applyBillableNightsOverride(2, c);
  assert.equal(billableNightsOverrideOf(c), 2);
  applyBillableNightsOverride(0, c);
  assert.equal(billableNightsOverrideOf(c), 0);
  applyBillableNightsOverride(9999, c);
  assert.equal(billableNightsOverrideOf(c), 0);
});
