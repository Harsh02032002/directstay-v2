// Extend Stay, night-wise tariff edits and Late Check-Out for an in-house guest.
//
// All three change the SAME stay: the check-in and its booking keep their ids, guest details, payments,
// source and original check-in. Nothing here creates a reservation, a check-in, an invoice or a payment.
//  - Extend Stay moves the check-out date later. The added nights are checked against other stays on the
//    server, and each added night can have its own rate.
//  - Night rates of nights already on the stay can be changed only by an Admin / Owner / Manager.
//  - Late Check-Out records the leaving time and one late check-out fee (from the hotel's policy, or a
//    manager's override). It never adds a room night, and the room stays occupied until checkout.

import { r2 } from '@directstay/shared/billing/billCalculator';
import {
  addDaysYmd,
  canOverrideTariff,
  daysBetweenYmd,
  lateCheckOutPolicyOf,
  nightRatesFromRows,
  quoteLateCheckOut,
  stayNightSchedule,
  type NightRow,
} from '@directstay/shared/billing/stayTariff';
import { kindFromLabel } from '@directstay/shared/billing/folioCollector';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { computeAuthoritativePreview, resolveHotelRecord } from '../billing/billing.service';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import { describeRoomConflicts, findRoomConflicts, stayIdentityKeys } from './roomConflicts';
import { roomNumbersOf } from '../website/website.availability';
import { AnyRec, OpHttpResult, ServerCallerCtx, StayOperationDeps, withIdempotency } from './stays.repository';

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RATE = 10_00_000;

const fail = (status: number, error: string, extra: AnyRec = {}): { abortPersist: true; result: OpHttpResult } => ({
  abortPersist: true,
  result: { status, body: { success: false, error, ...extra } },
});

const belongsTo = (rec: AnyRec | null | undefined, hotelId: string) => Boolean(rec) && String(rec!.hotelId || 'hotel-1') === hotelId;

function isCheckedOut(c: AnyRec): boolean {
  const st = String(c.status || '').toLowerCase();
  return Boolean(c.isCheckedOut || c.checkedOutDateTime || c.isDeleted || c.deletedAt) || st.includes('checked out') || st.includes('checked-out');
}

/** The in-house check-in and its booking for an id the screen sends (check-in id or booking id). */
function findStay(stateData: AnyRec, hotelId: string, stayId: string) {
  const checkins: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
  const bookings: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
  const id = String(stayId || '').trim();
  const checkin =
    checkins.find((c) => belongsTo(c, hotelId) && String(c.id) === id && !isCheckedOut(c)) ||
    checkins.find((c) => belongsTo(c, hotelId) && String(c.bookingId || '') === id && !isCheckedOut(c)) ||
    null;
  if (!checkin) return { checkin: null, booking: null };
  const keys = new Set([checkin.id, checkin.bookingId].filter(Boolean).map(String));
  const booking =
    bookings.find((b) => belongsTo(b, hotelId) && (keys.has(String(b.id)) || keys.has(String(b.bookingNo || '')))) || null;
  return { checkin, booking };
}

const performer = (caller: ServerCallerCtx) => `${caller.username || caller.role || 'Staff'} (${caller.role || 'Staff'})`;

function gstModeOf(c: AnyRec, b: AnyRec | null): string | undefined {
  if (c.isNc || b?.isNc || c.isWithoutGst) return 'non_gst';
  if (c.roomRateIncludesGst || b?.roomRateIncludesGst) return 'including_gst';
  return undefined;
}

/**
 * Re-prices the stay from its records (same engine as the checkout screen) and writes the stored totals
 * the In-House list, the room rack and a not-yet-final stay invoice show. Finalized invoices are not touched.
 */
