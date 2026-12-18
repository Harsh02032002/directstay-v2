/**
 * Turns a hotel's PMS state into Excel sheets: an Activity Log (who did what, when, in IST) first,
 * then one sheet per data area with every field, plus created/updated times.
 */
import { buildXlsx, type XlsxCell, type XlsxSheet } from './xlsxWriter';

const SHEET_NAMES: Record<string, string> = {
  auditLogs: 'Activity Log',
  bookings: 'Reservations',
  checkins: 'Check-ins & Stays',
  invoices: 'Invoices',
  creditNotes: 'Credit Notes',
  payments: 'Payments',
  posOrders: 'POS Orders',
  posMenuItems: 'POS Menu',
  menuItems: 'POS Menu',
  posCategories: 'POS Categories',
  posTables: 'POS Tables',
  posAdvanceBookings: 'Food Advance Bookings',
  rooms: 'Rooms',
  roomTypes: 'Room Categories',
  guests: 'Guests',
  customGuests: 'Guests',
  staff: 'Staff',
  attendance: 'Attendance',
  leaveRequests: 'Leave Requests',
  expenses: 'Expenses',
  housekeepingTasks: 'Housekeeping',
  maintenanceTickets: 'Maintenance',
  inventoryItems: 'Inventory',
  lostAndFound: 'Lost & Found',
  notifications: 'Notifications',
};

const FIRST = ['auditLogs', 'bookings', 'checkins', 'invoices', 'posOrders', 'rooms', 'staff', 'expenses'];
// Never exported: credentials, secrets and internal fields.
const SECRET_KEY = /pass(word)?|pwd|hash|token|secret|otp|pin$|cvv|cardNumber|apiKey|privateKey|session/i;
const SKIP_COLLECTIONS = new Set(['hotels', 'superAdminPass', 'sessions', 'idempotency', 'idempotencyKeys', 'syncLog']);
const TIME_KEY = /(At|Time|DateTime|timestamp|_at)$/i;

/** ISO time → "18-12-2026 14:16:05" in IST; anything else unchanged. */
export function toIstText(v: unknown): string {
  const s = String(v ?? '');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const ist = new Date(d.getTime() + 330 * 60000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(ist.getUTCDate())}-${p(ist.getUTCMonth() + 1)}-${ist.getUTCFullYear()} ${p(ist.getUTCHours())}:${p(ist.getUTCMinutes())}:${p(ist.getUTCSeconds())}`;
}

function cellOf(key: string, v: unknown): XlsxCell {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    if (/^data:[^;]+;base64,/.test(v)) return '[file attached]';
    return TIME_KEY.test(key) ? toIstText(v) : v;
  }
  try {
    return JSON.stringify(v, (k, val) => (SECRET_KEY.test(k) ? undefined : typeof val === 'string' && /^data:[^;]+;base64,/.test(val) ? '[file attached]' : val));
  } catch {
    return '';
  }
}

export function recordsToRows(records: any[]): XlsxCell[][] {
  const cols: string[] = [];
  const seen = new Set<string>();
  for (const r of records) {
    if (!r || typeof r !== 'object') continue;
    for (const k of Object.keys(r)) {
      if (seen.has(k) || SECRET_KEY.test(k)) continue;
      seen.add(k);
      cols.push(k);
    }
  }
  // id first, created/updated info last so the sheet reads naturally
  const tail = ['createdAt', 'createdBy', 'updatedAt', 'updatedBy', '_version'];
  const ordered = [
    ...cols.filter((c) => c === 'id'),
    ...cols.filter((c) => c !== 'id' && !tail.includes(c)),
    ...tail.filter((c) => seen.has(c)),
  ];
  const header = ordered.map((c) => (TIME_KEY.test(c) ? `${c} (IST)` : c));
  return [header, ...records.filter((r) => r && typeof r === 'object').map((r) => ordered.map((c) => cellOf(c, r[c])))];
}

function activityRows(logs: any[]): XlsxCell[][] {
  const sorted = [...logs].filter(Boolean).sort((a, b) =>
    String(b.timestamp || b.dateTime || b.createdAt || '').localeCompare(String(a.timestamp || a.dateTime || a.createdAt || '')));
  return [
    ['Date & Time (IST)', 'User', 'Role', 'Module', 'Action', 'Details'],
    ...sorted.map((l) => [
      toIstText(l.timestamp || l.dateTime || l.createdAt || ''),
      l.actorName || l.userName || l.performedBy || l.user || '',
      l.actorRole || l.role || '',
      l.module || l.entityType || '',
      l.action || '',
      typeof l.details === 'string' ? l.details : cellOf('details', l.details),
    ]),
  ];
}

export function buildHotelExportSheets(state: Record<string, any>, hotelId: string): XlsxSheet[] {
  const belongs = (r: any) => !r?.hotelId || String(r.hotelId) === hotelId;
  const keys = Object.keys(state || {}).filter((k) => Array.isArray(state[k]) && !SKIP_COLLECTIONS.has(k));
  const order = [...FIRST.filter((k) => keys.includes(k)), ...keys.filter((k) => !FIRST.includes(k)).sort()];
  const sheets: XlsxSheet[] = [];
  for (const k of order) {
    const recs = (state[k] as any[]).filter((r) => r && typeof r === 'object' && belongs(r));
    if (!recs.length) continue;
    sheets.push({
      name: SHEET_NAMES[k] || k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()),
      rows: k === 'auditLogs' ? activityRows(recs) : recordsToRows(recs),
    });
  }
  const hotel = (Array.isArray(state.hotels) ? state.hotels : []).find((h: any) => h?.id === hotelId);
  if (hotel) sheets.push({ name: 'Hotel Profile', rows: recordsToRows([hotel]) });
  return sheets;
}

export function buildHotelExportXlsx(state: Record<string, any>, hotelId: string): Uint8Array {
  return buildXlsx(buildHotelExportSheets(state, hotelId));
}
