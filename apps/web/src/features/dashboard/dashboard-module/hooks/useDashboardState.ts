import { useEffect, useMemo, useRef, useState } from 'react';
import { BookingRecord, RoomAsset } from '@directstay/shared/types/hub';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { fetchAuthoritativeBillingApi, hasAuthSessionToken, subscribeAuthoritativeStatePatch } from '../../../../data/billingApi';
import { computeDashboardMetrics, KpiDeltaSummary } from '../../dashboardMetrics';
import { normalizeCategory } from '../../../../shared/lib/roomCategory';
import type { DashboardModuleProps } from '../shared';
import { PREFERRED_CATEGORY_ORDER } from '../shared';

export function useDashboardState({
  rooms,
  bookings,
  tasks,
  appRooms = [],
  appBookings = [],
  appCheckins = [],
  appPosOrders = [],
  appInvoices = [],
  roomBlocks = [],
  hotelSettings,
  onUpdateBookings,
  onUpdateRooms,
  onChangeRoom,
  onOpenQuickAddBooking,
  onSelectBooking,
  onOpenCheckIn,
  onQuickCheckOut,
  onOpenRecordPayment,
  onOpenInvoice,
  onOpenRoomTasks,
  onOpenRoomOrder,
  onNavigate,
  onCancelBooking,
}: DashboardModuleProps): any {
  const todayIso = useMemo(() => getTodayIst(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dateInputRef = useRef<HTMLInputElement | null>(null);

  // Live Room Status Rack State
  const [roomFilter, setRoomFilter] = useState<'All' | 'Available' | 'Occupied' | 'Confirmed' | 'Dirty' | 'Out of Service'>('All');
  const [bookChoiceRoomId, setBookChoiceRoomId] = useState<string | null>(null);

  // Quick Action Modals: Assign Room & Room Move
  const [assignModalOpen, setAssignModalOpen] = useState<boolean>(false);
  const [selectedUnassignedBookingId, setSelectedUnassignedBookingId] = useState<string>('');
  const [selectedAssignRoomNo, setSelectedAssignRoomNo] = useState<string>('');

  const [roomMoveModalOpen, setRoomMoveModalOpen] = useState<boolean>(false);
  const [selectedMoveBookingId, setSelectedMoveBookingId] = useState<string>('');
  const [selectedMoveTargetRoomNo, setSelectedMoveTargetRoomNo] = useState<string>('');
  const [keepOriginalRate, setKeepOriginalRate] = useState<boolean>(true);
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Cmd+K / Ctrl+K shortcut for Dashboard global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        selectedDate,
        rooms,
        bookings,
        tasks,
        appRooms,
        appBookings,
        appCheckins,
        appPosOrders,
        appInvoices,
        roomBlocks,
        standardCheckInTime: hotelSettings?.checkInTime || '12:00 PM',
        standardCheckOutTime: hotelSettings?.checkOutTime || '11:00 AM',
      }),
    [
      selectedDate,
      rooms,
      bookings,
      tasks,
      appRooms,
      appBookings,
      appCheckins,
      appPosOrders,
      appInvoices,
      roomBlocks,
      hotelSettings,
    ]
  );

  const [serverDay, setServerDay] = useState<any>(null);
  const [serverYesterday, setServerYesterday] = useState<any>(null);
  const [dashboardFinanceNote, setDashboardFinanceNote] = useState('');
  const [dashReload, setDashReload] = useState(0);

  useEffect(() => {
    return subscribeAuthoritativeStatePatch(() => {
      setDashReload((c) => c + 1);
    });
  }, []);
  const dashboardHotelId = String(
    (typeof window !== 'undefined' &&
    (window.sessionStorage.getItem('pms_role') || window.localStorage.getItem('pms_role')) !== 'SuperAdmin'
      ? window.sessionStorage.getItem('pms_hotel_id') || window.localStorage.getItem('pms_hotel_id') || ''
      : '') ||
      hotelSettings?.id ||
      hotelSettings?.hotelId ||
      ''
  );

  useEffect(() => {
    let cancelled = false;
    if (!hasAuthSessionToken()) {
      setServerDay(null);
      setServerYesterday(null);
      setDashboardFinanceNote('Sign in again to load dashboard totals.');
      return;
    }
    const qs = new URLSearchParams({ date: selectedDate, scope: 'day', includePreviousDay: '1' });
    if (dashboardHotelId) qs.set('hotelId', dashboardHotelId);
    fetchAuthoritativeBillingApi<any>(`/api/finance/hub-summary?${qs.toString()}`)
      .then((today) => {
        if (cancelled) return;
        setServerDay(today?.dayFinancials || null);
        setServerYesterday(today?.previousDayFinancials || null);
        setDashboardFinanceNote('');
      })
      .catch((err: any) => {
        if (cancelled) return;
        setDashboardFinanceNote(err?.message || 'Dashboard totals failed to load.');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, dashboardHotelId, dashReload]);

  const buildServerDelta = (todayVal: number, yesterdayVal: number): KpiDeltaSummary => {
    const t = Math.round(todayVal);
    const y = Math.round(yesterdayVal);
    if (y === 0) {
      return {
        yesterdayValue: 0,
        pctChange: t > 0 ? 100 : 0,
        direction: t > 0 ? 'up' : 'flat',
      };
    }
    const pct = Math.round(((t - y) / y) * 100);
    return {
      yesterdayValue: y,
      pctChange: Math.abs(pct),
      direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat',
    };
  };

  const financialKpis = serverDay
    ? (() => {
        const revToday =
          serverDay.nightlyRevenue !== undefined
            ? Number(serverDay.nightlyRevenue) || 0
            : Number(serverDay.totalBilling) || 0;
        const revYday =
          serverYesterday?.nightlyRevenue !== undefined
            ? Number(serverYesterday.nightlyRevenue) || 0
            : Number(serverYesterday?.totalBilling) || 0;
        const roomToday =
          serverDay.nightlyRoomRevenue !== undefined
            ? Number(serverDay.nightlyRoomRevenue) || 0
            : Number(serverDay.roomRevenue) || 0;
        const roomYday =
          serverYesterday?.nightlyRoomRevenue !== undefined
            ? Number(serverYesterday.nightlyRoomRevenue) || 0
            : Number(serverYesterday?.roomRevenue) || 0;
        const adrToday =
          serverDay.adr !== undefined
            ? Number(serverDay.adr) || 0
            : metrics.inHouseRoomsCount > 0
            ? Math.round(roomToday / metrics.inHouseRoomsCount)
            : 0;
        const adrYday =
          serverYesterday?.adr !== undefined
            ? Number(serverYesterday.adr) || 0
            : metrics.adrDelta.yesterdayValue;
        const revparToday =
          serverDay.revpar !== undefined
            ? Number(serverDay.revpar) || 0
            : metrics.roomStatus.totalRooms > 0
            ? Math.round(roomToday / metrics.roomStatus.totalRooms)
            : 0;
        const revparYday =
          serverYesterday?.revpar !== undefined
            ? Number(serverYesterday.revpar) || 0
            : metrics.revParDelta.yesterdayValue;
        return {
          revenue: revToday,
          room: roomToday,
          adr: adrToday,
          revpar: revparToday,
          yesterdayRevenue: revYday,
          yesterdayRoom: roomYday,
          revenueDelta: buildServerDelta(revToday, revYday),
          adrDelta: buildServerDelta(adrToday, adrYday),
          revParDelta: buildServerDelta(revparToday, revparYday),
        };
      })()
    : null;

  const displayRevenueDelta = financialKpis ? financialKpis.revenueDelta : metrics.revenueDelta;
  const displayAdrDelta = financialKpis ? financialKpis.adrDelta : metrics.adrDelta;
  const displayRevParDelta = financialKpis ? financialKpis.revParDelta : metrics.revParDelta;

  // Live search results across guests, rooms, and reservations
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { matchingBookings: [] as BookingRecord[], matchingRooms: [] as RoomAsset[] };
    const matchingBookings = bookings
      .filter(
        (b) =>
          b.customerName.toLowerCase().includes(q) ||
          b.bookingNo.toLowerCase().includes(q) ||
          b.mobile.toLowerCase().includes(q) ||
          b.roomNumbers.some((rn) => rn.toLowerCase().includes(q))
      )
      .slice(0, 6);
    const matchingRooms = rooms
      .filter(
        (r) =>
          r.number.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
      )
      .slice(0, 4);
    return { matchingBookings, matchingRooms };
  }, [searchQuery, bookings, rooms]);

  // Unallocated bookings eligible for Assign Room
  const unallocatedBookings = useMemo(
    () =>
      bookings.filter((b) => {
        const st = String(b.status || '').toLowerCase();
        if (st === 'cancelled' || st === 'no-show' || st === 'checked out' || b.isCheckedOut) {
          return false;
        }
        const validRooms = b.roomNumbers.filter(
          (rn) => rn && !/unassigned|tba|pending/i.test(rn)
        );
        return validRooms.length === 0;
      }),
    [bookings]
  );

  // Active in-house or confirmed stays eligible for Room Move
  const movableBookings = useMemo(
    () =>
      bookings.filter((b) => {
        const st = String(b.status || '').toLowerCase();
        if (st === 'cancelled' || st === 'no-show' || st === 'checked out' || b.isCheckedOut) {
          return false;
        }
        return b.roomNumbers.filter(Boolean).length > 0;
      }),
    [bookings]
  );

  const cleanAvailableRooms = useMemo(
    () =>
      rooms.filter(
        (r) =>
          r.status === 'Available' &&
          r.cleaningStatus !== 'Dirty' &&
          String(r.status) !== 'Out of Service'
      ),
    [rooms]
  );

  const triggerOpenNewReservation = () => {
    onNavigate('frontDesk', 'checkin');
  };

  const getRoomTasksCount = (room: RoomAsset) =>
    tasks.filter((t) => (t.roomId === room.id || t.roomNumber === room.number) && t.status !== 'Completed').length;

  const findBookingForRoom = (room: RoomAsset): BookingRecord | undefined => {
    if (room.currentBookingId) {
      const byId = bookings.find(
        (b) => b.id === room.currentBookingId && b.status !== 'Checked Out' && b.status !== 'Cancelled' && b.status !== 'No-Show'
      );
      if (byId) return byId;
    }
    const inHouse = bookings.find(
      (b) =>
        b.roomNumbers.includes(room.number) &&
        b.isCheckedIn &&
        !b.isCheckedOut &&
        b.status !== 'Checked Out' &&
        b.status !== 'Cancelled' &&
        b.status !== 'No-Show'
    );
    if (inHouse) return inHouse;

    return bookings.find(
      (b) =>
        b.roomNumbers.includes(room.number) &&
        b.status !== 'Checked Out' &&
        b.status !== 'Cancelled' &&
        b.status !== 'No-Show' &&
        (!b.checkInDate || b.checkInDate <= selectedDate) &&
        (!b.checkOutDate || b.checkOutDate >= selectedDate)
    );
  };

  const findUpcomingBookingForRoom = (room: RoomAsset): BookingRecord | undefined =>
    bookings
      .filter(
        (b) =>
          b.roomNumbers.includes(room.number) &&
          !b.isCheckedIn &&
          b.status !== 'Checked Out' &&
          b.status !== 'Cancelled' &&
          b.status !== 'No-Show' &&
          Boolean(b.checkInDate && b.checkInDate > selectedDate)
      )
      .sort((a, b) => (a.checkInDate || '').localeCompare(b.checkInDate || ''))[0];

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set<string>(rooms.map((r) => normalizeCategory(r.category)).filter(Boolean))
    );

    return unique.sort((a, b) => {
      const idxA = PREFERRED_CATEGORY_ORDER.indexOf(a);
      const idxB = PREFERRED_CATEGORY_ORDER.indexOf(b);

      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [rooms]);

  const handleAssignRoomSubmit = () => {
    if (!selectedUnassignedBookingId || !selectedAssignRoomNo) return;
    const targetRoom = rooms.find((r) => r.number === selectedAssignRoomNo);
    if (!targetRoom) return;

    if (onChangeRoom) {
      onChangeRoom(selectedUnassignedBookingId, targetRoom.number, targetRoom.rate, true);
    } else if (onUpdateBookings) {
      const updated = appBookings.map((bk) =>
        bk.id === selectedUnassignedBookingId
          ? { ...bk, roomNumber: targetRoom.number, roomType: targetRoom.category as any }
          : bk
      );
      onUpdateBookings(updated);
      if (onUpdateRooms) {
        onUpdateRooms(
          appRooms.map((rm) =>
            rm.number === targetRoom.number ? { ...rm, status: 'Reserved' as any } : rm
          )
        );
      }
    }
    setAssignModalOpen(false);
    setActionToast(`Assigned Room ${targetRoom.number} successfully.`);
    setTimeout(() => setActionToast(null), 3500);
  };

  const handleRoomMoveSubmit = () => {
    if (!selectedMoveBookingId || !selectedMoveTargetRoomNo) return;
    const targetRoom = rooms.find((r) => r.number === selectedMoveTargetRoomNo);
    if (!targetRoom) return;

    if (onChangeRoom) {
      onChangeRoom(selectedMoveBookingId, targetRoom.number, targetRoom.rate, keepOriginalRate);
    }
    setRoomMoveModalOpen(false);
    setActionToast(`Moved guest to Room ${targetRoom.number} successfully.`);
    setTimeout(() => setActionToast(null), 3500);
  };

  return {
    rooms,
    bookings,
    tasks,
    appRooms,
    appBookings,
    appCheckins,
    appPosOrders,
    appInvoices,
    roomBlocks,
    hotelSettings,
    onUpdateBookings,
    onUpdateRooms,
    onChangeRoom,
    onOpenQuickAddBooking,
    onSelectBooking,
    onOpenCheckIn,
    onQuickCheckOut,
    onOpenRecordPayment,
    onOpenInvoice,
    onOpenRoomTasks,
    onOpenRoomOrder,
    onNavigate,
    onCancelBooking,
    todayIso,
    selectedDate,
    setSelectedDate,
    searchQuery,
    setSearchQuery,
    searchFocused,
    setSearchFocused,
    searchInputRef,
    dateInputRef,
    roomFilter,
    setRoomFilter,
    bookChoiceRoomId,
    setBookChoiceRoomId,
    assignModalOpen,
    setAssignModalOpen,
    selectedUnassignedBookingId,
    setSelectedUnassignedBookingId,
    selectedAssignRoomNo,
    setSelectedAssignRoomNo,
    roomMoveModalOpen,
    setRoomMoveModalOpen,
    selectedMoveBookingId,
    setSelectedMoveBookingId,
    selectedMoveTargetRoomNo,
    setSelectedMoveTargetRoomNo,
    keepOriginalRate,
    setKeepOriginalRate,
    actionToast,
    setActionToast,
    metrics,
    serverDay,
    setServerDay,
    serverYesterday,
    setServerYesterday,
    dashboardFinanceNote,
    setDashboardFinanceNote,
    dashReload,
    setDashReload,
    dashboardHotelId,
    buildServerDelta,
    financialKpis,
    displayRevenueDelta,
    displayAdrDelta,
    displayRevParDelta,
    searchResults,
    unallocatedBookings,
    movableBookings,
    cleanAvailableRooms,
    triggerOpenNewReservation,
    getRoomTasksCount,
    findBookingForRoom,
    findUpcomingBookingForRoom,
    categories,
    handleAssignRoomSubmit,
    handleRoomMoveSubmit,
  };
}
