import React, { useEffect, useMemo, useState } from 'react';
import { useHotelTaxSettings } from '../../../../shared/lib/taxSettings';
import { fetchAuthoritativeBillingApi } from '../../../../data/billingApi';
import { REPORTS_CATALOG, REPORT_VIEW_TITLES, readFavouriteIds, toggleFavouriteId, writeFavouriteIds } from '../../reportsCatalog';
import { getTodayIst, getPresetDateRange } from '@directstay/shared/dates/reportingDates';
import { normalizeDateStr, isDateInRange, isBookingInStayRange } from '../constants';
import type { ReportsModuleProps } from '../types';
import { exportReportsCsv } from '../utils/exportReportsCsv';

export function useReportsModuleData({
  activeSubTab,
  onSubTabChange,
  bookings: allBookings,
  invoices = [],
  otaChannels,
  waterLogs: allWaterLogs,
  tasks: allTasks = [],
  rooms = [],
  appCheckins = [],
  appBookings = [],
  appInvoices = [],
  appExpenses = [],
  appOwnerPayments = [],
  appHandovers = [],
  appDailyClosings = [],
  appWaterBottles = [],
  appLaundryOrders = [],
  appPosOrders = [],
  appPosItems = [],
  appPosAdvanceBookings = [],
  appRooms = [],
  appStaff = [],
  hotelSettings,
  hotelId,
  userKey,
  onNavigateModule,
  onOpenRecordPayment,
}: ReportsModuleProps): any {
  const [fromDate, setFromDate] = useState(() => getTodayIst());
  const [toDate, setToDate] = useState(() => getTodayIst());
  const [activeDatePreset, setActiveDatePreset] = useState<'today' | 'yesterday' | 'last7days' | 'thisMonth' | 'allTime' | 'custom'>('today');
  const [searchQuery, setSearchQuery] = useState('');

  // Favourite Reports (per property + user)
  const [favouriteIds, setFavouriteIds] = useState<string[]>(() => readFavouriteIds(hotelId, userKey));
  React.useEffect(() => {
    setFavouriteIds(readFavouriteIds(hotelId, userKey));
  }, [hotelId, userKey]);
  const handleToggleFavourite = (id: string) => {
    setFavouriteIds((prev) => {
      const next = toggleFavouriteId(prev, id);
      writeFavouriteIds(next, hotelId, userKey);
      return next;
    });
  };

  // Report-level search applies to every report's underlying records
  const bookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allBookings;
    return allBookings.filter(
      (b) =>
        String(b.customerName || '').toLowerCase().includes(q) ||
        String(b.bookingNo || '').toLowerCase().includes(q) ||
        String(b.mobile || '').includes(q) ||
        (b.roomNumbers || []).some((rn) => String(rn).toLowerCase().includes(q))
    );
  }, [allBookings, searchQuery]);
  const waterLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allWaterLogs;
    return allWaterLogs.filter(
      (w) =>
        String(w.roomNumber || '').toLowerCase().includes(q) ||
        String(w.guestName || '').toLowerCase().includes(q)
    );
  }, [allWaterLogs, searchQuery]);
  const tasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allTasks;
    return allTasks.filter(
      (t) =>
        String(t.roomName || '').toLowerCase().includes(q) ||
        String(t.assignedTo || '').toLowerCase().includes(q) ||
        String(t.description || '').toLowerCase().includes(q)
    );
  }, [allTasks, searchQuery]);

  const [taxSettings] = useHotelTaxSettings();
  const configuredRoomGst = +(taxSettings.roomCgst + taxSettings.roomSgst).toFixed(2);
  const isReportsLanding =
    !activeSubTab || activeSubTab === 'dashboard' || !REPORT_VIEW_TITLES[activeSubTab];
  const currentTab = isReportsLanding ? 'daily_sales' : activeSubTab;
  const currentReportEntry = REPORTS_CATALOG.find(
    (r) => r.target.type === 'report' && r.target.reportId === currentTab
  );

  // Dedicated Daily Sales Report State & Computations (as per Raghunath Sir's Video Reference)
  const [gstBillFilter, setGstBillFilter] = useState<'ALL' | 'WITH_GST' | 'WITHOUT_GST'>('ALL');
  const [cashBookModeFilter, setCashBookModeFilter] = useState<'Cash' | 'UPI' | 'Card' | 'All'>('Cash');

  // Night Audit Operational Workflow
  const [showNightAuditModal, setShowNightAuditModal] = useState(false);
  const [nightAuditDrawerCash, setNightAuditDrawerCash] = useState<number | ''>('');
  const [nightAuditRemarks, setNightAuditRemarks] = useState('');
  const [nightAuditSuccessBanner, setNightAuditSuccessBanner] = useState<string | null>(null);
  const [nightDrawer, setNightDrawer] = useState<any>(null);
  const [nightDrawerNote, setNightDrawerNote] = useState('');

  useEffect(() => {
    if (currentTab !== 'night_audit') return;
    let cancelled = false;
    const date = toDate || getTodayIst();
    const qs = new URLSearchParams({ date });
    if (hotelId) qs.set('hotelId', hotelId);
    setNightDrawerNote('Loading authoritative cash drawer.');
    fetchAuthoritativeBillingApi<any>(`/api/reports/daily-collection?${qs.toString()}`)
      .then((report) => {
        if (cancelled) return;
        setNightDrawer(report);
        setNightDrawerNote('');
      })
      .catch((err: any) => {
        if (cancelled) return;
        setNightDrawer(null);
        setNightDrawerNote(err?.message || 'Authoritative night-audit drawer failed to load.');
      });
    return () => {
      cancelled = true;
    };
  }, [currentTab, toDate, hotelId, appInvoices, appCheckins, appExpenses]);

  const dailySalesRecords = useMemo(() => {
    return bookings
      .filter((b) => {
        const bookingDate = normalizeDateStr(b.checkInDate || b.bookedOn);
        const matchesDate = (!fromDate || bookingDate >= fromDate) && (!toDate || bookingDate <= toDate);
        if (!matchesDate) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesQuery =
            b.customerName.toLowerCase().includes(q) ||
            b.bookingNo.toLowerCase().includes(q) ||
            b.mobile.includes(q) ||
            b.roomNumbers.some((rn) => rn.includes(q));
          if (!matchesQuery) return false;
        }
        return true;
      })
      .map((b, idx) => {
        const inv = invoices.find((i) => i.bookingId === b.id || (i as any).roomNumber === b.roomNumbers[0]);
        const gstAmt = inv ? Number((inv as any).taxAmount || 0) : Number((b as any).taxAmount || 0);
        const hasGst = gstAmt > 0;

        const bookingPayments = (b as any).paymentHistory || [];
        const cashPaid = bookingPayments
          .filter((p: any) => p.method === 'Cash')
          .reduce((sum: number, p: any) => sum + p.amount, 0);
        const onlinePaid = bookingPayments
          .filter((p: any) => p.method === 'UPI' || p.method === 'Bank Transfer' || p.method === 'Card')
          .reduce((sum: number, p: any) => sum + p.amount, 0);
        const otherPaid = bookingPayments
          .filter((p: any) => p.method !== 'Cash' && p.method !== 'UPI' && p.method !== 'Bank Transfer' && p.method !== 'Card')
          .reduce((sum: number, p: any) => sum + p.amount, 0);

        const totalAmount = inv ? Number(inv.grandTotal || b.totalPayable) : b.totalPayable;
        const itemsList = [
          ...(b.otherServices || []).map((s) => s.description),
          ...((b as any).extraCharges || []).map((e: any) => e.description),
        ].join(', ') || 'Room Stay';

        return {
          id: b.id,
          srNo: idx + 1,
          date: normalizeDateStr(b.checkInDate),
          customerName: b.customerName,
          roomNumbers: b.roomNumbers.join(', ') || 'Rm ' + ((b as any).roomType || '101'),
          mobile: b.mobile,
          email: b.email || '--',
          itemsList,
          cashPaid: cashPaid > 0 ? cashPaid : (b.amountPaid > 0 && (b as any).paymentMethod === 'Cash' ? b.amountPaid : 0),
          onlinePaid: onlinePaid > 0 ? onlinePaid : (b.amountPaid > 0 && (b as any).paymentMethod !== 'Cash' ? b.amountPaid : 0),
          otherPaid,
          gstAmount: gstAmt,
          hasGst,
          totalAmount,
          balanceDue: b.dueAmount,
          invoiceId: inv?.invoiceNumber || inv?.id || b.bookingNo,
        };
      })
      .filter((row) => {
        if (gstBillFilter === 'WITH_GST') return row.hasGst;
        if (gstBillFilter === 'WITHOUT_GST') return !row.hasGst;
        return true;
      });
  }, [bookings, invoices, fromDate, toDate, searchQuery, gstBillFilter]);

  const salesTotals = useMemo(() => {
    const totalTransactions = dailySalesRecords.length;
    const totalSales = dailySalesRecords.reduce((s, r) => s + r.totalAmount, 0);
    const totalCash = dailySalesRecords.reduce((s, r) => s + r.cashPaid, 0);
    const totalOnline = dailySalesRecords.reduce((s, r) => s + r.onlinePaid, 0);
    const totalOther = dailySalesRecords.reduce((s, r) => s + r.otherPaid, 0);
    const totalGst = dailySalesRecords.reduce((s, r) => s + r.gstAmount, 0);
    const totalDue = dailySalesRecords.reduce((s, r) => s + r.balanceDue, 0);

    const cashPct = totalSales > 0 ? Math.round((totalCash / totalSales) * 100) : 0;
    const onlinePct = totalSales > 0 ? Math.round((totalOnline / totalSales) * 100) : 0;
    const otherPct = totalSales > 0 ? Math.round((totalOther / totalSales) * 100) : 0;

    return { totalTransactions, totalSales, totalCash, totalOnline, totalOther, totalGst, totalDue, cashPct, onlinePct, otherPct };
  }, [dailySalesRecords]);

  // Quick Preset Handlers (IST-based)
  const handleSetToday = () => {
    const range = getPresetDateRange('today');
    setFromDate(range.from);
    setToDate(range.to);
    setActiveDatePreset('today');
  };
  const handleSetYesterday = () => {
    const range = getPresetDateRange('yesterday');
    setFromDate(range.from);
    setToDate(range.to);
    setActiveDatePreset('yesterday');
  };
  const handleSetLast7Days = () => {
    const range = getPresetDateRange('last7days');
    setFromDate(range.from);
    setToDate(range.to);
    setActiveDatePreset('last7days');
  };
  const handleSetThisWeek = () => {
    const range = getPresetDateRange('thisWeek');
    setFromDate(range.from);
    setToDate(range.to);
    setActiveDatePreset('custom');
  };
  const handleSetThisMonth = () => {
    const range = getPresetDateRange('thisMonth');
    setFromDate(range.from);
    setToDate(range.to);
    setActiveDatePreset('thisMonth');
  };
  const handleSetAllTime = () => {
    setFromDate('2020-01-01');
    setToDate('2030-12-31');
    setActiveDatePreset('allTime');
  };
  const handleResetToToday = () => {
    handleSetToday();
  };

  // 1. All Payments filtered strictly by receipt date
  const allPayments = bookings.flatMap((b) =>
    (b.payments || []).map((p) => ({
      ...p,
      bookingNo: b.bookingNo,
      customerName: b.customerName,
      roomNumbers: b.roomNumbers.join(', '),
    }))
  );
  const filteredPayments = allPayments.filter((p) => isDateInRange(p.date, fromDate, toDate));

  // 2. Bookings overlapping the selected date range
  const rangeBookings = bookings.filter((b) => isBookingInStayRange(b, fromDate, toDate));

  // 3. Advance Reservations: Confirmed upcoming bookings overlapping range
  const advanceBookings = bookings.filter(
    (b) => !b.isCheckedIn && b.status === 'Confirmed' && isBookingInStayRange(b, fromDate, toDate)
  );

  // 4. Expected Arrivals in range
  const expectedArrivals = bookings.filter(
    (b) =>
      !b.isCheckedIn &&
      b.status !== 'Cancelled' &&
      b.status !== 'No-Show' &&
      isDateInRange(b.checkInDate, fromDate, toDate)
  );

  // 5. Scheduled Departures in range
  const scheduledDepartures = bookings.filter(
    (b) => b.isCheckedIn && isDateInRange(b.checkOutDate, fromDate, toDate)
  );

  // 6. In-House Guests active in range
  const inhouseBookings = bookings.filter(
    (b) => b.isCheckedIn && !b.isCheckedOut && isBookingInStayRange(b, fromDate, toDate)
  );

  // 7. Completed Checkouts in range
  const checkedOutBookings = bookings.filter(
    (b) =>
      (b.isCheckedOut || b.status === 'Checked Out') &&
      (isDateInRange(b.checkOutDate, fromDate, toDate) || isDateInRange(b.checkOutTime, fromDate, toDate))
  );

  // 8. Cancellations & No-Shows in range
  const cancelledOrNoShow = bookings.filter(
    (b) =>
      (b.status === 'Cancelled' || b.status === 'No-Show') &&
      isBookingInStayRange(b, fromDate, toDate)
  );

  // 9. Advance Collections in range
  const advanceCollections = bookings.filter(
    (b) =>
      b.amountPaid > 0 &&
      (isDateInRange(b.bookedOn, fromDate, toDate) || isDateInRange(b.checkInDate, fromDate, toDate))
  );

  // 10. Outstanding Payments / Pending Dues (always include ALL active in-house & unsettled bookings with balance > 0)
  const pendingDuesBookings = bookings.filter(
    (b) =>
      b.dueAmount > 0 &&
      b.status !== 'Cancelled' &&
      b.status !== 'No-Show' &&
      (b.isCheckedIn || b.status === 'Checked In' || activeDatePreset === 'allTime' || isBookingInStayRange(b, fromDate, toDate))
  );

  // 11. Water Logs filtered by date
  const filteredWaterLogs = waterLogs.filter((w) => isDateInRange(w.date, fromDate, toDate));

  // 12. Pending Housekeeping tasks
  const pendingHousekeeping = tasks.filter((t) => t.status !== 'Completed');

  // Export current report respecting the date filter and columns

  const handleExportCurrentReport = () => {
    exportReportsCsv({ otaChannels, fromDate, toDate, taxSettings, configuredRoomGst, currentTab, dailySalesRecords, filteredPayments, rangeBookings, advanceBookings, expectedArrivals, scheduledDepartures, inhouseBookings, checkedOutBookings, cancelledOrNoShow, advanceCollections, pendingDuesBookings, filteredWaterLogs, pendingHousekeeping });
  };

  return {
    activeSubTab,
    onSubTabChange,
    allBookings,
    invoices,
    otaChannels,
    allWaterLogs,
    allTasks,
    rooms,
    appCheckins,
    appBookings,
    appInvoices,
    appExpenses,
    appOwnerPayments,
    appHandovers,
    appDailyClosings,
    appWaterBottles,
    appLaundryOrders,
    appPosOrders,
    appPosItems,
    appPosAdvanceBookings,
    appRooms,
    appStaff,
    hotelSettings,
    hotelId,
    userKey,
    onNavigateModule,
    onOpenRecordPayment,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    activeDatePreset,
    setActiveDatePreset,
    searchQuery,
    setSearchQuery,
    favouriteIds,
    setFavouriteIds,
    handleToggleFavourite,
    bookings,
    waterLogs,
    tasks,
    taxSettings,
    configuredRoomGst,
    isReportsLanding,
    currentTab,
    currentReportEntry,
    gstBillFilter,
    setGstBillFilter,
    cashBookModeFilter,
    setCashBookModeFilter,
    showNightAuditModal,
    setShowNightAuditModal,
    nightAuditDrawerCash,
    setNightAuditDrawerCash,
    nightAuditRemarks,
    setNightAuditRemarks,
    nightAuditSuccessBanner,
    setNightAuditSuccessBanner,
    nightDrawer,
    setNightDrawer,
    nightDrawerNote,
    setNightDrawerNote,
    dailySalesRecords,
    salesTotals,
    handleSetToday,
    handleSetYesterday,
    handleSetLast7Days,
    handleSetThisWeek,
    handleSetThisMonth,
    handleSetAllTime,
    handleResetToToday,
    allPayments,
    filteredPayments,
    rangeBookings,
    advanceBookings,
    expectedArrivals,
    scheduledDepartures,
    inhouseBookings,
    checkedOutBookings,
    cancelledOrNoShow,
    advanceCollections,
    pendingDuesBookings,
    filteredWaterLogs,
    pendingHousekeeping,
    handleExportCurrentReport,
  };
}
