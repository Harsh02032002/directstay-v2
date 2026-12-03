import React from 'react';
import { Booking, Invoice } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { triggerBookingEmail, isValidEmailAddress, BookingEmailEventType } from '../../../notifications/bookingEmailService';
import { getReservationRoomNumbers, resolveCanonicalStatus } from '../../reservationHelpers';
import { getTodayDateStr, getFutureDateStr } from '../utils/reservationDates';
import type { createSaveReservation } from '../utils/createSaveReservation';

export function useReservationLifecycle(model: ReturnType<typeof createSaveReservation>) {
  const {
    hotelSettings, onAddAuditLog, bookings, setCancellingBooking, setRefundAmountInput,
    setRefundModeInput, setRefundRefInput, setCancelReasonInput, cancellingBooking, refundAmountInput,
    refundModeInput, refundRefInput, cancelReasonInput, onUpdateBookings, onUpdateInvoices, invoices,
    rooms, onUpdateRooms, paymentIssueBooking, paymentFailureReasonInput, setPaymentIssueBooking,
  } = model;

  const handleSendBookingEmailAction = async (
    bk: Booking,
    eventType: BookingEmailEventType = 'booking_confirmation',
    forceResend = true
  ) => {
    if (!isValidEmailAddress(bk.email)) {
      showToast('Please add a valid guest email address in Edit Reservation before sending email.', 'warning');
      return;
    }
    const res = await triggerBookingEmail(bk, {
      hotelId: bk.hotelId || hotelSettings?.id,
      hotelName: hotelSettings?.name || 'DirectStay Hotel',
      eventType,
      forceResend,
    });
    if (res.success && res.status !== 'failed' && res.status !== 'skipped_unconfigured') {
      const modeLabel = res.delivered
        ? `Booking email delivered to ${bk.email}`
        : `Booking email logged (${res.dryRun ? 'Safe Dry-Run' : res.status}) for ${bk.email}`;
      showToast(modeLabel, 'success');
      onAddAuditLog?.(
        'Booking Email Dispatched',
        `${modeLabel} for Booking #${bk.id} (${bk.guestName}).`
      );
    } else {
      showToast(res.reason || res.error || 'Failed to dispatch booking email.', 'error');
    }
  };

  const handleCancelReservation = (id: string, _name: string) => {
    const bk = bookings.find(b => b.id === id);
    if (!bk) return;
    setCancellingBooking(bk);
    setRefundAmountInput(Number(bk.advanceAmount || 0));
    setRefundModeInput(bk.paymentMethod || 'UPI');
    setRefundRefInput(`REF-${Date.now().toString().slice(-6)}`);
    setCancelReasonInput('Guest requested cancellation');
  };

  const handleConfirmCancelAndRefund = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingBooking) return;
    const id = cancellingBooking.id;
    const name = cancellingBooking.guestName;
    const cleanRefund = Math.max(0, Number(refundAmountInput) || 0);
    const todayStr = getTodayDateStr();

    const updatedBooking: Booking = {
      ...cancellingBooking,
      status: 'Cancelled',
      paymentStatus: cleanRefund > 0 ? 'Refunded' : cancellingBooking.paymentStatus,
      refundAmount: cleanRefund,
      refundMode: cleanRefund > 0 ? refundModeInput : undefined,
      refundReference: cleanRefund > 0 ? refundRefInput.trim() : undefined,
      refundDate: cleanRefund > 0 ? todayStr : undefined,
      cancellationReason: cancelReasonInput.trim() || 'Cancelled',
      notes: `${cancellingBooking.notes ? cancellingBooking.notes + ' • ' : ''}Cancelled (${cancelReasonInput.trim() || 'Guest request'})${cleanRefund > 0 ? ` • Refunded ₹${cleanRefund} via ${refundModeInput} (${refundRefInput.trim()})` : ''}`
    };

    const updatedList = bookings.map(b => b.id === id ? updatedBooking : b);
    onUpdateBookings(updatedList);

    if (onUpdateInvoices && invoices) {
      const linkedInv = invoices.find(inv => inv.bookingId === id);
      if (linkedInv) {
        const updatedInv: Invoice = {
          ...linkedInv,
          paymentStatus: cleanRefund > 0 ? 'Refunded' : 'Cancelled',
          isPaid: false,
          pendingAmount: 0,
          refundAmount: cleanRefund,
          refundMode: cleanRefund > 0 ? refundModeInput : undefined,
          refundDate: cleanRefund > 0 ? todayStr : undefined,
          notes: `${linkedInv.notes || ''} • Booking Cancelled${cleanRefund > 0 ? ` & Refunded ₹${cleanRefund} via ${refundModeInput}` : ''}`
        };
        onUpdateInvoices(invoices.map(inv => inv.id === linkedInv.id ? updatedInv : inv));
      }
    }

    const cancelledRooms = getReservationRoomNumbers(cancellingBooking);
    if (cancelledRooms.length > 0) {
      const updatedRooms = rooms.map(r => {
        if (!cancelledRooms.includes(String(r.number).trim())) return r;
        const stillReservedToday = updatedList.some(
          b =>
            b.id !== id &&
            resolveCanonicalStatus(b, undefined, todayStr) !== 'Cancelled' &&
            resolveCanonicalStatus(b, undefined, todayStr) !== 'No-Show' &&
            resolveCanonicalStatus(b, undefined, todayStr) !== 'Checked-Out' &&
            getReservationRoomNumbers(b).includes(String(r.number).trim()) &&
            b.checkInDate <= todayStr &&
            (b.checkOutDate || getFutureDateStr(1, b.checkInDate)) > todayStr
        );
        if (!stillReservedToday && r.status === 'Reserved') {
          return { ...r, status: 'Available' as const };
        }
        return r;
      });
      onUpdateRooms(updatedRooms);
    }
    if (onAddAuditLog) {
      onAddAuditLog(
        cleanRefund > 0 ? 'Booking Cancelled & Refunded' : 'Reservation Cancelled',
        `Cancelled reservation ${id} for ${name}.${cleanRefund > 0 ? ` Refunded ₹${cleanRefund.toLocaleString('en-IN')} via ${refundModeInput} (Ref: ${refundRefInput.trim()}).` : ''}`
      );
    }
    if (isValidEmailAddress(updatedBooking.email)) {
      void triggerBookingEmail(updatedBooking, {
        hotelId: updatedBooking.hotelId || hotelSettings?.id,
        hotelName: hotelSettings?.name || 'DirectStay Hotel',
        eventType: 'booking_cancelled',
      });
    }
    setCancellingBooking(null);
  };

  const handleMarkPaymentFailed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentIssueBooking) return;
    const reason = paymentFailureReasonInput.trim() || 'Online / UPI Payment Declined';
    const updatedBooking: Booking = {
      ...paymentIssueBooking,
      paymentStatus: 'Payment Failed',
      paymentFailureReason: reason,
      notes: `${paymentIssueBooking.notes ? paymentIssueBooking.notes + ' • ' : ''}[Payment Failed: ${reason}]`
    };
    onUpdateBookings(bookings.map(b => b.id === paymentIssueBooking.id ? updatedBooking : b));

    if (onUpdateInvoices && invoices) {
      const linkedInv = invoices.find(inv => inv.bookingId === paymentIssueBooking.id);
      if (linkedInv) {
        onUpdateInvoices(
          invoices.map(inv =>
            inv.id === linkedInv.id
              ? { ...inv, paymentStatus: 'Payment Failed', isPaid: false, paymentFailureReason: reason }
              : inv
          )
        );
      }
    }
    onAddAuditLog?.(
      'Payment Failure Logged',
      `Marked payment as Failed for Booking ${paymentIssueBooking.id} (${paymentIssueBooking.guestName}). Reason: ${reason}`
    );
    setPaymentIssueBooking(null);
  };

  const handleRetryClearPaymentFailure = (bk: Booking) => {
    const totalBookingAmt = Number(bk.bookingAmount || 0) + Number(bk.gstAmount || 0);
    const adv = Number(bk.advanceAmount || 0);
    const restoredStatus: Booking['paymentStatus'] =
      adv >= totalBookingAmt && totalBookingAmt > 0 ? 'Fully Paid' : adv > 0 ? 'Partially Paid' : 'Unpaid';
    const updatedBooking: Booking = {
      ...bk,
      paymentStatus: restoredStatus,
      paymentFailureReason: undefined
    };
    onUpdateBookings(bookings.map(b => b.id === bk.id ? updatedBooking : b));
    onAddAuditLog?.(
      'Payment Failure Cleared',
      `Cleared payment failure status for Booking ${bk.id} (${bk.guestName}) -> ${restoredStatus}.`
    );
  };

  const handleApprovePendingBooking = (bk: Booking) => {
    const approved: Booking = {
      ...bk,
      status: 'Confirmed',
      notes: `${bk.notes ? bk.notes.replace('[Direct Guest Booking Link • Needs Hotel Approval]', '[Approved by Hotel]') : 'Approved by Hotel'}`
    };
    const updatedList = bookings.map(b => (b.id === bk.id ? approved : b));
    onUpdateBookings(updatedList);

    const todayStr = getTodayDateStr();
    if (bk.roomNumber && bk.checkInDate <= todayStr && bk.checkOutDate > todayStr) {
      onUpdateRooms(
        rooms.map(r => (r.number === bk.roomNumber && r.status === 'Available' ? { ...r, status: 'Reserved' as const } : r))
      );
    }
    onAddAuditLog?.(
      'Guest Booking Approved',
      `Approved direct guest booking ${bk.id} for ${bk.guestName} (Room ${bk.roomNumber}, ${bk.checkInDate} to ${bk.checkOutDate}).`
    );
  };

  const handleRejectPendingBooking = (bk: Booking) => {
    const rejected: Booking = {
      ...bk,
      status: 'Cancelled',
      cancellationReason: 'Rejected by Hotel',
      notes: `${bk.notes ? bk.notes + ' • ' : ''}Rejected by Hotel`
    };
    onUpdateBookings(bookings.map(b => (b.id === bk.id ? rejected : b)));
    onAddAuditLog?.(
      'Guest Booking Rejected',
      `Rejected direct guest booking ${bk.id} for ${bk.guestName} (Room ${bk.roomNumber}).`
    );
  };

  const pendingApprovalBookings = bookings.filter(b => b.status === 'Pending');

  const handleQuickConfirmStatus = (bk: Booking) => {
    const calcComm = bk.travelAgentId
      ? bk.commissionType === 'percentage'
        ? Math.round((Math.max(0, Number(bk.bookingAmount) || 0) * Math.max(0, Number(bk.commissionValue) || 0)) / 100)
        : Math.round(Math.max(0, Number(bk.commissionValue) || 0))
      : undefined;
    const confirmed: Booking = {
      ...bk,
      status: 'Confirmed',
      commissionAmount: bk.travelAgentId ? calcComm : bk.commissionAmount,
    };
    onUpdateBookings(bookings.map(b => (b.id === bk.id ? confirmed : b)));
    const todayStr = getTodayDateStr();
    if (bk.roomNumber && bk.checkInDate <= todayStr && (!bk.checkOutDate || bk.checkOutDate > todayStr)) {
      const rNums = bk.roomNumber.split(',').map(s => s.trim()).filter(Boolean);
      onUpdateRooms(rooms.map(r => (rNums.includes(r.number) && r.status === 'Available' ? { ...r, status: 'Reserved' as const } : r)));
    }
    showToast(`Booking ${bk.id} marked as Confirmed!`, 'success');
    onAddAuditLog?.('Booking Confirmed', `Confirmed reservation ${bk.id} for ${bk.guestName}.`);
  };

  return {
    ...model,
    handleQuickConfirmStatus, handleSendBookingEmailAction, handleCancelReservation,
    pendingApprovalBookings, handleApprovePendingBooking, handleRejectPendingBooking,
    handleConfirmCancelAndRefund, handleMarkPaymentFailed,
  };
}
