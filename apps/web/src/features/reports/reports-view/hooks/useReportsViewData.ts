import { useState, useEffect } from 'react';
import { GuestCheckIn, PaymentRecord } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { isRoomDirty } from '../../../housekeeping/DirtyRoomsPanel';
import type { ReportsViewProps, ReportType } from '../types';
import { computeSecondaryReportMetrics } from '../utils/reportsCalculations';
import { exportReportsExcel } from '../utils/exportReportsExcel';

export function useReportsViewData({
  rooms,
  bookings,
  checkins,
  invoices,
  expenses,
  waterBottles = [],
  hotelSettings,
  posOrders = [],
  posItems = [],
  handovers = [],
  staff = [],
  currentSubTab,
  onSelectSubTab,
  onEditCheckout,
}: ReportsViewProps): any {
  const [reportType, setReportType] = useState<ReportType>(() => {
    if (currentSubTab === 'daily_cash') return 'cashReport';
    if (currentSubTab === 'night_audit') return 'nightAudit';
    if (currentSubTab === 'pending_dues') return 'pendingReport';
    if (currentSubTab === 'ota_payments') return 'otaReport';
    if (currentSubTab === 'gst_tax') return 'gstReport';
    if (currentSubTab === 'revenue_journal') return 'revenueReport';
    if (currentSubTab === 'police_sarai') return 'sarai';
    if (currentSubTab === 'water_logs') return 'waterLogs';
    return 'dailyCollectionSheet';
  });

  useEffect(() => {
    if (currentSubTab === 'daily_collection_sheet') {
      setReportType('dailyCollectionSheet');
    } else if (currentSubTab === 'daily_cash') {
      setReportType('cashReport');
    } else if (currentSubTab === 'night_audit') {
      setReportType('nightAudit');
    } else if (currentSubTab === 'pending_dues') {
      setReportType('pendingReport');
    } else if (currentSubTab === 'ota_payments') {
      setReportType('otaReport');
    } else if (currentSubTab === 'gst_tax') {
      setReportType('gstReport');
    } else if (currentSubTab === 'revenue_journal') {
      setReportType('revenueReport');
    } else if (currentSubTab === 'police_sarai') {
      setReportType('sarai');
    } else if (currentSubTab === 'water_logs') {
      setReportType('waterLogs');
    }
  }, [currentSubTab]);
  
  // helper function to notify exporting/downloading reports via DirectStay toast
  const triggerToast = (msg: string) => {
    showToast(msg, 'info');
  };
  
  // --- DYNAMIC SYSTEM REFERENCE TIME (IST Default: Today) ---
  const [refTodayDate, setRefTodayDate] = useState(() => getTodayIst());

  // --- FILTER RANGE PRESETS & STATES ---
  const [dateFilterPreset, setDateFilterPreset] = useState<'today' | 'yesterday' | 'thisWeek' | 'thisMonth' | 'custom'>('today');
  const [customStartDate, setCustomStartDate] = useState(() => getTodayIst());
  const [customEndDate, setCustomEndDate] = useState(() => getTodayIst());
  
  // Excluded dates within the active range (allows toggling individual dates)
  const [excludedDates, setExcludedDates] = useState<string[]>([]);
  
  // GST Tax Report Month (IST Current Month YYYY-MM)
  const [taxMonth, setTaxMonth] = useState(() => getTodayIst().substring(0, 7));

  // Search input inside ledger tables
  const [ledgerSearch, setLedgerSearch] = useState('');

  // Active guest selection for Pending Payment Reminders
  const [selectedPendingGuestId, setSelectedPendingGuestId] = useState<string>('');
  const [copiedReminderId, setCopiedReminderId] = useState<string | null>(null);

  // Night Audit Operational Workflow
  const [showNightAuditModal, setShowNightAuditModal] = useState(false);
  const [auditCountedCash, setAuditCountedCash] = useState<number | ''>('');
  const [auditRemarks, setAuditRemarks] = useState('');
  const [auditSuccessBanner, setAuditSuccessBanner] = useState<string | null>(null);

  // --- HELPERS FOR DATES (pure calendar arithmetic — immune to IST->UTC midnight rollback!) ---
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const shiftCalendarYmd = (dateStr: string, deltaDays: number): string => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || '').trim());
    if (!m) return dateStr;
    const utc = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
    return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
  };

  const yesterdayOf = (dateStr: string) => shiftCalendarYmd(dateStr, -1);

  const startOfWeekOf = (dateStr: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || '').trim());
    if (!m) return dateStr;
    const utc = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    const day = utc.getUTCDay();
    const diff = day === 0 ? -6 : 1 - day;
    return shiftCalendarYmd(dateStr, diff);
  };

  const endOfWeekOf = (dateStr: string) => shiftCalendarYmd(startOfWeekOf(dateStr), 6);

  const startOfMonthOf = (dateStr: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || '').trim());
    return m ? `${m[1]}-${m[2]}-01` : dateStr;
  };

  const endOfMonthOf = (dateStr: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || '').trim());
    if (!m) return dateStr;
    const lastDay = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
    return `${m[1]}-${m[2]}-${pad2(lastDay)}`;
  };

  const getDatesBetween = (startStr: string, endStr: string): string[] => {
    const dates: string[] = [];
    const ms = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(startStr || '').trim());
    const me = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(endStr || '').trim());
    if (!ms || !me) return [startStr];
    let cur = `${ms[1]}-${ms[2]}-${ms[3]}`;
    const end = `${me[1]}-${me[2]}-${me[3]}`;
    let limit = 0;
    while (cur <= end && limit < 3660) {
      dates.push(cur);
      cur = shiftCalendarYmd(cur, 1);
      limit++;
    }
    return dates;
  };

  // Compute boundaries of active range based on preset and reference date
  const computedRangeStart = 
    dateFilterPreset === 'today' ? refTodayDate :
    dateFilterPreset === 'yesterday' ? yesterdayOf(refTodayDate) :
    dateFilterPreset === 'thisWeek' ? startOfWeekOf(refTodayDate) :
    dateFilterPreset === 'thisMonth' ? startOfMonthOf(refTodayDate) :
    customStartDate;

  const computedRangeEnd = 
    dateFilterPreset === 'today' ? refTodayDate :
    dateFilterPreset === 'yesterday' ? yesterdayOf(refTodayDate) :
    dateFilterPreset === 'thisWeek' ? endOfWeekOf(refTodayDate) :
    dateFilterPreset === 'thisMonth' ? endOfMonthOf(refTodayDate) :
    customEndDate;

  const datesInRange = getDatesBetween(computedRangeStart, computedRangeEnd);
  
  // Selected/Active dates are those inside datesInRange that are NOT in excludedDates
  const selectedDates = datesInRange.filter(d => !excludedDates.includes(d));

  const toggleDateSelection = (dateStr: string) => {
    if (excludedDates.includes(dateStr)) {
      setExcludedDates(excludedDates.filter(d => d !== dateStr));
    } else {
      setExcludedDates([...excludedDates, dateStr]);
    }
  };

  const selectAllDates = () => {
    setExcludedDates([]);
  };

  const deselectAllDates = () => {
    setExcludedDates([...datesInRange]);
  };

  // Helper for nights count
  const calcNightsCount = (inDate: string, outDate: string) => {
    const d1 = new Date(inDate);
    const d2 = new Date(outDate);
    const diff = Math.abs(d2.getTime() - d1.getTime());
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return isNaN(days) || days <= 0 ? 1 : days;
  };

  // Extract all payments on a list of specific dates (YYYY-MM-DD)
  const getPaymentsForSelectedDates = (dates: string[]): { checkin: GuestCheckIn; payment: PaymentRecord }[] => {
    const list: { checkin: GuestCheckIn; payment: PaymentRecord }[] = [];
    checkins.forEach(c => {
      if (c.payments) {
        c.payments.forEach(p => {
          const pDate = p.dateTime.substring(0, 10);
          if (dates.includes(pDate)) {
            list.push({ checkin: c, payment: p });
          }
        });
      }
    });
    return list;
  };

  // --- REPORT AGGREGATIONS ---

  // --- REPORT A: DAILY CASH REPORT ---
  const INITIAL_DESK_VAULT = 0; // 100% real cash balance (zero hardcoded starting drawer balance)

  // Determine chronological earliest date selected to calculate cash opening balance before it
  const earliestSelectedDate = selectedDates.length > 0 ? [...selectedDates].sort()[0] : computedRangeStart;

  // 1. Sum cash collected BEFORE the earliest selected date
  let totalCashCollectedBefore = 0;
  checkins.forEach(c => {
    if (c.payments) {
      c.payments.forEach(p => {
        const pDate = p.dateTime.substring(0, 10);
        if (p.paymentMethod === 'Cash' && pDate < earliestSelectedDate) {
          totalCashCollectedBefore += p.amount;
        }
      });
    }
  });

  // 2. Sum cash expenses BEFORE the earliest selected date
  const totalCashExpensesBefore = expenses
    .filter(exp => exp.date < earliestSelectedDate && exp.description.toLowerCase().includes('cash'))
    .reduce((sum, exp) => sum + exp.amount, 0);

  // Computed starting cash opening balance
  const netCashOpeningBalance = INITIAL_DESK_VAULT + totalCashCollectedBefore - totalCashExpensesBefore;

  // Payments collected inside selected dates
  const selectedPayments = getPaymentsForSelectedDates(selectedDates);

  // Cash Collections inside range
  const cashPaymentsSelected = selectedPayments.filter(item => item.payment.paymentMethod === 'Cash');
  const totalCashCollectedSelected = cashPaymentsSelected.reduce((sum, item) => sum + item.payment.amount, 0);

  // UPI Collections inside range
  const upiPaymentsSelected = selectedPayments.filter(item => item.payment.paymentMethod === 'UPI');
  const totalUpiCollectedSelected = upiPaymentsSelected.reduce((sum, item) => sum + item.payment.amount, 0);

  // Card/Bank Collections inside range
  const otherOnlinePaymentsSelected = selectedPayments.filter(item => item.payment.paymentMethod === 'Card' || item.payment.paymentMethod === 'Bank');
  const totalOtherOnlineCollectedSelected = otherOnlinePaymentsSelected.reduce((sum, item) => sum + item.payment.amount, 0);

  // Cash Expenses inside range
  const cashExpensesSelected = expenses.filter(exp => selectedDates.includes(exp.date) && exp.description.toLowerCase().includes('cash'));
  const totalCashExpensesSelected = cashExpensesSelected.reduce((sum, exp) => sum + exp.amount, 0);

  // Expected cash in drawer at end of range
  const netCashInDrawer = netCashOpeningBalance + totalCashCollectedSelected - totalCashExpensesSelected;

  // Day-by-Day Cash Drawer Reconciliation Log
  const dayByDayCashLogs = [...selectedDates].sort().map(date => {
    // 1. Cash collected before this date
    let priorCashIn = 0;
    checkins.forEach(c => {
      if (c.payments) {
        c.payments.forEach(p => {
          const pDate = p.dateTime.substring(0, 10);
          if (p.paymentMethod === 'Cash' && pDate < date) {
            priorCashIn += p.amount;
          }
        });
      }
    });

    // 2. Cash expenses before this date
    const priorCashOut = expenses
      .filter(exp => exp.date < date && exp.description.toLowerCase().includes('cash'))
      .reduce((sum, exp) => sum + exp.amount, 0);

    const dayOpening = INITIAL_DESK_VAULT + priorCashIn - priorCashOut;

    // Today's collections and expenses
    const dayCashPayments = selectedPayments.filter(item => item.payment.paymentMethod === 'Cash' && item.payment.dateTime.startsWith(date));
    const dayInflow = dayCashPayments.reduce((sum, item) => sum + item.payment.amount, 0);

    const dayCashExpenses = expenses.filter(exp => exp.date === date && exp.description.toLowerCase().includes('cash'));
    const dayOutflow = dayCashExpenses.reduce((sum, exp) => sum + exp.amount, 0);

    const dayClosing = dayOpening + dayInflow - dayOutflow;

    return {
      date,
      opening: dayOpening,
      inflow: dayInflow,
      outflow: dayOutflow,
      closing: dayClosing,
      entriesCount: dayCashPayments.length
    };
  });


  // --- REPORT B: NIGHT AUDIT RECONCILIATION ---
  const checkedInSelected = checkins.filter(c => {
    const dtSub = c.dateTime ? String(c.dateTime).substring(0, 10) : '';
    const ciSub = c.checkInDate ? String(c.checkInDate).substring(0, 10) : '';
    return (dtSub && selectedDates.includes(dtSub)) || (ciSub && selectedDates.includes(ciSub));
  });
  const checkedOutSelected = checkins.filter(c => {
    if (!c.checkedOutDateTime) return false;
    const outDate = c.checkedOutDateTime.substring(0, 10);
    return selectedDates.includes(outDate);
  });
  
  const totalPaymentsSelected = selectedPayments.reduce((sum, item) => sum + item.payment.amount, 0);
  const totalOnlineCollectedSelected = totalUpiCollectedSelected + totalOtherOnlineCollectedSelected;

  const occupiedRoomsCount = rooms.filter(r => r.status === 'Occupied').length;
  const dirtyRoomsCount = rooms.filter(isRoomDirty).length;
  const availableRoomsCount = rooms.filter(r => r.status === 'Available').length;

  // Point 5: Night Audit Tariff & Food Price Deviation calculations (covers arrivals, departures & active stays overlapping selected dates)
  const nightAuditStays = checkins.filter(c => {
    const ci = String(c.checkInDate || '').slice(0, 10);
    const co = String((c.checkedOutDateTime || c.checkOutDate || ci)).slice(0, 10);
    const dt = String(c.dateTime || '').slice(0, 10);
    return selectedDates.some(d => d === ci || d === co || d === dt || (ci && co && d >= ci && d <= co));
  });

  const tariffDeviations = nightAuditStays
    .map(c => {
      const rm = rooms.find(r => r.number === c.roomNumber);
      const standardRate = Number(c.originalRate) > 0 ? Number(c.originalRate) : Number(rm?.rate || 0);
      const chargedRate = Number(c.roomRate || 0);
      const nightsCount = Math.max(
        1,
        Number(c.nights || c.stayNights) ||
          (c.checkInDate && c.checkOutDate
            ? Math.max(1, Math.round((new Date(c.checkOutDate).getTime() - new Date(c.checkInDate).getTime()) / 86400000))
            : 1)
      );
      const discountVal = Number(c.discount ?? c.discountAmount ?? 0);
      const perNightDiff = standardRate > 0 ? chargedRate - standardRate : 0; // negative = lower than fixed rack rate
      const stayTariffDiff = perNightDiff * nightsCount;
      const netVariance = stayTariffDiff - discountVal;
      return {
        id: c.id,
        date: String(c.checkInDate || c.dateTime || '').slice(0, 10),
        guestName: c.guestName,
        roomNumber: c.roomNumber,
        nights: nightsCount,
        standardRate,
        chargedRate,
        perNightDiff,
        stayTariffDiff,
        discountAmount: discountVal,
        netVariance,
        staffName: c.checkedInBy || c.overriddenBy || 'Reception',
      };
    })
    .filter(d => Math.abs(d.perNightDiff) >= 0.5 || d.discountAmount > 0);

  const totalTariffConcession = tariffDeviations.reduce(
    (sum, d) => sum + (d.stayTariffDiff < 0 ? Math.abs(d.stayTariffDiff) : 0) + d.discountAmount,
    0
  );
  const totalTariffUpsell = tariffDeviations.reduce(
    (sum, d) => sum + (d.stayTariffDiff > 0 ? d.stayTariffDiff : 0),
    0
  );

  const selectedPosOrders = posOrders.filter(
    o => o && o.status !== 'Cancelled' && o.date && selectedDates.includes(String(o.date).slice(0, 10))
  );
  const gstExcludedKotOrders = selectedPosOrders.filter(o => o.isWithoutGst === true);
  const foodDeviations = selectedPosOrders.flatMap(o => {
    return (o.items || []).map(it => {
      const catItem = posItems?.find(
        p => p.id === it.itemId || p.name.trim().toLowerCase() === String(it.itemName || '').trim().toLowerCase()
      );
      const menuPrice = it.menuPrice !== undefined ? Number(it.menuPrice) : Number(catItem?.price ?? it.price);
      const chargedPrice = Number(it.price || 0);
      const unitDiff = chargedPrice - menuPrice; // negative = discounted below menu price, positive = above menu price
      const lineDiff = unitDiff * Number(it.quantity || 1);
      return {
        orderNumber: o.orderNumber,
        date: o.date,
        guestLabel: o.roomNumber ? `Room ${o.roomNumber}${o.guestName ? ` (${o.guestName})` : ''}` : o.tableNo ? `Table ${o.tableNo}` : (o.guestName || 'Walk-in'),
        itemName: it.itemName,
        quantity: Number(it.quantity || 1),
        menuPrice,
        chargedPrice,
        unitDiff,
        lineDiff,
        isWithoutGst: Boolean(o.isWithoutGst),
      };
    }).filter(f => Math.abs(f.unitDiff) >= 0.5);
  });
  const totalFoodConcession = foodDeviations.reduce((s, f) => s + (f.lineDiff < 0 ? Math.abs(f.lineDiff) : 0), 0);


  // --- REPORT C: PENDING PAYMENTS REPORT (STRICTLY FILTERED BY SELECTED DATE-TO-DATE RANGE) ---
  // Active stayed guests with pending dues (not yet checked out) inside selected date range
  const activePendingGuests = checkins.filter(c => {
    const due = c.pendingAmount ?? (c.totalAmount - c.advanceAmount);
    const inDate = (c.checkInDate || '').substring(0, 10);
    const outDate = (c.checkOutDate || inDate).substring(0, 10);
    const overlapsRange = selectedDates.some(d => d >= inDate && d <= outDate) || selectedDates.includes(inDate);
    return due > 0 && !c.checkedOutDateTime && overlapsRange;
  });

  // Historical checked-out guests with pending dues inside selected date range
  const checkedOutPendingGuests = checkins.filter(c => {
    const due = c.pendingAmount ?? 0;
    if (!(due > 0 && !!c.checkedOutDateTime)) return false;
    const outDate = (c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate || '').substring(0, 10);
    const inDate = (c.checkInDate || '').substring(0, 10);
    return selectedDates.includes(outDate) || selectedDates.includes(inDate) || (outDate >= computedRangeStart && outDate <= computedRangeEnd);
  });

  const totalOutstandingActiveDues = activePendingGuests.reduce((sum, c) => {
    const due = c.pendingAmount ?? (c.totalAmount - c.advanceAmount);
    return sum + due;
  }, 0);

  const totalOutstandingHistoricalDues = checkedOutPendingGuests.reduce((sum, c) => sum + (c.pendingAmount ?? 0), 0);



  const {
    bookingSourcesList,
    otaSummary,
    maxOtaNetRevenue,
    gstInvoicesThisMonth,
    lodgingInvoices5,
    lodgingTaxableSum5,
    lodgingCGST5,
    lodgingSGST5,
    lodgingInvoices18,
    lodgingTaxableSum18,
    lodgingCGST18,
    lodgingSGST18,
    lodgingTaxableSum,
    totalLodgingCGST,
    totalLodgingSGST,
    foodTaxableSum,
    foodCGST,
    foodSGST,
    ancillaryTaxableSum,
    ancillaryCGST,
    ancillarySGST,
    totalGstInvoicesCollected,
    uniqueDatesInLedger,
    dailyRevenueLogs,
    waterBottlesSelected,
    totalWaterBottlesIssuedSelected,
  } = computeSecondaryReportMetrics({ bookings, checkins, invoices, expenses, waterBottles, dateFilterPreset, taxMonth, selectedDates });

  // --- EXCEL & PDF EXPORT UTILITIES ---
  const handleExportPDF = () => {
    window.print();
  };


  const handleExportExcel = () => {
    exportReportsExcel({ checkins, hotelSettings, reportType, taxMonth, computedRangeStart, computedRangeEnd, selectedDates, netCashOpeningBalance, cashPaymentsSelected, totalCashCollectedSelected, totalUpiCollectedSelected, totalOtherOnlineCollectedSelected, totalCashExpensesSelected, netCashInDrawer, dayByDayCashLogs, checkedInSelected, checkedOutSelected, totalPaymentsSelected, totalOnlineCollectedSelected, activePendingGuests, checkedOutPendingGuests, totalOutstandingActiveDues, totalOutstandingHistoricalDues, otaSummary, lodgingTaxableSum5, lodgingCGST5, lodgingSGST5, lodgingTaxableSum18, lodgingCGST18, lodgingSGST18, lodgingTaxableSum, totalLodgingCGST, totalLodgingSGST, foodTaxableSum, foodCGST, foodSGST, ancillaryTaxableSum, ancillaryCGST, ancillarySGST, totalGstInvoicesCollected, dailyRevenueLogs, waterBottlesSelected });
  };

  // Construct Polite WhatsApp Reminder Draft
  const getWhatsAppReminderText = (c: GuestCheckIn) => {
    const due = c.pendingAmount ?? (c.totalAmount - c.advanceAmount);
    return `Dear ${c.guestName},\n\nWarm greetings from DirectStay Grand Resort.\n\nWe hope you are enjoying your stay in Room ${c.roomNumber} (Stay: ${c.checkInDate} to ${c.checkOutDate}).\n\nThis is a friendly reminder that your guest ledger account currently holds an outstanding balance of *₹${due.toLocaleString()}*.\n\nWe kindly request you to stop by the front reception desk or settle this balance online at your earliest convenience.\n\nIf you have already processed this payment, please disregard this note.\n\nThank you for choosing DirectStay.\n\nSincerely,\nGuest Services Management\nDirectStay Grand Resort`;
  };

  const handleCopyReminder = (c: GuestCheckIn) => {
    const text = getWhatsAppReminderText(c);
    navigator.clipboard.writeText(text);
    setCopiedReminderId(c.id);
    setTimeout(() => setCopiedReminderId(null), 3000);
  };

  // Filter list of cash transactions by search string
  const filteredCashPayments = cashPaymentsSelected.filter(item => {
    const searchLower = ledgerSearch.toLowerCase();
    return (
      item.checkin.guestName.toLowerCase().includes(searchLower) ||
      item.checkin.roomNumber.toLowerCase().includes(searchLower) ||
      (item.payment.notes || '').toLowerCase().includes(searchLower) ||
      item.payment.paymentType.toLowerCase().includes(searchLower)
    );
  });

  return {
    rooms,
    bookings,
    checkins,
    invoices,
    expenses,
    waterBottles,
    hotelSettings,
    posOrders,
    posItems,
    handovers,
    staff,
    currentSubTab,
    onSelectSubTab,
    onEditCheckout,
    reportType,
    setReportType,
    triggerToast,
    refTodayDate,
    setRefTodayDate,
    dateFilterPreset,
    setDateFilterPreset,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
    excludedDates,
    setExcludedDates,
    taxMonth,
    setTaxMonth,
    ledgerSearch,
    setLedgerSearch,
    selectedPendingGuestId,
    setSelectedPendingGuestId,
    copiedReminderId,
    setCopiedReminderId,
    showNightAuditModal,
    setShowNightAuditModal,
    auditCountedCash,
    setAuditCountedCash,
    auditRemarks,
    setAuditRemarks,
    auditSuccessBanner,
    setAuditSuccessBanner,
    yesterdayOf,
    startOfWeekOf,
    endOfWeekOf,
    startOfMonthOf,
    endOfMonthOf,
    getDatesBetween,
    computedRangeStart,
    computedRangeEnd,
    datesInRange,
    selectedDates,
    toggleDateSelection,
    selectAllDates,
    deselectAllDates,
    calcNightsCount,
    getPaymentsForSelectedDates,
    INITIAL_DESK_VAULT,
    earliestSelectedDate,
    totalCashCollectedBefore,
    totalCashExpensesBefore,
    netCashOpeningBalance,
    selectedPayments,
    cashPaymentsSelected,
    totalCashCollectedSelected,
    upiPaymentsSelected,
    totalUpiCollectedSelected,
    otherOnlinePaymentsSelected,
    totalOtherOnlineCollectedSelected,
    cashExpensesSelected,
    totalCashExpensesSelected,
    netCashInDrawer,
    dayByDayCashLogs,
    checkedInSelected,
    checkedOutSelected,
    totalPaymentsSelected,
    totalOnlineCollectedSelected,
    occupiedRoomsCount,
    dirtyRoomsCount,
    availableRoomsCount,
    nightAuditStays,
    tariffDeviations,
    totalTariffConcession,
    totalTariffUpsell,
    selectedPosOrders,
    gstExcludedKotOrders,
    foodDeviations,
    totalFoodConcession,
    activePendingGuests,
    checkedOutPendingGuests,
    totalOutstandingActiveDues,
    totalOutstandingHistoricalDues,
    bookingSourcesList,
    otaSummary,
    maxOtaNetRevenue,
    gstInvoicesThisMonth,
    lodgingInvoices5,
    lodgingTaxableSum5,
    lodgingCGST5,
    lodgingSGST5,
    lodgingInvoices18,
    lodgingTaxableSum18,
    lodgingCGST18,
    lodgingSGST18,
    lodgingTaxableSum,
    totalLodgingCGST,
    totalLodgingSGST,
    foodTaxableSum,
    foodCGST,
    foodSGST,
    ancillaryTaxableSum,
    ancillaryCGST,
    ancillarySGST,
    totalGstInvoicesCollected,
    uniqueDatesInLedger,
    dailyRevenueLogs,
    waterBottlesSelected,
    totalWaterBottlesIssuedSelected,
    handleExportPDF,
    handleExportExcel,
    getWhatsAppReminderText,
    handleCopyReminder,
    filteredCashPayments,
  };
}
