import { useEffect, useMemo, useRef, useState } from 'react';
import { HybridSplitRow, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { Room, Booking, RoomCategory, BookingSource, PaymentMethod } from '@directstay/shared/types/pms';
import { getTodayIst, parseDdmmyyyyToYmd } from '@directstay/shared/dates/reportingDates';
import { CalendarBookingViewProps, PendingDropMove, PriceOverrideEntry, TimelineBarItem } from '../types';
import { formatDateStr, addDaysStr, extractBookingRooms, diffDaysStr, MONTHS_SHORT, DAYS_SHORT, isRoomOutOfOrderState } from '../utils/calendarDates';

export function useCalendarBooking({
  rooms,
  bookings,
  checkins = [],
  hotelSettings,
  roomBlocks = [],
  hubBookings = [],
  currentRole = 'Admin',
  loggedInUser = 'Front Desk',
  autoMarkDirtyOnCheckout = true,
  allowBackDatedCheckIn = false,
  setActiveTab,
  setFrontDeskSubTab,
  onOpenAdvanceBooking,
  onUpdateBookings,
  onUpdateRooms,
  onUpdateCheckins,
  onAddAuditLog,
  onSelectHubBooking,
  onOpenCheckInHub,
  onOpenCheckOutHub,
  onCancelOrNoShowHub,
}: CalendarBookingViewProps) {
  const [viewMode, setViewMode] = useState<'monthly' | 'daily' | 'priceHistory'>('monthly');
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [roomSearch, setRoomSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Modals for Unallocated & No-Show lists
  const [showUnallocatedModal, setShowUnallocatedModal] = useState(false);
  const [showNoShowModal, setShowNoShowModal] = useState(false);
  const [noShowTab, setNoShowTab] = useState<'noshow' | 'overdue'>('noshow');
  const [allocatingBookingId, setAllocatingBookingId] = useState<Record<string, string>>({});

  // Selected Booking Modal (View / Edit / Check In / Check Out)
  const [activeBookingModal, setActiveBookingModal] = useState<Booking | null>(null);
  const [bookingModalMode, setBookingModalMode] = useState<'details' | 'edit'>('details');
  const [editGuestName, setEditGuestName] = useState('');
  const [editGuestMobile, setEditGuestMobile] = useState('');
  const [editRoomNumber, setEditRoomNumber] = useState('');
  const [editCheckInDate, setEditCheckInDate] = useState('');
  const [editCheckOutDate, setEditCheckOutDate] = useState('');
  const [editRoomAmount, setEditRoomAmount] = useState<number>(0);
  const [editAdvanceAmount, setEditAdvanceAmount] = useState<number>(0);
  const [editNotes, setEditNotes] = useState('');
  const [checkInOverrideConfirmed, setCheckInOverrideConfirmed] = useState(false);
  const [checkInOverrideReason, setCheckInOverrideReason] = useState('');

  // Drag-and-Drop Reassignment Confirmation State
  const [draggingBookingInfo, setDraggingBookingInfo] = useState<{
    bookingId: string;
    sourceRoomNumber: string;
  } | null>(null);
  const [dragHoverKey, setDragHoverKey] = useState<string | null>(null);
  const [pendingDrop, setPendingDrop] = useState<PendingDropMove | null>(null);
  const [recalcRateOnDrop, setRecalcRateOnDrop] = useState(false);
  const [dropOverrideConfirmed, setDropOverrideConfirmed] = useState(false);
  const [dropOverrideReason, setDropOverrideReason] = useState('');

  // Quick Create Reservation Modal (including Unallocated option)
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [isUnallocatedCreate, setIsUnallocatedCreate] = useState(false);
  const [targetRoomNumber, setTargetRoomNumber] = useState('');
  const [targetRoomType, setTargetRoomType] = useState<RoomCategory>('Standard');
  const [targetRate, setTargetRate] = useState(2000);
  const [targetDateStr, setTargetDateStr] = useState(() => formatDateStr(new Date()));
  const [bookingCustomerType, setBookingCustomerType] = useState<'Personal' | 'Corporate'>('Personal');
  const [companyName, setCompanyName] = useState('');
  const [companyGst, setCompanyGst] = useState('');
  const [mealPlanChoice, setMealPlanChoice] = useState<'EP' | 'CP' | 'MAP' | 'AP'>('EP');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [applyGstBooking, setApplyGstBooking] = useState<boolean>(true);
  const [sourceBookingId, setSourceBookingId] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestMobile, setGuestMobile] = useState('');
  const [nightsCount, setNightsCount] = useState(1);
  const [adultsCount, setAdultsCount] = useState(2);
  const [advancePaid, setAdvancePaid] = useState(0);
  const [bkgSource, setBkgSource] = useState<BookingSource>('Walk-in');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [isPayHybrid, setIsPayHybrid] = useState(false);
  const [payHybridRows, setPayHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0));
  const [instantCheckInNow, setInstantCheckInNow] = useState(false);
  const [createDirtyOverride, setCreateDirtyOverride] = useState(false);
  const [createDirtyReason, setCreateDirtyReason] = useState('');

  // Seasonal Price Overrides (preserved existing feature)
  const hotelStorageKey = `pms_price_history_${rooms[0]?.hotelId || 'default'}`;
  const [priceOverrides, setPriceOverrides] = useState<PriceOverrideEntry[]>(() => {
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem(hotelStorageKey) : null;
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [phCategory, setPhCategory] = useState<string>(rooms[0]?.category || 'Standard');
  const [phFromDate, setPhFromDate] = useState<string>(() => formatDateStr(new Date()));
  const [phToDate, setPhToDate] = useState<string>(() => addDaysStr(formatDateStr(new Date()), 5));
  const [phRoomOnlyPrice, setPhRoomOnlyPrice] = useState<number>(2000);
  const [phCpPrice, setPhCpPrice] = useState<number>(2300);
  const [phMapPrice, setPhMapPrice] = useState<number>(2700);
  const [phLabel, setPhLabel] = useState<string>('Festival / Seasonal Rate');
  const [editingPhId, setEditingPhId] = useState<string | null>(null);

  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const todayColRef = useRef<HTMLTableCellElement | null>(null);

  const todayStr = useMemo(() => getTodayIst(), []);
  const canAuthoriseRoomOverride = useMemo(() => {
    const r = String(currentRole || '').trim().toLowerCase();
    return r === 'superadmin' || r === 'owner' || r === 'admin' || r === 'manager';
  }, [currentRole]);

  // Escape exits fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  // Synthesize standalone active checkins that aren't in `bookings` so zero stays are invisible on the timeline
  const unifiedBookings = useMemo<Booking[]>(() => {
    const list: Booking[] = [...bookings];
    checkins.forEach((c) => {
      const cGuest = String(c.guestName || '').trim().toLowerCase();
      const cRoom = String(c.roomNumber || '').trim();
      const cInDate = parseDdmmyyyyToYmd(c.checkInDate || todayStr);
      const alreadyLinked = list.some((b) => {
        if (
          b.id === c.id ||
          b.id === (c as any).bookingId ||
          (c as any).bookingNo === b.id ||
          (b as any).checkInId === c.id
        ) {
          return true;
        }
        const bGuest = String(b.guestName || '').trim().toLowerCase();
        const bInDate = parseDdmmyyyyToYmd(b.checkInDate || todayStr);
        const bRooms = extractBookingRooms(b);
        const matchRoom = bRooms.includes(cRoom) || String(b.roomNumber || '').trim() === cRoom;
        return (
          matchRoom &&
          bInDate === cInDate &&
          (bGuest === cGuest ||
            (bGuest.length > 2 && cGuest.startsWith(bGuest)) ||
            (cGuest.length > 2 && bGuest.startsWith(cGuest)))
        );
      });
      if (!alreadyLinked) {
        const isOut = Boolean(c.checkedOutDateTime || c.status === 'Checked Out');
        list.push({
          id: c.id,
          hotelId: c.hotelId,
          guestName: c.guestName || 'In-House Guest',
          mobile: c.mobile || '',
          email: c.emailAddress || (c as any).email || '',
          aadhaarNumber: c.aadhaarNumber || (c as any).idNumber || '',
          address: c.address || '',
          checkInDate: (c.checkInDate || todayStr).slice(0, 10),
          checkOutDate: (c.checkOutDate || addDaysStr((c.checkInDate || todayStr).slice(0, 10), 1)).slice(0, 10),
          nights: Math.max(
            1,
            diffDaysStr(
              (c.checkInDate || todayStr).slice(0, 10),
              (c.checkOutDate || addDaysStr((c.checkInDate || todayStr).slice(0, 10), 1)).slice(0, 10)
            )
          ),
          adults: (c as any).adults || c.numGuests || 2,
          children: (c as any).children || 0,
          roomNumber: c.roomNumber,
          roomType: (rooms.find((r) => r.number === c.roomNumber)?.category || 'Standard') as RoomCategory,
          advanceAmount: Number(c.advanceAmount) || 0,
          bookingAmount: Number(c.baseAmount || (c as any).roomAmount || c.totalAmount) || 0,
          paymentMethod: ((c as any).paymentMethod as PaymentMethod) || 'Cash',
          bookingSource: 'Walk-in',
          status: isOut ? ('CheckedOut' as any) : 'Confirmed',
          isCheckedIn: !isOut,
          isCompleted: isOut,
          bookedRooms: c.bookedRooms,
        });
      }
    });
    return list;
  }, [bookings, checkins, rooms, todayStr]);

  const isBookingCheckedOut = (b: Booking): boolean => {
    const st = String(b.status || '').toLowerCase().replace(/[\s_-]/g, '');
    if (b.isCompleted || (b as any).isCheckedOut || st === 'checkedout' || st === 'completed') return true;
    const linkedChk = checkins.find((c) => c.id === b.id || (c as any).bookingId === b.id);
    if (linkedChk && (linkedChk.checkedOutDateTime || linkedChk.status === 'Checked Out')) return true;
    return false;
  };

  const isBookingCheckedIn = (b: Booking): boolean => {
    if (isBookingCheckedOut(b)) return false;
    const st = String(b.status || '').toLowerCase().replace(/[\s_-]/g, '');
    if (b.isCheckedIn || st === 'checkedin') return true;
    const linkedChk = checkins.find((c) => c.id === b.id || (c as any).bookingId === b.id);
    if (linkedChk && !linkedChk.checkedOutDateTime && linkedChk.status === 'Active') return true;
    return false;
  };

  const isBookingCancelledOrNoShow = (b: Booking): boolean => {
    const st = String(b.status || '').toLowerCase().replace(/[\s_-]/g, '');
    return st === 'cancelled' || st === 'noshow';
  };

  // Unallocated Bookings & No-Show Bookings Lists
  const unallocatedBookings = useMemo(() => {
    return unifiedBookings.filter((b) => {
      if (isBookingCancelledOrNoShow(b) || isBookingCheckedOut(b)) return false;
      const assigned = extractBookingRooms(b);
      return assigned.length === 0;
    });
  }, [unifiedBookings, checkins]);

  const noShowBookings = useMemo(() => {
    return unifiedBookings.filter(
      (b) => String(b.status || '').toLowerCase().replace(/[\s_-]/g, '') === 'noshow'
    );
  }, [unifiedBookings]);

  const overdueBookings = useMemo(() => {
    return unifiedBookings.filter((b) => {
      if (isBookingCancelledOrNoShow(b) || isBookingCheckedOut(b) || isBookingCheckedIn(b)) return false;
      const inD = String(b.checkInDate || '').slice(0, 10);
      return Boolean(inD && inD < todayStr);
    });
  }, [unifiedBookings, checkins, todayStr]);

  // Categories & Filtered Rooms
  const uniqueCategories = useMemo(() => {
    const list: string[] = [];
    rooms.forEach((r) => {
      const c = String(r.category || 'Standard').trim();
      if (c && !list.includes(c)) list.push(c);
    });
    return list;
  }, [rooms]);

  const filteredRoomsByCat = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    const map = new Map<string, Room[]>();
    uniqueCategories.forEach((cat) => {
      if (categoryFilter !== 'ALL' && cat !== categoryFilter) return;
      const catRooms = rooms.filter((r) => {
        if (String(r.category || 'Standard').trim() !== cat) return false;
        if (!q) return true;
        return (
          r.number.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          String(r.floor || '').toLowerCase().includes(q)
        );
      });
      if (catRooms.length > 0) map.set(cat, catRooms);
    });
    return map;
  }, [rooms, uniqueCategories, categoryFilter, roomSearch]);

  // Month Dates Array (`1` .. `totalDaysInMonth`)
  const monthDates = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const count = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: count }, (_, idx) => {
      const dt = new Date(year, month, idx + 1);
      const iso = formatDateStr(dt);
      const dow = dt.getDay();
      return {
        date: dt,
        iso,
        dayNum: idx + 1,
        monthShort: MONTHS_SHORT[month],
        dayShort: DAYS_SHORT[dow],
        isWeekend: dow === 0 || dow === 6,
        isToday: iso === todayStr,
        isPast: iso < todayStr,
      };
    });
  }, [selectedDate, todayStr]);

  const scrollToTodayColumn = () => {
    setTimeout(() => {
      if (todayColRef.current && timelineScrollRef.current) {
        const container = timelineScrollRef.current;
        const cell = todayColRef.current;
        const targetScroll = Math.max(0, cell.offsetLeft - container.clientWidth / 2 + 120);
        container.scrollTo({ left: targetScroll, behavior: 'smooth' });
      }
    }, 60);
  };

  useEffect(() => {
    if (viewMode === 'monthly') {
      scrollToTodayColumn();
    }
  }, [viewMode]);

  const getEffectiveRateForCategoryOnDate = (cat: string, dateStr: string, defaultRate: number): number => {
    const matched = priceOverrides.find(
      (po) => po.category === cat && dateStr >= po.fromDate && dateStr <= po.toDate
    );
    return matched ? matched.roomOnlyPrice : defaultRate;
  };

  // Room Block check for a given room and [rangeStart, rangeEnd)
  const getRoomBlockOverlap = (room: Room, rangeStart: string, rangeEnd: string): string | null => {
    if (isRoomOutOfOrderState(room) && rangeStart <= todayStr && rangeEnd > todayStr) {
      return room.outOfOrderReason || `Room ${room.number} is marked ${room.status}`;
    }
    const blk = roomBlocks.find(
      (rb) =>
        (rb.roomNumber === room.number || rb.roomId === room.id) &&
        rangeStart <= rb.endDate &&
        rangeEnd > rb.startDate
    );
    return blk ? `${blk.reason} (${blk.startDate} → ${blk.endDate})` : null;
  };

  // Overlap check across [rangeStart, rangeEnd) against all active bookings (excluding optional `excludeBookingId`)
  const findOverlappingBooking = (
    roomNumber: string,
    rangeStart: string,
    rangeEnd: string,
    excludeBookingId?: string
  ): Booking | undefined => {
    const effEnd = rangeEnd > rangeStart ? rangeEnd : addDaysStr(rangeStart, 1);
    return unifiedBookings.find((b) => {
      if (excludeBookingId && b.id === excludeBookingId) return false;
      if (isBookingCancelledOrNoShow(b)) return false;
      if (isBookingCheckedOut(b)) return false;
      const bRooms = extractBookingRooms(b);
      if (!bRooms.includes(roomNumber)) return false;
      const bStart = String(b.checkInDate || '').slice(0, 10);
      if (!bStart) return false;
      const rawEnd = String(b.checkOutDate || '').slice(0, 10);
      const bEnd = rawEnd && rawEnd > bStart ? rawEnd : addDaysStr(bStart, 1);
      return rangeStart < bEnd && effEnd > bStart;
    });
  };

  // Is room occupied on night `dateStr` (for KPI & inventory counters, including historical checked-out stays for past dates!)
  const isRoomOccupiedOnNight = (room: Room, dateStr: string): boolean => {
    return unifiedBookings.some((b) => {
      if (isBookingCancelledOrNoShow(b)) return false;
      // If checked out early BEFORE `dateStr`, do not count future nights after early checkout
      if (isBookingCheckedOut(b) && dateStr >= todayStr) return false;
      const bRooms = extractBookingRooms(b);
      if (!bRooms.includes(room.number)) return false;
      const bStart = String(b.checkInDate || '').slice(0, 10);
      if (!bStart) return false;
      const rawEnd = String(b.checkOutDate || '').slice(0, 10);
      const bEnd = rawEnd && rawEnd > bStart ? rawEnd : addDaysStr(bStart, 1);
      return dateStr >= bStart && dateStr < bEnd;
    });
  };

  const isRoomBlockedOnNight = (room: Room, dateStr: string): boolean => {
    if (isRoomOutOfOrderState(room) && dateStr === todayStr) return true;
    return roomBlocks.some(
      (rb) =>
        (rb.roomNumber === room.number || rb.roomId === room.id) &&
        dateStr >= rb.startDate &&
        dateStr <= rb.endDate
    );
  };

  // Precompute Daily Availability & Occupancy Metrics across `monthDates`
  const dailySummaryByDate = useMemo(() => {
    const totalRoomsCount = rooms.length;
    const summary: Record<
      string,
      {
        occupied: number;
        blocked: number;
        available: number;
        occupancyPct: number;
        byCategoryAvailable: Record<string, number>;
      }
    > = {};

    monthDates.forEach((md) => {
      let occupied = 0;
      let blocked = 0;
      const byCategoryAvailable: Record<string, number> = {};
      uniqueCategories.forEach((c) => {
        byCategoryAvailable[c] = 0;
      });

      rooms.forEach((rm) => {
        const cat = String(rm.category || 'Standard').trim();
        const occ = isRoomOccupiedOnNight(rm, md.iso);
        const blk = !occ && isRoomBlockedOnNight(rm, md.iso);
        if (occ) {
          occupied += 1;
        } else if (blk) {
          blocked += 1;
        } else {
          byCategoryAvailable[cat] = (byCategoryAvailable[cat] || 0) + 1;
        }
      });

      const available = Math.max(0, totalRoomsCount - occupied - blocked);
      const occupancyPct = totalRoomsCount > 0 ? Math.round((occupied / totalRoomsCount) * 100) : 0;
      summary[md.iso] = { occupied, blocked, available, occupancyPct, byCategoryAvailable };
    });
    return summary;
  }, [rooms, monthDates, unifiedBookings, roomBlocks, uniqueCategories, checkins, todayStr]);

  // Precompute Continuous Booking Bars per Room for the visible Month `[monthStartIso, monthEndExclusiveIso)`
  const roomTimelineBars = useMemo<Map<string, TimelineBarItem[]>>(() => {
    const map = new Map<string, TimelineBarItem[]>();

    if (monthDates.length === 0) return map;
    const monthStartIso = monthDates[0].iso;
    const monthEndExclusiveIso = addDaysStr(monthDates[monthDates.length - 1].iso, 1);

    rooms.forEach((rm) => map.set(rm.number, []));

    unifiedBookings.forEach((b) => {
      if (isBookingCancelledOrNoShow(b)) return;
      const bRooms = extractBookingRooms(b);
      if (bRooms.length === 0) return;

      const bStart = String(b.checkInDate || '').slice(0, 10);
      if (!bStart) return;
      const rawEnd = String(b.checkOutDate || '').slice(0, 10);
      const bEnd = rawEnd && rawEnd > bStart ? rawEnd : addDaysStr(bStart, 1);

      if (bEnd <= monthStartIso || bStart >= monthEndExclusiveIso) return;

      const clampedStart = bStart < monthStartIso ? monthStartIso : bStart;
      const clampedEnd = bEnd > monthEndExclusiveIso ? monthEndExclusiveIso : bEnd;
      const startColIdx = monthDates.findIndex((d) => d.iso === clampedStart);
      if (startColIdx < 0) return;
      const spanCols = Math.max(1, diffDaysStr(clampedStart, clampedEnd));

      const checkedOut = isBookingCheckedOut(b);
      const checkedIn = isBookingCheckedIn(b);
      const barStatus: 'checked_in' | 'due_out' | 'confirmed' | 'checked_out' = checkedOut
        ? 'checked_out'
        : checkedIn && rawEnd === todayStr
        ? 'due_out'
        : checkedIn
        ? 'checked_in'
        : 'confirmed';

      bRooms.forEach((rn) => {
        const arr = map.get(rn);
        if (arr) {
          arr.push({
            booking: b,
            startColIdx,
            spanCols,
            startsBeforeMonth: bStart < monthStartIso,
            endsAfterMonth: bEnd > monthEndExclusiveIso,
            barStatus,
          });
        }
      });
    });

    return map;
  }, [rooms, unifiedBookings, monthDates, checkins, todayStr]);

  // Navigation Handlers

  return {
    selectedDate, viewMode, setSelectedDate, scrollToTodayColumn, uniqueCategories, collapsedCategories,
    setCollapsedCategories, setActiveBookingModal, setBookingModalMode, setEditGuestName,
    setEditGuestMobile, setEditRoomNumber, setEditCheckInDate, todayStr, setEditCheckOutDate,
    setEditRoomAmount, setEditAdvanceAmount, setEditNotes, setCheckInOverrideConfirmed,
    setCheckInOverrideReason, onOpenAdvanceBooking, setFrontDeskSubTab, setActiveTab,
    allowBackDatedCheckIn, getRoomBlockOverlap, findOverlappingBooking, getEffectiveRateForCategoryOnDate,
    guestName, guestMobile, nightsCount, targetDateStr, isUnallocatedCreate, targetRoomNumber, rooms,
    instantCheckInNow, canAuthoriseRoomOverride, createDirtyOverride, createDirtyReason, mealPlanChoice,
    targetRate, discountAmount, hotelSettings, applyGstBooking, unifiedBookings, bookings,
    bookingCustomerType, companyName, companyGst, sourceBookingId, loggedInUser, advancePaid, isPayHybrid,
    payHybridRows, payMethod, adultsCount, targetRoomType, bkgSource, onUpdateBookings, onUpdateCheckins,
    onUpdateRooms, onAddAuditLog, currentRole, setIsBookModalOpen, checkins, isBookingCheckedOut,
    isBookingCancelledOrNoShow, setDraggingBookingInfo, setDragHoverKey, dragHoverKey,
    draggingBookingInfo, isBookingCheckedIn, setRecalcRateOnDrop, setDropOverrideConfirmed,
    setDropOverrideReason, setPendingDrop, pendingDrop, dropOverrideConfirmed, dropOverrideReason,
    recalcRateOnDrop, autoMarkDirtyOnCheckout, activeBookingModal, editCheckInDate, editCheckOutDate,
    editRoomNumber, editGuestName, editGuestMobile, editRoomAmount, editAdvanceAmount, editNotes,
    checkInOverrideConfirmed, checkInOverrideReason, hubBookings, onOpenCheckInHub, onOpenCheckOutHub,
    onCancelOrNoShowHub, phCategory, phFromDate, phToDate, phRoomOnlyPrice, editingPhId, phCpPrice,
    phMapPrice, phLabel, priceOverrides, setPriceOverrides, hotelStorageKey, setEditingPhId, monthDates,
    isFullscreen, setShowUnallocatedModal, unallocatedBookings, setNoShowTab, noShowBookings,
    overdueBookings, setShowNoShowModal, setViewMode, setShowLegend, showLegend, roomSearch,
    setRoomSearch, categoryFilter, setCategoryFilter, setIsFullscreen, timelineScrollRef, todayColRef,
    filteredRoomsByCat, dailySummaryByDate, roomTimelineBars, isRoomBlockedOnNight, setPhCategory,
    setPhFromDate, setPhToDate, setPhRoomOnlyPrice, setPhCpPrice, setPhMapPrice, setPhLabel,
    showUnallocatedModal, allocatingBookingId, setAllocatingBookingId, showNoShowModal, noShowTab,
    bookingModalMode, onSelectHubBooking, isBookModalOpen, setIsUnallocatedCreate, setInstantCheckInNow,
    setTargetDateStr, setNightsCount, setTargetRoomNumber, setTargetRoomType, setTargetRate, setGuestName,
    setGuestMobile, setMealPlanChoice, setAdvancePaid, setBkgSource, setIsPayHybrid, setPayHybridRows,
    setPayMethod, setCreateDirtyOverride, setCreateDirtyReason,
  };
}
