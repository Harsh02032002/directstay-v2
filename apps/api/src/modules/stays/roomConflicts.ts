// One room can hold one stay at a time. Finds which of the requested rooms are already taken, over the
// requested dates, by another reservation or in-house guest of the same hotel.
//
// Rules (same as the website's live availability):
//  - cancelled / no-show / rejected / checked-out records never block;
//  - an in-house guest whose check-out date has passed still holds the room until they are checked out;
//  - records of the same stay (same id or booking id) never block each other.

import { addDaysIso, roomNumbersOf } from '../website/website.availability';

type AnyRec = Record<string, any>;

export interface RoomConflict {
  room: string;
  guestName: string;
  kind: 'in-house' | 'reservation';
  checkInDate: string;
  checkOutDate: string;
  recordId: string;
}

const ymd = (v: unknown) => String(v || '').slice(0, 10);
const VALID_YMD = /^\d{4}-\d{2}-\d{2}$/;

const BOOKING_INACTIVE = ['cancel', 'no-show', 'noshow', 'no show', 'checked out', 'checked-out', 'checkedout', 'rejected', 'void', 'departed'];

export function stayIdentityKeys(rec: AnyRec | null | undefined): string[] {
  if (!rec) return [];
  return [rec.id, rec.bookingId, rec.linkedBookingId, rec.checkinId, rec.checkInId]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
}

function bookingIsActive(b: AnyRec): boolean {
  const st = String(b.status || '').toLowerCase();
  if (b.isCompleted || b.isCheckedOut || b.isDeleted || b.deletedAt) return false;
  return !BOOKING_INACTIVE.some((x) => st.includes(x));
}

function checkinIsActive(c: AnyRec): boolean {
  const st = String(c.status || '').toLowerCase();
  if (c.isCheckedOut || c.checkedOutDateTime || c.isDeleted || c.deletedAt) return false;
  return !BOOKING_INACTIVE.some((x) => st.includes(x));
}

/** Rooms of `rooms` that are already occupied/reserved during [checkIn, checkOut) by another stay. */
export function findRoomConflicts(params: {
  state: AnyRec;
  hotelId: string;
  rooms: string[];
  checkIn: string;
  checkOut: string;
  todayIso: string;
  excludeIds?: Iterable<string>;
  /** Rooms of the same group booking never block each other. */
  excludeGroupIds?: Iterable<string>;
}): RoomConflict[] {
  const { state, hotelId, todayIso } = params;
  const wanted = new Set(params.rooms.map((r) => String(r || '').trim()).filter((r) => r && r !== 'UNASSIGNED'));
  const checkIn = ymd(params.checkIn);
  let checkOut = ymd(params.checkOut);
  if (!wanted.size || !VALID_YMD.test(checkIn)) return [];
  if (!VALID_YMD.test(checkOut) || checkOut <= checkIn) checkOut = addDaysIso(checkIn, 1);
  const exclude = new Set(Array.from(params.excludeIds || []).map((v) => String(v || '').trim()).filter(Boolean));
  const groups = new Set(Array.from(params.excludeGroupIds || []).map((v) => String(v || '').trim()).filter(Boolean));
  const sameStay = (rec: AnyRec) =>
    stayIdentityKeys(rec).some((k) => exclude.has(k)) || (groups.size > 0 && groups.has(String(rec.groupBookingId || '').trim()));
  const overlaps = (aIn: string, aOut: string) => Boolean(aIn) && aIn < checkOut && aOut > checkIn;

  const out: RoomConflict[] = [];
  const seen = new Set<string>();
  const add = (rec: AnyRec, kind: RoomConflict['kind'], rIn: string, rOut: string) => {
    for (const room of roomNumbersOf(rec)) {
      if (!wanted.has(room) || seen.has(room)) continue;
      seen.add(room);
      out.push({
        room,
        guestName: String(rec.guestName || rec.name || 'another guest').trim() || 'another guest',
        kind,
        checkInDate: rIn,
        checkOutDate: rOut,
        recordId: String(rec.id || ''),
      });
    }
  };

  // In-house guests first: they are the stronger claim on a room.
  for (const c of Array.isArray(state.checkins) ? state.checkins : []) {
    if (!c || String(c.hotelId || '') !== hotelId || !checkinIsActive(c) || sameStay(c)) continue;
    const cIn = ymd(c.checkInDate);
    let cOut = ymd(c.checkOutDate);
    if (!VALID_YMD.test(cOut) || cOut <= cIn) cOut = addDaysIso(cIn, 1);
    if (cOut <= todayIso) cOut = addDaysIso(todayIso, 1); // not checked out yet: still in the room
    if (c.isOpenStay) cOut = '9999-12-31';
    if (overlaps(cIn, cOut)) add(c, 'in-house', cIn, ymd(c.checkOutDate));
  }

  for (const b of Array.isArray(state.bookings) ? state.bookings : []) {
    if (!b || String(b.hotelId || '') !== hotelId || !bookingIsActive(b) || sameStay(b)) continue;
    const bIn = ymd(b.checkInDate);
    let bOut = ymd(b.checkOutDate);
    if (!VALID_YMD.test(bOut) || bOut <= bIn) bOut = addDaysIso(bIn, 1);
    if (b.isCheckedIn && bOut <= todayIso) bOut = addDaysIso(todayIso, 1);
    if (b.isOpenStay) bOut = '9999-12-31';
    if (overlaps(bIn, bOut)) add(b, b.isCheckedIn ? 'in-house' : 'reservation', bIn, ymd(b.checkOutDate));
  }
  return out;
}

