import { r2 } from '@directstay/shared/billing/billCalculator';
import {
  evaluateAndBuildInvoice,
  deduplicateInvoicesByBooking,
} from '@directstay/shared/billing/invoiceConditions';
import {
  InvoiceNumberSeries,
  normalizeInvoiceNumberingSettings,
} from '@directstay/shared/billing/invoiceNumbering';
import { validateBookingOrCheckinRecord } from '@directstay/shared/validation/idValidation';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  computeAuthoritativeBookingPricing,
  resolveAuthoritativeBillSettings,
  resolveHotelRecord,
} from '../billing/billing.service';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import { buildLedgerDocsFromStayPayments, upsertPaymentLedgerEntries } from '../payments/payments.service';
import { offloadAndPersist } from '../media/media.repository';
import { describeRoomConflicts, findRoomConflicts, stayIdentityKeys } from './roomConflicts';
import { roomNumbersOf } from '../website/website.availability';
import {
  AnyRec,
  OpHttpResult,
  ServerCallerCtx,
  StayOperationDeps,
  deriveMethodSummary,
  n,
  normRoomList,
  withIdempotency,
} from './stays.repository';

export async function executeAuthoritativeCheckIn(
  deps: StayOperationDeps,
  params: {
    hotelId: string;
    caller: ServerCallerCtx;
    payload: AnyRec;
    idempotencyKey?: string;
    expectedRevision?: number | null;
  }
) {
  const { hotelId, caller, payload } = params;
  const ciInput = payload.checkin || payload;
  const guestName = String(ciInput?.guestName || '').trim();
  const mobile = String(ciInput?.mobile || '').trim();
  if (!guestName || !mobile) {
    return { status: 400, body: { success: false, error: 'Guest name and mobile are required.' } };
  }
  const idCheck = validateBookingOrCheckinRecord(ciInput, null);
  if (!idCheck.valid) {
    return { status: 400, body: { success: false, error: idCheck.error || 'Invalid Guest ID proof or Corporate GSTIN.' } };
  }

  const exec = await withIdempotency(
    deps,
    hotelId,
    'checkin_create',
    params.idempotencyKey,
    async () => {
      const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
        db: deps.db,
        rawDb: deps.rawDb,
        mongoClient: deps.mongoClient,
        isSandbox: deps.isSandbox,
        withLock: deps.withLock,
        expectedRevision: params.expectedRevision,
        changedKeys: new Set([
          'checkins',
          'bookings',
          'rooms',
          'invoices',
          'waterBottles',
          'inventoryProducts',
          'inventoryStockMovements',
          'auditLogs',
          'notifications',
        ]),
        syncMemState: deps.syncMemState,
        syncDomains: deps.syncDomains,
        mutate: async (stateData, ctx) => {
          const hotel = resolveHotelRecord(stateData, hotelId);
          const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
          const checkinsList: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
          const roomsList: AnyRec[] = Array.isArray(stateData.rooms) ? stateData.rooms : [];
          const invoicesList: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
          const billSettings = resolveAuthoritativeBillSettings(hotel, stateData, hotelId);

          const pricing = computeAuthoritativeBookingPricing({
            stateData,
            hotelId,
            allowExplicitZeroOrOverride: true,
            payload: {
              ...ciInput,
              ...payload,
              checkInDate: ciInput.checkInDate || payload.checkInDate || getTodayIst(),
              checkOutDate: ciInput.checkOutDate || payload.checkOutDate,
              gstMode:
                payload.gstMode ||
                (ciInput.isNc || ciInput.isWithoutGst ? 'non_gst' : ciInput.roomRateIncludesGst ? 'including_gst' : undefined),
            },
          });

          const targetId = String(ciInput.id || payload.bookingId || `CI-${Date.now()}`);
          const prevCi = checkinsList.find((c) => c && String(c.id) === targetId);
          const linkedBkg = bookingsList.find(
            (b) => b && (String(b.id) === String(ciInput.bookingId || targetId))
          );

          let grcNumber = String(ciInput.grcNumber || prevCi?.grcNumber || '').trim();
          if (!grcNumber) {
            const alloc = await deps.allocateGrc(deps.db, {
              hotelId,
              prefix: billSettings.grcPrefix,
              // Honour the hotel's "Next GRC #" (e.g. a hotel continuing its old software's series).
              minSeq: Math.max(
                1,
                Number(hotel?.nextGrcSequence) || 0,
                Number(billSettings.nextGrcSequence) || 0
              ),
              checkinId: targetId,
              bookingId: linkedBkg?.id || null,
            });
            grcNumber = alloc.grcNumber;
          }

          const bill = pricing.bill;
          const roomNums = normRoomList(ciInput.bookedRooms?.map((br: AnyRec) => br.roomNumber) || ciInput.roomNumber || payload.roomNumber);
          const primaryRoom = roomNums[0] || String(ciInput.roomNumber || '');

          // One room, one stay: refuse to put this guest into a room another guest holds on these dates.
          const conflicts = findRoomConflicts({
            state: stateData,
            hotelId,
            rooms: roomNums.length ? roomNums : [primaryRoom],
            checkIn: String(ciInput.checkInDate || payload.checkInDate || getTodayIst()).slice(0, 10),
            checkOut: String(ciInput.checkOutDate || payload.checkOutDate || '').slice(0, 10),
            todayIso: getTodayIst(),
            excludeIds: [
              targetId,
              ...stayIdentityKeys(ciInput),
              ...stayIdentityKeys(payload.booking),
              ...stayIdentityKeys(prevCi),
              ...stayIdentityKeys(linkedBkg),
              String(payload.bookingId || ''),
            ],
            excludeGroupIds: [ciInput.groupBookingId, payload.booking?.groupBookingId, linkedBkg?.groupBookingId, prevCi?.groupBookingId],
          });
          if (conflicts.length) {
            return {
              abortPersist: true,
              result: {
                status: 409,
                body: {
                  success: false,
                  code: 'ROOM_ALREADY_TAKEN',
                  error: describeRoomConflicts(conflicts),
                  conflicts,
                },
              },
            };
          }
          const roomRateScalar =
            pricing.isNc
              ? 0
              : r2(pricing.baseRoomTariff / Math.max(1, pricing.nights * Math.max(1, roomNums.length)));

          const nextPayments = bill.paymentItems.map((p) => ({
            id: p.id,
            amount: p.amount,
            paymentMethod: p.method,
            paymentType: String(p.note || '').toLowerCase().includes('advance') ? 'Advance Deposit' : 'Partial Payment',
            dateTime: p.date || String(ciInput.checkInDate || getTodayIst()).slice(0, 10),
            referenceNo: p.reference,
            notes: p.note,
          }));

          const cashPaid = r2(nextPayments.filter((p) => String(p.paymentMethod).toLowerCase() === 'cash').reduce((s, p) => s + p.amount, 0));
          const onlinePaid = r2(nextPayments.filter((p) => String(p.paymentMethod).toLowerCase() !== 'cash').reduce((s, p) => s + p.amount, 0));

          const checkinRecord = stampEntityVersion(
            {
              ...ciInput,
              id: targetId,
              hotelId,
              bookingId: linkedBkg?.id || ciInput.bookingId || targetId,
              grcNumber,
              guestName,
              mobile,
              roomNumber: roomNums.join(', ') || primaryRoom,
              checkInDate: String(ciInput.checkInDate || getTodayIst()).slice(0, 10),
              checkOutDate: String(ciInput.checkOutDate || ciInput.checkInDate || getTodayIst()).slice(0, 10),
              nights: pricing.nights,
              roomRate: roomRateScalar,
              baseAmount: bill.subtotal,
              discount: bill.discount,
              discountAmount: bill.discount,
              gstRate: pricing.isWithoutGst ? 0 : pricing.resolvedSettings.roomGstRate,
              gstAmount: bill.totalTax,
              isWithoutGst: pricing.isWithoutGst,
              roomRateIncludesGst: pricing.gstMode === 'including_gst',
              isNc: pricing.isNc,
              extraPersonChargeApplied: pricing.extraPersonTotal,
              // Keep the early check-in fee this check-in charged, so the check-out bill includes it too.
              earlyCheckInCharge: pricing.earlyCheckInFee,
              advanceAmount: bill.receipts,
              cashAmountPaid: cashPaid,
              onlineAmountPaid: onlinePaid,
              payments: nextPayments,
              paymentMethod: deriveMethodSummary(bill.paymentItems, String(ciInput.paymentMethod || 'Cash')),
              totalAmount: bill.grandTotal,
              pendingAmount: bill.balance,
              status: 'Active',
              isCheckedIn: true,
              isCheckedOut: false,
            },
            prevCi,
            ctx.nowIso,
            caller.username || caller.role || 'Front Desk'
          );

          stateData.checkins = prevCi
            ? checkinsList.map((c) => (c && c.id === targetId ? checkinRecord : c))
            : [checkinRecord, ...checkinsList];

          // The booking's room lists must follow the rooms this check-in puts the guest in. The room rack and
          // the bill read roomNumber, roomNumbers and bookedRooms together: a list left on the old room (guest
          // re-checked-in into another room, or given a different room than reserved) showed them in both rooms.
          const stayRooms = roomNums.length ? roomNums : [primaryRoom].filter(Boolean);
          const prevStayRooms = prevCi ? roomNumbersOf(prevCi) : [];
          const bookingRoomFields = (bk: AnyRec): AnyRec => {
            if (stayRooms.length === 0) return {};
            const had = roomNumbersOf(bk).filter((r) => r !== 'UNASSIGNED');
            let next: string[] | null = null;
            if (had.length <= stayRooms.length) next = stayRooms;
            else if (prevStayRooms.length === stayRooms.length) {
              // Part of a bigger booking: swap only the rooms this stay moved out of.
              next = Array.from(new Set(had.map((r) => { const i = prevStayRooms.indexOf(r); return i >= 0 ? stayRooms[i] : r; })));
            }
            if (!next) return {};
            const fields: AnyRec = { roomNumbers: next };
            if (Array.isArray(bk.bookedRooms) && bk.bookedRooms.length > 0) {
              const keep = new Set(bk.bookedRooms.map((br: AnyRec) => String(br?.roomNumber || '').trim()).filter((r: string) => next!.includes(r)));
              const free = next.filter((r) => !keep.has(r));
              const moved = bk.bookedRooms
                .map((br: AnyRec) => {
                  const rn = String(br?.roomNumber || '').trim();
                  if (next!.includes(rn)) return br;
                  const to = free.shift();
                  if (!to) return null;
                  const roomObj = roomsList.find((r) => r && String(r.number).trim() === to);
                  return { ...br, roomNumber: to, ...(roomObj?.category ? { category: roomObj.category, roomType: roomObj.category } : {}) };
                })
                .filter(Boolean);
              for (const to of free) {
                const ciRoom = (Array.isArray(checkinRecord.bookedRooms) ? checkinRecord.bookedRooms : []).find((br: AnyRec) => String(br?.roomNumber || '').trim() === to);
                if (ciRoom) moved.push({ ...ciRoom });
              }
              fields.bookedRooms = moved;
            }
            return fields;
          };

          let updatedBooking: AnyRec | null = null;
          if (linkedBkg) {
            updatedBooking = stampEntityVersion(
              {
                ...linkedBkg,
                guestName,
                mobile,
                roomNumber: checkinRecord.roomNumber,
                ...bookingRoomFields(linkedBkg),
                checkInDate: checkinRecord.checkInDate,
                checkOutDate: checkinRecord.checkOutDate,
                nights: pricing.nights,
                hasExtraBed: Boolean(checkinRecord.hasExtraBed),
                extraBedCount: checkinRecord.extraBedCount,
                extraBedRate: checkinRecord.extraBedRate,
                hasExtraPerson: Boolean(checkinRecord.hasExtraPerson || pricing.extraPersonTotal > 0),
                extraPersonCount: checkinRecord.extraPersonCount,
                extraPersonRate: checkinRecord.extraPersonRate,
                extraPersonChargeApplied: pricing.extraPersonTotal,
                earlyCheckInCharge: pricing.earlyCheckInFee,
                roomSubtotal: pricing.baseRoomTariff,
                bookingAmount: bill.netSubtotal,
                totalPayable: bill.grandTotal,
                discountAmount: bill.discount,
                gstRate: checkinRecord.gstRate,
                gstAmount: bill.totalTax,
                isWithoutGst: pricing.isWithoutGst,
                gstInvoice: !pricing.isWithoutGst,
                roomRateIncludesGst: checkinRecord.roomRateIncludesGst,
                isNc: pricing.isNc,
                advanceAmount: bill.receipts,
                amountPaid: bill.receipts,
                dueAmount: bill.balance,
                status: 'Checked In',
                isCheckedIn: true,
                payments: nextPayments,
                paymentStatus: bill.balance <= 0 && bill.grandTotal > 0 ? 'Fully Paid' : bill.receipts > 0 ? 'Partially Paid' : 'Unpaid',
              },
              linkedBkg,
              ctx.nowIso,
              caller.username || 'Front Desk'
            );
            stateData.bookings = bookingsList.map((b) => (b && b.id === linkedBkg.id ? updatedBooking! : b));
          } else if (payload.booking && typeof payload.booking === 'object') {
            updatedBooking = stampEntityVersion(
              {
                ...payload.booking,
                id: String(payload.booking.id || targetId),
                hotelId,
                grcNumber,
                guestName,
                mobile,
                roomNumber: checkinRecord.roomNumber,
                ...bookingRoomFields(payload.booking),
                checkInDate: checkinRecord.checkInDate,
                checkOutDate: checkinRecord.checkOutDate,
                nights: pricing.nights,
                hasExtraBed: Boolean(checkinRecord.hasExtraBed),
                extraBedCount: checkinRecord.extraBedCount,
                extraBedRate: checkinRecord.extraBedRate,
                hasExtraPerson: Boolean(checkinRecord.hasExtraPerson || pricing.extraPersonTotal > 0),
                extraPersonCount: checkinRecord.extraPersonCount,
                extraPersonRate: checkinRecord.extraPersonRate,
                extraPersonChargeApplied: pricing.extraPersonTotal,
                earlyCheckInCharge: pricing.earlyCheckInFee,
                roomSubtotal: pricing.baseRoomTariff,
                bookingAmount: bill.netSubtotal,
                totalPayable: bill.grandTotal,
                discountAmount: bill.discount,
                gstRate: checkinRecord.gstRate,
                gstAmount: bill.totalTax,
                isWithoutGst: pricing.isWithoutGst,
                gstInvoice: !pricing.isWithoutGst,
                roomRateIncludesGst: checkinRecord.roomRateIncludesGst,
                isNc: pricing.isNc,
                advanceAmount: bill.receipts,
                amountPaid: bill.receipts,
                dueAmount: bill.balance,
                status: payload.booking.status || 'Confirmed',
                isCheckedIn: true,
                payments: nextPayments,
                paymentStatus: bill.balance <= 0 && bill.grandTotal > 0 ? 'Fully Paid' : bill.receipts > 0 ? 'Partially Paid' : 'Unpaid',
              },
              null,
              ctx.nowIso,
              caller.username || 'Front Desk'
            );
            stateData.bookings = [updatedBooking, ...bookingsList.filter((b) => b && b.id !== updatedBooking!.id)];
          }

          if (roomNums.length > 0) {
            // Rooms this guest moved out of (re-check-in into another room) are free again, unless another
            // in-house guest is in them.
            const stillHeld = (room: string) =>
              (Array.isArray(stateData.checkins) ? stateData.checkins : checkinsList).some(
                (c: AnyRec) =>
                  c &&
                  String(c.id) !== targetId &&
                  (c.hotelId || hotelId) === hotelId &&
                  !c.checkedOutDateTime &&
                  !/out|cancel|depart|no-show/i.test(String(c.status || '')) &&
                  roomNumbersOf(c).includes(room)
              );
            const vacated = prevCi && !prevCi.checkedOutDateTime ? prevStayRooms.filter((r) => !roomNums.includes(r) && !stillHeld(r)) : [];
            stateData.rooms = roomsList.map((r) => {
              if (!r || (r.hotelId || 'hotel-1') !== hotelId) return r;
              const num = String(r.number).trim();
              if (roomNums.includes(num)) return { ...r, status: 'Occupied', currentGuest: guestName };
              if (vacated.includes(num)) return { ...r, status: 'Available', currentGuest: '' };
              return r;
            });
          }

          const waterBefore: AnyRec[] = Array.isArray(stateData.waterBottles) ? stateData.waterBottles : [];
          const inventoryBefore: AnyRec[] = Array.isArray(stateData.inventoryProducts) ? stateData.inventoryProducts : [];
          const movementBefore: AnyRec[] = Array.isArray(stateData.inventoryStockMovements) ? stateData.inventoryStockMovements : [];

          // Optional Water inventory stock deduction + WaterBottle & StockMovement records
          if (payload.waterProductId && n(payload.waterDeductQty) > 0 && Array.isArray(stateData.inventoryProducts)) {
            const qty = Math.max(0, n(payload.waterDeductQty));
            stateData.inventoryProducts = stateData.inventoryProducts.map((p: AnyRec) => {
              if (!p || String(p.id) !== String(payload.waterProductId)) return p;
              const nextStock = Math.max(0, r2(n(p.currentStock) - qty));
              return { ...p, currentStock: nextStock, status: nextStock <= 0 ? 'Out of Stock' : p.status, lastRestockedDate: getTodayIst() };
            });
          }
          if (Array.isArray(payload.waterBottleRecords) && payload.waterBottleRecords.length > 0) {
            const existingWb: AnyRec[] = Array.isArray(stateData.waterBottles) ? stateData.waterBottles : [];
            const wbIds = new Set(payload.waterBottleRecords.map((w: AnyRec) => String(w?.id || '')));
            stateData.waterBottles = [
              ...payload.waterBottleRecords.map((w: AnyRec) => ({ ...w, hotelId })),
              ...existingWb.filter((w) => w && !wbIds.has(String(w.id))),
            ];
          }
          if (Array.isArray(payload.inventoryMovements) && payload.inventoryMovements.length > 0) {
            const existingMv: AnyRec[] = Array.isArray(stateData.inventoryStockMovements) ? stateData.inventoryStockMovements : [];
            const mvIds = new Set(payload.inventoryMovements.map((m: AnyRec) => String(m?.id || '')));
            stateData.inventoryStockMovements = [
              ...payload.inventoryMovements.map((m: AnyRec) => ({ ...m, hotelId })),
              ...existingMv.filter((m) => m && !mvIds.has(String(m.id))),
            ];
          }

          let generatedInvoice: AnyRec | null = null;
          if (payload.generateCheckinInvoice !== false) {
            const evalRes = evaluateAndBuildInvoice({
              hotelId,
              hotelSettings: hotel,
              conditions: hotel?.invoiceConditions,
              booking: updatedBooking as any,
              checkin: checkinRecord as any,
              rooms: roomsList.filter((r) => r && (r.hotelId || 'hotel-1') === hotelId) as any,
              existingInvoices: invoicesList.filter((i) => i && (i.hotelId || 'hotel-1') === hotelId) as any,
              generationMethod: 'automatic',
              triggerContext: 'checkin',
            });
            if (evalRes.allowed && evalRes.invoice && !evalRes.duplicatePrevented) {
              let invRec: AnyRec = evalRes.invoice;
              if (invRec.isFinalInvoice || invRec.invoiceStatus === 'Finalized') {
                const series: InvoiceNumberSeries = invRec.isWithoutGst ? 'NON_GST' : 'GST';
                const alloc = await deps.allocateInvoiceNumber(deps.db, {
                  hotelId,
                  series,
                  settings: normalizeInvoiceNumberingSettings(hotel),
                  existingInvoices: invoicesList.filter((i) => i && (i.hotelId || 'hotel-1') === hotelId) as any,
                  invoiceId: invRec.id,
                  bookingId: updatedBooking?.id || checkinRecord.id,
                  allocatedBy: caller.username || caller.role || 'Front Desk',
                });
                invRec = {
                  ...invRec,
                  invoiceNumber: alloc.invoiceNumber,
                  invoiceSeries: alloc.series,
                  financialYear: alloc.financialYear,
                };
              } else {
                // Provisional check-in proforma must NOT consume official GST/BOS invoice numbers before finalization
                invRec = {
                  ...invRec,
                  invoiceNumber: `FOLIO/${updatedBooking?.id || checkinRecord.id}`,
                  invoiceStatus: 'Generated',
                  isFinalInvoice: false,
                };
              }
              generatedInvoice = stampEntityVersion(invRec, null, ctx.nowIso, caller.username || 'Front Desk');
              // Dedupe only against this stay's own invoices. Legacy duplicates of OTHER bookings are left alone so
              // the common case stays a pure prepend (tiny $push to Atlas instead of re-uploading every invoice).
              const genStayKey = String((generatedInvoice as any).bookingId || (generatedInvoice as any).checkInId || '');
              const genHotelKey = String((generatedInvoice as any).hotelId || hotelId);
              const isSameStay = (inv: any) =>
                Boolean(genStayKey) &&
                inv &&
                String(inv.hotelId || 'hotel-1') === genHotelKey &&
                String(inv.bookingId || inv.checkInId || '') === genStayKey;
              const sameStayInvoices = invoicesList.filter(isSameStay);
              stateData.invoices =
                sameStayInvoices.length === 0
                  ? [generatedInvoice, ...invoicesList]
                  : [
                      ...deduplicateInvoicesByBooking([generatedInvoice as any, ...(sameStayInvoices as any)]),
                      ...invoicesList.filter((inv) => !isSameStay(inv)),
                    ];
            }
          }

          const stayKeyForLedger = String(updatedBooking?.id || checkinRecord.id);
          const ledgerDocs = buildLedgerDocsFromStayPayments({
            hotelId,
            stayKey: stayKeyForLedger,
            bookingId: updatedBooking?.id,
            checkinId: checkinRecord.id,
            defaultEntryType: 'advance',
            recordedBy: caller.username || caller.role || 'Front Desk',
            nowIso: ctx.nowIso,
            payments: nextPayments,
          });
          await upsertPaymentLedgerEntries(deps.db, ledgerDocs);

          const auditEntry = {
            id: deps.generateAuditId('AUD-CI'),
            hotelId,
            timestamp: ctx.nowIso,
            dateTime: ctx.nowIso,
            action: 'Guest Checked In',
            performedBy: `${caller.username || caller.role || 'Staff'} (${caller.role || 'Staff'})`,
            actorRole: caller.role || 'Staff',
            details: `Checked in ${guestName} (Room ${checkinRecord.roomNumber}, GRC ${grcNumber}). Grand Total: ₹${bill.grandTotal}, Paid: ₹${bill.receipts}, Pending: ₹${bill.balance}.`,
          };
          stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

          const changedForHotel = (before: AnyRec[], after: AnyRec[]) => {
            const prevById = new Map<string, AnyRec>();
            for (const item of before || []) {
              if (item?.id != null) prevById.set(String(item.id), item);
            }
            return (after || []).filter((item) => {
              if (!item?.id || (item.hotelId || 'hotel-1') !== hotelId) return false;
              const prev = prevById.get(String(item.id));
              if (!prev) return true;
              return (
                prev.updatedAt !== item.updatedAt ||
                prev._version !== item._version ||
                prev.status !== item.status ||
                prev.currentGuest !== item.currentGuest ||
                prev.currentStock !== item.currentStock ||
                prev.pendingAmount !== item.pendingAmount ||
                prev.invoiceNumber !== item.invoiceNumber
              );
            });
          };

          return {
            result: {
              status: 200,
              body: {
                success: true,
                mergeMode: 'upsert',
                stateRevision: ctx.revision,
                bill,
                checkin: checkinRecord,
                booking: updatedBooking,
                invoice: generatedInvoice,
                checkins: changedForHotel(checkinsList, stateData.checkins as AnyRec[]),
                bookings: changedForHotel(bookingsList, stateData.bookings as AnyRec[]),
                rooms: changedForHotel(roomsList, stateData.rooms as AnyRec[]),
                invoices: changedForHotel(invoicesList, stateData.invoices as AnyRec[]),
                waterBottles: changedForHotel(waterBefore, (stateData.waterBottles as AnyRec[]) || []),
                inventoryProducts: changedForHotel(inventoryBefore, (stateData.inventoryProducts as AnyRec[]) || []),
                inventoryStockMovements: changedForHotel(movementBefore, (stateData.inventoryStockMovements as AnyRec[]) || []),
                auditLogs: [auditEntry],
              },
            },
          };
        },
      });
      const body = committed.result?.body;
      if (body && typeof body === 'object') {
        const [offloadedCheckin, offloadedCheckins] = await Promise.all([
          body.checkin ? offloadAndPersist(deps.db, body.checkin) : Promise.resolve(null),
          Array.isArray(body.checkins) ? offloadAndPersist(deps.db, body.checkins) : Promise.resolve(null),
        ]);
        if (offloadedCheckin) body.checkin = offloadedCheckin.value;
        if (offloadedCheckins) body.checkins = offloadedCheckins.value;
      }
      return committed.result;
    }
  );

  return exec.payload;
}

/**
 * Authoritative POS Order Create/Update (`POST /api/pos/orders`) with DB price/GST verification,
 * item + % discount preservation, packagingCharge, and Room-Charge folio rebuild.
 */