function refreshStoredTotals(stateData: AnyRec, hotelId: string, c: AnyRec, b: AnyRec | null, nowIso: string) {
  const preview = computeAuthoritativePreview({
    stateData,
    hotelId,
    payload: { mode: 'checkout', checkinId: c.id, bookingId: b?.id, gstMode: gstModeOf(c, b) },
  });
  const bill = preview.bill;
  const due = Math.max(0, r2(bill.balance));
  const roomRent = r2(bill.legacy.roomCharges);
  Object.assign(c, { totalAmount: bill.grandTotal, finalAmount: bill.grandTotal, pendingAmount: due });
  if (b) Object.assign(b, { totalAmount: bill.grandTotal, totalPayable: bill.grandTotal, dueAmount: due, roomSubtotal: roomRent, bookingAmount: roomRent });

  const keys = new Set([c.id, c.bookingId, b?.id].filter(Boolean).map(String));
  const invoices: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
  stateData.invoices = invoices.map((inv) => {
    if (!belongsTo(inv, hotelId)) return inv;
    if (!keys.has(String(inv.bookingId || '')) && !keys.has(String(inv.checkInId || ''))) return inv;
    if (inv.isFinalInvoice || inv.isSuperseded || inv.isSeparateInvoice || inv.invoiceStatus === 'Finalized') return inv;
    const paid = r2(bill.receipts);
    return stampEntityVersion(
      {
        ...inv,
        checkOutDate: c.checkOutDate,
        nights: preview.folio?.nights ?? inv.nights,
        roomCharges: roomRent,
        lateCheckOutCharges: r2(bill.legacy.lateCheckOutCharges),
        subtotal: bill.subtotal,
        taxableAmount: bill.taxableAmount,
        gst: bill.totalTax,
        cgst: bill.cgst,
        sgst: bill.sgst,
        taxAmount: bill.totalTax,
        taxRows: bill.taxRows,
        finalAmount: bill.grandTotal,
        totalAmount: bill.grandTotal,
        paidAmount: paid,
        amountPaid: paid,
        pendingAmount: due,
        outstandingAmount: due,
        isPaid: due <= 0,
        paymentStatus: due <= 0 ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid',
        ledgerLines: bill.lines,
        amountInWords: bill.amountInWords,
      },
      inv,
      nowIso
    );
  });
  return { bill, nights: preview.folio?.nights, charges: preview.folio?.charges || [] };
}

const fmtDate = (d: string) => (YMD.test(d) ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : d);
const rupees = (v: number) => `₹${r2(v).toLocaleString('en-IN')}`;

function changedIn(before: AnyRec[], after: AnyRec[], hotelId: string): AnyRec[] {
  const prev = new Map<string, AnyRec>();
  for (const x of before || []) if (x?.id != null) prev.set(String(x.id), x);
  return (after || []).filter((x) => x?.id && belongsTo(x, hotelId) && prev.get(String(x.id)) !== x);
}

/**
 * POST /api/billing/stays/extend
 * { stayId, newCheckOutDate?, nightRates?: [{ date, rate }] }
 * newCheckOutDate later than today's check-out extends the stay; nightRates sets the rate of any night
 * (added nights by any staff, nights already on the stay by an Admin / Owner / Manager).
 */
