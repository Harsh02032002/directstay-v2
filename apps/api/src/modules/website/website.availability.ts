// Live room availability for the hotel website, computed from the PMS itself (rooms, bookings, in-house stays,
// room blocks). There is no separate website inventory: a booking, cancellation, check-in or room block in the
// PMS changes what the website shows on the next search.

type AnyRec = Record<string, any>;

const ACTIVE_BOOKING_EXCLUDED = ['cancelled', 'no-show', 'noshow', 'checked out', 'checked-out', 'checkedout', 'rejected'];

export function roomNumbersOf(rec: AnyRec): string[] {
  const out = new Set<string>();
  for (const br of Array.isArray(rec?.bookedRooms) ? rec.bookedRooms : []) {
    if (br?.roomNumber) for (const n of String(br.roomNumber).split(',')) if (n.trim()) out.add(n.trim());
  }
  for (const n of Array.isArray(rec?.roomNumbers) ? rec.roomNumbers : []) if (n) out.add(String(n).trim());
  for (const n of String(rec?.roomNumber || '').split(',')) if (n.trim() && n.trim() !== 'UNASSIGNED') out.add(n.trim());
  return Array.from(out);
}

const iso = (v: unknown) => String(v || '').slice(0, 10);

export function addDaysIso(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = Date.parse(`${checkIn}T00:00:00Z`);
  const b = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Room numbers that are NOT sellable for [checkIn, checkOut): booked, in-house (an overstaying guest blocks the
 * room until at least tomorrow), blocked, or under maintenance.
 */
export function busyRoomNumbers(state: AnyRec, hotelId: string, checkIn: string, checkOut: string, todayIso: string): Set<string> {
  const busy = new Set<string>();
  const overlaps = (aIn: string, aOut: string) => Boolean(aIn) && aIn < checkOut && aOut > checkIn;

  for (const b of Array.isArray(state.bookings) ? state.bookings : []) {
    if (!b || String(b.hotelId || '') !== hotelId) continue;
    const st = String(b.status || '').toLowerCase();
    if (b.isCompleted || b.isCheckedOut || ACTIVE_BOOKING_EXCLUDED.some((x) => st.includes(x))) continue;
    const bIn = iso(b.checkInDate);
    let bOut = iso(b.checkOutDate) || addDaysIso(bIn, 1);
    if (b.isCheckedIn && bOut <= todayIso) bOut = addDaysIso(todayIso, 1); // still in the room past check-out
    if (b.isOpenStay) bOut = '9999-12-31';
    if (overlaps(bIn, bOut)) for (const n of roomNumbersOf(b)) busy.add(n);
  }

  for (const c of Array.isArray(state.checkins) ? state.checkins : []) {
    if (!c || String(c.hotelId || '') !== hotelId) continue;
    const st = String(c.status || '').toLowerCase();
    if (c.isCheckedOut || c.checkedOutDateTime || st.includes('checked out') || st.includes('checked-out') || st === 'checkedout' || st.includes('departed') || st.includes('cancel')) continue;
    const cIn = iso(c.checkInDate);
    let cOut = iso(c.checkOutDate) || addDaysIso(cIn, 1);
    if (cOut <= todayIso) cOut = addDaysIso(todayIso, 1);
    if (overlaps(cIn, cOut)) for (const n of roomNumbersOf(c)) busy.add(n);
  }

  for (const blk of Array.isArray(state.roomBlocks) ? state.roomBlocks : []) {
    if (!blk || (blk.hotelId && String(blk.hotelId) !== hotelId)) continue;
    const s = iso(blk.startDate);
    const e = iso(blk.endDate) || s;
    // Blocks are inclusive of their end date.
    if (s && s < checkOut && e >= checkIn && blk.roomNumber) busy.add(String(blk.roomNumber).trim());
  }

  for (const r of Array.isArray(state.rooms) ? state.rooms : []) {
    if (!r || String(r.hotelId || '') !== hotelId) continue;
    const st = String(r.status || '');
    if (st === 'Maintenance' || st === 'Blocked' || st === 'Out of Order') busy.add(String(r.number || r.roomNumber || '').trim());
  }
  return busy;
}

export function hotelRooms(state: AnyRec, hotelId: string): AnyRec[] {
  return (Array.isArray(state.rooms) ? state.rooms : []).filter(
    (r: AnyRec) => r && String(r.hotelId || '') === hotelId && !r.isDeleted && !r.deletedAt && String(r.number || r.roomNumber || '').trim()
  );
}

export const categoryOf = (r: AnyRec) => String(r?.category || r?.type || 'Standard').trim() || 'Standard';

/** Free rooms of one category, lowest rate first (so the guest is never silently upgraded to a dearer room). */
export function freeRoomsOfCategory(state: AnyRec, hotelId: string, category: string, checkIn: string, checkOut: string, todayIso: string): AnyRec[] {
  const busy = busyRoomNumbers(state, hotelId, checkIn, checkOut, todayIso);
  const want = category.trim().toLowerCase();
  return hotelRooms(state, hotelId)
    .filter((r) => categoryOf(r).toLowerCase() === want && !busy.has(String(r.number || r.roomNumber).trim()))
    .sort((a, b) => (Number(a.rate) || 0) - (Number(b.rate) || 0) || String(a.number).localeCompare(String(b.number), 'en', { numeric: true }));
}

export function validateStayDates(checkIn: string, checkOut: string, todayIso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) return 'Please choose check-in and check-out dates.';
  if (checkIn < todayIso) return 'Check-in date cannot be in the past.';
  if (checkOut <= checkIn) return 'Check-out must be after check-in.';
  const n = nightsBetween(checkIn, checkOut);
  if (n > 30) return 'Online bookings are for up to 30 nights. Please contact the hotel for longer stays.';
  if (nightsBetween(todayIso, checkIn) > 365) return 'Bookings open up to one year in advance.';
  return null;
}
