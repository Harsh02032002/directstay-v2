import test from 'node:test';
import assert from 'node:assert/strict';
import { computeMonthlySalary, weeklyOffBonusDays, advanceTotalForMonth, salaryAfterAdvances, type AttendanceLog } from './staffSalary';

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

test('weekly-off bonus rule: 1 day per 7 present, 4 days at 26+', () => {
  assert.equal(weeklyOffBonusDays(6), 0);
  assert.equal(weeklyOffBonusDays(7), 1);
  assert.equal(weeklyOffBonusDays(14), 2);
  assert.equal(weeklyOffBonusDays(21), 3);
  assert.equal(weeklyOffBonusDays(25), 3);
  assert.equal(weeklyOffBonusDays(26), 4);
  assert.equal(weeklyOffBonusDays(31), 4);
  const m = '2026-11'; // 30 days
  const pay = (days: number, month = m, today = '2026-12-18') =>
    computeMonthlySalary({ salary: 30000, month, today, attendanceLog: fill(month, days, 'Present'), rule: 'weekly-off-bonus' });
  assert.equal(pay(7).paidDays, 8);
  assert.equal(pay(7).payable, 8000);
  assert.equal(pay(14).paidDays, 16);
  assert.equal(pay(21).paidDays, 24);
  assert.equal(pay(26).paidDays, 30);
  assert.equal(pay(26).payable, 30000);
  assert.equal(pay(30).paidDays, 34);
  assert.equal(pay(30).payable, 34000);
  const dec = pay(31, '2026-10'); // 31-day month, all present
  assert.equal(dec.paidDays, 35);
  assert.equal(dec.payable, 35000);
  // default rule unchanged
  const old = computeMonthlySalary({ salary: 30000, month: m, today: '2026-12-18', attendanceLog: fill(m, 30, 'Present') });
  assert.equal(old.rule, 'paid-leaves');
  assert.equal(old.payable, 34000);
  assert.equal(old.bonusDays, 0);
});

test('weekly-off bonus counts Half Day as half a day present', () => {
  const m = '2026-11';
  const log = { ...fill(m, 13, 'Present'), [`${m}-14`]: 'Half Day' as const, [`${m}-15`]: 'Half Day' as const };
  const r = computeMonthlySalary({ salary: 30000, month: m, today: '2026-12-18', attendanceLog: log, rule: 'weekly-off-bonus' });
  assert.equal(r.workedDays, 14);
  assert.equal(r.bonusDays, 2);
  assert.equal(r.payable, 16000);
});

test('advances reduce the month salary to the remaining amount', () => {
  const advs = [
    { id: 'a1', month: '2026-11', date: '2026-11-15', amount: 1000 },
    { id: 'a2', month: '2026-11', date: '2026-11-20', amount: 500 },
    { id: 'a3', month: '2026-10', date: '2026-10-10', amount: 9999 },
  ];
  assert.equal(advanceTotalForMonth(advs, '2026-11'), 1500);
  assert.deepEqual(salaryAfterAdvances(30000, 1500), { payable: 30000, advance: 1500, remaining: 28500, excessAdvance: 0 });
  assert.deepEqual(salaryAfterAdvances(1000, 1500), { payable: 1000, advance: 1500, remaining: 0, excessAdvance: 500 });
  assert.equal(advanceTotalForMonth(undefined, '2026-11'), 0);
});
