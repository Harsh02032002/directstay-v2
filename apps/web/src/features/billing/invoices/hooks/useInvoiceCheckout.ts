import React, { useState } from 'react';
import { getValidHybridSplits, formatHybridLabel } from '../.././HybridSplitPaymentBox';
import { Invoice, PaymentRecord, ExtraCharge } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { evaluateAndBuildInvoice, normalizeInvoiceConditions, deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import type { useInvoices } from '../hooks/useInvoices';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useInvoiceCheckout(model: ReturnType<typeof useInvoices>) {
  const {
    activeCheckin, chargeAmount, chargeDescription, chargeCategory, checkins, onUpdateCheckins,
    onAddAuditLog, setChargeDescription, setChargeAmount, setSelectedCheckInId, setIsAmountOverridden,
    calculateStayTotals, setCheckoutPayAmount, setIsFullyPending, setDiscount, setCheckoutNotes,
    checkoutPayAmount, checkoutPayMethod, checkoutHybridRows, checkoutNotes, deduplicateExtraCharges,
    rooms, bookings, hotelSettings, isGstBillingEnabled, checkoutGstRate, invoices, discount,
    onUpdateRooms, onUpdateBookings, onUpdateInvoices, setSelectedInvoice, setInvoiceCategoryFilter,
    setSearch, setIsCheckoutFormOpen, selectedInvoice, configuredDefaultGst,
    setSelectedBookingForNewInvId, setNewInvGuestName, setNewInvMobile, setNewInvRoomNumber,
    setNewInvCheckInDate, setNewInvCheckOutDate, setNewInvRoomCharges, setNewInvHasExtraBed,
    setNewInvExtraBedCount, setNewInvExtraBedRate, setNewInvExtraPersonCharges, setNewInvDiscount,
    setNewInvGstRate, setNewInvAdvancePaid, setNewInvPaymentMethod, setNewInvType, setNewInvNotes,
    setIsBookingInvoiceModalOpen, setNotification,
  } = model;

  const handleAddExtraAncillaryCharge = () => {
    if (!activeCheckin) {
      showToast('Please select an active checked-in guest first.', 'error');
      return;
    }
    const parsedAmount = Number(chargeAmount);
    if (!parsedAmount || parsedAmount <= 0) {
      showToast('Please enter a Cost (₹) amount greater than 0.', 'warning');
      return;
    }

    const finalDesc = (chargeDescription || '').trim() || `${chargeCategory} Charge`;

    const newCharge: ExtraCharge = {
      id: `EC-${Date.now()}`,
      category: chargeCategory,
      description: finalDesc,
      amount: parsedAmount,
      dateTime: new Date().toISOString()
    };

    const updatedCheckins = checkins.map(c => {
      if (c.id === activeCheckin.id) {
        const existingCharges = c.extraCharges || [];
        return {
          ...c,
          extraCharges: [...existingCharges, newCharge]
        };
      }
      return c;
    });

    onUpdateCheckins(updatedCheckins);
    onAddAuditLog('Ancillary Charge Added', `Added ${chargeCategory} charge of ₹${parsedAmount} (${finalDesc}) to guest ${activeCheckin.guestName} (Room ${activeCheckin.roomNumber}).`);
    showToast(`Added ₹${parsedAmount.toLocaleString()} (${finalDesc}) to stay bill`, 'success');
    
    // Reset charge input form
    setChargeDescription('');
    setChargeAmount(0);
  };

  // deletes an inline ancillary charge
  const handleDeleteAncillaryCharge = (chargeId: string) => {
    if (!activeCheckin) return;

    const updatedCheckins = checkins.map(c => {
      if (c.id === activeCheckin.id) {
        const existingCharges = c.extraCharges || [];
        return {
          ...c,
          extraCharges: existingCharges.filter(ec => ec.id !== chargeId)
        };
      }
      return c;
    });

    onUpdateCheckins(updatedCheckins);
    onAddAuditLog('Ancillary Charge Deleted', `Removed charge from guest ${activeCheckin.guestName}.`);
  };

  // trigger selected guest form sync on change
  const handleCheckInSelected = (checkinId: string) => {
    setSelectedCheckInId(checkinId);
    const selected = checkins.find(c => c.id === checkinId);
    setIsAmountOverridden(false);
    if (selected) {
      const totals = calculateStayTotals(selected);
      setCheckoutPayAmount(totals.dueAmount > 0 ? totals.dueAmount : 0);
      setIsFullyPending(false);
      setDiscount(0);
      setCheckoutNotes('');
    }
  };

  // checkout submission
  const handleExecuteCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCheckin) {
      showToast('Selection Error: Please choose an active checked-in guest.', 'error');
      return;
    }
    if (activeCheckin.checkedOutDateTime) {
      showToast(`Already Checked Out: Guest ${activeCheckin.guestName} has already completed checkout.`, 'error');
      return;
    }
 
    const totals = calculateStayTotals(activeCheckin);
    const depositBalance = activeCheckin.depositBalance ?? 0;
    const appliedDeposit = Math.min(totals.dueAmount > 0 ? totals.dueAmount : 0, depositBalance);
    const remainingDue = (totals.dueAmount > 0 ? totals.dueAmount : 0) - appliedDeposit;
    const amountToRecord = checkoutPayAmount;

    // Custom settlement allowance: If user wants to check out with partial payment/outstanding dues
    if (remainingDue > 0.05 && amountToRecord < remainingDue) {
      const confirmPartial = window.confirm(
        `Outstanding Balance Notice:\n\nYou are checking out with ₹${amountToRecord.toLocaleString()} received, which is less than the outstanding balance of ₹${remainingDue.toLocaleString()} (after applying deposit of ₹${appliedDeposit.toLocaleString()}).\n\nRemaining ₹${(remainingDue - amountToRecord).toLocaleString()} will be recorded as pending credit/due in the guest ledger. Do you want to proceed and complete the checkout?`
      );
      if (!confirmPartial) {
        return;
      }
    }
    
    // 1. Save final checkout payment record (if payment recorded)
    let updatedPayments = [...(activeCheckin.payments || [])];
    let newDepositBalance = depositBalance;
    
    if (appliedDeposit > 0) {
      updatedPayments.push({
        id: `PAY-DEP-SETTLE-${Date.now()}`,
        amount: appliedDeposit,
        paymentMethod: 'UPI',
        paymentType: 'Settle Balance',
        dateTime: new Date().toISOString(),
        notes: `Dues settled using stored Guest Deposit Balance (₹${appliedDeposit.toLocaleString()} applied)`
      });
      newDepositBalance -= appliedDeposit;
    }

    let finalDue = remainingDue - amountToRecord;
  
    if (checkoutPayMethod === 'Hybrid' && getValidHybridSplits(checkoutHybridRows).length > 0) {
      const validSplits = getValidHybridSplits(checkoutHybridRows);
      const splitTotal = Math.round(validSplits.reduce((s, r) => s + r.amount, 0) * 100) / 100;
      finalDue = remainingDue - splitTotal;
      const baseTs = Date.now();
      validSplits.forEach((sp, idx) => {
        updatedPayments.push({
          id: `PAY-CO-${baseTs}-${idx}`,
          amount: sp.amount,
          paymentMethod: sp.method as any,
          paymentType: finalDue <= 0 ? 'Settle Balance' : 'Partial Payment',
          dateTime: new Date().toISOString(),
          notes: checkoutNotes ? `${checkoutNotes} (Hybrid ${sp.method})` : `Hybrid split (${sp.method})`
        });
      });
      if (finalDue < 0) {
        newDepositBalance += Math.abs(finalDue);
        finalDue = 0;
      }
    } else if (amountToRecord > 0) {
      const checkoutPayment: PaymentRecord = {
        id: `PAY-CO-${Date.now()}`,
        amount: amountToRecord,
        paymentMethod: checkoutPayMethod as any,
        paymentType: finalDue <= 0 ? 'Settle Balance' : 'Partial Payment',
        dateTime: new Date().toISOString(),
        notes: checkoutNotes || undefined
      };
      updatedPayments.push(checkoutPayment);
  
      if (finalDue < 0) {
        // user overpaid! Save as deposit balance
        newDepositBalance += Math.abs(finalDue);
        finalDue = 0;
      }
    }

    // Auto-include any pending un-added chargeAmount typed in the Cost (₹) box
    const rawExtraCharges: ExtraCharge[] = [...(activeCheckin.extraCharges || [])];
    if (Number(chargeAmount) > 0) {
      rawExtraCharges.push({
        id: `EC-${Date.now()}`,
        category: chargeCategory,
        description: (chargeDescription || '').trim() || `${chargeCategory} Charge`,
        amount: Number(chargeAmount),
        dateTime: new Date().toISOString(),
        sourceType: 'manual'
      });
    }
    const finalExtraCharges: ExtraCharge[] = deduplicateExtraCharges(rawExtraCharges);

    // 2. Mark Check-in as checked-out
    const checkOutTime = new Date().toISOString();
    const updatedCheckins = checkins.map(c => {
      if (c.id === activeCheckin.id) {
        return {
          ...c,
          extraCharges: finalExtraCharges,
          payments: updatedPayments,
          depositBalance: newDepositBalance,
          pendingAmount: finalDue > 0 ? finalDue : 0,
          checkedOutDateTime: checkOutTime,
          checkedOutBy: 'Desk Manager'
        };
      }
      return c;
    });

    // 3. Mark all rooms allocated to this stay as Dirty for housekeeping
    const stayRoomNumbers = Array.from(
      new Set([
        activeCheckin.roomNumber,
        ...(activeCheckin.bookedRooms || []).map(br => br.roomNumber)
      ].filter(Boolean))
    );
    const updatedRooms = rooms.map(r => {
      if (stayRoomNumbers.includes(r.number)) {
        return {
          ...r,
          status: 'Dirty' as const, // Room status changes to Dirty to await housekeeping inspection
          cleaningStatus: 'Dirty' as const
        };
      }
      return r;
    });

    // 4. Update booking record ONLY by booking ID (never mark unrelated future bookings in that room as CheckedOut)
    const updatedBookings = bookings.map(b => {
      if (
        b.id === activeCheckin.id ||
        ((activeCheckin as any).bookingId && b.id === (activeCheckin as any).bookingId)
      ) {
        return {
          ...b,
          isCheckedIn: false,
          status: 'CheckedOut' as any,
          isCompleted: true
        };
      }
      return b;
    });

    // 5. Generate or upgrade the single authoritative Tax Invoice via centralized 8-condition engine
    const activeConditions = normalizeInvoiceConditions(hotelSettings?.invoiceConditions, {
      ...hotelSettings,
      isGstEnabled: isGstBillingEnabled,
      defaultGstRate: isGstBillingEnabled ? checkoutGstRate : 0
    });

    const updatedCheckinObj = updatedCheckins.find(c => c.id === activeCheckin.id) || {
      ...activeCheckin,
      extraCharges: finalExtraCharges,
      payments: updatedPayments,
      checkedOutDateTime: checkOutTime
    };
    const updatedBookingObj =
      updatedBookings.find(
        b =>
          b.id === activeCheckin.id ||
          ((activeCheckin as any).bookingId && b.id === (activeCheckin as any).bookingId)
      ) || null;

    const evalResult = evaluateAndBuildInvoice({
      hotelId: activeCheckin.hotelId || hotelSettings?.id || (typeof window !== 'undefined' ? sessionStorage.getItem('pms_hotel_id') || undefined : undefined),
      hotelSettings,
      booking: updatedBookingObj,
      checkin: updatedCheckinObj,
      rooms: updatedRooms,
      existingInvoices: invoices,
      conditions: activeConditions,
      isManualAction: false,
      isCheckoutTrigger: true,
      overrideDiscount: discount,
      overrideGstRate: isGstBillingEnabled ? checkoutGstRate : 0,
      overridePaymentMethod:
        checkoutPayMethod === 'Hybrid' ? formatHybridLabel(checkoutHybridRows) : checkoutPayMethod,
      overrideNotes: checkoutNotes,
      invoiceType: 'Tax Invoice'
    });

    if (!evalResult.allowed && !evalResult.existingInvoice) {
      showToast(evalResult.blockingReasons[0] || 'Invoice conditions not met for checkout.', 'warning');
      return;
    }

    const finalInvoice: Invoice = evalResult.invoice || evalResult.existingInvoice!;
    const mergedInvoices = deduplicateInvoicesByBooking(
      invoices.some(
        inv =>
          inv.id === finalInvoice.id ||
          (!inv.isSeparateInvoice && inv.bookingId && inv.bookingId === finalInvoice.bookingId)
      )
        ? invoices.map(inv =>
            inv.id === finalInvoice.id ||
            (!inv.isSeparateInvoice && inv.bookingId && inv.bookingId === finalInvoice.bookingId)
              ? finalInvoice
              : inv
          )
        : [finalInvoice, ...invoices]
    );

    onUpdateCheckins(updatedCheckins);
    onUpdateRooms(updatedRooms);
    onUpdateBookings(updatedBookings);
    onUpdateInvoices(mergedInvoices);

    onAddAuditLog('Guest Checked Out', `Completed stay checkout for ${activeCheckin.guestName} (Room ${activeCheckin.roomNumber}). Invoice finalized: ${finalInvoice.invoiceNumber} (Invoice Status: ${finalInvoice.invoiceStatus || 'Finalized'}, Payment Status: ${finalInvoice.paymentStatus || (finalInvoice.isPaid ? 'Paid' : 'Unpaid')}).`);
    
    // Auto-select the finalized invoice for previewing/printing
    setSelectedInvoice(finalInvoice);
    setInvoiceCategoryFilter('All');
    setSearch('');
    setIsCheckoutFormOpen(false);

    // reset checkout state
    setSelectedCheckInId('');
    setDiscount(0);
    setChargeAmount(0);
    setChargeDescription('');
    setCheckoutPayAmount(0);
    setCheckoutNotes('');

    triggerToast(`Checkout finalized! Room ${activeCheckin.roomNumber} has been marked as Dirty for housekeeping.`);
  };

  const handleSettlePaidStatus = (id: string) => {
    const updated = invoices.map(inv => inv.id === id ? { ...inv, isPaid: true, pendingAmount: 0 } : inv);
    onUpdateInvoices(updated);
    if (selectedInvoice && selectedInvoice.id === id) {
      setSelectedInvoice({ ...selectedInvoice, isPaid: true, pendingAmount: 0 });
    }
    triggerToast('Invoice balance settled successfully.');
  };

  const [isSeparateInvoiceMode, setIsSeparateInvoiceMode] = useState<boolean>(false);
  const [separateParentInvoice, setSeparateParentInvoice] = useState<Invoice | null>(null);

  // Strict GST Immutability: Open Separate Invoice creation modal instead of editing GST on an existing invoice
  const handleOpenSeparateInvoiceModalFrom = (sourceInv: Invoice, preferOppositeGst: boolean = true) => {
    const sourceHasGst = Number(sourceInv.gst || 0) > 0 || (sourceInv.gstRate !== undefined && Number(sourceInv.gstRate) > 0 && !sourceInv.isWithoutGst);
    const nextRate = preferOppositeGst
      ? (sourceHasGst ? 0 : (configuredDefaultGst > 0 ? configuredDefaultGst : 5))
      : (sourceHasGst ? (Number(sourceInv.gstRate) || configuredDefaultGst || 5) : 0);
    setIsSeparateInvoiceMode(true);
    setSeparateParentInvoice(sourceInv);
    setSelectedBookingForNewInvId(sourceInv.bookingId || '');
    setNewInvGuestName(sourceInv.guestName || '');
    setNewInvMobile(sourceInv.guestMobile || '');
    setNewInvRoomNumber(sourceInv.roomNumber || '');
    setNewInvCheckInDate(sourceInv.checkInDate || getTodayIst());
    setNewInvCheckOutDate(sourceInv.checkOutDate || getTodayIst());
    const baseRoomCharges = Number(sourceInv.roomCharges || sourceInv.subtotal || 0);
    setNewInvRoomCharges(baseRoomCharges);
    setNewInvHasExtraBed(Number(sourceInv.extraBedCharges || 0) > 0);
    setNewInvExtraBedCount(Number(sourceInv.extraBedCount || 1));
    setNewInvExtraBedRate(Number(sourceInv.extraBedRate || 500));
    setNewInvExtraPersonCharges(Number(sourceInv.extraPersonCharges || 0));
    setNewInvDiscount(Number(sourceInv.discount || 0));
    setNewInvGstRate(nextRate);
    const existingPaid = Number(sourceInv.advancePaid ?? (sourceInv.isPaid ? sourceInv.finalAmount : 0));
    const estimatedNewTotal = nextRate > 0 ? existingPaid : baseRoomCharges;
    setNewInvAdvancePaid(nextRate === 0 && existingPaid > estimatedNewTotal ? estimatedNewTotal : existingPaid);
    setNewInvPaymentMethod((sourceInv.paymentMethod as any) || 'UPI');
    setNewInvType(nextRate > 0 ? 'Tax Invoice' : 'Booking Invoice');
    setNewInvNotes(`Reconciled ${nextRate > 0 ? `With GST (${nextRate}%)` : 'No GST'} invoice replacing ${sourceInv.invoiceNumber}`);
    setIsBookingInvoiceModalOpen(true);
  };

  const triggerToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification('');
    }, 4000);
  };

  // Edit Existing Invoice Modal State

  return {
    ...model,
    triggerToast, isSeparateInvoiceMode, separateParentInvoice, setIsSeparateInvoiceMode,
    setSeparateParentInvoice, handleOpenSeparateInvoiceModalFrom, handleSettlePaidStatus,
    handleCheckInSelected, handleAddExtraAncillaryCharge, handleDeleteAncillaryCharge,
    handleExecuteCheckout,
  };
}
