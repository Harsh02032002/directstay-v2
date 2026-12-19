import { r2 } from '@directstay/shared/billing/billCalculator';
import {
  buildInvoiceRecord,
  isActiveInvoice,
} from '@directstay/shared/billing/stayBilling';
import { applyBillableNightsOverride, billableNightsOverrideOf, stayNights } from '@directstay/shared/billing/folioCollector';
import { deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import {
  InvoiceNumberSeries,
  normalizeInvoiceNumberingSettings,
} from '@directstay/shared/billing/invoiceNumbering';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { getIstDateParts, getTodayIst } from '@directstay/shared/dates/reportingDates';
import { resolveHotelRecord } from '../billing/billing.service';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import { buildLedgerDocsFromStayPayments, upsertPaymentLedgerEntries } from '../payments/payments.service';
import {
  AnyRec,
  OpHttpResult,
  ServerCallerCtx,
  StayOperationDeps,
  diffChangedHotelItems,
  isValidIsoYmd,
  withIdempotency,
} from './stays.repository';
import { prepareCheckoutRevisionCalculation } from './stays.checkoutRevise.helpers';

export async function executeAuthoritativeCheckoutRevise(
  deps: StayOperationDeps,
  params: {
    hotelId: string;
    stayId: string;
    caller: ServerCallerCtx;
    payload: AnyRec;
    idempotencyKey?: string;
    expectedRevision?: number | null;
  }
): Promise<OpHttpResult> {
  const { hotelId, caller, payload } = params;
  const stayId = String(params.stayId || payload.checkinId || payload.bookingId || '').trim();
  if (!stayId) {
    return { status: 400, body: { success: false, error: 'stayId, checkinId, or bookingId is required to revise checkout.' } };
  }

  const checkInYmd = payload.checkInDate ? String(payload.checkInDate).slice(0, 10) : '';
  const checkOutYmd = payload.checkOutDate ? String(payload.checkOutDate).slice(0, 10) : '';
  if ((checkInYmd && !isValidIsoYmd(checkInYmd)) || (checkOutYmd && !isValidIsoYmd(checkOutYmd))) {
    return { status: 400, body: { success: false, error: 'Valid YYYY-MM-DD Check-In and Check-Out dates are required.' } };
  }
  if (checkInYmd && checkOutYmd && checkOutYmd < checkInYmd) {
    return { status: 400, body: { success: false, error: 'Check-Out date cannot be before Check-In date.' } };
  }

  // Optional times from the Edit Check-Out form ("HH:mm", 24h, IST).
  const parseHhmm = (v: unknown): string | null => {
    if (v === undefined || v === null || String(v).trim() === '') return '';
    const m = String(v).trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    return m ? `${m[1]}:${m[2]}` : null;
  };
  const editInTime = parseHhmm(payload.checkInTime);
  const editOutTime = parseHhmm(payload.checkOutTime);
  if (editInTime === null || editOutTime === null) {
    return { status: 400, body: { success: false, error: 'Check-In and Check-Out time must be like 14:30.' } };
  }
  if (checkInYmd && checkInYmd === checkOutYmd && editInTime && editOutTime && editOutTime < editInTime) {
    return { status: 400, body: { success: false, error: 'Check-Out time cannot be before Check-In time on the same day.' } };
  }
  const to12h = (hhmm: string): string => {
    const [h, m] = hhmm.split(':').map(Number);
    return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  };
  const editArrivalTime = editInTime ? to12h(editInTime) : '';
  const editDepartureTime = editOutTime ? to12h(editOutTime) : '';

  const effectiveIdemKey =
    params.idempotencyKey ||
    `revise:${stayId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

  const exec = await withIdempotency(
    deps,
    hotelId,
    'checkout_revise',
    effectiveIdemKey,
    async () => {
      const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
        db: deps.db,
        rawDb: deps.rawDb,
        mongoClient: deps.mongoClient,
        isSandbox: deps.isSandbox,
        withLock: deps.withLock,
        expectedRevision: payload.expectedCheckoutEntities === undefined ? params.expectedRevision : undefined,
        changedKeys: new Set(['invoices', 'checkins', 'bookings', 'auditLogs']),
        syncMemState: deps.syncMemState,
        syncDomains: deps.syncDomains,
        mutate: async (stateData, ctx) => {
          const hotel = resolveHotelRecord(stateData, hotelId);
          const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
          const checkinsList: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
          const invoicesList: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
          const roomsList: AnyRec[] = Array.isArray(stateData.rooms) ? stateData.rooms : [];
          const posList: AnyRec[] = Array.isArray(stateData.posOrders) ? stateData.posOrders : [];
          const waterList: AnyRec[] = Array.isArray(stateData.waterBottles) ? stateData.waterBottles : [];
          const laundryList: AnyRec[] = Array.isArray(stateData.laundryOrders) ? stateData.laundryOrders : [];

          const hotelInvoices = invoicesList.filter((i) => i && (i.hotelId || 'hotel-1') === hotelId);
          const hotelRooms = roomsList.filter((r) => r && (r.hotelId || 'hotel-1') === hotelId);
          const hotelPos = posList.filter((o) => o && (o.hotelId || 'hotel-1') === hotelId);
          const hotelWater = waterList.filter((w) => w && (w.hotelId || 'hotel-1') === hotelId);
          const hotelLaundry = laundryList.filter((l) => l && (l.hotelId || 'hotel-1') === hotelId);

          const dbCheckin =
            checkinsList.find(
              (c) =>
                c &&
                (c.hotelId || 'hotel-1') === hotelId &&
                (c.id === stayId || c.bookingId === stayId || (payload.checkinId && c.id === payload.checkinId))
            ) || null;
          const bkgLookupId = String(payload.bookingId || dbCheckin?.bookingId || stayId);
          const dbBooking =
            bookingsList.find(
              (b) => b && (b.hotelId || 'hotel-1') === hotelId && (b.id === bkgLookupId || b.id === stayId)
            ) || null;

          if (!dbCheckin && !dbBooking) {
            return {
              abortPersist: true,
              result: { status: 404, body: { success: false, error: 'Target checked-out stay not found.' } },
            };
          }

          const stayKeySet = new Set(
            [dbCheckin?.id, dbCheckin?.bookingId, dbBooking?.id, stayId].filter(Boolean).map(String)
          );
          const prevActivePrimaries = hotelInvoices.filter(
            (inv) =>
              inv &&
              !inv.isSeparateInvoice &&
              !String(inv.id || '').startsWith('FOLIO-') &&
              isActiveInvoice(inv) &&
              (stayKeySet.has(String(inv.bookingId || '')) || stayKeySet.has(String(inv.checkInId || '')))
          );
          const prevPrimaryInv = prevActivePrimaries[0] || null;
          if (payload.expectedCheckoutEntities !== undefined) {
            const expected = payload.expectedCheckoutEntities;
            const same = (stamp: AnyRec, entity: AnyRec | null) => Boolean(
              stamp && entity && stamp.id === entity.id &&
              stamp.version === Number(entity._version ?? 0) &&
              stamp.updatedAt === String(entity.updatedAt ?? '')
            );
            if (!same(expected?.checkin, dbCheckin) ||
                (expected.booking !== undefined && !same(expected.booking, dbBooking)) ||
                (expected.invoice !== undefined && !same(expected.invoice, prevPrimaryInv))) {
              return {
                abortPersist: true,
                result: {
                  status: 409,
                  body: {
                    success: false,
                    conflict: true,
                    latestRevision: ctx.revision - 1,
                    error: 'This stay or invoice changed. Close the editor and reopen the latest checkout before saving.',
                  },
                },
              };
            }
          }
          const settledFood = getSettledFoodInvoiceSummaryForStay(hotelInvoices, Array.from(stayKeySet));

          const todayIst = getTodayIst();
          const finalCheckInDate = checkInYmd || String(dbCheckin?.checkInDate || dbBooking?.checkInDate || todayIst).slice(0, 10);
          const finalCheckOutDate =
            checkOutYmd || String(dbCheckin?.checkOutDate || dbCheckin?.checkedOutDateTime || dbBooking?.checkOutDate || todayIst).slice(0, 10);
          if (finalCheckOutDate < finalCheckInDate) {
            return {
              abortPersist: true,
              result: { status: 400, body: { success: false, error: 'Check-Out date cannot be before Check-In date.' } },
            };
          }

          applyBillableNightsOverride(payload.billableNightsOverride, dbCheckin, dbBooking);

          const prepared = prepareCheckoutRevisionCalculation({
            hotel,
            stateData,
            hotelId,
            stayId,
            payload,
            dbCheckin,
            dbBooking,
            prevPrimaryInv,
            settledFood,
            hotelRooms,
            hotelPos,
            hotelWater,
            hotelLaundry,
            finalCheckInDate,
            finalCheckOutDate,
          });
          if (prepared.abortResult || !prepared.data) {
            return { abortPersist: true, result: prepared.abortResult! };
          }
          const {
            editGstMode,
            isNc,
            resolvedGstRate,
            roomRateIncludesGst,
            roomNumPrimary,
            finalRoomRate,
            hasExtraBedVal,
            extraBedCountVal,
            extraBedRateVal,
            sanitizedExtraCharges,
            guestName,
            guestMobile,
            guestEmail,
            companyName,
            guestGstNumber,
            guestAddress,
            idType,
            idNumber,
            numGuests,
            extraBedPatch,
            extraPersonPatch,
            stayBill,
            normalizedPayments,
            finalBill,
            totalPaidNow,
            legalCheck,
          } = prepared.data;

          const numberingSettings = normalizeInvoiceNumberingSettings(hotel);
          const historicalInvDate = String(prevPrimaryInv?.dateCreated || finalCheckOutDate || todayIst).slice(0, 10);
          const allocDate = isValidIsoYmd(historicalInvDate)
            ? new Date(`${historicalInvDate}T12:00:00+05:30`)
            : new Date();
          const newInvId = `INV-REV-${stayId}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

          const alloc = await deps.allocateInvoiceNumber(deps.db, {
            hotelId,
            series: legalCheck.series,
            settings: numberingSettings,
            existingInvoices: hotelInvoices as any,
            invoiceId: newInvId,
            bookingId: dbBooking?.id || dbCheckin?.id || stayId,
            suffix: settledFood.hasSettledFoodInvoice ? undefined : undefined,
            exemptionReason: payload.exemptionReason,
            allocatedBy: caller.username || caller.role || 'Front Desk',
            date: allocDate,
          });

          // Keep the real checkout moment. Compare its IST date (a 00:00-05:30 IST checkout is the
          // previous day in UTC), and fall back to the stay invoice when the check-in lacks it.
          const prevCheckedOutRaw = String(
            dbCheckin?.checkedOutDateTime || (prevPrimaryInv as any)?.checkedOutDateTime || ''
          );
          const prevCheckedOutDate = prevCheckedOutRaw ? new Date(prevCheckedOutRaw) : null;
          const prevOutYmd =
            prevCheckedOutDate && !Number.isNaN(prevCheckedOutDate.getTime())
              ? /[zZ]|[+-]\d{2}:?\d{2}$/.test(prevCheckedOutRaw)
                ? getIstDateParts(prevCheckedOutDate).ymd
                : prevCheckedOutRaw.slice(0, 10)
              : '';
          const resolvedCheckedOutIso = editOutTime
            ? `${finalCheckOutDate}T${editOutTime}:00+05:30`
            : prevCheckedOutRaw && prevOutYmd === finalCheckOutDate
              ? prevCheckedOutRaw
              : `${finalCheckOutDate}T12:00:00`;

          const advSum = r2(
            normalizedPayments
              .filter((p) => p.paymentType === 'Advance Deposit')
              .reduce((s, p) => s + p.amount, 0)
          );
          const nonAdvCash = r2(
            normalizedPayments
              .filter((p) => p.paymentType !== 'Advance Deposit' && p.paymentMethod === 'Cash')
              .reduce((s, p) => s + p.amount, 0)
          );
          const nonAdvOnline = r2(
            normalizedPayments
              .filter((p) => p.paymentType !== 'Advance Deposit' && p.paymentMethod !== 'Cash')
              .reduce((s, p) => s + p.amount, 0)
          );

          const modeBuckets: Record<string, number> = {};
          normalizedPayments.forEach((p) => {
            modeBuckets[p.paymentMethod] = r2((modeBuckets[p.paymentMethod] || 0) + p.amount);
          });
          const modeKeys = Object.keys(modeBuckets);
          const summaryMethod =
            modeKeys.length > 1
              ? modeKeys.map((k) => `${k} ₹${modeBuckets[k]}`).join(' + ')
              : modeKeys[0] || String(dbCheckin?.paymentMethod || 'Cash');

          const nightsCount = billableNightsOverrideOf(dbCheckin, dbBooking) || stayNights(
            finalCheckInDate,
            finalCheckOutDate,
            undefined,
            String(editArrivalTime || dbCheckin?.arrivalTime || dbCheckin?.checkInTime || dbBooking?.checkInTime || '')
          );
          const roomNumsList =
            stayBill.folio.roomNumbers.length > 0 ? stayBill.folio.roomNumbers : [roomNumPrimary];
          const isRoomOnlyPostFood = Boolean(settledFood.hasSettledFoodInvoice && finalBill.legacy.foodCharges <= 0);
          const prevDatePreserveIn = String(prevPrimaryInv?.checkInDate || '').slice(0, 10) === finalCheckInDate;
          const prevDatePreserveOut = String(prevPrimaryInv?.checkOutDate || '').slice(0, 10) === finalCheckOutDate;

          const builtRevised = buildInvoiceRecord({
            id: newInvId,
            invoiceNumber: alloc.invoiceNumber,
            hotelId,
            bookingId: dbBooking?.id || dbCheckin?.id || stayId,
            checkInId: dbCheckin?.id || stayId,
            guestName,
            guestMobile,
            guestAddress,
            companyName,
            guestGstNumber,
            roomNumbers: roomNumsList,
            checkInDate: finalCheckInDate,
            checkOutDate: finalCheckOutDate,
            nights: nightsCount,
            bill: finalBill,
            paymentMethod: summaryMethod,
            invoiceScope: isRoomOnlyPostFood
              ? 'Only Booking'
              : finalBill.legacy.foodCharges > 0 || finalBill.legacy.otherCharges > 0
              ? 'Booking + Other Services'
              : 'Only Booking',
            dateCreated: historicalInvDate,
            invoiceStatus: 'Finalized',
            extra: {
              isFinalInvoice: true,
              isFoodRoomSplitSettled: isRoomOnlyPostFood,
              ...(isRoomOnlyPostFood ? { invoiceScope: 'room_only' } : {}),
              extraBedCount: hasExtraBedVal ? extraBedCountVal : 0,
              extraBedRate: extraBedRateVal || dbCheckin?.extraBedRate || 500,
              notes: prevPrimaryInv?.notes,
              guestEmail,
              billingAddress: guestAddress,
              extraCharges: sanitizedExtraCharges,
              revisedFromInvoiceNumber: prevPrimaryInv?.invoiceNumber || undefined,
              revisedFromInvoiceId: prevPrimaryInv?.id || undefined,
              revisedAt: ctx.nowIso,
              financialYear: alloc.financialYear,
              invoiceSeries: alloc.series,
              ...(prevDatePreserveIn && prevPrimaryInv?.arrivalTime ? { arrivalTime: prevPrimaryInv.arrivalTime } : {}),
              ...(prevDatePreserveOut && (prevPrimaryInv?.departureTime || prevPrimaryInv?.checkOutTime)
                ? {
                    departureTime: prevPrimaryInv.departureTime || prevPrimaryInv.checkOutTime,
                    checkOutTime: prevPrimaryInv.checkOutTime || prevPrimaryInv.departureTime,
                  }
                : {}),
              ...(editArrivalTime ? { arrivalTime: editArrivalTime } : {}),
              ...(editDepartureTime ? { departureTime: editDepartureTime, checkOutTime: editDepartureTime } : {}),
              checkedOutDateTime: resolvedCheckedOutIso,
            },
          });

          const revisedInvoice: AnyRec = stampEntityVersion<AnyRec>(
            {
              ...builtRevised,
              gstRate: editGstMode === 'non_gst' || isNc ? 0 : finalBill.headlineGstRate || resolvedGstRate,
              isWithoutGst: editGstMode === 'non_gst' || isNc || !finalBill.isGstInvoice,
              roomRateIncludesGst,
              invoiceType: !finalBill.isGstInvoice || editGstMode === 'non_gst' || isNc ? 'Bill of Supply' : 'Tax Invoice',
              extraCharges: sanitizedExtraCharges,
              paymentHistory: normalizedPayments.map((p) => ({
                id: p.id,
                amount: p.amount,
                paymentMethod: p.paymentMethod,
                date: p.date,
                notes: p.notes,
              })),
            },
            null,
            ctx.nowIso,
            caller.username || caller.role || 'Front Desk'
          );

          // Atomically supersede prior active primary invoice(s) & mark old numbers Superseded in registry
          const supersededIds = new Set(prevActivePrimaries.map((i) => String(i.id)));
          const draftFolioIds = new Set(
            hotelInvoices
              .filter(
                (i) =>
                  i &&
                  String(i.id || '').startsWith('FOLIO-') &&
                  (stayKeySet.has(String(i.bookingId || '')) || stayKeySet.has(String(i.checkInId || '')))
              )
              .map((i) => String(i.id))
          );

          for (const oldInv of prevActivePrimaries) {
            if (oldInv?.invoiceNumber) {
              const oldNumRaw = String(oldInv.invoiceNumber).trim();
              const oldNumUpper = oldNumRaw.toUpperCase();
              const oldSeries: InvoiceNumberSeries =
                oldInv.invoiceSeries === 'NON_GST' || oldInv.isWithoutGst ? 'NON_GST' : 'GST';
              await deps.db.collection('invoice_registry').updateOne(
                { hotelId, invoiceNumberUpper: oldNumUpper },
                {
                  $set: {
                    status: 'Superseded',
                    supersededByInvoiceId: revisedInvoice.id,
                    supersededByInvoiceNumber: revisedInvoice.invoiceNumber,
                    supersededAt: ctx.nowIso,
                    updatedAt: ctx.nowIso,
                  },
                  $setOnInsert: {
                    hotelId,
                    invoiceNumber: oldNumRaw,
                    invoiceNumberUpper: oldNumUpper,
                    series: oldSeries,
                    prefix: oldSeries === 'GST' ? numberingSettings.gstPrefix : numberingSettings.nonGstPrefix,
                    financialYear: oldInv.financialYear || alloc.financialYear,
                    invoiceId: oldInv.id || null,
                    bookingId: oldInv.bookingId || dbBooking?.id || null,
                    allocatedBy: 'LegacyHistoricalLock',
                    createdAt: oldInv.dateCreated || ctx.nowIso,
                  },
                },
                { upsert: true }
              ).catch(() => {});
            }
          }

          const mappedExisting = invoicesList
            .filter((inv) => inv && !draftFolioIds.has(String(inv.id)))
            .map((inv) =>
              supersededIds.has(String(inv.id))
                ? {
                    ...inv,
                    isSuperseded: true,
                    invoiceStatus: 'Superseded',
                    supersededByInvoiceId: revisedInvoice.id,
                    supersededByInvoiceNumber: revisedInvoice.invoiceNumber,
                    supersededAt: ctx.nowIso,
                  }
                : inv
            );
          stateData.invoices = deduplicateInvoicesByBooking([revisedInvoice as any, ...mappedExisting]);

          let updatedCheckin: AnyRec | null = null;
          if (dbCheckin) {
            updatedCheckin = stampEntityVersion(
              {
                ...dbCheckin,
                guestName,
                mobile: guestMobile,
                emailAddress: guestEmail,
                companyName,
                gstNumber: guestGstNumber,
                address: guestAddress,
                idType,
                idNumber,
                numberOfGuests: numGuests,
                adults: numGuests,
                checkInDate: finalCheckInDate,
                checkOutDate: finalCheckOutDate,
                nights: nightsCount,
                roomRate: finalRoomRate,
                ...(Array.isArray(dbCheckin.bookedRooms) && payload.roomRate !== undefined
                  ? {
                      bookedRooms: dbCheckin.bookedRooms.map((br: AnyRec, idx: number) =>
                        dbCheckin.bookedRooms.length === 1 || String(br?.roomNumber || '') === roomNumPrimary || idx === 0
                          ? { ...br, rate: finalRoomRate, roomRate: finalRoomRate }
                          : br
                      ),
                    }
                  : {}),
                roomRateIncludesGst,
                isWithoutGst: revisedInvoice.isWithoutGst,
                gstRate: revisedInvoice.gstRate,
                gstAmount: finalBill.totalTax,
                discount: finalBill.discount,
                discountAmount: finalBill.discount,
                extraCharges: sanitizedExtraCharges,
                ...extraBedPatch,
                ...extraPersonPatch,
                advanceAmount: advSum,
                cashAmountPaid: nonAdvCash,
                onlineAmountPaid: nonAdvOnline,
                payments: normalizedPayments,
                paymentMethod: modeKeys[0] || dbCheckin.paymentMethod || 'Cash',
                totalAmount: finalBill.grandTotal,
                pendingAmount: finalBill.balance,
                checkedOutDateTime: resolvedCheckedOutIso,
                checkedOutBy: dbCheckin.checkedOutBy || caller.username || 'Front Desk',
                ...(editArrivalTime ? { arrivalTime: editArrivalTime } : {}),
                ...(editDepartureTime ? { departureTime: editDepartureTime } : {}),
              },
              dbCheckin,
              ctx.nowIso,
              caller.username || 'Front Desk'
            );
            stateData.checkins = checkinsList.map((c) => (c && c.id === dbCheckin.id ? updatedCheckin! : c));
          }

          let updatedBooking: AnyRec | null = null;
          if (dbBooking) {
            updatedBooking = stampEntityVersion(
              {
                ...dbBooking,
                guestName,
                mobile: guestMobile,
                email: guestEmail || dbBooking.email,
                companyName,
                gstNumber: guestGstNumber,
                address: guestAddress || dbBooking.address,
                aadhaarNumber: idNumber || dbBooking.aadhaarNumber,
                adults: numGuests,
                checkInDate: finalCheckInDate,
                ...(editArrivalTime ? { checkInTime: editArrivalTime } : {}),
                ...(editDepartureTime ? { checkOutTime: editDepartureTime } : {}),
                checkOutDate: finalCheckOutDate,
                nights: nightsCount,
                roomRate: finalRoomRate,
                ...(Array.isArray(dbCheckin.bookedRooms) && payload.roomRate !== undefined
                  ? {
                      bookedRooms: dbCheckin.bookedRooms.map((br: AnyRec, idx: number) =>
                        dbCheckin.bookedRooms.length === 1 || String(br?.roomNumber || '') === roomNumPrimary || idx === 0
                          ? { ...br, rate: finalRoomRate, roomRate: finalRoomRate }
                          : br
                      ),
                    }
                  : {}),
                roomRateIncludesGst,
                isWithoutGst: revisedInvoice.isWithoutGst,
                gstInvoice: !revisedInvoice.isWithoutGst,
                gstRate: revisedInvoice.gstRate,
                taxRate: revisedInvoice.gstRate,
                gstAmount: finalBill.totalTax,
                taxAmount: finalBill.totalTax,
                ...extraBedPatch,
                ...extraPersonPatch,
                discount: finalBill.discount,
                discountAmount: finalBill.discount,
                bookingAmount: finalBill.netSubtotal,
                totalPayable: finalBill.grandTotal,
                totalAmount: finalBill.grandTotal,
                advanceAmount: advSum,
                amountPaid: totalPaidNow,
                dueAmount: finalBill.balance,
                isCheckedIn: false,
                isCompleted: true,
                isCheckedOut: true,
                status: 'CheckedOut',
                paymentStatus:
                  finalBill.balance <= 0 ? 'Paid' : totalPaidNow > 0 ? 'Partially Paid' : 'Unpaid',
                payments: normalizedPayments.map((p) => ({
                  id: p.id,
                  amount: p.amount,
                  method: p.paymentMethod,
                  paymentMethod: p.paymentMethod,
                  paymentType: p.paymentType,
                  date: p.date,
                  notes: p.notes,
                })),
              },
              dbBooking,
              ctx.nowIso,
              caller.username || 'Front Desk'
            );
            stateData.bookings = bookingsList.map((b) => (b && b.id === dbBooking.id ? updatedBooking! : b));
          }

          const revLedger = buildLedgerDocsFromStayPayments({
            hotelId,
            stayKey: String(dbBooking?.id || dbCheckin?.id || stayId),
            bookingId: dbBooking?.id,
            checkinId: dbCheckin?.id,
            invoiceId: revisedInvoice.id,
            invoiceNumber: revisedInvoice.invoiceNumber,
            defaultEntryType: 'settlement',
            recordedBy: caller.username || caller.role || 'Front Desk',
            nowIso: ctx.nowIso,
            payments: normalizedPayments,
          });
          await upsertPaymentLedgerEntries(deps.db, revLedger);

          const prevNumStr = prevPrimaryInv?.invoiceNumber ? ` (Superseded ${prevPrimaryInv.invoiceNumber})` : '';
          const auditEntry = {
            id: deps.generateAuditId('AUD-REV'),
            hotelId,
            timestamp: ctx.nowIso,
            dateTime: ctx.nowIso,
            action: 'Check-Out Revised (Authoritative)',
            performedBy: `${caller.username || caller.role || 'Staff'} (${caller.role || 'Staff'})`,
            details: `Revised Check-Out for ${guestName} (Room ${roomNumPrimary}). New Invoice: #${revisedInvoice.invoiceNumber}${prevNumStr}. Final Bill: ₹${finalBill.grandTotal}, Paid: ₹${totalPaidNow} (${summaryMethod}), Balance: ₹${finalBill.balance}.`,
          };
          stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

          return {
            result: {
              status: 200,
              body: {
                success: true,
                mergeMode: 'upsert',
                stateRevision: ctx.revision,
                bill: finalBill,
                invoice: revisedInvoice,
                supersededInvoiceNumbers: prevActivePrimaries.map((i) => i.invoiceNumber).filter(Boolean),
                checkin: updatedCheckin,
                booking: updatedBooking,
                invoices: diffChangedHotelItems(invoicesList, stateData.invoices as AnyRec[], hotelId),
                checkins: diffChangedHotelItems(checkinsList, stateData.checkins as AnyRec[], hotelId),
                bookings: diffChangedHotelItems(bookingsList, stateData.bookings as AnyRec[], hotelId),
                auditLogs: [auditEntry],
              },
            },
          };
        },
      });
      return committed.result;
    }
  );

  return exec.payload;
}

/**
 * Authoritative Invoice Center Reissue / Split / Combine (`POST /api/billing/invoices/:id/reissue`).
 * Handles BOTH `EditInvoiceModal` ('edit_reissue') and Hub `InvoicePreviewModal` split/scope creation ('scoped_reissue').
 * Guarantees:
 * - Zero-value incompatible scopes rejected with HTTP 400 without consuming invoice numbers.
 * - Superseded finalized invoices are immutably linked & marked in `invoice_registry` (zero double revenue).
 * - Invoices, bookings, checkins, and auditLogs stay durably synchronized across refresh & restart.
 */
