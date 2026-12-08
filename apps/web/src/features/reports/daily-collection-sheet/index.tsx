import React, { useState, useMemo, useEffect } from 'react';
import {
  Room,
  Booking,
  GuestCheckIn,
  Invoice,
  Expense,
  HotelSettings,
  PosOrder,
  CashHandover,
  Staff,
  OwnerDirectorPayment,
  DailyClosingRecord,
  WaterBottleRecord,
  LaundryOrder,
  FoodAdvanceBooking,
} from '@directstay/shared/types/pms';
import DirtyRoomsPanel from '../../housekeeping/DirtyRoomsPanel';
import { showToast } from '@directstay/shared/lib/toast';
import {
  getTodayIst,
  formatDdmmyyyy,
  addDaysIst,
} from '@directstay/shared/dates/reportingDates';
import {
  computeAuthoritativeOpeningCash,
  computeDailyCollectionSheet,
  type DailyCollectionReportInput,
} from '@directstay/shared/billing/dailyCollectionEngine';
import {
  callAuthoritativeBillingApi,
  fetchAuthoritativeBillingApi,
  generateIdempotencyKey,
  hasAuthSessionToken,
  publishAuthoritativeStatePatch,
} from '../../../data/billingApi';
import { downloadDailyCollectionCsv, downloadDailyCollectionExcel } from './utils/exporters';
import { HeaderAndControls } from './components/HeaderAndControls';
import { KpiSummaryCards } from './components/KpiSummaryCards';
import { CollectionLedgerTable } from './components/CollectionLedgerTable';
import { CounterReconciliationBox } from './components/CounterReconciliationBox';

