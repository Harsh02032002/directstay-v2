import { useState, useMemo, useEffect } from 'react';
import { Expense, FinanceVoucher, RecurringExpenseSchedule, ExpenseCategoryDefinition } from '@directstay/shared/types/pms';
import { INITIAL_RECURRING_EXPENSES, INITIAL_EXPENSE_CATEGORIES } from '../../../../data/dummyData';
import { fetchAuthoritativeBillingApi, hasAuthSessionToken } from '../../../../data/billingApi';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import type { FinanceViewProps } from '../types';

export function useFinanceViewState({
  hotelId,
  currentSubTab = 'dashboard',
  onSelectSubTab,
  bookings = [],
  invoices = [],
  expenses = [],
  posOrders = [],
  pettyCash = [],
  cashBankAccounts = [],
  vouchers = [],
  vendors = [],
  ownerPayments = [],
  reimbursements = [],
  dailyClosings = [],
  hotelSettings,
  currentRole,
  onUpdatePettyCash,
  onUpdateCashBankAccounts,
  onUpdateVouchers,
  onUpdateVendors,
  onUpdateOwnerPayments,
  onUpdateReimbursements,
  onUpdateDailyClosings,
  onUpdateExpenses
}: FinanceViewProps): any {
  const [subTab, setSubTab] = useState<string>(currentSubTab);
  const activeSubTab = currentSubTab || subTab;

  const changeSubTab = (tab: string) => {
    setSubTab(tab);
    if (onSelectSubTab) onSelectSubTab(tab);
  };

  // --- GLOBAL DATE FILTER STATE (Default: Today Only) ---
  const [refTodayDate, setRefTodayDate] = useState(() => {
    return new Date().toISOString().substring(0, 10);
  });
  const [dateFilterPreset, setDateFilterPreset] = useState<'today' | 'yesterday' | 'thisWeek' | 'thisMonth' | 'all' | 'custom'>('today');
  const [customStartDate, setCustomStartDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [customEndDate, setCustomEndDate] = useState(() => new Date().toISOString().substring(0, 10));

  const yesterdayOf = (dateStr: string) => {
    const d = new Date(dateStr);
    d.setDate(d.getDate() - 1);
    return d.toISOString().substring(0, 10);
  };

  const startOfWeekOf = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    return monday.toISOString().substring(0, 10);
  };

  const endOfWeekOf = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const sunday = new Date(d.setDate(diff + 6));
    return sunday.toISOString().substring(0, 10);
  };

  const startOfMonthOf = (dateStr: string) => {
    return dateStr.substring(0, 8) + '01';
  };

  const endOfMonthOf = (dateStr: string) => {
    const d = new Date(dateStr);
    const endMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return endMonth.toISOString().substring(0, 10);
  };

  const computedRangeStart = useMemo(() => {
    if (dateFilterPreset === 'all') return '1970-01-01';
    if (dateFilterPreset === 'today') return refTodayDate;
    if (dateFilterPreset === 'yesterday') return yesterdayOf(refTodayDate);
    if (dateFilterPreset === 'thisWeek') return startOfWeekOf(refTodayDate);
    if (dateFilterPreset === 'thisMonth') return startOfMonthOf(refTodayDate);
    return customStartDate || refTodayDate;
  }, [dateFilterPreset, refTodayDate, customStartDate]);

  const computedRangeEnd = useMemo(() => {
    if (dateFilterPreset === 'all') return '2099-12-31';
    if (dateFilterPreset === 'today') return refTodayDate;
    if (dateFilterPreset === 'yesterday') return yesterdayOf(refTodayDate);
    if (dateFilterPreset === 'thisWeek') return endOfWeekOf(refTodayDate);
    if (dateFilterPreset === 'thisMonth') return endOfMonthOf(refTodayDate);
    return customEndDate || refTodayDate;
  }, [dateFilterPreset, refTodayDate, customEndDate]);

  const isRecordInDateRange = (dateStr?: string) => {
    if (dateFilterPreset === 'all') return true;
    if (!dateStr) return false;
    const d = dateStr.substring(0, 10);
    return d >= computedRangeStart && d <= computedRangeEnd;
  };

  // State for modals
  const [showPettyModal, setShowPettyModal] = useState(false);
  const [pettyForm, setPettyForm] = useState<{ type: 'Inflow' | 'Outflow'; category: string; amount: number; handler: string; notes: string }>({
    type: 'Outflow', category: 'Miscellaneous', amount: 0, handler: 'Reception Desk', notes: ''
  });

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState({ fromAccId: '', toAccId: '', amount: 0, notes: '' });

  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [voucherForm, setVoucherForm] = useState({
    voucherType: 'Payment Voucher' as 'Payment Voucher' | 'Receipt Voucher',
    partyName: '', paymentMethod: 'Cash' as 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque',
    accountName: 'Main Front Desk Cash Drawer', amount: 0, narration: '', referenceNo: '', category: 'General'
  });

  const [showVendorModal, setShowVendorModal] = useState(false);
  const [vendorForm, setVendorForm] = useState({ name: '', companyName: '', category: 'General', mobile: '', email: '', gstNumber: '', address: '', openingBalance: 0 });

  const [showDirectorModal, setShowDirectorModal] = useState(false);
  const [directorForm, setDirectorForm] = useState({
    directorName: 'Raghu Sir (Managing Director)', type: 'Capital Injection' as 'Capital Injection' | 'Director Salary' | 'Profit Drawing' | 'Loan Repayment',
    amount: 0, paymentMethod: 'Bank Transfer' as 'Cash' | 'Bank Transfer' | 'Cheque', bankAccountName: 'HDFC Bank Primary Operating Account', notes: '', referenceNo: ''
  });

  const [showReimbModal, setShowReimbModal] = useState(false);
  const [reimbForm, setReimbForm] = useState({ staffName: '', staffRole: 'Staff', expenseTitle: '', category: 'Local Transport', amount: 0 });

  const [showClosingModal, setShowClosingModal] = useState(false);
  const [closingForm, setClosingForm] = useState({
    openingCash: 0, actualCash: 0, notes: ''
  });
  const [serverClosingPreview, setServerClosingPreview] = useState<{
    openingCash: number;
    expectedClosingCash: number;
    roomCash: number;
    posCash: number;
    cashExpenses: number;
    upi: number;
    card: number;
  } | null>(null);

  const effectiveHotelId = String(hotelId || (hotelSettings as any)?.id || (hotelSettings as any)?.hotelId || '');

  useEffect(() => {
    if (!showClosingModal || !hasAuthSessionToken()) return;
    let cancelled = false;
    const qs = new URLSearchParams({ date: getTodayIst() });
    if (effectiveHotelId) qs.set('hotelId', effectiveHotelId);
    fetchAuthoritativeBillingApi<any>(`/api/reports/daily-collection?${qs.toString()}`)
      .then((rep) => {
        if (cancelled) return;
        const openingCash = Number(rep?.openingBalance ?? rep?.opening?.openingCash ?? 0) || 0;
        const expectedClosingCash = Number(rep?.expectedClosingCash ?? openingCash) || 0;
        const totalCash = Number(rep?.totals?.cash ?? 0) || 0;
        const posCash = Number(rep?.totals?.kitchenCash ?? 0) || 0;
        setServerClosingPreview({
          openingCash,
          expectedClosingCash,
          roomCash: Math.max(0, totalCash - posCash),
          posCash,
          cashExpenses: Number(rep?.totalExpenseAmt ?? 0) || 0,
          upi: Number(rep?.totals?.upi ?? 0) || 0,
          card: Number(rep?.totals?.icici ?? 0) || 0,
        });
        setClosingForm((prev) => ({
          ...prev,
          openingCash,
          actualCash: prev.actualCash || expectedClosingCash,
        }));
      })
      .catch(() => {
        if (!cancelled) setServerClosingPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [showClosingModal, effectiveHotelId]);

  const [selectedVoucherForPrint, setSelectedVoucherForPrint] = useState<FinanceVoucher | null>(null);

  // --- EXPENSE MODULE EXTENDED STATES ---
  const [expenseInnerTab, setExpenseInnerTab] = useState<'all' | 'approval' | 'categories' | 'recurring' | 'reports'>('all');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [expenseForm, setExpenseForm] = useState({
    id: '',
    expenseNo: '',
    branchName: 'GRAND PAVILION',
    department: 'Utilities',
    category: 'Utilities',
    subcategory: 'Electricity Bill',
    vendorName: '',
    vendorId: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
    baseAmount: 0,
    taxRate: 18,
    taxAmount: 0,
    amount: 0,
    paymentSource: 'Petty Cash' as const,
    paymentMethod: 'Cash' as const,
    paymentStatus: 'Paid' as const,
    approvalStatus: 'Approved' as const,
    billFileName: '',
    billFileData: '',
    isRecurring: false,
    recurringFrequency: 'Monthly' as const,
    notes: ''
  });

  // Expense Filters
  const [expSearch, setExpSearch] = useState('');
  const [expDeptFilter, setExpDeptFilter] = useState('All');
  const [expCatFilter, setExpCatFilter] = useState('All');
  const [expSourceFilter, setExpSourceFilter] = useState('All');
  const [expApprovalFilter, setExpApprovalFilter] = useState('All');
  const [expDateFrom, setExpDateFrom] = useState('');
  const [expDateTo, setExpDateTo] = useState('');

  // Bulk actions selection
  const [selectedExpIds, setSelectedExpIds] = useState<string[]>([]);

  // Preview & Print Expense Voucher Modal
  const [selectedExpForPrint, setSelectedExpForPrint] = useState<Expense | null>(null);
  const [viewingAttachment, setViewingAttachment] = useState<Expense | null>(null);

  // Recurring schedules & Categories state
  const [recurringSchedules, setRecurringSchedules] = useState<RecurringExpenseSchedule[]>(INITIAL_RECURRING_EXPENSES);
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [recurringForm, setRecurringForm] = useState<Partial<RecurringExpenseSchedule>>({
    title: '',
    department: 'Utilities',
    category: 'Utilities',
    vendorName: '',
    estimatedAmount: 0,
    frequency: 'Monthly',
    dueDayOfMonth: 5,
    paymentSource: 'Bank Account',
    notes: ''
  });

  const [categoryDefs, setCategoryDefs] = useState<ExpenseCategoryDefinition[]>(INITIAL_EXPENSE_CATEGORIES);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryForm, setCategoryForm] = useState<Partial<ExpenseCategoryDefinition>>({
    department: 'Room Operations',
    categoryName: '',
    subcategories: ['General'],
    monthlyBudgetLimit: 25000,
    notes: ''
  });
  const [newSubcatInput, setNewSubcatInput] = useState('');

  // Standard Departments
  const HOTEL_DEPARTMENTS = [
    'Room Operations',
    'Housekeeping',
    'Laundry',
    'Restaurant & Kitchen',
    'Grocery',
    'Inventory Purchases',
    'Maintenance',
    'Utilities',
    'Staff Salary & Welfare',
    'Marketing',
    'Office Expenses',
    'Fuel & Transport',
    'Taxes & Licenses',
    'Miscellaneous'
  ];


  return {
    hotelId,
    currentSubTab,
    onSelectSubTab,
    bookings,
    invoices,
    expenses,
    posOrders,
    pettyCash,
    cashBankAccounts,
    vouchers,
    vendors,
    ownerPayments,
    reimbursements,
    dailyClosings,
    hotelSettings,
    currentRole,
    onUpdatePettyCash,
    onUpdateCashBankAccounts,
    onUpdateVouchers,
    onUpdateVendors,
    onUpdateOwnerPayments,
    onUpdateReimbursements,
    onUpdateDailyClosings,
    onUpdateExpenses,
    subTab,
    setSubTab,
    activeSubTab,
    changeSubTab,
    refTodayDate,
    setRefTodayDate,
    dateFilterPreset,
    setDateFilterPreset,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
    yesterdayOf,
    startOfWeekOf,
    endOfWeekOf,
    startOfMonthOf,
    endOfMonthOf,
    computedRangeStart,
    computedRangeEnd,
    isRecordInDateRange,
    showPettyModal,
    setShowPettyModal,
    pettyForm,
    setPettyForm,
    showTransferModal,
    setShowTransferModal,
    transferForm,
    setTransferForm,
    showVoucherModal,
    setShowVoucherModal,
    voucherForm,
    setVoucherForm,
    showVendorModal,
    setShowVendorModal,
    vendorForm,
    setVendorForm,
    showDirectorModal,
    setShowDirectorModal,
    directorForm,
    setDirectorForm,
    showReimbModal,
    setShowReimbModal,
    reimbForm,
    setReimbForm,
    showClosingModal,
    setShowClosingModal,
    closingForm,
    setClosingForm,
    serverClosingPreview,
    setServerClosingPreview,
    effectiveHotelId,
    selectedVoucherForPrint,
    setSelectedVoucherForPrint,
    expenseInnerTab,
    setExpenseInnerTab,
    showExpenseModal,
    setShowExpenseModal,
    editingExpense,
    setEditingExpense,
    expenseForm,
    setExpenseForm,
    expSearch,
    setExpSearch,
    expDeptFilter,
    setExpDeptFilter,
    expCatFilter,
    setExpCatFilter,
    expSourceFilter,
    setExpSourceFilter,
    expApprovalFilter,
    setExpApprovalFilter,
    expDateFrom,
    setExpDateFrom,
    expDateTo,
    setExpDateTo,
    selectedExpIds,
    setSelectedExpIds,
    selectedExpForPrint,
    setSelectedExpForPrint,
    viewingAttachment,
    setViewingAttachment,
    recurringSchedules,
    setRecurringSchedules,
    showRecurringModal,
    setShowRecurringModal,
    recurringForm,
    setRecurringForm,
    categoryDefs,
    setCategoryDefs,
    showCategoryModal,
    setShowCategoryModal,
    categoryForm,
    setCategoryForm,
    newSubcatInput,
    setNewSubcatInput,
    HOTEL_DEPARTMENTS,
  };
}
