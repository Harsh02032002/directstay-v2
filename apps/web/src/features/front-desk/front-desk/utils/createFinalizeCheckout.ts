import { Booking, GuestCheckIn, Invoice, PaymentRecord } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { evaluateAndBuildInvoice, normalizeInvoiceConditions, deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import { BillCharge, BillPayment, BillSettings, calculateBill, r2 } from '@directstay/shared/billing/billCalculator';
import { getLocalTodayDateStr, resolveActualCheckOutDate } from '../../../../shared/lib/formatters';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import { allocateInvoiceNumber, buildInvoiceRecord, formatIstTime12h } from '@directstay/shared/billing/stayBilling';
import { isFoodSettlementPayment } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { resolveLegalInvoiceSeries } from '@directstay/shared/billing/invoiceNumbering';
import { extractDetailedFoodLinesForStay } from '@directstay/shared/print/pdfDownload';
import { getValidHybridSplits } from '../../../billing/HybridSplitPaymentBox';
import { SplitMode } from '../utils/paymentTypes';
import type { createCheckoutChargeActions } from '../utils/createCheckoutChargeActions';

export function createFinalizeCheckout(model: ReturnType<typeof createCheckoutChargeActions>) {
  const {
    checkoutConfirmGuest, coDamageAmount, coDamageDesc, coSplitOtherLabel, coHybridPay, SPLIT_MODES,
    coSplit, coPayMethod, coCustomPayLabel, coOv, coSplitTarget, coSplitTotal,
    computeConfirmGuestFinancials, hotelSettings, coSplitFoodBill, coRoomSettleMode, coRoomHybridRows,
    coRoomSettleAmt, coFoodSettleMode, coFoodHybridRows, coFoodSettleAmt, coMarkPaid, coPayAmountTouched,
    coPayAmount, loggedInUser, currentRole, bookings, selectedHotelId, coOvNum, preCheckoutGuestSnapRef,
    setSelectedBookingForInvoice, setCheckoutConfirmGuest, onSelectSubTab, rooms, onUpdateRooms,
    onUpdateBookings, invoices, posOrders, waterBottles, onUpdateInvoices, onUpdateCheckins, checkins,
    onAddAuditLog,
  } = model;

  const handleConfirmFinalCheckOut = async () => {
    if (!checkoutConfirmGuest) return;
    {
      // A separate food bill of this stay is not part of the check-out total: never let it be forgotten.
      const pendingFood = computeConfirmGuestFinancials(checkoutConfirmGuest, 0, coOv, { atCheckout: true })?.settledFood;
      if (pendingFood?.hasSettledFoodInvoice && pendingFood.pendingFoodDue > 0) {
        const ok = window.confirm(
          `Separate Food Bill ${pendingFood.pendingFoodInvoiceNumbers.join(', ')} still has ₹${pendingFood.pendingFoodDue.toLocaleString('en-IN')} to collect, and it is not in this check-out total.\n\n` +
            `Cancel, and collect it from Invoices → Record Payment first.\nPress OK only if the guest will pay it later.`
        );
        if (!ok) return;
      }
    }
    let workingGuest: GuestCheckIn = {
      ...checkoutConfirmGuest,
      extraCharges: [...(checkoutConfirmGuest.extraCharges || [])]
    };

    // If admin typed a Fine Amount without clicking "+ Add Fine", automatically include it!
    if (Number(coDamageAmount) > 0) {
      const desc = coDamageDesc.trim() || 'Room Damage / Breakage Penalty';
      workingGuest.extraCharges = [
        ...(workingGuest.extraCharges || []),
        {
          id: `EC-FINE-${Date.now()}`,
          category: 'Damage',
          description: `Damage Fine: ${desc}`,
          amount: Number(coDamageAmount),
          dateTime: new Date().toISOString()
        }
      ];
    }

    const nowIso = new Date().toISOString();
    const todayStr = getTodayIst();
    const { effectiveCheckOutDate: resolvedEarlyOutDate, wasAutoUpdated: isEarlyCheckoutAuto } = resolveActualCheckOutDate({
      checkInDate: workingGuest.checkInDate,
      plannedCheckOutDate: workingGuest.checkOutDate,
      isOpenStay: (workingGuest as any).isOpenStay,
      actualDateStr: getLocalTodayDateStr(),
    });
    const checkoutPaymentDateTime = resolvedEarlyOutDate < todayStr ? resolvedEarlyOutDate : nowIso;
    const checkoutPayId = `PAY-CO-${Date.now()}`;

    const coSplitLabel = (m: SplitMode): string =>
      m === 'Other' ? (coSplitOtherLabel.trim() || 'Other') : m;
    const coSplitEntries = coHybridPay
      ? SPLIT_MODES.map(m => ({ mode: m, amount: Math.max(0, r2(Number(coSplit[m]) || 0)) })).filter(e => e.amount > 0)
      : [];
    const resolvedSingleCoMethod =
      coPayMethod === 'Custom' ? (coCustomPayLabel.trim() || 'Custom') : coPayMethod;

    // If receptionist chose to split the Advance / Already-Paid amount across Cash/UPI/Card/Custom:
    let effectiveOvForCalc = coOv;
    if (coHybridPay && coSplitTarget === 'advance' && coSplitEntries.length > 0) {
      const keptNonAdvance = (workingGuest.payments || []).filter(p => p && p.paymentType !== 'Advance Deposit');
      const priorAdvRec = (workingGuest.payments || []).find(p => p && p.paymentType === 'Advance Deposit');
      const splitAdvRecs: PaymentRecord[] = coSplitEntries.map(e => ({
        id: `PAY-${workingGuest.id}-adv-${e.mode.toLowerCase()}`,
        amount: e.amount,
        paymentMethod: coSplitLabel(e.mode) as any,
        paymentType: 'Advance Deposit',
        dateTime: priorAdvRec?.dateTime || workingGuest.checkInDate || nowIso,
        notes: `Hybrid payment: ₹${e.amount} via ${coSplitLabel(e.mode)}${coSplitOtherLabel.trim() && e.mode !== 'Other' ? ` (${coSplitOtherLabel.trim()})` : ''}`,
      }));
      workingGuest = {
        ...workingGuest,
        advanceAmount: coSplitTotal,
        cashAmountPaid: 0,
        onlineAmountPaid: 0,
        payments: [...splitAdvRecs, ...keptNonAdvance],
      };
      const { paid: _dropPaidOv, ...restOv } = coOv;
      effectiveOvForCalc = restOv;
    }

    const calc = computeConfirmGuestFinancials(workingGuest, 0, effectiveOvForCalc, { atCheckout: true });
    const legalSeriesCheck = resolveLegalInvoiceSeries({
      gstEnabled: calc.gstEnabled,
      isWithoutGst: !calc.gstEnabled,
      totalTax: calc.gstAmount,
      taxableAmount: calc.subtotal,
      hotelGstNumber: hotelSettings?.gstNumber,
      hotelIsGstEnabled: hotelSettings?.isGstEnabled,
      exemptionReason: effectiveOvForCalc.exemptionReason,
      isExemptTransaction: !calc.gstEnabled,
    });
    if (legalSeriesCheck.complianceError) {
      showToast(legalSeriesCheck.complianceError, 'error');
      return;
    }
    const isSplitFoodCheckout = coSplitFoodBill && calc.foodSum > 0;

    // Independent Room Bill & Food Bill settlement entries (each supports Single mode OR Hybrid / Split Payment)
    const splitRoomPayEntries: Array<{ amount: number; method: string; ref?: string; notes: string }> = [];
    const splitFoodPayEntries: Array<{ amount: number; method: string; ref?: string; notes: string }> = [];
    if (isSplitFoodCheckout) {
      if (coRoomSettleMode === '__HYBRID__') {
        getValidHybridSplits(coRoomHybridRows).forEach((sp) => {
          splitRoomPayEntries.push({
            amount: r2(sp.amount),
            method: sp.method,
            ref: sp.reference,
            notes: `Room Bill Hybrid Settlement (${sp.method})`,
          });
        });
      } else {
        const amt = r2(Math.max(0, parseFloat(coRoomSettleAmt) || 0));
        if (amt > 0) {
          splitRoomPayEntries.push({
            amount: amt,
            method: coRoomSettleMode,
            notes: `Room Bill Settlement (${coRoomSettleMode})`,
          });
        }
      }

      if (coFoodSettleMode === '__HYBRID__') {
        getValidHybridSplits(coFoodHybridRows).forEach((sp) => {
          splitFoodPayEntries.push({
            amount: r2(sp.amount),
            method: sp.method,
            ref: sp.reference,
            notes: `Food Bill Hybrid Settlement (${sp.method})`,
          });
        });
      } else {
        const amt = r2(Math.max(0, parseFloat(coFoodSettleAmt) || 0));
        if (amt > 0) {
          splitFoodPayEntries.push({
            amount: amt,
            method: coFoodSettleMode,
            notes: `Food Bill Settlement (${coFoodSettleMode})`,
          });
        }
      }
    }

    const splitRoomPaidNow = r2(splitRoomPayEntries.reduce((s, e) => s + e.amount, 0));
    const splitFoodPaidNow = r2(splitFoodPayEntries.reduce((s, e) => s + e.amount, 0));

    const collectedNow = isSplitFoodCheckout
      ? r2(splitRoomPaidNow + splitFoodPaidNow)
      : coHybridPay
      ? coSplitTarget === 'checkout'
        ? coSplitTotal
        : 0
      : coMarkPaid && !coPayAmountTouched
      ? calc.balanceDue
      : coPayAmountTouched
      ? Math.max(0, r2(Number(coPayAmount) || 0))
      : 0;

    const nextPayments = [...(workingGuest.payments || [])];
    if (isSplitFoodCheckout) {
      splitRoomPayEntries.forEach((e, idx) => {
        nextPayments.push({
          id: `${checkoutPayId}-room-${idx + 1}`,
          amount: e.amount,
          paymentMethod: e.method as any,
          paymentType: 'Settle Balance',
          dateTime: checkoutPaymentDateTime,
          referenceNo: e.ref || undefined,
          notes: e.notes,
        });
      });
      splitFoodPayEntries.forEach((e, idx) => {
        nextPayments.push({
          id: `${checkoutPayId}-food-${idx + 1}`,
          amount: e.amount,
          paymentMethod: e.method as any,
          paymentType: 'Settle Balance',
          dateTime: checkoutPaymentDateTime,
          referenceNo: e.ref || undefined,
          notes: e.notes,
        });
      });
    } else if (coHybridPay && coSplitTarget === 'checkout' && coSplitEntries.length > 0) {
      coSplitEntries.forEach(e => {
        nextPayments.push({
          id: `${checkoutPayId}-${e.mode.toLowerCase()}`,
          amount: e.amount,
          paymentMethod: coSplitLabel(e.mode) as any,
          paymentType: 'Settle Balance',
          dateTime: checkoutPaymentDateTime,
          notes: `Final Checkout Hybrid Settlement (${coSplitLabel(e.mode)}${coSplitOtherLabel.trim() && e.mode !== 'Other' ? ` - ${coSplitOtherLabel.trim()}` : ''})`,
        });
      });
    } else if (!coHybridPay && collectedNow > 0) {
      nextPayments.push({
        id: checkoutPayId,
        amount: collectedNow,
        paymentMethod: resolvedSingleCoMethod as any,
        paymentType: 'Settle Balance',
        dateTime: checkoutPaymentDateTime,
        notes: coPayMethod === 'Custom' && coCustomPayLabel.trim()
          ? `Final Checkout Settlement (${coCustomPayLabel.trim()})`
          : 'Final Checkout Settlement'
      });
    }

    const roomSplitMethodSummary =
      splitRoomPayEntries.length > 1
        ? splitRoomPayEntries.map((e) => `${e.method} ₹${e.amount}`).join(' + ')
        : splitRoomPayEntries[0]?.method || resolvedSingleCoMethod;
    const foodSplitMethodSummary =
      splitFoodPayEntries.length > 1
        ? splitFoodPayEntries.map((e) => `${e.method} ₹${e.amount}`).join(' + ')
        : splitFoodPayEntries[0]?.method || resolvedSingleCoMethod;

    const resolvedSummaryMethod = isSplitFoodCheckout
      ? [
          splitRoomPayEntries.length > 0 ? `Room: ${roomSplitMethodSummary}` : '',
          splitFoodPayEntries.length > 0 ? `Food: ${foodSplitMethodSummary}` : '',
        ]
          .filter(Boolean)
          .join(' | ') || resolvedSingleCoMethod
      : coHybridPay && coSplitEntries.length > 0
      ? coSplitEntries.map(e => `${coSplitLabel(e.mode)} ₹${e.amount}`).join(' + ')
      : resolvedSingleCoMethod;

    const primaryCheckoutMethod = isSplitFoodCheckout
      ? splitRoomPayEntries[0]?.method || splitFoodPayEntries[0]?.method || resolvedSingleCoMethod
      : coHybridPay && coSplitEntries.length > 0
      ? coSplitLabel(coSplitEntries[0].mode)
      : resolvedSingleCoMethod;

    const totalPaidFinal = r2(calc.alreadyPaid + collectedNow);
    const finalPending = Math.max(0, r2(calc.grandTotal - totalPaidFinal));
    const finalCashPaid = r2(
      nextPayments
        .filter(p => p && Number(p.amount) > 0 && String(p.paymentMethod || '').toLowerCase().includes('cash'))
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const finalOnlinePaid = r2(
      nextPayments
        .filter(p => p && Number(p.amount) > 0 && !String(p.paymentMethod || '').toLowerCase().includes('cash'))
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );

    const origPlannedCheckOut =
      isEarlyCheckoutAuto && workingGuest.checkOutDate && workingGuest.checkOutDate !== resolvedEarlyOutDate
        ? workingGuest.checkOutDate
        : (workingGuest as any).plannedCheckOutDate;

    const finalizedGuest: GuestCheckIn = {
      ...workingGuest,
      checkOutDate: resolvedEarlyOutDate,
      ...(origPlannedCheckOut ? ({ plannedCheckOutDate: origPlannedCheckOut, isEarlyCheckOut: true } as any) : {}),
      payments: nextPayments,
      paymentMethod: primaryCheckoutMethod as any,
      totalAmount: calc.grandTotal,
      gstRate: calc.roomGstRate,
      gstAmount: calc.gstAmount,
      discount: calc.discountVal,
      cashAmountPaid: finalCashPaid,
      onlineAmountPaid: finalOnlinePaid,
      pendingAmount: finalPending,
      checkedOutDateTime: nowIso,
      checkedOutBy: loggedInUser || currentRole || 'Front Desk',
      ...(calc.nightsOverride ? ({ billableNightsOverride: calc.nightsOverride } as any) : {}),
    };

    if (hasAuthSessionToken()) {
      const matchedBkgId = bookings.find(b =>
        b.id === finalizedGuest.id || ((finalizedGuest as any).bookingId && b.id === (finalizedGuest as any).bookingId)
      )?.id || finalizedGuest.id;
      const origExtraIds = new Set((checkoutConfirmGuest.extraCharges || []).map(ec => ec.id));
      const newExtraCharges = (workingGuest.extraCharges || [])
        .filter(ec => ec && !origExtraIds.has(ec.id))
        .map(ec => ({
          id: ec.id,
          kind:
            ec.category === 'Damage'
              ? 'fine'
              : ec.category === 'Food'
              ? 'food'
              : ec.category === 'Laundry'
              ? 'laundry'
              : ec.category === 'Water Bottle'
              ? 'water'
              : 'other',
          description: ec.description,
          amount: r2(ec.amount),
          date: resolvedEarlyOutDate,
          roomNumber: workingGuest.roomNumber,
        }));
      const origPayIds = new Set((workingGuest.payments || []).map(p => p.id));
      const newCoPayments = nextPayments
        .filter(p => p && !origPayIds.has(p.id))
        .map(p => ({
          id: p.id,
          amount: r2(p.amount),
          method: String(p.paymentMethod || 'Cash'),
          date: resolvedEarlyOutDate,
          reference: (p as any).referenceNo,
          note: p.notes || 'Final Checkout Settlement',
        }));

      try {
        const authRes = await callAuthoritativeBillingApi(
          '/api/billing/checkout/finalize',
          {
            hotelId: finalizedGuest.hotelId || hotelSettings?.id || selectedHotelId,
            bookingId: matchedBkgId,
            checkinId: finalizedGuest.id,
            checkin: coHybridPay && coSplitTarget === 'advance' ? { ...workingGuest } : undefined,
            guestName: finalizedGuest.guestName,
            guestMobile: finalizedGuest.mobile,
            checkOutDate: resolvedEarlyOutDate,
            gstMode: !calc.gstEnabled
              ? 'non_gst'
              : calc.settings.roomRateIncludesGst
              ? 'including_gst'
              : 'gst_extra',
            overrideGstRate: calc.roomGstRate,
            overrideFoodGstRate: calc.settings.foodGstRate,
            discountOverride: calc.discountVal,
            ...(calc.nightsOverride ? { billableNightsOverride: calc.nightsOverride } : {}),
            splitRoomAndFood: isSplitFoodCheckout,
            ...(isSplitFoodCheckout
              ? {
                  splitRoomPayments: splitRoomPayEntries.map((e, idx) => ({
                    id: `${checkoutPayId}-room-${idx + 1}`,
                    amount: e.amount,
                    method: e.method,
                    date: resolvedEarlyOutDate,
                    reference: e.ref,
                    note: e.notes,
                  })),
                  splitFoodPayments: splitFoodPayEntries.map((e, idx) => ({
                    id: `${checkoutPayId}-food-${idx + 1}`,
                    amount: e.amount,
                    method: e.method,
                    date: resolvedEarlyOutDate,
                    reference: e.ref,
                    note: e.notes,
                  })),
                }
              : {}),
            exemptionReason: legalSeriesCheck.exemptionReason,
            ...(coOvNum(coOv, 'room') !== undefined ? { overrideRoomCharges: calc.roomCharges } : {}),
            ...(coOvNum(coOv, 'extraBed') !== undefined ? { overrideExtraBedCharges: calc.extraBedTotal } : {}),
            ...(coOvNum(coOv, 'extraPerson') !== undefined ? { overrideExtraPersonCharges: calc.extraPersonTotal } : {}),
            ...(coOvNum(coOv, 'food') !== undefined ? { overrideFoodCharges: calc.foodSum } : {}),
            ...(coOvNum(coOv, 'water') !== undefined ? { overrideWaterOrLaundryCharges: calc.laundrySum } : {}),
            ...(newExtraCharges.length > 0 ? { additionalCharges: newExtraCharges } : {}),
            ...(newCoPayments.length > 0 ? { additionalPayments: newCoPayments } : {}),
          },
          { idempotencyKey: generateIdempotencyKey(`fd-co-${finalizedGuest.id}`) }
        );

        preCheckoutGuestSnapRef.current = null;
        publishAuthoritativeStatePatch({
          hotelId: finalizedGuest.hotelId || hotelSettings?.id || selectedHotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode,
          rooms: authRes.rooms,
          bookings: authRes.bookings,
          checkins: authRes.checkins,
          invoices: authRes.invoices,
          vouchers: authRes.vouchers,
          auditLogs: authRes.auditLogs,
        });
        const srvInvNo = authRes?.invoice?.invoiceNumber || '';
        const srvTotal = authRes?.bill?.grandTotal ?? calc.grandTotal;
        showToast(
          `Check-Out Complete for Room ${finalizedGuest.roomNumber} (${finalizedGuest.guestName})! Final Invoice ${srvInvNo} (₹${srvTotal}) ready.`,
          'success'
        );
        const canonicalBooking = authRes?.booking || {};
        const canonicalCheckin = authRes?.checkin || finalizedGuest;
        setSelectedBookingForInvoice({
          ...canonicalBooking,
          id: canonicalCheckin.id,
          guestName: canonicalCheckin.guestName,
          mobile: canonicalCheckin.mobile,
          email: canonicalBooking?.email || canonicalCheckin.emailAddress || '',
          aadhaarNumber: canonicalCheckin.aadhaarNumber || '',
          address: canonicalCheckin.address || '',
          adults: canonicalCheckin.adults || 1,
          children: canonicalCheckin.children || 0,
          nights: authRes?.bill?.nights || calc.nights,
          bookingAmount: srvTotal,
          bookingSource: canonicalCheckin.bookingSource || 'Direct',
          roomNumber: canonicalCheckin.roomNumber,
          roomType: (canonicalCheckin.roomType || canonicalBooking?.roomType || 'Standard') as any,
          checkInDate: canonicalCheckin.checkInDate,
          checkOutDate: canonicalCheckin.checkOutDate,
          advanceAmount: authRes?.bill?.receipts ?? totalPaidFinal,
          paymentMethod: (resolvedSummaryMethod as any) || 'UPI',
          isCheckedIn: false,
          isCompleted: true,
          status: 'CheckedOut' as any,
        } as Booking);
        setCheckoutConfirmGuest(null);
        onSelectSubTab('billing');
        return;
      } catch (err: any) {
        showToast(err?.message || 'Checkout finalization failed on server. Please retry.', 'error');
        return;
      }
    }

    // NOTE: the checked-out guest record (with its 24-hour Undo snapshot) is saved further below,
    // once the final invoice has been resolved.

    // Release room(s) for housekeeping
    const stayRoomNumbers = Array.from(
      new Set(
        [
          finalizedGuest.roomNumber,
          ...(finalizedGuest.bookedRooms || []).map(br => br.roomNumber)
        ].filter(Boolean)
      )
    );
    // Remember the exact pre-checkout state of these rooms + the booking so Undo can restore it
    const priorRoomStates = rooms
      .filter(r => stayRoomNumbers.includes(r.number))
      .map(r => ({ number: r.number, status: r.status, cleaningStatus: r.cleaningStatus }));
    const matchesFinalizedBooking = (b: Booking): boolean => {
      if (b.id === finalizedGuest.id || ((finalizedGuest as any).bookingId && b.id === (finalizedGuest as any).bookingId)) {
        return true;
      }
      if (!b.isCompleted && b.roomNumber === finalizedGuest.roomNumber) {
        const bName = String(b.guestName || '').trim().toLowerCase();
        const gName = String(finalizedGuest.guestName || '').trim().toLowerCase();
        if (bName && bName === gName && (!b.checkInDate || !finalizedGuest.checkInDate || b.checkInDate === finalizedGuest.checkInDate)) {
          return true;
        }
      }
      return false;
    };
    const priorBookingState = (() => {
      const pb = bookings.find(matchesFinalizedBooking);
      return pb
        ? {
            id: pb.id,
            checkOutDate: pb.checkOutDate,
            isCheckedIn: pb.isCheckedIn,
            isCompleted: pb.isCompleted,
            status: pb.status,
            payments: Array.isArray((pb as any).payments) ? (pb as any).payments.map((p: any) => ({ ...p })) : undefined,
            amountPaid: (pb as any).amountPaid,
            dueAmount: (pb as any).dueAmount,
            paymentStatus: pb.paymentStatus,
            totalAmount: (pb as any).totalAmount,
          }
        : null;
    })();
    onUpdateRooms(
      rooms.map(r =>
        stayRoomNumbers.includes(r.number)
          ? { ...r, status: 'Dirty' as const, cleaningStatus: 'Dirty' as const }
          : r
      )
    );

    // Update associated Booking record for this stay (never mark unrelated future bookings in that room as CheckedOut)
    onUpdateBookings(
      bookings.map(b =>
        matchesFinalizedBooking(b)
          ? ({
              ...b,
              checkOutDate: resolvedEarlyOutDate,
              isCheckedIn: false,
              isCompleted: true,
              isCheckedOut: true,
              status: 'CheckedOut' as any,
              amountPaid: totalPaidFinal,
              dueAmount: finalPending,
              paymentStatus: finalPending <= 0 ? 'Paid' : totalPaidFinal > 0 ? 'Partially Paid' : 'Unpaid',
            } as any)
          : b
      )
    );

    // Create or update Official Tax Invoice / Room Bill via centralized 8-condition engine
    const activeConditions = normalizeInvoiceConditions(hotelSettings?.invoiceConditions, {
      ...hotelSettings,
      isGstEnabled: calc.roomGstRate > 0,
      defaultGstRate: calc.roomGstRate
    });
    const matchedBooking = bookings.find(matchesFinalizedBooking) || null;
    const isActiveStayInvoice = (inv: Invoice): boolean =>
      Boolean(
        inv &&
          !inv.isSeparateInvoice &&
          !inv.isSuperseded &&
          !(inv as any).isCreditNote &&
          inv.invoiceType !== 'Credit Note' &&
          inv.invoiceStatus !== 'Superseded' &&
          inv.invoiceStatus !== 'Cancelled'
      );
    const existingInv = invoices.find(
      inv =>
        isActiveStayInvoice(inv) &&
        (inv.bookingId === finalizedGuest.id ||
          inv.checkInId === finalizedGuest.id ||
          (matchedBooking && inv.bookingId === matchedBooking.id))
    );
    const hasManualPaidOverride = 'paid' in effectiveOvForCalc;
    const evalResult = evaluateAndBuildInvoice({
      hotelId: finalizedGuest.hotelId || hotelSettings?.id || selectedHotelId,
      hotelSettings,
      booking: matchedBooking
        ? { ...matchedBooking, isCheckedIn: false, isCompleted: true, status: 'CheckedOut' as any }
        : null,
      checkin: finalizedGuest,
      rooms,
      posOrders,
      waterBottles,
      existingInvoices: invoices,
      conditions: activeConditions,
      isManualAction: false,
      isCheckoutTrigger: true,
      allowUpdateExistingFinalOnCheckout: true,
      overrideDiscount: calc.discountVal,
      overrideGstRate: calc.roomGstRate,
      ...(hasManualPaidOverride ? { overrideAdvancePaid: totalPaidFinal } : {}),
      ...(coOvNum(coOv, 'room') !== undefined ? { overrideRoomCharges: calc.roomCharges } : {}),
      ...(coOvNum(coOv, 'extraBed') !== undefined ? { overrideExtraBedCharges: calc.extraBedTotal } : {}),
      ...(coOvNum(coOv, 'extraPerson') !== undefined ? { overrideExtraPersonCharges: calc.extraPersonTotal } : {}),
      ...(coOvNum(coOv, 'food') !== undefined ? { overrideFoodCharges: calc.foodSum } : {}),
      ...(coOvNum(coOv, 'water') !== undefined ? { overrideWaterOrLaundryCharges: calc.laundrySum } : {}),
      overridePaymentMethod: resolvedSummaryMethod as any,
      overrideNotes: calc.damageSum > 0 ? `Includes Room Damage / Fine: ₹${calc.damageSum}` : undefined,
      invoiceType: 'Tax Invoice'
    });

    const fallbackAllocated = allocateInvoiceNumber(invoices, calc.baseSettings, new Date(), {
      series: calc.gstEnabled ? 'GST' : 'NON_GST',
      gstEnabled: calc.gstEnabled,
      isWithoutGst: !calc.gstEnabled,
      hotelId: finalizedGuest.hotelId || hotelSettings?.id,
    });
    const invNum =
      evalResult.invoice?.invoiceNumber ||
      existingInv?.invoiceNumber ||
      fallbackAllocated.invoiceNumber;

    const fallbackPayments = hasManualPaidOverride
      ? totalPaidFinal > 0
        ? [
            {
              id: `pay-final-${finalizedGuest.id}`,
              amount: r2(totalPaidFinal),
              method: resolvedSummaryMethod,
              date: resolvedEarlyOutDate,
              note: 'Checkout Settlement',
            },
          ]
        : []
      : [
          ...calc.payments,
          ...(coHybridPay && coSplitTarget === 'checkout' && coSplitEntries.length > 0
            ? coSplitEntries.map(e => ({
                id: `${checkoutPayId}-${e.mode.toLowerCase()}`,
                amount: r2(e.amount),
                method: coSplitLabel(e.mode),
                date: resolvedEarlyOutDate,
                note: `Final Checkout Hybrid Settlement (${coSplitLabel(e.mode)})`,
              }))
            : collectedNow > 0
            ? [
                {
                  id: checkoutPayId,
                  amount: r2(collectedNow),
                  method: resolvedSingleCoMethod,
                  date: resolvedEarlyOutDate,
                  note: 'Final Checkout Settlement',
                },
              ]
            : []),
        ];

    const fallbackBill = calculateBill({
      charges: calc.charges,
      payments: fallbackPayments,
      discount: calc.discountVal,
      gstEnabled: calc.gstEnabled,
      settings: calc.settings,
    });

    const checkoutTimeLabel = formatIstTime12h(nowIso);
    const snapshotScheduleExtra = {
      ...(finalizedGuest.arrivalTime ? { arrivalTime: finalizedGuest.arrivalTime } : {}),
      ...(checkoutTimeLabel ? { departureTime: checkoutTimeLabel, checkOutTime: checkoutTimeLabel } : {}),
      checkedOutDateTime: nowIso,
      ...(origPlannedCheckOut ? { plannedCheckOutDate: origPlannedCheckOut, isEarlyCheckOut: true } : {}),
      invoiceSeries: fallbackAllocated.series,
      financialYear: fallbackAllocated.financialYear,
      ...(legalSeriesCheck.exemptionReason ? { exemptionReason: legalSeriesCheck.exemptionReason } : {}),
    };

    const baseFallbackInvId = `INV-STAY-${finalizedGuest.id}`;
    const fallbackIdTaken = invoices.some(inv => inv && inv.id === baseFallbackInvId);
    const fallbackRecord = buildInvoiceRecord({
      id: existingInv?.id || (fallbackIdTaken ? `${baseFallbackInvId}-R${Date.now()}` : baseFallbackInvId),
      invoiceNumber: invNum,
      hotelId: finalizedGuest.hotelId || hotelSettings?.id,
      bookingId: matchedBooking?.id || finalizedGuest.id,
      checkInId: finalizedGuest.id,
      guestName: finalizedGuest.guestName,
      guestMobile: finalizedGuest.mobile,
      guestAddress: [finalizedGuest.address, finalizedGuest.city, finalizedGuest.state]
        .filter(Boolean)
        .join(', '),
      companyName: finalizedGuest.companyName,
      guestGstNumber: finalizedGuest.gstNumber,
      roomNumbers: calc.roomNumbers,
      checkInDate: finalizedGuest.checkInDate,
      checkOutDate: finalizedGuest.checkOutDate || todayStr,
      nights: calc.nights,
      bill: fallbackBill,
      paymentMethod: resolvedSummaryMethod,
      dateCreated: existingInv?.dateCreated || resolvedEarlyOutDate,
      invoiceStatus: 'Finalized',
      extra: {
        extraBedCount: finalizedGuest.hasExtraBed ? finalizedGuest.extraBedCount || 1 : 0,
        extraBedRate: finalizedGuest.extraBedRate || 500,
        isFinalInvoice: true,
        ...snapshotScheduleExtra,
        notes:
          calc.damageSum > 0
            ? `Includes Room Damage / Fine: ₹${calc.damageSum}`
            : existingInv?.notes,
      },
    });

    const rawFinalInvoice: Invoice =
      evalResult.invoice ||
      ({
        ...(existingInv || {}),
        ...(fallbackRecord as Invoice),
      } as Invoice);

    // Attach structured paymentHistory when multiple payment records exist so Finance / Reports credit each mode separately
    // Also snapshot check-in/check-out times onto finalized invoices so Undo Checkout never mutates historical snapshots.
    // When a separate food invoice (e.g. INV/2/2026-27-F) was already finalized & paid, keep its food payments
    // separate from this Room Invoice's paymentHistory so room & food ledgers reconcile 1:1.
    const roomOnlySettledFoodFlag = Boolean(calc.settledFood?.hasSettledFoodInvoice && calc.foodSum <= 0);
    const settledFoodPayIdSet = new Set(calc.settledFood?.settledFoodPaymentIds || []);
    const invoiceRelevantPayments = nextPayments.filter((p) => {
      if (!p || Number(p.amount) === 0) return false;
      if (roomOnlySettledFoodFlag && (settledFoodPayIdSet.has(String(p.id || '')) || isFoodSettlementPayment(p))) {
        return false;
      }
      return true;
    });
    const finalInvoice: Invoice = {
      ...rawFinalInvoice,
      ...(snapshotScheduleExtra as any),
      ...(roomOnlySettledFoodFlag
        ? {
            isFoodRoomSplitSettled: true,
            invoiceScope: 'room_only' as any,
            foodCharges: 0,
          }
        : {}),
      paymentMethod: resolvedSummaryMethod as any,
      ...(invoiceRelevantPayments.length >= 1
        ? {
            paymentHistory: invoiceRelevantPayments
              .filter(p => p && Number(p.amount) !== 0)
              .map(p => {
                const rawDt = String(p.dateTime || '').trim();
                let localDate = todayStr;
                if (/^\d{4}-\d{2}-\d{2}$/.test(rawDt)) {
                  localDate = rawDt;
                } else if (rawDt) {
                  const parsed = new Date(rawDt);
                  if (!Number.isNaN(parsed.getTime())) {
                    localDate = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
                  } else {
                    localDate = rawDt.slice(0, 10);
                  }
                }
                return {
                  id: p.id,
                  amount: Number(p.amount),
                  paymentMethod: String(p.paymentMethod || 'Cash') as any,
                  date: localDate,
                  notes: p.notes,
                };
              }),
          }
        : {}),
    };

    const matchesActiveTargetInv = (inv: Invoice): boolean =>
      Boolean(
        inv &&
          !inv.isSuperseded &&
          !(inv as any).isCreditNote &&
          inv.invoiceType !== 'Credit Note' &&
          inv.invoiceStatus !== 'Superseded' &&
          inv.invoiceStatus !== 'Cancelled' &&
          (inv.id === finalInvoice.id ||
            (existingInv && inv.id === existingInv.id) ||
            (!inv.isSeparateInvoice && inv.bookingId && inv.bookingId === finalInvoice.bookingId))
      );

    let invoicesToSaveList: Invoice[] = [];
    if (isSplitFoodCheckout) {
      // SPLIT CHECKOUT: Generate 2 clean separated invoices — Room-Only (zero food) + Food-Only (item-wise food)
      const nonFoodCharges = calc.charges.filter((c) => c.kind !== 'food');
      const detailedFoodItems = extractDetailedFoodLinesForStay({
        invoice: finalInvoice,
        checkinRecord: finalizedGuest,
        bookingRecord: matchedBooking,
        posOrders,
      });
      const detailedFoodSum = r2(detailedFoodItems.reduce((s, it) => s + (Number(it.amount) || 0), 0));
      const useDetailedFood = detailedFoodItems.length > 0 && Math.abs(detailedFoodSum - calc.foodSum) <= 0.05;
      const foodOnlyCharges: BillCharge[] = useDetailedFood
        ? detailedFoodItems.map((it, idx) => ({
            id: `food-split-${finalizedGuest.id}-${idx}`,
            kind: 'food' as const,
            description: it.description,
            amount: it.amount,
            date: it.dateLabel,
            roomNumber: finalizedGuest.roomNumber,
            itemName: it.itemName,
            quantity: it.qty,
            rate: it.rate,
            orderNo: it.orderNo,
            ...(it.isWithoutGst !== undefined ? { gstExempt: it.isWithoutGst } : {}),
            ...(it.gstRate !== undefined ? { explicitGstRate: it.gstRate } : {}),
          }))
        : calc.charges.filter((c) => c.kind === 'food').length > 0
        ? calc.charges.filter((c) => c.kind === 'food')
        : [
            {
              id: `food-split-${finalizedGuest.id}-0`,
              kind: 'food' as const,
              description: 'Restaurant & Food Charges',
              amount: calc.foodSum,
              date: resolvedEarlyOutDate,
              roomNumber: finalizedGuest.roomNumber,
            },
          ];

      const roomOnlyBillPrePay = calculateBill({
        charges: nonFoodCharges,
        payments: [],
        discount: calc.discountVal,
        gstEnabled: calc.gstEnabled,
        settings: calc.settings,
      });

      const priorAdvanceForRoom = Math.min(calc.alreadyPaid, roomOnlyBillPrePay.grandTotal);
      const priorAdvanceForFood = Math.max(0, r2(calc.alreadyPaid - priorAdvanceForRoom));

      const priorAdvRecForSplit = (workingGuest.payments || []).find((p) => p && Number(p.amount) > 0);
      const roomBillPayments: BillPayment[] = [];
      if (priorAdvanceForRoom > 0) {
        roomBillPayments.push({
          id: priorAdvRecForSplit?.id || `pay-room-adv-${finalizedGuest.id}`,
          amount: priorAdvanceForRoom,
          method: String(priorAdvRecForSplit?.paymentMethod || workingGuest.paymentMethod || 'Advance'),
          date: workingGuest.checkInDate || todayStr,
          note: 'Prior Advance Applied to Room Bill',
        });
      }
      splitRoomPayEntries.forEach((e, idx) => {
        roomBillPayments.push({
          id: `${checkoutPayId}-room-${idx + 1}`,
          amount: e.amount,
          method: e.method,
          date: resolvedEarlyOutDate,
          reference: e.ref,
          note: e.notes,
        });
      });

      const foodBillPayments: BillPayment[] = [];
      if (priorAdvanceForFood > 0) {
        foodBillPayments.push({
          id: `pay-food-adv-${finalizedGuest.id}`,
          amount: priorAdvanceForFood,
          method: String(priorAdvRecForSplit?.paymentMethod || workingGuest.paymentMethod || 'Advance'),
          date: workingGuest.checkInDate || todayStr,
          note: 'Excess Advance Applied to Food Bill',
        });
      }
      splitFoodPayEntries.forEach((e, idx) => {
        foodBillPayments.push({
          id: `${checkoutPayId}-food-${idx + 1}`,
          amount: e.amount,
          method: e.method,
          date: resolvedEarlyOutDate,
          reference: e.ref,
          note: e.notes,
        });
      });

      const roomOnlyBill = calculateBill({
        charges: nonFoodCharges,
        payments: roomBillPayments,
        discount: calc.discountVal,
        gstEnabled: calc.gstEnabled,
        settings: calc.settings,
      });

      const foodGstEnabled =
        foodOnlyCharges.some((c) => !c.gstExempt && Number(c.explicitGstRate ?? 0) > 0) ||
        (calc.gstEnabled && foodOnlyCharges.some((c) => !c.gstExempt));
      const foodBillSettings: BillSettings = {
        ...calc.settings,
        foodGstRate:
          calc.settings.foodGstRate > 0
            ? calc.settings.foodGstRate
            : calc.baseSettings.foodGstRate || calc.baseSettings.roomGstRate || 5,
      };
      const foodPaidBill = calculateBill({
        charges: foodOnlyCharges,
        payments: foodBillPayments,
        discount: 0,
        gstEnabled: foodGstEnabled,
        settings: foodBillSettings,
      });

      const roomSplitInv: Invoice = {
        ...(buildInvoiceRecord({
          id: finalInvoice.id,
          invoiceNumber: finalInvoice.invoiceNumber,
          hotelId: finalizedGuest.hotelId || hotelSettings?.id,
          bookingId: matchedBooking?.id || finalizedGuest.id,
          checkInId: finalizedGuest.id,
          guestName: finalizedGuest.guestName,
          guestMobile: finalizedGuest.mobile,
          guestAddress: [finalizedGuest.address, finalizedGuest.city, finalizedGuest.state].filter(Boolean).join(', '),
          companyName: finalizedGuest.companyName,
          guestGstNumber: finalizedGuest.gstNumber,
          roomNumbers: calc.roomNumbers,
          checkInDate: finalizedGuest.checkInDate,
          checkOutDate: finalizedGuest.checkOutDate || todayStr,
          nights: calc.nights,
          bill: roomOnlyBill,
          paymentMethod: roomSplitMethodSummary,
          dateCreated: existingInv?.dateCreated || resolvedEarlyOutDate,
          invoiceStatus: 'Finalized',
          extra: {
            isFinalInvoice: true,
            isFoodRoomSplitSettled: true,
            invoiceScope: 'room_only',
            foodCharges: 0,
            ...snapshotScheduleExtra,
            notes: `Room-Only Split Invoice (Food billed separately)${calc.damageSum > 0 ? ` • Includes Room Damage / Fine: ₹${calc.damageSum}` : ''}`,
          },
        }) as Invoice),
        foodCharges: 0,
        paymentHistory: roomBillPayments.map((p) => ({
          id: p.id,
          amount: p.amount,
          paymentMethod: p.method,
          date: p.date || resolvedEarlyOutDate,
          referenceNo: p.reference,
          notes: p.note,
        })),
      };

      const foodInvAlloc = allocateInvoiceNumber([roomSplitInv, ...invoices], calc.baseSettings, new Date(), {
        series: foodPaidBill.isGstInvoice ? 'GST' : 'NON_GST',
        gstEnabled: foodPaidBill.isGstInvoice,
        isWithoutGst: !foodPaidBill.isGstInvoice,
        hotelId: finalizedGuest.hotelId || hotelSettings?.id,
        suffix: '-F',
      });
      const foodSplitInv: Invoice = {
        ...(buildInvoiceRecord({
          id: `INV-FOOD-${finalizedGuest.id}-${Date.now().toString().slice(-4)}`,
          invoiceNumber: foodInvAlloc.invoiceNumber,
          hotelId: finalizedGuest.hotelId || hotelSettings?.id,
          bookingId: matchedBooking?.id || finalizedGuest.id,
          checkInId: finalizedGuest.id,
          guestName: finalizedGuest.guestName,
          guestMobile: finalizedGuest.mobile,
          guestAddress: [finalizedGuest.address, finalizedGuest.city, finalizedGuest.state].filter(Boolean).join(', '),
          companyName: finalizedGuest.companyName,
          guestGstNumber: finalizedGuest.gstNumber,
          roomNumbers: calc.roomNumbers,
          checkInDate: finalizedGuest.checkInDate,
          checkOutDate: finalizedGuest.checkOutDate || todayStr,
          nights: calc.nights,
          bill: foodPaidBill,
          paymentMethod: foodSplitMethodSummary,
          dateCreated: resolvedEarlyOutDate,
          invoiceStatus: 'Finalized',
          extra: {
            isFinalInvoice: true,
            isSeparateInvoice: true,
            isFoodRoomSplitSettled: true,
            invoiceScope: 'food_only',
            parentInvoiceId: roomSplitInv.id,
            roomCharges: 0,
            ...snapshotScheduleExtra,
            notes: `Separate Restaurant & Food Invoice (Linked to Room Invoice ${roomSplitInv.invoiceNumber})`,
          },
        }) as Invoice),
        roomCharges: 0,
        isSeparateInvoice: true,
        paymentHistory: foodBillPayments.map((p) => ({
          id: p.id,
          amount: p.amount,
          paymentMethod: p.method,
          date: p.date || resolvedEarlyOutDate,
          referenceNo: p.reference,
          notes: p.note,
        })),
      };

      const baseNext = invoices.some(matchesActiveTargetInv)
        ? invoices.map(inv => (matchesActiveTargetInv(inv) ? roomSplitInv : inv))
        : [roomSplitInv, ...invoices];
      invoicesToSaveList = deduplicateInvoicesByBooking([foodSplitInv, ...baseNext]);
    } else {
      invoicesToSaveList = deduplicateInvoicesByBooking(
        invoices.some(matchesActiveTargetInv)
          ? invoices.map(inv => (matchesActiveTargetInv(inv) ? finalInvoice : inv))
          : [finalInvoice, ...invoices]
      );
    }
    onUpdateInvoices(invoicesToSaveList);

    // Save the checked-out guest together with a snapshot (captured BEFORE any checkout-modal fines/edits)
    // that allows "Undo Check-Out" for 24 hours without corrupting pre-checkout charges or payments.
    const { checkoutUndoSnapshot: _prevSnap, ...guestBeforeCheckout } = checkoutConfirmGuest as any;
    const preModalSnap =
      preCheckoutGuestSnapRef.current && preCheckoutGuestSnapRef.current.id === finalizedGuest.id
        ? preCheckoutGuestSnapRef.current
        : null;
    const undoSnapshot = {
      takenAt: nowIso,
      guest: {
        checkOutDate: guestBeforeCheckout.checkOutDate,
        payments: preModalSnap?.payments ?? guestBeforeCheckout.payments,
        extraCharges: preModalSnap?.extraCharges ?? guestBeforeCheckout.extraCharges,
        cashAmountPaid: preModalSnap?.cashAmountPaid ?? (Number(guestBeforeCheckout.cashAmountPaid) || 0),
        onlineAmountPaid: preModalSnap?.onlineAmountPaid ?? (Number(guestBeforeCheckout.onlineAmountPaid) || 0),
        advanceAmount: preModalSnap?.advanceAmount ?? (Number(guestBeforeCheckout.advanceAmount) || 0),
        totalAmount: preModalSnap?.totalAmount ?? guestBeforeCheckout.totalAmount,
        gstAmount: preModalSnap?.gstAmount ?? guestBeforeCheckout.gstAmount,
        discount: preModalSnap?.discount ?? guestBeforeCheckout.discount,
        pendingAmount: preModalSnap?.pendingAmount ?? guestBeforeCheckout.pendingAmount,
      },
      rooms: priorRoomStates,
      booking: priorBookingState,
      hadInvoice: Boolean(existingInv),
      invoice: existingInv || null,
      finalInvoiceId: finalInvoice.id,
    };
    preCheckoutGuestSnapRef.current = null;
    onUpdateCheckins(
      checkins.map(c =>
        c.id === finalizedGuest.id
          ? { ...finalizedGuest, checkoutUndoSnapshot: undoSnapshot, checkoutUndoneAt: undefined, checkoutUndoneBy: undefined }
          : c
      )
    );

    onAddAuditLog(
      'Guest Checked Out',
      `Checked out ${finalizedGuest.guestName} from Room ${finalizedGuest.roomNumber}.${
        calc.damageSum > 0 ? ` Room Damage/Fine added: ₹${calc.damageSum}.` : ''
      } Final Invoice: ${invNum} (₹${calc.grandTotal}).`
    );

    showToast(
      `Check-Out Complete for Room ${finalizedGuest.roomNumber} (${finalizedGuest.guestName})! Final Invoice ${invNum} ready.`,
      'success'
    );

    setSelectedBookingForInvoice({
      ...(matchedBooking || {}),
      id: finalizedGuest.id,
      guestName: finalizedGuest.guestName,
      mobile: finalizedGuest.mobile,
      email: matchedBooking?.email || finalizedGuest.emailAddress || '',
      aadhaarNumber: finalizedGuest.aadhaarNumber || '',
      address: finalizedGuest.address || '',
      adults: finalizedGuest.adults || 1,
      children: finalizedGuest.children || 0,
      nights: calc.nights,
      bookingAmount: calc.grandTotal,
      bookingSource: finalizedGuest.bookingSource || 'Direct',
      roomNumber: finalizedGuest.roomNumber,
      roomType: (finalizedGuest.roomType || matchedBooking?.roomType || 'Standard') as any,
      checkInDate: finalizedGuest.checkInDate,
      checkOutDate: finalizedGuest.checkOutDate,
      advanceAmount: totalPaidFinal,
      paymentMethod: (resolvedSummaryMethod as any) || 'UPI',
      isCheckedIn: false,
      isCompleted: true,
      status: 'CheckedOut' as any
    } as Booking);
    setCheckoutConfirmGuest(null);
    onSelectSubTab('billing');
  };

  // ───────────── UNDO CHECK-OUT (valid for 24 hours after check-out) ─────────────

  return {
    ...model,
    handleConfirmFinalCheckOut,
  };
}
