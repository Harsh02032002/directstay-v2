/**
 * Monthly staff salary from daily attendance.
 *
 * Hotel rule:
 *  - Salary is for a 30-day month; one day's pay = salary / 30.
 *  - Every month includes 4 paid leave days.
 *  - Fewer leave days than 4 → each unused day is paid extra.
 *    (30k salary, 27 working days in a 30-day month → 30k + 1 day = 31k.)
 *  - More than 4 leave days → each extra day is cut.
 *  - A day with no attendance marked counts as Absent. Half Day counts as half a leave.
 *  - Days before the joining date are not counted; base pay is pro-rated for those.
 *
 * Optional hotel rule 'weekly-off-bonus' (Property Setup → Attendance & Salary Rules):
 *  - Pay = (days present + weekly-off days) × salary / 30. Half Day counts as half a day present.
 *  - One weekly-off day for every full 7 days present (7 → 8, 14 → 16, 21 → 24).
 *  - 26 or more days present → 4 weekly-off days (30 present = 34 days pay, 31 present = 35).
 *
 * Salary advances paid in a month are taken off that month's payable (remaining salary).
 */

export type AttendanceStatus = 'Present' | 'Absent' | 'Half Day' | 'On Leave';

export interface AttendanceEntry {
  status: AttendanceStatus;
  punchIn?: string;
  punchOut?: string;
  note?: string;
  markedBy?: string;
  markedAt?: string;
}

export type AttendanceLog = Record<string, AttendanceEntry | AttendanceStatus | undefined>;

export const PAID_LEAVES_PER_MONTH = 4;
export const SALARY_DAY_BASIS = 30;

export type SalaryRule = 'paid-leaves' | 'weekly-off-bonus';
export const SALARY_RULE_LABEL: Record<SalaryRule, string> = {
  'paid-leaves': '4 paid leaves a month',
  'weekly-off-bonus': 'Weekly-off bonus days',
};
export function salaryRuleOf(h?: { salaryRule?: string } | null): SalaryRule {
  return h?.salaryRule === 'weekly-off-bonus' ? 'weekly-off-bonus' : 'paid-leaves';
}
/** Weekly-off days earned: 1 per full 7 days present, 4 once 26 or more days are present. */
export function weeklyOffBonusDays(daysPresent: number): number {
  const d = Math.max(0, Number(daysPresent) || 0);
  if (d >= 26) return 4;
  return Math.floor(d / 7);
}

export interface SalaryAdvance {
  id: string;
  month: string; // YYYY-MM the advance is taken from
  date: string; // YYYY-MM-DD paid on
  amount: number;
  mode?: string;
  note?: string;
  recordedBy?: string;
  recordedAt?: string;
}
export function advancesForMonth(list: SalaryAdvance[] | null | undefined, month: string): SalaryAdvance[] {
  return (Array.isArray(list) ? list : []).filter((a) => a && a.month === month && Number(a.amount) > 0);
}
export function advanceTotalForMonth(list: SalaryAdvance[] | null | undefined, month: string): number {
  return round2(advancesForMonth(list, month).reduce((s, a) => s + (Number(a.amount) || 0), 0));
}
/** Remaining salary after advances; an advance larger than the payable shows as excess (carried by the hotel). */
export function salaryAfterAdvances(payable: number, advanceTotal: number) {
  const p = Math.max(0, Number(payable) || 0);
  const a = Math.max(0, Number(advanceTotal) || 0);
  return { payable: round2(p), advance: round2(a), remaining: round2(Math.max(0, p - a)), excessAdvance: round2(Math.max(0, a - p)) };
}

