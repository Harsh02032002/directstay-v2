/**
 * Channel Manager rate calendar: OTA rates by room category, meal plan and date.
 *
 * Storage: the per-date OTA records the hotel already has (state.otaInventoryAllocations, one row per hotel,
 * category, date and channel 'ALL' — the same rows Stop Sell uses). A row may carry `rates`, keyed by plan code:
 *   { EP: { base: 3500, extraAdult: 1000, extraChild: 500 }, CP: { ... } }
 * The hotel's plan list is one more row in the same list (kind 'ratePlans', no category, no date), so nothing new is
 * added to the database schema and the inventory matrix (which matches rows by category + date) never sees it.
 *
 * Front desk tariffs, bills and room rates are not read from here: this is only what goes to the OTAs.
 */

export interface RatePlanDef {
  code: string;
  name: string;
  builtIn?: boolean;
}

export interface RateCell {
  base?: number;
  extraAdult?: number;
  extraChild?: number;
}

export type RateField = keyof RateCell;
export const RATE_FIELDS: RateField[] = ['base', 'extraAdult', 'extraChild'];

export const DEFAULT_RATE_PLANS: RatePlanDef[] = [
  { code: 'EP', name: 'Room only', builtIn: true },
  { code: 'CP', name: 'Room with breakfast', builtIn: true },
  { code: 'MAP', name: 'Breakfast + lunch or dinner', builtIn: true },
  { code: 'AP', name: 'Breakfast, lunch and dinner', builtIn: true },
];

export const RATE_PLANS_ROW_KIND = 'ratePlans';
export const ALL_CHANNELS_ID = 'ALL';
export const MAX_CALENDAR_DAYS = 366;

const YMD = /^\d{4}-\d{2}-\d{2}$/;
type AnyRec = Record<string, any>;

export function isYmd(v: unknown): v is string {
  if (typeof v !== 'string' || !YMD.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function addDaysYmd(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(ymd: string): number {
  return new Date(`${ymd}T00:00:00Z`).getUTCDay();
}

/** Plan code as stored: letters, digits, '-', '_' only, upper case, at most 12 characters. */
export function normalisePlanCode(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
}

const sameText = (a: unknown, b: unknown) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

export function isRatePlansRow(row: AnyRec | null | undefined): boolean {
  return !!row && row.kind === RATE_PLANS_ROW_KIND;
}

/** The hotel's plans: the four built-in plans plus any the hotel added. */
export function ratePlansOf(allocations: AnyRec[] | undefined, hotelId: string): RatePlanDef[] {
  const row = (allocations || []).find((a) => isRatePlansRow(a) && a.hotelId === hotelId);
  const custom: RatePlanDef[] = [];
  const seen = new Set(DEFAULT_RATE_PLANS.map((p) => p.code));
  for (const p of Array.isArray(row?.plans) ? row.plans : []) {
    const code = normalisePlanCode(p?.code);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    custom.push({ code, name: String(p?.name || code).trim().slice(0, 60) || code });
  }
  return [...DEFAULT_RATE_PLANS, ...custom];
}

/** Dates from `from` to `to` (both included) on the given weekdays (all days when the list is empty). */
export function calendarDates(from: string, to: string, weekdays?: number[]): string[] {
  if (!isYmd(from) || !isYmd(to) || to < from) return [];
  const allow = new Set((weekdays || []).filter((w) => Number.isInteger(w) && w >= 0 && w <= 6));
  const out: string[] = [];
  for (let d = from, i = 0; d <= to && i < MAX_CALENDAR_DAYS; d = addDaysYmd(d, 1), i++) {
    if (!allow.size || allow.has(weekdayOf(d))) out.push(d);
  }
  return out;
}

function cleanAmount(v: unknown): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n * 100) / 100;
}

export interface RateCalendarUpdate {
  hotelId: string;
  categories: string[];
  dates: string[];
  planCode?: string;
  /** Only the fields given here change; the others keep their value. */
  values?: RateCell;
  stopSell?: boolean;
  nowIso: string;
  makeId: () => string;
}

/** Applies a calendar change to the allocation rows. Returns the new list and how many dates changed. */
export function applyRateCalendarUpdate(
  allocations: AnyRec[],
  u: RateCalendarUpdate
): { allocations: AnyRec[]; changedCells: number } {
  const list = [...(allocations || [])];
  const plan = u.planCode ? normalisePlanCode(u.planCode) : '';
  const values: RateCell = {};
  for (const f of RATE_FIELDS) {
    const v = cleanAmount(u.values?.[f]);
    if (v !== undefined) values[f] = v;
  }
  const hasRate = !!plan && Object.keys(values).length > 0;
  const hasStop = typeof u.stopSell === 'boolean';
  if (!hasRate && !hasStop) return { allocations: list, changedCells: 0 };

  const index = new Map<string, number>();
  list.forEach((a, i) => {
    if (!a || isRatePlansRow(a) || a.hotelId !== u.hotelId) return;
    if ((a.channelId || ALL_CHANNELS_ID) !== ALL_CHANNELS_ID) return;
    index.set(`${String(a.pmsCategoryName || '').trim().toLowerCase()}|${a.date}`, i);
  });

  let changed = 0;
  for (const cat of u.categories) {
    for (const date of u.dates) {
      const key = `${String(cat).trim().toLowerCase()}|${date}`;
      const at = index.get(key);
      const prev = at === undefined ? null : list[at];
      const rates: Record<string, RateCell> = { ...(prev?.rates && typeof prev.rates === 'object' ? prev.rates : {}) };
      if (hasRate) rates[plan] = { ...(rates[plan] || {}), ...values };
      const next: AnyRec = {
        ...(prev || {
          id: u.makeId(),
          hotelId: u.hotelId,
          pmsCategoryName: cat,
          channelId: ALL_CHANNELS_ID,
          channelName: 'All Connected OTAs',
          date,
          allocatedRooms: 0,
          stopSell: false,
        }),
        rates,
        updatedAt: u.nowIso,
      };
      if (hasStop) next.stopSell = u.stopSell;
      if (at === undefined) {
        list.unshift(next);
        index.forEach((v, k) => index.set(k, v + 1));
        index.set(key, 0);
      } else {
        list[at] = next;
      }
      changed += 1;
    }
  }
  return { allocations: list, changedCells: changed };
}

/** Rate of one plan on one date from the calendar rows; undefined when the calendar has no rate for it. */
export function calendarRateOn(
  allocations: AnyRec[] | undefined,
  hotelId: string,
  category: string,
  date: string,
  planCode: string,
  field: RateField = 'base'
): number | undefined {
  const plan = normalisePlanCode(planCode);
  for (const a of allocations || []) {
    if (!a || isRatePlansRow(a) || a.hotelId !== hotelId || a.date !== date) continue;
    if ((a.channelId || ALL_CHANNELS_ID) !== ALL_CHANNELS_ID || !sameText(a.pmsCategoryName, category)) continue;
    const v = Number(a.rates?.[plan]?.[field]);
    if (Number.isFinite(v) && v > 0) return v;
  }
  return undefined;
}

/**
 * Which of the hotel's plans an OTA rate plan code belongs to, e.g. "executive-s-ep" → EP, "suite-d-cp" → CP.
 * Looks at the last part of the code first, then at any part. Undefined when no part is a known plan.
 */
export function planForRatePlanCode(ratePlanCode: string, plans: RatePlanDef[]): string | undefined {
  const parts = String(ratePlanCode || '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  const codes = new Set(plans.map((p) => p.code));
  for (let i = parts.length - 1; i >= 0; i--) if (codes.has(parts[i])) return parts[i];
  return undefined;
}
