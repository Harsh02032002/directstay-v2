/**
 * Guest details that staff can correct on the check-out screen, because they print on the final bill: guest name,
 * company, GSTIN, address and the check-in / check-out clock times. The check-out screen applies them to its own
 * copies of the stay (so its totals match) and the server's check-out applies the same edits to the saved stay
 * before it prices and numbers the bill, so the screen, the bill and the stay record all agree.
 */
import { checkInMinutesOfDay } from './folioCollector';

type AnyRec = Record<string, any>;

export interface CheckoutGuestEdits {
  guestName?: string;
  companyName?: string;
  /** 15-character GSTIN, upper case. An empty string clears it. */
  gstNumber?: string;
  address?: string;
  /** "HH:mm", 24-hour. */
  checkInTime?: string;
  /** "HH:mm", 24-hour. */
  checkOutTime?: string;
}

/** 2-digit state code + 13 letters/digits (e.g. 10AAACB1111C1Z2). */
export const GSTIN_PATTERN = /^[0-9]{2}[0-9A-Z]{13}$/;
const HHMM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "21:18" -> "09:18 PM" (the form the check-in screens save). '' when the input is not HH:mm. */
export function hhmmToClockLabel(hhmm: string): string {
  const m = String(hhmm || '').match(/^(\d{2}):(\d{2})$/);
  if (!m || !HHMM_PATTERN.test(hhmm)) return '';
  const h = Number(m[1]);
  return `${String(h % 12 || 12).padStart(2, '0')}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** Any saved clock ("09:18 PM", "9:18pm", "21:18", ISO) -> "HH:mm" for a time input; '' when unreadable. */
export function clockToHhmm(value: unknown): string {
  const mins = checkInMinutesOfDay(String(value ?? ''));
  if (mins === null) return '';
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

/** Upper case, no spaces. */
export function cleanGstin(value: unknown): string {
  return String(value ?? '')
    .toUpperCase()
    .replace(/\s+/g, '');
}

function oneLine(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/**
 * Reads the edits sent with a check-out. Only the keys present are edits; anything else is ignored.
 * Returns an error (and no edits) for an empty guest name, a GSTIN that is not 15 characters, or a bad time.
 */
export function normalizeCheckoutGuestEdits(raw: unknown): { edits: CheckoutGuestEdits; error?: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { edits: {} };
  const r = raw as AnyRec;
  const edits: CheckoutGuestEdits = {};
  if (r.guestName !== undefined) {
    const name = oneLine(r.guestName, 120);
    if (!name) return { edits: {}, error: 'Guest name cannot be empty.' };
    edits.guestName = name;
  }
  if (r.companyName !== undefined) edits.companyName = oneLine(r.companyName, 160);
  if (r.gstNumber !== undefined) {
    const gstin = cleanGstin(r.gstNumber);
    if (gstin && !GSTIN_PATTERN.test(gstin)) {
      return { edits: {}, error: 'GST number must be 15 characters, for example 10AAACB1111C1Z2.' };
    }
    edits.gstNumber = gstin;
  }
  if (r.address !== undefined) edits.address = oneLine(r.address, 300);
  for (const key of ['checkInTime', 'checkOutTime'] as const) {
    if (r[key] === undefined || r[key] === '') continue;
    const t = String(r[key]).trim();
    if (!HHMM_PATTERN.test(t)) {
      return { edits: {}, error: `${key === 'checkInTime' ? 'Check-in' : 'Check-out'} time is not a valid time.` };
    }
    edits[key] = t;
  }
  return { edits };
}

export function hasCheckoutGuestEdits(edits: CheckoutGuestEdits | null | undefined): boolean {
  return Boolean(edits && Object.keys(edits).length > 0);
}

/** Writes the edits onto stay records (check-in and/or booking), in place. */
export function applyCheckoutGuestEdits(edits: CheckoutGuestEdits | null | undefined, ...recs: Array<AnyRec | null | undefined>): void {
  if (!hasCheckoutGuestEdits(edits)) return;
  const e = edits as CheckoutGuestEdits;
  const inLabel = e.checkInTime ? hhmmToClockLabel(e.checkInTime) : '';
  const outLabel = e.checkOutTime ? hhmmToClockLabel(e.checkOutTime) : '';
  for (const r of recs) {
    if (!r) continue;
    if (e.guestName) {
      r.guestName = e.guestName;
      if ('customerName' in r) r.customerName = e.guestName;
    }
    if (e.companyName !== undefined) r.companyName = e.companyName;
    if (e.gstNumber !== undefined) {
      r.gstNumber = e.gstNumber;
      if ('companyGstin' in r) r.companyGstin = e.gstNumber;
      if ('companyGst' in r) r.companyGst = e.gstNumber;
    }
    if (e.address !== undefined) r.address = e.address;
    if (inLabel) {
      r.arrivalTime = inLabel;
      if ('checkInTime' in r) r.checkInTime = inLabel;
    }
    if (outLabel) r.departureTime = outLabel;
  }
}

/** Short list of what changed, for the audit log ("name, GSTIN, check-out time"). */
export function describeCheckoutGuestEdits(edits: CheckoutGuestEdits | null | undefined): string {
  if (!hasCheckoutGuestEdits(edits)) return '';
  const e = edits as CheckoutGuestEdits;
  const parts: string[] = [];
  if (e.guestName) parts.push(`name "${e.guestName}"`);
  if (e.companyName !== undefined) parts.push(`company "${e.companyName}"`);
  if (e.gstNumber !== undefined) parts.push(`GSTIN "${e.gstNumber}"`);
  if (e.address !== undefined) parts.push('address');
  if (e.checkInTime) parts.push(`check-in time ${hhmmToClockLabel(e.checkInTime)}`);
  if (e.checkOutTime) parts.push(`check-out time ${hhmmToClockLabel(e.checkOutTime)}`);
  return parts.join(', ');
}
