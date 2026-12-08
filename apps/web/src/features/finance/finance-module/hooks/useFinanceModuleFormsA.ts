import React, { useState } from 'react';
import { HybridSplitRow } from '../../../billing/HybridSplitPaymentBox';
import { CashBankAccountRecord, FinanceExpenseRecord, FinanceVoucherRecord, MiscellaneousIncomeRecord, PaymentMethod, PettyCashRecord } from '@directstay/shared/types/hub';
import { EXPENSE_CATEGORIES, PETTY_CASH_CATEGORIES, MISC_INCOME_CATEGORIES } from '../constants';

export function useFinanceModuleFormsA(ctx: any): any {
  const {
    onAddExpense,
    onUpdateExpense,
    onAddPettyCash,
    onAddVoucher,
    onAddAccount,
    onAddMiscIncome,
    onTransferFunds,
    todayStr,
    setLocalExpenses,
    setLocalPettyCash,
    setLocalVouchers,
    setLocalAccounts,
    setLocalMiscIncome,
    setAuthReload,
    triggerToast,
    effectiveAccounts,
  } = ctx;

  const scheduleAuthReload = () => {
    if (typeof setAuthReload === 'function') {
      setTimeout(() => setAuthReload((c: number) => c + 1), 600);
    }
  };

  // ===========================================================================
  // FORM STATES & ACTION HANDLERS
  // ===========================================================================
  // Hybrid / Split Payment state for Finance Hub forms
  const [finHybridRows, setFinHybridRows] = useState<Record<string, HybridSplitRow[]>>({});
  const [finHybridActive, setFinHybridActive] = useState<Record<string, boolean>>({});

  // Form 1: Miscellaneous Income
  const [miscForm, setMiscForm] = useState({
    incomeCategory: MISC_INCOME_CATEGORIES[0],
    customCategory: '',
    description: '',
    amount: 0,
    gstRate: 5,
    paymentMode: 'Cash' as PaymentMethod,
    transactionDate: todayStr,
    referenceNumber: '',
    remarks: '',
  });

  const handleMiscIncomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!miscForm.description.trim() || miscForm.amount <= 0) {
      triggerToast('Please enter a valid description and amount.');
      return;
    }

    const calcGstAmt =
      miscForm.gstRate > 0
        ? Math.round(((miscForm.amount * miscForm.gstRate) / (100 + miscForm.gstRate)) * 100) / 100
        : 0;

    const voucherNum = `RV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const newMisc: MiscellaneousIncomeRecord = {
      id: `MISC-${Date.now()}`,
      incomeCategory: miscForm.incomeCategory,
      customCategory: miscForm.customCategory.trim(),
      description: miscForm.description.trim(),
      amount: miscForm.amount,
      gstRate: miscForm.gstRate,
      gstAmount: calcGstAmt,
      paymentMode: miscForm.paymentMode,
      transactionDate: miscForm.transactionDate || todayStr,
      referenceNumber: miscForm.referenceNumber.trim() || `REF-${Date.now().toString().slice(-5)}`,
      voucherNumber: voucherNum,
      remarks: miscForm.remarks.trim(),
      createdAt: new Date().toISOString(),
    };

    setLocalMiscIncome((prev) => [newMisc, ...prev]);
    if (onAddMiscIncome) onAddMiscIncome(newMisc);

    // Auto-generate Receipt Voucher RV-XXXX
    const newVoucher: FinanceVoucherRecord = {
      id: `VCH-${Date.now()}`,
      voucherNo: voucherNum,
      type: 'Receipt Voucher',
      date: newMisc.transactionDate,
      partyName: newMisc.description,
      category: newMisc.incomeCategory === 'Other Income (Custom)' ? newMisc.customCategory || 'Other Income' : newMisc.incomeCategory,
      amount: newMisc.amount,
      paymentMethod: newMisc.paymentMode,
      referenceNo: newMisc.referenceNumber,
      narration: `Misc Hotel Income: ${newMisc.description}${newMisc.remarks ? ` • ${newMisc.remarks}` : ''}`,
      preparedBy: 'Accounts / Front Desk',
      sourceType: 'misc_income',
      sourceId: newMisc.id,
    };
    setLocalVouchers((prev) => [newVoucher, ...prev]);
    if (onAddVoucher) onAddVoucher(newVoucher);
    scheduleAuthReload();

    setMiscForm({
      incomeCategory: MISC_INCOME_CATEGORIES[0],
      customCategory: '',
      description: '',
      amount: 0,
      gstRate: 5,
      paymentMode: 'Cash',
      transactionDate: todayStr,
      referenceNumber: '',
      remarks: '',
    });
    triggerToast(`Recorded ₹${Number(newMisc.amount || 0).toLocaleString('en-IN')} income & generated Receipt Voucher ${voucherNum}!`);
  };

  // Form 2: Operational & Extra Expense
  const [expForm, setExpForm] = useState({
    category: EXPENSE_CATEGORIES[0],
    customCategory: '',
    department: 'Front Office & Operations',
    vendorName: '',
    invoiceNumber: '',
    invoiceDate: todayStr,
    amount: 0,
    gstRate: 5,
    gstAmount: 0,
    paymentMethod: 'Cash' as PaymentMethod,
    paymentStatus: 'Paid' as 'Paid' | 'Pending / Payable',
    remarks: '',
    billAttachment: '',
  });

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (expForm.amount <= 0 || (!expForm.vendorName.trim() && !expForm.remarks.trim())) {
      triggerToast('Please enter bill amount and vendor/details.');
      return;
    }

    const expNo = `EXP-${Date.now().toString().slice(-5)}`;
    const finalCategory =
      expForm.category === 'Other / Extra Expense (Custom)'
        ? expForm.customCategory.trim() || 'Custom Extra Expense'
        : expForm.category;

    const calcGstAmt =
      expForm.gstAmount > 0
        ? expForm.gstAmount
        : expForm.gstRate > 0
        ? Math.round(((expForm.amount * expForm.gstRate) / (100 + expForm.gstRate)) * 100) / 100
        : 0;

    const isPaid = expForm.paymentStatus === 'Paid';
    const newExp: FinanceExpenseRecord = {
      id: `EXP-${Date.now()}`,
      expenseNo: expNo,
      date: expForm.invoiceDate || todayStr,
      category: finalCategory,
      customCategory: expForm.customCategory.trim(),
      department: expForm.department,
      vendorName: expForm.vendorName.trim() || 'Direct Vendor / Store',
      description: expForm.remarks.trim() || `${finalCategory} bill #${expForm.invoiceNumber || expNo}`,
      amount: expForm.amount,
      gstRate: expForm.gstRate,
      gstAmount: calcGstAmt,
      paymentMethod: expForm.paymentMethod,
      paymentStatus: expForm.paymentStatus,
      amountPaid: isPaid ? expForm.amount : 0,
      outstandingAmount: isPaid ? 0 : expForm.amount,
      paidDate: isPaid ? expForm.invoiceDate || todayStr : undefined,
      invoiceNumber: expForm.invoiceNumber.trim() || expNo,
      billAttachment: expForm.billAttachment.trim(),
      approvalStatus: 'Approved',
      recordedBy: 'Accounts / Manager',
      remarks: expForm.remarks.trim(),
      sourceType: 'manual_expense',
    };

    setLocalExpenses((prev) => [newExp, ...prev]);
    onAddExpense(newExp);

    // If payment status is Paid, generate Payment Voucher PV-XXXX AND deduct from Petty Cash Drawer
    if (isPaid) {
      const vchNo = `PV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
      const newVch: FinanceVoucherRecord = {
        id: `VCH-${Date.now()}`,
        voucherNo: vchNo,
        type: 'Payment Voucher',
        date: newExp.date,
        partyName: newExp.vendorName,
        category: newExp.category,
        amount: newExp.amount,
        paymentMethod: newExp.paymentMethod,
        referenceNo: newExp.expenseNo,
        narration: `Paid from Petty Cash for ${newExp.description}`,
        preparedBy: newExp.recordedBy,
        sourceType: 'expense',
        sourceId: newExp.id,
      };
      setLocalVouchers((prev) => [newVch, ...prev]);
      if (onAddVoucher) onAddVoucher(newVch);

      // Deduct from Petty Cash Drawer ONLY when actually paid via Cash / Petty Cash (never Bank/UPI/Card!)
      const expMethodLower = String(newExp.paymentMethod || '').toLowerCase();
      const isCashExpense = expMethodLower === 'cash' || expMethodLower === 'petty cash';
      if (isCashExpense) {
        const newPcOutflow: PettyCashRecord = {
          id: `PC-EXP-${Date.now()}`,
          date: newExp.date,
          type: 'Outflow',
          isReplenishment: false,
          category: newExp.category,
          amount: newExp.amount,
          paidTo: newExp.vendorName,
          handler: newExp.recordedBy,
          receiptReference: newExp.expenseNo,
          notes: `Expense #${newExp.expenseNo}: ${newExp.description}`,
          sourceType: 'expense',
          sourceId: newExp.id,
        };
        setLocalPettyCash((prev) => [newPcOutflow, ...prev]);
        if (onAddPettyCash) onAddPettyCash(newPcOutflow);
      }

      triggerToast(
        isCashExpense
          ? `Expense ₹${Number(newExp.amount || 0).toLocaleString('en-IN')} deducted from Petty Cash & Payment Voucher ${vchNo} issued!`
          : `Expense ₹${Number(newExp.amount || 0).toLocaleString('en-IN')} recorded (${newExp.paymentMethod}) & Payment Voucher ${vchNo} issued!`
      );
    } else {
      triggerToast(`Recorded payable expense ₹${Number(newExp.amount || 0).toLocaleString('en-IN')} under ${newExp.vendorName}.`);
    }
    scheduleAuthReload();

    setExpForm({
      category: EXPENSE_CATEGORIES[0],
      customCategory: '',
      department: 'Front Office & Operations',
      vendorName: '',
      invoiceNumber: '',
      invoiceDate: todayStr,
      amount: 0,
      gstRate: 5,
      gstAmount: 0,
      paymentMethod: 'Cash',
      paymentStatus: 'Paid',
      remarks: '',
      billAttachment: '',
    });
  };

  // Pay/Settle an unpaid expense
  const handleSettleUnpaidExpense = (exp: FinanceExpenseRecord) => {
    const payAmt = exp.outstandingAmount || exp.amount;
    const vchNo = `PV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const updated: Partial<FinanceExpenseRecord> = {
      paymentStatus: 'Paid',
      amountPaid: exp.amount,
      outstandingAmount: 0,
      paidDate: todayStr,
    };

    setLocalExpenses((prev) =>
      prev.map((e) => (e.id === exp.id ? { ...e, ...updated } : e))
    );
    if (onUpdateExpense) onUpdateExpense(exp.id, updated);

    // Issue payment voucher
    const newVch: FinanceVoucherRecord = {
      id: `VCH-${Date.now()}`,
      voucherNo: vchNo,
      type: 'Payment Voucher',
      date: todayStr,
      partyName: exp.vendorName,
      category: exp.category,
      amount: payAmt,
      paymentMethod: exp.paymentMethod || 'Bank Transfer',
      referenceNo: exp.expenseNo,
      narration: `Settled payable for ${exp.description}`,
      preparedBy: 'Accounts',
      sourceType: 'expense',
      sourceId: exp.id,
    };
    setLocalVouchers((prev) => [newVch, ...prev]);
    if (onAddVoucher) onAddVoucher(newVch);

    // Deduct settled expense from Petty Cash Drawer ONLY when paid via Cash / Petty Cash
    const settleMethodLower = String(exp.paymentMethod || 'Bank Transfer').toLowerCase();
    const isCashSettlement = settleMethodLower === 'cash' || settleMethodLower === 'petty cash';
    if (isCashSettlement) {
      const newPcOutflow: PettyCashRecord = {
        id: `PC-EXP-${Date.now()}`,
        date: todayStr,
        type: 'Outflow',
        isReplenishment: false,
        category: exp.category,
        amount: payAmt,
        paidTo: exp.vendorName,
        handler: 'Accounts',
        receiptReference: exp.expenseNo,
        notes: `Expense #${exp.expenseNo}: ${exp.description}`,
        sourceType: 'expense',
        sourceId: exp.id,
      };
      setLocalPettyCash((prev) => [newPcOutflow, ...prev]);
      if (onAddPettyCash) onAddPettyCash(newPcOutflow);
    }
    scheduleAuthReload();

    triggerToast(
      isCashSettlement
        ? `Settled ₹${payAmt.toLocaleString('en-IN')} from Petty Cash for ${exp.vendorName} & issued Payment Voucher ${vchNo}!`
        : `Settled ₹${payAmt.toLocaleString('en-IN')} (${exp.paymentMethod || 'Bank Transfer'}) for ${exp.vendorName} & issued Payment Voucher ${vchNo}!`
    );
  };

  // Form 3: Petty Cash Drawer (Replenishment vs Spend)
  const [pcTab, setPcTab] = useState<'Spend' | 'Replenish'>('Spend');
  const [pcForm, setPcForm] = useState({
    category: PETTY_CASH_CATEGORIES[0],
    customCategory: '',
    amount: 0,
    date: todayStr,
    paidTo: '',
    receiptReference: '',
    description: '',
    handler: 'Reception Cashier',
    // Replenishment specific
    sourceAccount: 'Reception Cash Drawer',
  });

  const handlePettyCashSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pcForm.amount <= 0) {
      triggerToast('Please enter a positive amount.');
      return;
    }

    if (pcTab === 'Replenish') {
      // Internal Fund Transfer from Main Cash/Bank into Petty Cash Drawer!
      const newPc: PettyCashRecord = {
        id: `PC-${Date.now()}`,
        date: pcForm.date || todayStr,
        type: 'Inflow',
        isReplenishment: true,
        category: 'Cash Float Replenishment',
        amount: pcForm.amount,
        handler: pcForm.handler.trim() || 'Accounts / Cashier',
        sourceAccount: pcForm.sourceAccount,
        receiptReference: pcForm.receiptReference.trim() || `TOPUP-${Date.now().toString().slice(-4)}`,
        notes: `Internal Fund Transfer from ${pcForm.sourceAccount} to Petty Cash Drawer: ${pcForm.description || 'Replenish float'}`,
      };

      setLocalPettyCash((prev) => [newPc, ...prev]);
      if (onAddPettyCash) onAddPettyCash(newPc);

      triggerToast(`Added ₹${Number(pcForm.amount || 0).toLocaleString('en-IN')} float from ${pcForm.sourceAccount} to Petty Cash Drawer! (Internal Transfer, excluded from P&L revenue)`);
    } else {
      // Petty Cash Spend
      const finalCat =
        pcForm.category === 'Other Petty Expense (Custom)'
          ? pcForm.customCategory.trim() || 'Other Petty Expense'
          : pcForm.category;

      const newPc: PettyCashRecord = {
        id: `PC-${Date.now()}`,
        date: pcForm.date || todayStr,
        type: 'Outflow',
        isReplenishment: false,
        category: finalCat,
        amount: pcForm.amount,
        paidTo: pcForm.paidTo.trim() || 'Local Vendor',
        handler: pcForm.handler.trim() || 'Reception Cashier',
        receiptReference: pcForm.receiptReference.trim(),
        notes: pcForm.description.trim() || `${finalCat} paid from petty cash`,
      };

      setLocalPettyCash((prev) => [newPc, ...prev]);
      if (onAddPettyCash) onAddPettyCash(newPc);

      triggerToast(`Recorded ₹${Number(pcForm.amount || 0).toLocaleString('en-IN')} petty cash spend for ${finalCat}!`);
    }

    setPcForm({
      category: PETTY_CASH_CATEGORIES[0],
      customCategory: '',
      amount: 0,
      date: todayStr,
      paidTo: '',
      receiptReference: '',
      description: '',
      handler: 'Reception Cashier',
      sourceAccount: 'Reception Cash Drawer',
    });
  };

  // Form 4: Add Cash / Bank Account & Fund Transfer
  const [accForm, setAccForm] = useState({
    accountName: '',
    accountType: 'Bank Account' as CashBankAccountRecord['accountType'],
    bankName: '',
    accountNumber: '',
    openingBalance: 0,
    openingDate: todayStr,
  });

  const handleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accForm.accountName.trim()) return;

    const rawNum = accForm.accountNumber.trim();
    const masked = rawNum.length > 4 ? `••••${rawNum.slice(-4)}` : rawNum || '••••';

    const newAcc: CashBankAccountRecord = {
      id: `ACC-${Date.now()}`,
      accountName: accForm.accountName.trim(),
      accountType: accForm.accountType,
      bankName: accForm.bankName.trim() || accForm.accountName.trim(),
      accountNumber: rawNum || 'N/A',
      accountReference: masked,
      openingBalance: Math.max(0, accForm.openingBalance),
      openingDate: accForm.openingDate || todayStr,
      inflowTotal: 0,
      outflowTotal: 0,
      currentBalance: Math.max(0, accForm.openingBalance),
      lastReconciled: todayStr,
      status: 'Active',
    };

    setLocalAccounts((prev) => [...prev, newAcc]);
    if (onAddAccount) onAddAccount(newAcc);

    setAccForm({
      accountName: '',
      accountType: 'Bank Account',
      bankName: '',
      accountNumber: '',
      openingBalance: 0,
      openingDate: todayStr,
    });
    triggerToast(`Added account "${newAcc.accountName}" with ₹${Number(newAcc.openingBalance || 0).toLocaleString('en-IN')} opening balance!`);
  };

  // Modal: Internal Transfer Between Accounts
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferState, setTransferState] = useState({
    fromAccId: effectiveAccounts[0]?.id || '',
    toAccId: effectiveAccounts[1]?.id || '',
    amount: 0,
    referenceNo: '',
    notes: '',
  });

  const handleExecuteTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (transferState.amount <= 0 || transferState.fromAccId === transferState.toAccId) {
      triggerToast('Please select two distinct accounts and a positive transfer amount.');
      return;
    }

    const fromAcc = effectiveAccounts.find((a) => a.id === transferState.fromAccId);
    const toAcc = effectiveAccounts.find((a) => a.id === transferState.toAccId);
    if (!fromAcc || !toAcc) return;

    if (onTransferFunds) {
      onTransferFunds({
        fromAccountId: fromAcc.id,
        toAccountId: toAcc.id,
        amount: transferState.amount,
        date: todayStr,
        referenceNo: transferState.referenceNo,
        notes: transferState.notes,
      });
    }

    // Also update local accounts
    setLocalAccounts((prev) =>
      prev.map((a) => {
        if (a.id === fromAcc.id) {
          return { ...a, currentBalance: a.currentBalance - transferState.amount, outflowTotal: a.outflowTotal + transferState.amount };
        }
        if (a.id === toAcc.id) {
          return { ...a, currentBalance: a.currentBalance + transferState.amount, inflowTotal: a.inflowTotal + transferState.amount };
        }
        return a;
      })
    );

    setTransferModalOpen(false);
    triggerToast(`Transferred ₹${Number(transferState.amount || 0).toLocaleString('en-IN')} from ${fromAcc.accountName} to ${toAcc.accountName}!`);
  };

  // Form 5: Manual Vouchers (Payment & Receipt)
  const [vchForm, setVchForm] = useState({
    partyName: '',
    category: 'Operational Payout',
    amount: 0,
    paymentMethod: 'Cash' as PaymentMethod,
    referenceNo: '',
    narration: '',
    preparedBy: 'Accounts Desk',
  });

  const handleManualVoucherSubmit = (
    e: React.FormEvent,
    voucherType: 'Payment Voucher' | 'Receipt Voucher'
  ) => {
    e.preventDefault();
    if (!vchForm.partyName.trim() || vchForm.amount <= 0) {
      triggerToast('Please enter party name and amount.');
      return;
    }

    const prefix = voucherType === 'Payment Voucher' ? 'PV' : 'RV';
    const vchNo = `${prefix}-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const newVch: FinanceVoucherRecord = {
      id: `VCH-${Date.now()}`,
      voucherNo: vchNo,
      type: voucherType,
      date: todayStr,
      partyName: vchForm.partyName.trim(),
      category: vchForm.category.trim() || 'General Ledger',
      amount: vchForm.amount,
      paymentMethod: vchForm.paymentMethod,
      referenceNo: vchForm.referenceNo.trim() || `REF-${Date.now().toString().slice(-4)}`,
      narration: vchForm.narration.trim() || `${voucherType} issued to ${vchForm.partyName.trim()}`,
      preparedBy: vchForm.preparedBy.trim() || 'Accounts Desk',
      sourceType: 'manual_voucher',
    };

    setLocalVouchers((prev) => [newVch, ...prev]);
    if (onAddVoucher) onAddVoucher(newVch);

    setVchForm({
      partyName: '',
      category: 'Operational Payout',
      amount: 0,
      paymentMethod: 'Cash',
      referenceNo: '',
      narration: '',
      preparedBy: 'Accounts Desk',
    });
    triggerToast(`Issued ${voucherType} ${vchNo} for ₹${Number(newVch.amount || 0).toLocaleString('en-IN')}!`);
  };


  return {
    finHybridRows,
    setFinHybridRows,
    finHybridActive,
    setFinHybridActive,
    miscForm,
    setMiscForm,
    handleMiscIncomeSubmit,
    expForm,
    setExpForm,
    handleExpenseSubmit,
    handleSettleUnpaidExpense,
    pcTab,
    setPcTab,
    pcForm,
    setPcForm,
    handlePettyCashSubmit,
    accForm,
    setAccForm,
    handleAccountSubmit,
    transferModalOpen,
    setTransferModalOpen,
    transferState,
    setTransferState,
    handleExecuteTransfer,
    vchForm,
    setVchForm,
    handleManualVoucherSubmit,
  };
}
