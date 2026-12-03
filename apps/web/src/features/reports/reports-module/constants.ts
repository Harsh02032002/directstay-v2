import { BookingRecord } from '@directstay/shared/types/hub';

export const REPORT_TABS = [
  { id: 'daily_collection_sheet', label: 'Daily Reception & Food Register' },
  { id: 'daily_sales', label: 'Daily Sales Report (GST & Payments)' },
  { id: 'daily_cash', label: 'Daily Cash Book' },
  { id: 'advance_reservations', label: 'Advance Reservations' },
  { id: 'arrivals_departures', label: 'Arrivals & Departures' },
  { id: 'inhouse_guests', label: 'In-House Guests' },
  { id: 'noshows_cancellations', label: 'No-Shows & Cancellations' },
  { id: 'advance_collections', label: 'Advance Collections' },
  { id: 'pending_dues', label: 'Outstanding Payments' },
  { id: 'daily_checkouts', label: 'Daily Checkouts' },
  { id: 'revenue_journal', label: 'Guest Bills & Revenue' },
  { id: 'housekeeping_pending', label: 'Housekeeping Pending' },
  { id: 'night_audit', label: 'Night Audit Flash' },
  { id: 'ota_payments', label: 'OTA Payout Reconciliation' },
  { id: 'gst_tax', label: 'GSTR-1 Tax (5% GST)' },
  { id: 'police_sarai', label: 'Police Sarai / C-Form' },
  { id: 'water_logs', label: 'Water Bottle Logs' },
];

// Helper: Normalize multiple date string representations to YYYY-MM-DD
export const normalizeDateStr = (val: unknown): string => {
  if (!val) return '';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  if (/^\d{2}-\d{2}-\d{4}/.test(s)) {
    const [d, m, y] = s.slice(0, 10).split('-');
    return `${y}-${m}-${d}`;
  }
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
};

// Helper: Checks if a date falls strictly within [from, to] inclusive
export const isDateInRange = (dateVal: unknown, from: string, to: string): boolean => {
  if (!dateVal) return false;
  const d = normalizeDateStr(dateVal);
  if (!d) return false;
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
};

// Helper: Checks if booking dates (checkIn..checkOut or bookedOn) overlap [from, to]
export const isBookingInStayRange = (b: BookingRecord, from: string, to: string): boolean => {
  const inD = normalizeDateStr(b.checkInDate);
  const outD = normalizeDateStr(b.checkOutDate) || inD;
  const bookedD = normalizeDateStr(b.bookedOn);
  if (inD) {
    if (from && outD < from) return false;
    if (to && inD > to) return false;
    return true;
  }
  if (bookedD) {
    if (from && bookedD < from) return false;
    if (to && bookedD > to) return false;
    return true;
  }
  return true;
};
