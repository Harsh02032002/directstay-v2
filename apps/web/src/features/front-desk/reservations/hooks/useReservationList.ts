import { useState, useEffect, useMemo, useRef } from 'react';
import { Room, PaymentMethod } from '@directstay/shared/types/pms';
import { CanonicalReservationStatus, computeReservationFinancials, computeStayDurationInfo, EnrichedReservationItem, formatDisplayTime12h, formatShortHumanDate, getReservationRoomSummary, mergeBookingsAndStandaloneWalkIns, OTA_BOOKING_SOURCES, resolveCanonicalStatus, resolveReservationSegments } from '../../reservationHelpers';
import { getTodayDateStr, getFutureDateStr } from '../utils/reservationDates';
import type { useReservationLifecycle } from '../hooks/useReservationLifecycle';

export function useReservationList(model: ReturnType<typeof useReservationLifecycle>) {
  const {
    search, sourceFilter, segmentFilter, statusFilter, dateFilterType, filterSingleDate, filterStartDate,
    filterEndDate, bookings, checkins, rooms, hotelSettings, invoices, posOrders, waterBottles,
    billSettings, configuredDefaultGst,
  } = model;

  const [sortBy, setSortBy] = useState<'booked_desc' | 'checkin_asc' | 'checkin_desc' | 'guest_asc' | 'amount_desc' | 'status'>('booked_desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [showDatePopover, setShowDatePopover] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const datePopoverRef = useRef<HTMLDivElement | null>(null);

  // Action Modals State
  const [viewingReservationItem, setViewingReservationItem] = useState<EnrichedReservationItem | null>(null);
  const [roomChangeTarget, setRoomChangeTarget] = useState<EnrichedReservationItem | null>(null);
  const [roomChangeSelection, setRoomChangeSelection] = useState<string[]>([]);
  const [roomChangeReason, setRoomChangeReason] = useState('Guest room reassignment request');
  const [roomChangeError, setRoomChangeError] = useState('');

  const [paymentModalTarget, setPaymentModalTarget] = useState<EnrichedReservationItem | null>(null);
  const [payCollectAmount, setPayCollectAmount] = useState<number>(0);
  const [payCollectMethod, setPayCollectMethod] = useState<PaymentMethod>('Cash');
  const [payCollectRef, setPayCollectRef] = useState('');
  const [payCollectNotes, setPayCollectNotes] = useState('');
  const [isPayHybrid, setIsPayHybrid] = useState(false);
  const [paySplit1Mode, setPaySplit1Mode] = useState<PaymentMethod>('Cash');
  const [paySplit1Amt, setPaySplit1Amt] = useState<number>(0);
  const [paySplit2Mode, setPaySplit2Mode] = useState<PaymentMethod>('UPI');
  const [paySplit2Amt, setPaySplit2Amt] = useState<number>(0);
  const [paySplit2Ref, setPaySplit2Ref] = useState('');

  const [noShowModalTarget, setNoShowModalTarget] = useState<EnrichedReservationItem | null>(null);
  const [noShowReasonInput, setNoShowReasonInput] = useState('Guest failed to arrive before cut-off time');

  const [checkoutModalTarget, setCheckoutModalTarget] = useState<EnrichedReservationItem | null>(null);
  const [checkoutSettleAmount, setCheckoutSettleAmount] = useState<number>(0);
  const [checkoutSettleMethod, setCheckoutSettleMethod] = useState<PaymentMethod>('Cash');
  const [checkoutSettleRef, setCheckoutSettleRef] = useState('');

  const [dirtyOverrideTarget, setDirtyOverrideTarget] = useState<{
    item: EnrichedReservationItem;
    dirtyRooms: Room[];
  } | null>(null);
  const [dirtyOverrideReason, setDirtyOverrideReason] = useState('VIP early arrival — inspected & approved by Duty Manager');

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-res-action-menu]')) {
        setOpenMenuId(null);
      }
      if (datePopoverRef.current && target && !datePopoverRef.current.contains(target)) {
        setShowDatePopover(false);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, sourceFilter, segmentFilter, statusFilter, dateFilterType, filterSingleDate, filterStartDate, filterEndDate, sortBy, rowsPerPage]);

  const enrichedReservations: EnrichedReservationItem[] = useMemo(() => {
    const todayStr = getTodayDateStr();
    const merged = mergeBookingsAndStandaloneWalkIns(bookings, checkins, rooms);
    const defaultInTime = hotelSettings?.checkInTime || '12:00 PM';
    const defaultOutTime = hotelSettings?.checkOutTime || '11:00 AM';

    return merged.map(({ booking: bk, linkedCheckin, isStandaloneCheckin }) => {
      const canonicalStatus = resolveCanonicalStatus(bk, linkedCheckin, todayStr);
      const { primarySegment, segments } = resolveReservationSegments(bk);
      const roomSummary = getReservationRoomSummary(bk, rooms);
      const adultsCount = Math.max(1, Number(bk.adults) || 1);
      const childrenCount = Math.max(0, Number(bk.children) || 0);
      const paxTotal = adultsCount + childrenCount;
      const paxLabel =
        childrenCount > 0
          ? `${paxTotal} Pax (${adultsCount}A, ${childrenCount}C)`
          : `${paxTotal} Pax (${adultsCount}A)`;

      const { nightsCount, durationHoursLabel } = computeStayDurationInfo(
        bk,
        defaultInTime,
        defaultOutTime
      );

      const rawBookedDate =
        bk.bookingDate ||
        (bk.createdAt ? String(bk.createdAt).slice(0, 10) : '') ||
        bk.checkInDate ||
        todayStr;
      const firstPayTime = Array.isArray(bk.payments) && bk.payments[0]?.time ? String(bk.payments[0].time) : '';
      const createdTime =
        bk.createdAt && bk.createdAt.includes('T')
          ? new Date(bk.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
          : firstPayTime || formatDisplayTime12h(bk.checkInTime, '12:00 PM');

      const linkedInvoice = invoices.find(
        inv =>
          !inv.isSeparateInvoice &&
          !(inv as any).isSuperseded &&
          (inv.bookingId === bk.id || (linkedCheckin && inv.bookingId === linkedCheckin.id))
      );

      const financials = computeReservationFinancials({
        booking: bk,
        linkedCheckin,
        invoices,
        posOrders,
        waterBottles,
        rooms,
        billSettings,
        configuredDefaultGst,
      });

      return {
        booking: bk,
        linkedCheckin,
        linkedInvoice,
        isStandaloneCheckin,
        canonicalStatus,
        primarySegment,
        segments,
        roomNumbers: roomSummary.roomNumbers,
        roomCount: roomSummary.roomCount,
        displayRoomsLabel: roomSummary.displayRoomsLabel,
        categoryLabel: roomSummary.categoryLabel,
        paxTotal,
        adultsCount,
        childrenCount,
        paxLabel,
        nightsCount,
        durationHoursLabel,
        bookedOnDate: formatShortHumanDate(rawBookedDate),
        bookedOnTime: createdTime,
        financials,
      };
    });
  }, [bookings, checkins, rooms, invoices, posOrders, waterBottles, billSettings, configuredDefaultGst, hotelSettings]);

  const filteredReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    const todayStr = getTodayDateStr();
    const yesterdayStr = getFutureDateStr(-1);
    const thisMonthPrefix = todayStr.slice(0, 7);

    // Group & Event/Banquet bookings are long-running multi-room blocks: their dedicated lists keep showing
    // them after check-in too (checked-out ones appear when the Status filter is set to Checked-Out).
    const isEventSegmentView = segmentFilter === 'Event / Banquet' || segmentFilter === 'Group';
    const list = enrichedReservations.filter(item => {
      // Reservations List shows ONLY actual reservations (Draft, Confirmed, Upcoming, Cancelled, No-Show).
      // Exception: In dedicated Event Bookings view, also show active Checked-In Event bookings
      // (and Checked-Out when explicitly filtered) so Event stays never disappear from Event Bookings.
      if (isEventSegmentView) {
        if (item.canonicalStatus === 'Checked-Out' && statusFilter !== 'Checked-Out') {
          return false;
        }
      } else if (
        item.isStandaloneCheckin ||
        item.canonicalStatus === 'Checked-In' ||
        item.canonicalStatus === 'Checked-Out'
      ) {
        return false;
      }
      const bk = item.booking;
      const matchesSearch =
        !q ||
        bk.guestName.toLowerCase().includes(q) ||
        String(bk.mobile || '').toLowerCase().includes(q) ||
        bk.id.toLowerCase().includes(q) ||
        item.roomNumbers.some(r => r.toLowerCase().includes(q)) ||
        String(bk.roomNumber || '').toLowerCase().includes(q) ||
        String(bk.companyName || '').toLowerCase().includes(q) ||
        String(bk.groupName || '').toLowerCase().includes(q) ||
        String((bk as any).eventVenueName || '').toLowerCase().includes(q) ||
        String((bk as any).bookingType || '').toLowerCase().includes(q) ||
        String((bk as any).specialRequests || '').toLowerCase().includes(q) ||
        String(bk.travelAgentName || '').toLowerCase().includes(q) ||
        String(bk.voucherNumber || '').toLowerCase().includes(q);

      const matchesSegment =
        segmentFilter === 'All' ? true : item.segments.includes(segmentFilter);

      const matchesSource =
        sourceFilter === 'All'
          ? true
          : sourceFilter === 'OTA'
          ? OTA_BOOKING_SOURCES.includes(bk.bookingSource)
          : sourceFilter === 'Direct'
          ? ['Direct', 'Walk-in', 'Phone', 'Website'].includes(bk.bookingSource)
          : bk.bookingSource === sourceFilter;

      const matchesStatus =
        statusFilter === 'All'
          ? true
          : statusFilter === 'Pending'
          ? bk.status === 'Pending'
          : item.canonicalStatus === statusFilter;

      let matchesDate = true;
      const inDate = String(bk.checkInDate || '').slice(0, 10);
      const outDate = String(bk.checkOutDate || inDate).slice(0, 10);
      if (dateFilterType === 'Today') {
        matchesDate = inDate === todayStr;
      } else if (dateFilterType === 'Yesterday') {
        matchesDate = inDate === yesterdayStr;
      } else if (dateFilterType === 'Date') {
        matchesDate = inDate === filterSingleDate;
      } else if (dateFilterType === 'This Month') {
        matchesDate = inDate.startsWith(thisMonthPrefix);
      } else if (dateFilterType === 'Range') {
        const fromOk = !filterStartDate || outDate >= filterStartDate || inDate >= filterStartDate;
        const toOk = !filterEndDate || inDate <= filterEndDate;
        matchesDate = fromOk && toOk;
      }

      return matchesSearch && matchesSegment && matchesSource && matchesStatus && matchesDate;
    });

    const statusOrder: Record<CanonicalReservationStatus, number> = {
      'Checked-In': 1,
      Confirmed: 2,
      Upcoming: 3,
      Draft: 4,
      'Checked-Out': 5,
      'No-Show': 6,
      Cancelled: 7,
    };

    return [...list].sort((a, b) => {
      if (sortBy === 'checkin_asc') {
        return String(a.booking.checkInDate || '').localeCompare(String(b.booking.checkInDate || ''));
      }
      if (sortBy === 'checkin_desc') {
        return String(b.booking.checkInDate || '').localeCompare(String(a.booking.checkInDate || ''));
      }
      if (sortBy === 'guest_asc') {
        return String(a.booking.guestName || '').localeCompare(String(b.booking.guestName || ''));
      }
      if (sortBy === 'amount_desc') {
        return b.financials.totalPayable - a.financials.totalPayable;
      }
      if (sortBy === 'status') {
        return (statusOrder[a.canonicalStatus] || 99) - (statusOrder[b.canonicalStatus] || 99);
      }
      const aBook = String(a.booking.bookingDate || a.booking.checkInDate || '');
      const bBook = String(b.booking.bookingDate || b.booking.checkInDate || '');
      if (bBook !== aBook) return bBook.localeCompare(aBook);
      return String(b.booking.id).localeCompare(String(a.booking.id));
    });
  }, [enrichedReservations, search, segmentFilter, sourceFilter, statusFilter, dateFilterType, filterSingleDate, filterStartDate, filterEndDate, sortBy]);

  const totalItems = filteredReservations.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const paginatedReservations = filteredReservations.slice(startIdx, startIdx + rowsPerPage);

  const activeViewingItem = useMemo(() => {
    if (!viewingReservationItem) return null;
    return (
      enrichedReservations.find(i => i.booking.id === viewingReservationItem.booking.id) ||
      viewingReservationItem
    );
  }, [viewingReservationItem, enrichedReservations]);

  // ==================== EXPORT, PRINT & BLANK GRC HANDLERS ====================

  return {
    ...model,
    filteredReservations, setDirtyOverrideTarget, setCheckoutModalTarget, setCheckoutSettleAmount,
    setCheckoutSettleMethod, setCheckoutSettleRef, checkoutModalTarget, checkoutSettleAmount,
    checkoutSettleMethod, checkoutSettleRef, setRoomChangeTarget, setRoomChangeSelection,
    setRoomChangeReason, setRoomChangeError, roomChangeTarget, roomChangeSelection, roomChangeReason,
    setPaymentModalTarget, setPayCollectAmount, setPayCollectMethod, setPayCollectRef, setPayCollectNotes,
    setIsPayHybrid, setPaySplit1Mode, setPaySplit1Amt, setPaySplit2Mode, setPaySplit2Amt, setPaySplit2Ref,
    paymentModalTarget, isPayHybrid, paySplit1Amt, paySplit2Amt, payCollectAmount, paySplit1Mode,
    payCollectNotes, paySplit2Mode, paySplit2Ref, payCollectMethod, payCollectRef, noShowModalTarget,
    setNoShowModalTarget, noShowReasonInput, openMenuId, setOpenMenuId, setViewingReservationItem,
    setNoShowReasonInput, totalItems, datePopoverRef, setShowDatePopover, showDatePopover, sortBy,
    setSortBy, paginatedReservations, startIdx, rowsPerPage, setRowsPerPage, safePage, setCurrentPage,
    totalPages, activeViewingItem, roomChangeError, dirtyOverrideTarget, dirtyOverrideReason,
    setDirtyOverrideReason,
  };
}
