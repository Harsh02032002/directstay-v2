import { useState } from 'react';
import { HybridSplitRow, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { Booking, GuestCheckIn, Room, Invoice, RoomStatus } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { TodayBookingsViewProps } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useTodayBookings({
  rooms,
  bookings = [],
  checkins = [],
  staff = [],
  invoices = [],
  posOrders = [],
  waterBottles = [],
  hotelSettings,
  onUpdateHotelSettings,
  onCheckIn,
  onCheckOut,
  onUpdateBookings,
  onUpdateCheckins,
  onUpdateRooms,
  onUpdateInvoices,
  onAddAuditLog,
  onMoveToDeletedFolder
}: TodayBookingsViewProps) {
  // PMS Master Controls
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [isConditionsModalOpen, setIsConditionsModalOpen] = useState(false);

  // Front Desk Dashboard Room Rack & Matrix Tabs (Requested by User)
  const [dashboardMainTab, setDashboardMainTab] = useState<'rack' | 'matrix'>('rack');
  const [rackStatusFilter, setRackStatusFilter] = useState<'All' | 'Available' | 'Occupied' | 'Booked' | 'Dirty' | 'Blocked'>('All');
  const [bookingScopeMode, setBookingScopeMode] = useState<'today' | 'all'>('today');

  const liveTodayStr = (() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  })();

  const yesterdayStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const currentMonthPrefix = liveTodayStr.substring(0, 7);

  // Full Date-Wise Filter (All, Today, Yesterday, Date, This Month, Range)
  const [dateFilterType, setDateFilterType] = useState<'All' | 'Today' | 'Yesterday' | 'Date' | 'This Month' | 'Range'>('Today');
  const [filterSingleDate, setFilterSingleDate] = useState<string>(liveTodayStr);
  const [filterStartDate, setFilterStartDate] = useState<string>(liveTodayStr);
  const [filterEndDate, setFilterEndDate] = useState<string>(liveTodayStr);

  const isBookingActiveTodayOnRack = (b: Booking, roomNum: string): boolean => {
    const matchesRoom =
      b.roomNumber === roomNum || (b.bookedRooms || []).some(br => br.roomNumber === roomNum);
    if (!matchesRoom) return false;
    const st = String(b.status || '').toLowerCase();
    if (b.status === 'Cancelled' || st === 'cancelled' || b.isCompleted || st === 'checkedout' || st === 'checked out') {
      return false;
    }
    if (b.isCheckedIn || b.status === 'Checked In') return true;
    const activeStatuses = ['Confirmed', 'Advance', 'In Process', 'Pending'];
    if (!activeStatuses.includes(b.status as string)) return false;
    // Future advance bookings (> today) must NOT mark the room Booked today!
    if (b.checkInDate && b.checkInDate > liveTodayStr) return false;
    if (b.checkOutDate && b.checkOutDate < liveTodayStr) return false;
    return true;
  };

  const getRoomOccupancyStatus = (room: Room): 'Available' | 'Occupied' | 'Booked' | 'Dirty' | 'Blocked' => {
    if (room.status === 'Dirty' || room.cleaningStatus === 'Dirty') return 'Dirty';
    if (room.status === 'Blocked' || room.status === 'Maintenance' || (room as any).status === 'Out of Service') return 'Blocked';
    const activeInHouse = checkins.find(
      c => !c.checkedOutDateTime && (c.roomNumber === room.number || (c.bookedRooms || []).some(br => br.roomNumber === room.number))
    );
    if (activeInHouse) return 'Occupied';
    const activeBooking = bookings.find(b => isBookingActiveTodayOnRack(b, room.number));
    if (activeBooking) {
      if (activeBooking.isCheckedIn || activeBooking.status === 'Checked In') return 'Occupied';
      return 'Booked';
    }
    if (room.status === 'Occupied') return 'Occupied';
    return 'Available';
  };

  const getRoomActiveBooking = (room: Room) => {
    return bookings.find(b => isBookingActiveTodayOnRack(b, room.number));
  };

  const handleCleanRoomUnit = (roomNumber: string) => {
    if (onUpdateRooms) {
      const updated = rooms.map(r => r.number === roomNumber ? { ...r, status: 'Available' as RoomStatus, cleaningStatus: 'Clean' as any } : r);
      onUpdateRooms(updated);
      showToast(`Room ${roomNumber} marked Clean & Available!`, 'success');
      if (onAddAuditLog) onAddAuditLog('Housekeeping Complete', `Room ${roomNumber} cleaned & released to Available.`);
    }
  };
  
  // Modals state
  const [selectedGuestDetails, setSelectedGuestDetails] = useState<GuestCheckIn | null>(null);
  const [selectedPrintBooking, setSelectedPrintBooking] = useState<Booking | null>(null);
  
  // Edit Booking Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedEditBooking, setSelectedEditBooking] = useState<Booking | null>(null);
  const [editForm, setEditForm] = useState({
    guestName: '',
    mobile: '',
    aadhaarNumber: '',
    address: '',
    roomNumber: '',
    roomType: '',
    checkInDate: '',
    checkOutDate: '',
    advanceAmount: 0,
    bookingAmount: 0, // Maps to rooms rate * nights
    bookingSource: 'Walk-in' as any,
    paymentMethod: 'Cash' as any,
    status: 'Confirmed' as any,
    email: '',
    adults: 1,
    children: 0,
    notes: '',
    transactionId: '',
    paymentStatus: 'Unpaid' as any
  });

  // Housekeeping room verification modal
  const [isVerifyingRoom, setIsVerifyingRoom] = useState(false);
  const [activeCheckoutBooking, setActiveCheckoutBooking] = useState<Booking | null>(null);

  // Housekeeping checklists
  const [verifierName, setVerifierName] = useState(() => 
    staff && staff.length > 0 
      ? `${staff[0].name} (${staff[0].designation})` 
      : 'Ram Kumar (Housekeeping Staff)'
  );
  const [roomChecked, setRoomChecked] = useState(false);
  const [noDamage, setNoDamage] = useState(false);
  const [minibarChecked, setMinibarChecked] = useState(false);
  const [waterBottlesVerified, setWaterBottlesVerified] = useState(false);
  const [laundryVerified, setLaundryVerified] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<'Approved' | 'Pending' | 'Issue Found'>('Approved');

  // --- IMPROVED WORKFLOW STATES ---
  // Express Check-In States
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const [selectedCheckInBooking, setSelectedCheckInBooking] = useState<Booking | null>(null);
  const [checkInForm, setCheckInForm] = useState({
    idType: 'Aadhaar',
    idNumber: '',
    address: '',
    city: 'Bhubaneswar',
    state: 'Odisha',
    nationality: 'Indian',
    country: 'India',
    companyName: '',
    gstNumber: ''
  });

  // Unified Checkout & Payment Settlement States
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [checkoutCheckIn, setCheckoutCheckIn] = useState<GuestCheckIn | null>(null);
  const [checkoutBooking, setCheckoutBooking] = useState<Booking | null>(null);

  // Extra charges form in Checkout Modal
  const [newChargeCategory, setNewChargeCategory] = useState<'Laundry' | 'Food' | 'Damage' | 'Late Checkout' | 'Other'>('Damage');
  const [newChargeDesc, setNewChargeDesc] = useState('');
  const [newChargeAmount, setNewChargeAmount] = useState<number>(0);

  // Room Damage / Tod-Phod Fine Confirmation Box State
  const [hasRoomDamageFine, setHasRoomDamageFine] = useState<boolean>(false);
  const [damageItemDesc, setDamageItemDesc] = useState<string>('');
  const [damageFineAmount, setDamageFineAmount] = useState<number>(0);

  // Settle payment form in Checkout Modal
  const [settleAmount, setSettleAmount] = useState<number>(0);
  const [settleMethod, setSettleMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank' | 'Hybrid'>('UPI');
  const [settleHybridRows, setSettleHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0, ['Cash', 'UPI', 'Card', 'Bank']));
  const [editHybridRows, setEditHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0, ['Cash', 'UPI', 'Card', 'Online']));
  const [settleNotes, setSettleNotes] = useState('');
  const [checkoutGstRate, setCheckoutGstRate] = useState<number>(
    hotelSettings?.isGstEnabled === false ? 0 : Number(hotelSettings?.defaultGstRate ?? 5)
  );

  // Manager Overwrite approval
  const [isManagerApproved, setIsManagerApproved] = useState(false);
  const [managerApprover, setManagerApprover] = useState('');
  const [managerNotes, setManagerNotes] = useState('');
  const [markAsDue, setMarkAsDue] = useState(false);

  // Final Automated Invoice Preview State
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);

  // Delete Booking State
  const [bookingToDelete, setBookingToDelete] = useState<Booking | null>(null);

  // Dedicated Quick Food Bill Modal State
  const [foodBillModalData, setFoodBillModalData] = useState<{
    room: Room;
    booking?: Booking;
    checkin?: GuestCheckIn;
  } | null>(null);
  const [foodBillItemDesc, setFoodBillItemDesc] = useState('');
  const [foodBillBaseAmount, setFoodBillBaseAmount] = useState<number>(0);
  const [foodBillDate, setFoodBillDate] = useState<string>(() => getTodayIst());
  const [foodBillTime, setFoodBillTime] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [foodBillApplyGst, setFoodBillApplyGst] = useState<boolean>(true);
  const [foodBillGstRate, setFoodBillGstRate] = useState<number>(5);

  // --- ROOM UPGRADE FEATURE STATES ---
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [selectedUpgradeBooking, setSelectedUpgradeBooking] = useState<Booking | null>(null);
  const [selectedUpgradeCheckIn, setSelectedUpgradeCheckIn] = useState<GuestCheckIn | null>(null);
  const [targetRoomNumber, setTargetRoomNumber] = useState<string>('');
  const [upgradeReason, setUpgradeReason] = useState<string>('Guest requested room upgrade / relocation');
  const [overrideUpgradeCharge, setOverrideUpgradeCharge] = useState<string>('');
  const [upgradeSuccessToast, setUpgradeSuccessToast] = useState<string | null>(null);

  const todayStr = getTodayIst(); // dynamic reference clock date

  // Helper helper helpers to identify statuses
  const isBookingCheckedOut = (b: Booking) => {
    if (b.status === 'Cancelled') return false;
    if ((b.status as string) === 'CheckedOut') return true;
    const checkin = checkins.find(c => c.id === b.id || (c.roomNumber === b.roomNumber && c.checkInDate === b.checkInDate));
    if (checkin && checkin.checkedOutDateTime) return true;
    return false;
  };

  const isBookingCheckedIn = (b: Booking) => {
    if (b.status === 'Cancelled') return false;
    if (isBookingCheckedOut(b)) return false;
    return !!b.isCheckedIn;
  };

  const isBookingAdvance = (b: Booking) => {
    if (b.status === 'Cancelled') return false;
    if (isBookingCheckedIn(b)) return false;
    if (isBookingCheckedOut(b)) return false;
    return true; // Confirmed, but not yet checked in
  };

  const getBookingStatusText = (b: Booking) => {
    if (b.status === 'Cancelled') return 'Cancelled';
    if (isBookingCheckedOut(b)) return 'Checked Out';
    if (isBookingCheckedIn(b)) return 'Checked In';
    return 'Advance Booking';
  };

  // Helper to calculate nights count
  const calcNights = (inDate: string, outDate: string) => {
    if (!inDate || !outDate) return 1;
    const d1 = new Date(inDate);
    const d2 = new Date(outDate);
    const diff = d2.getTime() - d1.getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return isNaN(days) || days <= 0 ? 1 : days;
  };

  // Helper to calculate total booking amount
  const getBookingAmountVal = (b: Booking): number => {
    // If there is an associated checkin, sum up totalAmount/finalAmount, otherwise use bookingAmount or standard roomRate * nights
    const checkin = checkins.find(c => c.id === b.id);
    if (checkin && (checkin.totalAmount !== undefined || (checkin as any).finalAmount !== undefined)) {
      return Number(checkin.totalAmount ?? (checkin as any).finalAmount ?? 0) || 0;
    }
    if (b.bookingAmount !== undefined && b.bookingAmount !== null && !Number.isNaN(Number(b.bookingAmount))) {
      return Number(b.bookingAmount) || 0;
    }

    const room = rooms.find(r => r.number === b.roomNumber);
    const rate = Number(room ? room.rate : 2500) || 2500;
    const nights = Math.max(1, Number(b.nights || 1) || 1);
    return rate * nights;
  };

  // Setup Edit Form on selecting a booking

  return {
    rooms, getBookingAmountVal, setSelectedEditBooking, setEditForm, todayStr, setIsEditModalOpen,
    selectedEditBooking, editForm, calcNights, onUpdateBookings, bookings, checkins, onUpdateCheckins,
    onUpdateRooms, setSelectedCheckInBooking, setCheckInForm, setIsCheckInModalOpen,
    selectedCheckInBooking, checkInForm, hotelSettings, onUpdateInvoices, onAddAuditLog,
    setCheckoutBooking, setCheckoutCheckIn, setRoomChecked, setNoDamage, setMinibarChecked,
    setWaterBottlesVerified, setLaundryVerified, setVerificationStatus, setHasRoomDamageFine,
    setDamageItemDesc, setDamageFineAmount, setSettleAmount, setSettleMethod, setSettleNotes,
    setCheckoutGstRate, setIsManagerApproved, setManagerApprover, setManagerNotes, setMarkAsDue,
    setIsCheckoutModalOpen, checkoutBooking, checkoutGstRate, posOrders, waterBottles, checkoutCheckIn,
    newChargeAmount, newChargeDesc, newChargeCategory, setNewChargeDesc, setNewChargeAmount,
    damageFineAmount, damageItemDesc, setFoodBillModalData, setFoodBillItemDesc, setFoodBillBaseAmount,
    setFoodBillDate, setFoodBillTime, setFoodBillApplyGst, setFoodBillGstRate, foodBillModalData,
    foodBillBaseAmount, foodBillApplyGst, foodBillGstRate, foodBillItemDesc, foodBillDate, foodBillTime,
    settleMethod, settleHybridRows, settleNotes, settleAmount, onCheckOut, markAsDue, invoices,
    setPreviewInvoice, previewInvoice, setBookingToDelete, bookingToDelete, onMoveToDeletedFolder,
    setSelectedUpgradeBooking, setSelectedUpgradeCheckIn, setTargetRoomNumber, setUpgradeReason,
    setOverrideUpgradeCharge, setIsUpgradeModalOpen, selectedUpgradeBooking, targetRoomNumber,
    selectedUpgradeCheckIn, overrideUpgradeCharge, verifierName, upgradeReason, setUpgradeSuccessToast,
    setSelectedGuestDetails, isBookingAdvance, liveTodayStr, searchQuery, dateFilterType, yesterdayStr,
    filterSingleDate, currentMonthPrefix, filterStartDate, filterEndDate, getBookingStatusText,
    statusFilter, categoryFilter, isBookingCheckedIn, isBookingCheckedOut, selectedPrintBooking,
    setDateFilterType, setFilterSingleDate, setFilterStartDate, setFilterEndDate, setStatusFilter,
    setDashboardMainTab, dashboardMainTab, getRoomOccupancyStatus, setRackStatusFilter, rackStatusFilter,
    getRoomActiveBooking, onCheckIn, handleCleanRoomUnit, setSearchQuery, setCategoryFilter,
    selectedGuestDetails, isEditModalOpen, setEditHybridRows, editHybridRows, isCheckInModalOpen,
    isCheckoutModalOpen, roomChecked, noDamage, hasRoomDamageFine, minibarChecked, waterBottlesVerified,
    laundryVerified, setVerifierName, staff, verificationStatus, setNewChargeCategory,
    setSettleHybridRows, isUpgradeModalOpen, upgradeSuccessToast, isConditionsModalOpen,
    onUpdateHotelSettings, setIsConditionsModalOpen,
  };
}
