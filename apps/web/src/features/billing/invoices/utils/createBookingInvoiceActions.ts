import React from 'react';
import { formatHybridLabel } from '../.././HybridSplitPaymentBox';
import { Booking } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { evaluateAndBuildInvoice, normalizeInvoiceConditions, deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import type { createSaveInvoice } from '../utils/createSaveInvoice';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function createBookingInvoiceActions(model: ReturnType<typeof createSaveInvoice>) {
  const {
    setSelectedBookingForNewInvId, checkins, setNewInvGuestName, setNewInvMobile, setNewInvRoomNumber,
    setNewInvCheckInDate, setNewInvCheckOutDate, calcNightsCount, rooms, setNewInvRoomCharges,
    setNewInvHasExtraBed, setNewInvExtraBedCount, setNewInvExtraBedRate, setNewInvExtraPersonCharges,
    setNewInvAdvancePaid, setNewInvPaymentMethod, setNewInvDiscount, setNewInvGstRate, setNewInvNotes,
    bookings, newInvGuestName, newInvCheckInDate, newInvCheckOutDate, newInvHasExtraBed,
    newInvExtraBedCount, newInvExtraBedRate, selectedBookingForNewInvId, invoices, isSeparateInvoiceMode,
    hotelSettings, newInvGstRate, newInvMobile, newInvRoomNumber, newInvRoomCharges, newInvAdvancePaid,
    newInvPaymentMethod, newInvHybridRows, newInvType, newInvExtraPersonCharges, newInvDiscount,
    newInvNotes, separateParentInvoice, setSelectedInvoice, setIsBookingInvoiceModalOpen,
    onUpdateInvoices, onAddAuditLog, setIsSeparateInvoiceMode, setSeparateParentInvoice, triggerToast,
    search, dateFilterType, filterStartDate, filterEndDate, invoiceCategoryFilter,
  } = model;

  const handleSelectBookingForInvoice = (bookingId: string) => {
    setSelectedBookingForNewInvId(bookingId);
    const ck = checkins.find(c => c.id === bookingId);
    if (ck) {
      setNewInvGuestName(ck.guestName);
      setNewInvMobile(ck.mobile);
      setNewInvRoomNumber(ck.roomNumber);
      setNewInvCheckInDate(ck.checkInDate);
      setNewInvCheckOutDate(ck.checkOutDate);
      const nights = calcNightsCount(ck.checkInDate, ck.checkOutDate) || 1;
      const rate = ck.roomRate || rooms.find(r => r.number === ck.roomNumber)?.rate || 2000;
      setNewInvRoomCharges(rate * nights);
      setNewInvHasExtraBed(Boolean(ck.hasExtraBed));
      setNewInvExtraBedCount(ck.extraBedCount || 1);
      setNewInvExtraBedRate(ck.extraBedRate || 500);
      setNewInvExtraPersonCharges(ck.isGroupCheckIn ? 0 : Number(ck.extraPersonChargeApplied || 0));
      const structuredPrepaid =
        Array.isArray(ck.payments) && ck.payments.length > 0
          ? ck.payments.reduce((s, p) => s + (Number((p as any)?.amount) || 0), 0)
          : null;
      const scalarSplit = Number(ck.cashAmountPaid || 0) + Number(ck.onlineAmountPaid || 0);
      const totalPrepaid = Math.max(
        0,
        structuredPrepaid !== null
          ? structuredPrepaid
          : scalarSplit > 0
          ? scalarSplit
          : Number(ck.advanceAmount || 0)
      );
      setNewInvAdvancePaid(totalPrepaid);
      setNewInvPaymentMethod((ck.paymentMethod as any) || 'UPI');
      setNewInvDiscount(ck.discount || 0);
      if (ck.isWithoutGst === true || (ck.gstRate !== undefined && Number(ck.gstRate) <= 0)) {
        setNewInvGstRate(0);
      } else if (ck.gstRate !== undefined) {
        setNewInvGstRate(Number(ck.gstRate));
      }
      setNewInvNotes(`Official invoice for Stay #${ck.id} (Room ${ck.roomNumber})`);
      return;
    }
    const bk = bookings.find(b => b.id === bookingId);
    if (bk) {
      setNewInvGuestName(bk.guestName);
      setNewInvMobile(bk.mobile);
      setNewInvRoomNumber(bk.roomNumber);
      setNewInvCheckInDate(bk.checkInDate);
      setNewInvCheckOutDate(bk.checkOutDate);
      const nights = bk.nights || calcNightsCount(bk.checkInDate, bk.checkOutDate) || 1;
      const rate = rooms.find(r => r.category === bk.roomType || r.number === bk.roomNumber)?.rate || 2000;
      setNewInvRoomCharges(bk.bookingAmount || (rate * nights));
      setNewInvHasExtraBed(Boolean(bk.hasExtraBed));
      setNewInvExtraBedCount(bk.extraBedCount || 1);
      setNewInvExtraBedRate(bk.extraBedRate || 500);
      setNewInvExtraPersonCharges(0);
      setNewInvAdvancePaid(bk.advanceAmount || 0);
      setNewInvPaymentMethod(bk.paymentMethod as any || 'UPI');
      setNewInvDiscount(0);
      if (bk.isWithoutGst === true || (bk.gstRate !== undefined && Number(bk.gstRate) <= 0)) {
        setNewInvGstRate(0);
      } else if (bk.gstRate !== undefined) {
        setNewInvGstRate(Number(bk.gstRate));
      }
      setNewInvNotes(`Official invoice for Booking #${bk.id}`);
    }
  };

  const handleCreateBookingInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInvGuestName) {
      showToast('Please specify a valid guest name.', 'warning');
      return;
    }

    const nights = calcNightsCount(newInvCheckInDate, newInvCheckOutDate) || 1;
    const extraBedTotal = newInvHasExtraBed ? (newInvExtraBedCount * newInvExtraBedRate * nights) : 0;
    const targetBookingId = selectedBookingForNewInvId || `BKG-DIR-${Date.now()}`;
    const matchedBooking = bookings.find(b => b.id === targetBookingId) || null;
    const matchedCheckin = checkins.find(c => c.id === targetBookingId) || null;

    const existingInvForTarget = selectedBookingForNewInvId
      ? invoices.find(
          i =>
            !i.isSeparateInvoice &&
            (i.bookingId === selectedBookingForNewInvId || i.checkInId === selectedBookingForNewInvId)
        )
      : undefined;
    const shouldMintSeparateInvoice = Boolean(isSeparateInvoiceMode || existingInvForTarget);

    const activeConditions = normalizeInvoiceConditions(hotelSettings?.invoiceConditions, {
      ...hotelSettings,
      isGstEnabled: newInvGstRate > 0,
      defaultGstRate: newInvGstRate
    });

    const evalResult = evaluateAndBuildInvoice({
      hotelId: hotelSettings?.id || matchedCheckin?.hotelId || matchedBooking?.hotelId || (typeof window !== 'undefined' ? sessionStorage.getItem('pms_hotel_id') || undefined : undefined),
      hotelSettings,
      booking: matchedBooking || ({
        id: targetBookingId,
        guestName: newInvGuestName,
        mobile: newInvMobile,
        email: '',
        aadhaarNumber: '',
        address: '',
        adults: 2,
        children: 0,
        bookingSource: 'Direct',
        roomType: 'Deluxe',
        roomNumber: newInvRoomNumber || 'N/A',
        checkInDate: newInvCheckInDate || getTodayIst(),
        checkOutDate: newInvCheckOutDate || getTodayIst(),
        nights,
        bookingAmount: newInvRoomCharges,
        advanceAmount: newInvAdvancePaid,
        paymentMethod:
          newInvPaymentMethod === 'Hybrid' ? (formatHybridLabel(newInvHybridRows) as any) : newInvPaymentMethod,
        status: matchedCheckin ? (matchedCheckin.checkedOutDateTime ? 'CheckedOut' : 'Checked In') : 'Confirmed',
        isCheckedIn: Boolean(matchedCheckin)
      } as Booking),
      checkin: matchedCheckin,
      rooms,
      existingInvoices: invoices,
      conditions: activeConditions,
      isManualAction: true,
      isCheckoutTrigger: newInvType === 'Tax Invoice' && Boolean(matchedCheckin?.checkedOutDateTime),
      overrideGuestName: newInvGuestName,
      overrideMobile: newInvMobile,
      overrideRoomNumber: newInvRoomNumber || 'N/A',
      overrideCheckInDate: newInvCheckInDate,
      overrideCheckOutDate: newInvCheckOutDate,
      overrideRoomCharges: newInvRoomCharges,
      overrideExtraBedCharges: extraBedTotal,
      overrideExtraPersonCharges: Math.max(0, Number(newInvExtraPersonCharges) || 0),
      overrideDiscount: newInvDiscount,
      overrideGstRate: newInvGstRate,
      overrideAdvancePaid: newInvAdvancePaid,
      overridePaymentMethod:
        newInvPaymentMethod === 'Hybrid' ? formatHybridLabel(newInvHybridRows) : newInvPaymentMethod,
      overrideNotes: newInvNotes,
      invoiceType: newInvGstRate <= 0 && newInvType === 'Tax Invoice' ? 'Bill of Supply' : newInvType,
      createSeparateInvoice: shouldMintSeparateInvoice,
      parentInvoiceId: shouldMintSeparateInvoice ? (separateParentInvoice?.id || existingInvForTarget?.id) : undefined,
    });

    if (!shouldMintSeparateInvoice && evalResult.duplicatePrevented && evalResult.existingInvoice) {
      setSelectedInvoice(evalResult.existingInvoice);
      setIsBookingInvoiceModalOpen(false);
      showToast(
        `Final Invoice ${evalResult.existingInvoice.invoiceNumber} already exists for this stay. Displaying existing invoice.`,
        'info'
      );
      return;
    }

    if (!evalResult.allowed || !evalResult.invoice) {
      showToast(
        evalResult.blockingReasons[0] || 'Invoice conditions were not satisfied.',
        'warning'
      );
      return;
    }

    const newInvoice = evalResult.invoice;
    let baseInvoices = [...invoices];
    if (shouldMintSeparateInvoice && separateParentInvoice) {
      baseInvoices = baseInvoices.map(inv =>
        inv.id === separateParentInvoice.id
          ? {
              ...inv,
              isSuperseded: true,
              invoiceStatus: 'Superseded' as const,
              supersededByInvoiceId: newInvoice.id,
              supersededByInvoiceNumber: newInvoice.invoiceNumber,
              supersededAt: new Date().toISOString(),
            }
          : inv
      );
      // Cap advance payment to new finalAmount so no phantom refund is created unless genuinely confirmed
      if (Number(newInvoice.advancePaid || 0) > Number(newInvoice.finalAmount || 0)) {
        newInvoice.advancePaid = newInvoice.finalAmount;
        newInvoice.isPaid = true;
        (newInvoice as any).pendingAmount = 0;
        (newInvoice as any).refundDue = 0;
        (newInvoice as any).refundAmount = 0;
      }
    }

    const nextInvoices = shouldMintSeparateInvoice
      ? deduplicateInvoicesByBooking([newInvoice, ...baseInvoices])
      : deduplicateInvoicesByBooking(
          baseInvoices.some(
            inv =>
              inv.id === newInvoice.id ||
              (!inv.isSeparateInvoice && !inv.isSuperseded && inv.invoiceStatus !== 'Superseded' && inv.bookingId && inv.bookingId === newInvoice.bookingId)
          )
            ? baseInvoices.map(inv =>
                inv.id === newInvoice.id ||
                (!inv.isSeparateInvoice && !inv.isSuperseded && inv.invoiceStatus !== 'Superseded' && inv.bookingId && inv.bookingId === newInvoice.bookingId)
                  ? newInvoice
                  : inv
              )
            : [...baseInvoices, newInvoice]
        );

    onUpdateInvoices(nextInvoices);
    onAddAuditLog(
      shouldMintSeparateInvoice ? (separateParentInvoice ? 'Invoice Superseded & Re-Issued' : 'Separate Invoice Generated') : 'Invoice Generated',
      `Generated ${shouldMintSeparateInvoice ? 'SEPARATE ' : ''}${newInvoice.invoiceType || newInvType} (${newInvoice.invoiceNumber}, ${newInvGstRate > 0 ? `With GST ${newInvGstRate}%` : 'No GST'}) for ${newInvGuestName} (Room ${newInvRoomNumber}). Amount: ₹${newInvoice.finalAmount}${separateParentInvoice ? `. Superseded previous invoice ${separateParentInvoice.invoiceNumber}.` : ''}`
    );
    setSelectedInvoice(newInvoice);
    setIsBookingInvoiceModalOpen(false);
    setIsSeparateInvoiceMode(false);
    setSeparateParentInvoice(null);
    triggerToast(
      shouldMintSeparateInvoice
        ? (separateParentInvoice
            ? `New Invoice ${newInvoice.invoiceNumber} (${newInvGstRate > 0 ? 'With GST' : 'No GST'}) generated! Previous invoice ${separateParentInvoice.invoiceNumber} marked as superseded.`
            : `Separate Invoice ${newInvoice.invoiceNumber} (${newInvGstRate > 0 ? 'With GST' : 'No GST'}) generated without modifying existing invoice!`)
        : `Official Invoice ${newInvoice.invoiceNumber} generated successfully for ${newInvGuestName}!`
    );
  };

  // Filter list (Search + Category + Date-Wise Filter)
  const filteredInvoices = invoices.filter(inv => {
    const q = (search || '').toLowerCase();
    const matchesSearch =
      String(inv.guestName || '').toLowerCase().includes(q) ||
      String(inv.roomNumber || '').toLowerCase().includes(q) ||
      String(inv.invoiceNumber || '').toLowerCase().includes(q);
    if (!matchesSearch) return false;

    if (dateFilterType !== 'All') {
      const nowD = new Date();
      const todayIso = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`;
      const yD = new Date(nowD);
      yD.setDate(yD.getDate() - 1);
      const yesterdayIso = `${yD.getFullYear()}-${String(yD.getMonth() + 1).padStart(2, '0')}-${String(yD.getDate()).padStart(2, '0')}`;
      const thisMonthPrefix = todayIso.slice(0, 7);
      const invDate = String(
        inv.dateCreated || (inv as any).date || inv.checkOutDate || inv.checkInDate || ''
      ).slice(0, 10);
      if (dateFilterType === 'Today' && invDate !== todayIso) return false;
      if (dateFilterType === 'Yesterday' && invDate !== yesterdayIso) return false;
      if (dateFilterType === 'This Month' && !invDate.startsWith(thisMonthPrefix)) return false;
      if (
        dateFilterType === 'Range' &&
        ((filterStartDate && invDate < filterStartDate) ||
          (filterEndDate && invDate > filterEndDate))
      ) {
        return false;
      }
    }

    const isCn = Boolean(
      (inv as any).isCreditNote ||
        inv.invoiceType === 'Credit Note' ||
        String(inv.invoiceNumber || '').toUpperCase().startsWith('CN/')
    );
    if (invoiceCategoryFilter === 'Booking') {
      return !isCn && inv.invoiceType === 'Booking Invoice' && !inv.isSuperseded && inv.invoiceStatus !== 'Superseded';
    }
    if (invoiceCategoryFilter === 'Checkout') {
      return !isCn && inv.invoiceType !== 'Booking Invoice' && !inv.isSuperseded && inv.invoiceStatus !== 'Superseded';
    }
    if (invoiceCategoryFilter === 'Due') {
      return !isCn && !inv.isPaid && !inv.isSuperseded && inv.invoiceStatus !== 'Superseded';
    }
    if (invoiceCategoryFilter === 'Superseded') {
      return isCn || Boolean(inv.isSuperseded) || inv.invoiceStatus === 'Superseded';
    }
    return true;
  });

  return {
    ...model,
    filteredInvoices, handleCreateBookingInvoice, handleSelectBookingForInvoice,
  };
}
