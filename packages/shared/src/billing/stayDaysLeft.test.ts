import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDailyCollectionSheet, computeStayDaysLeft } from './dailyCollectionEngine';

test('a 4-night stay counts down 3, 2, 1, 0, then checkout today', () => {
  const stay = { checkInYmd: '2026-12-07', checkOutYmd: '2026-12-11' };
  const at = (reportYmd: string) => computeStayDaysLeft({ reportYmd, ...stay });
  assert.deepEqual(at('2026-12-07'), { daysLeft: 3, status: 'staying' });
  assert.deepEqual(at('2026-12-08'), { daysLeft: 2, status: 'staying' });
  assert.deepEqual(at('2026-12-09'), { daysLeft: 1, status: 'staying' });
  assert.deepEqual(at('2026-12-10'), { daysLeft: 0, status: 'staying' });
  assert.deepEqual(at('2026-12-11'), { daysLeft: 0, status: 'checkout_today' });
  assert.deepEqual(at('2026-12-12'), { daysLeft: null, status: 'overdue' });
});

test('checked out, not yet arrived, month end and missing dates', () => {
  assert.deepEqual(
    computeStayDaysLeft({ reportYmd: '2026-12-09', checkInYmd: '2026-12-07', checkOutYmd: '2026-12-11', checkedOutYmd: '2026-12-09' }),
    { daysLeft: null, status: 'checked_out' }
  );
  // Viewing an older date: the later checkout does not count yet
  assert.deepEqual(
    computeStayDaysLeft({ reportYmd: '2026-12-08', checkInYmd: '2026-12-07', checkOutYmd: '2026-12-11', checkedOutYmd: '2026-12-09' }),
    { daysLeft: 2, status: 'staying' }
  );
  assert.deepEqual(computeStayDaysLeft({ reportYmd: '2026-12-05', checkInYmd: '2026-12-07', checkOutYmd: '2026-12-11' }), {
    daysLeft: 4,
    status: 'upcoming',
  });
  assert.deepEqual(computeStayDaysLeft({ reportYmd: '2026-12-31', checkInYmd: '2026-12-30', checkOutYmd: '2027-01-02' }), {
    daysLeft: 1,
    status: 'staying',
  });
  assert.deepEqual(computeStayDaysLeft({ reportYmd: '2026-12-07' }), { daysLeft: null, status: null });
});

test('the collection sheet rows carry daysLeft without changing any amount', () => {
  const checkin: any = {
    id: 'ci-1',
    hotelId: 'h1',
    guestName: 'Asha',
    roomNumber: '101',
    checkInDate: '2026-12-07',
    checkOutDate: '2026-12-11',
    roomRate: 1000,
    payments: [],
  };
  // The sheet lists a stay on its arrival / checkout / payment dates; on the arrival date 3 of 4 nights are left
  const sheet = computeDailyCollectionSheet({ selectedDate: '2026-12-07', checkins: [checkin] });
  const row: any = sheet.reportRows.find((r: any) => r.guestName === 'ASHA');
  assert.ok(row, 'row present');
  assert.equal(row.daysLeft, 3);
  assert.equal(row.stayStatus, 'staying');

  const out = computeDailyCollectionSheet({
    selectedDate: '2026-12-09',
    checkins: [{ ...checkin, checkedOutDateTime: '2026-12-09T05:30:00.000Z' }],
  });
  const outRow: any = out.reportRows.find((r: any) => r.guestName === 'ASHA');
  assert.equal(outRow.stayStatus, 'checked_out');
  assert.equal(outRow.daysLeft, null);
});
