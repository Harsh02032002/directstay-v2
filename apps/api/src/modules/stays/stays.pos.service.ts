import { r2 } from '@directstay/shared/billing/billCalculator';
import {
  buildInvoiceRecord,
  buildStayBill,
  isActiveInvoice,
  isProvisionalFolioInvoice,
  isSeparateFoodOnlyInvoiceRecord,
} from '@directstay/shared/billing/stayBilling';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { allocatePayRows, dominantMethod, PayRow, resolvePayStatus, sumPayRows } from '@directstay/shared/billing/posBilling';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  computeAuthoritativePosBill,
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
  n,
  withIdempotency,
} from './stays.repository';

export async function executeAuthoritativePosOrder(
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
  const orderInput = payload.order || payload;
  if (!orderInput || !Array.isArray(orderInput.items) || orderInput.items.length === 0) {
    return { status: 400, body: { success: false, error: 'POS order must contain at least one item.' } };
  }

  const exec = await withIdempotency(
    deps,
    hotelId,
    'pos_order_upsert',
    params.idempotencyKey,
    async () => {
      const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
        db: deps.db,
        rawDb: deps.rawDb,
        mongoClient: deps.mongoClient,
        isSandbox: deps.isSandbox,
        withLock: deps.withLock,
        expectedRevision: params.expectedRevision,
        changedKeys: new Set(['posOrders', 'bookings', 'checkins', 'invoices', 'auditLogs']),
        syncMemState: deps.syncMemState,
        syncDomains: deps.syncDomains,
        mutate: async (stateData, ctx) => {
          const hotel = resolveHotelRecord(stateData, hotelId);
          const existingOrders: AnyRec[] = Array.isArray(stateData.posOrders) ? stateData.posOrders : [];
          const existingBookings: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
          const existingCheckins: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
          const existingInvoices: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
          const orderId = String(orderInput.id || `POS-${Date.now()}`);
          const prevOrder = existingOrders.find((o) => o && String(o.id) === orderId);

          const authPos = computeAuthoritativePosBill({
            stateData,
            hotelId,
            allowManualPriceOverride: true,
            payload: {
              items: orderInput.items,
              packagingCharge: orderInput.packagingCharge ?? 0,
              discountType: orderInput.discountMeta?.type || orderInput.discountType || 'flat',
              orderDiscountValue: orderInput.discountMeta?.value ?? orderInput.orderDiscountValue ?? orderInput.discount ?? 0,
              applyGst: orderInput.isWithoutGst === true ? false : payload.applyGst ?? hotel?.isGstEnabled !== false,
              gstRate: orderInput.gstRate,
              // Keep an existing order on the pricing mode it was billed with; new orders follow the hotel setting.
              pricesIncludeGst:
                orderInput.pricesIncludeGst ?? (prevOrder ? Boolean(prevOrder.pricesIncludeGst) : undefined),
              settlementEnabled: Boolean(
                orderInput.settlement?.enabled ?? (orderInput.settlement?.finalAmount !== undefined)
              ),
              settlementFinalAmount: orderInput.settlement?.finalAmount,
              payments: Array.isArray(orderInput.payments) ? orderInput.payments : [],
              date: String(orderInput.date || getTodayIst()).slice(0, 10),
            },
          });

          const payRows: PayRow[] = (Array.isArray(orderInput.payments) ? orderInput.payments : []).map((p: AnyRec) => ({
            method: String(p.method || p.paymentMethod || 'Cash'),
            amount: r2(p.amount),
            reference: p.reference,
            notes: p.notes,
          }));
          const isPostToRoom =
            orderInput.postToRoomBill === false
              ? false
              : orderInput.postToRoomBill === true ||
                orderInput.paymentMethod === 'Room Charge' ||
                (String(orderInput.orderType || '').toLowerCase() === 'room service' && payRows.length === 0);
          const paidSum = isPostToRoom ? 0 : sumPayRows(payRows);
          const payStatus = isPostToRoom ? 'Unpaid' : resolvePayStatus(authPos.bill.grandTotal, paidSum);
          const balanceDue = isPostToRoom
            ? authPos.bill.grandTotal
            : Math.max(0, r2(authPos.bill.grandTotal - paidSum));

          const mergedItems = orderInput.items.map((it: AnyRec, idx: number) => {
            const ld = authPos.lineDetails[idx];
            return {
              ...it,
              itemName: ld?.itemName || it.itemName,
              unitPrice: ld?.unitPrice ?? r2(it.unitPrice ?? it.price),
              price: ld?.unitPrice ?? r2(it.price ?? it.unitPrice),
              taxRate: ld?.taxRate ?? authPos.foodGstRate,
              quantity: ld?.quantity ?? n(it.quantity, 1),
              total: r2((ld?.unitPrice ?? r2(it.unitPrice ?? it.price)) * (ld?.quantity ?? n(it.quantity, 1))),
            };
          });

          const savedOrder = stampEntityVersion(
            {
              ...orderInput,
              id: orderId,
              hotelId,
              items: mergedItems,
              pricesIncludeGst: authPos.pricesIncludeGst || undefined,
              subtotal: authPos.bill.subtotal,
              discount: authPos.bill.discount,
              taxAmount: authPos.bill.totalTax,
              gstAmount: authPos.bill.totalTax,
              cgst: authPos.bill.cgst,
              sgst: authPos.bill.sgst,
              grandTotal: authPos.bill.grandTotal,
              totalAmount: authPos.bill.grandTotal,
              gstRate: authPos.gstEnabled ? authPos.foodGstRate : 0,
              isWithoutGst: !authPos.gstEnabled,
              amountPaid: paidSum,
              balanceDue,
              paymentStatus: payStatus,
              paymentMethod: isPostToRoom ? 'Room Charge' : dominantMethod(payRows, String(orderInput.paymentMethod || 'Cash')),
              postToRoomBill: isPostToRoom,
              date: String(orderInput.date || getTodayIst()).slice(0, 10),
              createdAt: orderInput.createdAt || prevOrder?.createdAt || ctx.nowIso,
            },
            prevOrder,
            ctx.nowIso,
            caller.username || 'POS'
          );

          stateData.posOrders = prevOrder
            ? existingOrders.map((o) => (o && o.id === orderId ? savedOrder : o))
            : [savedOrder, ...existingOrders];

          // Reconcile room-posted stay totals (and any provisional non-finalized FOLIO/... invoice) cleanly when linked to a stay
          let linkStayId = String(savedOrder.bookingId || savedOrder.checkInId || savedOrder.checkinId || payload.postToBookingId || '').trim();
          let targetCi = linkStayId
            ? existingCheckins.find((c) => c && (c.id === linkStayId || c.bookingId === linkStayId)) || null
            : null;
          if (isPostToRoom && !targetCi && savedOrder.roomNumber) {
            const normRoom = String(savedOrder.roomNumber).trim();
            targetCi =
              existingCheckins.find(
                (c) =>
                  c &&
                  String(c.hotelId || 'hotel-1') === hotelId &&
                  !c.checkedOutDateTime &&
                  (String(c.roomNumber || '').trim() === normRoom ||
                    (Array.isArray(c.bookedRooms) && c.bookedRooms.some((br: AnyRec) => String(br?.roomNumber || '').trim() === normRoom)))
              ) || null;
            if (targetCi) {
              linkStayId = String(targetCi.bookingId || targetCi.id);
              savedOrder.bookingId = linkStayId;
              savedOrder.checkInId = targetCi.id;
              stateData.posOrders = stateData.posOrders.map((o: AnyRec) => (o && o.id === orderId ? savedOrder : o));
            }
          }
          let updatedBooking: AnyRec | null = null;
          let updatedCheckin: AnyRec | null = null;
          let updatedProvisionalInvoice: AnyRec | null = null;
          if (isPostToRoom && linkStayId) {
            const billSettings = resolveAuthoritativeBillSettings(hotel, stateData, hotelId);
            const targetBkg = existingBookings.find((b) => b && b.id === linkStayId) || null;
            if (!targetCi) {
              targetCi = existingCheckins.find((c) => c && (c.id === linkStayId || c.bookingId === linkStayId)) || null;
            }
            if (targetCi || targetBkg) {
              const hotelInvoices = existingInvoices.filter((i) => i && String(i.hotelId || 'hotel-1') === hotelId);
              const stayRefIds = [targetBkg?.id, targetCi?.id, targetCi?.bookingId, linkStayId].filter(Boolean).map(String);
              const settledFood = getSettledFoodInvoiceSummaryForStay(hotelInvoices, stayRefIds);
              const stayRebuilt = buildStayBill({
                booking: targetBkg,
                checkin: targetCi,
                posOrders: stateData.posOrders.filter((o: AnyRec) => o && (o.hotelId || 'hotel-1') === hotelId),
                waterBottles: Array.isArray(stateData.waterBottles) ? stateData.waterBottles : [],
                laundryOrders: Array.isArray(stateData.laundryOrders) ? stateData.laundryOrders : [],
                rooms: Array.isArray(stateData.rooms) ? stateData.rooms : [],
                settings: billSettings,
                ...(settledFood.hasSettledFoodInvoice
                  ? {
                      excludeFoodOrderNumbers: settledFood.billedPosOrderNumbers,
                      excludeAllPriorFood: settledFood.billedPosOrderNumbers.length === 0,
                      excludeFoodSettlementPayments: true,
                      excludePaymentIds: settledFood.settledFoodPaymentIds,
                    }
                  : {}),
              });
              if (targetBkg) {
                updatedBooking = stampEntityVersion(
                  {
                    ...targetBkg,
                    totalPayable: stayRebuilt.bill.grandTotal,
                    gstAmount: stayRebuilt.bill.totalTax,
                    dueAmount: stayRebuilt.bill.balance,
                  },
                  targetBkg,
                  ctx.nowIso,
                  caller.username || 'POS'
                );
                stateData.bookings = existingBookings.map((b) => (b && b.id === targetBkg.id ? updatedBooking! : b));
              }
              if (targetCi) {
                updatedCheckin = stampEntityVersion(
                  {
                    ...targetCi,
                    totalAmount: stayRebuilt.bill.grandTotal,
                    pendingAmount: stayRebuilt.bill.balance,
                  },
                  targetCi,
                  ctx.nowIso,
                  caller.username || 'POS'
                );
                stateData.checkins = existingCheckins.map((c) => (c && c.id === targetCi.id ? updatedCheckin! : c));
              }

              // Keep any active, non-finalized provisional FOLIO/... invoice in sync with the updated live stay bill
              // (NEVER mutate finalized legal invoices!).
              const stayIdSet = new Set(stayRefIds);
              const provisionalInv = existingInvoices.find(
                (inv) =>
                  inv &&
                  String(inv.hotelId || 'hotel-1') === hotelId &&
                  isActiveInvoice(inv) &&
                  isProvisionalFolioInvoice(inv) &&
                  !isSeparateFoodOnlyInvoiceRecord(inv) &&
                  (stayIdSet.has(String(inv.bookingId || '')) || stayIdSet.has(String(inv.checkInId || '')))
              );
              if (provisionalInv) {
                const roomNums =
                  stayRebuilt.folio.roomNumbers.length > 0
                    ? stayRebuilt.folio.roomNumbers
                    : Array.isArray(provisionalInv.roomNumbers) && provisionalInv.roomNumbers.length > 0
                    ? provisionalInv.roomNumbers
                    : [String(provisionalInv.roomNumber || targetCi?.roomNumber || targetBkg?.roomNumber || '')].filter(Boolean);
                const rebuiltInv = buildInvoiceRecord({
                  id: String(provisionalInv.id),
                  invoiceNumber: String(provisionalInv.invoiceNumber),
                  hotelId,
                  bookingId: String(provisionalInv.bookingId || targetBkg?.id || targetCi?.id || linkStayId),
                  checkInId: String(provisionalInv.checkInId || targetCi?.id || linkStayId),
                  guestName: String(provisionalInv.guestName || targetCi?.guestName || targetBkg?.guestName || 'Guest'),
                  guestMobile: String(provisionalInv.guestMobile || provisionalInv.mobile || targetCi?.mobile || targetBkg?.mobile || ''),
                  guestAddress: String(provisionalInv.guestAddress || targetCi?.address || targetBkg?.address || ''),
                  companyName: provisionalInv.companyName || targetCi?.companyName || targetBkg?.companyName,
                  guestGstNumber: provisionalInv.guestGstNumber || provisionalInv.gstNumber || targetCi?.gstNumber || targetBkg?.gstNumber,
                  roomNumbers: roomNums,
                  checkInDate: stayRebuilt.folio.checkInDate || String(provisionalInv.checkInDate || targetCi?.checkInDate || ''),
                  checkOutDate: stayRebuilt.folio.checkOutDate || String(provisionalInv.checkOutDate || targetCi?.checkOutDate || ''),
                  nights: stayRebuilt.folio.nights,
                  bill: stayRebuilt.bill,
                  paymentMethod: String(provisionalInv.paymentMethod || targetCi?.paymentMethod || targetBkg?.paymentMethod || 'Cash'),
                  invoiceScope: 'Booking + Other Services',
                  dateCreated: String(provisionalInv.dateCreated || provisionalInv.date || getTodayIst()),
                  invoiceStatus: 'Generated',
                  extra: {
                    isFinalInvoice: false,
                    grcNumber: provisionalInv.grcNumber || targetCi?.grcNumber || targetBkg?.grcNumber,
                    ...(Array.isArray(provisionalInv.paymentHistory) && provisionalInv.paymentHistory.length > 0
                      ? { paymentHistory: provisionalInv.paymentHistory }
                      : {}),
                  },
                });
                updatedProvisionalInvoice = stampEntityVersion(
                  rebuiltInv,
                  provisionalInv,
                  ctx.nowIso,
                  caller.username || 'POS'
                );
                stateData.invoices = existingInvoices.map((inv) =>
                  inv && String(inv.id) === String(provisionalInv.id) ? updatedProvisionalInvoice! : inv
                );
              }
            }
          }

          // Record upfront counter-paid walk-in POS payments into canonical payment_ledger
          if (!isPostToRoom && payRows.length > 0) {
            const upfrontLedger = buildLedgerDocsFromStayPayments({
              hotelId,
              stayKey: String(savedOrder.bookingId || savedOrder.id),
              bookingId: savedOrder.bookingId,
              posOrderId: savedOrder.id,
              defaultEntryType: 'pos_settlement',
              recordedBy: caller.username || caller.role || 'POS',
              nowIso: ctx.nowIso,
              payments: payRows.map((pr, idx) => ({
                id: `PAY-POS-SAVE-${savedOrder.id}-${idx + 1}`,
                amount: pr.amount,
                method: pr.method,
                paymentMethod: pr.method,
                date: String(savedOrder.date || getTodayIst()).slice(0, 10),
                reference: pr.reference,
                notes: pr.notes,
              })),
            });
            await upsertPaymentLedgerEntries(deps.db, upfrontLedger);
          }

          return {
            result: {
              status: 200,
              body: {
                success: true,
                stateRevision: ctx.revision,
                order: savedOrder,
                bill: authPos.bill,
                booking: updatedBooking,
                checkin: updatedCheckin,
                invoice: updatedProvisionalInvoice,
                posOrders: (stateData.posOrders as AnyRec[]).filter((o) => o && (o.hotelId || 'hotel-1') === hotelId),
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
 * Authoritative Multi-Order / Table FIFO POS Settlement (`POST /api/pos/orders/:id/settle` &
 * `POST /api/pos/tables/:tableId/settle`).
 */
export async function executeAuthoritativePosSettle(
  deps: StayOperationDeps,
  params: {
    hotelId: string;
    caller: ServerCallerCtx;
    orderIds: string[];
    payments: PayRow[];
    idempotencyKey?: string;
    expectedRevision?: number | null;
  }
) {
  const { hotelId, caller, orderIds, payments } = params;
  if (!orderIds || orderIds.length === 0) {
    return { status: 400, body: { success: false, error: 'At least one POS order ID is required to settle.' } };
  }

  const exec = await withIdempotency(
    deps,
    hotelId,
    'pos_settle',
    params.idempotencyKey,
    async () => {
      const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
        db: deps.db,
        rawDb: deps.rawDb,
        mongoClient: deps.mongoClient,
        isSandbox: deps.isSandbox,
        withLock: deps.withLock,
        expectedRevision: params.expectedRevision,
        changedKeys: new Set(['posOrders', 'auditLogs']),
        syncMemState: deps.syncMemState,
        syncDomains: deps.syncDomains,
        mutate: async (stateData, ctx) => {
          const allOrders: AnyRec[] = Array.isArray(stateData.posOrders) ? stateData.posOrders : [];
          const orderIdxMap = new Map(orderIds.map((id, idx) => [String(id), idx]));
          const targetOrders = allOrders
            .filter((o) => o && (o.hotelId || 'hotel-1') === hotelId && orderIds.includes(String(o.id)))
            .sort((a, b) => {
              const ta = String(a.createdAt || a.dateTime || a.date || '');
              const tb = String(b.createdAt || b.dateTime || b.date || '');
              if (ta && tb && ta !== tb) return ta.localeCompare(tb);
              return (orderIdxMap.get(String(a.id)) ?? 0) - (orderIdxMap.get(String(b.id)) ?? 0);
            });
          if (targetOrders.length === 0) {
            return {
              abortPersist: true,
              result: { status: 404, body: { success: false, error: 'Target POS orders not found.' } },
            };
          }

          const orderDues = targetOrders.map((o) => {
            const grand = r2(o.grandTotal ?? o.totalAmount);
            const already = r2(o.amountPaid || 0);
            return { id: String(o.id), due: Math.max(0, r2(grand - already)) };
          });
          const allocated = allocatePayRows(orderDues, payments || []);
          const todayIst = getTodayIst();
          const updatedIds = new Set<string>();

          stateData.posOrders = allOrders.map((o) => {
            if (!o || (o.hotelId || 'hotel-1') !== hotelId || !orderIds.includes(String(o.id))) return o;
            updatedIds.add(String(o.id));
            const newRows = allocated.byOrder[String(o.id)] || [];
            const prevRows: AnyRec[] = Array.isArray(o.payments) ? o.payments : [];
            const combinedRows = [
              ...prevRows,
              ...newRows.map((nr, i) => ({
                id: `PAY-POS-${o.id}-${Date.now()}-${i}`,
                amount: r2(nr.amount),
                method: nr.method,
                paymentMethod: nr.method,
                date: todayIst,
                reference: nr.reference,
                notes: nr.notes,
              })),
            ];
            const totalPaid = r2(combinedRows.reduce((s, r) => s + n(r.amount), 0));
            const grand = r2(o.grandTotal ?? o.totalAmount);
            const balanceDue = Math.max(0, r2(grand - totalPaid));
            const status = resolvePayStatus(grand, totalPaid);
            return stampEntityVersion(
              {
                ...o,
                payments: combinedRows,
                amountPaid: totalPaid,
                balanceDue,
                paymentStatus: status,
                paymentMethod: dominantMethod(combinedRows as any, String(o.paymentMethod || 'Cash')),
                isOpenCheck: balanceDue > 0.5,
              },
              o,
              ctx.nowIso,
              caller.username || 'POS'
            );
          });

          for (const ordId of updatedIds) {
            const ord = (stateData.posOrders as AnyRec[]).find((x) => x && String(x.id) === ordId);
            if (ord && Array.isArray(ord.payments)) {
              const posLedger = buildLedgerDocsFromStayPayments({
                hotelId,
                stayKey: String(ord.bookingId || ord.id),
                bookingId: ord.bookingId,
                posOrderId: ord.id,
                defaultEntryType: 'pos_settlement',
                recordedBy: caller.username || caller.role || 'POS',
                nowIso: ctx.nowIso,
                payments: ord.payments,
              });
              await upsertPaymentLedgerEntries(deps.db, posLedger);
            }
          }

          const auditEntry = {
            id: deps.generateAuditId('AUD-POS-SET'),
            hotelId,
            timestamp: ctx.nowIso,
            dateTime: ctx.nowIso,
            action: 'POS Order Settled',
            performedBy: `${caller.username || caller.role || 'Staff'}`,
            details: `Settled POS order(s) [${Array.from(updatedIds).join(', ')}] with ₹${sumPayRows(payments || [])}. Unallocated: ₹${allocated.unallocated}.`,
          };
          stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

          return {
            result: {
              status: 200,
              body: {
                success: true,
                stateRevision: ctx.revision,
                settledOrderIds: Array.from(updatedIds),
                unallocated: allocated.unallocated,
                posOrders: (stateData.posOrders as AnyRec[]).filter((o) => o && (o.hotelId || 'hotel-1') === hotelId),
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
 * Authoritative Checkout Finalization (`POST /api/billing/checkout/finalize`).
 * Used by both Legacy FrontDeskView & Hub CheckoutClearanceModal.
 * Computes bills cleanly on backend, allocates atomic GST/BOS invoice numbers (including -F splits),
 * updates invoices + checkins + bookings + rooms ('Dirty') + vouchers + auditLogs durably in one step.
 */
