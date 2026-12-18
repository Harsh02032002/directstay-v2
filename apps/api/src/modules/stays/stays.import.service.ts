/**
 * Bulk import of reservations from an Excel sheet (staff, own hotel).
 * Every row is checked on the server: required fields, dates, that the room exists, and that the room is free
 * (existing reservations, in-house stays and earlier rows of the same sheet). With dryRun nothing is saved.
 * Only rows without errors are saved; prices come from the room rate unless the sheet gives a rate.
 */
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { computeAuthoritativeBookingPricing, resolveHotelRecord } from '../billing/billing.service';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import { AnyRec, OpHttpResult, StayOperationDeps, normRoomList } from './stays.repository';

export const MAX_IMPORT_ROWS = 500;

export interface ImportRowResult {
  row: number;
  ok: boolean;
  errors: string[];
  bookingId?: string;
  guestName?: string;
  roomNumber?: string;
  checkInDate?: string;
  checkOutDate?: string;
  nights?: number;
  total?: number;
}

const str = (v: unknown) => String(v ?? '').trim();
const num = (v: unknown) => {
  const s = str(v).replace(/[₹,\s]/g, '');
  if (!s) return undefined;
  const x = Number(s);
  return Number.isFinite(x) ? x : NaN;
};

/** Accepts 2026-12-24, 24-12-2026, 24/12/2026, 24.12.2026 and Excel serial dates (e.g. 46380). */
export function normalizeImportDate(v: unknown): string {
  const s = str(v);
  if (!s) return '';
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  let out = '';
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) out = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) out = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return out && validYmd(out) ? out : '';
}

