import React from 'react';
import { Booking } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { diffDaysStr, extractBookingRooms } from '../utils/calendarDates';
import type { createCalendarDragActions } from '../utils/createCalendarDragActions';

export function createCalendarEditActions(model: ReturnType<typeof createCalendarDragActions>) {
  const {
    activeBookingModal, editCheckInDate, editCheckOutDate, editRoomNumber, rooms, findOverlappingBooking,
    isBookingCheckedIn, editGuestName, editGuestMobile, editRoomAmount, editAdvanceAmount, editNotes,
    bookings, onUpdateBookings, onUpdateCheckins, checkins, onUpdateRooms, autoMarkDirtyOnCheckout,
    onAddAuditLog, setActiveBookingModal, setBookingModalMode,
  } = model;

  const handleSaveBookingEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBookingModal) return;
    if (!editCheckInDate || !editCheckOutDate || editCheckOutDate <= editCheckInDate) {
      showToast('Check-out date must be after check-in date.', 'warning');
      return;
    }
    if (editRoomNumber) {
      const targetRm = rooms.find((r) => r.number === editRoomNumber);
      if (targetRm) {
        const conflict = findOverlappingBooking(
          targetRm.number,
          editCheckInDate,
          editCheckOutDate,
          activeBookingModal.id
        );
        if (conflict) {
          showToast(
            `Double-Booking Prevented: Room ${targetRm.number} is already reserved/occupied by ${conflict.guestName} (${conflict.checkInDate} → ${conflict.checkOutDate}).`,
            'error'
          );
          return;
        }
      }
    }

    const nights = diffDaysStr(editCheckInDate, editCheckOutDate);
    const oldRooms = extractBookingRooms(activeBookingModal);
    const prevPrimaryRoom = oldRooms[0] || '';
    const isInHouse = isBookingCheckedIn(activeBookingModal);

    const updatedBkg: Booking = {
      ...activeBookingModal,
      guestName: editGuestName.trim() || activeBookingModal.guestName,
      mobile: editGuestMobile.trim() || activeBookingModal.mobile,
      roomNumber: editRoomNumber,
      roomType: rooms.find((r) => r.number === editRoomNumber)?.category || activeBookingModal.roomType,
      checkInDate: editCheckInDate,
      checkOutDate: editCheckOutDate,
      nights,
      bookingAmount: Math.max(0, Number(editRoomAmount) || 0),
      advanceAmount: Math.max(0, Number(editAdvanceAmount) || 0),
      notes: editNotes,
    };

    const existsInBookings = bookings.some((b) => b.id === activeBookingModal.id);
    onUpdateBookings(
      existsInBookings
        ? bookings.map((b) => (b.id === activeBookingModal.id ? updatedBkg : b))
        : [updatedBkg, ...bookings]
    );

    if (onUpdateCheckins && checkins.length > 0) {
      onUpdateCheckins(
        checkins.map((c) =>
          c.id === activeBookingModal.id || (c as any).bookingId === activeBookingModal.id
            ? {
                ...c,
                guestName: updatedBkg.guestName,
                mobile: updatedBkg.mobile,
                roomNumber: editRoomNumber || c.roomNumber,
                checkInDate: editCheckInDate,
                checkOutDate: editCheckOutDate,
                baseAmount: updatedBkg.bookingAmount,
                advanceAmount: updatedBkg.advanceAmount,
              }
            : c
        )
      );
    }

    if (prevPrimaryRoom !== editRoomNumber) {
      onUpdateRooms(
        rooms.map((rm) => {
          if (prevPrimaryRoom && rm.number === prevPrimaryRoom) {
            return isInHouse && autoMarkDirtyOnCheckout
              ? { ...rm, status: 'Dirty', cleaningStatus: 'Dirty' }
              : { ...rm, status: rm.cleaningStatus === 'Dirty' ? 'Dirty' : 'Available' };
          }
          if (editRoomNumber && rm.number === editRoomNumber && isInHouse) {
            return { ...rm, status: 'Occupied', cleaningStatus: 'Clean' };
          }
          return rm;
        })
      );
    }

    onAddAuditLog?.(
      'Booking Edited from Stay Overview',
      `Updated Booking ${updatedBkg.id} (${updatedBkg.guestName}) -> Room ${editRoomNumber || 'Unallocated'}, ${editCheckInDate} → ${editCheckOutDate} (${nights}N).`
    );
    showToast(`Updated reservation for ${updatedBkg.guestName}.`, 'success');
    setActiveBookingModal(updatedBkg);
    setBookingModalMode('details');
  };

  // Check-In Action from Stay Overview Modal (with Dirty / Out-of-Order Guard + Authorised Override)

  return {
    ...model,
    handleSaveBookingEdit,
  };
}
