import { getValidHybridSplits } from '../../../billing/HybridSplitPaymentBox';
import { GuestCheckIn, Invoice } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { resolveActualCheckOutDate } from '../../../../shared/lib/formatters';
import { evaluateAndBuildInvoice, normalizeInvoiceConditions, deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import { isActiveInvoice } from '@directstay/shared/billing/stayBilling';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import type { createCheckoutDraftActions } from '../utils/createCheckoutDraftActions';

export function createCheckoutAction(model: ReturnType<typeof createCheckoutDraftActions>) {
  const {
    checkoutCheckIn, checkoutBooking, damageFineAmount, damageItemDesc, setDamageFineAmount,
    setDamageItemDesc, newChargeAmount, newChargeDesc, newChargeCategory, setNewChargeAmount,
    setNewChargeDesc, settleMethod, settleHybridRows, settleNotes, setSettleAmount, setSettleNotes,
    setSettleMethod, settleAmount, getCheckoutFinancialSummary, hotelSettings, checkoutGstRate,
    setIsCheckoutModalOpen, setCheckoutCheckIn, setCheckoutBooking, onCheckOut, markAsDue,
    onUpdateCheckins, checkins, onUpdateRooms, rooms, onUpdateBookings, bookings, invoices,
    onUpdateInvoices, onAddAuditLog,
  } = model;

  const handleCompleteUnifiedCheckout = async () => {
    if (!checkoutCheckIn || !checkoutBooking) return;

    if (checkoutCheckIn.checkedOutDateTime || String(checkoutBooking.status || '').toLowerCase() === 'checkedout') {
      showToast(`Already Checked Out: Guest ${checkoutCheckIn.guestName} has already completed checkout.`, 'error');
      return;
    }

    // If admin typed a Damage Fine amount or Extra Charge amount without clicking "+ Add", include it automatically!
    let workingCheckIn: GuestCheckIn = {
      ...checkoutCheckIn,
      extraCharges: [...(checkoutCheckIn.extraCharges || [])]
    };

    if (Number(damageFineAmount) > 0) {
      const autoFineDesc = (damageItemDesc || '').trim() || 'Room Damage / Breakage Fine';
      workingCheckIn.extraCharges = [
        ...(workingCheckIn.extraCharges || []),
        {
          id: `EC-FINE-${Date.now()}`,
          category: 'Damage',
          description: `Damage Fine: ${autoFineDesc}`,
          amount: Number(damageFineAmount),
          dateTime: new Date().toISOString()
        }
      ];
      setDamageFineAmount(0);
      setDamageItemDesc('');
    }

    if (Number(newChargeAmount) > 0) {
      const autoExtraDesc = (newChargeDesc || '').trim() || `${newChargeCategory} Charge`;
      workingCheckIn.extraCharges = [
        ...(workingCheckIn.extraCharges || []),
        {
          id: `EC-${Date.now() + 1}`,
          category: newChargeCategory,
          description: autoExtraDesc,
          amount: Number(newChargeAmount),
          dateTime: new Date().toISOString()
        }
      ];
      setNewChargeAmount(0);
      setNewChargeDesc('');
    }

    if (settleMethod === 'Hybrid' && getValidHybridSplits(settleHybridRows).length > 0) {
      const baseTs = Date.now();
      workingCheckIn.payments = [
        ...(workingCheckIn.payments || []),
        ...getValidHybridSplits(settleHybridRows).map((sp, idx) => ({
          id: `PAY-SETTLE-${baseTs}-${idx}`,
          amount: sp.amount,
          paymentMethod: sp.method as any,
          paymentType: 'Settle Balance' as const,
          dateTime: new Date().toISOString(),
          notes: settleNotes ? `${settleNotes} (Hybrid ${sp.method})` : `Hybrid split checkout (${sp.method})`
        }))
      ];
      setSettleAmount(0);
      setSettleNotes('');
      setSettleMethod('UPI');
    } else if (Number(settleAmount) > 0) {
      workingCheckIn.payments = [
        ...(workingCheckIn.payments || []),
        {
          id: `PAY-SETTLE-${Date.now()}`,
          amount: Number(settleAmount),
          paymentMethod: settleMethod as any,
          paymentType: 'Settle Balance',
          dateTime: new Date().toISOString(),
          notes: settleNotes || 'Checkout balance settlement'
        }
      ];
      setSettleAmount(0);
      setSettleNotes('');
    }

    const summary = getCheckoutFinancialSummary(workingCheckIn);

    // 1. Mark Check-in as checked-out (do NOT insert fake payment records when Marked as Due — keep invoiceStatus and paymentStatus separate)
    const checkOutTime = new Date().toISOString();
    const finalPayments = [...(workingCheckIn.payments || [])];
    const { effectiveCheckOutDate: resolvedEarlyOutDate } = resolveActualCheckOutDate({
      checkInDate: workingCheckIn.checkInDate || checkoutBooking.checkInDate,
      plannedCheckOutDate: workingCheckIn.checkOutDate || checkoutBooking.checkOutDate,
      isOpenStay: (workingCheckIn as any).isOpenStay || (checkoutBooking as any).isOpenStay,
      actualDateStr: getTodayIst(),
    });

    if (hasAuthSessionToken()) {
      const existingChargeIds = new Set((checkoutCheckIn.extraCharges || []).map(ec => ec.id));
      const newExtraCharges = (workingCheckIn.extraCharges || []).filter(ec => !existingChargeIds.has(ec.id));
      const existingPayIds = new Set((checkoutCheckIn.payments || []).map(p => p.id));
      const newSettlementPays = finalPayments.filter(p => !existingPayIds.has(p.id));
      try {
        const authRes = await callAuthoritativeBillingApi(
          '/api/billing/checkout/finalize',
          {
            hotelId: workingCheckIn.hotelId || checkoutBooking.hotelId || hotelSettings?.id,
            bookingId: checkoutBooking.id,
            checkinId: workingCheckIn.id,
            checkOutDate: resolvedEarlyOutDate,
            gstMode:
              checkoutGstRate <= 0
                ? 'non_gst'
                : workingCheckIn.roomRateIncludesGst
                ? 'including_gst'
                : 'gst_extra',
            overrideGstRate: checkoutGstRate,
            additionalCharges: newExtraCharges.map(ec => ({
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
              amount: ec.amount,
              roomNumber: workingCheckIn.roomNumber,
            })),
            additionalPayments: newSettlementPays.map(p => ({
              id: p.id,
              amount: Number(p.amount) || 0,
              method: p.paymentMethod || 'Cash',
              date: resolvedEarlyOutDate,
              note: p.notes || 'Checkout balance settlement',
            })),
          },
          { idempotencyKey: generateIdempotencyKey(`today-co-${workingCheckIn.id}`) }
        );
        publishAuthoritativeStatePatch({
          hotelId: workingCheckIn.hotelId || checkoutBooking.hotelId || hotelSettings?.id,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode || 'upsert',
          rooms: authRes.rooms,
          bookings: authRes.bookings,
          checkins: authRes.checkins,
          invoices: authRes.invoices,
          vouchers: authRes.vouchers,
          auditLogs: authRes.auditLogs,
        });
        const invNum = authRes?.invoice?.invoiceNumber || '';
        showToast(
          `Check-Out Complete for ${workingCheckIn.guestName} (Room ${workingCheckIn.roomNumber})! Opening Invoice ${invNum}...`,
          'success'
        );
        setIsCheckoutModalOpen(false);
        setCheckoutCheckIn(null);
        setCheckoutBooking(null);
        onCheckOut({
          ...checkoutBooking,
          id: workingCheckIn.id,
          guestName: workingCheckIn.guestName,
          mobile: workingCheckIn.mobile,
          roomNumber: workingCheckIn.roomNumber,
          isCheckedIn: false,
          isCompleted: true,
          status: 'CheckedOut' as any,
        });
        return;
      } catch (err: any) {
        showToast(err?.message || 'Checkout failed on server. Please retry.', 'error');
        return;
      }
    }

    const finalizedCheckIn: GuestCheckIn = {
      ...workingCheckIn,
      checkOutDate: resolvedEarlyOutDate,
      payments: finalPayments,
      pendingAmount: summary.dueAmount > 0 ? summary.dueAmount : 0,
      checkedOutDateTime: checkOutTime,
      checkedOutBy: markAsDue ? 'Receptionist (Marked as Due)' : 'Desk Agent'
    };

    if (onUpdateCheckins) {
      const otherCheckins = checkins.filter(c => c.id !== finalizedCheckIn.id);
      onUpdateCheckins([...otherCheckins, finalizedCheckIn]);
    }

    // 2. Mark all rooms allocated to this stay as Dirty
    if (onUpdateRooms) {
      const stayRoomNumbers = Array.from(
        new Set([
          workingCheckIn.roomNumber,
          ...(workingCheckIn.bookedRooms || []).map(br => br.roomNumber)
        ].filter(Boolean))
      );
      const updatedRooms = rooms.map(r => {
        if (stayRoomNumbers.includes(r.number)) {
          return {
            ...r,
            status: 'Dirty' as const,
            cleaningStatus: 'Dirty' as const
          };
        }
        return r;
      });
      onUpdateRooms(updatedRooms);
    }

    // 3. Update Booking status to CheckedOut
    if (onUpdateBookings) {
      const updatedBookings = bookings.map(b => {
        if (b.id === checkoutBooking.id) {
          return {
            ...b,
            checkOutDate: resolvedEarlyOutDate,
            isCheckedIn: false,
            status: 'CheckedOut' as any,
            isCompleted: true
          };
        }
        return b;
      });
      onUpdateBookings(updatedBookings);
    }

    // 4. Generate or update the single final Tax Invoice via centralized 8-condition engine
    // Always pick up CGST + SGST rate automatically from Hotel Settings
    const existingInv = invoices.find(
      inv =>
        isActiveInvoice(inv) &&
        !inv.isSeparateInvoice &&
        (inv.bookingId === finalizedCheckIn.id ||
          inv.bookingId === checkoutBooking.id ||
          (inv.roomNumber === finalizedCheckIn.roomNumber && inv.guestName === finalizedCheckIn.guestName))
    );
    const gstRate = checkoutGstRate;
    const activeConditions = normalizeInvoiceConditions(hotelSettings?.invoiceConditions, {
      isGstEnabled: gstRate > 0,
      defaultGstRate: gstRate
    });

    const evalResult = evaluateAndBuildInvoice({
      hotelId: finalizedCheckIn.hotelId || checkoutBooking.hotelId || hotelSettings?.id,
      booking: {
        ...checkoutBooking,
        checkOutDate: resolvedEarlyOutDate,
        isCheckedIn: false,
        status: 'CheckedOut' as any,
        isCompleted: true
      },
      checkin: finalizedCheckIn,
      rooms,
      existingInvoices: invoices,
      conditions: activeConditions,
      isManualAction: false,
      isCheckoutTrigger: true,
      allowUpdateExistingFinalOnCheckout: true,
      overrideRoomCharges: summary.bookingPrice,
      overrideGstRate: gstRate,
      overrideAdvancePaid: summary.totalPaid,
      invoiceType: 'Tax Invoice'
    });

    const invoiceNum =
      evalResult.invoice?.invoiceNumber ||
      existingInv?.invoiceNumber ||
      `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(4, '0')}`;
    const gstAmt = summary.gst;
    const finalAmtWithGst = summary.grandTotal;
    const netPending = Math.max(0, parseFloat((finalAmtWithGst - summary.totalPaid).toFixed(2)));

    const finalInvoice: Invoice = evalResult.invoice || {
      ...(existingInv || {}),
      id: existingInv?.id || `INV-${Date.now()}`,
      invoiceNumber: invoiceNum,
      bookingId: finalizedCheckIn.id,
      guestName: finalizedCheckIn.guestName,
      guestMobile: finalizedCheckIn.mobile,
      roomNumber: finalizedCheckIn.roomNumber,
      checkInDate: finalizedCheckIn.checkInDate,
      checkOutDate: finalizedCheckIn.checkOutDate,
      roomCharges: summary.bookingPrice,
      foodCharges: summary.foodCharges,
      waterCharges: summary.waterCharges,
      otherCharges: summary.otherCharges + summary.extraCharges,
      subtotal: summary.subtotal,
      gst: gstAmt,
      cgst: summary.cgst,
      sgst: summary.sgst,
      discount: 0,
      finalAmount: finalAmtWithGst,
      advancePaid: summary.totalPaid,
      pendingAmount: netPending,
      invoiceType: 'Tax Invoice',
      invoiceStatus: 'Finalized',
      paymentStatus: netPending <= 0 ? 'Paid' : summary.totalPaid > 0 ? 'Partially Paid' : 'Unpaid',
      isFinalInvoice: true,
      dateCreated: resolvedEarlyOutDate,
      isPaid: netPending <= 0,
      gstRate
    };

    if (onUpdateInvoices) {
      const mergedList = deduplicateInvoicesByBooking(
        invoices.some(
          inv =>
            inv.id === finalInvoice.id ||
            (existingInv && inv.id === existingInv.id) ||
            (inv.bookingId && (inv.bookingId === finalInvoice.bookingId || inv.bookingId === checkoutBooking.id))
        )
          ? invoices.map(inv =>
              inv.id === finalInvoice.id ||
              (existingInv && inv.id === existingInv.id) ||
              (inv.bookingId && (inv.bookingId === finalInvoice.bookingId || inv.bookingId === checkoutBooking.id))
                ? finalInvoice
                : inv
            )
          : [finalInvoice, ...invoices]
      );
      onUpdateInvoices(mergedList);
    }

    if (onAddAuditLog) {
      onAddAuditLog('Guest Checked Out', `Stay checkout completed for ${finalizedCheckIn.guestName} (Room ${finalizedCheckIn.roomNumber}). Final Invoice generated: ${invoiceNum} (₹${finalAmtWithGst}).`);
    }

    showToast(
      `Check-Out Complete for ${finalizedCheckIn.guestName} (Room ${finalizedCheckIn.roomNumber})! Opening Invoice ${invoiceNum}...`,
      'success'
    );

    // 5. Close checkout modal and redirect straight to the Invoices & Billing page with this guest's invoice selected
    setIsCheckoutModalOpen(false);
    setCheckoutCheckIn(null);
    setCheckoutBooking(null);
    onCheckOut({
      ...checkoutBooking,
      id: finalizedCheckIn.id,
      guestName: finalizedCheckIn.guestName,
      mobile: finalizedCheckIn.mobile,
      roomNumber: finalizedCheckIn.roomNumber,
      isCheckedIn: false,
      isCompleted: true,
      status: 'CheckedOut' as any
    });
  };

  // Fast registration receipt triggers — route cleanly through isolated A4 GRC print window

  return {
    ...model,
    handleCompleteUnifiedCheckout,
  };
}
