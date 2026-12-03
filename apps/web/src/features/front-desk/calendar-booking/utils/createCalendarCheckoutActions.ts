import React from 'react';
import { Booking } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { PriceOverrideEntry } from '../types';
import { extractBookingRooms, addDaysStr, formatDateStr, MONTHS_FULL } from '../utils/calendarDates';
import type { createCalendarCheckInAction } from '../utils/createCalendarCheckInAction';

export function createCalendarCheckoutActions(model: ReturnType<typeof createCalendarCheckInAction>) {
  const {
    activeBookingModal, hubBookings, onOpenCheckOutHub, setActiveBookingModal, onUpdateBookings, bookings,
    onUpdateCheckins, checkins, loggedInUser, onUpdateRooms, rooms, autoMarkDirtyOnCheckout,
    onAddAuditLog, onCancelOrNoShowHub, todayStr, findOverlappingBooking, phCategory, phFromDate,
    phToDate, phRoomOnlyPrice, editingPhId, phCpPrice, phMapPrice, phLabel, priceOverrides,
    setPriceOverrides, hotelStorageKey, setEditingPhId, selectedDate, monthDates,
  } = model;

  const handleCheckOutFromModal = () => {
    if (!activeBookingModal) return;
    const matchedHub = hubBookings.find((hb) => hb.id === activeBookingModal.id);
    if (matchedHub && onOpenCheckOutHub) {
      setActiveBookingModal(null);
      onOpenCheckOutHub(matchedHub);
      return;
    }

    // Fallback standalone checkout (marks room Dirty if autoMarkDirtyOnCheckout is enabled)
    const assignedRooms = extractBookingRooms(activeBookingModal);
    const nowIso = new Date().toISOString();
    onUpdateBookings(
      bookings.map((b) =>
        b.id === activeBookingModal.id
          ? { ...b, status: 'CheckedOut' as any, isCompleted: true, isCheckedIn: false }
          : b
      )
    );
    if (onUpdateCheckins) {
      onUpdateCheckins(
        checkins.map((c) =>
          c.id === activeBookingModal.id || (c as any).bookingId === activeBookingModal.id
            ? { ...c, status: 'Checked Out', checkedOutDateTime: nowIso, checkedOutBy: loggedInUser }
            : c
        )
      );
    }
    onUpdateRooms(
      rooms.map((rm) =>
        assignedRooms.includes(rm.number)
          ? {
              ...rm,
              status: autoMarkDirtyOnCheckout ? 'Dirty' : 'Available',
              cleaningStatus: autoMarkDirtyOnCheckout ? 'Dirty' : 'Clean',
            }
          : rm
      )
    );
    onAddAuditLog?.(
      'Guest Checked Out via Stay Overview',
      `Checked out ${activeBookingModal.guestName} from Room ${assignedRooms.join(', ')}.${
        autoMarkDirtyOnCheckout ? ' Room marked Dirty for Housekeeping.' : ''
      }`
    );
    showToast(
      `Checked out ${activeBookingModal.guestName} from Room ${assignedRooms.join(', ')}.`,
      'success'
    );
    setActiveBookingModal(null);
  };

  // Mark No-Show or Cancel Booking
  const handleMarkStatus = (b: Booking, nextStatus: 'No-Show' | 'Cancelled') => {
    const matchedHub = hubBookings.find((hb) => hb.id === b.id);
    if (matchedHub && onCancelOrNoShowHub) {
      onCancelOrNoShowHub(
        b.id,
        nextStatus,
        0,
        `Marked ${nextStatus} from Stay Overview Calendar by ${loggedInUser}`
      );
    } else {
      const assigned = extractBookingRooms(b);
      onUpdateBookings(
        bookings.map((item) =>
          item.id === b.id ? { ...item, status: nextStatus as any, isCheckedIn: false } : item
        )
      );
      if (assigned.length > 0) {
        onUpdateRooms(
          rooms.map((rm) =>
            assigned.includes(rm.number) && rm.status === 'Reserved'
              ? { ...rm, status: rm.cleaningStatus === 'Dirty' ? 'Dirty' : 'Available' }
              : rm
          )
        );
      }
      onAddAuditLog?.(
        `Booking Marked ${nextStatus}`,
        `Marked Booking ${b.id} (${b.guestName}) as ${nextStatus} from Stay Overview.`
      );
    }
    showToast(`Marked ${b.guestName} (${b.id}) as ${nextStatus}.`, 'info');
    if (activeBookingModal?.id === b.id) setActiveBookingModal(null);
  };

  // Allocate Room to an Unallocated Booking
  const handleAssignUnallocatedRoom = (b: Booking, roomNum: string) => {
    if (!roomNum) {
      showToast('Select an available room to assign.', 'warning');
      return;
    }
    const rm = rooms.find((r) => r.number === roomNum);
    if (!rm) return;
    const inD = String(b.checkInDate || todayStr).slice(0, 10);
    const outD =
      b.checkOutDate && b.checkOutDate > inD
        ? b.checkOutDate.slice(0, 10)
        : addDaysStr(inD, Math.max(1, Number(b.nights) || 1));

    const conflict = findOverlappingBooking(rm.number, inD, outD, b.id);
    if (conflict) {
      showToast(
        `Room ${rm.number} is already booked by ${conflict.guestName} (${conflict.checkInDate} → ${conflict.checkOutDate}).`,
        'error'
      );
      return;
    }

    onUpdateBookings(
      bookings.map((item) =>
        item.id === b.id ? { ...item, roomNumber: rm.number, roomType: rm.category } : item
      )
    );
    if (inD <= todayStr && outD > todayStr && rm.status === 'Available') {
      onUpdateRooms(rooms.map((r) => (r.number === rm.number ? { ...r, status: 'Reserved' } : r)));
    }
    onAddAuditLog?.(
      'Unallocated Booking Assigned',
      `Allocated Room ${rm.number} (${rm.category}) to Booking ${b.id} (${b.guestName}).`
    );
    showToast(`Assigned Room ${rm.number} to ${b.guestName}!`, 'success');
  };

  // Reinstate No-Show Booking
  const handleReinstateNoShow = (b: Booking) => {
    const assigned = extractBookingRooms(b);
    const inD = String(b.checkInDate || '').slice(0, 10) < todayStr ? todayStr : b.checkInDate;
    const nights = Math.max(1, Number(b.nights) || 1);
    const outD = addDaysStr(inD, nights);

    let finalRoom = assigned[0] || '';
    if (finalRoom && findOverlappingBooking(finalRoom, inD, outD, b.id)) {
      finalRoom = ''; // Move to Unallocated if old room is now occupied
    }

    onUpdateBookings(
      bookings.map((item) =>
        item.id === b.id
          ? {
              ...item,
              status: 'Confirmed',
              roomNumber: finalRoom,
              checkInDate: inD,
              checkOutDate: outD,
              nights,
            }
          : item
      )
    );
    onAddAuditLog?.(
      'No-Show Booking Reinstated',
      `Reinstated Booking ${b.id} (${b.guestName}) for ${inD} → ${outD} (${finalRoom ? `Room ${finalRoom}` : 'Unallocated'}).`
    );
    showToast(
      finalRoom
        ? `Reinstated ${b.guestName} in Room ${finalRoom} (${inD} → ${outD}).`
        : `Reinstated ${b.guestName} to Unallocated Bookings (previous room occupied).`,
      'success'
    );
  };

  // Seasonal Price Override handlers
  const handleSavePriceOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phCategory || !phFromDate || !phToDate || phRoomOnlyPrice <= 0) {
      showToast('Please select a category, valid date range, and price.', 'warning');
      return;
    }
    const entry: PriceOverrideEntry = {
      id: editingPhId || `PH-${Date.now()}`,
      category: phCategory,
      fromDate: phFromDate,
      toDate: phToDate,
      roomOnlyPrice: Number(phRoomOnlyPrice),
      cpPrice: Number(phCpPrice) || Number(phRoomOnlyPrice) + 300,
      mapPrice: Number(phMapPrice) || Number(phRoomOnlyPrice) + 700,
      label: phLabel.trim() || 'Seasonal / Festival Rate',
    };
    const nextList = editingPhId
      ? priceOverrides.map((p) => (p.id === editingPhId ? entry : p))
      : [entry, ...priceOverrides];
    setPriceOverrides(nextList);
    try {
      localStorage.setItem(hotelStorageKey, JSON.stringify(nextList));
    } catch {}
    onAddAuditLog?.(
      'Price Override Saved',
      `Set ${phCategory} rate to ₹${phRoomOnlyPrice}/N from ${phFromDate} to ${phToDate} (${entry.label}).`
    );
    showToast(`Saved ${phCategory} price ₹${phRoomOnlyPrice}/N for ${phFromDate} → ${phToDate}`, 'success');
    setEditingPhId(null);
  };

  const handleDeletePriceOverride = (id: string) => {
    const nextList = priceOverrides.filter((p) => p.id !== id);
    setPriceOverrides(nextList);
    try {
      localStorage.setItem(hotelStorageKey, JSON.stringify(nextList));
    } catch {}
    showToast('Removed seasonal price override.', 'info');
  };

  const selectedDateIso = formatDateStr(selectedDate);
  const monthHeaderTitle = `${MONTHS_FULL[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`;
  const monthRangeLabel =
    monthDates.length > 0
      ? `1 ${MONTHS_FULL[selectedDate.getMonth()].slice(0, 3)} → ${monthDates.length} ${MONTHS_FULL[
          selectedDate.getMonth()
        ].slice(0, 3)} ${selectedDate.getFullYear()}`
      : '';

  return {
    ...model,
    monthHeaderTitle, selectedDateIso, monthRangeLabel, handleSavePriceOverride,
    handleDeletePriceOverride, handleAssignUnallocatedRoom, handleReinstateNoShow, handleMarkStatus,
    handleCheckOutFromModal,
  };
}