export async function executeExtendStay(
  deps: StayOperationDeps,
  params: { hotelId: string; caller: ServerCallerCtx; payload: AnyRec; idempotencyKey?: string; expectedRevision?: number | null }
) {
  const { hotelId, caller, payload } = params;
  const stayId = String(payload.stayId || payload.checkinId || '').trim();
  if (!stayId) return { status: 400, body: { success: false, error: 'Choose the guest whose stay you want to extend.' } };

  const exec = await withIdempotency(deps, hotelId, 'stay_extend', params.idempotencyKey, async () => {
    const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
      db: deps.db,
      rawDb: deps.rawDb,
      mongoClient: deps.mongoClient,
      isSandbox: deps.isSandbox,
      withLock: deps.withLock,
      expectedRevision: params.expectedRevision,
      changedKeys: new Set(['checkins', 'bookings', 'rooms', 'invoices', 'auditLogs']),
      syncMemState: deps.syncMemState,
      syncDomains: deps.syncDomains,
      mutate: async (stateData, ctx) => {
        const checkinsBefore: AnyRec[] = Array.isArray(stateData.checkins) ? [...stateData.checkins] : [];
        const bookingsBefore: AnyRec[] = Array.isArray(stateData.bookings) ? [...stateData.bookings] : [];
        const invoicesBefore: AnyRec[] = Array.isArray(stateData.invoices) ? [...stateData.invoices] : [];
        const roomsBefore: AnyRec[] = Array.isArray(stateData.rooms) ? [...stateData.rooms] : [];

        const { checkin: c0, booking: b0 } = findStay(stateData, hotelId, stayId);
        if (!c0) return fail(404, 'This guest is not in-house any more (already checked out or not found).');

        const oldCheckOut = String(c0.checkOutDate || b0?.checkOutDate || '').slice(0, 10);
        const newCheckOut = String(payload.newCheckOutDate || oldCheckOut).slice(0, 10);
        if (!YMD.test(oldCheckOut) || !YMD.test(newCheckOut)) return fail(400, 'Check-out date is missing or invalid.');
        if (newCheckOut < oldCheckOut) {
          return fail(400, `New check-out (${fmtDate(newCheckOut)}) is before the current check-out (${fmtDate(oldCheckOut)}). To leave early, use Check-Out.`);
        }
        const addedDays = daysBetweenYmd(oldCheckOut, newCheckOut);
        if (addedDays > 365) return fail(400, 'A stay can be extended by at most 365 nights at a time.');

        const before = stayNightSchedule(c0, b0);
        const firstNightOfNew = addDaysYmd(before.firstNight, before.nights);
        const isGroup = Boolean(c0.isGroupCheckIn) && Array.isArray(c0.bookedRooms) && c0.bookedRooms.length > 1;
        const isNc = Boolean(c0.isNc || b0?.isNc);

        // Rate for every night of the extended stay: today's schedule, then the last night's rate for added nights.
        const lastRate = before.rows.length ? before.rows[before.rows.length - 1].rate : before.baseRate;
        const rows: NightRow[] = [...before.rows];
        for (let i = 0; i < addedDays; i++) rows.push({ date: addDaysYmd(firstNightOfNew, i), rate: lastRate });

        const asked: NightRow[] = Array.isArray(payload.nightRates) ? payload.nightRates : [];
        const changes: Array<{ date: string; from: number; to: number; added: boolean }> = [];
        for (const a of asked) {
          const date = String(a?.date || '').slice(0, 10);
          const rate = Number(a?.rate);
          const idx = rows.findIndex((r) => r.date === date);
          if (idx < 0) return fail(400, `${fmtDate(date)} is not a night of this stay.`);
          if (!Number.isFinite(rate) || rate < 0 || rate > MAX_RATE) return fail(400, `Enter a valid rate for the night of ${fmtDate(date)}.`);
          const to = r2(rate);
          if (to === rows[idx].rate) continue;
          const added = date >= firstNightOfNew;
          changes.push({ date, from: rows[idx].rate, to, added });
          rows[idx] = { date, rate: to };
        }
        if (changes.length && isNc) return fail(400, 'This is a complimentary (NC) stay; room nights are not charged.');
        if (changes.length && isGroup) {
          return fail(400, 'Different night rates are not supported for group check-ins yet. Extend at the same rate, or change the room rate in Edit.');
        }
        const changesExisting = changes.filter((x) => !x.added);
        if (changesExisting.length && !canOverrideTariff(caller.role)) {
          return fail(403, 'Only an Admin, Owner or Manager can change the rate of nights already on the stay. You can set rates for the added nights.', {
            code: 'TARIFF_OVERRIDE_NOT_ALLOWED',
          });
        }
        if (!addedDays && !changes.length) return fail(400, 'Nothing to change: pick a later check-out date or a different night rate.');

        // Server-side availability for the added nights.
        if (addedDays > 0) {
          const rooms = roomNumbersOf(c0).length ? roomNumbersOf(c0) : roomNumbersOf(b0 || {});
          const conflicts = findRoomConflicts({
            state: stateData,
            hotelId,
            rooms,
            checkIn: oldCheckOut,
            checkOut: newCheckOut,
            todayIso: getTodayIst(),
            excludeIds: [...stayIdentityKeys(c0), ...stayIdentityKeys(b0), String(b0?.bookingNo || '')],
            excludeGroupIds: [c0.groupBookingId, b0?.groupBookingId],
          });
          if (conflicts.length) {
            return fail(409, describeRoomConflicts(conflicts), { code: 'ROOM_ALREADY_TAKEN', conflicts });
          }
        }

        const newNights = before.nights + addedDays;
        const nightRates = nightRatesFromRows(before.baseRate, rows);
        const applyStay = (rec: AnyRec, isCheckin: boolean): AnyRec => {
          const next: AnyRec = { ...rec, checkOutDate: newCheckOut, nights: newNights, stayNights: newNights, updatedAt: ctx.nowIso };
          if (Number(rec.billableNightsOverride) >= 1) next.billableNightsOverride = Math.floor(Number(rec.billableNightsOverride)) + addedDays;
          if (isCheckin) {
            if (nightRates.length) next.nightRates = nightRates;
            else delete next.nightRates;
          }
          return stampEntityVersion(next, rec, ctx.nowIso);
        };

        const c1 = applyStay(c0, true);
        const b1 = b0 ? applyStay(b0, false) : null;
        stateData.checkins = (stateData.checkins as AnyRec[]).map((x) => (x === c0 ? c1 : x));
        if (b0 && b1) stateData.bookings = (stateData.bookings as AnyRec[]).map((x) => (x === b0 ? b1 : x));

        // The guest is still in the room(s): keep them occupied.
        const stayRooms = new Set(roomNumbersOf(c1));
        stateData.rooms = (Array.isArray(stateData.rooms) ? stateData.rooms : []).map((r: AnyRec) =>
          belongsTo(r, hotelId) && stayRooms.has(String(r.number)) && String(r.status || '') !== 'Occupied'
            ? { ...r, status: 'Occupied', currentGuest: c1.guestName || r.currentGuest, updatedAt: ctx.nowIso }
            : r
        );

        const totals = refreshStoredTotals(stateData, hotelId, c1, b1, ctx.nowIso);

        const parts: string[] = [];
        if (addedDays > 0) {
          const addedRows = rows.filter((r) => r.date >= firstNightOfNew);
          parts.push(
            `Extended stay of ${c1.guestName} (Room ${c1.roomNumber}) from check-out ${fmtDate(oldCheckOut)} to ${fmtDate(newCheckOut)} (+${addedDays} night${addedDays > 1 ? 's' : ''}: ${addedRows
              .map((r) => `${fmtDate(r.date)} ${rupees(r.rate)}`)
              .join(', ')})`
          );
        }
        if (changesExisting.length) {
          parts.push(`Night rate changed: ${changesExisting.map((x) => `${fmtDate(x.date)} ${rupees(x.from)} → ${rupees(x.to)}`).join(', ')}`);
        }
        if (!addedDays && changes.length && !changesExisting.length) {
          parts.push(`Night rate set: ${changes.map((x) => `${fmtDate(x.date)} ${rupees(x.to)}`).join(', ')}`);
        }
        parts.push(`Nights now ${newNights}. Grand Total ${rupees(totals.bill.grandTotal)}, Due ${rupees(Math.max(0, totals.bill.balance))}.`);
        const auditEntry = {
          id: deps.generateAuditId('AUD-EXT'),
          hotelId,
          timestamp: ctx.nowIso,
          dateTime: ctx.nowIso,
          action: addedDays > 0 ? 'Stay Extended' : 'Night Tariff Changed',
          module: 'Front Desk',
          performedBy: performer(caller),
          actorRole: caller.role || 'Staff',
          entityId: String(c1.id),
          details: parts.join('. '),
        };
        stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

        return {
          result: {
            status: 200,
            body: {
              success: true,
              mergeMode: 'upsert',
              stateRevision: ctx.revision,
              checkin: c1,
              booking: b1,
              nights: newNights,
              nightRows: rows,
              bill: totals.bill,
              charges: totals.charges,
              checkins: changedIn(checkinsBefore, stateData.checkins as AnyRec[], hotelId),
              bookings: changedIn(bookingsBefore, stateData.bookings as AnyRec[], hotelId),
              rooms: changedIn(roomsBefore, stateData.rooms as AnyRec[], hotelId),
              invoices: changedIn(invoicesBefore, stateData.invoices as AnyRec[], hotelId),
              auditLogs: [auditEntry],
            },
          },
        };
      },
    });
    return committed.result;
  });
  return exec.payload;
}

