import { Room, Booking } from '@directstay/shared/types/pms';

export const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const DAYS_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function formatDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return formatDateStr(dt);
}

export function diffDaysStr(startStr: string, endStr: string): number {
  if (!startStr || !endStr) return 1;
  const [y1, m1, d1] = startStr.split('-').map(Number);
  const [y2, m2, d2] = endStr.split('-').map(Number);
  const t1 = new Date(y1, (m1 || 1) - 1, d1 || 1).getTime();
  const t2 = new Date(y2, (m2 || 1) - 1, d2 || 1).getTime();
  const diff = Math.round((t2 - t1) / 86400000);
  return Math.max(1, diff);
}

export function formatHumanDate(dateStr?: string): string {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d} ${MONTHS_FULL[m - 1]?.slice(0, 3) || ''} ${y}`;
}

export function extractBookingRooms(b: Booking): string[] {
  const set = new Set<string>();
  String(b.roomNumber || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s !== 'TBD' && s !== 'Unallocated' && s !== '-')
    .forEach((s) => set.add(s));
  if (Array.isArray((b as any).roomNumbers)) {
    (b as any).roomNumbers
      .map((s: any) => String(s || '').trim())
      .filter((s: string) => s && s !== 'TBD' && s !== 'Unallocated' && s !== '-')
      .forEach((s: string) => set.add(s));
  }
  if (Array.isArray(b.bookedRooms)) {
    b.bookedRooms.forEach((br) => {
      const rn = String(br?.roomNumber || '').trim();
      if (rn && rn !== 'TBD' && rn !== 'Unallocated' && rn !== '-') set.add(rn);
    });
  }
  return Array.from(set);
}

export function isRoomDirtyState(room: Room): boolean {
  const cs = String(room.cleaningStatus || '').toLowerCase();
  const st = String(room.status || '').toLowerCase();
  return (
    st === 'dirty' ||
    cs === 'dirty' ||
    cs === 'in progress' ||
    cs === 'needs inspection' ||
    cs === 'inspection'
  );
}

export function isRoomOutOfOrderState(room: Room): boolean {
  const st = String(room.status || '').toLowerCase();
  return st === 'maintenance' || st === 'out of order' || st === 'out of service' || st === 'blocked';
}
