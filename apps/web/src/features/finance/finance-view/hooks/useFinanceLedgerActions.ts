/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useMemo } from 'react';
import { PettyCashTransaction, FinanceVoucher, Vendor, OwnerDirectorPayment, StaffReimbursement, DailyClosingRecord } from '@directstay/shared/types/pms';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { TrendingUp, TrendingDown, Coins, Landmark, Building2, UserCheck, Wallet, Clock, LayoutDashboard, CreditCard, FileCheck } from 'lucide-react';

export function useFinanceLedgerActions(ctx: any): any {
  const {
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
    currentRole,
    onUpdatePettyCash,
    onUpdateCashBankAccounts,
    onUpdateVouchers,
    onUpdateVendors,
    onUpdateOwnerPayments,
    onUpdateReimbursements,
    onUpdateDailyClosings,
    dateFilterPreset,
    computedRangeStart,
    computedRangeEnd,
    isRecordInDateRange,
    setShowPettyModal,
    pettyForm,
    setPettyForm,
    setShowTransferModal,
    transferForm,
    setTransferForm,
    setShowVoucherModal,
    voucherForm,
    setVoucherForm,
    setShowVendorModal,
    vendorForm,
    setVendorForm,
    setShowDirectorModal,
    directorForm,
    setDirectorForm,
    setShowReimbModal,
    reimbForm,
    setReimbForm,
    setShowClosingModal,
    closingForm,
    setClosingForm,
    serverClosingPreview,
    effectiveHotelId,
  } = ctx;

  // Searches & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');

  // --- Filtered Datasets According to Date Filter (Default: Today Only) ---
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      if (
        inv.isSuperseded ||
        (inv as any).isCreditNote ||
        inv.invoiceType === 'Credit Note' ||
        inv.invoiceStatus === 'Superseded' ||
        inv.invoiceStatus === 'Cancelled'
      )
        return false;
      return isRecordInDateRange(inv.dateCreated || (inv as any).createdAt || (inv as any).invoiceDate);
    });
  }, [invoices, computedRangeStart, computedRangeEnd, dateFilterPreset]);

  const filteredPosOrders = useMemo(() => {
    return posOrders.filter(po => isRecordInDateRange(po.date || (po as any).createdAt || (po as any).orderDate));
  }, [posOrders, computedRangeStart, computedRangeEnd, dateFilterPreset]);

  const filteredVouchers = useMemo(() => {
    return vouchers.filter(v => isRecordInDateRange(v.date));
  }, [vouchers, computedRangeStart, computedRangeEnd, dateFilterPreset]);

  const filteredPettyCash = useMemo(() => {
    return pettyCash.filter(p => isRecordInDateRange(p.date));
  }, [pettyCash, computedRangeStart, computedRangeEnd, dateFilterPreset]);

  const filteredExpensesList = useMemo(() => {
    return expenses.filter(exp => isRecordInDateRange(exp.date));
  }, [expenses, computedRangeStart, computedRangeEnd, dateFilterPreset]);

  const filteredOwnerPayments = useMemo(() => {
    return ownerPayments.filter(op => isRecordInDateRange(op.date));
  }, [ownerPayments, computedRangeStart, computedRangeEnd, dateFilterPreset]);

  const filteredReimbursements = useMemo(() => {
    return reimbursements.filter(rb => isRecordInDateRange(rb.date));
  }, [reimbursements, computedRangeStart, computedRangeEnd, dateFilterPreset]);

  const filteredDailyClosings = useMemo(() => {
    return dailyClosings.filter(dc => isRecordInDateRange(dc.date));
  }, [dailyClosings, computedRangeStart, computedRangeEnd, dateFilterPreset]);

  // --- Calculations (Filtered by Date: Default Today) ---
  // Total Income Calculation (Invoices + Paid POS Orders + Receipt Vouchers)
  const totalInvoiceIncome = filteredInvoices.reduce((sum, inv) => sum + (inv.finalAmount || 0), 0);
  const totalPosIncome = filteredPosOrders.filter(o => o.paymentStatus === 'Paid').reduce((sum, o) => sum + (o.grandTotal || 0), 0);
  const totalReceiptVouchers = filteredVouchers.filter(v => v.voucherType === 'Receipt Voucher').reduce((sum, v) => sum + (v.amount || 0), 0);
  const totalGrossIncome = totalInvoiceIncome + totalPosIncome + totalReceiptVouchers;

  // Total Expenses Calculation (Expense Ledger + Payment Vouchers + Paid Reimbursements)
  const totalExpenseLedger = filteredExpensesList.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  const pendingExpensesList = expenses.filter(e => e.approvalStatus === 'Pending');
  const totalPaymentVouchers = filteredVouchers.filter(v => v.voucherType === 'Payment Voucher').reduce((sum, v) => sum + (v.amount || 0), 0);
  const totalReimbursementsPaid = filteredReimbursements.filter(r => r.status === 'Paid').reduce((sum, r) => sum + (r.amount || 0), 0);
  const totalGrossExpenses = totalExpenseLedger + totalPaymentVouchers + totalReimbursementsPaid;

  const netProfitLoss = totalGrossIncome - totalGrossExpenses;

  // Petty Cash Balance Calculation
  const pettyInflow = filteredPettyCash.filter(p => p.type === 'Inflow').reduce((sum, p) => sum + p.amount, 0);
  const pettyOutflow = filteredPettyCash.filter(p => p.type === 'Outflow').reduce((sum, p) => sum + p.amount, 0);
  const currentPettyCashBalance = pettyCash.filter(p => p.type === 'Inflow').reduce((sum, p) => sum + p.amount, 0) - pettyCash.filter(p => p.type === 'Outflow').reduce((sum, p) => sum + p.amount, 0);

  // Total Cash & Bank Balance
  const totalCashBankBalance = cashBankAccounts.reduce((sum, acc) => sum + acc.currentBalance, 0);

  // Vendor Total Payables
  const totalVendorPayables = vendors.reduce((sum, v) => sum + v.openingBalance, 0);

  // Handlers for Modals
  const handleAddPettyCash = (e: React.FormEvent) => {
    e.preventDefault();
    if (pettyForm.amount <= 0) return;
    const newTx: PettyCashTransaction = {
      id: `PC-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      type: pettyForm.type,
      category: pettyForm.category,
      amount: Number(pettyForm.amount),
      handler: pettyForm.handler || 'Reception',
      notes: pettyForm.notes,
      approvedBy: currentRole
    };
    onUpdatePettyCash([newTx, ...pettyCash]);
    setShowPettyModal(false);
    setPettyForm({ type: 'Outflow', category: 'Miscellaneous', amount: 0, handler: 'Reception Desk', notes: '' });
  };

  const handleAccountTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferForm.fromAccId || !transferForm.toAccId || transferForm.amount <= 0) return;
    if (transferForm.fromAccId === transferForm.toAccId) return;

    const updated = cashBankAccounts.map(acc => {
      if (acc.id === transferForm.fromAccId) {
        return { ...acc, currentBalance: acc.currentBalance - Number(transferForm.amount) };
      }
      if (acc.id === transferForm.toAccId) {
        return { ...acc, currentBalance: acc.currentBalance + Number(transferForm.amount) };
      }
      return acc;
    });

    onUpdateCashBankAccounts(updated);
    setShowTransferModal(false);
    setTransferForm({ fromAccId: '', toAccId: '', amount: 0, notes: '' });
  };

  const handleAddVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherForm.partyName || voucherForm.amount <= 0) return;
    const prefix = voucherForm.voucherType === 'Payment Voucher' ? 'PV' : 'RV';
    const newVoucher: FinanceVoucher = {
      id: `vch-${Date.now()}`,
      voucherNumber: `${prefix}-2026-${Math.floor(100 + Math.random() * 900)}`,
      voucherType: voucherForm.voucherType,
      date: new Date().toISOString().split('T')[0],
      partyName: voucherForm.partyName,
      paymentMethod: voucherForm.paymentMethod,
      accountName: voucherForm.accountName,
      amount: Number(voucherForm.amount),
      narration: voucherForm.narration,
      referenceNo: voucherForm.referenceNo || `REF-${Math.floor(10000 + Math.random() * 90000)}`,
      category: voucherForm.category,
      preparedBy: currentRole,
      status: 'Issued'
    };

    onUpdateVouchers([newVoucher, ...vouchers]);

    // Update account balance
    const accountName = voucherForm.accountName;
    const updatedAccs = cashBankAccounts.map(acc => {
      if (acc.accountName === accountName) {
        const delta = voucherForm.voucherType === 'Receipt Voucher' ? Number(voucherForm.amount) : -Number(voucherForm.amount);
        return { ...acc, currentBalance: acc.currentBalance + delta };
      }
      return acc;
    });
    onUpdateCashBankAccounts(updatedAccs);

    setShowVoucherModal(false);
    setVoucherForm({
      voucherType: 'Payment Voucher', partyName: '', paymentMethod: 'Cash', accountName: 'Main Front Desk Cash Drawer', amount: 0, narration: '', referenceNo: '', category: 'General'
    });
  };

  const handleAddVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorForm.name) return;
    const newVen: Vendor = {
      id: `ven-${Date.now()}`,
      name: vendorForm.name,
      companyName: vendorForm.companyName || vendorForm.name,
      category: vendorForm.category,
      mobile: vendorForm.mobile,
      email: vendorForm.email,
      gstNumber: vendorForm.gstNumber,
      address: vendorForm.address,
      openingBalance: Number(vendorForm.openingBalance || 0),
      status: 'Active'
    };
    onUpdateVendors([newVen, ...vendors]);
    setShowVendorModal(false);
    setVendorForm({ name: '', companyName: '', category: 'General', mobile: '', email: '', gstNumber: '', address: '', openingBalance: 0 });
  };

  const handleAddDirectorPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (directorForm.amount <= 0) return;
    const newDp: OwnerDirectorPayment = {
      id: `dir-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      directorName: directorForm.directorName,
      type: directorForm.type,
      amount: Number(directorForm.amount),
      paymentMethod: directorForm.paymentMethod,
      bankAccountName: directorForm.bankAccountName,
      notes: directorForm.notes,
      referenceNo: directorForm.referenceNo || `UTR-${Math.floor(1000000 + Math.random() * 9000000)}`
    };
    onUpdateOwnerPayments([newDp, ...ownerPayments]);
    setShowDirectorModal(false);
    setDirectorForm({
      directorName: 'Raghu Sir (Managing Director)', type: 'Capital Injection', amount: 0, paymentMethod: 'Bank Transfer', bankAccountName: 'HDFC Bank Primary Operating Account', notes: '', referenceNo: ''
    });
  };

  const handleAddReimbursement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reimbForm.staffName || reimbForm.amount <= 0) return;
    const newRb: StaffReimbursement = {
      id: `reimb-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      staffName: reimbForm.staffName,
      staffRole: reimbForm.staffRole,
      expenseTitle: reimbForm.expenseTitle,
      category: reimbForm.category,
      amount: Number(reimbForm.amount),
      receiptAttached: true,
      status: 'Pending'
    };
    onUpdateReimbursements([newRb, ...reimbursements]);
    setShowReimbModal(false);
    setReimbForm({ staffName: '', staffRole: 'Staff', expenseTitle: '', category: 'Local Transport', amount: 0 });
  };

  const handleApproveReimbursement = (id: string) => {
    const updated = reimbursements.map(r => r.id === id ? { ...r, status: 'Paid' as const, approvedBy: currentRole, paidDate: new Date().toISOString().split('T')[0] } : r);
    onUpdateReimbursements(updated);
  };

  const latestSavedClosingCash = useMemo(() => {
    const sorted = [...dailyClosings].sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || '')));
    return Number(sorted[0]?.closingCashActual ?? 0) || 0;
  }, [dailyClosings]);

  const expectedTillCash = serverClosingPreview
    ? serverClosingPreview.expectedClosingCash
    : latestSavedClosingCash;

  const handleAddDailyClosing = async (e: React.FormEvent) => {
    e.preventDefault();
    const todayIst = getTodayIst();
    const actualCash = Number(closingForm.actualCash) || 0;
    const notesText = closingForm.notes || 'End of day shift audit completed.';

    if (hasAuthSessionToken()) {
      try {
        const saved = await callAuthoritativeBillingApi<any>('/api/reports/daily-closing', {
          hotelId: effectiveHotelId || undefined,
          date: todayIst,
          openingCash: Number(closingForm.openingCash) || undefined,
          actualCash,
          notes: notesText,
          closedBy: `${currentRole} User`,
          idempotencyKey: generateIdempotencyKey('DC'),
        });
        if (Array.isArray(saved?.dailyClosings)) {
          publishAuthoritativeStatePatch({
            hotelId: saved.hotelId || effectiveHotelId || 'hotel-1',
            stateRevision: saved.stateRevision,
            dailyClosings: saved.dailyClosings,
            auditLogs: saved.auditLogs,
          });
          onUpdateDailyClosings(saved.dailyClosings);
        } else if (saved?.closing) {
          onUpdateDailyClosings([saved.closing, ...dailyClosings]);
        }
        setShowClosingModal(false);
        setClosingForm({ openingCash: Number(saved?.nextOpeningCash ?? actualCash), actualCash: 0, notes: '' });
        return;
      } catch (err: any) {
        alert(err?.message || 'Daily Closing could not be saved to server.');
        return;
      }
    }

    const systemCash = expectedTillCash;
    const disc = Number((actualCash - systemCash).toFixed(2));
    const newClosing: DailyClosingRecord = {
      id: `dc-${Date.now()}`,
      date: todayIst,
      closedBy: `${currentRole} User`,
      openingCash: Number(closingForm.openingCash) || latestSavedClosingCash,
      roomCashCollected: serverClosingPreview?.roomCash || 0,
      posCashCollected: serverClosingPreview?.posCash || 0,
      otherCashInflow: 0,
      pettyCashOutflow: serverClosingPreview?.cashExpenses || 0,
      cashHandedOver: actualCash,
      closingCashSystem: systemCash,
      closingCashActual: actualCash,
      discrepancy: disc,
      upiCollected: serverClosingPreview?.upi || 0,
      cardCollected: serverClosingPreview?.card || 0,
      bankTransferCollected: 0,
      status: Math.abs(disc) < 0.01 ? 'Balanced' : 'Discrepancy Logged',
      notes: notesText
    };
    onUpdateDailyClosings([newClosing, ...dailyClosings]);
    setShowClosingModal(false);
    setClosingForm({ openingCash: actualCash, actualCash: 0, notes: '' });
  };

  const navTabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'income', label: 'Income', icon: TrendingUp },
    { id: 'expenses', label: 'Expenses', icon: TrendingDown },
    { id: 'petty_cash', label: 'Petty Cash', icon: Coins },
    { id: 'cash_bank', label: 'Cash & Bank', icon: Landmark },
    { id: 'vouchers_payment', label: 'Payment Vouchers', icon: CreditCard },
    { id: 'vouchers_receipt', label: 'Receipt Vouchers', icon: FileCheck },
    { id: 'vendors', label: 'Vendor Management', icon: Building2 },
    { id: 'owner_payments', label: 'Owner Payments', icon: UserCheck },
    { id: 'reimbursements', label: 'Reimbursements', icon: Wallet },
    { id: 'daily_closing', label: 'Daily Closing', icon: Clock }
  ];

  return {
    searchTerm,
    setSearchTerm,
    filterCategory,
    setFilterCategory,
    filteredInvoices,
    filteredPosOrders,
    filteredVouchers,
    filteredPettyCash,
    filteredExpensesList,
    filteredOwnerPayments,
    filteredReimbursements,
    filteredDailyClosings,
    totalInvoiceIncome,
    totalPosIncome,
    totalReceiptVouchers,
    totalGrossIncome,
    totalExpenseLedger,
    pendingExpensesList,
    totalPaymentVouchers,
    totalReimbursementsPaid,
    totalGrossExpenses,
    netProfitLoss,
    pettyInflow,
    pettyOutflow,
    currentPettyCashBalance,
    totalCashBankBalance,
    totalVendorPayables,
    handleAddPettyCash,
    handleAccountTransfer,
    handleAddVoucher,
    handleAddVendor,
    handleAddDirectorPayment,
    handleAddReimbursement,
    handleApproveReimbursement,
    latestSavedClosingCash,
    expectedTillCash,
    handleAddDailyClosing,
    navTabs,
  };
}