function validYmd(ymd: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const d = new Date(`${ymd}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === ymd;
}

const isInactiveBooking = (b: AnyRec) => {
  const st = String(b.status || '').toLowerCase().replace(/[\s_-]/g, '');
  return st === 'cancelled' || st === 'noshow' || st === 'checkedout' || st === 'rejected' || Boolean(b.isCompleted);
};

const overlaps = (aIn: string, aOut: string, bIn: string, bOut: string) => aIn < bOut && bIn < aOut;

export async function executeReservationImport(
  deps: StayOperationDeps,
  params: { hotelId: string; rows: AnyRec[]; dryRun: boolean; actorName: string; actorRole: string }
) {
  const rows = Array.isArray(params.rows) ? params.rows : [];
  if (!rows.length) return { status: 400, body: { success: false, error: 'The sheet has no rows.' } };
  if (rows.length > MAX_IMPORT_ROWS) {
    return { status: 400, body: { success: false, error: `At most ${MAX_IMPORT_ROWS} rows per upload. Please split the sheet.` } };
  }

  const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
    db: deps.db,
    rawDb: deps.rawDb,
    mongoClient: deps.mongoClient,
    isSandbox: deps.isSandbox,
    withLock: deps.withLock,
    changedKeys: new Set(['bookings', 'auditLogs']),
    syncMemState: deps.syncMemState,
    syncDomains: deps.syncDomains,
    mutate: async (stateData, ctx) => {
      const hotel = resolveHotelRecord(stateData, params.hotelId);
      if (!hotel) return { abortPersist: true, result: { status: 404, body: { success: false, error: 'Hotel not found.' } } };
      const hid = String(hotel.id);
      const rooms: AnyRec[] = (Array.isArray(stateData.rooms) ? stateData.rooms : []).filter((r) => r && String(r.hotelId || 'hotel-1') === hid);
      const roomNumbers = new Set(rooms.map((r) => String(r.number ?? r.roomNumber ?? '').trim()).filter(Boolean));
      const bookings: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
      const checkins: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];

      // Room nights already taken: live reservations + in-house stays
      const taken: { room: string; in: string; out: string; what: string }[] = [];
      for (const b of bookings) {
        if (!b || String(b.hotelId || 'hotel-1') !== hid || isInactiveBooking(b) || b.isCheckedIn) continue;
        const bIn = str(b.checkInDate).slice(0, 10);
        const bOut = str(b.checkOutDate || b.checkInDate).slice(0, 10);
        for (const r of normRoomList(b.bookedRooms?.map((x: AnyRec) => x.roomNumber) || b.roomNumber)) {
          taken.push({ room: r, in: bIn, out: bOut, what: `reservation ${b.id} (${b.guestName || 'guest'})` });
        }
      }
      for (const c of checkins) {
        if (!c || String(c.hotelId || 'hotel-1') !== hid || c.isCheckedOut || c.checkedOutDateTime || /checked\s*out/i.test(String(c.status || ''))) continue;
        const cIn = str(c.checkInDate).slice(0, 10);
        const cOut = str(c.checkOutDate || c.checkInDate).slice(0, 10);
        for (const r of normRoomList(c.bookedRooms?.map((x: AnyRec) => x.roomNumber) || c.roomNumber)) {
          taken.push({ room: r, in: cIn, out: cOut, what: `in-house guest ${c.guestName || ''}`.trim() });
        }
      }

      const results: ImportRowResult[] = [];
      const newRecords: AnyRec[] = [];
      const stamp = Date.now().toString().slice(-6);

      rows.forEach((raw, idx) => {
        const rowNo = Number(raw?.__row) || idx + 2; // sheet row (row 1 = header)
        const errors: string[] = [];
        const guestName = str(raw.guestName).slice(0, 120);
        const mobile = str(raw.mobile).replace(/[^\d+]/g, '');
        const roomNumber = str(raw.roomNumber);
        const checkInDate = normalizeImportDate(raw.checkInDate);
        const checkOutDate = normalizeImportDate(raw.checkOutDate);
        const adults = num(raw.adults);
        const children = num(raw.children);
        const rate = num(raw.roomRate);
        const advance = num(raw.advanceAmount);

        if (!guestName) errors.push('Guest name is missing');
        if (!mobile || mobile.replace(/\D/g, '').length < 10) errors.push('Mobile number must have at least 10 digits');
        if (!roomNumber) errors.push('Room number is missing');
        else if (!roomNumbers.has(roomNumber)) errors.push(`Room ${roomNumber} does not exist in this hotel`);
        if (!checkInDate || !validYmd(checkInDate)) errors.push('Check-in date is missing or not a date (use DD-MM-YYYY)');
        if (!checkOutDate || !validYmd(checkOutDate)) errors.push('Check-out date is missing or not a date (use DD-MM-YYYY)');
        if (checkInDate && checkOutDate && validYmd(checkInDate) && validYmd(checkOutDate) && checkOutDate <= checkInDate) {
          errors.push('Check-out must be after check-in');
        }
        if (checkInDate && validYmd(checkInDate) && checkInDate < getTodayIst()) errors.push('Check-in date is in the past (only upcoming reservations can be imported)');
        if (adults !== undefined && (Number.isNaN(adults) || adults < 1 || adults > 20)) errors.push('Adults must be a number from 1 to 20');
        if (children !== undefined && (Number.isNaN(children) || children < 0 || children > 20)) errors.push('Children must be a number from 0 to 20');
        if (rate !== undefined && (Number.isNaN(rate) || rate < 0)) errors.push('Room rate must be a number');
        if (advance !== undefined && (Number.isNaN(advance) || advance < 0)) errors.push('Advance must be a number');

        if (!errors.length) {
          const clash = taken.find((t) => t.room === roomNumber && overlaps(checkInDate, checkOutDate, t.in, t.out));
          if (clash) errors.push(`Room ${roomNumber} is already taken on these dates by ${clash.what}`);
        }
        if (errors.length) {
          results.push({ row: rowNo, ok: false, errors, guestName, roomNumber, checkInDate, checkOutDate });
          return;
        }

        const quote = computeAuthoritativeBookingPricing({
          stateData,
          hotelId: hid,
          allowExplicitZeroOrOverride: rate !== undefined,
          payload: {
            roomNumber,
            checkInDate,
            checkOutDate,
            bookedRooms: [{ roomNumber, ...(rate !== undefined ? { rate } : {}) }],
            adults: adults ?? 1,
            children: children ?? 0,
            advanceAmount: 0,
            gstMode: hotel.roomRateIncludesGst ? 'including_gst' : hotel.isGstEnabled === false ? 'non_gst' : 'gst_extra',
          },
        });
        const total = quote.bill.grandTotal;
        const paid = Math.min(advance ?? 0, total);
        const id = `IMP-BKG-${stamp}-${String(idx + 1).padStart(3, '0')}`;
        const roomRec = rooms.find((r) => String(r.number ?? r.roomNumber) === roomNumber);
        const source = str(raw.bookingSource) || 'Bulk Import';
        const record = stampEntityVersion(
          {
            id,
            hotelId: hid,
            guestName,
            mobile,
            email: str(raw.email),
            address: str(raw.address),
            city: str(raw.city),
            state: str(raw.state),
            nationality: str(raw.nationality) || 'Indian',
            idType: str(raw.idType),
            idNumber: str(raw.idNumber),
            companyName: str(raw.companyName),
            companyGst: str(raw.companyGst).toUpperCase(),
            roomNumber,
            roomType: str(roomRec?.category || roomRec?.type || roomRec?.roomType),
            checkInDate,
            checkOutDate,
            nights: quote.nights,
            adults: adults ?? 1,
            children: children ?? 0,
            roomRate: rate !== undefined ? rate : undefined,
            roomSubtotal: quote.baseRoomTariff,
            bookingAmount: quote.bill.netSubtotal,
            totalPayable: total,
            totalAmount: total,
            gstRate: quote.isWithoutGst ? 0 : quote.resolvedSettings.roomGstRate,
            gstAmount: quote.bill.totalTax,
            isWithoutGst: quote.isWithoutGst,
            gstInvoice: !quote.isWithoutGst,
            roomRateIncludesGst: quote.gstMode === 'including_gst',
            advanceAmount: paid,
            amountPaid: paid,
            dueAmount: Math.max(0, Math.round((total - paid) * 100) / 100),
            advancePaymentMethod: paid > 0 ? str(raw.advancePaymentMode) || 'Cash' : undefined,
            paymentStatus: paid <= 0 ? 'Unpaid' : paid >= total - 0.5 ? 'Fully Paid' : 'Partially Paid',
            bookingSource: source,
            status: 'Confirmed',
            isCheckedIn: false,
            specialRequests: str(raw.notes),
            notes: `Imported from Excel by ${params.actorName}`,
            bookingDate: getTodayIst(),
            importedAt: ctx.nowIso,
            importedBy: params.actorName,
          },
          null,
          ctx.nowIso,
          params.actorName
        );
        newRecords.push(record);
        taken.push({ room: roomNumber, in: checkInDate, out: checkOutDate, what: `row ${rowNo} of this sheet` });
        results.push({ row: rowNo, ok: true, errors: [], bookingId: params.dryRun ? undefined : id, guestName, roomNumber, checkInDate, checkOutDate, nights: quote.nights, total });
      });

      const okCount = results.filter((r) => r.ok).length;
      const summary = { total: results.length, ok: okCount, failed: results.length - okCount };
      if (params.dryRun || okCount === 0) {
        return { abortPersist: true, result: { status: 200, body: { success: true, dryRun: params.dryRun, summary, results } } };
      }
      stateData.bookings = [...bookings, ...newRecords];
      stateData.auditLogs = [
        {
          id: deps.generateAuditId('AUD'),
          hotelId: hid,
          timestamp: ctx.nowIso,
          action: 'Reservations Imported from Excel',
          performedBy: params.actorName,
          actorName: params.actorName,
          actorRole: params.actorRole,
          module: 'Reservations',
          details: `${okCount} reservation(s) imported (${newRecords.map((r) => `${r.id} Room ${r.roomNumber} ${r.checkInDate}→${r.checkOutDate}`).slice(0, 30).join(', ')}${newRecords.length > 30 ? ', …' : ''}). ${summary.failed} row(s) skipped with errors.`,
        },
        ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : []),
      ];
      return { result: { status: 200, body: { success: true, dryRun: false, summary, results } } };
    },
  });
  return committed.result;
}
