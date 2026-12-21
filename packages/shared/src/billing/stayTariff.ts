// Night-wise room tariff of one stay, and the hotel's late check-out fee.
//
// A stay keeps its original agreed rate in `roomRate`. Nights billed at another rate are stored as
// `nightRates: [{ from, rate }]` ("from this night on the rate is X"), which the folio already reads
// (see roomRateRuns in folioCollector). These helpers turn that into one row per night and back, so
// screens and the server agree on which night costs what.

import {
  billableNightsOverrideOf,
  checkInMinutesOfDay,
  nightAuditCheckInDate,
  nightRatesOf,
  stayNights,
  type NightRate,
} from './folioCollector';

type AnyRec = Record<string, any>;

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const money = (v: number) => Math.round(v * 100) / 100;

export function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(String(ymd).slice(0, 10) + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetweenYmd(from: string, to: string): number {
  const a = new Date(String(from).slice(0, 10) + 'T00:00:00Z').getTime();
  const b = new Date(String(to).slice(0, 10) + 'T00:00:00Z').getTime();
  return Math.round((b - a) / 86400000);
}

export interface NightRow {
  /** The night's date (the guest sleeps the night of this date). */
  date: string;
  rate: number;
}

export interface StayNightSchedule {
  /** First night (arrivals before 6 AM belong to the previous date's night). */
  firstNight: string;
  nights: number;
  baseRate: number;
  rows: NightRow[];
}

/** One row per billed night of a check-in, with the rate that night is billed at. */
export function stayNightSchedule(checkin: AnyRec | null | undefined, booking?: AnyRec | null): StayNightSchedule {
  const c = checkin || {};
  const b = booking || null;
  const checkIn = String(c.checkInDate || b?.checkInDate || '').slice(0, 10);
  const checkOut = String(c.checkOutDate || b?.checkOutDate || '').slice(0, 10);
  const clock = String(c.arrivalTime || c.checkInTime || b?.arrivalTime || b?.checkInTime || '');
  const firstNight = nightAuditCheckInDate(checkIn, clock);
  const nights = billableNightsOverrideOf(c, b) || stayNights(checkIn, checkOut, c.nights ?? b?.nights, clock);
  const baseRate = Math.max(0, Number(c.roomRate) || 0);
  const changes = nightRatesOf(c);
  const rows: NightRow[] = [];
  if (!YMD.test(firstNight)) return { firstNight, nights, baseRate, rows };
  for (let i = 0; i < nights; i++) {
    const date = addDaysYmd(firstNight, i);
    let rate = baseRate;
    for (const ch of changes) if (ch.from <= date) rate = ch.rate;
    rows.push({ date, rate: money(rate) });
  }
  return { firstNight, nights, baseRate, rows };
}

/** The `nightRates` change list that bills `rows` when the stay's agreed rate is `baseRate`. */
export function nightRatesFromRows(baseRate: number, rows: NightRow[]): NightRate[] {
  const out: NightRate[] = [];
  let prev = money(Math.max(0, Number(baseRate) || 0));
  for (const r of [...rows].sort((a, b) => a.date.localeCompare(b.date))) {
    const rate = money(Math.max(0, Number(r.rate) || 0));
    if (rate !== prev) out.push({ from: r.date, rate });
    prev = rate;
  }
  return out;
}

export type LateCheckOutMode = 'hourly' | 'fixed' | 'percent';

export interface LateCheckOutPolicy {
  enabled: boolean;
  mode: LateCheckOutMode;
  /** ₹ per started hour after the standard check-out time (mode "hourly"). */
  hourlyRate: number;
  /** Flat ₹ amount (mode "fixed"). */
  fixedRate: number;
  /** % of the last night's room rate (mode "percent"). */
  percentOfRate: number;
  /** Standard check-out time in minutes after midnight. */
  standardMinutes: number;
  standardLabel: string;
}

const DEFAULT_CHECKOUT_MINUTES = 11 * 60;

export function lateCheckOutPolicyOf(hotel: AnyRec | null | undefined): LateCheckOutPolicy {
  const h = hotel || {};
  const rawMode = String(h.lateCheckOutType || '').toLowerCase();
  const mode: LateCheckOutMode = rawMode === 'fixed' ? 'fixed' : rawMode === 'percent' ? 'percent' : 'hourly';
  const standardMinutes = checkInMinutesOfDay(String(h.checkOutTime || '')) ?? DEFAULT_CHECKOUT_MINUTES;
  return {
    enabled: h.lateCheckOutEnabled === true,
    mode,
    hourlyRate: Math.max(0, Number(h.lateCheckOutHourlyRate) || 0),
    fixedRate: Math.max(0, Number(h.lateCheckOutFixedRate) || 0),
    percentOfRate: Math.min(100, Math.max(0, Number(h.lateCheckOutPercent) || 0)),
    standardMinutes,
    standardLabel: minutesToClockLabel(standardMinutes),
  };
}

export function minutesToClockLabel(mins: number): string {
  const h24 = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const ap = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ap}`;
}

export interface LateCheckOutQuote {
  /** Minutes after the standard check-out time (0 when on time). */
  minutesLate: number;
  /** Started hours after the standard check-out time. */
  hoursLate: number;
  /** Fee from the hotel's policy; 0 when the policy is off or the guest is not late. */
  policyFee: number;
  actualLabel: string;
}

/** The policy fee for leaving at `actualTime` ("16:00", "4:00 PM"), given the last night's room rate. */
export function quoteLateCheckOut(policy: LateCheckOutPolicy, actualTime: string, lastNightRate: number): LateCheckOutQuote {
  const actual = checkInMinutesOfDay(actualTime);
  const minutesLate = actual === null ? 0 : Math.max(0, actual - policy.standardMinutes);
  const hoursLate = Math.ceil(minutesLate / 60);
  let policyFee = 0;
  if (policy.enabled && minutesLate > 0) {
    if (policy.mode === 'hourly') policyFee = hoursLate * policy.hourlyRate;
    else if (policy.mode === 'fixed') policyFee = policy.fixedRate;
    else policyFee = (Math.max(0, Number(lastNightRate) || 0) * policy.percentOfRate) / 100;
  }
  return {
    minutesLate,
    hoursLate,
    policyFee: money(policyFee),
    actualLabel: actual === null ? '' : minutesToClockLabel(actual),
  };
}

/** Roles that may change an agreed night rate or override the late check-out policy fee. */
export function canOverrideTariff(role: unknown): boolean {
  const r = String(role || '').toLowerCase();
  return r === 'gm' || ['admin', 'owner', 'manager'].some((x) => r.includes(x));
}
