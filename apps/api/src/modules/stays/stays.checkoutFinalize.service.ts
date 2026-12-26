import {
  BillCharge,
  BillPayment,
  calculateBill,
  r2,
} from '@directstay/shared/billing/billCalculator';
import { applyBillableNightsOverride } from '@directstay/shared/billing/folioCollector';
import { deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import { normalizeInvoiceNumberingSettings } from '@directstay/shared/billing/invoiceNumbering';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  computeAuthoritativePreview,
  resolveAuthoritativeBillSettings,
  resolveHotelRecord,
} from '../billing/billing.service';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import { buildLedgerDocsFromStayPayments, upsertPaymentLedgerEntries } from '../payments/payments.service';
import {
  AnyRec,
  OpHttpResult,
  ServerCallerCtx,
  StayOperationDeps,
  deriveMethodSummary,
  diffChangedHotelItems,
  formatIstTimeLabel,
  isActiveInv,
  n,
  normRoomList,
  withIdempotency,
} from './stays.repository';
import { createCheckoutInvoiceAllocator } from './stays.checkoutFinalize.helpers';
import {
  applyCheckoutGuestEdits,
  describeCheckoutGuestEdits,
  hasCheckoutGuestEdits,
  hhmmToClockLabel,
  normalizeCheckoutGuestEdits,
} from '@directstay/shared/billing/checkoutGuestEdits';

