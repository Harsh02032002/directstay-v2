import React, { useEffect, useState } from 'react';
import { Building2, Bed, Users, ShieldCheck, Crown, FileText, DollarSign, PieChart } from 'lucide-react';
import { Hotel, OwnerDirectorPayment, SubscriptionInvoice } from '@directstay/shared/types/pms';
import { computeHotelFinancialSummary, isCapitalContributionType } from '@directstay/shared/billing/financeEngine';
import { fetchAuthoritativeBillingApi, hasAuthSessionToken } from '../../../../data/billingApi';
import { showToast as triggerGlobalToast } from '@directstay/shared/lib/toast';
import type { HotelOwnerSubTab, HotelOwnerViewProps } from '../shared';
import { zeroDisplayedFinance } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useHotelOwnerState({
  activeSubTab,
  onSelectSubTab,
  hotel,
  packages = [],
  rooms = [],
  bookings = [],
  checkins = [],
  invoices = [],
  expenses = [],
  posOrders = [],
  inventoryPurchases = [],
  pettyCash = [],
  cashBankAccounts = [],
  vouchers = [],
  vendors = [],
  reimbursements = [],
  staff = [],
  ownerPayments = [],
  auditLogs = [],
  systemWebsite,
  onUpdateHotel,
  onUpdateExpenses,
  onUpdateOwnerPayments,
  onAddAuditLog,
  onNavigateToProfile
}: HotelOwnerViewProps): any {
  const [checkoutPkgId, setCheckoutPkgId] = useState<string | undefined>(undefined);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('All');
  const [staffSearch, setStaffSearch] = useState('');

  // Property Details Form State
  const [propName, setPropName] = useState(hotel?.name || '');
  const [propOwner, setPropOwner] = useState(hotel?.ownerName || '');
  const [propPhone, setPropPhone] = useState(hotel?.phoneNumber || '');
  const [propEmail, setPropEmail] = useState(hotel?.emailAddress || '');
  const [propGst, setPropGst] = useState(hotel?.gstNumber || '');
  const [propPan, setPropPan] = useState(hotel?.panNumber || '');
  const [propWebsite, setPropWebsite] = useState(hotel?.website || '');
  const [propAddress, setPropAddress] = useState(hotel?.address || '');
  const [propCheckIn, setPropCheckIn] = useState(hotel?.checkInTime || '12:00');
  const [propCheckOut, setPropCheckOut] = useState(hotel?.checkOutTime || '11:00');

  // Owner Drawing / Capital Modal State
  const [showDrawingModal, setShowDrawingModal] = useState(false);
  const [drawingType, setDrawingType] = useState<OwnerDirectorPayment['type']>('Profit Share / Drawing');
  const [drawingAmount, setDrawingAmount] = useState('');
  const [drawingMethod, setDrawingMethod] = useState<OwnerDirectorPayment['paymentMethod']>('Bank Transfer');
  const [drawingNotes, setDrawingNotes] = useState('');

  const showToast = (msg: string) => {
    triggerGlobalToast(msg, 'success');
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const localFinanceSummary = computeHotelFinancialSummary({
    hotelId: hotel?.id || 'hotel-1',
    invoices,
    checkins,
    bookings,
    posOrders,
    expenses,
    inventoryPurchases,
    pettyCash,
    cashBankAccounts,
    vouchers,
    vendors,
    ownerPayments,
    reimbursements,
    auditLogs,
  });
  const [remoteFinanceSummary, setRemoteFinanceSummary] = useState<any>(null);
  const [ownerFinanceNote, setOwnerFinanceNote] = useState('Loading authoritative owner totals.');

  useEffect(() => {
    let cancelled = false;
    if (!hasAuthSessionToken()) {
      setRemoteFinanceSummary(null);
      setOwnerFinanceNote('Authoritative owner totals require an active session.');
      return;
    }
    const qs = new URLSearchParams();
    if (hotel?.id) qs.set('hotelId', hotel.id);
    fetchAuthoritativeBillingApi<any>(`/api/finance/summary?${qs.toString()}`)
      .then((data) => {
        if (cancelled) return;
        setRemoteFinanceSummary(data?.summary || data?.financialSummary || null);
        setOwnerFinanceNote('');
      })
      .catch((err: any) => {
        if (cancelled) return;
        setRemoteFinanceSummary(null);
        setOwnerFinanceNote(err?.message || 'Authoritative owner totals failed to load.');
      });
    return () => {
      cancelled = true;
    };
  }, [hotel?.id, invoices, expenses, ownerPayments, posOrders, bookings, checkins]);

  const financeSummary = remoteFinanceSummary || zeroDisplayedFinance(localFinanceSummary);

  const invoiceRevenue =
    financeSummary.revenue.roomRevenue +
    financeSummary.revenue.guestServicesRevenue +
    financeSummary.revenue.otherIncomeRevenue;
  const posRevenue = financeSummary.revenue.totalFnbRevenue;
  const totalRevenue = financeSummary.revenue.totalRecognizedRevenue;
  const totalExpenses = financeSummary.expenses.totalOperatingExpensesAccrued;
  const netProfit = financeSummary.profitability.netOperatingIncomeAccrual;
  const profitMargin = Math.round(financeSummary.profitability.operatingProfitMarginPct);

  // Pending Payments & Receivables (Deduplicated Single Source of Truth)
  const pendingCheckinDues = financeSummary.receivables.items
    .filter((r) => r.sourceType === 'inhouse_folio')
    .reduce((s, r) => s + r.outstandingAmount, 0);
  const unpaidInvoicesTotal = financeSummary.receivables.items
    .filter((r) => r.sourceType !== 'inhouse_folio')
    .reduce((s, r) => s + r.outstandingAmount, 0);
  const totalPendingReceivables = financeSummary.receivables.totalOutstanding;

  const pendingApprovalExpenses = expenses.filter(
    (e) => (e.approvalStatus || e.status) === 'Pending' && !e.isDemoData
  );
  const unpaidVendorExpenses = expenses.filter(
    (e) =>
      (e.approvalStatus || e.status || 'Approved') === 'Approved' &&
      (e.paymentStatus || 'Unpaid') !== 'Paid' &&
      !e.isDemoData
  );

  // Occupancy Metrics
  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.status === 'Occupied').length;
  const reservedRooms = rooms.filter((r) => r.status === 'Reserved').length;
  const availableRooms = rooms.filter((r) => r.status === 'Available').length;
  const occupancyRate = totalRooms > 0 ? Math.round(((occupiedRooms + reservedRooms) / totalRooms) * 100) : 0;
  const avgRoomRate =
    totalRooms > 0 ? Math.round(rooms.reduce((sum, r) => sum + (Number(r.rate) || 0), 0) / totalRooms) : 0;
  const revPar = Math.round((avgRoomRate * occupancyRate) / 100);

  // Active Subscription Package
  const activePackage =
    packages.find((p) => p.id === hotel?.packageId) ||
    packages[0] || {
      id: 'pkg-premium',
      name: 'Premium Growth',
      priceMonthly: 1899,
      priceYearly: 14000,
      maxRooms: 30
    };

  const handleSavePropertyDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!propName.trim()) {
      triggerGlobalToast('Property Name is required.', 'warning');
      return;
    }
    const updated: Hotel = {
      ...hotel,
      name: propName.trim(),
      ownerName: propOwner.trim(),
      phoneNumber: propPhone.trim(),
      emailAddress: propEmail.trim(),
      gstNumber: propGst.trim(),
      panNumber: propPan.trim(),
      website: propWebsite.trim(),
      address: propAddress.trim(),
      checkInTime: propCheckIn.trim(),
      checkOutTime: propCheckOut.trim()
    };
    onUpdateHotel(updated);
    onAddAuditLog('Owner Updated Property Details', `Updated property profile for ${updated.name}`);
    showToast('Property details saved and synced to MongoDB Atlas.');
  };

  const handleExpenseDecision = (expenseId: string, decision: 'Approved' | 'Rejected') => {
    const target = expenses.find((e) => e.id === expenseId);
    if (!target) return;

    const todayStr = getTodayIst();
    const nowDisplay = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const prevPayStatus = target.paymentStatus || 'Unpaid';
    const paidAmt = prevPayStatus === 'Paid' ? target.amount : Number(target.amountPaid || 0);
    const outAmt = decision === 'Rejected' ? 0 : Math.max(0, target.amount - paidAmt);

    const updated = expenses.map((e) =>
      e.id === expenseId
        ? {
            ...e,
            approvalStatus: decision,
            status: decision,
            approvedBy: `${hotel?.ownerName || 'Hotel Owner'} (Owner)`,
            approvedDate: todayStr,
            paymentStatus: decision === 'Rejected' ? 'Unpaid' : prevPayStatus,
            amountPaid: paidAmt,
            outstandingAmount: outAmt,
            auditHistory: [
              ...(Array.isArray(e.auditHistory) ? e.auditHistory : []),
              {
                action: `Owner ${decision} Expense`,
                status: `${decision} / ${decision === 'Rejected' ? 'Unpaid' : prevPayStatus}`,
                performedBy: `${hotel?.ownerName || 'Hotel Owner'} (Owner)`,
                dateTime: nowDisplay,
                notes:
                  decision === 'Approved'
                    ? 'Approved by Owner (Remains in Accounts Payable until paid)'
                    : 'Rejected by Owner',
              },
            ],
          }
        : e
    );
    onUpdateExpenses(updated);
    onAddAuditLog(
      `Owner ${decision} Expense`,
      `${decision} expense "${target.description}" of ₹${Number(target.amount || 0).toLocaleString('en-IN')} [Payment: ${decision === 'Rejected' ? 'Unpaid' : prevPayStatus}]`
    );
    showToast(
      decision === 'Approved'
        ? `Expense ${target.expenseNo || target.id} Approved (Queued in Accounts Payable).`
        : `Expense ${target.expenseNo || target.id} Rejected.`
    );
  };

  const handleAddOwnerPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(drawingAmount);
    if (!amt || amt <= 0) {
      triggerGlobalToast('Please enter a valid positive amount.', 'warning');
      return;
    }
    const isCapital = isCapitalContributionType(drawingType);
    const newRecord: OwnerDirectorPayment = {
      id: `own-pay-${Date.now()}`,
      hotelId: hotel.id,
      date: getTodayIst(),
      directorName: hotel.ownerName || 'Property Owner',
      category: isCapital ? 'Capital Contribution' : 'Owner Drawing',
      type: drawingType,
      amount: amt,
      paymentMethod: drawingMethod,
      notes: drawingNotes.trim() || `${drawingType} recorded by Owner`,
      referenceNo: `OWN-${Date.now().toString().slice(-6)}`,
      createdBy: `${hotel.ownerName || 'Property Owner'} (Owner)`,
    };
    onUpdateOwnerPayments([newRecord, ...ownerPayments]);
    onAddAuditLog(
      isCapital ? 'Owner Capital Contribution Recorded' : 'Owner Drawing Recorded',
      `${drawingType} of ₹${amt.toLocaleString('en-IN')} via ${drawingMethod} (Non-Operating Equity Movement)`
    );
    setDrawingAmount('');
    setDrawingNotes('');
    setShowDrawingModal(false);
    showToast(`${drawingType} of ₹${amt.toLocaleString('en-IN')} saved to Owner Equity Ledger.`);
  };

  const [viewingSubInvoice, setViewingSubInvoice] = useState<SubscriptionInvoice | null>(null);
  const [showRenewRequestModal, setShowRenewRequestModal] = useState(false);
  const [renewPlanCycle, setRenewPlanCycle] = useState<'Monthly' | 'HalfYearly' | 'Yearly'>('Yearly');
  const [renewPkgId, setRenewPkgId] = useState<string>(hotel?.packageId || '');
  const [renewPkgName, setRenewPkgName] = useState<string>('Premium Property Pack');
  const [renewBasePrice, setRenewBasePrice] = useState<number>(17000);
  const [renewPaymentMode, setRenewPaymentMode] = useState<string>('UPI');
  const [renewUtrRef, setRenewUtrRef] = useState<string>('');
  const [isSubmittingRenewal, setIsSubmittingRenewal] = useState(false);

  const handleRenewSubscription = (plan: 'Monthly' | 'HalfYearly' | 'Yearly') => {
    const basePrice = plan === 'Monthly' ? 1899 : plan === 'HalfYearly' ? 5999 : 17000;
    const pkgLabel =
      plan === 'Monthly'
        ? 'Monthly Pack'
        : plan === 'HalfYearly'
        ? 'Annual Pack – Special Offer'
        : 'Premium Property Pack';
    setRenewPlanCycle(plan);
    setRenewPkgId(hotel?.packageId || '');
    setRenewPkgName(pkgLabel);
    setRenewBasePrice(basePrice);
    setRenewPaymentMode('UPI');
    setRenewUtrRef(`UTR${Date.now().toString().slice(-8)}`);
    setShowRenewRequestModal(true);
  };

  const handleSubmitRenewalRequestModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUtr = renewUtrRef.trim() || `UTR${Date.now().toString().slice(-8)}`;
    setIsSubmittingRenewal(true);
    try {
      const res = await fetch('/api/hotels/renewal-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hotelId: hotel.id,
          requestedPackageId: renewPkgId || undefined,
          requestedPackageName: renewPkgName,
          requestedPlan: renewPlanCycle,
          requestedAmount: renewBasePrice,
          paymentMethod: renewPaymentMode,
          transactionReference: cleanUtr,
          requestedBy: hotel.ownerName || hotel.ownerUsername || 'Hotel Owner',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        triggerGlobalToast(data.error || 'Failed to submit subscription renewal request.', 'error');
        return;
      }
      if (data.renewalRequest) {
        onUpdateHotel({ ...hotel, renewalRequest: data.renewalRequest });
      }
      onAddAuditLog(
        'Owner Submitted Subscription Renewal',
        `Submitted ${renewPkgName} (${renewPlanCycle}) renewal request (₹${renewBasePrice.toLocaleString('en-IN')} + GST, Mode: ${renewPaymentMode}, Ref: ${cleanUtr}) to SuperAdmin for approval & invoice generation`
      );
      setShowRenewRequestModal(false);
      showToast(`Renewal request (Ref: ${cleanUtr}) sent to SuperAdmin for approval & invoice generation!`);
    } catch {
      triggerGlobalToast('Network error submitting subscription renewal request.', 'error');
    } finally {
      setIsSubmittingRenewal(false);
    }
  };

  const subTabs: { id: HotelOwnerSubTab; label: string; icon: any; badge?: number | null }[] = [
    { id: 'dashboard', label: 'Overview', icon: PieChart, badge: null },
    { id: 'property', label: 'Property Details', icon: Building2, badge: null },
    { id: 'bookings', label: 'Bookings', icon: FileText, badge: bookings.length },
    { id: 'financials', label: 'Revenue & Expenses', icon: DollarSign, badge: pendingApprovalExpenses.length > 0 ? pendingApprovalExpenses.length : null },
    { id: 'occupancy', label: 'Financial Reports', icon: Bed, badge: null },
    { id: 'staff', label: 'Staff Overview', icon: Users, badge: staff.length },
    { id: 'subscription', label: 'Subscription & Billing', icon: Crown, badge: null },
    { id: 'auditLogs', label: 'Security Audit Logs', icon: ShieldCheck, badge: null }
  ];

  // Real data channel & category breakdowns for Owner Analytics
  const directBookingsCount = bookings.filter(
    (b) => !b.bookingSource || b.bookingSource === 'Walk-in'
  ).length;
  const otaBookingsCount = Math.max(0, bookings.length - directBookingsCount);
  const directBookingPct = bookings.length > 0 ? Math.round((directBookingsCount / bookings.length) * 100) : 0;
  const otaBookingPct = bookings.length > 0 ? 100 - directBookingPct : 0;

  const invoiceSharePct = totalRevenue > 0 ? Math.round((invoiceRevenue / totalRevenue) * 100) : 0;
  const posSharePct = totalRevenue > 0 ? 100 - invoiceSharePct : 0;

  const roomCategories = Array.from(new Set(rooms.map((r) => r.category || 'Standard')));

  return {
    activeSubTab,
    onSelectSubTab,
    hotel,
    packages,
    rooms,
    bookings,
    checkins,
    invoices,
    expenses,
    posOrders,
    inventoryPurchases,
    pettyCash,
    cashBankAccounts,
    vouchers,
    vendors,
    reimbursements,
    staff,
    ownerPayments,
    auditLogs,
    systemWebsite,
    onUpdateHotel,
    onUpdateExpenses,
    onUpdateOwnerPayments,
    onAddAuditLog,
    onNavigateToProfile,
    checkoutPkgId,
    setCheckoutPkgId,
    showCheckoutModal,
    setShowCheckoutModal,
    toastMsg,
    setToastMsg,
    bookingSearch,
    setBookingSearch,
    bookingStatusFilter,
    setBookingStatusFilter,
    staffSearch,
    setStaffSearch,
    propName,
    setPropName,
    propOwner,
    setPropOwner,
    propPhone,
    setPropPhone,
    propEmail,
    setPropEmail,
    propGst,
    setPropGst,
    propPan,
    setPropPan,
    propWebsite,
    setPropWebsite,
    propAddress,
    setPropAddress,
    propCheckIn,
    setPropCheckIn,
    propCheckOut,
    setPropCheckOut,
    showDrawingModal,
    setShowDrawingModal,
    drawingType,
    setDrawingType,
    drawingAmount,
    setDrawingAmount,
    drawingMethod,
    setDrawingMethod,
    drawingNotes,
    setDrawingNotes,
    showToast,
    localFinanceSummary,
    remoteFinanceSummary,
    setRemoteFinanceSummary,
    ownerFinanceNote,
    setOwnerFinanceNote,
    financeSummary,
    invoiceRevenue,
    posRevenue,
    totalRevenue,
    totalExpenses,
    netProfit,
    profitMargin,
    pendingCheckinDues,
    unpaidInvoicesTotal,
    totalPendingReceivables,
    pendingApprovalExpenses,
    unpaidVendorExpenses,
    totalRooms,
    occupiedRooms,
    reservedRooms,
    availableRooms,
    occupancyRate,
    avgRoomRate,
    revPar,
    activePackage,
    handleSavePropertyDetails,
    handleExpenseDecision,
    handleAddOwnerPayment,
    viewingSubInvoice,
    setViewingSubInvoice,
    showRenewRequestModal,
    setShowRenewRequestModal,
    renewPlanCycle,
    setRenewPlanCycle,
    renewPkgId,
    setRenewPkgId,
    renewPkgName,
    setRenewPkgName,
    renewBasePrice,
    setRenewBasePrice,
    renewPaymentMode,
    setRenewPaymentMode,
    renewUtrRef,
    setRenewUtrRef,
    isSubmittingRenewal,
    setIsSubmittingRenewal,
    handleRenewSubscription,
    handleSubmitRenewalRequestModal,
    subTabs,
    directBookingsCount,
    otaBookingsCount,
    directBookingPct,
    otaBookingPct,
    invoiceSharePct,
    posSharePct,
    roomCategories,
  };
}
