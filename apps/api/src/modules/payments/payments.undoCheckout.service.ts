import { r2, normalizeBillSettings } from '@directstay/shared/billing/billCalculator';
import { buildStayBill, resolveConsistentInvoiceTotals } from '@directstay/shared/billing/stayBilling';
import { deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import { getSettledFoodInvoiceSummaryForStay, mergeRetainedPaymentsOnUndoCheckout } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { resolveHotelRecord } from '../billing/billing.service';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import type { OpHttpResult, ServerCallerCtx, StayOperationDeps } from '../stays/stays.repository';
import {
  AnyRec,
  buildLedgerDocsFromStayPayments,
  runWithLedgerIdempotency,
  upsertPaymentLedgerEntries,
} from './payments.repository';

export async function executeAuthoritativeUndoCheckout(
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
    return { status: 400, body: { success: false, error: 'stayId is required to undo checkout.' } };
  }

  const idemKey = params.idempotencyKey || `undo:${stayId}:${Date.now()}`;
  return runWithLedgerIdempotency(deps, hotelId, 'undo_checkout', idemKey, async () => {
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
        const hotel = resolveHotelRecord(stateData, hotelId);
        const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
        const checkinsList: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
        const invoicesList: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
        const roomsList: AnyRec[] = Array.isArray(stateData.rooms) ? stateData.rooms : [];
        const posList: AnyRec[] = Array.isArray(stateData.posOrders) ? stateData.posOrders : [];
        const waterList: AnyRec[] = Array.isArray(stateData.waterBottles) ? stateData.waterBottles : [];

        const hotelCheckins = checkinsList.filter((c) => c && (c.hotelId || 'hotel-1') === hotelId);
        const hotelRooms = roomsList.filter((r) => r && (r.hotelId || 'hotel-1') === hotelId);
        const hotelInvoices = invoicesList.filter((i) => i && (i.hotelId || 'hotel-1') === hotelId);
        const hotelPos = posList.filter((o) => o && (o.hotelId || 'hotel-1') === hotelId);
        const hotelWater = waterList.filter((w) => w && (w.hotelId || 'hotel-1') === hotelId);

        const guest =
          hotelCheckins.find((c) => c.id === stayId || c.bookingId === stayId) || null;
        if (!guest) {
          return { abortPersist: true, result: { status: 404, body: { success: false, error: 'Target checked-out stay not found.' } } };
        }
        if (!guest.checkedOutDateTime && String(guest.status || '').toLowerCase() !== 'checked out') {
          return { abortPersist: true, result: { status: 409, body: { success: false, error: 'Guest stay is already active In-House.' } } };
        }

        // Enforce 24h undo window unless SuperAdmin overrides explicitly
        if (guest.checkedOutDateTime && caller.role !== 'SuperAdmin') {
          const outMs = new Date(guest.checkedOutDateTime).getTime();
          if (Number.isFinite(outMs) && Date.now() - outMs > 24 * 60 * 60 * 1000) {
            return { abortPersist: true, result: { status: 400, body: { success: false, error: 'Undo window (24 hours) is over for this check-out.' } } };
          }
        }

        const stayRoomNumbers = Array.from(
          new Set([guest.roomNumber, ...(Array.isArray(guest.bookedRooms) ? guest.bookedRooms.map((br: AnyRec) => br.roomNumber) : [])].filter(Boolean).map(String))
        );
        const conflict = hotelCheckins.find((c) => {
          if (c.id === guest.id || c.checkedOutDateTime) return false;
          const roomsOfOther = [c.roomNumber, ...(Array.isArray(c.bookedRooms) ? c.bookedRooms.map((br: AnyRec) => br.roomNumber) : [])].filter(Boolean).map(String);
          return roomsOfOther.some((rn) => stayRoomNumbers.includes(rn));
        });
        if (conflict) {
          return {
            abortPersist: true,
            result: {
              status: 409,
              body: {
                success: false,
                error: `Cannot undo: Room ${conflict.roomNumber} is currently occupied by ${String(conflict.guestName || 'another guest')}.`,
              },
            },
          };
        }

        const snap = guest.checkoutUndoSnapshot || null;
        const origCheckedOutDateTime = String(guest.checkedOutDateTime || '').trim();
        const origPlannedCheckOut = String(guest.plannedCheckOutDate || snap?.guest?.checkOutDate || snap?.booking?.checkOutDate || '').slice(0, 10);
        const { checkoutUndoSnapshot: _snap, checkedOutDateTime: _outAt, checkedOutBy: _outBy, ...rest } = guest;

        const matchedUndoBooking =
          bookingsList.find(
            (b) =>
              b &&
              (b.hotelId || 'hotel-1') === hotelId &&
              (b.id === guest.id || (guest.bookingId && b.id === guest.bookingId) || (snap?.booking?.id && b.id === snap.booking.id))
          ) || null;

        const restoredPayments = mergeRetainedPaymentsOnUndoCheckout({
          guestPayments: guest.payments,
          snapPayments: snap?.guest?.payments,
          bookingPayments: matchedUndoBooking?.payments,
        });
        const restoredExtraCharges = Array.isArray(snap?.guest?.extraCharges)
          ? snap.guest.extraCharges
          : (guest.extraCharges || []).filter((ec: AnyRec) => !String(ec?.id || '').startsWith('EC-FINE-'));
        const restoredDiscount =
          snap?.guest?.discount !== undefined
            ? Math.max(0, Number(snap.guest.discount) || 0)
            : Math.max(0, Number(guest.discount ?? guest.discountAmount ?? 0) || 0);

        const activeRetained = restoredPayments.filter((p) => p && Number(p.amount) !== 0 && !String(p.notes || '').toLowerCase().includes('marked as due'));
        const restoredCash = r2(activeRetained.filter((p) => String(p.paymentMethod || '').toLowerCase().includes('cash')).reduce((s, p) => s + (Number(p.amount) || 0), 0));
        const restoredOnline = r2(activeRetained.filter((p) => !String(p.paymentMethod || '').toLowerCase().includes('cash')).reduce((s, p) => s + (Number(p.amount) || 0), 0));
        const restoredAdvance = r2(activeRetained.filter((p) => p.paymentType === 'Advance Deposit').reduce((s, p) => s + (Number(p.amount) || 0), 0));
        const totalRetained = r2(restoredCash + restoredOnline);

        const undoSettledFood = getSettledFoodInvoiceSummaryForStay(hotelInvoices, [guest.id, guest.bookingId, matchedUndoBooking?.id]);
        const hotelLaundry = (Array.isArray(stateData.laundryOrders) ? stateData.laundryOrders : []).filter(
          (l: AnyRec) => l && (l.hotelId || 'hotel-1') === hotelId
        );
        const restoredDraftCheckin: AnyRec = {
          ...rest,
          checkOutDate: snap?.guest?.checkOutDate || rest.checkOutDate,
          status: 'Active',
          isCheckedOut: false,
          payments: restoredPayments,
          extraCharges: restoredExtraCharges,
          discount: restoredDiscount,
          discountAmount: restoredDiscount,
          ...(snap?.guest?.gstRate !== undefined ? { gstRate: snap.guest.gstRate } : {}),
          ...(snap?.guest?.isWithoutGst !== undefined ? { isWithoutGst: snap.guest.isWithoutGst } : {}),
          ...(snap?.guest?.roomRateIncludesGst !== undefined ? { roomRateIncludesGst: snap.guest.roomRateIncludesGst } : {}),
          advanceAmount: restoredAdvance > 0 ? restoredAdvance : totalRetained,
          cashAmountPaid: restoredCash,
          onlineAmountPaid: restoredOnline,
        };

        const restoredSettings = normalizeBillSettings(hotel);
        const restoredStayBill = buildStayBill({
          booking: matchedUndoBooking
            ? ({ ...matchedUndoBooking, payments: restoredPayments as any, advanceAmount: totalRetained } as any)
            : null,
          checkin: restoredDraftCheckin as any,
          posOrders: hotelPos as any,
          waterBottles: hotelWater as any,
          laundryOrders: hotelLaundry as any,
          rooms: hotelRooms as any,
          settings: restoredSettings,
          discountOverride: restoredDiscount,
          ...(undoSettledFood.hasSettledFoodInvoice
            ? {
                excludeFoodOrderNumbers: undoSettledFood.billedPosOrderNumbers,
                excludeAllPriorFood: undoSettledFood.billedPosOrderNumbers.length === 0,
                excludeFoodSettlementPayments: true,
                excludePaymentIds: undoSettledFood.settledFoodPaymentIds,
              }
            : {}),
        });

        const undoActor = caller.username || caller.role || 'Front Desk';
        const restoredGuest = stampEntityVersion(
          {
            ...restoredDraftCheckin,
            totalAmount: restoredStayBill.bill.grandTotal,
            finalAmount: restoredStayBill.bill.grandTotal,
            gstAmount: restoredStayBill.bill.totalTax,
            pendingAmount: restoredStayBill.bill.balance,
            refundDue: restoredStayBill.bill.refundDue,
            checkoutUndoneAt: ctx.nowIso,
            checkoutUndoneBy: undoActor,
          },
          guest,
          ctx.nowIso,
          undoActor
        );
        stateData.checkins = checkinsList.map((c) => (c && c.id === guest.id ? restoredGuest : c));

        // Ensure canonical payment_ledger holds ALL retained payments (never lost across undo)
        const ledgerDocs = buildLedgerDocsFromStayPayments({
          hotelId,
          stayKey: String(matchedUndoBooking?.id || guest.id),
          bookingId: matchedUndoBooking?.id,
          checkinId: guest.id,
          defaultEntryType: 'settlement',
          recordedBy: undoActor,
          nowIso: ctx.nowIso,
          payments: restoredPayments,
        });
        await upsertPaymentLedgerEntries(deps.db, ledgerDocs);

        // Rooms: back to pre-checkout occupied state
        stateData.rooms = roomsList.map((r) => {
          if (!r || (r.hotelId || 'hotel-1') !== hotelId || !stayRoomNumbers.includes(String(r.number))) return r;
          const prior = (snap?.rooms || []).find((pr: AnyRec) => String(pr.number) === String(r.number));
          return {
            ...r,
            status: prior?.status && prior.status !== 'Dirty' ? prior.status : 'Occupied',
            cleaningStatus: prior?.cleaningStatus || 'Clean',
          };
        });

        // Booking: synchronized back to Active Checked-In
        const restoredPayStatus =
          restoredStayBill.bill.grandTotal > 0 && restoredStayBill.bill.balance <= 0
            ? 'Fully Paid'
            : restoredStayBill.bill.receipts > 0
            ? 'Partially Paid'
            : 'Unpaid';
        const undoDateStr = getTodayIst();
        let updatedBooking: AnyRec | null = null;
        if (matchedUndoBooking) {
          const pb = snap?.booking;
          updatedBooking = stampEntityVersion(
            {
              ...matchedUndoBooking,
              checkOutDate: pb?.checkOutDate || matchedUndoBooking.checkOutDate,
              isCheckedIn: pb ? Boolean(pb.isCheckedIn) : true,
              isCompleted: pb ? Boolean(pb.isCompleted) : false,
              isCheckedOut: false,
              status: pb?.status && String(pb.status).toLowerCase() !== 'checkedout' ? pb.status : 'Confirmed',
              payments: restoredPayments.map((p, idx) => ({
                id: p.id || `pay-undo-${matchedUndoBooking.id}-${idx + 1}`,
                bookingId: matchedUndoBooking.id,
                amount: Number(p.amount) || 0,
                paymentMethod: p.paymentMethod,
                paymentType: p.paymentType,
                date: String(p.date || p.dateTime || undoDateStr).slice(0, 10),
                notes: p.notes,
              })),
              advanceAmount: totalRetained,
              amountPaid: totalRetained,
              discount: restoredDiscount,
              discountAmount: restoredDiscount,
              ...(pb?.gstRate !== undefined ? { gstRate: pb.gstRate } : {}),
              ...(pb?.isWithoutGst !== undefined ? { isWithoutGst: pb.isWithoutGst, gstInvoice: !pb.isWithoutGst } : {}),
              ...(pb?.roomRateIncludesGst !== undefined ? { roomRateIncludesGst: pb.roomRateIncludesGst } : {}),
              dueAmount: restoredStayBill.bill.balance,
              totalPayable: restoredStayBill.bill.grandTotal,
              totalAmount: restoredStayBill.bill.grandTotal,
              paymentStatus: restoredPayStatus,
            },
            matchedUndoBooking,
            ctx.nowIso,
            undoActor
          );
          stateData.bookings = bookingsList.map((b) => (b && b.id === matchedUndoBooking.id ? updatedBooking! : b));
        }

        // Invoice Credit Note Reversal
        const targetCheckoutInv =
          hotelInvoices.find(
            (inv) =>
              inv &&
              !inv.isSuperseded &&
              !inv.isCreditNote &&
              inv.invoiceType !== 'Credit Note' &&
              ((snap?.finalInvoiceId && inv.id === snap.finalInvoiceId) ||
                (!inv.isSeparateInvoice && (inv.bookingId === guest.id || inv.checkInId === guest.id)))
          ) || null;

        let creditNoteInvoice: AnyRec | null = null;
        if (targetCheckoutInv) {
          const targetIsFinalized = targetCheckoutInv.isFinalInvoice === true || targetCheckoutInv.invoiceStatus === 'Finalized';
          if (targetIsFinalized) {
            const creditNoteId = `CN-UNDO-${targetCheckoutInv.id}-${Date.now()}`;
            const creditNoteNumber = `CN/${targetCheckoutInv.invoiceNumber}`;
            const resolvedOrig = resolveConsistentInvoiceTotals(targetCheckoutInv);
            const origSub = Math.abs(resolvedOrig.subtotal);
            const origTaxable = Math.abs(resolvedOrig.taxableAmount);
            const origTax = Math.abs(resolvedOrig.totalTax);
            const origCgst = Math.abs(resolvedOrig.cgst);
            const origSgst = Math.abs(resolvedOrig.sgst);
            const origFinal = Math.abs(resolvedOrig.grandTotal);

            const reversedLedgerLines = Array.isArray(targetCheckoutInv.ledgerLines)
              ? targetCheckoutInv.ledgerLines
                  .filter((l: AnyRec) => l && l.type !== 'receipt')
                  .map((l: AnyRec) => ({ ...l, charges: -Math.abs(Number(l.charges || 0)), receipts: 0 }))
              : undefined;
            const reversedTaxRows = Array.isArray(targetCheckoutInv.taxRows)
              ? targetCheckoutInv.taxRows.map((tr: AnyRec) => ({
                  ...tr,
                  taxable: -Math.abs(Number(tr.taxable || 0)),
                  cgst: -Math.abs(Number(tr.cgst || 0)),
                  sgst: -Math.abs(Number(tr.sgst || 0)),
                  tax: -Math.abs(Number(tr.tax || 0)),
                }))
              : undefined;
            const reversedPaymentsAudit = Array.isArray(targetCheckoutInv.paymentHistory)
              ? targetCheckoutInv.paymentHistory.map((p: AnyRec) => ({ ...p }))
              : [];

            const snapshotBackfillFor = (inv: AnyRec): Record<string, any> => {
              const out: Record<string, any> = {};
              if (!inv.arrivalTime && guest.arrivalTime) out.arrivalTime = guest.arrivalTime;
              if (!inv.checkedOutDateTime && origCheckedOutDateTime) out.checkedOutDateTime = origCheckedOutDateTime;
              if (!inv.plannedCheckOutDate && origPlannedCheckOut && String(inv.checkOutDate || '').slice(0, 10) !== origPlannedCheckOut) {
                out.plannedCheckOutDate = origPlannedCheckOut;
                out.isEarlyCheckOut = true;
              }
              return out;
            };

            creditNoteInvoice = {
              ...targetCheckoutInv,
              ...snapshotBackfillFor(targetCheckoutInv),
              id: creditNoteId,
              hotelId,
              invoiceNumber: creditNoteNumber,
              invoiceType: 'Credit Note',
              isCreditNote: true,
              isSeparateInvoice: true,
              isFinalInvoice: true,
              invoiceStatus: 'Finalized',
              isSuperseded: false,
              supersededByInvoiceId: undefined,
              supersededByInvoiceNumber: undefined,
              supersededAt: undefined,
              parentInvoiceId: targetCheckoutInv.id,
              originalInvoiceNumber: targetCheckoutInv.invoiceNumber,
              reversedPayments: reversedPaymentsAudit,
              dateCreated: undoDateStr,
              date: undoDateStr,
              subtotal: -origSub,
              taxableAmount: -origTaxable,
              gst: -origTax,
              taxAmount: -origTax,
              cgst: -origCgst,
              sgst: -origSgst,
              finalAmount: -origFinal,
              totalAmount: -origFinal,
              advancePaid: 0,
              paidAmount: 0,
              amountPaid: 0,
              pendingAmount: 0,
              outstandingAmount: 0,
              isPaid: true,
              paymentStatus: 'Refunded',
              paymentHistory: [],
              ledgerLines: reversedLedgerLines,
              taxRows: reversedTaxRows,
              notes: `Credit Note / Reversal for Undo Check-Out of ${targetCheckoutInv.invoiceNumber} by ${undoActor} (${ctx.nowIso})`,
            };

            // Lock superseded original number in registry so it is NEVER reused
            if (targetCheckoutInv.invoiceNumber) {
              await deps.db.collection('invoice_registry').updateOne(
                { hotelId, invoiceNumberUpper: String(targetCheckoutInv.invoiceNumber).trim().toUpperCase() },
                {
                  $set: {
                    status: 'Superseded',
                    supersededByInvoiceId: creditNoteId,
                    supersededByInvoiceNumber: creditNoteNumber,
                    supersededAt: ctx.nowIso,
                    updatedAt: ctx.nowIso,
                  },
                }
              ).catch(() => {});
            }

            const supersededList = invoicesList.map((inv) => {
              if (!inv) return inv;
              if (inv.id === targetCheckoutInv.id) {
                return {
                  ...inv,
                  ...snapshotBackfillFor(inv),
                  isSuperseded: true,
                  invoiceStatus: 'Superseded',
                  supersededByInvoiceId: creditNoteId,
                  supersededByInvoiceNumber: creditNoteNumber,
                  supersededAt: ctx.nowIso,
                };
              }
              return inv;
            });
            stateData.invoices = deduplicateInvoicesByBooking([creditNoteInvoice as any, ...supersededList]);
          } else if (snap) {
            if (snap.hadInvoice && snap.invoice) {
              stateData.invoices = invoicesList.map((inv) =>
                inv && (inv.id === snap.invoice.id || inv.id === snap.finalInvoiceId) ? snap.invoice : inv
              );
            } else if (snap.finalInvoiceId) {
              stateData.invoices = invoicesList.filter((inv) => inv && inv.id !== snap.finalInvoiceId);
            }
          }
        }

        const auditEntry = {
          id: deps.generateAuditId('AUD-UNDO'),
          hotelId,
          timestamp: ctx.nowIso,
          dateTime: ctx.nowIso,
          action: 'Check-Out Reverted (Authoritative)',
          performedBy: `${undoActor} (${caller.role || 'Staff'})`,
          details: `Check-out of ${guest.guestName} (Room ${guest.roomNumber}) reverted by ${undoActor}.${
            creditNoteInvoice ? ` Finalized invoice ${targetCheckoutInv?.invoiceNumber} superseded via Credit Note ${creditNoteInvoice.invoiceNumber}.` : ''
          } Retained receipts: ₹${totalRetained}. Guest is In-House again.`,
        };
        stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

        const stayIdSet = new Set(
          [guest.id, guest.bookingId, matchedUndoBooking?.id, stayId].filter(Boolean).map(String)
        );
        const removedDraftInvoice = Boolean(
          !creditNoteInvoice && snap && !snap.hadInvoice && snap.finalInvoiceId
        );
        const stayInvoicesAfterUndo = (stateData.invoices as AnyRec[]).filter(
          (i) =>
            i &&
            (i.hotelId || 'hotel-1') === hotelId &&
            (stayIdSet.has(String(i.bookingId || '')) ||
              (creditNoteInvoice && i.id === creditNoteInvoice.id) ||
              (targetCheckoutInv && i.id === targetCheckoutInv.id) ||
              (snap?.invoice && i.id === snap.invoice.id))
        );
        const changedRoomsAfterUndo = (stateData.rooms as AnyRec[]).filter(
          (r) =>
            r &&
            (r.hotelId || 'hotel-1') === hotelId &&
            stayRoomNumbers.includes(String(r.number))
        );

        return {
          result: {
            status: 200,
            body: {
              success: true,
              mergeMode: removedDraftInvoice ? 'replace' : 'upsert',
              stateRevision: ctx.revision,
              checkin: restoredGuest,
              booking: updatedBooking,
              creditNote: creditNoteInvoice,
              retainedTotal: totalRetained,
              checkins: removedDraftInvoice
                ? (stateData.checkins as AnyRec[]).filter((c) => c && (c.hotelId || 'hotel-1') === hotelId)
                : [restoredGuest],
              bookings: removedDraftInvoice
                ? (stateData.bookings as AnyRec[]).filter((b) => b && (b.hotelId || 'hotel-1') === hotelId)
                : updatedBooking
                ? [updatedBooking]
                : [],
              rooms: removedDraftInvoice
                ? (stateData.rooms as AnyRec[]).filter((r) => r && (r.hotelId || 'hotel-1') === hotelId)
                : changedRoomsAfterUndo,
              invoices: removedDraftInvoice
                ? (stateData.invoices as AnyRec[]).filter((i) => i && (i.hotelId || 'hotel-1') === hotelId)
                : stayInvoicesAfterUndo,
              auditLogs: [auditEntry],
            },
          },
        };
      },
    });
    return committed.result;
  });
}
