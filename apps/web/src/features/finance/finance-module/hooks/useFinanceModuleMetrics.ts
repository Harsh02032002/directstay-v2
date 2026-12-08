/* eslint-disable react-hooks/exhaustive-deps */
import { useMemo, useState } from 'react';
import { CashBankAccountRecord } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { createDaybookExportHandlers } from '../utils/daybookExport';

export function useFinanceModuleMetrics(ctx: any): any {
  const {
    todayStr,
    datePreset,
    fromDate,
    toDate,
    daybookSearch,
    daybookTypeFilter,
    inSelectedRange,
    authHub,
    authHubStatus,
    localExpenses,
    localPettyCash,
    localVouchers,
    localOwnerLedger,
    localReimbursements,
    localDailyClosings,
    localVendorBills,
    baseAccounts,
    allIncomeTransactions,
  } = ctx;

  // Date-filtered collections for all Finance Hub views
  const filteredExpenses = useMemo(() => {
    return localExpenses.filter((e) => inSelectedRange(e.date)).sort((a, b) => b.date.localeCompare(a.date));
  }, [localExpenses, datePreset, fromDate, toDate]);

  const filteredPettyCash = useMemo(() => {
    return localPettyCash.filter((p) => inSelectedRange(p.date));
  }, [localPettyCash, datePreset, fromDate, toDate]);

  const filteredVouchers = useMemo(() => {
    return localVouchers.filter((v) => inSelectedRange(v.date));
  }, [localVouchers, datePreset, fromDate, toDate]);

  const filteredOwnerLedger = useMemo(() => {
    return localOwnerLedger.filter((o) => inSelectedRange(o.date));
  }, [localOwnerLedger, datePreset, fromDate, toDate]);

  const filteredReimbursements = useMemo(() => {
    return localReimbursements.filter((r) => inSelectedRange(r.date));
  }, [localReimbursements, datePreset, fromDate, toDate]);

  const filteredDailyClosings = useMemo(() => {
    return localDailyClosings.filter((dc) => inSelectedRange(dc.date));
  }, [localDailyClosings, datePreset, fromDate, toDate]);

  const filteredVendorBills = useMemo(() => {
    return localVendorBills.filter((vb) => inSelectedRange(vb.invoiceDate || vb.dueDate));
  }, [localVendorBills, datePreset, fromDate, toDate]);

  // ===========================================================================
  // 2. LIVE OPERATIONAL EXPENSES & PURCHASES AGGREGATION
  // ===========================================================================
  // Combines:
  // - Operational Expenses from Expense Register
  // - Paid Store Inventory Purchases
  // - Settled Staff Reimbursements
  // - Unpaid Vendor Bills (as Payables, not immediate cash outflows!)
  const allOperationalExpenses = useMemo(() => {
    return filteredExpenses;
  }, [filteredExpenses]);

  // Total paid expenses (actual cash/bank outflows)
  const totalPaidExpensesOutflow = useMemo(() => {
    return filteredExpenses
      .filter((e) => e.paymentStatus !== 'Pending / Payable')
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  }, [filteredExpenses]);

  // Total unpaid expenses (outstanding accounts payable)
  const totalUnpaidExpensesPayable = useMemo(() => {
    return filteredExpenses
      .filter((e) => e.paymentStatus === 'Pending / Payable')
      .reduce((s, e) => s + (Number(e.amount) || 0) - (Number(e.amountPaid) || 0), 0);
  }, [filteredExpenses]);

  // Input Tax Credit (ITC) from eligible paid expenses & bills
  const totalExpenseGstItc = useMemo(() => {
    return filteredExpenses.reduce((s, e) => s + (Number(e.gstAmount) || 0), 0);
  }, [filteredExpenses]);

  // ===========================================================================
  // 3. PETTY CASH DRAWER (REAL IMPREST SYSTEM & PASSBOOK)
  // ===========================================================================
  // Replenishments are internal transfers! They add float to drawer.
  // Spend entries are small cash disbursements (including expenses auto-deducted from Petty Cash).
  const pettyCashReplenishments = useMemo(() => {
    return filteredPettyCash
      .filter((p) => p.type === 'Inflow' || p.isReplenishment || p.category.toLowerCase().includes('float'))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  }, [filteredPettyCash]);

  const pettyCashSpends = useMemo(() => {
    return filteredPettyCash
      .filter((p) => p.type === 'Outflow' && !p.isReplenishment && !p.category.toLowerCase().includes('float'))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  }, [filteredPettyCash]);

  const directPettyCashSpendsOnly = useMemo(() => {
    return filteredPettyCash
      .filter(
        (p) =>
          p.type === 'Outflow' &&
          !p.isReplenishment &&
          !p.category.toLowerCase().includes('float') &&
          !String(p.notes || '').startsWith('Expense #')
      )
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  }, [filteredPettyCash]);

  const availablePettyCashBalance = pettyCashReplenishments - pettyCashSpends;

  // Running balance passbook
  const pettyCashPassbook = useMemo(() => {
    const chronological = [...filteredPettyCash].reverse();
    let run = 0;
    const items = chronological.map((p) => {
      const isIn = p.type === 'Inflow' || Boolean(p.isReplenishment) || p.category.toLowerCase().includes('float');
      run += isIn ? Number(p.amount) || 0 : -(Number(p.amount) || 0);
      return { ...p, isIn, runningBalance: run };
    });
    return items.reverse();
  }, [filteredPettyCash]);

  // ===========================================================================
  // 4. OWNER DRAWINGS & CAPITAL LEDGER (SEPARATE FROM OPERATING P&L)
  // ===========================================================================
  const totalCapitalInjections = useMemo(() => {
    return filteredOwnerLedger
      .filter((o) => o.type === 'Capital Injection')
      .reduce((s, o) => s + (Number(o.amount) || 0), 0);
  }, [filteredOwnerLedger]);

  const totalOwnerDrawingsOutflow = useMemo(() => {
    return filteredOwnerLedger
      .filter((o) => o.type !== 'Capital Injection')
      .reduce((s, o) => s + (Number(o.amount) || 0), 0);
  }, [filteredOwnerLedger]);

  // ===========================================================================
  // 5. STAFF REIMBURSEMENTS (PENDING VS PAID)
  // ===========================================================================
  const totalPaidReimbursements = useMemo(() => {
    return filteredReimbursements
      .filter((r) => r.status === 'Paid')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0);
  }, [filteredReimbursements]);

  const totalPendingReimbursements = useMemo(() => {
    return filteredReimbursements
      .filter((r) => r.status === 'Pending' || r.status === 'Approved')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0);
  }, [filteredReimbursements]);

  // ===========================================================================
  // 6. TOTAL COLLECTIONS, REVENUE, EXPENSES & NET LIQUIDITY
  // ===========================================================================
  // Total Hotel Collections (Actual money collected across all modules)
  const totalHotelCollections =
    authHubStatus === 'ready' && authHub?.financialSummary
      ? r2(authHub.financialSummary.profitability.totalOperatingCashInflow)
      : 0;

  const blockedHubBilling = {
    operatingRevenueBreakdown: {
      roomPreTax: 0,
      roomAddOnsPreTax: 0,
      counterPosPreTax: 0,
      counterLaundryPreTax: 0,
      miscPreTax: 0,
      refunds: 0,
      totalPreTax: 0,
    },
    totalOperatingRevenue: 0,
    gstBreakdown: {
      outputTaxable: 0,
      outputCgst: 0,
      outputSgst: 0,
      totalOutputGst: 0,
      inputTaxable: 0,
      inputCgst: 0,
      inputSgst: 0,
      totalInputItc: 0,
      netGstPayable: 0,
      itcCarriedForward: 0,
    },
    totalBillingGross: 0,
    pendingDueItems: [] as Array<{ id: string; bookingNo: string; customerName: string; dueAmount: number }>,
    totalPendingBalanceDue: 0,
    receivedInRangeForRangeBills: 0,
    priorPeriodPaymentsApplied: 0,
    otherPeriodBillsSettledInRange: 0,
    excessPaymentsOnRangeBills: 0,
    allDatesPendingBalanceDue: 0,
    allDatesPendingCount: 0,
    allDatesPendingDueItems: [] as Array<{
      id: string;
      bookingNo: string;
      customerName: string;
      dueAmount: number;
      roomNumbers?: string[];
      checkInDate?: string;
      checkOutDate?: string;
      stayStatus?: 'In-House' | 'Checked Out' | 'Confirmed';
      billTotal?: number;
      paidAmount?: number;
    }>,
    activeInHousePendingDue: 0,
    activeInHousePendingCount: 0,
  };
  const financeHubBilling =
    authHubStatus === 'ready' && authHub?.billingSummary ? authHub.billingSummary : blockedHubBilling;

  const operatingRevenueBreakdown = financeHubBilling.operatingRevenueBreakdown;
  const totalOperatingRevenue = financeHubBilling.totalOperatingRevenue;
  const pendingDueBookings = financeHubBilling.pendingDueItems;
  const totalPendingBalanceDue = financeHubBilling.totalPendingBalanceDue;
  const allDatesPendingDueItems = Array.isArray(financeHubBilling.allDatesPendingDueItems)
    ? financeHubBilling.allDatesPendingDueItems
    : pendingDueBookings;
  const allDatesPendingBalanceDue = Number(financeHubBilling.allDatesPendingBalanceDue ?? totalPendingBalanceDue) || 0;
  const allDatesPendingCount = Number(financeHubBilling.allDatesPendingCount ?? allDatesPendingDueItems.length) || 0;
  const activeInHousePendingDue = Number(financeHubBilling.activeInHousePendingDue || 0);
  const activeInHousePendingCount = Number(financeHubBilling.activeInHousePendingCount || 0);
  const checkedOutPendingDue = Math.max(0, r2(allDatesPendingBalanceDue - activeInHousePendingDue));
  const checkedOutPendingCount = Math.max(0, allDatesPendingCount - activeInHousePendingCount);
  const isDateRangeFiltered = Boolean(fromDate || toDate) && datePreset !== 'all';

  // Total Operating Expenses (Paid operational expenses + paid staff claims + direct petty spend)
  // CRITICAL: Owner drawings are excluded, and expenses already deducted from Petty Cash are not double-counted!
  const totalOperatingExpenses =
    authHubStatus === 'ready' && authHub?.financialSummary
      ? r2(authHub.financialSummary.expenses.totalOperatingExpensesAccrued)
      : 0;

  // GOP & EBITDA
  const grossOperatingProfit = r2(totalOperatingRevenue - totalOperatingExpenses);
  const ebitdaMarginPercent =
    totalOperatingRevenue > 0 ? Math.round((grossOperatingProfit / totalOperatingRevenue) * 100) : 0;

  // Mode-wise Inflows & Outflows
  const localModeBreakdown = useMemo(() => {
    const map: Record<string, { inflow: number; outflow: number }> = {
      Cash: { inflow: 0, outflow: 0 },
      UPI: { inflow: 0, outflow: 0 },
      Card: { inflow: 0, outflow: 0 },
      'Bank Transfer': { inflow: 0, outflow: 0 },
    };

    const normalizeMode = (m?: string): 'Cash' | 'UPI' | 'Card' | 'Bank Transfer' => {
      if (!m) return 'Cash';
      const low = m.toLowerCase();
      if (low.includes('upi')) return 'UPI';
      if (low.includes('card')) return 'Card';
      if (low.includes('bank') || low.includes('neft') || low.includes('cheque') || low.includes('online'))
        return 'Bank Transfer';
      return 'Cash';
    };

    // Inflows from all income transactions
    allIncomeTransactions.forEach((t) => {
      const mode = normalizeMode(t.paymentMode);
      if (t.amount >= 0) {
        map[mode].inflow += t.amount;
      } else {
        // Refund outflow
        map[mode].outflow += Math.abs(t.amount);
      }
    });

    // Inflows from Owner Capital Injections
    filteredOwnerLedger.forEach((ol) => {
      const mode = normalizeMode(ol.paymentMethod);
      if (ol.type === 'Capital Injection') {
        map[mode].inflow += Number(ol.amount) || 0;
      } else {
        map[mode].outflow += Number(ol.amount) || 0;
      }
    });

    // Outflows from Paid Operational Expenses
    filteredExpenses.forEach((e) => {
      if (e.paymentStatus !== 'Pending / Payable') {
        const mode = normalizeMode(e.paymentMethod);
        map[mode].outflow += Number(e.amount) || 0;
      }
    });

    // Outflows from Direct Petty Cash Spend (excluding expense-synced entries so they aren't double-counted)
    map.Cash.outflow += directPettyCashSpendsOnly;

    // Outflows from Paid Staff Reimbursements
    filteredReimbursements.forEach((r) => {
      if (r.status === 'Paid') {
        map.Cash.outflow += Number(r.amount) || 0;
      }
    });

    // Outflows from Paid Vendor Bills
    filteredVendorBills.forEach((vb) => {
      if (Array.isArray(vb.payments) && vb.payments.length > 0) {
        vb.payments.forEach((p) => {
          const mode = normalizeMode(p.paymentMethod);
          map[mode].outflow += Number(p.amount) || 0;
        });
      } else if ((Number(vb.paidAmount) || 0) > 0) {
        map['Bank Transfer'].outflow += Number(vb.paidAmount) || 0;
      }
    });

    // Outflows from Standalone Manual Payment Vouchers
    filteredVouchers.forEach((v) => {
      if (
        v.type === 'Payment Voucher' &&
        v.sourceType === 'manual_voucher' &&
        (Number(v.amount) || 0) > 0
      ) {
        const mode = normalizeMode(v.paymentMethod);
        map[mode].outflow += Number(v.amount) || 0;
      }
    });

    return map;
  }, [
    allIncomeTransactions,
    filteredOwnerLedger,
    filteredExpenses,
    directPettyCashSpendsOnly,
    filteredReimbursements,
    filteredVendorBills,
    filteredVouchers,
  ]);

  const zeroMode = { inflow: 0, outflow: 0 };
  const serverMethods =
    authHubStatus === 'ready'
      ? authHub?.financialSummary?.cashAndBank?.operatingByMethod ||
        authHub?.financialSummary?.cashAndBank?.byMethod
      : null;
  const modeBreakdown = serverMethods
    ? {
        Cash: serverMethods.Cash || zeroMode,
        UPI: serverMethods.UPI || zeroMode,
        Card: serverMethods.Card || zeroMode,
        'Bank Transfer': {
          inflow: r2((serverMethods['Bank Transfer']?.inflow || 0) + (serverMethods.Cheque?.inflow || 0)),
          outflow: r2((serverMethods['Bank Transfer']?.outflow || 0) + (serverMethods.Cheque?.outflow || 0)),
        },
      }
    : { Cash: zeroMode, UPI: zeroMode, Card: zeroMode, 'Bank Transfer': zeroMode };

  // Live effective accounts with real-time Inflows, Outflows & Current Balance from modeBreakdown
  const effectiveAccounts: CashBankAccountRecord[] = useMemo(() => {
    const typeCounts: Record<string, number> = {};
    baseAccounts.forEach((a) => {
      typeCounts[a.accountType] = (typeCounts[a.accountType] || 0) + 1;
    });

    const firstIdByType: Record<string, string> = {};
    baseAccounts.forEach((a) => {
      if (!firstIdByType[a.accountType]) firstIdByType[a.accountType] = a.id;
    });

    return baseAccounts.map((acc) => {
      const isPrimaryForType = firstIdByType[acc.accountType] === acc.id;
      let modeIn = 0;
      let modeOut = 0;
      if (isPrimaryForType) {
        if (acc.accountType === 'Cash Drawer') {
          modeIn = modeBreakdown.Cash.inflow;
          modeOut = modeBreakdown.Cash.outflow;
        } else if (acc.accountType === 'Bank Account') {
          modeIn = modeBreakdown['Bank Transfer'].inflow;
          modeOut = modeBreakdown['Bank Transfer'].outflow;
        } else if (acc.accountType === 'UPI Merchant') {
          modeIn = modeBreakdown.UPI.inflow;
          modeOut = modeBreakdown.UPI.outflow;
        } else if (acc.accountType === 'POS Card Terminal') {
          modeIn = modeBreakdown.Card.inflow;
          modeOut = modeBreakdown.Card.outflow;
        }
      }

      const totalIn = (Number(acc.inflowTotal) || 0) + modeIn;
      const totalOut = (Number(acc.outflowTotal) || 0) + modeOut;
      const openBal = Number(acc.openingBalance) || 0;
      const liveBal = openBal + totalIn - totalOut;

      return {
        ...acc,
        openingBalance: openBal,
        inflowTotal: totalIn,
        outflowTotal: totalOut,
        currentBalance: liveBal,
      };
    });
  }, [baseAccounts, modeBreakdown]);

  // Cash Balance & Bank Balance
  const totalCashBalance = useMemo(() => {
    const cashOpening = baseAccounts
      .filter((a) => a.accountType === 'Cash Drawer')
      .reduce((s, a) => s + (Number(a.openingBalance) || 0), 0);
    return cashOpening + modeBreakdown.Cash.inflow - modeBreakdown.Cash.outflow;
  }, [baseAccounts, modeBreakdown.Cash]);

  const totalBankBalance = useMemo(() => {
    const bankOpening = baseAccounts
      .filter((a) => a.accountType === 'Bank Account' || a.accountType === 'UPI Merchant' || a.accountType === 'POS Card Terminal')
      .reduce((s, a) => s + (Number(a.openingBalance) || 0), 0);
    const bankIn = modeBreakdown['Bank Transfer'].inflow + modeBreakdown.UPI.inflow + modeBreakdown.Card.inflow;
    const bankOut = modeBreakdown['Bank Transfer'].outflow + modeBreakdown.UPI.outflow + modeBreakdown.Card.outflow;
    return bankOpening + bankIn - bankOut;
  }, [baseAccounts, modeBreakdown]);

  const netLiquidity = totalCashBalance + totalBankBalance + availablePettyCashBalance;

  // ===========================================================================
  // 7. VOUCHERS LISTS (PAYMENT & RECEIPT)
  // ===========================================================================
  const paymentVouchers = useMemo(() => {
    return filteredVouchers.filter((v) => v.type === 'Payment Voucher').sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredVouchers]);

  const receiptVouchers = useMemo(() => {
    return filteredVouchers.filter((v) => v.type === 'Receipt Voucher').sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredVouchers]);

  // ===========================================================================
  // 8. VENDOR BILLS & OUTSTANDING PAYABLES
  // ===========================================================================
  const totalOutstandingVendorPayables = useMemo(() => {
    return filteredVendorBills.reduce((s, b) => s + (Number(b.remainingPayable) || 0), 0);
  }, [filteredVendorBills]);

  // ===========================================================================
  // 9. DAILY SHIFT CLOSING CALCULATIONS
  // ===========================================================================
  const [dcDate, setDcDate] = useState(todayStr);
  const [dcOpeningCash, setDcOpeningCash] = useState<number>(0);
  const [dcPhysicalCash, setDcPhysicalCash] = useState<number>(0);
  const [dcClosedBy, setDcClosedBy] = useState('Front Desk Cashier');
  const [dcRemarks, setDcRemarks] = useState('');
  const [dcDenominations, setDcDenominations] = useState<{ [denom: string]: number }>({
    '500': 0,
    '200': 0,
    '100': 0,
    '50': 0,
    '20': 0,
    '10': 0,
    coins: 0,
  });

  // Calculate actual shift cash flows for dcDate
  const shiftCashInflows = useMemo(() => {
    const roomCash = allIncomeTransactions
      .filter((t) => t.date === dcDate && t.sourceModule === 'Front Desk' && t.paymentMode.toLowerCase() === 'cash' && t.amount > 0)
      .reduce((s, t) => s + t.amount, 0);
    const posCash = allIncomeTransactions
      .filter((t) => t.date === dcDate && t.sourceModule === 'POS Restaurant' && t.paymentMode.toLowerCase() === 'cash')
      .reduce((s, t) => s + t.amount, 0);
    const miscCash = allIncomeTransactions
      .filter((t) => t.date === dcDate && (t.sourceModule === 'Miscellaneous Income' || t.sourceModule === 'Laundry & Guest Services') && t.paymentMode.toLowerCase() === 'cash')
      .reduce((s, t) => s + t.amount, 0);
    return { roomCash, posCash, miscCash, total: roomCash + posCash + miscCash };
  }, [allIncomeTransactions, dcDate]);

  const shiftCashOutflows = useMemo(() => {
    const refundsCash = Math.abs(
      allIncomeTransactions
        .filter((t) => t.date === dcDate && t.isRefund && t.paymentMode.toLowerCase() === 'cash')
        .reduce((s, t) => s + t.amount, 0)
    );
    const expensesCash = localExpenses
      .filter((e) => e.date === dcDate && e.paymentStatus !== 'Pending / Payable' && e.paymentMethod.toLowerCase() === 'cash')
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    const pettyCashDisbursed = localPettyCash
      .filter((p) => {
        if (p.date !== dcDate || p.type !== 'Outflow') return false;
        const id = String(p.id || '');
        const notes = String(p.notes || '');
        const srcType = String((p as any).sourceType || '');
        // Exclude auto-mirrored expense outflows so cash expenses are not double-deducted
        if (srcType === 'expense' || id.startsWith('PC-EXP-') || /^Expense\s+#/i.test(notes)) {
          return false;
        }
        return true;
      })
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    return { refundsCash, expensesCash, pettyCashDisbursed, total: refundsCash + expensesCash + pettyCashDisbursed };
  }, [allIncomeTransactions, localExpenses, localPettyCash, dcDate]);

  const expectedShiftCash = dcOpeningCash + shiftCashInflows.total - shiftCashOutflows.total;
  const shiftCashVariance = dcPhysicalCash - expectedShiftCash;

  // Auto-calculate counted cash from denominations if entered
  const computedDenominationsTotal = useMemo(() => {
    return (
      (dcDenominations['500'] || 0) * 500 +
      (dcDenominations['200'] || 0) * 200 +
      (dcDenominations['100'] || 0) * 100 +
      (dcDenominations['50'] || 0) * 50 +
      (dcDenominations['20'] || 0) * 20 +
      (dcDenominations['10'] || 0) * 10 +
      (dcDenominations.coins || 0)
    );
  }, [dcDenominations]);

  // ===========================================================================
  // 10. GST SUMMARY & INPUT TAX CREDIT (ACTIVE INVOICES AUTHORITATIVE — NO POS DOUBLE COUNT!)
  // ===========================================================================
  const gstBreakdown = financeHubBilling.gstBreakdown;

  // Hotel Hisaab Totals & Date-Wise Daybook Ledger
  const totalBillingGross = financeHubBilling.totalBillingGross;
  const netReceivedMinusExpenses = useMemo(
    () => r2(totalHotelCollections - totalOperatingExpenses),
    [totalHotelCollections, totalOperatingExpenses]
  );

  const daybookEntries = useMemo(() => {
    const entries: Array<{
      id: string;
      date: string;
      particulars: string;
      subDetail: string;
      refNo: string;
      paymentMode: string;
      moneyIn: number;
      moneyOut: number;
    }> = [];

    // 1. All Income & Guest Refunds
    allIncomeTransactions.forEach((tx) => {
      if (tx.amount >= 0) {
        entries.push({
          id: `in-${tx.id}`,
          date: tx.date,
          particulars: tx.partyName,
          subDetail: `${tx.category} (${tx.sourceModule})`,
          refNo: tx.refNo,
          paymentMode: tx.paymentMode || 'Cash',
          moneyIn: r2(tx.amount),
          moneyOut: 0,
        });
      } else {
        entries.push({
          id: `ref-${tx.id}`,
          date: tx.date,
          particulars: tx.partyName,
          subDetail: tx.category || 'Guest Refund',
          refNo: tx.refNo,
          paymentMode: tx.paymentMode || 'UPI',
          moneyIn: 0,
          moneyOut: r2(Math.abs(tx.amount)),
        });
      }
    });

    // 2. Paid Operational Expenses
    filteredExpenses.forEach((e) => {
      if (e.paymentStatus === 'Pending / Payable') return;
      entries.push({
        id: `exp-${e.id}`,
        date: e.date,
        particulars: `${e.category} — ${e.vendorName}`,
        subDetail: e.description || e.department,
        refNo: e.invoiceNumber || e.expenseNo,
        paymentMode: e.paymentMethod || 'Cash',
        moneyIn: 0,
        moneyOut: r2(Number(e.amount) || 0),
      });
    });

    // 3. Direct Petty Cash Outflows (not already synced from an Expense)
    filteredPettyCash.forEach((pc) => {
      if (
        pc.type === 'Outflow' &&
        !pc.isReplenishment &&
        !pc.category.toLowerCase().includes('float') &&
        !String(pc.notes || '').startsWith('Expense #')
      ) {
        entries.push({
          id: `pc-${pc.id}`,
          date: pc.date,
          particulars: `Petty Cash: ${pc.category}${pc.paidTo ? ` — ${pc.paidTo}` : ''}`,
          subDetail: pc.notes || `Handled by ${pc.handler}`,
          refNo: pc.receiptReference || pc.id,
          paymentMode: 'Cash',
          moneyIn: 0,
          moneyOut: r2(Number(pc.amount) || 0),
        });
      }
    });

    // 4. Paid Staff Reimbursements
    filteredReimbursements.forEach((rm) => {
      if (rm.status !== 'Paid') return;
      entries.push({
        id: `rm-${rm.id}`,
        date: rm.date,
        particulars: `Staff Claim: ${rm.staffName} (${rm.department})`,
        subDetail: rm.title,
        refNo: rm.id,
        paymentMode: 'Cash',
        moneyIn: 0,
        moneyOut: r2(Number(rm.amount) || 0),
      });
    });

    return entries.sort((a, b) => b.date.localeCompare(a.date));
  }, [allIncomeTransactions, filteredExpenses, filteredPettyCash, filteredReimbursements]);

  const filteredDaybookEntries = useMemo(() => {
    const q = daybookSearch.toLowerCase().trim();
    return daybookEntries.filter((row) => {
      if (daybookTypeFilter === 'in' && !(row.moneyIn > 0)) return false;
      if (daybookTypeFilter === 'out' && !(row.moneyOut > 0)) return false;
      if (!q) return true;
      return (
        row.particulars.toLowerCase().includes(q) ||
        row.subDetail.toLowerCase().includes(q) ||
        row.refNo.toLowerCase().includes(q) ||
        row.paymentMode.toLowerCase().includes(q) ||
        row.date.includes(q)
      );
    });
  }, [daybookEntries, daybookSearch, daybookTypeFilter]);

  const { handleExportDaybookCsv, handlePrintDaybook } = createDaybookExportHandlers({ todayStr, totalHotelCollections, totalPendingBalanceDue, allDatesPendingBalanceDue, isDateRangeFiltered, totalOperatingExpenses, totalBillingGross, netReceivedMinusExpenses, filteredDaybookEntries });

  return {
    filteredExpenses,
    filteredPettyCash,
    filteredVouchers,
    filteredOwnerLedger,
    filteredReimbursements,
    filteredDailyClosings,
    filteredVendorBills,
    allOperationalExpenses,
    totalPaidExpensesOutflow,
    totalUnpaidExpensesPayable,
    totalExpenseGstItc,
    pettyCashReplenishments,
    pettyCashSpends,
    directPettyCashSpendsOnly,
    availablePettyCashBalance,
    pettyCashPassbook,
    totalCapitalInjections,
    totalOwnerDrawingsOutflow,
    totalPaidReimbursements,
    totalPendingReimbursements,
    totalHotelCollections,
    blockedHubBilling,
    financeHubBilling,
    operatingRevenueBreakdown,
    totalOperatingRevenue,
    pendingDueBookings,
    totalPendingBalanceDue,
    allDatesPendingDueItems,
    allDatesPendingBalanceDue,
    allDatesPendingCount,
    activeInHousePendingDue,
    activeInHousePendingCount,
    checkedOutPendingDue,
    checkedOutPendingCount,
    isDateRangeFiltered,
    totalOperatingExpenses,
    grossOperatingProfit,
    ebitdaMarginPercent,
    localModeBreakdown,
    zeroMode,
    serverMethods,
    modeBreakdown,
    effectiveAccounts,
    totalCashBalance,
    totalBankBalance,
    netLiquidity,
    paymentVouchers,
    receiptVouchers,
    totalOutstandingVendorPayables,
    dcDate,
    setDcDate,
    dcOpeningCash,
    setDcOpeningCash,
    dcPhysicalCash,
    setDcPhysicalCash,
    dcClosedBy,
    setDcClosedBy,
    dcRemarks,
    setDcRemarks,
    dcDenominations,
    setDcDenominations,
    shiftCashInflows,
    shiftCashOutflows,
    expectedShiftCash,
    shiftCashVariance,
    computedDenominationsTotal,
    gstBreakdown,
    totalBillingGross,
    netReceivedMinusExpenses,
    daybookEntries,
    filteredDaybookEntries,
    handleExportDaybookCsv,
    handlePrintDaybook,
  };
}
