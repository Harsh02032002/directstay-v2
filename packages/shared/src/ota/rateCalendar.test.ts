import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRateCalendarUpdate,
  calendarDates,
  calendarRateOn,
  planForRatePlanCode,
  ratePlansOf,
  DEFAULT_RATE_PLANS,
} from './rateCalendar';

let n = 0;
const base = { hotelId: 'h1', nowIso: '2026-12-28T10:00:00.000Z', makeId: () => `ID-${++n}` };

test('calendarDates keeps only the chosen weekdays and both ends', () => {
  // 2026-12-26 is a Saturday, 2026-12-27 Sunday
  assert.deepEqual(calendarDates('2026-12-25', '2027-01-03', [6, 0]), ['2026-12-26', '2026-12-27', '2027-01-02', '2027-01-03']);
  assert.equal(calendarDates('2026-12-25', '2026-12-31').length, 7);
  assert.deepEqual(calendarDates('2026-12-31', '2026-12-25'), []);
  assert.deepEqual(calendarDates('2026-02-30', '2026-03-01'), []);
});

test('rate update creates rows, changes only the given fields and keeps Stop Sell', () => {
  const stopRow = { id: 'A1', hotelId: 'h1', pmsCategoryName: 'Deluxe', channelId: 'ALL', date: '2026-12-26', allocatedRooms: 0, stopSell: true };
  const other = { id: 'B1', hotelId: 'h2', pmsCategoryName: 'Deluxe', channelId: 'ALL', date: '2026-12-26', stopSell: false };
  let r = applyRateCalendarUpdate([stopRow, other], {
    ...base,
    categories: ['deluxe'],
    dates: ['2026-12-26', '2026-12-27'],
    planCode: 'ep',
    values: { base: 3500, extraAdult: 1000 },
  });
  assert.equal(r.changedCells, 2);
  const sat = r.allocations.find((a) => a.id === 'A1');
  assert.equal(sat.stopSell, true);
  assert.deepEqual(sat.rates, { EP: { base: 3500, extraAdult: 1000 } });
  const sun = r.allocations.find((a) => a.date === '2026-12-27');
  assert.equal(sun.hotelId, 'h1');
  assert.equal(sun.stopSell, false);
  assert.equal(r.allocations.find((a) => a.id === 'B1').rates, undefined);

  r = applyRateCalendarUpdate(r.allocations, { ...base, categories: ['Deluxe'], dates: ['2026-12-26'], planCode: 'EP', values: { extraChild: 500 } });
  assert.deepEqual(r.allocations.find((a) => a.id === 'A1').rates.EP, { base: 3500, extraAdult: 1000, extraChild: 500 });

  r = applyRateCalendarUpdate(r.allocations, { ...base, categories: ['Deluxe'], dates: ['2026-12-26'], stopSell: false });
  const after = r.allocations.find((a) => a.id === 'A1');
  assert.equal(after.stopSell, false);
  assert.equal(after.rates.EP.base, 3500);

  assert.equal(calendarRateOn(r.allocations, 'h1', 'DELUXE', '2026-12-26', 'EP'), 3500);
  assert.equal(calendarRateOn(r.allocations, 'h1', 'Deluxe', '2026-12-26', 'CP'), undefined);
  assert.equal(calendarRateOn(r.allocations, 'h2', 'Deluxe', '2026-12-26', 'EP'), undefined);
});

test('nothing to change leaves the list as it was', () => {
  const r = applyRateCalendarUpdate([], { ...base, categories: ['Deluxe'], dates: ['2026-12-26'], planCode: 'EP', values: { base: -5 } });
  assert.equal(r.changedCells, 0);
  assert.equal(r.allocations.length, 0);
});

test('plans: built-ins plus the hotel own plans; OTA rate plan codes map by their last part', () => {
  const allocs = [{ id: 'P', hotelId: 'h1', kind: 'ratePlans', plans: [{ code: 'ac', name: 'With AC' }, { code: 'EP', name: 'dup' }] }];
  const plans = ratePlansOf(allocs, 'h1');
  assert.deepEqual(plans.map((p) => p.code), ['EP', 'CP', 'MAP', 'AP', 'AC']);
  assert.deepEqual(ratePlansOf(allocs, 'h2').map((p) => p.code), DEFAULT_RATE_PLANS.map((p) => p.code));
  assert.equal(planForRatePlanCode('executive-s-ep', plans), 'EP');
  assert.equal(planForRatePlanCode('suite-d-cp', plans), 'CP');
  assert.equal(planForRatePlanCode('deluxe-map', plans), 'MAP');
  assert.equal(planForRatePlanCode('deluxe-rack', plans), undefined);
});
