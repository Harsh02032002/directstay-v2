/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useState } from 'react';
import { getTodayIst, getPresetDateRange, getIstDateParts } from '@directstay/shared/dates/reportingDates';
import { normalizePaymentDateYmd } from '@directstay/shared/billing/canonicalPayments';
import { CashBankAccountRecord, DailyClosingEntry, FinanceExpenseRecord, FinanceVoucherRecord, MiscellaneousIncomeRecord, OwnerPaymentRecord, PettyCashRecord, StaffReimbursementRecord, VendorBillRecord } from '@directstay/shared/types/hub';
import { fetchAuthoritativeBillingApi, hasAuthSessionToken, subscribeAuthoritativeStatePatch } from '../../../../data/billingApi';
import type { FinanceModuleProps } from '../types';

export function useFinanceModuleFiltersAndSync({
  activeSubTab,
  onSubTabChange,
  bookings = [],
  posOrders = [],
  laundryOrders = [],
  purchases = [],
  suppliers = [],
  invoices = [],
  otaSettlements = [],
  expenses,
  vouchers,
  accounts,
  pettyCash,
  ownerLedger,
  reimbursements,
  dailyClosings,
  vendorBills = [],
  miscIncome = [],
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onAddPettyCash,
  onDeletePettyCash,
  onAddVoucher,
  onAddAccount,
  onUpdateAccount,
  onAddOwnerPayment,
  onAddReimbursement,
  onUpdateReimbursementStatus,
  onAddDailyClosing,
  onAddVendorBill,
  onPayVendorBill,
  onAddMiscIncome,
  onTransferFunds,
  hotelId,
}: FinanceModuleProps): any {
  const todayStr = getTodayIst();

  // Normalize Sidebar sub-tab IDs to FinanceModule internal sub-tab IDs
  const effectiveSubTab =
    activeSubTab === 'transactions'
      ? 'income'
      : activeSubTab === 'accounts'
      ? 'cash_bank'
      : activeSubTab === 'vouchers'
      ? 'vouchers_payment'
      : activeSubTab === 'owner_ledger'
      ? 'owner_payments'
      : activeSubTab === 'gst_compliance'
      ? 'pl_reports'
      : activeSubTab || 'dashboard';

  // Global Date Filter across ALL Finance Hub Menus & Submenus (Defaults to Today's IST Date, with 1-click Today/Yesterday/Week/Month/All/Custom filters)
  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'all' | 'custom'>('today');
  const [fromDate, setFromDate] = useState<string>(todayStr);
  const [toDate, setToDate] = useState<string>(todayStr);
  const [daybookSearch, setDaybookSearch] = useState<string>('');
  const [daybookTypeFilter, setDaybookTypeFilter] = useState<'all' | 'in' | 'out'>('all');

  const normalizeFinanceDate = (val?: unknown): string => {
    if (!val) return '';
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{4}-\d{2}-\d{2}[T\s]/.test(s)) {
      if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
        const dt = new Date(s);
        if (!Number.isNaN(dt.getTime())) return getIstDateParts(dt).ymd;
      }
      return s.slice(0, 10);
    }
    if (/^\d{2}[/-]\d{2}[/-]\d{4}/.test(s)) {
      const [d, m, y] = s.slice(0, 10).split(/[/-]/);
      return `${y}-${m}-${d}`;
    }
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      return getIstDateParts(parsed).ymd;
    }
    return '';
  };

  const inSelectedRange = (rawDate?: unknown): boolean => {
    if (datePreset === 'all' && !fromDate && !toDate) return true;
    const d = normalizeFinanceDate(rawDate);
    if (!d) return false;
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  const applyDatePreset = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'all') => {
    setDatePreset(preset);
    if (preset === 'today') {
      const range = getPresetDateRange('today');
      setFromDate(range.from);
      setToDate(range.to);
    } else if (preset === 'yesterday') {
      const range = getPresetDateRange('yesterday');
      setFromDate(range.from);
      setToDate(range.to);
    } else if (preset === 'this_week') {
      const range = getPresetDateRange('thisWeek');
      setFromDate(range.from);
      setToDate(range.to);
    } else if (preset === 'this_month') {
      const range = getPresetDateRange('thisMonth');
      setFromDate(range.from);
      setToDate(range.to);
    } else if (preset === 'all') {
      setFromDate('');
      setToDate('');
    }
  };

  const [authHub, setAuthHub] = useState<any>(null);
  const [authHubStatus, setAuthHubStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [authHubError, setAuthHubError] = useState<string | null>(null);
  const [authReload, setAuthReload] = useState(0);
  const [pendingDuesModalOpen, setPendingDuesModalOpen] = useState(false);
  const [pendingDuesFilter, setPendingDuesFilter] = useState<'all' | 'in_house' | 'checked_out'>('all');
  const [pendingDuesSearch, setPendingDuesSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!hasAuthSessionToken()) {
      setAuthHub(null);
      setAuthHubStatus('error');
      setAuthHubError('Authoritative finance totals require an active session.');
      return;
    }
    const storedRole =
      typeof window !== 'undefined'
        ? window.sessionStorage.getItem('pms_role') || window.localStorage.getItem('pms_role') || ''
        : '';
    const storedHotelId =
      typeof window !== 'undefined'
        ? window.sessionStorage.getItem('pms_hotel_id') || window.localStorage.getItem('pms_hotel_id') || ''
        : '';
    if (!authHub) setAuthHubStatus('loading');
    const qs = new URLSearchParams();
    const hid =
      storedRole && storedRole !== 'SuperAdmin' && storedHotelId
        ? storedHotelId
        : hotelId || storedHotelId;
    if (hid) qs.set('hotelId', hid);
    if (fromDate) qs.set('fromDate', fromDate);
    if (toDate) qs.set('toDate', toDate);
    if (fromDate && fromDate === toDate) qs.set('date', fromDate);
    fetchAuthoritativeBillingApi<any>(`/api/finance/hub-summary?${qs.toString()}`)
      .then((data) => {
        if (cancelled) return;
        setAuthHub(data);
        setAuthHubStatus('ready');
        setAuthHubError(null);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setAuthHub(null);
        setAuthHubStatus('error');
        setAuthHubError(err?.message || 'Authoritative finance totals failed to load.');
      });
    return () => {
      cancelled = true;
    };
  }, [hotelId, fromDate, toDate, authReload]);

  // Automatically reload authoritative Finance Hub totals whenever a Check-In, Payment, Refund, Checkout, or Daily Closing commits
  useEffect(() => {
    return subscribeAuthoritativeStatePatch(() => {
      setAuthReload((c) => c + 1);
    });
  }, []);

  // Local synced state
  const [localExpenses, setLocalExpenses] = useState<FinanceExpenseRecord[]>(expenses);
  const [localPettyCash, setLocalPettyCash] = useState<PettyCashRecord[]>(pettyCash);
  const [localVouchers, setLocalVouchers] = useState<FinanceVoucherRecord[]>(vouchers);
  const [localAccounts, setLocalAccounts] = useState<CashBankAccountRecord[]>(accounts);
  const [localOwnerLedger, setLocalOwnerLedger] = useState<OwnerPaymentRecord[]>(ownerLedger);
  const [localReimbursements, setLocalReimbursements] = useState<StaffReimbursementRecord[]>(reimbursements);
  const [localDailyClosings, setLocalDailyClosings] = useState<DailyClosingEntry[]>(dailyClosings);
  const [localVendorBills, setLocalVendorBills] = useState<VendorBillRecord[]>(vendorBills);
  const [localMiscIncome, setLocalMiscIncome] = useState<MiscellaneousIncomeRecord[]>(miscIncome);

  useEffect(() => setLocalExpenses(expenses), [expenses]);
  useEffect(() => setLocalPettyCash(pettyCash), [pettyCash]);
  useEffect(() => setLocalVouchers(vouchers), [vouchers]);
  useEffect(() => setLocalAccounts(accounts), [accounts]);
  useEffect(() => setLocalOwnerLedger(ownerLedger), [ownerLedger]);
  useEffect(() => setLocalReimbursements(reimbursements), [reimbursements]);
  useEffect(() => setLocalDailyClosings(dailyClosings), [dailyClosings]);
  useEffect(() => setLocalVendorBills(vendorBills), [vendorBills]);
  useEffect(() => setLocalMiscIncome(miscIncome), [miscIncome]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  // ---------------------------------------------------------------------------
  // BASE CASH & BANK ACCOUNTS (Cleaned of any old dummy static balances)
  // ---------------------------------------------------------------------------
  const baseAccounts: CashBankAccountRecord[] = useMemo(() => {
    const cleaned = localAccounts.map((a) => {
      const isOldSeedCash =
        (a.id === 'acc-cash-drawer' || a.accountNumber === 'CASH-DRAWER-01') &&
        Number(a.openingBalance) === 10000;
      const isOldSeedBank =
        (a.id === 'acc-hdfc-current' || a.accountNumber === '50200088991122') &&
        Number(a.openingBalance) === 50000;
      if (isOldSeedCash || isOldSeedBank) {
        return { ...a, openingBalance: 0, currentBalance: 0 };
      }
      return a;
    });
    if (cleaned.length > 0) return cleaned;
    return [
      {
        id: 'acc-cash-drawer',
        accountName: 'Cash Counter (Reception Drawer)',
        accountType: 'Cash Drawer',
        bankName: 'Hotel Cash Ledger',
        accountNumber: 'CASH-COUNTER',
        accountReference: 'LIVE-CASH',
        openingBalance: 0,
        openingDate: todayStr,
        inflowTotal: 0,
        outflowTotal: 0,
        currentBalance: 0,
        lastReconciled: todayStr,
        status: 'Active',
      },
      {
        id: 'acc-bank-current',
        accountName: 'Bank Transfer Counter',
        accountType: 'Bank Account',
        bankName: 'Hotel Bank Ledger',
        accountNumber: 'BANK-COUNTER',
        accountReference: 'LIVE-BANK',
        openingBalance: 0,
        openingDate: todayStr,
        inflowTotal: 0,
        outflowTotal: 0,
        currentBalance: 0,
        lastReconciled: todayStr,
        status: 'Active',
      },
      {
        id: 'acc-upi-merchant',
        accountName: 'UPI Counter (QR & Digital)',
        accountType: 'UPI Merchant',
        bankName: 'Hotel UPI Ledger',
        accountNumber: 'UPI-COUNTER',
        accountReference: 'LIVE-UPI',
        openingBalance: 0,
        openingDate: todayStr,
        inflowTotal: 0,
        outflowTotal: 0,
        currentBalance: 0,
        lastReconciled: todayStr,
        status: 'Active',
      },
      {
        id: 'acc-card-pos',
        accountName: 'Card Counter (POS Terminal)',
        accountType: 'POS Card Terminal',
        bankName: 'Hotel Card Ledger',
        accountNumber: 'CARD-COUNTER',
        accountReference: 'LIVE-CARD',
        openingBalance: 0,
        openingDate: todayStr,
        inflowTotal: 0,
        outflowTotal: 0,
        currentBalance: 0,
        lastReconciled: todayStr,
        status: 'Active',
      },
    ];
  }, [localAccounts, todayStr]);

  // ===========================================================================
  // 1. LIVE REVENUE & INCOME DATA SOURCE INTEGRATION (NO DUPLICATES)
  // ===========================================================================
  // Normal hotel income flows automatically:
  // A. Front Desk: booking advance, room payment, checkout payment, additional charges, refunds
  // B. POS Restaurant: paid restaurant bills (not room folio)
  // C. Housekeeping: paid laundry services
  // D. OTA: settlements received
  // E. Miscellaneous: manual miscellaneous hotel income entries
  const allIncomeTransactions = useMemo(() => {
    const list: Array<{
      id: string;
      date: string;
      sourceModule: 'Front Desk' | 'POS Restaurant' | 'Laundry & Guest Services' | 'OTA Settlement' | 'Miscellaneous Income';
      refNo: string;
      partyName: string;
      category: string;
      paymentMode: string;
      amount: number;
      isRefund?: boolean;
      narration: string;
    }> = [];

    // A. Front Desk Booking Payments & Authorized Refunds
    const bookingPaymentRefNos = new Set<string>();
    bookings.forEach((b) => {
      const rawBkgNo = String(b.bookingNo || b.id || '');
      const formattedBkgNo = rawBkgNo.startsWith('#') ? rawBkgNo : `#${rawBkgNo}`;
      const fallbackDate = (b.bookedOn || b.checkInDate || todayStr).slice(0, 10);

      // 1. Installment / Checkin / Checkout Payments
      if (Array.isArray(b.payments) && b.payments.length > 0) {
        b.payments.forEach((p) => {
          const amt = Number(p.amount) || 0;
          if (amt !== 0) {
            if (p.transactionId) bookingPaymentRefNos.add(p.transactionId);
            const effectivePayDate =
              normalizePaymentDateYmd(p.date || (p as any).dateTime || fallbackDate) || fallbackDate;
            list.push({
              id: p.id || `PAY-${b.id}-${p.transactionId || Math.random().toString(36).slice(2, 6)}`,
              date: effectivePayDate,
              sourceModule: 'Front Desk',
              refNo: p.transactionId || formattedBkgNo,
              partyName: `${b.customerName} (${b.roomNumbers.length > 0 ? `Rm ${b.roomNumbers.join(', ')}` : b.roomCategorySummary || 'Room'})`,
              category: p.notes || (amt < 0 ? 'Guest Refund' : 'Room Booking / Stay Settlement'),
              paymentMode: p.paymentMethod || 'UPI',
              amount: amt,
              isRefund: amt < 0,
              narration: `Booking ${formattedBkgNo} • ${b.status} (${b.source || 'Direct'})`,
            });
          }
        });
      } else if ((Number(b.amountPaid) || 0) > 0) {
        list.push({
          id: `BKG-PAY-${b.id}`,
          date: fallbackDate,
          sourceModule: 'Front Desk',
          refNo: formattedBkgNo,
          partyName: `${b.customerName} (${b.roomNumbers.length > 0 ? `Rm ${b.roomNumbers.join(', ')}` : 'Room'})`,
          category: 'Room Advance / Stay Payment',
          paymentMode: (b.payments?.[0]?.paymentMethod as any) || 'UPI',
          amount: Number(b.amountPaid) || 0,
          narration: `Booking ${formattedBkgNo} • ${b.status} (${b.source || 'Direct'})`,
        });
      }

      // Explicit refund recorded on booking
      if (Number(b.refundAmount || 0) > 0 && (!b.payments || !b.payments.some((p) => Number(p.amount) < 0))) {
        list.push({
          id: `BKG-REF-${b.id}`,
          date: (b.checkOutDate || b.bookedOn || todayStr).slice(0, 10),
          sourceModule: 'Front Desk',
          refNo: `REF-${rawBkgNo.replace(/^#/, '')}`,
          partyName: `${b.customerName} (${b.roomNumbers.join(', ')})`,
          category: `Cancellation Refund: ${b.cancellationReason || 'Authorized guest refund'}`,
          paymentMode: 'UPI',
          amount: -Number(b.refundAmount),
          isRefund: true,
          narration: `Booking ${formattedBkgNo} Cancellation Refund`,
        });
      }
    });

    // B. POS Restaurant Paid Orders (exclude 'Room Charge' / Room Folio and cancelled/voided/held orders!)
    posOrders.forEach((po) => {
      const rawPo = po as any;
      const poStatus = String(rawPo.status || '').toLowerCase();
      const kotStatus = String(rawPo.kotStatus || '').toLowerCase();
      if (
        poStatus === 'cancelled' ||
        poStatus === 'voided' ||
        poStatus === 'held' ||
        kotStatus === 'cancelled' ||
        Boolean(rawPo.voidedAt) ||
        Boolean(rawPo.isHeld) ||
        rawPo.postToRoomBill === true
      ) {
        return;
      }
      if (
        po.paymentStatus === 'Paid' &&
        po.paymentMethod !== 'Room Charge' &&
        (Number(po.grandTotal) || 0) > 0
      ) {
        list.push({
          id: po.id,
          date:
            normalizePaymentDateYmd(po.dateTime || (po as any).date || (po as any).createdAt || todayStr) ||
            todayStr,
          sourceModule: 'POS Restaurant',
          refNo: po.orderNumber,
          partyName: po.customerName || (po.roomNumber ? `Room ${po.roomNumber}` : 'Walk-In Diner'),
          category: `F&B ${po.orderType || 'Dining'}`,
          paymentMode: po.paymentMethod || 'Cash',
          amount: Number(po.grandTotal) || 0,
          narration: po.items.map((i) => `${i.qty}x ${i.name}`).join(', '),
        });
      }
    });

    // C. Housekeeping & Laundry Paid Orders (exclude Billed to Room)
    laundryOrders.forEach((lo) => {
      if (lo.paymentStatus === 'Paid' && (Number(lo.totalAmount) || 0) > 0) {
        list.push({
          id: lo.id,
          date: (lo.date || todayStr).slice(0, 10),
          sourceModule: 'Laundry & Guest Services',
          refNo: lo.orderNumber || lo.id,
          partyName: lo.guestName || (lo.roomNumber ? `Room ${lo.roomNumber}` : 'Walk-In Guest'),
          category: `${lo.orderType || 'Guest Laundry'}`,
          paymentMode: 'Cash',
          amount: Number(lo.totalAmount) || 0,
          narration: lo.itemsSummary || 'Paid laundry & dry cleaning service',
        });
      }
    });

    // D. Actual OTA Settlements Received
    otaSettlements.forEach((os) => {
      if (Number(os.netSettledAmount || 0) > 0) {
        list.push({
          id: os.id,
          date: (os.payoutDate || todayStr).slice(0, 10),
          sourceModule: 'OTA Settlement',
          refNo: os.settlementRef,
          partyName: `${os.channelName} Payout`,
          category: `Net Bank Payout (${os.channelName})`,
          paymentMode: 'Bank Transfer',
          amount: Number(os.netSettledAmount) || 0,
          narration: `Gross GMV: ₹${os.grossBookingValue}, Comm: ₹${os.commissionDeducted}, TDS: ₹${os.tdsOrTaxDeducted} (${os.bookingIds.length} bookings)`,
        });
      }
    });

    // E. Miscellaneous Hotel Income (Banquet, Conference, Scrap, etc.)
    const miscVoucherNos = new Set<string>();
    localMiscIncome.forEach((mi) => {
      if (mi.voucherNumber) miscVoucherNos.add(mi.voucherNumber);
      list.push({
        id: mi.id,
        date: (mi.transactionDate || todayStr).slice(0, 10),
        sourceModule: 'Miscellaneous Income',
        refNo: mi.referenceNumber || mi.voucherNumber,
        partyName: mi.description,
        category: mi.incomeCategory === 'Other Income (Custom)' ? mi.customCategory || 'Other Income' : mi.incomeCategory,
        paymentMode: mi.paymentMode,
        amount: Number(mi.amount) || 0,
        narration: mi.remarks ? `${mi.remarks} (Voucher ${mi.voucherNumber})` : `Voucher ${mi.voucherNumber}`,
      });
    });

    // F. Standalone Manual Receipt Vouchers (exclude Booking Payments, Misc Income & Owner Capital to prevent double counting!)
    localVouchers.forEach((v) => {
      const isBookingReceiptVoucher =
        v.sourceType === 'booking_payment' ||
        v.category === 'Room & Folio Settlement' ||
        v.category === 'Checkout Final Bill Settlement' ||
        /\(Booking\s+#?/i.test(v.partyName || '') ||
        Boolean(v.referenceNo && bookingPaymentRefNos.has(v.referenceNo));

      if (
        v.type === 'Receipt Voucher' &&
        v.sourceType !== 'misc_income' &&
        v.sourceType !== 'owner_equity' &&
        !isBookingReceiptVoucher &&
        !miscVoucherNos.has(v.voucherNo) &&
        (Number(v.amount) || 0) > 0
      ) {
        list.push({
          id: v.id,
          date: (v.date || todayStr).slice(0, 10),
          sourceModule: 'Miscellaneous Income',
          refNo: v.voucherNo,
          partyName: v.partyName || 'Receipt Voucher',
          category: v.category || 'Receipt Voucher',
          paymentMode: v.paymentMethod || 'Cash',
          amount: Number(v.amount) || 0,
          narration: v.narration || `Receipt Voucher ${v.voucherNo}`,
        });
      }
    });

    return list
      .filter((tx) => inSelectedRange(tx.date))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [bookings, posOrders, laundryOrders, otaSettlements, localMiscIncome, localVouchers, todayStr, datePreset, fromDate, toDate]);


  return {
    activeSubTab,
    onSubTabChange,
    bookings,
    posOrders,
    laundryOrders,
    purchases,
    suppliers,
    invoices,
    otaSettlements,
    expenses,
    vouchers,
    accounts,
    pettyCash,
    ownerLedger,
    reimbursements,
    dailyClosings,
    vendorBills,
    miscIncome,
    onAddExpense,
    onUpdateExpense,
    onDeleteExpense,
    onAddPettyCash,
    onDeletePettyCash,
    onAddVoucher,
    onAddAccount,
    onUpdateAccount,
    onAddOwnerPayment,
    onAddReimbursement,
    onUpdateReimbursementStatus,
    onAddDailyClosing,
    onAddVendorBill,
    onPayVendorBill,
    onAddMiscIncome,
    onTransferFunds,
    hotelId,
    todayStr,
    effectiveSubTab,
    datePreset,
    setDatePreset,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    daybookSearch,
    setDaybookSearch,
    daybookTypeFilter,
    setDaybookTypeFilter,
    normalizeFinanceDate,
    inSelectedRange,
    applyDatePreset,
    authHub,
    setAuthHub,
    authHubStatus,
    setAuthHubStatus,
    authHubError,
    setAuthHubError,
    authReload,
    setAuthReload,
    pendingDuesModalOpen,
    setPendingDuesModalOpen,
    pendingDuesFilter,
    setPendingDuesFilter,
    pendingDuesSearch,
    setPendingDuesSearch,
    localExpenses,
    setLocalExpenses,
    localPettyCash,
    setLocalPettyCash,
    localVouchers,
    setLocalVouchers,
    localAccounts,
    setLocalAccounts,
    localOwnerLedger,
    setLocalOwnerLedger,
    localReimbursements,
    setLocalReimbursements,
    localDailyClosings,
    setLocalDailyClosings,
    localVendorBills,
    setLocalVendorBills,
    localMiscIncome,
    setLocalMiscIncome,
    toastMsg,
    setToastMsg,
    triggerToast,
    baseAccounts,
    allIncomeTransactions,
  };
}
