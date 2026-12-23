import { useEffect, useMemo, useState } from 'react';
import { BookingRecord, InvoiceRecord, InvoiceScope } from '@directstay/shared/types/hub';
import { useHotelTaxSettings } from '../../../../shared/lib/taxSettings';
import { normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { buildStayBill, isActiveInvoice, isProvisionalFolioInvoice, isSeparateFoodOnlyInvoiceRecord, reconcileScopedStayInvoice } from '@directstay/shared/billing/stayBilling';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { extractDetailedFoodLinesForStay } from '@directstay/shared/print/pdfDownload';
import type { InvoiceModuleProps } from '../types';
import { normalizeIsoDate } from '../utils/invoiceRows';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useInvoiceCenter({
  activeSubTab,
  onSubTabChange,
  invoices,
  appInvoices = [],
  bookings,
  billSettings,
  hotelSettings,
  appBookings = [],
  appCheckins = [],
  posOrders = [],
  laundryOrders = [],
  waterBottles = [],
  rooms = [],
  onOpenInvoiceModal,
  onOpenRecordPayment,
  onCreateSeparateInvoice,
  onEditInvoice,
}: InvoiceModuleProps) {
  const [taxSettings] = useHotelTaxSettings();
  const settings = billSettings || normalizeBillSettings(taxSettings);
  const configuredRoomGst = settings.roomGstRate;

  // Normalize sub-tab ('settings' was removed -> belong ONLY in Profile Settings)
  const effectiveSubTab = activeSubTab === 'settings' ? 'all' : activeSubTab || 'all';

  const todayStr = getTodayIst();
  const [datePreset, setDatePreset] = useState<'all' | 'today' | 'yesterday' | 'this_week' | 'this_month' | 'custom'>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  const applyDatePreset = (preset: 'all' | 'today' | 'yesterday' | 'this_week' | 'this_month') => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setFromDate('');
      setToDate('');
    } else if (preset === 'today') {
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (preset === 'yesterday') {
      const y = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
      setFromDate(y);
      setToDate(y);
    } else if (preset === 'this_week') {
      const w = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
      setFromDate(w);
      setToDate(todayStr);
    } else if (preset === 'this_month') {
      setFromDate(`${todayStr.slice(0, 7)}-01`);
      setToDate(todayStr);
    }
  };

  const matchesDateRange = (inv: InvoiceRecord): boolean => {
    if (datePreset === 'all' && !fromDate && !toDate) return true;
    const candidateDates = [
      normalizeIsoDate(inv.createdAt),
      normalizeIsoDate(inv.checkOutDateTime),
      normalizeIsoDate(inv.checkInDateTime),
    ].filter(Boolean);
    if (candidateDates.length === 0) return true;
    return candidateDates.some((d) => {
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  };

  const [search, setSearch] = useState('');
  const [gstFilter, setGstFilter] = useState<'all' | 'gst' | 'non_gst'>('all');
  const [selectedBookingId, setSelectedBookingId] = useState(bookings[0]?.id || '');
  const [selectedScope, setSelectedScope] = useState<InvoiceScope>(
    'Booking + Other Services'
  );
  const [createWithGst, setCreateWithGst] = useState<boolean>(true);
  const [confirmExcessRefund, setConfirmExcessRefund] = useState<boolean>(false);

  useEffect(() => {
    if (!selectedBookingId && bookings[0]) {
      setSelectedBookingId(bookings[0].id);
    }
  }, [bookings, selectedBookingId]);

  useEffect(() => {
    if (effectiveSubTab === 'booking_only') {
      setSelectedScope('Only Booking');
    } else if (effectiveSubTab === 'combined') {
      setSelectedScope('Booking + Other Services');
    }
  }, [effectiveSubTab]);

  // Strict booking lookup by bookingId / bookingNo ONLY (no fuzzy room+name match, no bookings[0] fallback!)
  const findStrictBooking = (bookingId?: string, bookingNo?: string): BookingRecord | undefined => {
    const idNorm = String(bookingId || '').replace(/^#/, '');
    const noNorm = String(bookingNo || '').replace(/^#/, '');
    return bookings.find((b) => {
      const bId = String(b.id || '').replace(/^#/, '');
      const bNo = String(b.bookingNo || '').replace(/^#/, '');
      return (
        (bookingId && (b.id === bookingId || bId === idNorm || bNo === idNorm)) ||
        (bookingNo && (b.bookingNo === bookingNo || bNo === noNorm || bId === noNorm))
      );
    });
  };

  // Build unified list combining finalized Invoices (preserving saved amounts 100%) AND live Booking Folios
  const allFolioInvoices: InvoiceRecord[] = useMemo(() => {
    const invoiceBookingIds = new Set<string>();
    const preservedExisting: InvoiceRecord[] = invoices.map((inv) => {
      const linked = findStrictBooking(inv.bookingId, inv.bookingNo);
      // Only a primary stay invoice suppresses the live Room Folio (FOLIO-*).
      // A finalized standalone food-only invoice (e.g. INV/2/2026-27-F) must NOT hide
      // the reopened stay's active Room Folio after Undo Checkout.
      if (linked && isActiveInvoice(inv) && !isSeparateFoodOnlyInvoiceRecord(inv)) {
        invoiceBookingIds.add(linked.id);
      }
      // Provisional in-house check-in folios (FOLIO/..., non-finalized) MUST reflect live POS / add-on charges
      // immediately so Room Service food bills & amounts appear right away before checkout.
      if (
        linked &&
        linked.status !== 'Cancelled' &&
        linked.status !== 'No-Show' &&
        isActiveInvoice(inv) &&
        isProvisionalFolioInvoice(inv) &&
        !isSeparateFoodOnlyInvoiceRecord(inv)
      ) {
        const rawBkg = appBookings.find((ab) => ab.id === linked.id);
        const linkedChk = appCheckins.find(
          (c) => c.id === linked.id || c.bookingId === linked.id || c.id === linked.bookingNo
        );
        const settledFood = getSettledFoodInvoiceSummaryForStay(invoices, [
          linked.id,
          linked.bookingNo,
          linkedChk?.id,
        ]);
        const invExplicitNoGst =
          inv.isWithoutGst === true ||
          (inv.gstRate !== undefined && Number(inv.gstRate) <= 0);
        const { folio, bill } = buildStayBill({
          booking: rawBkg || linked,
          checkin: linkedChk || null,
          posOrders,
          laundryOrders,
          waterBottles,
          rooms,
          settings,
          ...(invExplicitNoGst ? { gstEnabledOverride: false } : {}),
          ...(settledFood.hasSettledFoodInvoice
            ? {
                excludeFoodOrderNumbers: settledFood.billedPosOrderNumbers,
                excludeAllPriorFood: settledFood.billedPosOrderNumbers.length === 0,
                excludeFoodSettlementPayments: true,
                excludePaymentIds: settledFood.settledFoodPaymentIds,
              }
            : {}),
        });
        const roomTotal = r2(
          bill.legacy.roomCharges +
            bill.legacy.extraBedCharges +
            bill.legacy.extraPersonCharges +
            bill.legacy.earlyCheckInCharges +
            bill.legacy.lateCheckOutCharges
        );
        const servicesTotal = r2(bill.subtotal - roomTotal);
        return {
          ...inv,
          bookingId: linked.id,
          bookingNo: linked.bookingNo,
          gstRate: bill.headlineGstRate,
          isWithoutGst: !bill.isGstInvoice,
          invoiceScope: servicesTotal > 0 ? 'Booking + Other Services' : 'Only Booking',
          roomNumbers: folio.roomNumbers.length > 0 ? folio.roomNumbers : inv.roomNumbers,
          nights: folio.nights,
          roomCharges: roomTotal,
          otherServicesCharges: servicesTotal,
          foodCharges: bill.legacy.foodCharges,
          waterCharges: bill.legacy.waterCharges,
          laundryCharges: bill.legacy.laundryCharges,
          serviceCharges: bill.legacy.serviceCharges,
          extraBedCharges: bill.legacy.extraBedCharges,
          extraPersonCharges: bill.legacy.extraPersonCharges,
          earlyCheckInCharges: bill.legacy.earlyCheckInCharges,
          lateCheckOutCharges: bill.legacy.lateCheckOutCharges,
          fineCharges: bill.legacy.fineCharges,
          otherCharges: bill.legacy.otherCharges,
          subtotal: bill.subtotal,
          discount: bill.discount,
          taxableAmount: bill.taxableAmount,
          cgst: bill.cgst,
          sgst: bill.sgst,
          totalTax: bill.totalTax,
          grandTotal: bill.grandTotal,
          amountPaid: bill.receipts,
          balanceDue: bill.balance,
          refundDue: bill.refundDue,
          paymentStatus: bill.paymentStatus,
          ledgerLines: bill.lines,
          taxRows: bill.taxRows,
          amountInWords: bill.amountInWords,
        };
      }
      // NEVER recompute already-finalized invoices! Preserve saved grandTotal, balanceDue, cgst, sgst, totalTax.
      return {
        ...inv,
        bookingId: linked ? linked.id : inv.bookingId,
        bookingNo: linked ? linked.bookingNo : inv.bookingNo,
      };
    });

    const liveBookingFolios: InvoiceRecord[] = bookings
      .filter((b) => b.status !== 'Cancelled' && b.status !== 'No-Show' && !invoiceBookingIds.has(b.id))
      .map((b) => {
        const rawBkg = appBookings.find((ab) => ab.id === b.id);
        const linkedChk = appCheckins.find(
          (c) => c.id === b.id || c.bookingId === b.id || c.id === b.bookingNo
        );
        const settledFood = getSettledFoodInvoiceSummaryForStay(invoices, [
          b.id,
          b.bookingNo,
          linkedChk?.id,
        ]);
        const { folio, bill } = buildStayBill({
          booking: rawBkg || b,
          checkin: linkedChk || null,
          posOrders,
          laundryOrders,
          waterBottles,
          rooms,
          settings,
          ...(settledFood.hasSettledFoodInvoice
            ? {
                excludeFoodOrderNumbers: settledFood.billedPosOrderNumbers,
                excludeAllPriorFood: settledFood.billedPosOrderNumbers.length === 0,
                excludeFoodSettlementPayments: true,
                excludePaymentIds: settledFood.settledFoodPaymentIds,
              }
            : {}),
        });
        const roomTotal = r2(
          bill.legacy.roomCharges +
            bill.legacy.extraBedCharges +
            bill.legacy.extraPersonCharges +
            bill.legacy.earlyCheckInCharges +
            bill.legacy.lateCheckOutCharges
        );
        const servicesTotal = r2(bill.subtotal - roomTotal);
        return {
          id: `FOLIO-${b.id}`,
          invoiceNumber: `FOLIO/${String(b.bookingNo || b.id).replace(/^#/, '')}`,
          bookingId: b.id,
          bookingNo: b.bookingNo,
          gstRate: bill.headlineGstRate,
          isWithoutGst: !bill.isGstInvoice,
          invoiceScope: servicesTotal > 0 ? 'Booking + Other Services' : 'Only Booking',
          customerName: b.customerName,
          mobile: b.mobile || '',
          companyName: b.companyName,
          gstNumber: bill.isGstInvoice ? b.companyGst : undefined,
          roomNumbers: folio.roomNumbers.length > 0 ? folio.roomNumbers : b.roomNumbers,
          checkInDateTime: `${b.checkInDate} ${b.checkInTime || ''}`.trim(),
          checkOutDateTime: `${b.checkOutDate} ${b.checkOutTime || ''}`.trim(),
          bookedOnDateTime: b.bookedOn || b.checkInDate,
          nights: folio.nights,
          roomCharges: roomTotal,
          otherServicesCharges: servicesTotal,
          discount: bill.discount,
          cgst: bill.cgst,
          sgst: bill.sgst,
          totalTax: bill.totalTax,
          grandTotal: bill.grandTotal,
          amountPaid: bill.receipts,
          balanceDue: bill.balance,
          paymentStatus: bill.paymentStatus,
          paymentMethod: (b.payments?.[0]?.paymentMethod as any) || 'Cash',
          createdAt: b.checkOutDate || b.checkInDate,
        };
      });

    return [...preservedExisting, ...liveBookingFolios];
  }, [invoices, bookings, appBookings, appCheckins, posOrders, laundryOrders, waterBottles, rooms, settings]);

  const getInvoiceHasServices = (inv: InvoiceRecord): boolean => {
    if (!isProvisionalFolioInvoice(inv)) {
      return Number(inv.otherServicesCharges || 0) > 0 || inv.invoiceScope === 'Booking + Other Services';
    }
    return Number(inv.otherServicesCharges || 0) > 0;
  };

  const filteredInvoices = useMemo(() => {
    return allFolioInvoices.filter((inv) => {
      if (!matchesDateRange(inv)) return false;

      const hasGst = !(
        inv.isWithoutGst === true ||
        (inv.gstRate !== undefined && Number(inv.gstRate) <= 0) ||
        (inv.gstRate === undefined && Number(inv.totalTax || 0) <= 0)
      );

      if (gstFilter === 'gst' && !hasGst) return false;
      if (gstFilter === 'non_gst' && hasGst) return false;

      const q = search.toLowerCase().trim();
      const matchesSearch =
        !q ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        String(inv.bookingNo || '').toLowerCase().includes(q) ||
        (inv.roomNumbers || []).some((r) => String(r).toLowerCase().includes(q));
      if (!matchesSearch) return false;

      if (effectiveSubTab === 'booking_only') {
        return isActiveInvoice(inv) && !getInvoiceHasServices(inv);
      }
      if (effectiveSubTab === 'combined') {
        return isActiveInvoice(inv) && getInvoiceHasServices(inv);
      }
      if (effectiveSubTab === 'unpaid') {
        return isActiveInvoice(inv) && (inv.balanceDue > 0 || inv.paymentStatus !== 'Paid');
      }
      if (effectiveSubTab === 'corporate') {
        return isActiveInvoice(inv) && Boolean(inv.companyName || inv.gstNumber);
      }
      return true;
    });
  }, [allFolioInvoices, search, effectiveSubTab, datePreset, fromDate, toDate, gstFilter]);

  const gstCounts = useMemo(() => {
    let withGst = 0;
    let withoutGst = 0;
    allFolioInvoices.forEach((inv) => {
      if (!matchesDateRange(inv)) return;
      const hasGst = !(
        inv.isWithoutGst === true ||
        (inv.gstRate !== undefined && Number(inv.gstRate) <= 0) ||
        (inv.gstRate === undefined && Number(inv.totalTax || 0) <= 0)
      );
      if (hasGst) withGst++;
      else withoutGst++;
    });
    return { all: withGst + withoutGst, withGst, withoutGst };
  }, [allFolioInvoices, datePreset, fromDate, toDate]);

  const targetBooking = useMemo(
    () => bookings.find((b) => b.id === selectedBookingId) || bookings[0] || null,
    [bookings, selectedBookingId]
  );

  // Accurate Option A reconciled preview for "+ Generate New Invoice"
  const createPreview = useMemo(() => {
    if (!targetBooking) return null;
    const rawBkg = appBookings.find((ab) => ab.id === targetBooking.id);
    const linkedChk = appCheckins.find(
      (c) =>
        c.id === targetBooking.id ||
        c.bookingId === targetBooking.id ||
        c.id === targetBooking.bookingNo
    );
    const stay = buildStayBill({
      booking: rawBkg || targetBooking,
      checkin: linkedChk || null,
      posOrders,
      laundryOrders,
      waterBottles,
      rooms,
      settings,
      gstEnabledOverride: createWithGst,
    });

    const existingForStay = invoices.filter(
      (inv) =>
        !inv.id.startsWith('FOLIO-') &&
        (inv.bookingId === targetBooking.id || inv.bookingNo === targetBooking.bookingNo)
    );

    const checkRec = reconcileScopedStayInvoice({
      folio: stay.folio,
      scope: selectedScope,
      withGst: createWithGst,
      settings: stay.settings,
      existingInvoicesForStay: existingForStay,
      confirmedRefundAmount: 0,
      forceNoGstOverride: true,
    });

    const reconciled =
      confirmExcessRefund && checkRec.potentialExcessOverTarget > 0
        ? reconcileScopedStayInvoice({
            folio: stay.folio,
            scope: selectedScope,
            withGst: createWithGst,
            settings: stay.settings,
            existingInvoicesForStay: existingForStay,
            confirmedRefundAmount: checkRec.potentialExcessOverTarget,
          })
        : checkRec;

    const detailedFoodItems = extractDetailedFoodLinesForStay({
      checkinRecord: (linkedChk || null) as any,
      bookingRecord: (rawBkg || targetBooking) as any,
      posOrders,
    });

    return {
      stay,
      bill: reconciled.bill,
      roomTotal: reconciled.roomChargesTotal,
      servicesTotal: reconciled.otherServicesTotal,
      supersededIds: reconciled.supersededInvoiceIds,
      potentialExcess: checkRec.potentialExcessOverTarget,
      hasCharges: reconciled.scopedCharges.length > 0,
      detailedFoodItems,
    };
  }, [
    targetBooking,
    appBookings,
    appCheckins,
    posOrders,
    laundryOrders,
    waterBottles,
    rooms,
    settings,
    createWithGst,
    selectedScope,
    invoices,
    confirmExcessRefund,
  ]);

  return {
    settings, effectiveSubTab, onSubTabChange, allFolioInvoices, applyDatePreset, datePreset, fromDate,
    setDatePreset, setFromDate, toDate, setToDate, configuredRoomGst, selectedBookingId,
    setSelectedBookingId, bookings, invoices, setCreateWithGst, setSelectedScope, setConfirmExcessRefund,
    selectedScope, createWithGst, targetBooking, createPreview, confirmExcessRefund,
    onCreateSeparateInvoice, onOpenInvoiceModal, search, setSearch, setGstFilter, gstFilter, gstCounts,
    filteredInvoices, findStrictBooking, onEditInvoice, appBookings, appCheckins, appInvoices,
    hotelSettings, posOrders, laundryOrders, waterBottles, rooms, onOpenRecordPayment,
  };
}

export type InvoiceCenterModel = ReturnType<typeof useInvoiceCenter>;