export async function executeAuthoritativeCheckoutFinalize(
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
  const bookingId = String(payload.bookingId || payload.checkinId || '').trim();
  const checkinId = String(payload.checkinId || payload.bookingId || '').trim();
  if (!bookingId && !checkinId) {
    return { status: 400, body: { success: false, error: 'bookingId or checkinId is required for checkout.' } };
  }

  const exec = await withIdempotency(
    deps,
    hotelId,
    'checkout_finalize',
    params.idempotencyKey || `${bookingId || checkinId}:finalize:${payload.splitRoomAndFood ? 'split' : 'combined'}`,
    async () => {
      const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
        db: deps.db,
        rawDb: deps.rawDb,
        mongoClient: deps.mongoClient,
        isSandbox: deps.isSandbox,
        withLock: deps.withLock,
        expectedRevision: params.expectedRevision,
        changedKeys: new Set(['invoices', 'checkins', 'bookings', 'rooms', 'vouchers', 'auditLogs']),
        syncMemState: deps.syncMemState,
        syncDomains: deps.syncDomains,
        mutate: async (stateData, ctx) => {
          const hotel = resolveHotelRecord(stateData, hotelId);
          const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
          const checkinsList: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
          const invoicesList: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
          const roomsList: AnyRec[] = Array.isArray(stateData.rooms) ? stateData.rooms : [];
          const posList: AnyRec[] = Array.isArray(stateData.posOrders) ? stateData.posOrders : [];
          const vouchersList: AnyRec[] = Array.isArray(stateData.vouchers) ? stateData.vouchers : [];

          const hotelInvoices = invoicesList.filter((i) => i && (i.hotelId || 'hotel-1') === hotelId);
          const _hotelRooms = roomsList.filter((r) => r && (r.hotelId || 'hotel-1') === hotelId);
          const _hotelPos = posList.filter((o) => o && (o.hotelId || 'hotel-1') === hotelId);

          // Manual "billable nights" (early check-in etc.): set on the cloned
          // stay records before pricing so the preview, invoice and saved
          // stay all use the same nights.
          if (payload.billableNightsOverride !== undefined) {
            applyBillableNightsOverride(
              payload.billableNightsOverride,
              bookingsList.find((b) => b && (b.hotelId || 'hotel-1') === hotelId && b.id === bookingId),
              checkinsList.find(
                (c) => c && (c.hotelId || 'hotel-1') === hotelId && (c.id === checkinId || c.bookingId === bookingId)
              )
            );
          }

          // Guest details corrected on the check-out screen (name, company, GSTIN, address, check-in /
          // check-out time): written onto the cloned stay records before pricing, so the bill and the saved
          // stay carry them (a corrected check-in time can move a night under the 6 AM rule, as on the screen).
          const guestEditsIn = normalizeCheckoutGuestEdits(payload.guestEdits);
          if (guestEditsIn.error) {
            return { abortPersist: true, result: { status: 400, body: { success: false, error: guestEditsIn.error } } };
          }
          const guestEdits = guestEditsIn.edits;
          applyCheckoutGuestEdits(
            guestEdits,
            bookingsList.find((b) => b && (b.hotelId || 'hotel-1') === hotelId && b.id === bookingId),
            checkinsList.find(
              (c) => c && (c.hotelId || 'hotel-1') === hotelId && (c.id === checkinId || c.bookingId === bookingId)
            )
          );

          const preview = computeAuthoritativePreview({
            stateData,
            hotelId,
            payload: {
              ...payload,
              mode: 'checkout',
              bookingId,
              checkinId,
            },
          });

          const dbBooking = bookingsList.find((b) => b && (b.hotelId || 'hotel-1') === hotelId && b.id === bookingId) || null;
          const dbCheckin =
            checkinsList.find(
              (c) => c && (c.hotelId || 'hotel-1') === hotelId && (c.id === checkinId || c.bookingId === bookingId)
            ) || null;
          if (!dbBooking && !dbCheckin) {
            return {
              abortPersist: true,
              result: { status: 404, body: { success: false, error: 'Target stay record not found.' } },
            };
          }

          const bill = preview.bill;
          const todayIst = getTodayIst();
          const coTimeLabel = guestEdits.checkOutTime
            ? hhmmToClockLabel(guestEdits.checkOutTime)
            : formatIstTimeLabel(ctx.nowIso);
          const checkOutDate = String(payload.checkOutDate || preview.folio?.checkOutDate || todayIst).slice(0, 10);
          const stayCheckInDate = String(
            preview.folio?.checkInDate || dbCheckin?.checkInDate || dbBooking?.checkInDate || ''
          ).slice(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(stayCheckInDate) && checkOutDate < stayCheckInDate) {
            return {
              abortPersist: true,
              result: {
                status: 400,
                body: { success: false, error: `Check-out date ${checkOutDate} is before the check-in date ${stayCheckInDate}.` },
              },
            };
          }
          const existingPrimaryInv = hotelInvoices.find(
            (inv) =>
              isActiveInv(inv) &&
              !inv.isSeparateInvoice &&
              (inv.bookingId === (dbBooking?.id || dbCheckin?.id) || inv.checkInId === (dbCheckin?.id || dbBooking?.id))
          );

          const isSplitFoodCheckout = Boolean(payload.splitRoomAndFood && bill.legacy.foodCharges > 0);
          const numberingSettings = normalizeInvoiceNumberingSettings(hotel);
          const stayIds = [dbBooking?.id, dbCheckin?.id, dbCheckin?.bookingId].filter(Boolean).map(String);
          const settledFood = getSettledFoodInvoiceSummaryForStay(hotelInvoices, stayIds);
          const isRoomOnlyPostFood = Boolean(settledFood.hasSettledFoodInvoice && bill.legacy.foodCharges <= 0);

          const guestName = String(payload.guestName || dbCheckin?.guestName || dbBooking?.guestName || 'Guest');
          const guestMobile = String(payload.guestMobile || dbCheckin?.mobile || dbBooking?.mobile || '');
          const roomNums = preview.folio?.roomNumbers?.length
            ? preview.folio.roomNumbers
            : normRoomList(dbCheckin?.roomNumber || dbBooking?.roomNumber);

          const supersededPairs: Array<{ oldInv: AnyRec; newInv: AnyRec }> = [];
          const allocatedSoFar: AnyRec[] = [];

          const buildAndAllocate = createCheckoutInvoiceAllocator({
            deps,
            hotelId,
            hotel,
            preview,
            payload,
            caller,
            numberingSettings,
            hotelInvoices,
            allocatedSoFar,
            supersededPairs,
            dbCheckin,
            dbBooking,
            checkinId,
            guestName,
            guestMobile,
            roomNums,
            checkOutDate,
            todayIst,
            coTimeLabel,
            nowIso: ctx.nowIso,
          });

          const createdInvoices: AnyRec[] = [];
          let mainInvoice: AnyRec;
          let foodInvoice: AnyRec | null = null;

          if (isSplitFoodCheckout) {
            const rawCharges: BillCharge[] = preview.folio?.charges || [];
            const nonFoodCharges = rawCharges.filter((c) => c.kind !== 'food');
            const foodCharges = rawCharges.filter((c) => c.kind === 'food');
            const roomBillPrePay = calculateBill({
              charges: nonFoodCharges,
              payments: [],
              discount: bill.discount,
              gstEnabled: bill.isGstInvoice,
              settings: preview.resolvedSettings,
            });
            const priorPaid = bill.receipts;
            const priorForRoom = Math.min(priorPaid, roomBillPrePay.grandTotal);
            const priorForFood = Math.max(0, r2(priorPaid - priorForRoom));
            const explicitSplitRoom: AnyRec[] | null = Array.isArray(payload.splitRoomPayments) ? payload.splitRoomPayments : null;
            const explicitSplitFood: AnyRec[] | null = Array.isArray(payload.splitFoodPayments) ? payload.splitFoodPayments : null;
            const mappedExplicitRoom: BillPayment[] =
              explicitSplitRoom && explicitSplitRoom.length > 0
                ? explicitSplitRoom
                    .filter((p: AnyRec) => p && r2(p.amount) > 0)
                    .map((p: AnyRec, idx: number) => ({
                      id: String(p.id || `pay-room-${Date.now()}-${idx}`),
                      amount: r2(p.amount),
                      method: String(p.method || p.paymentMethod || 'Cash'),
                      date: String(p.date || checkOutDate).slice(0, 10),
                      reference: p.reference || p.referenceNo,
                      note: p.note || p.notes || 'Room Bill Settlement',
                    }))
                : [];
            const mappedExplicitFood: BillPayment[] =
              explicitSplitFood && explicitSplitFood.length > 0
                ? explicitSplitFood
                    .filter((p: AnyRec) => p && r2(p.amount) > 0)
                    .map((p: AnyRec, idx: number) => ({
                      id: String(p.id || `pay-food-${Date.now()}-${idx}`),
                      amount: r2(p.amount),
                      method: String(p.method || p.paymentMethod || 'Cash'),
                      date: String(p.date || checkOutDate).slice(0, 10),
                      reference: p.reference || p.referenceNo,
                      note: p.note || p.notes || 'Food Bill Settlement',
                    }))
                : [];
            const explicitRoomIds = new Set(mappedExplicitRoom.map((p) => p.id));
            const explicitFoodIds = new Set(mappedExplicitFood.map((p) => p.id));
            const priorRoomItems = bill.paymentItems.filter(
              (p) => p && r2(p.amount) > 0 && !explicitRoomIds.has(p.id) && !explicitFoodIds.has(p.id)
            );
            const explicitRoomSum = r2(mappedExplicitRoom.reduce((s, p) => s + p.amount, 0));
            const priorRoomItemsSum = r2(priorRoomItems.reduce((s, p) => s + p.amount, 0));
            const shouldPrependPriorToSplitRoom =
              mappedExplicitRoom.length > 0 &&
              priorRoomItems.length > 0 &&
              r2(priorRoomItemsSum + explicitRoomSum) <= r2(roomBillPrePay.grandTotal) + 0.01;
            const roomPays: BillPayment[] =
              mappedExplicitRoom.length > 0
                ? shouldPrependPriorToSplitRoom
                  ? [...priorRoomItems, ...mappedExplicitRoom]
                  : mappedExplicitRoom
                : priorForRoom > 0
                ? [{ id: `pay-room-${Date.now()}`, amount: priorForRoom, method: deriveMethodSummary(bill.paymentItems), date: checkOutDate, note: 'Room Bill Settlement' }]
                : [];
            const foodPays: BillPayment[] =
              mappedExplicitFood.length > 0
                ? mappedExplicitFood
                : priorForFood > 0
                ? [{ id: `pay-food-${Date.now()}`, amount: priorForFood, method: deriveMethodSummary(bill.paymentItems), date: checkOutDate, note: 'Food Bill Settlement' }]
                : [];

            const roomFinalBill = calculateBill({
              charges: nonFoodCharges,
              payments: roomPays,
              discount: bill.discount,
              gstEnabled: bill.isGstInvoice,
              settings: preview.resolvedSettings,
            });
            const foodGstActive =
              payload.foodGstEnabled !== undefined
                ? Boolean(payload.foodGstEnabled)
                : preview.resolvedSettings.foodGstRate > 0;
            const baseHotelSettings = resolveAuthoritativeBillSettings(hotel, stateData, hotelId);
            const resolvedSplitFoodRate = foodGstActive
              ? preview.resolvedSettings.foodGstRate > 0
                ? preview.resolvedSettings.foodGstRate
                : baseHotelSettings.foodGstRate > 0
                ? baseHotelSettings.foodGstRate
                : 5
              : 0;
            const foodSettings = {
              ...preview.resolvedSettings,
              foodGstRate: resolvedSplitFoodRate,
              roomGstRate: resolvedSplitFoodRate,
              taxOnAncillary: foodGstActive,
              roomRateIncludesGst: false,
            };
            const foodFinalBill = calculateBill({
              charges: foodCharges,
              payments: foodPays,
              discount: 0,
              gstEnabled: foodGstActive,
              settings: foodSettings,
            });

            const roomInvId = existingPrimaryInv?.id || `INV-STAY-${dbCheckin?.id || dbBooking?.id}`;
            mainInvoice = await buildAndAllocate(roomFinalBill, {
              id: roomInvId,
              existingInv: existingPrimaryInv,
              isSeparateInvoice: false,
              invoiceScope: 'room_only',
              extra: { isFoodRoomSplitSettled: true },
            });
            const foodInvId = `INV-FOOD-${dbCheckin?.id || dbBooking?.id}-${Date.now()}`;
            foodInvoice = await buildAndAllocate(foodFinalBill, {
              id: foodInvId,
              isSeparateInvoice: true,
              parentInvoiceId: mainInvoice.id,
              invoiceScope: 'Only Other Services',
              suffix: '-F',
              extra: { isFoodRoomSplitSettled: true, invoiceScope: 'food_only' },
            });
            createdInvoices.push(mainInvoice, foodInvoice);
          } else {
            const invId = existingPrimaryInv?.id || `INV-STAY-${dbCheckin?.id || dbBooking?.id}`;
            mainInvoice = await buildAndAllocate(bill, {
              id: invId,
              existingInv: existingPrimaryInv,
              isSeparateInvoice: false,
              invoiceScope: isRoomOnlyPostFood
                ? 'room_only'
                : bill.legacy.foodCharges > 0 || bill.legacy.otherCharges > 0
                ? 'Booking + Other Services'
                : 'Only Booking',
              extra: { isFoodRoomSplitSettled: isRoomOnlyPostFood },
            });
            createdInvoices.push(mainInvoice);
          }

          for (const pair of supersededPairs) {
            if (pair.oldInv?.invoiceNumber) {
              const oldNumRaw = String(pair.oldInv.invoiceNumber).trim();
              await deps.db.collection('invoice_registry').updateOne(
                { hotelId, invoiceNumberUpper: oldNumRaw.toUpperCase() },
                {
                  $set: {
                    status: 'Superseded',
                    supersededByInvoiceId: pair.newInv.id,
                    supersededByInvoiceNumber: pair.newInv.invoiceNumber,
                    supersededAt: ctx.nowIso,
                    updatedAt: ctx.nowIso,
                  },
                }
              ).catch(() => {});
            }
          }

          const supersededMap = new Map(supersededPairs.map((p) => [String(p.oldInv.id), p.newInv]));
          const createdIds = new Set(createdInvoices.map((i) => String(i.id)));
          const prevOtherAndSuperseded = invoicesList
            .map((inv) => {
              if (!inv) return inv;
              const supNew = supersededMap.get(String(inv.id));
              if (supNew) {
                return {
                  ...inv,
                  isSuperseded: true,
                  invoiceStatus: 'Superseded',
                  supersededByInvoiceId: supNew.id,
                  supersededByInvoiceNumber: supNew.invoiceNumber,
                  supersededAt: ctx.nowIso,
                };
              }
              return inv;
            })
            .filter(
              (inv) =>
                inv &&
                !createdIds.has(String(inv.id)) &&
                (supersededMap.has(String(inv.id)) ||
                  !(
                    (inv.hotelId || 'hotel-1') === hotelId &&
                    isActiveInv(inv) &&
                    !inv.isSeparateInvoice &&
                    (inv.bookingId === (dbBooking?.id || dbCheckin?.id) || inv.checkInId === (dbCheckin?.id || dbBooking?.id))
                  ))
            );
          stateData.invoices = deduplicateInvoicesByBooking([...(createdInvoices as any), ...(prevOtherAndSuperseded as any)]);

          // When splitRoomAndFood is used without duplicating room settlement into additionalPayments,
          // ensure mainInvoice's room paymentHistory is merged into stay formattedPays & payment_ledger
          // so Undo Checkout retains ALL room receipts (advance + split room settlement) cleanly!
          const stayPaySourceItems: BillPayment[] = (() => {
            const out: BillPayment[] = [...bill.paymentItems];
            const seenPayIds = new Set(out.map((p) => String(p.id || '')));
            if (isSplitFoodCheckout && Array.isArray(mainInvoice?.paymentHistory)) {
              const hasExplicitAdditional =
                Array.isArray(payload.additionalPayments) && payload.additionalPayments.length > 0;
              if (!hasExplicitAdditional) {
                for (const ph of mainInvoice.paymentHistory) {
                  if (!ph || r2(ph.amount) <= 0) continue;
                  const pid = String(ph.id || '');
                  if (pid && seenPayIds.has(pid)) continue;
                  if (pid) seenPayIds.add(pid);
                  out.push({
                    id: pid || `pay-room-${Date.now()}-${out.length}`,
                    amount: r2(ph.amount),
                    method: String(ph.paymentMethod || ph.method || 'Cash'),
                    date: String(ph.date || checkOutDate).slice(0, 10),
                    reference: ph.referenceNo || ph.reference,
                    note: ph.notes || ph.note || 'Room Bill Settlement',
                  });
                }
              }
            }
            return out;
          })();
          const formattedPays = stayPaySourceItems.map((p) => ({
            id: p.id,
            amount: p.amount,
            paymentMethod: p.method,
            paymentType: String(p.note || '').toLowerCase().includes('advance') ? 'Advance Deposit' : 'Settle Balance',
            dateTime: p.date || checkOutDate,
            date: p.date || checkOutDate,
            referenceNo: p.reference,
            notes: p.note,
          }));
          const effectiveStayPaidTotal = r2(formattedPays.reduce((s, p) => s + n(p.amount), 0));
          const cashSum = r2(formattedPays.filter((p) => String(p.paymentMethod).toLowerCase() === 'cash').reduce((s, p) => s + n(p.amount), 0));
          const onlineSum = r2(formattedPays.filter((p) => String(p.paymentMethod).toLowerCase() !== 'cash').reduce((s, p) => s + n(p.amount), 0));

          let updatedCheckin: AnyRec | null = null;
          if (dbCheckin) {
            const undoSnap = {
              takenAt: ctx.nowIso,
              guest: {
                checkOutDate: dbCheckin.checkOutDate,
                payments: Array.isArray(dbCheckin.payments) ? dbCheckin.payments.map((p: AnyRec) => ({ ...p })) : undefined,
                extraCharges: Array.isArray(dbCheckin.extraCharges) ? dbCheckin.extraCharges.map((e: AnyRec) => ({ ...e })) : undefined,
                cashAmountPaid: Number(dbCheckin.cashAmountPaid || 0),
                onlineAmountPaid: Number(dbCheckin.onlineAmountPaid || 0),
                advanceAmount: Number(dbCheckin.advanceAmount || 0),
                totalAmount: dbCheckin.totalAmount,
                gstAmount: dbCheckin.gstAmount,
                gstRate: dbCheckin.gstRate,
                isWithoutGst: dbCheckin.isWithoutGst,
                roomRateIncludesGst: dbCheckin.roomRateIncludesGst,
                discount: dbCheckin.discount,
                discountAmount: dbCheckin.discountAmount,
                pendingAmount: dbCheckin.pendingAmount,
              },
              rooms: roomsList
                .filter((r) => r && (r.hotelId || 'hotel-1') === hotelId && roomNums.includes(String(r.number).trim()))
                .map((r) => ({ number: r.number, status: r.status, cleaningStatus: r.cleaningStatus })),
              booking: dbBooking
                ? {
                    id: dbBooking.id,
                    checkOutDate: dbBooking.checkOutDate,
                    isCheckedIn: dbBooking.isCheckedIn,
                    isCompleted: dbBooking.isCompleted,
                    status: dbBooking.status,
                    payments: Array.isArray(dbBooking.payments) ? dbBooking.payments.map((p: AnyRec) => ({ ...p })) : undefined,
                    amountPaid: dbBooking.amountPaid,
                    dueAmount: dbBooking.dueAmount,
                    paymentStatus: dbBooking.paymentStatus,
                    totalAmount: dbBooking.totalAmount,
                    discount: dbBooking.discount,
                    discountAmount: dbBooking.discountAmount,
                    gstRate: dbBooking.gstRate,
                    isWithoutGst: dbBooking.isWithoutGst,
                    roomRateIncludesGst: dbBooking.roomRateIncludesGst,
                  }
                : null,
              hadInvoice: Boolean(existingPrimaryInv),
              invoice: existingPrimaryInv || null,
              finalInvoiceId: mainInvoice.id,
            };
            const mergedExtraCharges = [
              ...(Array.isArray(dbCheckin.extraCharges) ? dbCheckin.extraCharges : []),
              ...(Array.isArray(payload.additionalCharges)
                ? payload.additionalCharges.filter(
                    (ac: AnyRec) =>
                      ac && !(Array.isArray(dbCheckin.extraCharges) && dbCheckin.extraCharges.some((ex: AnyRec) => ex && ex.id === ac.id))
                  )
                : []),
            ];
            updatedCheckin = stampEntityVersion(
              {
                ...dbCheckin,
                guestName,
                mobile: guestMobile,
                checkOutDate,
                nights: preview.folio?.nights || 1,
                discount: bill.discount,
                discountAmount: bill.discount,
                gstRate: mainInvoice.gstRate,
                gstAmount: bill.totalTax,
                isWithoutGst: mainInvoice.isWithoutGst,
                roomRateIncludesGst: preview.gstMode === 'including_gst',
                extraCharges: mergedExtraCharges,
                totalAmount: bill.grandTotal,
                pendingAmount: bill.balance,
                cashAmountPaid: cashSum,
                onlineAmountPaid: onlineSum,
                payments: formattedPays,
                paymentMethod: deriveMethodSummary(bill.paymentItems),
                status: 'Checked Out',
                isCheckedIn: false,
                isCheckedOut: true,
                checkedOutDateTime: ctx.nowIso,
                checkedOutBy: caller.username || caller.role || 'Front Desk',
                checkoutUndoSnapshot: undoSnap,
                checkoutUndoneAt: undefined,
                checkoutUndoneBy: undefined,
              },
              dbCheckin,
              ctx.nowIso,
              caller.username || 'Front Desk'
            );
            stateData.checkins = checkinsList.map((c) => (c && c.id === dbCheckin.id ? updatedCheckin! : c));
          }

          let updatedBooking: AnyRec | null = null;
          if (dbBooking) {
            const mergedOtherServices = Array.isArray(payload.addedServices)
              ? [
                  ...(Array.isArray(dbBooking.otherServices) ? dbBooking.otherServices : []),
                  ...payload.addedServices.filter(
                    (s: AnyRec) =>
                      s && !(Array.isArray(dbBooking.otherServices) && dbBooking.otherServices.some((es: AnyRec) => es && es.id === s.id))
                  ),
                ]
              : dbBooking.otherServices;
            updatedBooking = stampEntityVersion(
              {
                ...dbBooking,
                guestName,
                mobile: guestMobile,
                checkOutDate,
                nights: preview.folio?.nights || 1,
                discount: bill.discount,
                discountAmount: bill.discount,
                otherServices: mergedOtherServices,
                bookingAmount: bill.netSubtotal,
                totalPayable: bill.grandTotal,
                gstRate: mainInvoice.gstRate,
                gstAmount: bill.totalTax,
                isWithoutGst: mainInvoice.isWithoutGst,
                gstInvoice: !mainInvoice.isWithoutGst,
                roomRateIncludesGst: preview.gstMode === 'including_gst',
                amountPaid: Math.max(bill.receipts, effectiveStayPaidTotal),
                dueAmount: Math.max(0, r2(bill.grandTotal - Math.max(bill.receipts, effectiveStayPaidTotal))),
                payments: formattedPays,
                status: 'CheckedOut',
                isCheckedIn: false,
                isCompleted: true,
                isCheckedOut: true,
                paymentStatus: bill.balance <= 0 && bill.grandTotal > 0 ? 'Paid' : bill.receipts > 0 ? 'Partially Paid' : 'Unpaid',
              },
              dbBooking,
              ctx.nowIso,
              caller.username || 'Front Desk'
            );
            stateData.bookings = bookingsList.map((b) => (b && b.id === dbBooking.id ? updatedBooking! : b));
          }

          if (Array.isArray(payload.vouchers) && payload.vouchers.length > 0) {
            const vIds = new Set(payload.vouchers.map((v: AnyRec) => String(v?.id || '')));
            stateData.vouchers = [
              ...payload.vouchers.map((v: AnyRec) => ({ ...v, hotelId })),
              ...vouchersList.filter((v) => v && !vIds.has(String(v.id))),
            ];
          }

          const dirtyStatus = hotel?.autoMarkDirtyOnCheckout !== false ? 'Dirty' : 'Available';
          if (roomNums.length > 0) {
            stateData.rooms = roomsList.map((r) =>
              r && (r.hotelId || 'hotel-1') === hotelId && roomNums.includes(String(r.number).trim())
                ? { ...r, status: dirtyStatus, cleaningStatus: dirtyStatus === 'Dirty' ? 'Dirty' : r.cleaningStatus }
                : r
            );
          }

          const coLedger = buildLedgerDocsFromStayPayments({
            hotelId,
            stayKey: String(dbBooking?.id || dbCheckin?.id || checkinId),
            bookingId: dbBooking?.id,
            checkinId: dbCheckin?.id,
            invoiceId: mainInvoice.id,
            invoiceNumber: mainInvoice.invoiceNumber,
            defaultEntryType: 'settlement',
            recordedBy: caller.username || caller.role || 'Front Desk',
            nowIso: ctx.nowIso,
            payments: formattedPays,
          });
          if (foodInvoice && Array.isArray(foodInvoice.paymentHistory)) {
            coLedger.push(
              ...buildLedgerDocsFromStayPayments({
                hotelId,
                stayKey: String(dbBooking?.id || dbCheckin?.id || checkinId),
                bookingId: dbBooking?.id,
                checkinId: dbCheckin?.id,
                invoiceId: foodInvoice.id,
                invoiceNumber: foodInvoice.invoiceNumber,
                defaultEntryType: 'settlement',
                recordedBy: caller.username || caller.role || 'Front Desk',
                nowIso: ctx.nowIso,
                payments: foodInvoice.paymentHistory,
              })
            );
          }
          await upsertPaymentLedgerEntries(deps.db, coLedger);

          const auditEntry = {
            id: deps.generateAuditId('AUD-CO'),
            hotelId,
            timestamp: ctx.nowIso,
            dateTime: ctx.nowIso,
            action: 'Checkout Finalized (Authoritative)',
            performedBy: `${caller.username || caller.role || 'Staff'} (${caller.role || 'Staff'})`,
            details: `Checked out ${guestName} (Room ${roomNums.join(', ')}). Invoice #${mainInvoice.invoiceNumber}${foodInvoice ? ` + #${foodInvoice.invoiceNumber}` : ''}, Total: ₹${bill.grandTotal}, Paid: ₹${bill.receipts}, Balance: ₹${bill.balance}.${
              hasCheckoutGuestEdits(guestEdits) ? ` Changed at check-out: ${describeCheckoutGuestEdits(guestEdits)}.` : ''
            }`,
          };
          stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

          return {
            result: {
              status: 200,
              body: {
                success: true,
                mergeMode: 'upsert',
                stateRevision: ctx.revision,
                bill,
                invoice: mainInvoice,
                foodInvoice,
                checkin: updatedCheckin,
                booking: updatedBooking,
                invoices: diffChangedHotelItems(invoicesList, stateData.invoices as AnyRec[], hotelId),
                checkins: diffChangedHotelItems(checkinsList, stateData.checkins as AnyRec[], hotelId),
                bookings: diffChangedHotelItems(bookingsList, stateData.bookings as AnyRec[], hotelId),
                rooms: diffChangedHotelItems(roomsList, stateData.rooms as AnyRec[], hotelId),
                vouchers: diffChangedHotelItems(vouchersList, (stateData.vouchers as AnyRec[]) || [], hotelId),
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

