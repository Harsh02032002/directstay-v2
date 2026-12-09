import React, { useState, useMemo } from 'react';
import { GuestCheckIn } from '@directstay/shared/types/pms';
import type { DashboardViewProps } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useDashboardState({
  rooms,
  bookings,
  checkins,
  invoices,
  expenses = [],
  staff = [],
  currentRole,
  loggedInUser,
  setActiveTab,
  setSelectedBookingForCheckin,
  setSelectedBookingForInvoice,
  waterBottles,
  onUpdateWaterBottles,
  onUpdateRooms,
  onUpdateCheckins,
  inventoryProducts = [],
  onUpdateInventoryProducts,
  inventoryStockMovements = [],
  onUpdateInventoryMovements,
  selectedHotelId,
  hotelName,
  onAddAuditLog
}: DashboardViewProps): any {
  const [chartTimeframe, setChartTimeframe] = useState<'week' | 'month'>('week');
  const [activeControlTab, setActiveControlTab] = useState<'water' | 'housekeeping'>('water');
  const [isSaraiModalOpen, setIsSaraiModalOpen] = useState(false);

  // AI Advisor Interactive states
  const [selectedAiType, setSelectedAiType] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [isAiDemoMode, setIsAiDemoMode] = useState(false);

  // Interactive local form states
  const [logRoom, setLogRoom] = useState('');
  const [logBottleCount, setLogBottleCount] = useState(2);
  const [logIsChargeable, setLogIsChargeable] = useState(false);
  const [logUnitPrice, setLogUnitPrice] = useState(30);
  const [hkRoom, setHkRoom] = useState('');
  const [hkStatus, setHkStatus] = useState<'Available' | 'Occupied' | 'Reserved' | 'Maintenance' | 'Dirty' | 'Blocked'>('Dirty');
  const [opsSuccess, setOpsSuccess] = useState('');

  const todayStr = getTodayIst(); // dynamic reference clock date
  const [saraiFromDate, setSaraiFromDate] = useState<string>(todayStr);
  const [saraiToDate, setSaraiToDate] = useState<string>(todayStr);

  // Active hotel subscription / 7-Day Free Trial info
  const activeHotelTrialInfo = React.useMemo(() => {
    try {
      const currentId = selectedHotelId || (typeof window !== 'undefined' && sessionStorage.getItem('pms_hotel_id')) || '';
      const raw = typeof window !== 'undefined' ? localStorage.getItem('pms_hotels') : null;
      if (!raw || !currentId) return null;
      const list = JSON.parse(raw);
      const found = Array.isArray(list) ? list.find((h: any) => h.id === currentId) : null;
      if (!found || found.plan !== 'Trial') return null;
      const expiryStr = found.subscriptionExpiryDate || todayStr;
      const startDateObj = new Date(expiryStr);
      startDateObj.setDate(startDateObj.getDate() - 7);
      const startStr = found.createdDate || startDateObj.toISOString().substring(0, 10);
      const diffMs = new Date(expiryStr + 'T23:59:59').getTime() - Date.now();
      const remainingDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      return {
        plan: found.plan,
        startStr,
        expiryStr,
        remainingDays,
        isExpired: diffMs < 0
      };
    } catch {
      return null;
    }
  }, [selectedHotelId, todayStr]);

  const saraiFilteredCheckins = checkins.filter(c => {
    const inDate = (c.checkInDate || '').substring(0, 10);
    const outDate = (c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate || inDate).substring(0, 10);
    return (inDate <= saraiToDate && outDate >= saraiFromDate) || (inDate >= saraiFromDate && inDate <= saraiToDate);
  });

  const handleExportSaraiCSV = () => {
    let csv = `${hotelName || 'DIRECTSTAY PMS'},FORM C / POLICE SARAI COMPLIANCE REGISTER\n`;
    csv += `Audit Period,${saraiFromDate} to ${saraiToDate}\n\n`;
    csv += `S.No,Room,Guest Name,Mobile,Additional Occupants,Nationality,ID Document,Permanent Address,Check-In Date,Check-Out Date,Vehicle No,Company\n`;
    saraiFilteredCheckins.forEach((c, idx) => {
      const companions = (c.secondaryGuests || []).map(sg => `${sg.fullName} (${sg.aadhaarNumber || sg.passportNumber || 'N/A'})`).join(' | ');
      const idDoc = `Aadhaar: ${c.aadhaarNumber || 'N/A'}${c.passportNumber ? ` / Passport: ${c.passportNumber}` : ''}`;
      const addr = `${c.address || ''} ${c.city || ''} ${c.state || ''}`.replace(/"/g, '""').trim();
      csv += `${idx + 1},"Rm ${c.roomNumber}","${(c.guestName || '').replace(/"/g, '""')}","${c.mobile || ''}","${companions.replace(/"/g, '""')}","${c.nationality || 'Indian'}","${idDoc}","${addr}","${c.checkInDate || ''}","${c.checkOutDate || ''}","${c.vehicleNumber || 'None'}","${(c.companyName || 'None').replace(/"/g, '""')}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Sarai_FormC_${saraiFromDate}_to_${saraiToDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // 1. STATS CALCULATIONS
  const totalRoomsCount = rooms.length;
  const occupiedRoomsCount = rooms.filter(r => r.status === 'Occupied').length;
  const availableRoomsCount = rooms.filter(r => r.status === 'Available').length;
  const dirtyRoomsCount = rooms.filter(r => r.status === 'Dirty').length;
  const blockedRoomsCount = rooms.filter(r => r.status === 'Blocked').length;
  const maintenanceRoomsCount = rooms.filter(r => r.status === 'Maintenance').length;
  const reservedRoomsCount = rooms.filter(r => r.status === 'Reserved').length;

  const occupancyRate = totalRoomsCount > 0 ? Math.round((occupiedRoomsCount / totalRoomsCount) * 100) : 0;

  // Expected checkins today
  const todayCheckinsCount = bookings.filter(b => b.checkInDate === todayStr && b.status === 'Confirmed' && !b.isCheckedIn).length;
  // Expected checkouts today
  const todayCheckoutsCount = bookings.filter(b => b.checkOutDate === todayStr && b.status === 'Confirmed' && b.isCheckedIn).length;
  // Upcoming bookings
  const advanceBookingsCount = bookings.filter(b => b.checkInDate > todayStr && b.status === 'Confirmed').length;

  // Total Guests In-House logic (Primary + Companion list lengths)
  const totalGuestsInHouse = bookings
    .filter(b => b.isCheckedIn && b.status === 'Confirmed')
    .reduce((sum, b) => {
      const record = checkins.find(c => c.id === b.id || c.roomNumber === b.roomNumber);
      const companionsCount = record?.secondaryGuests?.length || 0;
      return sum + 1 + companionsCount;
    }, 0);

  // Water bottle consumption
  const todayWaterBottlesConsumed = waterBottles
    .filter(wb => wb.date === todayStr)
    .reduce((sum, wb) => sum + wb.quantity, 0);

  const totalWaterBottlesConsumed = waterBottles.reduce((sum, wb) => sum + wb.quantity, 0);

  // Active (non-superseded, non-credit-note) invoices for revenue accounting
  const activeInvoices = useMemo(
    () =>
      (invoices || []).filter(
        inv =>
          !inv.isSuperseded &&
          !(inv as any).isCreditNote &&
          inv.invoiceType !== 'Credit Note' &&
          inv.invoiceStatus !== 'Superseded' &&
          inv.invoiceStatus !== 'Cancelled'
      ),
    [invoices]
  );

  // Revenue sums
  const todayRevenue = activeInvoices
    .filter(inv => inv.dateCreated === todayStr)
    .reduce((sum, inv) => sum + inv.finalAmount, 0) + 
    bookings.filter(b => b.checkInDate === todayStr).reduce((sum, b) => sum + b.advanceAmount, 0);

  const monthlyRevenue = activeInvoices.reduce((sum, inv) => sum + inv.finalAmount, 0);

  // Cash vs Online
  const cashCollection = checkins.reduce((sum, c) => sum + c.cashAmountPaid, 0) + 
    bookings.filter(b => b.paymentMethod === 'Cash').reduce((sum, b) => sum + b.advanceAmount, 0);

  const onlineCollection = checkins.reduce((sum, c) => sum + c.onlineAmountPaid, 0) + 
    bookings.filter(b => b.paymentMethod !== 'Cash').reduce((sum, b) => sum + b.advanceAmount, 0);

  // Pending payments — deduplicate stays covered by active invoices & use actual balance due (never double-count finalAmount + checkin.pendingAmount)
  const invoicedStayKeys = new Set<string>();
  const pendingFromInvoices = activeInvoices.reduce((sum, inv) => {
    if (inv.bookingId) invoicedStayKeys.add(String(inv.bookingId));
    if (inv.checkInId) invoicedStayKeys.add(String(inv.checkInId));
    if (inv.isPaid) return sum;
    const total = Number(inv.finalAmount ?? inv.totalAmount ?? 0) || 0;
    const paid = Number((inv as any).amountPaid ?? (inv as any).paidAmount ?? inv.advancePaid ?? 0) || 0;
    const due =
      inv.pendingAmount !== undefined && inv.pendingAmount !== null
        ? Math.max(0, Number(inv.pendingAmount) || 0)
        : Math.max(0, total - paid);
    return sum + due;
  }, 0);
  const pendingFromUninvoicedCheckins = checkins.reduce((sum, c) => {
    if (!c) return sum;
    if (c.checkedOutDateTime || String((c as any).status || '').toLowerCase().includes('checked out')) return sum;
    if (invoicedStayKeys.has(String(c.id)) || (c.bookingId && invoicedStayKeys.has(String(c.bookingId)))) return sum;
    return sum + Math.max(0, Number(c.pendingAmount) || 0);
  }, 0);
  const pendingPayments = Math.round((pendingFromInvoices + pendingFromUninvoicedCheckins) * 100) / 100;

  // Staff statistics calculation (excluding Hotel Admin accounts)
  const nonAdminStaff = (staff || []).filter(s => 
    s.department !== 'Admin' && 
    !s.designation?.toLowerCase().includes('admin') && 
    s.role !== 'Admin' &&
    s.role !== 'SuperAdmin'
  );

  const totalStaffCount = nonAdminStaff.length;
  const activeStaffCount = nonAdminStaff.filter(s => s.status === 'Active').length;
  const inactiveStaffCount = nonAdminStaff.filter(s => s.status === 'Inactive').length;

  const managersCount = nonAdminStaff.filter(s => {
    const dep = s.department;
    const des = (s.designation || '').toLowerCase();
    const role = (s.role || '').toLowerCase();
    return dep === 'Manager' || des.includes('manager') || role.includes('manager');
  }).length;

  const receptionistsCount = nonAdminStaff.filter(s => {
    const dep = s.department;
    const des = (s.designation || '').toLowerCase();
    const role = (s.role || '').toLowerCase();
    return dep === 'Reception' || des.includes('reception') || des.includes('front desk') || role.includes('reception');
  }).length;

  const housekeepingCount = nonAdminStaff.filter(s => {
    const dep = s.department;
    const des = (s.designation || '').toLowerCase();
    const role = (s.role || '').toLowerCase();
    return dep === 'Housekeeping' || des.includes('housekeep') || role.includes('housekeep');
  }).length;

  const cashiersCount = nonAdminStaff.filter(s => {
    const dep = s.department;
    const des = (s.designation || '').toLowerCase();
    const role = (s.role || '').toLowerCase();
    return dep === 'Accounts' || des.includes('cashier') || des.includes('account') || role.includes('cashier');
  }).length;

  const otherStaffCount = nonAdminStaff.filter(s => {
    const dep = s.department;
    const des = (s.designation || '').toLowerCase();
    const role = (s.role || '').toLowerCase();
    const isManager = dep === 'Manager' || des.includes('manager') || role.includes('manager');
    const isReception = dep === 'Reception' || des.includes('reception') || des.includes('front desk') || role.includes('reception');
    const isHK = dep === 'Housekeeping' || des.includes('housekeep') || role.includes('housekeep');
    const isCashier = dep === 'Accounts' || des.includes('cashier') || des.includes('account') || role.includes('cashier');
    return !isManager && !isReception && !isHK && !isCashier;
  }).length;

  // Helper to compute revenue dynamically
  const getRevenueForDate = (dateStr: string) => {
    const invAmt = activeInvoices
      .filter(inv => inv.dateCreated === dateStr)
      .reduce((sum, inv) => sum + inv.finalAmount, 0);
    const bookingAmt = bookings
      .filter(b => b.checkInDate === dateStr)
      .reduce((sum, b) => sum + b.advanceAmount, 0);
    return invAmt + bookingAmt;
  };

  const getRevenueForMonth = (monthPrefix: string) => {
    const invAmt = activeInvoices
      .filter(inv => inv.dateCreated && inv.dateCreated.startsWith(monthPrefix))
      .reduce((sum, inv) => sum + inv.finalAmount, 0);
    const bookingAmt = bookings
      .filter(b => b.checkInDate && b.checkInDate.startsWith(monthPrefix))
      .reduce((sum, b) => sum + b.advanceAmount, 0);
    return invAmt + bookingAmt;
  };

  // Chart configurations
  const dailyRevenueData = [
    { label: 'Mon 09', amount: getRevenueForDate('2026-06-09') },
    { label: 'Tue 10', amount: getRevenueForDate('2026-06-10') },
    { label: 'Wed 11', amount: getRevenueForDate('2026-06-11') },
    { label: 'Thu 12', amount: getRevenueForDate('2026-06-12') },
    { label: 'Fri 13', amount: getRevenueForDate('2026-06-13') },
    { label: 'Sat 14', amount: getRevenueForDate('2026-06-14') },
    { label: 'Sun 15 (Today)', amount: todayRevenue }
  ];

  const monthlyRevenueData = [
    { label: 'Mar 26', amount: getRevenueForMonth('2026-03') },
    { label: 'Apr 26', amount: getRevenueForMonth('2026-04') },
    { label: 'May 26', amount: getRevenueForMonth('2026-05') },
    { label: 'Jun 26 (Current)', amount: monthlyRevenue }
  ];

  const activeChartData = chartTimeframe === 'week' ? dailyRevenueData : monthlyRevenueData;
  const maxAmount = Math.max(...activeChartData.map(d => d.amount), 1000);

  // 2. FORM ACTIONS CALLBACKS
  const activeCheckins = checkins.filter(c => !c.checkedOutDateTime);
  const getActiveStayForRoom = (roomNo: string): GuestCheckIn | undefined => {
    if (!roomNo) return undefined;
    return activeCheckins.find(
      c =>
        String(c.roomNumber).trim() === String(roomNo).trim() ||
        (c.bookedRooms || []).some(br => String(br.roomNumber).trim() === String(roomNo).trim())
    );
  };
  const occupiedRoomsWithStay = rooms.filter(r => Boolean(getActiveStayForRoom(r.number)));
  const waterBottleInventoryProduct = inventoryProducts.find(
    p =>
      p.name.toLowerCase().includes('water bottle') ||
      p.name.toLowerCase().includes('mineral water') ||
      p.name.toLowerCase() === 'water' ||
      (p.sku && p.sku.toUpperCase().includes('WATER'))
  );

  return {
    rooms,
    bookings,
    checkins,
    invoices,
    expenses,
    staff,
    currentRole,
    loggedInUser,
    setActiveTab,
    setSelectedBookingForCheckin,
    setSelectedBookingForInvoice,
    waterBottles,
    onUpdateWaterBottles,
    onUpdateRooms,
    onUpdateCheckins,
    inventoryProducts,
    onUpdateInventoryProducts,
    inventoryStockMovements,
    onUpdateInventoryMovements,
    selectedHotelId,
    hotelName,
    onAddAuditLog,
    chartTimeframe,
    setChartTimeframe,
    activeControlTab,
    setActiveControlTab,
    isSaraiModalOpen,
    setIsSaraiModalOpen,
    selectedAiType,
    setSelectedAiType,
    aiLoading,
    setAiLoading,
    aiResult,
    setAiResult,
    isAiDemoMode,
    setIsAiDemoMode,
    logRoom,
    setLogRoom,
    logBottleCount,
    setLogBottleCount,
    logIsChargeable,
    setLogIsChargeable,
    logUnitPrice,
    setLogUnitPrice,
    hkRoom,
    setHkRoom,
    hkStatus,
    setHkStatus,
    opsSuccess,
    setOpsSuccess,
    todayStr,
    saraiFromDate,
    setSaraiFromDate,
    saraiToDate,
    setSaraiToDate,
    activeHotelTrialInfo,
    saraiFilteredCheckins,
    handleExportSaraiCSV,
    totalRoomsCount,
    occupiedRoomsCount,
    availableRoomsCount,
    dirtyRoomsCount,
    blockedRoomsCount,
    maintenanceRoomsCount,
    reservedRoomsCount,
    occupancyRate,
    todayCheckinsCount,
    todayCheckoutsCount,
    advanceBookingsCount,
    totalGuestsInHouse,
    todayWaterBottlesConsumed,
    totalWaterBottlesConsumed,
    activeInvoices,
    todayRevenue,
    monthlyRevenue,
    cashCollection,
    onlineCollection,
    invoicedStayKeys,
    pendingFromInvoices,
    pendingFromUninvoicedCheckins,
    pendingPayments,
    nonAdminStaff,
    totalStaffCount,
    activeStaffCount,
    inactiveStaffCount,
    managersCount,
    receptionistsCount,
    housekeepingCount,
    cashiersCount,
    otherStaffCount,
    getRevenueForDate,
    getRevenueForMonth,
    dailyRevenueData,
    monthlyRevenueData,
    activeChartData,
    maxAmount,
    activeCheckins,
    getActiveStayForRoom,
    occupiedRoomsWithStay,
    waterBottleInventoryProduct,
  };
}
