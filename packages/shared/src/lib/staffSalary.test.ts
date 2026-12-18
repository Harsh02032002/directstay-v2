import test from 'node:test';
import assert from 'node:assert/strict';
import { computeMonthlySalary, type AttendanceLog } from './staffSalary';

const fill = (month: string, days: number, status: 'Present' | 'Absent' | 'Half Day' | 'On Leave', from = 1): AttendanceLog => {
  const log: AttendanceLog = {};
  for (let d = from; d < from + days; d++) log[`${month}-${String(d).padStart(2, '0')}`] = status;
  return log;
};

test('sir example: 30k, 26 days worked in a 30-day month = 30k; 27 days = 31k', () => {
  const m = '2026-11';
  const a = computeMonthlySalary({ salary: 30000, month: m, today: '2026-12-18', attendanceLog: fill(m, 26, 'Present') });
  assert.equal(a.leaveDays, 4);
  assert.equal(a.payable, 30000);
  const b = computeMonthlySalary({ salary: 30000, month: m, today: '2026-12-18', attendanceLog: fill(m, 27, 'Present') });
  assert.equal(b.payable, 31000);
  assert.equal(b.leaveAdjustment, 1000);
});

test('no leave at all = 30 + 4 days pay; more than 4 leaves are cut', () => {
  const m = '2026-11';
  const full = computeMonthlySalary({ salary: 30000, month: m, today: '2026-12-01', attendanceLog: fill(m, 30, 'Present') });
  assert.equal(full.payable, 34000);
  const six = computeMonthlySalary({ salary: 30000, month: m, today: '2026-12-01', attendanceLog: { ...fill(m, 24, 'Present'), ...fill(m, 6, 'On Leave', 25) } });
  assert.equal(six.leaveDays, 6);
  assert.equal(six.payable, 28000);
});

test('unmarked days count as absent; half day is half a leave', () => {
  const m = '2026-11';
  const log = { ...fill(m, 25, 'Present'), '2026-11-26': 'Half Day' as const };
  const r = computeMonthlySalary({ salary: 30000, month: m, today: '2026-12-05', attendanceLog: log });
  assert.equal(r.unmarked, 4);
  assert.equal(r.leaveDays, 4.5);
  assert.equal(r.payable, 29500);
});

test('running month counts only up to today; joining mid-month pro-rates base', () => {
  const r = computeMonthlySalary({ salary: 30000, month: '2026-12', today: '2026-12-10', attendanceLog: fill('2026-12', 10, 'Present') });
  assert.equal(r.countedDays, 10);
  assert.equal(r.monthComplete, false);
  assert.equal(r.payable, 34000);
  const j = computeMonthlySalary({ salary: 31000, month: '2026-10', today: '2026-11-02', joiningDate: '2026-10-17', attendanceLog: fill('2026-10', 15, 'Present', 17) });
  assert.equal(j.countedDays, 15);
  assert.equal(j.basePay, 15000);
  assert.equal(j.payable, 19133.33);
});

test('future month or before joining gets no leave bonus', () => {
  const f = computeMonthlySalary({ salary: 30000, month: '2027-01', today: '2026-12-18' });
  assert.equal(f.payable, 30000);
  const n = computeMonthlySalary({ salary: 30000, month: '2026-11', today: '2026-12-18', joiningDate: '2026-12-10' });
  assert.equal(n.payable, 0);
});
