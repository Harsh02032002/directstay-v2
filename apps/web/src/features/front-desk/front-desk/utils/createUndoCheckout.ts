import { Booking, GuestCheckIn, Invoice, ExtraCharge, PaymentRecord } from '@directstay/shared/types/pms';
import { showToast, showConfirmToast } from '@directstay/shared/lib/toast';
import { normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { callAuthoritativeBillingApi, generateIdempotencyKey, getClientKnownStateRevision, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import { buildStayBill, formatIstTime12h, resolveConsistentInvoiceTotals } from '@directstay/shared/billing/stayBilling';
import { getSettledFoodInvoiceSummaryForStay, mergeRetainedPaymentsOnUndoCheckout } from '@directstay/shared/billing/undoCheckoutLifecycle';
import type { createFinalizeCheckout } from '../utils/createFinalizeCheckout';

export function createUndoCheckout(model: ReturnType<typeof createFinalizeCheckout>) {
  const {
    rawCheckinsProp, hotelSettings, selectedHotelId, bookings, loggedInUser, currentRole, invoices,
    posOrders, waterBottles, rooms, onUpdateCheckins, onUpdateRooms, onUpdateBookings, onUpdateInvoices,
    onAddAuditLog,
  } = model;

  const CHECKOUT_UNDO_WINDOW_MS = 24 * 60 * 60 * 1000;

  const getUndoTimeLeftMs = (guest: GuestCheckIn): number => {
    if (!guest.checkedOutDateTime) return 0;
    const t = new Date(guest.checkedOutDateTime).getTime();
    if (!Number.isFinite(t)) return 0;
    return Math.max(0, CHECKOUT_UNDO_WINDOW_MS - (Date.now() - t));
  };

  const formatUndoTimeLeft = (ms: number): string => {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return `${h}h ${m}m`;
  };

  const isSameGuestPerson = (a: Partial<GuestCheckIn>, b: Partial<GuestCheckIn>): boolean => {
    const mobA = String(a.mobile || '').replace(/\D/g, '').slice(-10);
    const mobB = String(b.mobile || '').replace(/\D/g, '').slice(-10);
    if (mobA.length === 10 && mobA === mobB) return true;
    const nameA = String(a.guestName || '').trim().toLowerCase();
    const nameB = String(b.guestName || '').trim().toLowerCase();
    return Boolean(nameA && nameA === nameB);
  };

  const handleUndoCheckOut = async (guest: GuestCheckIn) => {
    if (getUndoTimeLeftMs(guest) <= 0) {
      showToast('Undo window (24 hours) is over for this check-out.', 'error');
      return;
    }
    const snap = (guest as any).checkoutUndoSnapshot || null;
    const stayRoomNumbers = Array.from(
      new Set([guest.roomNumber, ...(guest.bookedRooms || []).map(br => br.roomNumber)].filter(Boolean))
    );

    // Block undo ONLY if the room has been given to a DIFFERENT in-house guest meanwhile
    const conflict = rawCheckinsProp.find(
      c =>
        c.id !== guest.id &&
        !c.checkedOutDateTime &&
        !isSameGuestPerson(c, guest) &&
        [c.roomNumber, ...(c.bookedRooms || []).map(br => br.roomNumber)].some(rn => stayRoomNumbers.includes(rn))
    );
    if (conflict) {
      showToast(
        `Cannot undo: Room ${conflict.roomNumber} is currently occupied by another guest (${String(conflict.guestName || '').trim()}).`,
        'error'
      );
      return;
    }

    // If the exact same guest already has another active In-House entry in this room (e.g. manually re-checked-in earlier),
    // avoid creating two active rows for the same room: drop the duplicate or keep the active one cleanly.
    const sameGuestActive = rawCheckinsProp.find(
      c =>
        c.id !== guest.id &&
        !c.checkedOutDateTime &&
        isSameGuestPerson(c, guest) &&
        [c.roomNumber, ...(c.bookedRooms || []).map(br => br.roomNumber)].some(rn => stayRoomNumbers.includes(rn))
    );
    if (sameGuestActive) {
      showToast(
        `${String(guest.guestName || '').trim()} is already active In-House in Room ${guest.roomNumber}.`,
        'info'
      );
      return;
    }

    const ok = await showConfirmToast({
      title: 'Confirm Undo Check-Out',
      message: `Undo Check-Out for ${String(guest.guestName || '').trim()} (Room ${guest.roomNumber})?\nGuest will move back to In-House Guests, Room ${guest.roomNumber} becomes Occupied again, and checkout settlement / invoice will be reverted.`,
      confirmLabel: 'Yes, Undo Check-Out',
      cancelLabel: 'Cancel',
      severity: 'warning',
    });
    if (!ok) return;

    if (hasAuthSessionToken()) {
      const targetHotelId = guest.hotelId || hotelSettings?.id || selectedHotelId || 'hotel-1';
      const snapMatchedBooking =
        bookings.find(
          b =>
            b.id === guest.id ||
            ((guest as any).bookingId && b.id === (guest as any).bookingId) ||
            (snap?.booking?.id && b.id === snap.booking.id)
        ) || null;
      try {
        const authRes = await callAuthoritativeBillingApi<any>(
          `/api/billing/checkout/${encodeURIComponent(guest.id)}/undo`,
          {
            hotelId: targetHotelId,
            checkinId: guest.id,
            bookingId: snapMatchedBooking?.id || (guest as any).bookingId || guest.id,
          },
          {
            idempotencyKey: generateIdempotencyKey(`undo-${guest.id}`),
            expectedRevision: getClientKnownStateRevision(),
          }
        );
        publishAuthoritativeStatePatch({
          hotelId: targetHotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode,
          checkins: authRes.checkins,
          bookings: authRes.bookings,
          rooms: authRes.rooms,
          invoices: authRes.invoices,
          auditLogs: authRes.auditLogs,
        });
        showToast(
          `Check-Out undone: ${guest.guestName} is back In-House (Room ${guest.roomNumber}).`,
          'success'
        );
      } catch (err: any) {
        showToast(err?.message || 'Failed to undo check-out on server.', 'error');
      }
      return;
    }

    const nowIso = new Date().toISOString();
    const undoDateStr = nowIso.slice(0, 10);
    const undoActor = loggedInUser || currentRole || 'Front Desk';
    const origCheckedOutDateTime = String(guest.checkedOutDateTime || '').trim();
    const origDepartureTime = formatIstTime12h(origCheckedOutDateTime);
    const origArrivalTime = String(guest.arrivalTime || '').trim();
    const origPlannedCheckOut = String(
      (guest as any).plannedCheckOutDate || snap?.guest?.checkOutDate || snap?.booking?.checkOutDate || ''
    ).slice(0, 10);
    const {
      checkoutUndoSnapshot: _snap,
      checkedOutDateTime: _outAt,
      checkedOutBy: _outBy,
      ...rest
    } = guest as any;

    const matchedUndoBooking =
      bookings.find(
        b =>
          b.id === guest.id ||
          ((guest as any).bookingId && b.id === (guest as any).bookingId) ||
          (snap?.booking?.id && b.id === snap.booking.id)
      ) || null;

    // P0 FINANCIAL RULE: Separate Invoice Reversal (Credit Note) from Cash/UPI Refunds!
    // Undo Check-Out reverses the finalized Room Tax Invoice via CN/..., NOT the guest's cash/UPI payments.
    // Preserve ALL actual collected payment transactions intact unless an explicit refund is recorded.
    const restoredPayments: PaymentRecord[] = mergeRetainedPaymentsOnUndoCheckout({
      guestPayments: guest.payments,
      snapPayments: snap?.guest?.payments,
      bookingPayments: (matchedUndoBooking as any)?.payments,
    }) as PaymentRecord[];
    const restoredExtraCharges: ExtraCharge[] = Array.isArray(snap?.guest?.extraCharges)
      ? snap.guest.extraCharges
      : (guest.extraCharges || []).filter(ec => !String(ec?.id || '').startsWith('EC-FINE-'));
    const restoredDiscount =
      snap?.guest?.discount !== undefined
        ? Math.max(0, Number(snap.guest.discount) || 0)
        : Math.max(0, Number(guest.discount ?? guest.discountAmount ?? 0) || 0);

    // Recompute all scalar payment totals strictly from the retained payments[] array (preserving Cash & UPI receipts)
    const activeRetainedPayments = restoredPayments.filter(
      p => p && Number(p.amount) !== 0 && !String(p.notes || '').toLowerCase().includes('marked as due')
    );
    const restoredCashPaid = r2(
      activeRetainedPayments
        .filter(p => String(p.paymentMethod || '').toLowerCase().includes('cash'))
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const restoredOnlinePaid = r2(
      activeRetainedPayments
        .filter(p => !String(p.paymentMethod || '').toLowerCase().includes('cash'))
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const restoredAdvanceDeposit = r2(
      activeRetainedPayments
        .filter(p => p.paymentType === 'Advance Deposit')
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const totalRetainedCashAndOnline = r2(restoredCashPaid + restoredOnlinePaid);

    // Exclude already-finalized & paid separate Food Invoice (e.g. INV/2/2026-27-F) from the reopened Room Folio balance
    const undoSettledFood = getSettledFoodInvoiceSummaryForStay(invoices, [
      guest.id,
      (guest as any).bookingId,
      matchedUndoBooking?.id,
    ]);

    // Recalculate authoritative reopened Room Folio totals from restored charges + retained room payments via buildStayBill()
    const restoredDraftCheckin: GuestCheckIn = {
      ...rest,
      checkOutDate: snap?.guest?.checkOutDate || rest.checkOutDate,
      status: 'Active',
      isCheckedOut: false,
      payments: restoredPayments,
      extraCharges: restoredExtraCharges,
      discount: restoredDiscount,
      discountAmount: restoredDiscount,
      advanceAmount: restoredAdvanceDeposit > 0 ? restoredAdvanceDeposit : totalRetainedCashAndOnline,
      cashAmountPaid: restoredCashPaid,
      onlineAmountPaid: restoredOnlinePaid,
    } as GuestCheckIn;

    const restoredBillSettings = normalizeBillSettings(hotelSettings);
    const restoredStayBill = buildStayBill({
      booking: matchedUndoBooking
        ? {
            ...matchedUndoBooking,
            payments: restoredPayments as any,
            advanceAmount: totalRetainedCashAndOnline,
          }
        : null,
      checkin: restoredDraftCheckin,
      posOrders,
      waterBottles,
      rooms,
      settings: restoredBillSettings,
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

    const restoredTotal = restoredStayBill.bill.grandTotal;
    const restoredGst = restoredStayBill.bill.totalTax;
    const restoredPaidSum = restoredStayBill.bill.receipts;
    const restoredPending = restoredStayBill.bill.balance;
    const restoredRefundDue = restoredStayBill.bill.refundDue;
    const restoredPaymentStatus: Booking['paymentStatus'] =
      restoredTotal > 0 && restoredPending <= 0
        ? 'Fully Paid'
        : restoredPaidSum > 0
        ? 'Partially Paid'
        : 'Unpaid';

    const restoredGuest: GuestCheckIn = {
      ...restoredDraftCheckin,
      totalAmount: restoredTotal,
      finalAmount: restoredTotal,
      gstAmount: restoredGst,
      pendingAmount: restoredPending,
      ...({ refundDue: restoredRefundDue } as any),
      checkoutUndoneAt: nowIso,
      checkoutUndoneBy: undoActor,
    } as GuestCheckIn;

    onUpdateCheckins(rawCheckinsProp.map(c => (c.id === guest.id ? restoredGuest : c)));

    // Rooms: back to their pre-checkout state (Occupied)
    onUpdateRooms(
      rooms.map(r => {
        if (!stayRoomNumbers.includes(r.number)) return r;
        const prior = (snap?.rooms || []).find((pr: any) => pr.number === r.number);
        return {
          ...r,
          status: (prior?.status && prior.status !== 'Dirty' ? prior.status : 'Occupied') as any,
          cleaningStatus: (prior?.cleaningStatus || 'Clean') as any,
        };
      })
    );

    // Booking: back to checked-in with recalculated payments, amountPaid, dueAmount, totalAmount & paymentStatus
    onUpdateBookings(
      bookings.map(b => {
        const pb = snap?.booking;
        const isThis =
          b.id === guest.id ||
          ((guest as any).bookingId && b.id === (guest as any).bookingId) ||
          (pb?.id && b.id === pb.id);
        if (!isThis) return b;
        return {
          ...b,
          checkOutDate: pb?.checkOutDate || b.checkOutDate,
          isCheckedIn: pb ? Boolean(pb.isCheckedIn) : true,
          isCompleted: pb ? Boolean(pb.isCompleted) : false,
          isCheckedOut: false,
          status: (pb?.status && String(pb.status).toLowerCase() !== 'checkedout' ? pb.status : 'Confirmed') as any,
          payments: restoredPayments.map((p, idx) => ({
            id: p.id || `pay-undo-${b.id}-${idx + 1}`,
            bookingId: b.id,
            amount: Number(p.amount) || 0,
            paymentMethod: p.paymentMethod,
            paymentType: p.paymentType,
            date: String((p as any).date || p.dateTime || undoDateStr).slice(0, 10),
            notes: p.notes,
          })),
          advanceAmount: totalRetainedCashAndOnline,
          amountPaid: totalRetainedCashAndOnline,
          dueAmount: restoredPending,
          totalAmount: restoredTotal,
          paymentStatus: restoredPaymentStatus,
        } as any;
      })
    );

    // Invoice handling on Undo Check-Out:
    // NEVER silently overwrite or delete a Finalized invoice.
    // Instead, supersede the finalized invoice with an auditable Credit Note (CN/...) preserving all original financial fields.
    const targetCheckoutInv = invoices.find(
      inv =>
        inv &&
        !inv.isSuperseded &&
        !(inv as any).isCreditNote &&
        inv.invoiceType !== 'Credit Note' &&
        ((snap?.finalInvoiceId && inv.id === snap.finalInvoiceId) ||
          (!inv.isSeparateInvoice && (inv.bookingId === guest.id || inv.checkInId === guest.id)))
    );

    if (targetCheckoutInv) {
      const targetIsFinalized =
        targetCheckoutInv.isFinalInvoice === true || targetCheckoutInv.invoiceStatus === 'Finalized';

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
              .filter((l: any) => l && l.type !== 'receipt')
              .map((l: any) => ({
                ...l,
                charges: -Math.abs(Number(l.charges || 0)),
                receipts: 0,
              }))
          : undefined;
        const reversedTaxRows = Array.isArray(targetCheckoutInv.taxRows)
          ? targetCheckoutInv.taxRows.map((tr: any) => ({
              ...tr,
              taxable: -Math.abs(Number(tr.taxable || 0)),
              cgst: -Math.abs(Number(tr.cgst || 0)),
              sgst: -Math.abs(Number(tr.sgst || 0)),
              tax: -Math.abs(Number(tr.tax || 0)),
            }))
          : undefined;
        const reversedPaymentsAudit = Array.isArray(targetCheckoutInv.paymentHistory)
          ? targetCheckoutInv.paymentHistory.map((p: any) => ({ ...p }))
          : [];

        const snapshotBackfillFor = (inv: Invoice): Partial<Invoice> => {
          const anyI = inv as any;
          const out: Record<string, any> = {};
          if (!anyI.arrivalTime && origArrivalTime) out.arrivalTime = origArrivalTime;
          if (!anyI.departureTime && !anyI.checkOutTime && origDepartureTime) {
            out.departureTime = origDepartureTime;
            out.checkOutTime = origDepartureTime;
          }
          if (!anyI.checkedOutDateTime && origCheckedOutDateTime) {
            out.checkedOutDateTime = origCheckedOutDateTime;
          }
          if (!anyI.plannedCheckOutDate && origPlannedCheckOut && String(inv.checkOutDate || '').slice(0, 10) !== origPlannedCheckOut) {
            out.plannedCheckOutDate = origPlannedCheckOut;
            out.isEarlyCheckOut = true;
          }
          return out;
        };

        const creditNoteInvoice: Invoice = {
          ...targetCheckoutInv,
          ...snapshotBackfillFor(targetCheckoutInv),
          id: creditNoteId,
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
          ...({
            originalInvoiceNumber: targetCheckoutInv.invoiceNumber,
            reversedPayments: reversedPaymentsAudit,
          } as any),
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
          notes: `Credit Note / Reversal for Undo Check-Out of ${targetCheckoutInv.invoiceNumber} by ${undoActor} (${nowIso})`,
        };

        const supersededInvoices = invoices.map(inv => {
          if (inv.id === targetCheckoutInv.id) {
            return {
              ...inv,
              ...snapshotBackfillFor(inv),
              isSuperseded: true,
              invoiceStatus: 'Superseded' as const,
              supersededByInvoiceId: creditNoteId,
              supersededByInvoiceNumber: creditNoteNumber,
              supersededAt: nowIso,
            };
          }
          // Freeze missing snapshot timestamp metadata on historical invoices of this stay (e.g. INV/...-F)
          // before guest.checkedOutDateTime is cleared, without altering any financial amounts or status.
          const belongsToStay =
            inv &&
            !(inv as any).isCreditNote &&
            inv.invoiceType !== 'Credit Note' &&
            (inv.bookingId === guest.id || inv.checkInId === guest.id || (matchedUndoBooking && inv.bookingId === matchedUndoBooking.id));
          if (belongsToStay) {
            const backfill = snapshotBackfillFor(inv);
            if (Object.keys(backfill).length > 0) {
              return { ...inv, ...backfill };
            }
          }
          return inv;
        });
        onUpdateInvoices([creditNoteInvoice, ...supersededInvoices]);
      } else if (snap) {
        if (snap.hadInvoice && snap.invoice) {
          onUpdateInvoices(
            invoices.map(inv =>
              inv.id === snap.invoice.id || inv.id === snap.finalInvoiceId ? (snap.invoice as Invoice) : inv
            )
          );
        } else if (snap.finalInvoiceId) {
          onUpdateInvoices(invoices.filter(inv => inv.id !== snap.finalInvoiceId));
        }
      }
    }

    onAddAuditLog(
      'Check-Out Reverted',
      `Check-out of ${guest.guestName} (Room ${guest.roomNumber}) was reverted by ${undoActor} within the 24-hour undo window.${
        targetCheckoutInv && (targetCheckoutInv.isFinalInvoice || targetCheckoutInv.invoiceStatus === 'Finalized')
          ? ` Finalized invoice ${targetCheckoutInv.invoiceNumber} superseded via Credit Note CN/${targetCheckoutInv.invoiceNumber}.`
          : ''
      } Guest is In-House again.`
    );
    showToast(`Check-Out undone: ${guest.guestName} is back In-House (Room ${guest.roomNumber}).`, 'success');
  };

  return {
    ...model,
    getUndoTimeLeftMs, isSameGuestPerson, handleUndoCheckOut, formatUndoTimeLeft,
  };
}
