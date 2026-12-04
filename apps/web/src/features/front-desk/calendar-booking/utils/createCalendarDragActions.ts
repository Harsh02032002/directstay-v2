import React from 'react';
import { Room, Booking } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { extractBookingRooms, diffDaysStr, addDaysStr, isRoomDirtyState, isRoomOutOfOrderState, formatHumanDate } from '../utils/calendarDates';
import type { createCalendarBookingActions } from '../utils/createCalendarBookingActions';

export function createCalendarDragActions(model: ReturnType<typeof createCalendarBookingActions>) {
  const {
    isBookingCheckedOut, isBookingCancelledOrNoShow, setDraggingBookingInfo, setDragHoverKey,
    dragHoverKey, draggingBookingInfo, unifiedBookings, todayStr, allowBackDatedCheckIn,
    getRoomBlockOverlap, canAuthoriseRoomOverride, findOverlappingBooking, isBookingCheckedIn,
    setRecalcRateOnDrop, setDropOverrideConfirmed, setDropOverrideReason, setPendingDrop, pendingDrop,
    dropOverrideConfirmed, dropOverrideReason, recalcRateOnDrop, getEffectiveRateForCategoryOnDate,
    bookings, loggedInUser, onUpdateBookings, onUpdateCheckins, checkins, onUpdateRooms, rooms,
    autoMarkDirtyOnCheckout, onAddAuditLog,
  } = model;

  const handleDragStart = (e: React.DragEvent, booking: Booking, sourceRoomNumber: string) => {
    if (isBookingCheckedOut(booking) || isBookingCancelledOrNoShow(booking)) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({ bookingId: booking.id, sourceRoomNumber })
    );
    e.dataTransfer.effectAllowed = 'move';
    setDraggingBookingInfo({ bookingId: booking.id, sourceRoomNumber });
  };

  const handleDragEnd = () => {
    setDraggingBookingInfo(null);
    setDragHoverKey(null);
  };

  const handleDragOverCell = (e: React.DragEvent, cellKey: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragHoverKey !== cellKey) setDragHoverKey(cellKey);
  };

  const handleDropOnCell = (e: React.DragEvent, targetRoom: Room, targetDateStr: string) => {
    e.preventDefault();
    setDragHoverKey(null);
    let payload: { bookingId: string; sourceRoomNumber: string } | null = draggingBookingInfo;
    try {
      const raw = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (raw) {
        payload = raw.startsWith('{')
          ? JSON.parse(raw)
          : { bookingId: raw, sourceRoomNumber: '' };
      }
    } catch {}
    setDraggingBookingInfo(null);

    if (!payload?.bookingId) return;
    const draggedBkg = unifiedBookings.find((b) => b.id === payload!.bookingId);
    if (!draggedBkg) return;

    const oldRooms = extractBookingRooms(draggedBkg);
    const sourceRm = payload.sourceRoomNumber || oldRooms[0] || '';
    const nights = Math.max(
      1,
      diffDaysStr(
        String(draggedBkg.checkInDate || todayStr).slice(0, 10),
        String(draggedBkg.checkOutDate || addDaysStr(todayStr, 1)).slice(0, 10)
      )
    );
    const newCheckInDate = targetDateStr;
    if (!allowBackDatedCheckIn && newCheckInDate < todayStr) {
      showToast('Cannot move bookings to past dates while Back-Dated Check-In is disabled.', 'warning');
      return;
    }
    const newCheckOutDate = addDaysStr(newCheckInDate, nights);

    if (
      sourceRm === targetRoom.number &&
      String(draggedBkg.checkInDate || '').slice(0, 10) === newCheckInDate
    ) {
      return;
    }

    // 1. Check Maintenance / Room Blocks
    const blkConflict = getRoomBlockOverlap(targetRoom, newCheckInDate, newCheckOutDate);
    if (blkConflict && !canAuthoriseRoomOverride) {
      showToast(`Cannot reassign to Room ${targetRoom.number}: ${blkConflict}`, 'error');
      return;
    }

    // 2. Strict Overlap / Double-Booking Check across all nights [newCheckInDate, newCheckOutDate)
    const conflict = findOverlappingBooking(
      targetRoom.number,
      newCheckInDate,
      newCheckOutDate,
      draggedBkg.id
    );
    if (conflict) {
      showToast(
        `Double-Booking Prevented: Room ${targetRoom.number} is already booked/occupied by ${conflict.guestName} (${conflict.checkInDate} → ${conflict.checkOutDate}).`,
        'error'
      );
      return;
    }

    // 3. If Checked-In guest is being moved to a Dirty / Out-of-Order room and user is NOT authorised
    if (
      isBookingCheckedIn(draggedBkg) &&
      (isRoomDirtyState(targetRoom) || isRoomOutOfOrderState(targetRoom)) &&
      !canAuthoriseRoomOverride
    ) {
      showToast(
        `Room ${targetRoom.number} is marked "${targetRoom.cleaningStatus || targetRoom.status}" in Housekeeping. Clean the room first or request Manager/Admin override.`,
        'error'
      );
      return;
    }

    setRecalcRateOnDrop(false);
    setDropOverrideConfirmed(false);
    setDropOverrideReason('');
    setPendingDrop({
      booking: draggedBkg,
      sourceRoomNumber: sourceRm,
      targetRoom,
      newCheckInDate,
      newCheckOutDate,
      nights,
    });
  };

  // Confirm Drag-and-Drop Move
  const handleConfirmPendingDrop = () => {
    if (!pendingDrop) return;
    const { booking, sourceRoomNumber, targetRoom, newCheckInDate, newCheckOutDate, nights } = pendingDrop;
    const isInHouse = isBookingCheckedIn(booking);
    const targetNeedsOverride =
      (isInHouse && (isRoomDirtyState(targetRoom) || isRoomOutOfOrderState(targetRoom))) ||
      Boolean(getRoomBlockOverlap(targetRoom, newCheckInDate, newCheckOutDate));

    if (targetNeedsOverride) {
      if (!canAuthoriseRoomOverride) {
        showToast('Manager / Admin authorisation is required to assign an uncleaned or blocked room.', 'error');
        return;
      }
      if (!dropOverrideConfirmed || !dropOverrideReason.trim()) {
        showToast('Please tick the Authorised Override confirmation and enter a reason.', 'warning');
        return;
      }
    }

    const oldRooms = extractBookingRooms(booking);
    const updatedRoomList =
      oldRooms.length > 1
        ? oldRooms.map((rn) => (rn === sourceRoomNumber ? targetRoom.number : rn))
        : [targetRoom.number];
    const nextRoomStr = updatedRoomList.join(', ');

    const newBookingAmt = recalcRateOnDrop
      ? getEffectiveRateForCategoryOnDate(targetRoom.category, newCheckInDate, targetRoom.rate) * nights
      : booking.bookingAmount;

    const existsInBookings = bookings.some((b) => b.id === booking.id);
    const updatedBkgObj: Booking = {
      ...booking,
      roomNumber: nextRoomStr,
      roomType: targetRoom.category,
      checkInDate: newCheckInDate,
      checkOutDate: newCheckOutDate,
      nights,
      bookingAmount: newBookingAmt,
      bookedRooms: Array.isArray(booking.bookedRooms)
        ? booking.bookedRooms.map((br) =>
            br.roomNumber === sourceRoomNumber
              ? { ...br, roomNumber: targetRoom.number, roomType: targetRoom.category }
              : br
          )
        : booking.bookedRooms,
      notes: [
        booking.notes || '',
        `Reassigned via Stay Overview to Room ${targetRoom.number} (${newCheckInDate} → ${newCheckOutDate}) by ${loggedInUser}`,
        targetNeedsOverride && dropOverrideReason.trim()
          ? `[OVERRIDE: ${dropOverrideReason.trim()}]`
          : '',
      ]
        .filter(Boolean)
        .join(' • '),
    };

    onUpdateBookings(
      existsInBookings
        ? bookings.map((b) => (b.id === booking.id ? updatedBkgObj : b))
        : [updatedBkgObj, ...bookings]
    );

    if (onUpdateCheckins && checkins.length > 0) {
      const hasChk = checkins.some((c) => c.id === booking.id || (c as any).bookingId === booking.id);
      if (hasChk) {
        onUpdateCheckins(
          checkins.map((c) =>
            c.id === booking.id || (c as any).bookingId === booking.id
              ? {
                  ...c,
                  roomNumber: nextRoomStr,
                  checkInDate: newCheckInDate,
                  checkOutDate: newCheckOutDate,
                  baseAmount: recalcRateOnDrop ? newBookingAmt : c.baseAmount,
                }
              : c
          )
        );
      }
    }

    // Sync Room Rack & Housekeeping statuses immediately
    if (sourceRoomNumber !== targetRoom.number || isInHouse) {
      onUpdateRooms(
        rooms.map((rm) => {
          if (sourceRoomNumber && rm.number === sourceRoomNumber && sourceRoomNumber !== targetRoom.number) {
            if (isInHouse && autoMarkDirtyOnCheckout) {
              return {
                ...rm,
                status: 'Dirty',
                cleaningStatus: 'Dirty',
                housekeepingPriority: 'High',
                housekeepingNotes: `Guest shifted to Room ${targetRoom.number} — turnaround cleaning required`,
              };
            }
            return { ...rm, status: rm.cleaningStatus === 'Dirty' ? 'Dirty' : 'Available' };
          }
          if (rm.number === targetRoom.number) {
            if (isInHouse) {
              return { ...rm, status: 'Occupied', cleaningStatus: 'Clean' };
            }
            if (newCheckInDate <= todayStr && newCheckOutDate > todayStr && rm.status === 'Available') {
              return { ...rm, status: 'Reserved' };
            }
          }
          return rm;
        })
      );
    }

    onAddAuditLog?.(
      'Stay Overview Reassignment',
      `Reassigned Booking ${booking.id} (${booking.guestName}) from Room ${sourceRoomNumber || 'Unallocated'} (${booking.checkInDate} → ${booking.checkOutDate}) to Room ${targetRoom.number} (${newCheckInDate} → ${newCheckOutDate}).${
        targetNeedsOverride ? ` Authorised Override: ${dropOverrideReason.trim()}` : ''
      }`
    );

    showToast(
      `Reassigned ${booking.guestName} to Room ${targetRoom.number} (${formatHumanDate(newCheckInDate)} → ${formatHumanDate(newCheckOutDate)}).`,
      'success'
    );
    setPendingDrop(null);
  };

  // Save Booking Edits from Stay Overview Booking Modal

  return {
    ...model,
    handleDragOverCell, handleDropOnCell, handleDragStart, handleDragEnd, handleConfirmPendingDrop,
  };
}