export interface SalaryBreakdown {
  month: string;
  daysInMonth: number;
  /** Days from 1st (or joining date) up to today / month end that were counted. */
  countedDays: number;
  present: number;
  halfDays: number;
  absent: number;
  onLeave: number;
  unmarked: number;
  /** absent + onLeave + unmarked + halfDays / 2 */
  leaveDays: number;
  perDay: number;
  basePay: number;
  /** + paid for unused leaves, − cut for extra leaves */
  leaveAdjustmentDays: number;
  leaveAdjustment: number;
  payable: number;
  /** false while the month is still running */
  monthComplete: boolean;
  rule: SalaryRule;
  /** present + halfDays / 2 */
  workedDays: number;
  /** weekly-off days added (weekly-off-bonus rule only, else 0) */
  bonusDays: number;
  /** days paid for (weekly-off-bonus: workedDays + bonusDays) */
  paidDays: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const pad = (n: number) => String(n).padStart(2, '0');

export function attendanceStatusOf(v: AttendanceEntry | AttendanceStatus | undefined): AttendanceStatus | '' {
  if (!v) return '';
  const s = typeof v === 'string' ? v : v.status;
  return s === 'Present' || s === 'Absent' || s === 'Half Day' || s === 'On Leave' ? s : '';
}

export function computeMonthlySalary(input: {
  salary: number;
  month: string; // YYYY-MM
  attendanceLog?: AttendanceLog | null;
  today: string; // YYYY-MM-DD (IST)
  joiningDate?: string;
  rule?: SalaryRule;
}): SalaryBreakdown {
  const rule: SalaryRule = input.rule === 'weekly-off-bonus' ? 'weekly-off-bonus' : 'paid-leaves';
  const salary = Math.max(0, Number(input.salary) || 0);
  const [y, m] = input.month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthStart = `${input.month}-01`;
  const monthEnd = `${input.month}-${pad(daysInMonth)}`;
  const joinYmd = /^\d{4}-\d{2}-\d{2}/.test(String(input.joiningDate || '')) ? String(input.joiningDate).slice(0, 10) : '';
  const startDay = joinYmd > monthEnd ? daysInMonth + 1 : joinYmd > monthStart ? Number(joinYmd.slice(8, 10)) : 1;
  const lastDay = input.today < monthStart ? 0 : input.today >= monthEnd ? daysInMonth : Number(input.today.slice(8, 10));
  const log = input.attendanceLog || {};

  let present = 0, halfDays = 0, absent = 0, onLeave = 0, unmarked = 0, countedDays = 0;
  for (let d = startDay; d <= lastDay; d++) {
    countedDays++;
    const st = attendanceStatusOf(log[`${input.month}-${pad(d)}`]);
    if (st === 'Present') present++;
    else if (st === 'Half Day') halfDays++;
    else if (st === 'Absent') absent++;
    else if (st === 'On Leave') onLeave++;
    else unmarked++;
  }

  const perDay = salary / SALARY_DAY_BASIS;
  const eligibleDays = Math.max(0, daysInMonth - startDay + 1);
  const basePay = startDay > 1 ? round2((salary * eligibleDays) / daysInMonth) : salary;
  const leaveDays = absent + onLeave + unmarked + halfDays / 2;
  const workedDays = present + halfDays / 2;
  if (rule === 'weekly-off-bonus') {
    const bonusDays = weeklyOffBonusDays(workedDays);
    const paidDays = workedDays + bonusDays;
    const payable = Math.max(0, round2(paidDays * perDay));
    return {
      month: input.month,
      daysInMonth,
      countedDays,
      present,
      halfDays,
      absent,
      onLeave,
      unmarked,
      leaveDays,
      perDay: round2(perDay),
      basePay,
      leaveAdjustmentDays: perDay > 0 ? round2(paidDays - basePay / perDay) : 0,
      leaveAdjustment: round2(payable - basePay),
      payable,
      monthComplete: lastDay >= daysInMonth,
      rule,
      workedDays,
      bonusDays,
      paidDays,
    };
  }
  const leaveAdjustmentDays = eligibleDays > 0 && countedDays > 0 ? PAID_LEAVES_PER_MONTH - leaveDays : 0;
  const leaveAdjustment = round2(leaveAdjustmentDays * perDay);
  const paidLeavePayable = Math.max(0, round2(basePay + leaveAdjustment));
  return {
    month: input.month,
    daysInMonth,
    countedDays,
    present,
    halfDays,
    absent,
    onLeave,
    unmarked,
    leaveDays,
    perDay: round2(perDay),
    basePay,
    leaveAdjustmentDays,
    leaveAdjustment,
    payable: paidLeavePayable,
    monthComplete: lastDay >= daysInMonth,
    rule,
    workedDays,
    bonusDays: 0,
    paidDays: perDay > 0 ? round2(paidLeavePayable / perDay) : 0,
  };
}
