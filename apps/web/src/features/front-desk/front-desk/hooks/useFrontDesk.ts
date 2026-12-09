import React, { useState, useEffect } from 'react';
import { GuestDeleteModalTarget } from '../../../guests/GuestDeleteConfirmModal';
import { GuestCheckIn, LostAndFoundItem } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { FrontDeskViewProps } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useFrontDesk({
  currentSubTab,
  onSelectSubTab,
  rooms = [],
  bookings = [],
  checkins: rawCheckinsProp = [],
  invoices = [],
  expenses = [],
  staff = [],
  policies = [],
  waterBottles = [],
  posOrders = [],
  onUpdatePosOrders,
  posItems = [],
  auditLogs = [],
  roomVerifications = [],
  hotelSettings,
  currentRole,
  loggedInUser,
  selectedBookingForCheckin,
  setSelectedBookingForCheckin,
  selectedBookingForInvoice,
  setSelectedBookingForInvoice,
  onUpdateRooms,
  onUpdateBookings,
  onUpdateCheckins: rawOnUpdateCheckins,
  onUpdateInvoices,
  onUpdatePolicies,
  onUpdateHotelSettings,
  onAddAuditLog,
  onAddRoomVerification,
  onUpdateWaterBottles,
  inventoryProducts = [],
  onUpdateInventoryProducts,
  inventoryStockMovements = [],
  onUpdateInventoryMovements,
  selectedHotelId,
  deletedItems = [],
  onMoveToDeletedFolder,
  onRestoreDeletedItem,
  onPermanentDelete,
  travelAgents = [],
  agentCommissionPayments = [],
  onUpdateTravelAgents,
  onUpdateAgentCommissionPayments,
  lostAndFoundItems = [],
  onUpdateLostAndFoundItems,
  onCascadeDeleteGuest,
  onSettleNow,
}: FrontDeskViewProps) {
  const [deleteGuestTarget, setDeleteGuestTarget] = useState<GuestDeleteModalTarget | null>(null);
  const checkins: GuestCheckIn[] = React.useMemo(() => {
    const list = [...rawCheckinsProp];
    bookings.forEach(b => {
      const rawSt = String(b.status || '').toLowerCase();
      const isCheckedOut = Boolean(
        b.isCompleted || (b as any).isCheckedOut || rawSt === 'checked out' || rawSt === 'checkedout'
      );
      const isCheckedIn = Boolean(
        !isCheckedOut && b.status !== 'Cancelled' && (b.isCheckedIn || rawSt === 'checked in')
      );
      if (isCheckedIn) {
        const bNameNorm = String(b.guestName || (b as any).customerName || '').trim().toLowerCase();
        const exists = list.some(c => {
          if (c.id === b.id || (c as any).bookingId === b.id) return true;
          const cNameNorm = String(c.guestName || '').trim().toLowerCase();
          if (c.roomNumber === b.roomNumber && cNameNorm && cNameNorm === bNameNorm) {
            if (!c.checkedOutDateTime || !b.checkInDate || c.checkInDate === b.checkInDate) {
              return true;
            }
          }
          return false;
        });
        if (!exists) {
          const matchedRm = rooms.find(r => r.number === b.roomNumber);
          list.push({
            id: b.id,
            hotelId: b.hotelId,
            guestName: b.guestName || (b as any).customerName || 'Guest',
            mobile: b.mobile || '',
            emailAddress: b.email || '',
            address: b.address || '',
            idType: 'Aadhaar',
            idNumber: b.aadhaarNumber || '',
            roomNumber:
              b.roomNumber ||
              (Array.isArray((b as any).roomNumbers) ? (b as any).roomNumbers[0] : '') ||
              '101',
            roomType: b.roomType || matchedRm?.category || 'Standard',
            roomRate:
              matchedRm?.rate ||
              (b.bookingAmount && b.nights
                ? Math.round(b.bookingAmount / Math.max(1, b.nights))
                : 2000),
            checkInDate: b.checkInDate,
            arrivalTime: (b as any).checkInTime || '12:00 PM',
            checkOutDate: b.checkOutDate,
            departureTime: '11:00 AM',
            numGuests: (Number(b.adults) || 2) + (Number(b.children) || 0),
            adults: Number(b.adults) || 2,
            children: Number(b.children) || 0,
            advanceAmount: Number(b.advanceAmount ?? (b as any).amountPaid) || 0,
            paymentMethod: b.paymentMethod || (b as any).paymentMode || 'Cash',
            status: 'Active',
            hasExtraBed: b.hasExtraBed,
            extraBedCount: b.extraBedCount,
            extraBedRate: b.extraBedRate,
            bookedRooms: b.bookedRooms,
            isGroupCheckIn: b.isGroupCheckIn,
            groupBookingId: b.groupBookingId,
          } as unknown as GuestCheckIn);
        }
      }
    });
    return list;
  }, [rawCheckinsProp, bookings, rooms]);

  const onUpdateCheckins = (updated: GuestCheckIn[]) => {
    rawOnUpdateCheckins(updated);
  };

  // Local state for navigation sub-views inside Room Management, Reports, etc.
  const [roomSubView, setRoomSubView] = useState<'inventory' | 'calendar'>('inventory');
  const [reportSubView, setReportSubView] = useState<'operational' | 'daily'>('operational');
  const [preArrivalSearch, setPreArrivalSearch] = useState('');
  const [preArrivalDateFilter, setPreArrivalDateFilter] = useState<'all' | 'today'>('all');
  const [selfServiceFilterTab, setSelfServiceFilterTab] = useState<'self_service' | 'pending' | 'today' | 'all'>('self_service');
  const [viewingGuestIdDoc, setViewingGuestIdDoc] = useState<{
    guestName: string;
    roomNumber: string;
    bookingId: string;
    idType: string;
    idNumber: string;
    docUrl?: string;
  } | null>(null);
  const [prefillForReservation, setPrefillForReservation] = useState<{ roomNumber?: string; roomType?: string; checkInDate?: string; checkInTime?: string } | null>(null);
  
  // Quick Search state for In-House & Document archives
  const [inHouseSearch, setInHouseSearch] = useState('');
  const [docSearch, setDocSearch] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState('All');

  // Date-wise filtering for In-House & Check-Out (Default: Today in Asia/Kolkata)
  const todayStr = React.useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch {
      return getTodayIst();
    }
  }, []);

  const [inHouseDatePreset, setInHouseDatePreset] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'all' | 'custom'>('today');
  const [inHouseFromDate, setInHouseFromDate] = useState<string>(todayStr);
  const [inHouseToDate, setInHouseToDate] = useState<string>(todayStr);

  // Target in-house guest to inspect (Read-Only View) or edit directly on the Check-In Form
  const [checkInFormTargetGuest, setCheckInFormTargetGuest] = useState<GuestCheckIn | null>(null);
  const [checkInFormReadOnly, setCheckInFormReadOnly] = useState<boolean>(false);

  const handleOpenGuestOnCheckInForm = (guest: GuestCheckIn, readOnly: boolean) => {
    setSelectedBookingForCheckin(null);
    setCheckInFormTargetGuest(guest);
    setCheckInFormReadOnly(readOnly);
    onSelectSubTab('checkin');
  };

  useEffect(() => {
    if (currentSubTab !== 'checkin' && checkInFormTargetGuest) {
      setCheckInFormTargetGuest(null);
      setCheckInFormReadOnly(false);
    }
  }, [currentSubTab]);

  const applyInHouseDatePreset = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'all') => {
    setInHouseDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setInHouseFromDate('');
      setInHouseToDate('');
    } else if (preset === 'today') {
      setInHouseFromDate(todayStr);
      setInHouseToDate(todayStr);
    } else if (preset === 'yesterday') {
      const y = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
      setInHouseFromDate(y);
      setInHouseToDate(y);
    } else if (preset === 'this_week') {
      const w = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
      setInHouseFromDate(w);
      setInHouseToDate(todayStr);
    } else if (preset === 'this_month') {
      setInHouseFromDate(`${todayStr.slice(0, 7)}-01`);
      setInHouseToDate(todayStr);
    }
  };

  const matchesInHouseDate = (checkInDate?: string, checkOutDate?: string, isCheckedOut?: boolean): boolean => {
    if (inHouseDatePreset === 'all' && !inHouseFromDate && !inHouseToDate) return true;
    const ci = String(checkInDate || '').slice(0, 10);
    const rawCo = String(checkOutDate || '').slice(0, 10);
    // Active in-house guests who have NOT checked out yet are physically staying in the hotel today!
    // If their scheduled checkOutDate was in the past (overdue checkout / extended stay), their effective stay extends through today.
    const co = (!isCheckedOut && (!rawCo || rawCo < todayStr)) ? todayStr : (rawCo || todayStr);

    if (inHouseDatePreset === 'today') {
      // Any guest currently in-house who checked in on or before today (or currently active) is in-house today!
      if (!isCheckedOut) return true;
      return ci <= todayStr && co >= todayStr;
    }

    if (!ci && !co) return inHouseDatePreset === 'all';
    if (inHouseFromDate && inHouseToDate && ci && co) {
      return ci <= inHouseToDate && co >= inHouseFromDate;
    }
    if (inHouseFromDate && ci && ci < inHouseFromDate && co && co < inHouseFromDate) return false;
    if (inHouseToDate && ci && ci > inHouseToDate) return false;
    return true;
  };

  // Checkout Lost & Found quick-registration state
  const [coLfOpen, setCoLfOpen] = useState(false);
  const [coLfItemName, setCoLfItemName] = useState('');
  const [coLfCategory, setCoLfCategory] = useState('Electronics');
  const [coLfStorage, setCoLfStorage] = useState('Front Desk Safe');
  const [coLfNotes, setCoLfNotes] = useState('');

  const handleLogFoundItemAtCheckout = (guest: GuestCheckIn) => {
    if (!coLfItemName.trim()) {
      showToast('Enter the found item name first.', 'warning');
      return;
    }
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const newItem: LostAndFoundItem = {
      id: `LF-${Date.now()}`,
      hotelId: selectedHotelId || guest.hotelId || 'hotel-1',
      recordType: 'found',
      itemName: coLfItemName.trim(),
      category: coLfCategory,
      description: coLfNotes.trim(),
      roomNumber: String(guest.roomNumber || ''),
      bookingId: guest.bookingId || guest.id,
      checkInId: guest.id,
      source: 'Checkout',
      locationFound: `Room ${guest.roomNumber} (Found at Checkout)`,
      foundByStaff: loggedInUser || 'Front Desk',
      dateFound: todayIso,
      storageLocation: coLfStorage.trim() || 'Front Desk Safe',
      guestName: guest.guestName,
      guestMobile: guest.mobile,
      status: 'Found – Registered',
      createdAt: nowIso,
      updatedAt: nowIso,
      auditHistory: [
        {
          id: `AUD-${Date.now()}`,
          action: 'Found Item Registered at Checkout',
          toStatus: 'Found – Registered',
          performedBy: loggedInUser || 'Front Desk',
          dateTime: nowIso,
          notes: `Logged during checkout of ${guest.guestName} (Room ${guest.roomNumber})`,
        },
      ],
    };
    if (onUpdateLostAndFoundItems) {
      onUpdateLostAndFoundItems([newItem, ...lostAndFoundItems]);
    }
    onAddAuditLog(
      'Lost & Found (Checkout)',
      `Registered "${newItem.itemName}" (${newItem.category}) found in Room ${guest.roomNumber} during checkout of ${guest.guestName}.`
    );
    showToast(`Logged "${newItem.itemName}" in Central Lost & Found Register!`, 'success');
    setCoLfItemName('');
    setCoLfNotes('');
  };

  // Express Check-Out & Departure Settlement Desk Date Filter (Default: All active pending checkouts so future/open stays are never hidden)
  const [checkoutDatePreset, setCheckoutDatePreset] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'all' | 'custom'>('all');
  const [checkoutFromDate, setCheckoutFromDate] = useState<string>('');
  const [checkoutToDate, setCheckoutToDate] = useState<string>('');
  const [checkoutSearch, setCheckoutSearch] = useState<string>('');

  const normalizeDateIso = (raw?: string): string => {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
    if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    const parsed = new Date(s);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
  };

  const applyCheckoutDatePreset = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'all') => {
    setCheckoutDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setCheckoutFromDate('');
      setCheckoutToDate('');
    } else if (preset === 'today') {
      setCheckoutFromDate(todayStr);
      setCheckoutToDate(todayStr);
    } else if (preset === 'yesterday') {
      const y = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
      setCheckoutFromDate(y);
      setCheckoutToDate(y);
    } else if (preset === 'this_week') {
      const w = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
      const next7 = new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 10);
      setCheckoutFromDate(w);
      setCheckoutToDate(next7);
    } else if (preset === 'this_month') {
      setCheckoutFromDate(`${todayStr.slice(0, 7)}-01`);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
      setCheckoutToDate(endOfMonth);
    }
  };

  const matchesCheckoutDate = (checkOutDate?: string, checkInDate?: string): boolean => {
    if (checkoutDatePreset === 'all' && !checkoutFromDate && !checkoutToDate) return true;
    const co = normalizeDateIso(checkOutDate);
    if (!co) return checkoutDatePreset === 'all' || checkoutDatePreset === 'today';
    if (checkoutDatePreset === 'today') {
      // Include departures due today, overdue stays, and open stays
      return co <= todayStr;
    }
    if (checkoutFromDate && co < checkoutFromDate) return false;
    if (checkoutToDate && co > checkoutToDate) return false;
    return true;
  };

  // Guest Services Date Filter (Default: Today in Asia/Kolkata)
  const [guestServiceDatePreset, setGuestServiceDatePreset] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'all' | 'custom'>('today');
  const [guestServiceFromDate, setGuestServiceFromDate] = useState<string>(todayStr);
  const [guestServiceToDate, setGuestServiceToDate] = useState<string>(todayStr);
  const [guestServiceSearch, setGuestServiceSearch] = useState<string>('');

  const applyGuestServiceDatePreset = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'all') => {
    setGuestServiceDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setGuestServiceFromDate('');
      setGuestServiceToDate('');
    } else if (preset === 'today') {
      setGuestServiceFromDate(todayStr);
      setGuestServiceToDate(todayStr);
    } else if (preset === 'yesterday') {
      const y = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
      setGuestServiceFromDate(y);
      setGuestServiceToDate(y);
    } else if (preset === 'this_week') {
      const w = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
      setGuestServiceFromDate(w);
      setGuestServiceToDate(todayStr);
    } else if (preset === 'this_month') {
      setGuestServiceFromDate(`${todayStr.slice(0, 7)}-01`);
      setGuestServiceToDate(todayStr);
    }
  };

  const matchesGuestServiceDate = (dateTimeStr?: string): boolean => {
    if (guestServiceDatePreset === 'all' && !guestServiceFromDate && !guestServiceToDate) return true;
    const dStr = String(dateTimeStr || '').slice(0, 10);
    if (!dStr) return guestServiceDatePreset === 'all';
    if (guestServiceFromDate && dStr < guestServiceFromDate) return false;
    if (guestServiceToDate && dStr > guestServiceToDate) return false;
    return true;
  };
  
  // Selected item modals

  return {
    hotelSettings, bookings, onUpdateCheckins, checkins, rooms, invoices, posOrders, waterBottles,
    onUpdatePosOrders, loggedInUser, currentRole, selectedHotelId, setSelectedBookingForInvoice,
    onSelectSubTab, onUpdateRooms, onUpdateBookings, onUpdateInvoices, onAddAuditLog, rawCheckinsProp,
    currentSubTab, handleOpenGuestOnCheckInForm, inventoryProducts, onUpdateInventoryProducts,
    onUpdateInventoryMovements, inventoryStockMovements, onUpdateHotelSettings, onUpdateWaterBottles,
    setSelectedBookingForCheckin, inHouseSearch, matchesInHouseDate, checkoutSearch, matchesCheckoutDate,
    docSearch, docCategoryFilter, staff, onMoveToDeletedFolder, setPrefillForReservation, roomSubView,
    setRoomSubView, prefillForReservation, travelAgents, onUpdateTravelAgents, onCascadeDeleteGuest, onSettleNow,
    selfServiceFilterTab, preArrivalSearch, preArrivalDateFilter, setSelfServiceFilterTab,
    setPreArrivalSearch, setViewingGuestIdDoc, viewingGuestIdDoc, selectedBookingForCheckin,
    checkInFormTargetGuest, checkInFormReadOnly, setCheckInFormTargetGuest, setCheckInFormReadOnly,
    setInHouseSearch, applyInHouseDatePreset, inHouseDatePreset, inHouseFromDate, setInHouseDatePreset,
    setInHouseFromDate, inHouseToDate, setInHouseToDate, todayStr, setDeleteGuestTarget,
    applyCheckoutDatePreset, checkoutDatePreset, setCheckoutSearch, checkoutFromDate,
    setCheckoutDatePreset, setCheckoutFromDate, checkoutToDate, setCheckoutToDate,
    selectedBookingForInvoice, applyGuestServiceDatePreset, guestServiceDatePreset, guestServiceFromDate,
    setGuestServiceDatePreset, setGuestServiceFromDate, guestServiceToDate, setGuestServiceToDate,
    guestServiceSearch, setGuestServiceSearch, matchesGuestServiceDate, agentCommissionPayments,
    onUpdateAgentCommissionPayments, setDocCategoryFilter, setDocSearch, deletedItems,
    onRestoreDeletedItem, onPermanentDelete, setReportSubView, reportSubView, expenses, posItems,
    policies, onUpdatePolicies, onUpdateLostAndFoundItems, setCoLfOpen, coLfOpen, coLfItemName,
    setCoLfItemName, coLfCategory, setCoLfCategory, coLfStorage, setCoLfStorage,
    handleLogFoundItemAtCheckout, coLfNotes, setCoLfNotes, deleteGuestTarget,
  };
}
