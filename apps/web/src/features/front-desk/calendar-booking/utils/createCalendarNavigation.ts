import { Room, Booking } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { extractBookingRooms, addDaysStr } from '../utils/calendarDates';
import type { useCalendarBooking } from '../hooks/useCalendarBooking';

export function createCalendarNavigation(model: ReturnType<typeof useCalendarBooking>) {
  const {
    selectedDate, viewMode, setSelectedDate, scrollToTodayColumn, uniqueCategories, collapsedCategories,
    setCollapsedCategories, setActiveBookingModal, setBookingModalMode, setEditGuestName,
    setEditGuestMobile, setEditRoomNumber, setEditCheckInDate, todayStr, setEditCheckOutDate,
    setEditRoomAmount, setEditAdvanceAmount, setEditNotes, setCheckInOverrideConfirmed,
    setCheckInOverrideReason, onOpenAdvanceBooking, setFrontDeskSubTab, setActiveTab,
    allowBackDatedCheckIn, getRoomBlockOverlap, findOverlappingBooking, getEffectiveRateForCategoryOnDate,
  } = model;

  const handlePrevPeriod = () => {
    const d = new Date(selectedDate);
    if (viewMode === 'monthly') {
      d.setDate(1);
      d.setMonth(d.getMonth() - 1);
    } else {
      d.setDate(d.getDate() - 1);
    }
    setSelectedDate(d);
  };

  const handleNextPeriod = () => {
    const d = new Date(selectedDate);
    if (viewMode === 'monthly') {
      d.setDate(1);
      d.setMonth(d.getMonth() + 1);
    } else {
      d.setDate(d.getDate() + 1);
    }
    setSelectedDate(d);
  };

  const handleJumpToday = () => {
    setSelectedDate(new Date());
    if (viewMode === 'monthly') scrollToTodayColumn();
  };

  const toggleAllCategories = () => {
    const allCollapsed = uniqueCategories.every((c) => collapsedCategories[c]);
    const next: Record<string, boolean> = {};
    uniqueCategories.forEach((c) => {
      next[c] = !allCollapsed;
    });
    setCollapsedCategories(next);
  };

  // Open Booking Modal for View / Edit / Check-In / Check-Out
  const openBookingActionModal = (b: Booking, initialMode: 'details' | 'edit' = 'details') => {
    setActiveBookingModal(b);
    setBookingModalMode(initialMode);
    const assigned = extractBookingRooms(b);
    setEditGuestName(b.guestName || '');
    setEditGuestMobile(b.mobile || '');
    setEditRoomNumber(assigned[0] || '');
    setEditCheckInDate(String(b.checkInDate || todayStr).slice(0, 10));
    const endD = String(b.checkOutDate || '').slice(0, 10);
    setEditCheckOutDate(
      endD && endD > String(b.checkInDate || todayStr).slice(0, 10)
        ? endD
        : addDaysStr(String(b.checkInDate || todayStr).slice(0, 10), Math.max(1, Number(b.nights) || 1))
    );
    setEditRoomAmount(Number(b.bookingAmount) || 0);
    setEditAdvanceAmount(Number(b.advanceAmount) || 0);
    setEditNotes(b.notes || '');
    setCheckInOverrideConfirmed(false);
    setCheckInOverrideReason('');
  };

  // Redirect directly to Unified Check-In / Walk-In Form with preselected room & dates
  const redirectToCheckIn = (roomNum?: string, roomCat?: string, rateVal?: number, inDate?: string) => {
    try {
      if (roomNum || inDate) {
        sessionStorage.setItem(
          'pms_preselect_room',
          JSON.stringify({
            roomNumber: roomNum || '',
            roomType: roomCat || '',
            rate: rateVal || 0,
            checkInDate: inDate || todayStr,
          })
        );
        sessionStorage.setItem(
          'directstay_quick_booking_draft',
          JSON.stringify({
            roomNumber: roomNum || '',
            roomType: roomCat || '',
            checkInDate: inDate || todayStr,
            checkOutDate: inDate ? addDaysStr(inDate, 1) : addDaysStr(todayStr, 1),
            roomRate: rateVal || 0,
          })
        );
      }
    } catch {}

    if (onOpenAdvanceBooking && roomNum) {
      try {
        onOpenAdvanceBooking({
          roomNumber: roomNum,
          roomType: roomCat || '',
          date: inDate || todayStr,
        });
      } catch {}
    }

    try {
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/admin/frontDesk/checkin');
        window.dispatchEvent(
          new CustomEvent('directstay:checkin-nav', {
            detail: {
              bookingCategory: 'standard',
              roomNumber: roomNum,
              checkInDate: inDate || todayStr,
            },
          })
        );
      }
    } catch {}

    if (setFrontDeskSubTab) {
      setFrontDeskSubTab('checkin');
    }
    if (setActiveTab) {
      setActiveTab('frontDesk');
    } else if (typeof window !== 'undefined') {
      window.location.href = '/admin/frontDesk/checkin';
    }
  };

  // Open Quick Create Modal on Empty Cell Click -> routes to Unified Check-In Form
  const handleEmptyCellClick = (room: Room, dateStr: string) => {
    if (!allowBackDatedCheckIn && dateStr < todayStr) {
      showToast('Backdated bookings are disabled in Hotel Settings. Enable "Allow Back-Dated Check-In" in Administration to book past dates.', 'warning');
      return;
    }
    const blkReason = getRoomBlockOverlap(room, dateStr, addDaysStr(dateStr, 1));
    if (blkReason) {
      showToast(`Blocked: ${blkReason}`, 'warning');
      return;
    }
    const existing = findOverlappingBooking(room.number, dateStr, addDaysStr(dateStr, 1));
    if (existing) {
      openBookingActionModal(existing, 'details');
      return;
    }
    const effectiveRate = getEffectiveRateForCategoryOnDate(room.category, dateStr, room.rate);
    redirectToCheckIn(room.number, room.category, effectiveRate, dateStr);
  };

  const handleOpenCreateModal = (room: Room, dateStr: string) => {
    const effectiveRate = getEffectiveRateForCategoryOnDate(room.category, dateStr, room.rate);
    redirectToCheckIn(room.number, room.category, effectiveRate, dateStr);
  };

  // Create Booking from Stay Overview Modal

  return {
    ...model,
    redirectToCheckIn, handleJumpToday, handlePrevPeriod, handleNextPeriod, toggleAllCategories,
    handleEmptyCellClick, openBookingActionModal,
  };
}