const LATE_LINE_ID = 'late-checkout';

/**
 * POST /api/billing/stays/late-checkout
 * { stayId, checkOutTime: "16:00", charge?: number, reason?: string, remove?: true }
 * Records when the guest will leave and one late check-out fee. The fee comes from the hotel's policy;
 * a different amount needs an Admin / Owner / Manager when the policy is on.
 */
export async function executeLateCheckOut(
  deps: StayOperationDeps,
  params: { hotelId: string; caller: ServerCallerCtx; payload: AnyRec; idempotencyKey?: string; expectedRevision?: number | null }
) {
  const { hotelId, caller, payload } = params;
  const stayId = String(payload.stayId || payload.checkinId || '').trim();
  if (!stayId) return { status: 400, body: { success: false, error: 'Choose the guest for late check-out.' } };

  const exec = await withIdempotency(deps, hotelId, 'stay_late_checkout', params.idempotencyKey, async () => {
    const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
      db: deps.db,
      rawDb: deps.rawDb,
      mongoClient: deps.mongoClient,
      isSandbox: deps.isSandbox,
      withLock: deps.withLock,
      expectedRevision: params.expectedRevision,
      changedKeys: new Set(['checkins', 'bookings', 'invoices', 'auditLogs']),
      syncMemState: deps.syncMemState,
      syncDomains: deps.syncDomains,
      mutate: async (stateData, ctx) => {
        const checkinsBefore: AnyRec[] = Array.isArray(stateData.checkins) ? [...stateData.checkins] : [];
        const bookingsBefore: AnyRec[] = Array.isArray(stateData.bookings) ? [...stateData.bookings] : [];
        const invoicesBefore: AnyRec[] = Array.isArray(stateData.invoices) ? [...stateData.invoices] : [];

        const { checkin: c0, booking: b0 } = findStay(stateData, hotelId, stayId);
        if (!c0) return fail(404, 'This guest is not in-house any more (already checked out or not found).');
        if (c0.isNc || b0?.isNc) return fail(400, 'This is a complimentary (NC) stay; late check-out is not charged.');

        const hotel = resolveHotelRecord(stateData, hotelId);
        const policy = lateCheckOutPolicyOf(hotel);
        const remove = payload.remove === true;
        const time = String(payload.checkOutTime || '').trim();
        const schedule = stayNightSchedule(c0, b0);
        const lastNightRate = schedule.rows.length ? schedule.rows[schedule.rows.length - 1].rate : schedule.baseRate;
        const quote = quoteLateCheckOut(policy, time, lastNightRate);
        if (!remove && !quote.actualLabel) return fail(400, 'Enter the time the guest will check out.');
        if (!remove && quote.minutesLate <= 0) {
          return fail(400, `${quote.actualLabel} is not after the hotel's check-out time (${policy.standardLabel}). No late check-out fee is needed.`);
        }

        const asked = payload.charge;
        const hasAsked = asked !== undefined && asked !== null && String(asked).trim() !== '';
        const charge = remove ? 0 : hasAsked ? r2(Number(asked)) : quote.policyFee;
        if (!remove && (!Number.isFinite(charge) || charge < 0 || charge > MAX_RATE)) return fail(400, 'Enter a valid late check-out fee.');
        const isOverride = !remove && policy.enabled && hasAsked && charge !== quote.policyFee;
        if (isOverride && !canOverrideTariff(caller.role)) {
          return fail(403, `The hotel's policy fee for ${quote.actualLabel} is ${rupees(quote.policyFee)}. Only an Admin, Owner or Manager can change it.`, {
            code: 'TARIFF_OVERRIDE_NOT_ALLOWED',
            policyFee: quote.policyFee,
          });
        }
        if (!remove && charge <= 0 && !policy.enabled) return fail(400, 'Enter the late check-out fee (the hotel has no automatic late check-out rule).');

        const prevCharge = r2(Number(c0.lateCheckOutCharge ?? b0?.lateCheckOutCharge) || 0);
        const prevTime = String(c0.lateCheckOutTime || '');
        // One late check-out line only: drop any typed-in "late check-out" line, keep the recorded fee.
        const notLate = (ec: AnyRec) => kindFromLabel(ec?.category, ec?.sourceType, ec?.serviceType, ec?.description) !== 'late_checkout';
        const lateFields = remove
          ? { lateCheckOutTime: '', lateCheckOutCharge: 0, isLateCheckOut: false, lateCheckOutReason: '', lateCheckOutBy: performer(caller), lateCheckOutAt: ctx.nowIso }
          : {
              lateCheckOutTime: time,
              lateCheckOutCharge: charge,
              isLateCheckOut: true,
              lateCheckOutPolicyFee: quote.policyFee,
              lateCheckOutReason: String(payload.reason || '').trim().slice(0, 300),
              lateCheckOutBy: performer(caller),
              lateCheckOutAt: ctx.nowIso,
            };
        const c1: AnyRec = stampEntityVersion<AnyRec>(
          {
            ...c0,
            ...lateFields,
            ...(Array.isArray(c0.extraCharges) ? { extraCharges: c0.extraCharges.filter(notLate) } : {}),
            updatedAt: ctx.nowIso,
          },
          c0,
          ctx.nowIso
        );
        const b1: AnyRec | null = b0
          ? stampEntityVersion<AnyRec>(
              {
                ...b0,
                ...lateFields,
                ...(Array.isArray(b0.otherServices) ? { otherServices: b0.otherServices.filter(notLate) } : {}),
                updatedAt: ctx.nowIso,
              },
              b0,
              ctx.nowIso
            )
          : null;
        stateData.checkins = (stateData.checkins as AnyRec[]).map((x) => (x === c0 ? c1 : x));
        if (b0 && b1) stateData.bookings = (stateData.bookings as AnyRec[]).map((x) => (x === b0 ? b1 : x));

        const totals = refreshStoredTotals(stateData, hotelId, c1, b1, ctx.nowIso);

        const details = remove
          ? `Removed late check-out for ${c1.guestName} (Room ${c1.roomNumber}). Was ${prevTime || '—'}, ${rupees(prevCharge)}.`
          : `Late check-out for ${c1.guestName} (Room ${c1.roomNumber}) at ${quote.actualLabel} (hotel time ${policy.standardLabel}, ${quote.hoursLate} hr late): fee ${rupees(charge)}${
              isOverride ? ` (policy ${rupees(quote.policyFee)}, changed by ${caller.role || 'staff'}${lateFields.lateCheckOutReason ? `: ${lateFields.lateCheckOutReason}` : ''})` : policy.enabled ? ' (hotel policy)' : ' (entered by staff)'
            }${prevCharge > 0 ? `. Earlier fee ${rupees(prevCharge)}` : ''}. Grand Total ${rupees(totals.bill.grandTotal)}, Due ${rupees(Math.max(0, totals.bill.balance))}.`;
        const auditEntry = {
          id: deps.generateAuditId('AUD-LCO'),
          hotelId,
          timestamp: ctx.nowIso,
          dateTime: ctx.nowIso,
          action: remove ? 'Late Check-Out Removed' : 'Late Check-Out Fee',
          module: 'Front Desk',
          performedBy: performer(caller),
          actorRole: caller.role || 'Staff',
          entityId: String(c1.id),
          details,
        };
        stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

        return {
          result: {
            status: 200,
            body: {
              success: true,
              mergeMode: 'upsert',
              stateRevision: ctx.revision,
              checkin: c1,
              booking: b1,
              lateCheckOut: { time, label: quote.actualLabel, charge, policyFee: quote.policyFee, hoursLate: quote.hoursLate, lineId: LATE_LINE_ID },
              bill: totals.bill,
              charges: totals.charges,
              checkins: changedIn(checkinsBefore, stateData.checkins as AnyRec[], hotelId),
              bookings: changedIn(bookingsBefore, stateData.bookings as AnyRec[], hotelId),
              invoices: changedIn(invoicesBefore, stateData.invoices as AnyRec[], hotelId),
              auditLogs: [auditEntry],
            },
          },
        };
      },
    });
    return committed.result;
  });
  return exec.payload;
}
