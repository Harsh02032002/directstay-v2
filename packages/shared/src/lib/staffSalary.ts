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
}): SalaryBreakdown {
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
  const leaveAdjustmentDays = eligibleDays > 0 && countedDays > 0 ? PAID_LEAVES_PER_MONTH - leaveDays : 0;
  const leaveAdjustment = round2(leaveAdjustmentDays * perDay);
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
    payable: Math.max(0, round2(basePay + leaveAdjustment)),
    monthComplete: lastDay >= daysInMonth,
  };
}
