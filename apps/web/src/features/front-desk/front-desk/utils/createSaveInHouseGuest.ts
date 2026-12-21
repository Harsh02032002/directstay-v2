import { Booking, GuestCheckIn, Invoice, PaymentRecord } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { callAuthoritativeBillingApi, generateIdempotencyKey, checkoutEditVersion, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import { SplitMode } from '../utils/paymentTypes';
import type { createInHouseEditActions } from '../utils/createInHouseEditActions';

export function createSaveInHouseGuest(model: ReturnType<typeof createInHouseEditActions>) {
  const {
    editingInHouseGuest, editGuestName, editGuestMobile, editGuestRoomNo, rooms, checkins,
    editGuestCheckInDate, editGuestCheckOutDate, computeEditGuestBill, editHybridPay, SPLIT_MODES,
    editSplit, editSplitOtherLabel, editGuestPaymentMethod, editCustomPayLabel, editPaymentDirty,
    normalizeSplitMode, editGuestAdvance, checkoutRevisionSavingRef, setIsSavingCheckoutRevision,
    checkoutRevisionIntentRef, hotelSettings, selectedHotelId, editGuestEmail, editGuestCompanyName,
    editGuestGstNumber, editGuestAddress, editGuestIdType, editGuestIdNumber, editGuestNumGuests,
    editGuestRoomRate, editGuestGstMode, editGuestHasExtraBed, editGuestExtraBedCount,
    editGuestExtraBedRate, editGuestHasExtraPerson, editGuestExtraPersonCount, editGuestExtraPersonRate,
    editGuestExtraCharges, setEditingInHouseGuest, setSelectedBookingForInvoice, onSelectSubTab,
    editGuestBookingType, editGuestBookingSource, onUpdateCheckins, editExtraChargesDirty,
    cancelLinkedPosOrdersForRemovedCharges, bookings, onUpdateBookings, invoices, onUpdateInvoices,
    onUpdateRooms, onAddAuditLog, resolveNightRates,
  } = model;

  const applyEditInHouseGuestChanges = (openInvoiceAfterSave = false) => {
    if (!editingInHouseGuest) return;
    if (!editGuestName.trim() || !editGuestMobile.trim() || !editGuestRoomNo.trim()) {
      showToast('Guest Name, Mobile, and Room Number are required.', 'warning');
      return;
    }

    const prevRoomNo = editingInHouseGuest.roomNumber;
    if (editGuestRoomNo !== prevRoomNo) {
      const targetRoom = rooms.find(r => r.number === editGuestRoomNo);
      if (!targetRoom) {
        showToast(`Room ${editGuestRoomNo} does not exist.`, 'error');
        return;
      }
      const otherOccupant = checkins.find(
        c =>
          c.id !== editingInHouseGuest.id &&
          !c.checkedOutDateTime &&
          c.status !== 'Checked-Out' &&
          c.status !== 'Departed' &&
          (c.roomNumber === editGuestRoomNo || (c.bookedRooms || []).some(br => br.roomNumber === editGuestRoomNo))
      );
      if (otherOccupant) {
        showToast(`Room ${editGuestRoomNo} is currently occupied by ${otherOccupant.guestName || 'another guest'}.`, 'error');
        return;
      }
    }

    const d1 = new Date(editGuestCheckInDate);
    const d2 = new Date(editGuestCheckOutDate);
    if (d2 < d1) {
      showToast('Check-out date cannot be earlier than check-in date.', 'warning');
      return;
    }
    const targetRoomObj = rooms.find(r => r.number === editGuestRoomNo);
    // The bookedRooms entry being edited/moved is the one for the old room (falls back to the first one).
    const movedRoomIdx = (list: Array<{ roomNumber?: string }> | undefined) => {
      const i = (list || []).findIndex(br => String(br?.roomNumber || '') === String(prevRoomNo || ''));
      return i >= 0 ? i : 0;
    };
    // A stay's room list is the rooms in its bookedRooms; every place that lists rooms must say the same.
    const roomsOfStay = (list: Array<{ roomNumber?: string }> | undefined) => {
      const out = Array.from(new Set((list || []).map(br => String(br?.roomNumber || '').trim()).filter(Boolean)));
      return out.length > 0 ? out : [editGuestRoomNo];
    };
    const editCalc = computeEditGuestBill();
    if (!editCalc) return;
    // Nights as the bill counts them (6 AM night-audit rule), so the saved stay and the bill always agree.
    const stayNights = Math.max(
      1,
      Number(editCalc.nights) || Math.ceil(Math.abs(d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) || 1
    );

    const {
      bill: editBill,
      discountVal,
      gstRate: dynamicGstPercent,
      gstAmt: gstTax,
      grandTotal: newTotalAmount,
      isInclusive,
      roomCharges: roomRentTotal,
      extraBedCharges: extraBedTotal,
      effectiveExtraBedNights,
      effectiveExtraPersonNights,
      extraPersonChargeApplied: editExtraPersonApplied,
    } = editCalc;

    // Payment reconciliation:
    // - If payment fields were NOT modified in the modal, preserve existing payments[], IDs, types & scalar fields byte-for-byte!
    // - If payment fields WERE modified, reconcile cleanly by mode (preserving existing payment IDs where modes match)
    //   and NEVER double-count cashAmountPaid/onlineAmountPaid on top of payments[].
    const splitEntries = editHybridPay
      ? SPLIT_MODES.map(m => ({ mode: m, amount: r2(Math.max(0, Number(editSplit[m]) || 0)) })).filter(e => e.amount > 0)
      : [];
    const splitMethodLabel = (m: SplitMode): string =>
      m === 'Other' ? (editSplitOtherLabel.trim() || 'Other') : m;
    const resolvedSingleEditMethod =
      editGuestPaymentMethod === 'Custom'
        ? (editCustomPayLabel.trim() || 'Custom')
        : editGuestPaymentMethod;

    let nextPayments: PaymentRecord[] | undefined = editingInHouseGuest.payments;
    let nextAdvanceAmount = editingInHouseGuest.advanceAmount ?? 0;
    let nextCashAmountPaid = editingInHouseGuest.cashAmountPaid ?? 0;
    let nextOnlineAmountPaid = editingInHouseGuest.onlineAmountPaid ?? 0;
    let effectiveMethod: any = editingInHouseGuest.paymentMethod || 'Cash';
    let effectiveSummaryMethod: string = String(editingInHouseGuest.paymentMethod || 'Cash');
    let totalPaidFinal = r2(editCalc.totalPaid);

    if (editPaymentDirty) {
      const nowIsoPay = new Date().toISOString();
      const existingPays = Array.isArray(editingInHouseGuest.payments) ? editingInHouseGuest.payments : [];
      const findExistingForMode = (modeKey: SplitMode) =>
        existingPays.find(p => p && normalizeSplitMode(p.paymentMethod) === modeKey);

      const desiredTotal = editHybridPay
        ? r2(splitEntries.reduce((s, e) => s + e.amount, 0))
        : r2(Math.max(0, Number(editGuestAdvance) || 0));
      totalPaidFinal = desiredTotal;

      if (editHybridPay) {
        const biggestSplit = splitEntries.reduce(
          (best, e) => (e.amount > best.amount ? e : best),
          { mode: 'Cash' as SplitMode, amount: -1 }
        );
        effectiveMethod = biggestSplit.mode === 'Bank' ? 'Online' : splitMethodLabel(biggestSplit.mode);
        effectiveSummaryMethod =
          splitEntries.length > 0
            ? splitEntries.map(e => `${splitMethodLabel(e.mode)} ₹${e.amount}`).join(' + ')
            : 'Cash';
        nextPayments = splitEntries.map((e, idx) => {
          const prevRec = findExistingForMode(e.mode);
          return {
            id: prevRec?.id || `PAY-${editingInHouseGuest.id}-adv-${e.mode.toLowerCase()}-${idx + 1}`,
            amount: e.amount,
            paymentMethod: (e.mode === 'Bank' ? 'Bank' : splitMethodLabel(e.mode)) as any,
            paymentType: (prevRec?.paymentType || 'Advance Deposit') as any,
            dateTime: prevRec?.dateTime || nowIsoPay,
            date: String(prevRec?.date || prevRec?.dateTime || editGuestCheckInDate || nowIsoPay).slice(0, 10),
            notes: prevRec?.notes || `Hybrid payment: ₹${e.amount} via ${splitMethodLabel(e.mode)}`,
          };
        });
      } else {
        effectiveMethod = resolvedSingleEditMethod;
        effectiveSummaryMethod = resolvedSingleEditMethod;
        if (desiredTotal > 0) {
          const modeKey = normalizeSplitMode(resolvedSingleEditMethod);
          const prevRec = findExistingForMode(modeKey) || existingPays[0];
          nextPayments = [
            {
              id: prevRec?.id || `PAY-${editingInHouseGuest.id}-adv`,
              amount: desiredTotal,
              paymentMethod: (editGuestPaymentMethod === 'Online' ? 'Bank' : resolvedSingleEditMethod) as any,
              paymentType: 'Advance Deposit' as const,
              dateTime: prevRec?.dateTime || nowIsoPay,
              date: String(prevRec?.date || prevRec?.dateTime || editGuestCheckInDate || nowIsoPay).slice(0, 10),
              notes: prevRec?.notes || `Advance paid (${resolvedSingleEditMethod})`,
            },
          ];
        } else {
          nextPayments = [];
        }
      }
      // Keep scalar fields consistent with payments[] so folioCollector & DailyCollectionSheet never double-count
      nextAdvanceAmount = desiredTotal;
      nextCashAmountPaid = 0;
      nextOnlineAmountPaid = 0;
    } else if (Array.isArray(editingInHouseGuest.payments) && editingInHouseGuest.payments.length > 1) {
      effectiveSummaryMethod = editingInHouseGuest.payments
        .filter(p => p && Number(p.amount) > 0)
        .map(p => `${p.paymentMethod} ₹${Number(p.amount)}`)
        .join(' + ');
    }

    const newPendingAmount = Math.max(0, r2(newTotalAmount - totalPaidFinal));

    // For already checked-out stays with an active backend session, route exclusively through
    // POST /api/billing/checkout/:stayId/revise FIRST so local state & /api/db/sync never race
    // with the authoritative invoice revision (prevents 409 conflicts and stale reverts).
    const checkedOutAlready = Boolean(
      editingInHouseGuest.checkedOutDateTime ||
      String(editingInHouseGuest.status || '').toLowerCase().includes('checked out')
    );
    if (checkedOutAlready && hasAuthSessionToken()) {
      if (checkoutRevisionSavingRef.current) return;
      checkoutRevisionSavingRef.current = true;
      setIsSavingCheckoutRevision(true);
      const idempotencyKey = checkoutRevisionIntentRef.current ??= generateIdempotencyKey('EDIT-CO');
      const reviseHotelId = editingInHouseGuest.hotelId || (hotelSettings as any)?.id || selectedHotelId;
      const paySource = (editPaymentDirty ? nextPayments : editingInHouseGuest.payments) || [];
      callAuthoritativeBillingApi<any>(
        `/api/billing/checkout/${encodeURIComponent(editingInHouseGuest.id)}/revise`,
        {
          hotelId: reviseHotelId,
          guestName: editGuestName.trim(),
          mobile: editGuestMobile.trim(),
          emailAddress: editGuestEmail.trim() || undefined,
          companyName: editGuestCompanyName.trim() || undefined,
          gstNumber: editGuestGstNumber.trim().toUpperCase() || undefined,
          address: editGuestAddress.trim(),
          idType: editGuestIdType,
          idNumber: editGuestIdNumber.trim(),
          numberOfGuests: Number(editGuestNumGuests) || 1,
          checkInDate: editGuestCheckInDate,
          checkOutDate: editGuestCheckOutDate,
          roomRate: Number(editGuestRoomRate) || 0,
          gstMode: editGuestGstMode,
          exemptionReason: editGuestGstMode === 'non_gst' ? 'Non-GST Bill of Supply' : undefined,
          hasExtraBed: editGuestHasExtraBed,
          extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
          extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
          extraBedNights: effectiveExtraBedNights,
          hasExtraPerson: editGuestHasExtraPerson,
          extraPersonCount: editGuestHasExtraPerson ? Math.max(1, Number(editGuestExtraPersonCount) || 1) : 0,
          extraPersonRate: Math.max(0, Number(editGuestExtraPersonRate) || 0),
          extraPersonNights: effectiveExtraPersonNights,
          discount: discountVal,
          extraCharges: editGuestExtraCharges || [],
          payments: paySource
            .filter((p) => p && Number(p.amount) > 0)
            .map((p) => ({
              id: p.id,
              amount: Number(p.amount) || 0,
              method: p.paymentMethod || (p as any).method || 'Cash',
              paymentType: p.paymentType || 'Settle Balance',
              dateTime: p.dateTime || (p as any).date,
              notes: p.notes,
            })),
          expectedCheckoutEntities: { checkin: checkoutEditVersion(editingInHouseGuest) },
        },
        { idempotencyKey }
      )
        .then((saved) => {
          publishAuthoritativeStatePatch({
            hotelId: reviseHotelId,
            stateRevision: saved?.stateRevision,
            mergeMode: saved?.mergeMode,
            invoices: saved?.invoices,
            checkins: saved?.checkins,
            bookings: saved?.bookings,
            auditLogs: saved?.auditLogs,
          });
          const billed = Number(saved?.invoice?.totalAmount || saved?.bill?.grandTotal || 0);
          const due = Number(saved?.invoice?.pendingAmount ?? saved?.bill?.balance ?? 0);
          showToast(
            `Checked-out bill revised. Billing ₹${billed.toLocaleString('en-IN')}, pending ₹${due.toLocaleString('en-IN')}.`,
            'success'
          );
          checkoutRevisionIntentRef.current = null;
          setEditingInHouseGuest(null);
          if (openInvoiceAfterSave) {
            const matchedRevBooking =
              (Array.isArray(saved?.bookings)
                ? saved.bookings.find((b: any) => b && (b.id === editingInHouseGuest.id || b.id === editingInHouseGuest.bookingId))
                : null) ||
              ({
                id: editingInHouseGuest.id,
                guestName: editGuestName.trim(),
                mobile: editGuestMobile.trim(),
                roomNumber: editGuestRoomNo,
                roomType: (targetRoomObj?.category || editingInHouseGuest.roomType || 'Standard') as any,
                checkInDate: editGuestCheckInDate,
                checkOutDate: editGuestCheckOutDate,
                nights: stayNights,
                bookingAmount: billed,
                advanceAmount: totalPaidFinal,
                status: 'Checked Out',
                isCheckedIn: false,
              } as unknown as Booking);
            setSelectedBookingForInvoice(matchedRevBooking);
            onSelectSubTab('billing');
          }
        })
        .catch((err: any) => {
          showToast(err?.message || 'Checked-out bill could not be revised on the server.', 'error');
        })
        .finally(() => {
          checkoutRevisionSavingRef.current = false;
          setIsSavingCheckoutRevision(false);
        });
      return;
    }

    const updatedCheckin: GuestCheckIn = {
      ...editingInHouseGuest,
      guestName: editGuestName.trim(),
      mobile: editGuestMobile.trim(),
      emailAddress: editGuestEmail.trim() || undefined,
      address: editGuestAddress.trim(),
      companyName: editGuestCompanyName.trim() || undefined,
      gstNumber: editGuestGstNumber.trim().toUpperCase() || undefined,
      ...({
        bookingType: editGuestBookingType,
        bookingCategory:
          editGuestBookingType === 'Event / Banquet'
            ? 'event'
            : editGuestBookingType.toLowerCase(),
        bookingSource: editGuestBookingSource,
      } as any),
      idType: editGuestIdType,
      idNumber: editGuestIdNumber.trim(),
      aadhaarNumber: editGuestIdType === 'Aadhaar' ? editGuestIdNumber.trim() : editingInHouseGuest.aadhaarNumber,
      passportNumber: editGuestIdType === 'Passport' ? editGuestIdNumber.trim() : editingInHouseGuest.passportNumber,
      roomNumber: editGuestRoomNo,
      roomType: (targetRoomObj?.category || editingInHouseGuest.roomType || 'Standard') as any,
      checkInDate: editGuestCheckInDate,
      checkOutDate: editGuestCheckOutDate,
      nights: stayNights,
      numGuests: Number(editGuestNumGuests) || 1,
      roomRate: Number(editGuestRoomRate) || 0,
      nightRates: resolveNightRates(),
      roomRateIncludesGst: isInclusive,
      isWithoutGst: editGuestGstMode === 'non_gst',
      gstRate: dynamicGstPercent,
      gstAmount: gstTax,
      hasExtraBed: editGuestHasExtraBed,
      extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
      extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
      extraBedNights: effectiveExtraBedNights,
      extraBedTotal: extraBedTotal,
      hasExtraPerson: editGuestHasExtraPerson,
      extraPersonCount: editGuestHasExtraPerson ? Math.max(1, Number(editGuestExtraPersonCount) || 1) : 0,
      extraPersonRate: Math.max(0, Number(editGuestExtraPersonRate) || 0),
      extraPersonNights: effectiveExtraPersonNights,
      extraPersonChargeApplied: editExtraPersonApplied,
      extraCharges: editGuestExtraCharges,
      discount: discountVal,
      discountAmount: discountVal,
      paymentMethod: effectiveMethod,
      payments: nextPayments,
      totalAmount: newTotalAmount,
      finalAmount: newTotalAmount,
      advanceAmount: nextAdvanceAmount,
      cashAmountPaid: nextCashAmountPaid,
      onlineAmountPaid: nextOnlineAmountPaid,
      pendingAmount: newPendingAmount,
      bookedRooms:
        editingInHouseGuest.bookedRooms && editingInHouseGuest.bookedRooms.length > 0
          ? editingInHouseGuest.bookedRooms.map((br, idx) =>
              idx === movedRoomIdx(editingInHouseGuest.bookedRooms)
                ? {
                    ...br,
                    roomNumber: editGuestRoomNo,
                    category: (targetRoomObj?.category || br.category) as any,
                    rate: Number(editGuestRoomRate) || br.rate,
                    guestsCount: Number(editGuestNumGuests) || br.guestsCount,
                    hasExtraBed: editGuestHasExtraBed,
                    extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
                    extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
                    extraBedTotal: extraBedTotal,
                    totalRoomAmount: newTotalAmount
                  }
                : br
            )
          : [{
              roomNumber: editGuestRoomNo,
              category: (targetRoomObj?.category || editingInHouseGuest.roomType || 'Standard') as any,
              rate: Number(editGuestRoomRate) || 0,
              adults: Number(editGuestNumGuests) || 1,
              guestsCount: Number(editGuestNumGuests) || 1,
              hasExtraBed: editGuestHasExtraBed,
              extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
              extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
              extraBedTotal: extraBedTotal,
              totalRoomAmount: newTotalAmount
            }]
    };

    // Older check-ins may also carry a roomNumbers list; keep it in step so the old room is freed.
    if (Array.isArray((editingInHouseGuest as any).roomNumbers)) {
      (updatedCheckin as any).roomNumbers = roomsOfStay(updatedCheckin.bookedRooms);
    }

    onUpdateCheckins(checkins.map(c => (c.id === editingInHouseGuest.id ? updatedCheckin : c)));
    if (editExtraChargesDirty) {
      const removedExtras = (editingInHouseGuest.extraCharges || []).filter(
        (orig) => !editGuestExtraCharges.some((cur) => cur.id === orig.id)
      );
      if (removedExtras.length > 0) {
        cancelLinkedPosOrdersForRemovedCharges(removedExtras);
      }
    }

    // Sync matching Booking record if exists (preserving existing payments when payment was not edited)
    let matchedBookingObj: Booking | null = null;
    const linkedStayIds = new Set(
      [editingInHouseGuest.id, (editingInHouseGuest as any).bookingId, (editingInHouseGuest as any).bookingNo]
        .filter(Boolean)
        .map(String)
    );
    const updatedBookings = bookings.map(b => {
      if (
        linkedStayIds.has(String(b.id)) ||
        (Boolean((b as any).bookingNo) && linkedStayIds.has(String((b as any).bookingNo))) ||
        (b.roomNumber === prevRoomNo && !b.isCompleted && b.guestName === editingInHouseGuest.guestName)
      ) {
        const syncedB: Booking = {
          ...b,
          guestName: editGuestName.trim(),
          mobile: editGuestMobile.trim(),
          email: editGuestEmail.trim() || b.email,
          address: editGuestAddress.trim() || b.address,
          companyName: editGuestCompanyName.trim() || b.companyName,
          bookingSource: (editGuestBookingSource || b.bookingSource) as any,
          ...({
            bookingType: editGuestBookingType,
            bookingCategory:
              editGuestBookingType === 'Event / Banquet'
                ? 'event'
                : editGuestBookingType.toLowerCase(),
          } as any),
          aadhaarNumber: editGuestIdType === 'Aadhaar' ? editGuestIdNumber.trim() : b.aadhaarNumber,
          roomNumber: editGuestRoomNo,
          roomType: (targetRoomObj?.category || b.roomType) as any,
          bookedRooms: b.bookedRooms && b.bookedRooms.length > 0
            ? b.bookedRooms.map((br, idx) =>
                idx === movedRoomIdx(b.bookedRooms)
                  ? {
                      ...br,
                      roomNumber: editGuestRoomNo,
                      category: (targetRoomObj?.category || br.category) as any,
                      rate: Number(editGuestRoomRate) || br.rate,
                      hasExtraBed: editGuestHasExtraBed,
                      extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
                      extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
                      extraBedTotal: extraBedTotal,
                      totalRoomAmount: newTotalAmount,
                    }
                  : br
              )
            : [{
                roomNumber: editGuestRoomNo,
                category: (targetRoomObj?.category || b.roomType || 'Standard') as any,
                rate: Number(editGuestRoomRate) || b.bookingAmount || 0,
                originalRate: Number(editGuestRoomRate) || b.bookingAmount || 0,
                discountAmountOfRoom: 0,
                guestsCount: Number(editGuestNumGuests) || b.adults || 1,
                extraGuestsCount: 0,
                extraPersonChargeApplied: Number(b.extraPersonChargeApplied || 0),
                totalRoomAmount: newTotalAmount
              }],
          checkInDate: editGuestCheckInDate,
          checkOutDate: editGuestCheckOutDate,
          nights: stayNights,
          adults: Number(editGuestNumGuests) || b.adults,
          hasExtraBed: editGuestHasExtraBed,
          extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
          extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
          extraBedNights: effectiveExtraBedNights,
          extraBedTotal: extraBedTotal,
          hasExtraPerson: editGuestHasExtraPerson,
          extraPersonCount: editGuestHasExtraPerson ? Math.max(1, Number(editGuestExtraPersonCount) || 1) : 0,
          extraPersonRate: Math.max(0, Number(editGuestExtraPersonRate) || 0),
          extraPersonNights: effectiveExtraPersonNights,
          extraPersonChargeApplied: editExtraPersonApplied,
          roomSubtotal: roomRentTotal,
          bookingAmount: roomRentTotal,
          ...({ discount: discountVal, discountAmount: discountVal } as any),
          roomRateIncludesGst: isInclusive,
          isWithoutGst: editGuestGstMode === 'non_gst',
          gstRate: dynamicGstPercent,
          gstAmount: gstTax,
          totalAmount: newTotalAmount,
          totalPayable: newTotalAmount,
          dueAmount: newPendingAmount,
          ...(editPaymentDirty
            ? {
                paymentMethod: effectiveMethod,
                advanceAmount: totalPaidFinal,
                amountPaid: totalPaidFinal,
                payments: (nextPayments || []).map(p => ({
                  ...p,
                  bookingId: b.id,
                })) as any,
              }
            : {}),
        };
        // The room rack reads roomNumbers too: if it kept the old room the guest showed in both rooms.
        (syncedB as any).roomNumbers = roomsOfStay(syncedB.bookedRooms);
        matchedBookingObj = syncedB;
        return syncedB;
      }
      return b;
    });
    onUpdateBookings(updatedBookings);

    // Sync ONLY active provisional (non-finalized) stay invoice using centralized buildStayBill() output.
    // Historical / finalized / superseded invoices are strictly immutable and NEVER silently modified!
    const hasMutableStayInvoice = invoices.some(
      inv =>
        (inv.bookingId === editingInHouseGuest.id || inv.checkInId === editingInHouseGuest.id) &&
        !inv.isFinalInvoice &&
        !inv.isSuperseded &&
        !inv.isSeparateInvoice &&
        inv.invoiceStatus !== 'Finalized'
    );
    if (hasMutableStayInvoice) {
      const updatedInvoices = invoices.map(inv => {
        if (
          (inv.bookingId === editingInHouseGuest.id || inv.checkInId === editingInHouseGuest.id) &&
          !inv.isFinalInvoice &&
          !inv.isSuperseded &&
          !inv.isSeparateInvoice &&
          inv.invoiceStatus !== 'Finalized'
        ) {
          const isInvWithoutGst = editGuestGstMode === 'non_gst';
          const invPending = Math.max(0, r2(editBill.grandTotal - totalPaidFinal));
          return {
            ...inv,
            isWithoutGst: isInvWithoutGst,
            gstRate: dynamicGstPercent,
            roomRateIncludesGst: isInclusive,
            invoiceType: isInvWithoutGst ? 'Bill of Supply' : 'Booking Invoice',
            guestName: editGuestName.trim(),
            guestMobile: editGuestMobile.trim(),
            roomNumber: editGuestRoomNo,
            roomNumbers: [editGuestRoomNo],
            checkInDate: editGuestCheckInDate,
            checkOutDate: editGuestCheckOutDate,
            nights: stayNights,
            roomCharges: editBill.legacy.roomCharges,
            extraBedCharges: editBill.legacy.extraBedCharges,
            extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
            extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
            extraPersonCharges: editBill.legacy.extraPersonCharges,
            earlyCheckInCharges: editBill.legacy.earlyCheckInCharges,
            lateCheckOutCharges: editBill.legacy.lateCheckOutCharges,
            foodCharges: editBill.legacy.foodCharges,
            waterCharges: editBill.legacy.waterCharges,
            laundryCharges: editBill.legacy.laundryCharges,
            serviceCharges: editBill.legacy.serviceCharges,
            otherCharges: editBill.legacy.otherCharges,
            fineCharges: editBill.legacy.fineCharges,
            discount: editBill.discount,
            subtotal: editBill.subtotal,
            taxableAmount: editBill.taxableAmount,
            gst: editBill.totalTax,
            cgst: editBill.cgst,
            sgst: editBill.sgst,
            taxAmount: editBill.totalTax,
            taxRows: editBill.taxRows,
            finalAmount: editBill.grandTotal,
            totalAmount: editBill.grandTotal,
            advancePaid: totalPaidFinal,
            paidAmount: totalPaidFinal,
            amountPaid: totalPaidFinal,
            pendingAmount: invPending,
            outstandingAmount: invPending,
            isPaid: invPending <= 0,
            paymentStatus: invPending <= 0 ? 'Paid' : totalPaidFinal > 0 ? 'Partially Paid' : 'Unpaid',
            ledgerLines: editBill.lines,
            amountInWords: editBill.amountInWords,
            ...(editPaymentDirty
              ? {
                  paymentMethod: effectiveSummaryMethod as any,
                  paymentHistory: (nextPayments || [])
                    .filter(p => p && Number(p.amount) > 0)
                    .map(p => ({
                      id: p.id,
                      amount: Number(p.amount),
                      paymentMethod: String(p.paymentMethod || 'Cash') as any,
                      date: String((p as any).date || p.dateTime || editGuestCheckInDate || '').slice(0, 10),
                      notes: p.notes,
                    })),
                }
              : {}),
          };
        }
        return inv;
      });
      onUpdateInvoices(updatedInvoices as Invoice[]);
    }

    // Sync room occupancy if room number changed
    if (editGuestRoomNo !== prevRoomNo) {
      onUpdateRooms(
        rooms.map(r => {
          if (r.number === editGuestRoomNo) return { ...r, status: 'Occupied' as const };
          if (r.number === prevRoomNo) return { ...r, status: 'Available' as const, cleaningStatus: 'Clean' as const };
          return r;
        })
      );
    }

    onAddAuditLog(
      'In-House / Walk-In Stay Edited',
      `Updated guest stay record #${editingInHouseGuest.id}: ${editGuestName} (Room ${editGuestRoomNo}${editGuestRoomNo !== prevRoomNo ? `, transferred from Room ${prevRoomNo}` : ''}).`
    );
    if (editGuestRoomNo !== prevRoomNo) {
      showToast(`Room Transfer successful! Transferred ${editGuestName} from Room ${prevRoomNo} to Room ${editGuestRoomNo}.`, 'success');
    } else {
      showToast(`Updated stay details for ${editGuestName} (Room ${editGuestRoomNo}).`, 'success');
    }
    const targetForInvoice: Booking = matchedBookingObj || ({
      id: editingInHouseGuest.id,
      guestName: editGuestName.trim(),
      mobile: editGuestMobile.trim(),
      roomNumber: editGuestRoomNo,
      roomType: (targetRoomObj?.category || editingInHouseGuest.roomType || 'Standard') as any,
      checkInDate: editGuestCheckInDate,
      checkOutDate: editGuestCheckOutDate,
      nights: stayNights,
      bookingAmount: newTotalAmount,
      advanceAmount: totalPaidFinal,
      hasExtraBed: editGuestHasExtraBed,
      extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
      extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
      paymentMethod: effectiveMethod,
      status: 'Confirmed',
      isCheckedIn: true
    } as unknown as Booking);
    setEditingInHouseGuest(null);
    if (openInvoiceAfterSave) {
      setSelectedBookingForInvoice(targetForInvoice);
      onSelectSubTab('billing');
    }
  };

  return {
    ...model,
    applyEditInHouseGuestChanges,
  };
}