interface DailyCollectionSheetProps {
  rooms: Room[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  invoices: Invoice[];
  expenses: Expense[];
  posOrders?: PosOrder[];
  posAdvanceBookings?: FoodAdvanceBooking[];
  handovers?: CashHandover[];
  ownerPayments?: OwnerDirectorPayment[];
  dailyClosings?: DailyClosingRecord[];
  waterBottles?: WaterBottleRecord[];
  laundryOrders?: LaundryOrder[];
  staff?: Staff[];
  hotelSettings?: HotelSettings;
  externalFromDate?: string;
  externalToDate?: string;
  onEditCheckout?: (guest: GuestCheckIn) => void;
}

export {
  computeAuthoritativeOpeningCash,
  computeDailyCollectionSheet,
  type DailyCollectionReportInput,
};

const localTodayStr = () => getTodayIst();


export default function DailyCollectionSheet({
  rooms = [],
  bookings = [],
  checkins = [],
  invoices = [],
  expenses = [],
  posOrders = [],
  posAdvanceBookings = [],
  handovers = [],
  ownerPayments = [],
  dailyClosings = [],
  hotelSettings,
  externalFromDate,
  externalToDate,
  onEditCheckout
}: DailyCollectionSheetProps) {
  // Selected Report Date (YYYY-MM-DD) & Optional Date Range Mode
  const [dateMode, setDateMode] = useState<'single' | 'range'>(() =>
    externalFromDate && externalToDate && externalFromDate !== externalToDate ? 'range' : 'single'
  );
  const [selectedDate, setSelectedDate] = useState(() => {
    return externalToDate || externalFromDate || localTodayStr();
  });
  const [fromDate, setFromDate] = useState(() => externalFromDate || localTodayStr());
  const [toDate, setToDate] = useState(() => externalToDate || externalFromDate || localTodayStr());

  // Sync automatically whenever the parent ReportsView top date filter bar changes (Today Only / Yesterday / This Week / This Month / Custom Date Range)
  useEffect(() => {
    if (!externalFromDate && !externalToDate) return;
    const f = externalFromDate || externalToDate || localTodayStr();
    const t = externalToDate || externalFromDate || f;
    if (f === t) {
      setDateMode('single');
      setSelectedDate(f);
      setFromDate(f);
      setToDate(f);
    } else {
      setDateMode('range');
      setFromDate(f);
      setToDate(t);
      setSelectedDate(t);
    }
  }, [externalFromDate, externalToDate]);

  const activeFromDate = dateMode === 'range' ? (fromDate <= toDate ? fromDate : toDate) : selectedDate;
  const activeToDate = dateMode === 'range' ? (fromDate <= toDate ? toDate : fromDate) : selectedDate;

  const [searchTerm, setSearchTerm] = useState('');

  const hotelScopeId = String((hotelSettings as any)?.id || (hotelSettings as any)?.hotelId || 'default');

  // Counter Reconciliation States (persisted per hotel + date in localStorage, carried forward from last date)
  const closingCacheKey = `pms_daily_closing_cache_${hotelScopeId}_${activeToDate}`;
  const [openingBalance, setOpeningBalance] = useState<number>(0);
  const [manualOwnerHandover, setManualOwnerHandover] = useState<number | null>(null);
  const [customNote, setCustomNote] = useState<string>('');
  const [isEditingCounter, setIsEditingCounter] = useState(false);
  const [serverSheet, setServerSheet] = useState<any>(null);
  const [sheetStatus, setSheetStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Stable primitive fingerprint so background polling with unchanged arrays does not re-trigger layout-shifting refetches
  const dataFingerprint = `${invoices.length}:${checkins.length}:${bookings.length}:${expenses.length}:${dailyClosings.length}:${posOrders.length}:${posAdvanceBookings.length}:${handovers.length}:${ownerPayments.length}`;

  useEffect(() => {
    let cancelled = false;
    if (!hasAuthSessionToken()) {
      setServerSheet(null);
      setSheetStatus('error');
      setIsRefreshing(false);
      setSheetError('Authoritative collection requires an active session.');
      return;
    }
    setIsRefreshing(true);
    const hotelId = hotelScopeId !== 'default' ? hotelScopeId : undefined;
    const qs = new URLSearchParams({ date: activeToDate });
    if (dateMode === 'range') {
      qs.set('fromDate', activeFromDate);
      qs.set('toDate', activeToDate);
    }
    if (hotelId) qs.set('hotelId', String(hotelId));
    if (searchTerm.trim()) qs.set('search', searchTerm.trim());
    fetchAuthoritativeBillingApi<any>(`/api/reports/daily-collection?${qs.toString()}`)
      .then((res) => {
        if (cancelled) return;
        setServerSheet(res);
        setSheetStatus('ready');
        setIsRefreshing(false);
        setSheetError(null);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setServerSheet(null);
        setSheetStatus('error');
        setIsRefreshing(false);
        setSheetError(err?.message || 'Authoritative collection report failed.');
      });
    return () => {
      cancelled = true;
    };
  }, [dateMode, activeFromDate, activeToDate, searchTerm, hotelScopeId, dataFingerprint, reloadTick]);

  const authoritativeOpeningCash =
    serverSheet && sheetStatus !== 'error' && typeof serverSheet?.openingBalance === 'number'
      ? serverSheet.openingBalance
      : 0;

  useEffect(() => {
    setManualOwnerHandover(null);
    setCustomNote('');
    setOpeningBalance(authoritativeOpeningCash);
  }, [activeFromDate, activeToDate, authoritativeOpeningCash]);

  // Format date (or date range) as DD-MM-YYYY for display, print & exports
  const formattedDisplayDate = useMemo(() => {
    if (dateMode === 'range' && activeFromDate !== activeToDate) {
      return `${formatDdmmyyyy(activeFromDate)} to ${formatDdmmyyyy(activeToDate)}`;
    }
    return formatDdmmyyyy(activeToDate);
  }, [dateMode, activeFromDate, activeToDate]);

  // Navigate date (IST arithmetic)
  const handleShiftDate = (days: number) => {
    setSelectedDate((prev) => addDaysIst(prev, days));
  };

  // Every totals field the sheet renders must exist here: this object is used while the server sheet is loading or
  // failed (e.g. offline), and a missing field made `.toLocaleString()` throw and blank the whole page.
  const emptyTotals = {
    roomTariff: 0,
    totalFoodAmt: 0,
    taxableSubtotal: 0,
    extraPerson: 0,
    extraBed: 0,
    earlyCheckIn: 0,
    kitchenUpi: 0,
    kitchenDue: 0,
    cash: 0,
    upi: 0,
    icici: 0,
    grandTotal: 0,
    totalPayment: 0,
    balanceDue: 0,
    totalRoom: 0,
    food: 0,
    openingBalance: 0,
    gst: 0,
    waterBottle: 0,
    laundry: 0,
    anyOthers: 0,
    totalExtra: 0,
    kitchenCash: 0,
  };
  const {
    reportRows,
    dailyExpenses,
    totalExpenseAmt,
    autoOwnerHandover,
    totals,
  } =
    sheetStatus !== 'error' && serverSheet?.reportRows && serverSheet?.totals
      ? { ...serverSheet, totals: { ...emptyTotals, ...serverSheet.totals } }
      : {
          reportRows: [],
          dailyExpenses: [],
          totalExpenseAmt: 0,
          autoOwnerHandover: 0,
          totals: emptyTotals,
        };

  const ownerHandover = manualOwnerHandover !== null ? manualOwnerHandover : autoOwnerHandover;

  // Default expense note built from expenses list
  const defaultExpenseNote = useMemo(() => {
    if (dailyExpenses.length === 0) return 'NO DAILY CASH EXPENSES RECORDED';
    return dailyExpenses
      .map((e) => `${e.amount} - ${((e as any).title || e.description || e.category || 'EXPENSE').toUpperCase()}`)
      .join(', ');
  }, [dailyExpenses]);

  const activeExpenseNote = customNote || defaultExpenseNote;

  // Cash Counter Calculations matching the exact Excel format formula:
  // CASH COLLECTION TODAY = Total Cash Payment Column (Col 16)
  const totalCashCollected = totals.cash;
  const closingCounterSubtotal = openingBalance + totalCashCollected;
  const finalClosingBalance = closingCounterSubtotal - totalExpenseAmt - ownerHandover;

  // Auto-cache closing balance for selectedDate so the next date automatically carries it forward
  useEffect(() => {
    try {
      localStorage.setItem(
        closingCacheKey,
        JSON.stringify({
          openingBalance,
          closingBalance: finalClosingBalance,
          updatedAt: Date.now(),
        })
      );
    } catch {}
  }, [closingCacheKey, openingBalance, finalClosingBalance]);

  // Save counter balance to server (single-day mode only — never overwrite single-day closing with multi-day sum)
  const handleSaveCounterState = async () => {
    if (dateMode === 'range' && activeFromDate !== activeToDate) {
      showToast('Switch to Single Day view before saving a daily cash closing.', 'warning');
      return;
    }
    const hotelId = (hotelSettings as any)?.id || (hotelSettings as any)?.hotelId;
    try {
      const saved = await callAuthoritativeBillingApi<any>('/api/reports/daily-closing', {
        hotelId,
        date: selectedDate,
        openingCash: openingBalance,
        actualCash: finalClosingBalance,
        notes: activeExpenseNote,
        closedBy: 'Front Desk',
        idempotencyKey: generateIdempotencyKey('DC'),
      });
      if (Array.isArray(saved?.dailyClosings)) {
        publishAuthoritativeStatePatch({
          hotelId: saved.hotelId || hotelId,
          stateRevision: saved.stateRevision,
          dailyClosings: saved.dailyClosings,
          auditLogs: saved.auditLogs,
        });
      }
      setIsEditingCounter(false);
      setReloadTick((n) => n + 1);
      showToast(`Daily counter reconciliation saved for ${formattedDisplayDate}.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Could not save the authoritative daily closing.', 'error');
    }
  };

  const hotelName = hotelSettings?.name || 'Hotel Raj Residency';
  const ownerName = (hotelSettings as any)?.ownerName || 'Adarsh Sir';

  const exportPayload = {
    reportRows, totals, hotelName, formattedDisplayDate, selectedDate,
    openingBalance, closingCounterSubtotal, totalExpenseAmt, ownerHandover, finalClosingBalance, activeExpenseNote,
  };
  const handleDownloadExcel = () => downloadDailyCollectionExcel(exportPayload);
  const handleDownloadCsv = () => downloadDailyCollectionCsv(exportPayload);
  const handlePrint = () => { window.print(); };

  return (
    <div className="space-y-5">
      {sheetStatus === 'error' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 no-print">
          {sheetError || 'Authoritative collection totals are unavailable. Local totals are not shown.'}
        </div>
      )}
      {sheetStatus === 'loading' && !serverSheet && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs font-medium text-amber-900 no-print">
          Loading authoritative collection totals from the server...
        </div>
      )}
      <HeaderAndControls
        isRefreshing={isRefreshing}
        handlePrint={handlePrint}
        handleDownloadExcel={handleDownloadExcel}
        handleDownloadCsv={handleDownloadCsv}
        isEditingCounter={isEditingCounter}
        setIsEditingCounter={setIsEditingCounter}
        dateMode={dateMode}
        setDateMode={setDateMode}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        fromDate={fromDate}
        setFromDate={setFromDate}
        toDate={toDate}
        setToDate={setToDate}
        handleShiftDate={handleShiftDate}
        formattedDisplayDate={formattedDisplayDate}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        openingBalance={openingBalance}
        setOpeningBalance={setOpeningBalance}
        ownerHandover={ownerHandover}
        setManualOwnerHandover={setManualOwnerHandover}
        ownerName={ownerName}
        activeExpenseNote={activeExpenseNote}
        setCustomNote={setCustomNote}
        handleSaveCounterState={handleSaveCounterState}
      />
      <KpiSummaryCards
        totals={totals}
        reportRows={reportRows}
        totalCashCollected={totalCashCollected}
        openingBalance={openingBalance}
        finalClosingBalance={finalClosingBalance}
      />
      <div
        id="daily-collection-print-sheet"
        className="bg-white p-5 md:p-6 border border-[#E6D8B8] shadow-sm rounded-2xl space-y-5 print:border-0 print:p-0 print:shadow-none print:m-0"
      >
        <CollectionLedgerTable
          hotelName={hotelName}
          formattedDisplayDate={formattedDisplayDate}
          reportRows={reportRows}
          totals={totals}
          setSelectedDate={setSelectedDate}
          onEditCheckout={onEditCheckout}
        />
        <DirtyRoomsPanel rooms={rooms} checkins={checkins} className="mt-2" />
        <CounterReconciliationBox
          openingBalance={openingBalance}
          totalCashCollected={totalCashCollected}
          closingCounterSubtotal={closingCounterSubtotal}
          totalExpenseAmt={totalExpenseAmt}
          ownerName={ownerName}
          ownerHandover={ownerHandover}
          finalClosingBalance={finalClosingBalance}
          customNote={customNote}
          activeExpenseNote={activeExpenseNote}
        />
      </div>
      {/* -------------------- PRINT-ONLY CSS -------------------- */}
      <style>{`
        @media print {
          @page {
            size: landscape;
            margin: 6mm;
          }
          body {
            background: white !important;
            color: black !important;
            font-size: 10px !important;
          }
          .no-print, header, nav, aside {
            display: none !important;
          }
          #daily-collection-print-sheet {
            display: block !important;
            width: 100% !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          table {
            page-break-inside: auto;
            border-collapse: collapse !important;
          }
          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }
          th, td {
            border: 1px solid black !important;
            color: black !important;
          }
        }
      `}</style>
    </div>
  );
}
