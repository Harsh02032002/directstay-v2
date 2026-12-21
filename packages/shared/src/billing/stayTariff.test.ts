import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lateCheckOutPolicyOf, nightRatesFromRows, quoteLateCheckOut, stayNightSchedule } from './stayTariff';

test('night schedule follows the agreed rate and the per-night changes', () => {
  const s = stayNightSchedule({ checkInDate: '2026-12-21', checkOutDate: '2026-12-24', arrivalTime: '12:30', roomRate: 2000, nightRates: [{ from: '2026-12-22', rate: 1800 }, { from: '2026-12-23', rate: 2000 }] });
  assert.deepEqual(s.rows, [{ date: '2026-12-21', rate: 2000 }, { date: '2026-12-22', rate: 1800 }, { date: '2026-12-23', rate: 2000 }]);
  assert.deepEqual(nightRatesFromRows(2000, s.rows), [{ from: '2026-12-22', rate: 1800 }, { from: '2026-12-23', rate: 2000 }]);
  assert.deepEqual(nightRatesFromRows(2000, [{ date: '2026-12-21', rate: 2000 }]), []);
});

test('a 3 AM arrival belongs to the previous night', () => {
  const s = stayNightSchedule({ checkInDate: '2026-12-16', checkOutDate: '2026-12-17', arrivalTime: '03:00', roomRate: 1000 });
  assert.deepEqual(s.rows.map((r) => r.date), ['2026-12-15', '2026-12-16']);
});

test('late check-out fee by hour, flat or percent; nothing when on time', () => {
  const hourly = lateCheckOutPolicyOf({ checkOutTime: '12:00 PM', lateCheckOutEnabled: true, lateCheckOutType: 'hourly', lateCheckOutHourlyRate: 250 });
  assert.equal(quoteLateCheckOut(hourly, '16:00', 2000).policyFee, 1000);
  assert.equal(quoteLateCheckOut(hourly, '16:10', 2000).policyFee, 1250, 'a started hour counts');
  assert.equal(quoteLateCheckOut(hourly, '11:30', 2000).policyFee, 0);
  const pct = lateCheckOutPolicyOf({ checkOutTime: '11:00 AM', lateCheckOutEnabled: true, lateCheckOutType: 'percent', lateCheckOutPercent: 50 });
  assert.equal(quoteLateCheckOut(pct, '4:00 PM', 1800).policyFee, 900);
  const off = lateCheckOutPolicyOf({ checkOutTime: '11:00 AM' });
  assert.equal(quoteLateCheckOut(off, '16:00', 1800).policyFee, 0);
  assert.equal(quoteLateCheckOut(off, '16:00', 1800).actualLabel, '4:00 PM');
});
