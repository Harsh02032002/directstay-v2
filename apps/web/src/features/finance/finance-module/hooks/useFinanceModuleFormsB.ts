import React, { useState } from 'react';
import { DailyClosingEntry, FinanceVoucherRecord, OwnerPaymentRecord, PaymentMethod, StaffReimbursementRecord, VendorBillRecord } from '@directstay/shared/types/hub';
import { callAuthoritativeBillingApi, generateIdempotencyKey, publishAuthoritativeStatePatch } from '../../../../data/billingApi';

export function useFinanceModuleFormsB(ctx: any): any {
  const {
    onAddVoucher,
    onAddOwnerPayment,
    onAddReimbursement,
    onUpdateReimbursementStatus,
    onAddVendorBill,
    onPayVendorBill,
    hotelId,
    todayStr,
    setAuthReload,
    setLocalVouchers,
    setLocalOwnerLedger,
    setLocalReimbursements,
    setLocalDailyClosings,
    localVendorBills,
    setLocalVendorBills,
    triggerToast,
    allIncomeTransactions,
    filteredExpenses,
    filteredOwnerLedger,
    filteredReimbursements,
    filteredDailyClosings,
    filteredVendorBills,
    availablePettyCashBalance,
    effectiveAccounts,
    paymentVouchers,
    receiptVouchers,
    dcDate,
    dcOpeningCash,
    dcPhysicalCash,
    dcClosedBy,
    dcRemarks,
    shiftCashInflows,
    shiftCashOutflows,
    expectedShiftCash,
    computedDenominationsTotal,
  } = ctx;

  // Form 6: Vendor Bill & Settle Bill
  const [vendorBillForm, setVendorBillForm] = useState({
    vendorName: '',
    vendorCategory: 'Laundry & Linen Supply',
    invoiceNumber: '',
    invoiceDate: todayStr,
    dueDate: '',
    purchaseOrderRef: '',
    invoiceAmount: 0,
    gstRate: 5,
    paymentTerms: 'Net 15 Days',
    initialPaidAmount: 0,
    paymentMethod: 'Bank Transfer' as PaymentMethod,
  });

  const [settleBillModal, setSettleBillModal] = useState<VendorBillRecord | null>(null);
  const [settlePayAmount, setSettlePayAmount] = useState<number>(0);
  const [settlePayMethod, setSettlePayMethod] = useState<PaymentMethod>('Bank Transfer');
  const [settlePayNotes, setSettlePayNotes] = useState('');

  const handleVendorBillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorBillForm.vendorName.trim() || vendorBillForm.invoiceAmount <= 0) {
      triggerToast('Please provide vendor name and bill amount.');
      return;
    }

    const calcGstAmt =
      vendorBillForm.gstRate > 0
        ? Math.round(((vendorBillForm.invoiceAmount * vendorBillForm.gstRate) / (100 + vendorBillForm.gstRate)) * 100) / 100
        : 0;

    const paidAmt = Math.min(vendorBillForm.invoiceAmount, Math.max(0, vendorBillForm.initialPaidAmount));
    const remPayable = vendorBillForm.invoiceAmount - paidAmt;
    const billStatus: VendorBillRecord['status'] = remPayable <= 0 ? 'Paid' : paidAmt > 0 ? 'Partially Paid' : 'Unpaid';

    const billId = `VB-${Date.now()}`;
    const initialPayments = paidAmt > 0 ? [
      {
        id: `VBP-${Date.now()}`,
        date: vendorBillForm.invoiceDate || todayStr,
        amount: paidAmt,
        paymentMethod: vendorBillForm.paymentMethod,
        voucherNo: `PV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
        referenceNo: vendorBillForm.invoiceNumber,
        notes: 'Initial payment upon bill entry',
      },
    ] : [];

    const newBill: VendorBillRecord = {
      id: billId,
      vendorName: vendorBillForm.vendorName.trim(),
      vendorCategory: vendorBillForm.vendorCategory,
      invoiceNumber: vendorBillForm.invoiceNumber.trim() || `BILL-${Date.now().toString().slice(-4)}`,
      invoiceDate: vendorBillForm.invoiceDate || todayStr,
      dueDate: vendorBillForm.dueDate || undefined,
      purchaseOrderRef: vendorBillForm.purchaseOrderRef.trim() || undefined,
      invoiceAmount: vendorBillForm.invoiceAmount,
      gstRate: vendorBillForm.gstRate,
      gstAmount: calcGstAmt,
      paymentTerms: vendorBillForm.paymentTerms,
      paidAmount: paidAmt,
      remainingPayable: remPayable,
      status: billStatus,
      payments: initialPayments,
      createdAt: new Date().toISOString(),
    };

    setLocalVendorBills((prev) => [newBill, ...prev]);
    if (onAddVendorBill) onAddVendorBill(newBill);

    // If initial payment was made, generate Payment Voucher
    if (paidAmt > 0) {
      const vchNo = initialPayments[0].voucherNo || `PV-${Date.now().toString().slice(-4)}`;
      const newVch: FinanceVoucherRecord = {
        id: `VCH-${Date.now()}`,
        voucherNo: vchNo,
        type: 'Payment Voucher',
        date: newBill.invoiceDate,
        partyName: newBill.vendorName,
        category: `Vendor Payment - ${newBill.vendorCategory}`,
        amount: paidAmt,
        paymentMethod: vendorBillForm.paymentMethod,
        referenceNo: newBill.invoiceNumber,
        narration: `Paid vendor bill #${newBill.invoiceNumber} (${newBill.vendorCategory})`,
        preparedBy: 'Accounts',
        sourceType: 'vendor_bill',
        sourceId: newBill.id,
      };
      setLocalVouchers((prev) => [newVch, ...prev]);
      if (onAddVoucher) onAddVoucher(newVch);
    }

    setVendorBillForm({
      vendorName: '',
      vendorCategory: 'Laundry & Linen Supply',
      invoiceNumber: '',
      invoiceDate: todayStr,
      dueDate: '',
      purchaseOrderRef: '',
      invoiceAmount: 0,
      gstRate: 5,
      paymentTerms: 'Net 15 Days',
      initialPaidAmount: 0,
      paymentMethod: 'Bank Transfer',
    });

    triggerToast(`Recorded vendor bill #${newBill.invoiceNumber} (₹${newBill.invoiceAmount}). Remaining Payable: ₹${newBill.remainingPayable}`);
  };

  const handleExecuteSettleBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleBillModal || settlePayAmount <= 0) return;

    const remaining = settleBillModal.remainingPayable;
    const payAmt = Math.min(remaining, settlePayAmount);
    const newPaidTotal = settleBillModal.paidAmount + payAmt;
    const newRemaining = Math.max(0, settleBillModal.invoiceAmount - newPaidTotal);
    const nextStatus: VendorBillRecord['status'] = newRemaining <= 0 ? 'Paid' : 'Partially Paid';

    const vchNo = `PV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const paymentItem = {
      id: `VBP-${Date.now()}`,
      date: todayStr,
      amount: payAmt,
      paymentMethod: settlePayMethod,
      voucherNo: vchNo,
      referenceNo: settleBillModal.invoiceNumber,
      notes: settlePayNotes || `Disbursed payment for bill #${settleBillModal.invoiceNumber}`,
    };

    const updatedBills = localVendorBills.map((b) => {
      if (b.id !== settleBillModal.id) return b;
      return {
        ...b,
        paidAmount: newPaidTotal,
        remainingPayable: newRemaining,
        status: nextStatus,
        payments: [...(b.payments || []), paymentItem],
        updatedAt: new Date().toISOString(),
      };
    });

    setLocalVendorBills(updatedBills);
    if (onPayVendorBill) {
      onPayVendorBill(settleBillModal.id, {
        amount: payAmt,
        paymentMethod: settlePayMethod,
        date: todayStr,
        notes: settlePayNotes,
      });
    }

    // Auto-generate Payment Voucher
    const newVch: FinanceVoucherRecord = {
      id: `VCH-${Date.now()}`,
      voucherNo: vchNo,
      type: 'Payment Voucher',
      date: todayStr,
      partyName: settleBillModal.vendorName,
      category: `Vendor Payment - ${settleBillModal.vendorCategory}`,
      amount: payAmt,
      paymentMethod: settlePayMethod,
      referenceNo: settleBillModal.invoiceNumber,
      narration: `Paid ₹${payAmt} for bill #${settleBillModal.invoiceNumber}. Remaining: ₹${newRemaining}`,
      preparedBy: 'Accounts',
      sourceType: 'vendor_bill',
      sourceId: settleBillModal.id,
    };
    setLocalVouchers((prev) => [newVch, ...prev]);
    if (onAddVoucher) onAddVoucher(newVch);

    setSettleBillModal(null);
    setSettlePayAmount(0);
    setSettlePayNotes('');
    triggerToast(`Disbursed ₹${payAmt.toLocaleString('en-IN')} to ${settleBillModal.vendorName} & issued Payment Voucher ${vchNo}!`);
  };

  // Form 7: Owner Drawings & Capital Injection
  const [ownForm, setOwnForm] = useState({
    directorName: '',
    type: 'Owner Withdrawal / Drawing' as OwnerPaymentRecord['type'],
    amount: 0,
    paymentMethod: 'Bank Transfer' as PaymentMethod,
    referenceNo: '',
    notes: '',
  });

  const handleOwnerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownForm.directorName.trim() || ownForm.amount <= 0) {
      triggerToast('Please provide owner/director name and amount.');
      return;
    }

    const newOwn: OwnerPaymentRecord = {
      id: `OWN-${Date.now()}`,
      date: todayStr,
      directorName: ownForm.directorName.trim(),
      type: ownForm.type,
      amount: ownForm.amount,
      paymentMethod: ownForm.paymentMethod,
      referenceNo: ownForm.referenceNo.trim() || `OWN-${Date.now().toString().slice(-4)}`,
      notes: ownForm.notes.trim() || ownForm.type,
    };

    setLocalOwnerLedger((prev) => [newOwn, ...prev]);
    if (onAddOwnerPayment) onAddOwnerPayment(newOwn);

    // If Drawing or Remuneration, issue Payment Voucher; if Capital Injection, issue Receipt Voucher
    if (newOwn.type === 'Capital Injection') {
      const vchNo = `RV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
      const newVch: FinanceVoucherRecord = {
        id: `VCH-${Date.now()}`,
        voucherNo: vchNo,
        type: 'Receipt Voucher',
        date: newOwn.date,
        partyName: newOwn.directorName,
        category: 'Owner Capital Contribution',
        amount: newOwn.amount,
        paymentMethod: newOwn.paymentMethod,
        referenceNo: newOwn.referenceNo,
        narration: `Capital injected by ${newOwn.directorName}: ${newOwn.notes}`,
        preparedBy: 'Accounts Desk',
        sourceType: 'owner_equity',
        sourceId: newOwn.id,
      };
      setLocalVouchers((prev) => [newVch, ...prev]);
      if (onAddVoucher) onAddVoucher(newVch);
      triggerToast(`Capital injection of ₹${Number(newOwn.amount || 0).toLocaleString('en-IN')} recorded & Receipt Voucher ${vchNo} issued! (Excluded from operating revenue)`);
    } else {
      const vchNo = `PV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
      const newVch: FinanceVoucherRecord = {
        id: `VCH-${Date.now()}`,
        voucherNo: vchNo,
        type: 'Payment Voucher',
        date: newOwn.date,
        partyName: newOwn.directorName,
        category: newOwn.type,
        amount: newOwn.amount,
        paymentMethod: newOwn.paymentMethod,
        referenceNo: newOwn.referenceNo,
        narration: `${newOwn.type} for ${newOwn.directorName}: ${newOwn.notes}`,
        preparedBy: 'Accounts Desk',
        sourceType: 'owner_equity',
        sourceId: newOwn.id,
      };
      setLocalVouchers((prev) => [newVch, ...prev]);
      if (onAddVoucher) onAddVoucher(newVch);
      triggerToast(`Saved ${newOwn.type} of ₹${Number(newOwn.amount || 0).toLocaleString('en-IN')} & issued Payment Voucher ${vchNo}! (Excluded from operating expenses)`);
    }

    setOwnForm({
      directorName: '',
      type: 'Owner Withdrawal / Drawing',
      amount: 0,
      paymentMethod: 'Bank Transfer',
      referenceNo: '',
      notes: '',
    });
  };

  // Form 8: Staff Reimbursements
  const [rmForm, setRmForm] = useState({
    staffName: '',
    department: 'Housekeeping',
    title: '',
    amount: 0,
  });

  const handleStaffClaimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rmForm.staffName.trim() || !rmForm.title.trim() || rmForm.amount <= 0) {
      triggerToast('Please fill all claim fields.');
      return;
    }

    const newClaim: StaffReimbursementRecord = {
      id: `RM-${Date.now()}`,
      date: todayStr,
      staffName: rmForm.staffName.trim(),
      department: rmForm.department,
      title: rmForm.title.trim(),
      amount: rmForm.amount,
      status: 'Pending',
    };

    setLocalReimbursements((prev) => [newClaim, ...prev]);
    if (onAddReimbursement) onAddReimbursement(newClaim);

    setRmForm({
      staffName: '',
      department: 'Housekeeping',
      title: '',
      amount: 0,
    });
    triggerToast(`Logged reimbursement claim of ₹${Number(newClaim.amount || 0).toLocaleString('en-IN')} for ${newClaim.staffName}. (Pending approval, no cash deducted yet)`);
  };

  const handleApproveStaffClaim = (rm: StaffReimbursementRecord) => {
    setLocalReimbursements((prev) =>
      prev.map((item) => (item.id === rm.id ? { ...item, status: 'Approved' } : item))
    );
    if (onUpdateReimbursementStatus) onUpdateReimbursementStatus(rm.id, 'Approved');
    triggerToast(`Claim by ${rm.staffName} marked Approved. Ready for payment.`);
  };

  const handlePayStaffClaim = (rm: StaffReimbursementRecord, method: PaymentMethod = 'Cash') => {
    setLocalReimbursements((prev) =>
      prev.map((item) => (item.id === rm.id ? { ...item, status: 'Paid' } : item))
    );
    if (onUpdateReimbursementStatus) onUpdateReimbursementStatus(rm.id, 'Paid');

    const vchNo = `PV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const newVch: FinanceVoucherRecord = {
      id: `VCH-${Date.now()}`,
      voucherNo: vchNo,
      type: 'Payment Voucher',
      date: todayStr,
      partyName: `${rm.staffName} (${rm.department})`,
      category: 'Staff Expense Reimbursement',
      amount: rm.amount,
      paymentMethod: method,
      referenceNo: rm.id,
      narration: `Paid out-of-pocket claim: ${rm.title}`,
      preparedBy: 'Accounts',
      sourceType: 'reimbursement',
      sourceId: rm.id,
    };
    setLocalVouchers((prev) => [newVch, ...prev]);
    if (onAddVoucher) onAddVoucher(newVch);

    triggerToast(`Disbursed ₹${Number(rm.amount || 0).toLocaleString('en-IN')} to ${rm.staffName} & issued Payment Voucher ${vchNo}!`);
  };

  // Form 9: Daily Shift Closing
  const handleShiftClosingSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const actualCounted = computedDenominationsTotal > 0 ? computedDenominationsTotal : dcPhysicalCash;
    const diff = actualCounted - expectedShiftCash;
    const closingStatus: DailyClosingEntry['status'] = diff === 0 ? 'Balanced' : 'Discrepancy Logged';

    const newClosing: DailyClosingEntry = {
      id: `DC-${Date.now()}`,
      date: dcDate || todayStr,
      openingCash: dcOpeningCash,
      roomCashIn: shiftCashInflows.roomCash,
      posCashIn: shiftCashInflows.posCash + shiftCashInflows.miscCash,
      cashExpensesOut: shiftCashOutflows.total,
      expectedClosing: expectedShiftCash,
      physicalCounted: actualCounted,
      discrepancy: diff,
      closedBy: dcClosedBy.trim() || 'Reception Cashier',
      status: closingStatus,
    };

    callAuthoritativeBillingApi('/api/reports/daily-closing', {
      hotelId,
      date: newClosing.date,
      openingCash: newClosing.openingCash,
      actualCash: actualCounted,
      notes: dcRemarks,
      closedBy: newClosing.closedBy,
      idempotencyKey: generateIdempotencyKey('SHIFT'),
    })
      .then((saved: any) => {
        if (Array.isArray(saved?.dailyClosings)) {
          const mappedClosings: DailyClosingEntry[] = saved.dailyClosings.map((c: any) => ({
            id: c.id || `DC-${Date.now()}`,
            date: c.date || newClosing.date,
            openingCash: Number(c.openingCash || 0),
            roomCashIn: Number(c.roomCashIn ?? c.cashIn ?? newClosing.roomCashIn),
            posCashIn: Number(c.posCashIn ?? newClosing.posCashIn),
            cashExpensesOut: Number(c.cashExpensesOut ?? c.cashOut ?? newClosing.cashExpensesOut),
            expectedClosing: Number(c.expectedClosing ?? c.closingCashSystem ?? newClosing.expectedClosing),
            physicalCounted: Number(c.physicalCounted ?? c.closingCashActual ?? actualCounted),
            discrepancy: Number(c.discrepancy ?? c.variance ?? diff),
            closedBy: c.closedBy || newClosing.closedBy,
            status: (Math.abs(Number(c.discrepancy ?? c.variance ?? 0)) <= 0.01 ? 'Balanced' : 'Discrepancy Logged') as DailyClosingEntry['status'],
          }));
          setLocalDailyClosings(mappedClosings);
          publishAuthoritativeStatePatch({
            hotelId: saved.hotelId || hotelId,
            stateRevision: saved.stateRevision,
            dailyClosings: saved.dailyClosings,
            auditLogs: saved.auditLogs,
          });
        } else {
          setLocalDailyClosings((prev) => [newClosing, ...prev]);
        }
        setAuthReload((n) => n + 1);
        triggerToast(
          `Shift Cash Closing saved on the server for ${newClosing.date}. Status: ${saved?.closing?.status || closingStatus}.`
        );
      })
      .catch((err: any) => {
        triggerToast(err?.message || 'Server rejected the shift closing. The drawer total was not stored.');
      });
  };

  const SUB_TABS = [
    { id: 'dashboard', label: 'Finance Overview' },
    { id: 'income', label: `Income Ledger (${allIncomeTransactions.length})` },
    { id: 'expenses', label: `Expense Register (${filteredExpenses.length})` },
    { id: 'petty_cash', label: `Petty Cash Drawer (₹${availablePettyCashBalance.toLocaleString('en-IN')})` },
    { id: 'cash_bank', label: `Cash & Bank A/c (${effectiveAccounts.length})` },
    { id: 'vouchers_payment', label: `Payment Vouchers (${paymentVouchers.length})` },
    { id: 'vouchers_receipt', label: `Receipt Vouchers (${receiptVouchers.length})` },
    { id: 'vendors', label: `Vendor Payments (${filteredVendorBills.length})` },
    { id: 'owner_payments', label: `Owner Drawings & Capital (${filteredOwnerLedger.length})` },
    { id: 'reimbursements', label: `Staff Reimbursements (${filteredReimbursements.length})` },
    { id: 'daily_closing', label: `Daily Shift Closing (${filteredDailyClosings.length})` },
    { id: 'pl_reports', label: 'P&L & 5% GST Summary' },
  ];

  return {
    vendorBillForm,
    setVendorBillForm,
    settleBillModal,
    setSettleBillModal,
    settlePayAmount,
    setSettlePayAmount,
    settlePayMethod,
    setSettlePayMethod,
    settlePayNotes,
    setSettlePayNotes,
    handleVendorBillSubmit,
    handleExecuteSettleBill,
    ownForm,
    setOwnForm,
    handleOwnerSubmit,
    rmForm,
    setRmForm,
    handleStaffClaimSubmit,
    handleApproveStaffClaim,
    handlePayStaffClaim,
    handleShiftClosingSubmit,
    SUB_TABS,
  };
}
