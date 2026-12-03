import React from 'react';
import { Booking, Room, BookingStatus, BookedRoom } from '@directstay/shared/types/pms';
import { getCurrentTimeStr } from '@directstay/shared/dates/stayTimeUtils';
import { showToast } from '@directstay/shared/lib/toast';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { canPerformReservationAction, EnrichedReservationItem, validateRoomAllocationForDates } from '../../reservationHelpers';
import { getTodayDateStr } from '../utils/reservationDates';
import type { createReservationPrintActions } from '../utils/createReservationPrintActions';

export function createReservationPaymentActions(model: ReturnType<typeof createReservationPrintActions>) {
  const {
    roomChangeTarget, setRoomChangeError, roomChangeSelection, rooms, bookings, checkins,
    roomChangeReason, onUpdateBookings, onUpdateCheckins, onUpdateRooms, onUpdateInvoices, invoices,
    onAddAuditLog, setRoomChangeTarget, currentRole, setPaymentModalTarget, setPayCollectAmount,
    setPayCollectMethod, setPayCollectRef, setPayCollectNotes, setIsPayHybrid, setPaySplit1Mode,
    setPaySplit1Amt, setPaySplit2Mode, setPaySplit2Amt, setPaySplit2Ref, paymentModalTarget, isPayHybrid,
    paySplit1Amt, paySplit2Amt, payCollectAmount, paySplit1Mode, loggedInUser, payCollectNotes,
    paySplit2Mode, paySplit2Ref, payCollectMethod, payCollectRef,
  } = model;

  const handleConfirmRoomChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomChangeTarget) return;
    setRoomChangeError('');
    const item = roomChangeTarget;
    const bk = item.booking;
    const requiredCount = Math.max(1, item.roomCount);

    if (roomChangeSelection.length !== requiredCount) {
      setRoomChangeError(
        `Please select ${requiredCount} room${requiredCount > 1 ? 's' : ''} (currently ${roomChangeSelection.length} selected).`
      );
      return;
    }

    const validation = validateRoomAllocationForDates({
      targetRoomNumbers: roomChangeSelection,
      checkInDate: bk.checkInDate,
      checkOutDate: bk.checkOutDate,
      excludeBookingId: bk.id,
      excludeCheckinId: item.linkedCheckin?.id,
      rooms,
      bookings,
      checkins,
      todayStr: getTodayDateStr(),
    });

    if (!validation.valid) {
      setRoomChangeError(validation.error || 'Selected room(s) are unavailable for these dates.');
      return;
    }

    const prevRooms = item.roomNumbers;
    const nextRooms = roomChangeSelection;
    const chosenRoomObjs = nextRooms
      .map(rn => rooms.find(r => String(r.number).trim() === rn))
      .filter(Boolean) as Room[];

    const updatedBookedRooms: BookedRoom[] | undefined =
      nextRooms.length > 1 || (Array.isArray(bk.bookedRooms) && bk.bookedRooms.length > 0)
        ? chosenRoomObjs.map((rmObj, idx) => {
            const prevBr = bk.bookedRooms?.[idx];
            const rate = Number(prevBr?.rate) || Number(rmObj.rate) || 2000;
            return {
              roomNumber: rmObj.number,
              category: rmObj.category,
              rate,
              originalRate: Number(rmObj.rate) || rate,
              discountAmountOfRoom: prevBr?.discountAmountOfRoom || 0,
              guestsCount: prevBr?.guestsCount || 2,
              extraGuestsCount: prevBr?.extraGuestsCount || 0,
              extraPersonChargeApplied: prevBr?.extraPersonChargeApplied || 0,
              totalRoomAmount: rate * item.nightsCount,
              hasExtraBed: prevBr?.hasExtraBed,
              extraBedCount: prevBr?.extraBedCount,
              extraBedRate: prevBr?.extraBedRate,
            };
          })
        : undefined;

    const updatedBk: Booking = {
      ...bk,
      roomNumber: nextRooms.join(', '),
      roomType: chosenRoomObjs[0]?.category || bk.roomType,
      bookedRooms: updatedBookedRooms,
      notes: `${bk.notes ? bk.notes + ' • ' : ''}Room shifted ${prevRooms.join(', ')} → ${nextRooms.join(', ')} (${roomChangeReason.trim() || 'Reassigned'})`,
    };
    delete (updatedBk as any).isStandaloneWalkin;

    const existsInBk = bookings.some(b => b.id === bk.id);
    onUpdateBookings(
      existsInBk ? bookings.map(b => (b.id === bk.id ? updatedBk : b)) : [...bookings, updatedBk]
    );

    if (onUpdateCheckins && item.linkedCheckin) {
      onUpdateCheckins(
        checkins.map(ci =>
          ci.id === item.linkedCheckin!.id
            ? {
                ...ci,
                roomNumber: nextRooms.join(', '),
                bookedRooms: updatedBookedRooms,
              }
            : ci
        )
      );
    }

    const isGuestCheckedIn = item.canonicalStatus === 'Checked-In';
    const todayStr = getTodayDateStr();
    const updatedRooms = rooms.map(r => {
      const rNum = String(r.number).trim();
      const wasPrev = prevRooms.includes(rNum) && !nextRooms.includes(rNum);
      const isNew = nextRooms.includes(rNum) && !prevRooms.includes(rNum);
      if (wasPrev) {
        if (isGuestCheckedIn) {
          return {
            ...r,
            status: 'Dirty' as const,
            cleaningStatus: 'Dirty' as const,
            currentGuestName: undefined,
            housekeepingNotes: `Room vacated due to room move to ${nextRooms.join(', ')}`,
          };
        }
        if (r.status === 'Reserved') {
          return { ...r, status: 'Available' as const };
        }
      }
      if (isNew) {
        if (isGuestCheckedIn) {
          return {
            ...r,
            status: 'Occupied' as const,
            currentGuestName: bk.guestName,
          };
        }
        if (bk.checkInDate === todayStr && r.status === 'Available') {
          return { ...r, status: 'Reserved' as const };
        }
      }
      return r;
    });
    onUpdateRooms(updatedRooms);

    if (onUpdateInvoices && item.linkedInvoice) {
      onUpdateInvoices(
        invoices.map(inv =>
          inv.id === item.linkedInvoice!.id
            ? { ...inv, roomNumber: nextRooms.join(', ') }
            : inv
        )
      );
    }

    onAddAuditLog?.(
      'Room Changed',
      `Shifted reservation #${bk.id} (${bk.guestName}) from Room ${prevRooms.join(', ') || 'Unassigned'} to Room ${nextRooms.join(', ')}. Reason: ${roomChangeReason}`
    );
    showToast(`Room changed to ${nextRooms.join(', ')} successfully!`, 'success');
    setRoomChangeTarget(null);
  };

  const handleOpenPaymentModal = (item: EnrichedReservationItem) => {
    if (!canPerformReservationAction('payment', item.canonicalStatus, currentRole)) {
      showToast(`Cannot record payments on a ${item.canonicalStatus} reservation.`, 'warning');
      return;
    }
    setPaymentModalTarget(item);
    const defaultDue = item.financials.pendingAmount > 0 ? item.financials.pendingAmount : 0;
    setPayCollectAmount(defaultDue);
    setPayCollectMethod(item.booking.paymentMethod || 'Cash');
    setPayCollectRef('');
    setPayCollectNotes('');
    setIsPayHybrid(false);
    setPaySplit1Mode('Cash');
    setPaySplit1Amt(Math.round(defaultDue / 2));
    setPaySplit2Mode('UPI');
    setPaySplit2Amt(r2(defaultDue - Math.round(defaultDue / 2)));
    setPaySplit2Ref('');
  };

  const handleConfirmRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalTarget) return;
    const item = paymentModalTarget;
    const bk = item.booking;
    const todayStr = getTodayDateStr();
    const timeNow = getCurrentTimeStr();

    const effectiveAmt = isPayHybrid
      ? r2((Number(paySplit1Amt) || 0) + (Number(paySplit2Amt) || 0))
      : r2(Number(payCollectAmount) || 0);

    if (effectiveAmt <= 0) {
      showToast('Please enter a payment amount greater than ₹0.', 'error');
      return;
    }
    if (item.financials.pendingAmount > 0 && effectiveAmt > item.financials.pendingAmount + 1) {
      showToast(
        `Amount ₹${effectiveAmt.toLocaleString('en-IN')} exceeds pending balance ₹${item.financials.pendingAmount.toLocaleString('en-IN')}.`,
        'error'
      );
      return;
    }

    const existingPays = Array.isArray(bk.payments) ? [...bk.payments] : [];
    if (existingPays.length === 0 && Number(bk.advanceAmount || 0) > 0) {
      existingPays.push({
        id: `pay-init-${bk.id}`,
        bookingId: bk.id,
        amount: Number(bk.advanceAmount),
        paymentMethod: bk.paymentMethod || 'Cash',
        paymentType: 'Advance Deposit',
        transactionId: bk.transactionId || `ADV-${bk.id}`,
        date: bk.bookingDate || bk.checkInDate || todayStr,
        time: '12:00 PM',
        recordedBy: 'Front Desk',
      });
    }

    if (isPayHybrid) {
      if (Number(paySplit1Amt) > 0) {
        existingPays.push({
          id: `pay-${bk.id}-${Date.now()}-1`,
          bookingId: bk.id,
          amount: r2(Number(paySplit1Amt)),
          paymentMethod: paySplit1Mode,
          paymentType: item.canonicalStatus === 'Checked-In' ? 'Folio Receipt' : 'Advance Deposit',
          transactionId: `REC-${Date.now().toString().slice(-6)}-1`,
          date: todayStr,
          time: timeNow,
          recordedBy: loggedInUser || currentRole,
          notes: payCollectNotes.trim() || `Split receipt (${paySplit1Mode})`,
        });
      }
      if (Number(paySplit2Amt) > 0) {
        existingPays.push({
          id: `pay-${bk.id}-${Date.now()}-2`,
          bookingId: bk.id,
          amount: r2(Number(paySplit2Amt)),
          paymentMethod: paySplit2Mode,
          paymentType: item.canonicalStatus === 'Checked-In' ? 'Folio Receipt' : 'Advance Deposit',
          transactionId: paySplit2Ref.trim() || `REC-${Date.now().toString().slice(-6)}-2`,
          date: todayStr,
          time: timeNow,
          recordedBy: loggedInUser || currentRole,
          notes: payCollectNotes.trim() || `Split receipt (${paySplit2Mode})`,
        });
      }
    } else {
      existingPays.push({
        id: `pay-${bk.id}-${Date.now()}`,
        bookingId: bk.id,
        amount: effectiveAmt,
        paymentMethod: payCollectMethod,
        paymentType: item.canonicalStatus === 'Checked-In' ? 'Folio Receipt' : 'Advance Deposit',
        transactionId: payCollectRef.trim() || `REC-${Date.now().toString().slice(-6)}`,
        date: todayStr,
        time: timeNow,
        recordedBy: loggedInUser || currentRole,
        notes: payCollectNotes.trim() || 'Reservation payment receipt',
      });
    }

    const nextAdvanceTotal = r2(Number(bk.advanceAmount || 0) + effectiveAmt);
    const nextTotalReceived = r2(item.financials.receivedAmount + effectiveAmt);
    const isNowSettled = nextTotalReceived >= item.financials.totalPayable - 0.5;
    const nextStatus: BookingStatus =
      item.canonicalStatus === 'Draft' ? 'Confirmed' : bk.status;

    const updatedBk: Booking = {
      ...bk,
      status: nextStatus,
      advanceAmount: nextAdvanceTotal,
      paymentMethod: isPayHybrid ? paySplit1Mode : payCollectMethod,
      transactionId: payCollectRef.trim() || bk.transactionId,
      payments: existingPays,
      paymentStatus: isNowSettled ? 'Fully Paid' : 'Partially Paid',
    };
    delete (updatedBk as any).isStandaloneWalkin;

    const existsInBk = bookings.some(b => b.id === bk.id);
    onUpdateBookings(
      existsInBk ? bookings.map(b => (b.id === bk.id ? updatedBk : b)) : [...bookings, updatedBk]
    );

    if (onUpdateCheckins && item.linkedCheckin) {
      onUpdateCheckins(
        checkins.map(ci =>
          ci.id === item.linkedCheckin!.id
            ? {
                ...ci,
                advanceAmount: r2(Number(ci.advanceAmount || 0) + effectiveAmt),
              }
            : ci
        )
      );
    }

    if (onUpdateInvoices && item.linkedInvoice) {
      const remPending = r2(Math.max(0, item.financials.totalPayable - nextTotalReceived));
      onUpdateInvoices(
        invoices.map(inv =>
          inv.id === item.linkedInvoice!.id
            ? {
                ...inv,
                paidAmount: nextTotalReceived,
                pendingAmount: remPending,
                isPaid: remPending <= 0.5,
                paymentStatus: remPending <= 0.5 ? 'Paid' : 'Partially Paid',
              }
            : inv
        )
      );
    }

    onAddAuditLog?.(
      'Reservation Payment Recorded',
      `Collected ₹${effectiveAmt.toLocaleString('en-IN')} via ${isPayHybrid ? `${paySplit1Mode}+${paySplit2Mode}` : payCollectMethod} for ${bk.guestName} (#${bk.id}).`
    );
    showToast(`Recorded ₹${effectiveAmt.toLocaleString('en-IN')} payment for ${bk.guestName}!`, 'success');
    setPaymentModalTarget(null);
  };

  return {
    ...model,
    handleOpenPaymentModal, handleConfirmRoomChange, handleConfirmRecordPayment,
  };
}