const fmt = (d: string) => (VALID_YMD.test(d) ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : d);

export function describeRoomConflicts(conflicts: RoomConflict[]): string {
  const parts = conflicts.map((c) =>
    c.kind === 'in-house'
      ? `Room ${c.room} is occupied by ${c.guestName} (in-house, check-out ${fmt(c.checkOutDate)} — check them out first)`
      : `Room ${c.room} is reserved for ${c.guestName} (${fmt(c.checkInDate)} to ${fmt(c.checkOutDate)})`
  );
  return `Room already taken on these dates. ${parts.join('; ')}. Please choose another room or change the dates.`;
}

/**
 * Sync guard. For every reservation / check-in that the sync creates, or whose rooms or dates it changes, make
 * sure no other active stay of that hotel holds the same room on overlapping dates. A clashing record is taken
 * out of the payload (an existing record keeps its saved version) so that one bad row never blocks the rest of
 * the save; the clashes are returned so the caller can tell the user. Records the sync does not touch, or only
 * updates payments/notes on, are never re-checked, so existing data always keeps saving.
 */
export function stripSyncRoomConflicts(params: {
  incoming: AnyRec;
  prev: AnyRec;
  todayIso: string;
}): Array<{ recordId: string; guestName: string; message: string; conflicts: RoomConflict[] }> {
  const { incoming, prev, todayIso } = params;
  const out: Array<{ recordId: string; guestName: string; message: string; conflicts: RoomConflict[] }> = [];
  const sig = (r: AnyRec) => `${roomNumbersOf(r).sort().join(',')}|${ymd(r.checkInDate)}|${ymd(r.checkOutDate)}`;
  for (const key of ['checkins', 'bookings'] as const) {
    if (!Array.isArray(incoming[key]) || !incoming[key].length) continue;
    const prevList: AnyRec[] = Array.isArray(prev[key]) ? prev[key] : [];
    const prevById = new Map<string, AnyRec>();
    for (const r of prevList) if (r && r.id) prevById.set(`${r.hotelId}|${r.id}`, r);
    const nextList: AnyRec[] = [...incoming[key]];
    for (let i = 0; i < nextList.length; i++) {
      const rec = nextList[i];
      if (!rec || !rec.id || !rec.hotelId) continue;
      const active = key === 'checkins' ? checkinIsActive(rec) : bookingIsActive(rec);
      if (!active) continue;
      const before = prevById.get(`${rec.hotelId}|${rec.id}`);
      if (before && sig(before) === sig(rec)) continue;
      const view = { ...prev, ...incoming, [key]: nextList };
      const conflicts = findRoomConflicts({
        state: view,
        hotelId: String(rec.hotelId),
        rooms: roomNumbersOf(rec),
        checkIn: ymd(rec.checkInDate),
        checkOut: ymd(rec.checkOutDate),
        todayIso,
        excludeIds: stayIdentityKeys(rec),
        excludeGroupIds: [rec.groupBookingId],
      });
      if (!conflicts.length) continue;
      out.push({
        recordId: String(rec.id),
        guestName: String(rec.guestName || ''),
        message: describeRoomConflicts(conflicts),
        conflicts,
      });
      if (before) nextList[i] = before;
      else {
        nextList.splice(i, 1);
        i--;
      }
    }
    incoming[key] = nextList;
  }
  return out;
}
