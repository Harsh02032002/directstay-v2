import { useState, useEffect } from 'react';
import { HybridSplitRow, createInitialHybridRows } from '../.././HybridSplitPaymentBox';
import { Invoice, GuestCheckIn, ExtraCharge } from '@directstay/shared/types/pms';
import { evaluateAndBuildInvoice, normalizeInvoiceConditions, deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import { BillCharge, BillSettings, normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { buildInvoiceRecord, buildStayBill, isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { InvoiceViewProps } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useInvoices({
  invoices,
  bookings,
  checkins,
  rooms,
  posOrders = [],
  currentRole,
  hotelSettings,
  onUpdateHotelSettings,
  selectedBookingForInvoice,
  setSelectedBookingForInvoice,
  onUpdateInvoices,
  onUpdateCheckins,
  onUpdateRooms,
  onUpdateBookings,
  onAddAuditLog
}: InvoiceViewProps) {
  const billSettings = normalizeBillSettings(hotelSettings);
  const configuredDefaultGst =
    hotelSettings?.isGstEnabled === false ? 0 : billSettings.roomGstRate;

  const [search, setSearch] = useState('');
  const [isConditionsModalOpen, setIsConditionsModalOpen] = useState(false);
  const [isCheckoutFormOpen, setIsCheckoutFormOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  // checkout workflow states
  const [selectedCheckInId, setSelectedCheckInId] = useState('');
  
  // inline extra charges state
  const [chargeCategory, setChargeCategory] = useState<'Laundry' | 'Food' | 'Damage' | 'Late Checkout' | 'Other'>('Food');
  const [chargeDescription, setChargeDescription] = useState('');
  const [chargeAmount, setChargeAmount] = useState<number>(0);

  // billing overrides state
  const [discount, setDiscount] = useState<number>(0);

  // checkout payment settlement state
  const [checkoutPayAmount, setCheckoutPayAmount] = useState<number>(0);
  const [isAmountOverridden, setIsAmountOverridden] = useState<boolean>(false);
  const [checkoutPayMethod, setCheckoutPayMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank' | 'Hybrid'>('UPI');
  const [checkoutHybridRows, setCheckoutHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0, ['Cash', 'UPI', 'Card', 'Bank']));
  const [isFullyPending, setIsFullyPending] = useState<boolean>(false);
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [checkoutGstRate, setCheckoutGstRate] = useState<number>(configuredDefaultGst || 5);
  const [isGstBillingEnabled, setIsGstBillingEnabled] = useState<boolean>(hotelSettings?.isGstEnabled !== false);

  const [notification, setNotification] = useState('');

  // Booking invoice generation modal state
  const [isBookingInvoiceModalOpen, setIsBookingInvoiceModalOpen] = useState(false);
  const [selectedBookingForNewInvId, setSelectedBookingForNewInvId] = useState('');
  const [newInvGuestName, setNewInvGuestName] = useState('');
  const [newInvMobile, setNewInvMobile] = useState('');
  const [newInvRoomNumber, setNewInvRoomNumber] = useState('');
  const [newInvCheckInDate, setNewInvCheckInDate] = useState('');
  const [newInvCheckOutDate, setNewInvCheckOutDate] = useState('');
  const [newInvRoomCharges, setNewInvRoomCharges] = useState<number>(2000);
  const [newInvHasExtraBed, setNewInvHasExtraBed] = useState(false);
  const [newInvExtraBedCount, setNewInvExtraBedCount] = useState<number>(1);
  const [newInvExtraBedRate, setNewInvExtraBedRate] = useState<number>(500);
  const [newInvExtraPersonCharges, setNewInvExtraPersonCharges] = useState<number>(0);
  const [newInvGstRate, setNewInvGstRate] = useState<number>(configuredDefaultGst);
  const [newInvDiscount, setNewInvDiscount] = useState<number>(0);
  const [newInvAdvancePaid, setNewInvAdvancePaid] = useState<number>(0);
  const [newInvPaymentMethod, setNewInvPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Online' | 'Hybrid'>('UPI');
  const [newInvHybridRows, setNewInvHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0, ['Cash', 'UPI', 'Card', 'Online']));
  const [newInvType, setNewInvType] = useState<'Tax Invoice' | 'Booking Invoice' | 'Proforma Invoice'>('Tax Invoice');
  const [newInvNotes, setNewInvNotes] = useState('');
  const [invoiceCategoryFilter, setInvoiceCategoryFilter] = useState<'All' | 'Booking' | 'Checkout' | 'Due' | 'Superseded'>('All');
  const [dateFilterType, setDateFilterType] = useState<'All' | 'Today' | 'Yesterday' | 'This Month' | 'Range'>('All');
  const [filterStartDate, setFilterStartDate] = useState(() => getTodayIst());
  const [filterEndDate, setFilterEndDate] = useState(() => getTodayIst());

  // Sync dynamic hotel GST defaults whenever hotelSettings changes
  useEffect(() => {
    const defRate = hotelSettings?.isGstEnabled === false ? 0 : Number(hotelSettings?.defaultGstRate ?? 5);
    setIsGstBillingEnabled(hotelSettings?.isGstEnabled !== false && defRate > 0);
    setCheckoutGstRate(defRate > 0 ? defRate : Number(hotelSettings?.defaultGstRate ?? 5));
    setNewInvGstRate(defRate);
  }, [hotelSettings?.isGstEnabled, hotelSettings?.defaultGstRate]);

  // active check-in data calculations
  const activeCheckin = checkins.find(c => c.id === selectedCheckInId && !c.checkedOutDateTime);

  // Auto-select the guest's invoice or open checkout form when navigated via Check-Out or Invoice button
  useEffect(() => {
    if (selectedBookingForInvoice) {
      const matchedCheckin =
        checkins.find(c => c.id === selectedBookingForInvoice.id && !c.checkedOutDateTime) ||
        checkins.find(c => c.roomNumber === selectedBookingForInvoice.roomNumber && !c.checkedOutDateTime) ||
        checkins.find(c => c.guestName === selectedBookingForInvoice.guestName && !c.checkedOutDateTime);

      const isCompletedCheckout =
        Boolean(selectedBookingForInvoice.isCompleted) ||
        String(selectedBookingForInvoice.status || '').toLowerCase() === 'checkedout' ||
        String(selectedBookingForInvoice.status || '').toLowerCase() === 'checked out' ||
        !matchedCheckin;

      const isPrimaryStayInvoice = (inv: Invoice): boolean =>
        isActiveInvoice(inv) && !isSeparateFoodOnlyInvoiceRecord(inv);

      const findMatchingInvoice = (pred: (inv: Invoice) => boolean): Invoice | undefined =>
        invoices.find(
          inv =>
            pred(inv) &&
            (inv.bookingId === selectedBookingForInvoice.id ||
              inv.id === selectedBookingForInvoice.id)
        ) ||
        invoices.find(
          inv =>
            pred(inv) &&
            inv.roomNumber === selectedBookingForInvoice.roomNumber &&
            inv.guestName === selectedBookingForInvoice.guestName
        ) ||
        invoices.find(
          inv => pred(inv) && inv.guestName === selectedBookingForInvoice.guestName
        );

      // For an active In-House guest (including reopened stays after Undo Check-Out),
      // never let a finalized separate food-only invoice (e.g. INV/2/2026-27-F) hijack
      // the guest's active Room Folio.
      const matchedInvoice =
        findMatchingInvoice(isPrimaryStayInvoice) ||
        (isCompletedCheckout ? findMatchingInvoice(isActiveInvoice) : undefined);

      if (matchedInvoice) {
        setSelectedInvoice(matchedInvoice);
        setInvoiceCategoryFilter('All');
        setSearch('');
        if (isCompletedCheckout) {
          setIsCheckoutFormOpen(false);
        }
      }

      if (matchedCheckin && !isCompletedCheckout) {
        setSelectedCheckInId(matchedCheckin.id);
        setIsAmountOverridden(false);
        setDiscount(0);
        setChargeAmount(0);
        setChargeDescription('');
        setCheckoutNotes('');
        if (!matchedInvoice) {
          const matchedBooking = bookings.find(b => b.id === matchedCheckin.id) || null;
          const liveStay = buildStayBill({
            booking: matchedBooking || selectedBookingForInvoice,
            checkin: matchedCheckin,
            rooms,
            posOrders,
            settings: billSettings,
          });
          const liveFolioInvoice = buildInvoiceRecord({
            id: `FOLIO-${matchedCheckin.id}`,
            invoiceNumber: `FOLIO/${String(matchedCheckin.id).replace(/^#/, '')}`,
            hotelId: matchedCheckin.hotelId || hotelSettings?.id,
            bookingId: matchedCheckin.id,
            checkInId: matchedCheckin.id,
            guestName: matchedCheckin.guestName || selectedBookingForInvoice.guestName || 'Guest',
            guestMobile: matchedCheckin.mobile || selectedBookingForInvoice.mobile,
            guestAddress: matchedCheckin.address,
            companyName: matchedCheckin.companyName,
            guestGstNumber: matchedCheckin.gstNumber,
            roomNumbers: liveStay.folio.roomNumbers.length > 0 ? liveStay.folio.roomNumbers : [matchedCheckin.roomNumber],
            checkInDate: liveStay.folio.checkInDate || matchedCheckin.checkInDate,
            checkOutDate: liveStay.folio.checkOutDate || matchedCheckin.checkOutDate || matchedCheckin.checkInDate,
            nights: liveStay.folio.nights,
            bill: liveStay.bill,
            paymentMethod: liveStay.bill.paymentItems?.map(p => `${p.method} ₹${p.amount}`).join(' + ') || matchedCheckin.paymentMethod || 'Cash',
            invoiceStatus: 'Active Folio',
            extra: {
              invoiceType: 'Active Folio',
              grcNumber: matchedCheckin.grcNumber,
              paymentHistory: (liveStay.bill.paymentItems || []).map((p, idx) => ({
                id: p.id || `folio-pay-${idx}`,
                amount: p.amount,
                paymentMethod: p.method,
                date: p.date || matchedCheckin.checkInDate,
                notes: p.note,
              })),
            },
          }) as Invoice;
          setSelectedInvoice(liveFolioInvoice);
          setInvoiceCategoryFilter('All');
          setSearch('');
          setIsCheckoutFormOpen(false);
        }
      }

      if (matchedInvoice || matchedCheckin) {
        setSelectedBookingForInvoice(null);
      }
    }
  }, [selectedBookingForInvoice, invoices, checkins, setSelectedBookingForInvoice]);

  // Keep selectedInvoice synced if its data changed, or clear it if removed (do NOT auto-open first invoice)
  useEffect(() => {
    if (!selectedInvoice) return;
    if (String(selectedInvoice.id || '').startsWith('FOLIO-')) return;
    const latest = invoices.find(i => i.id === selectedInvoice.id);
    if (!latest) {
      setSelectedInvoice(null);
    } else if (latest !== selectedInvoice) {
      setSelectedInvoice(latest);
    }
  }, [invoices, selectedInvoice]);

  // Auto-sync invoices according to centralized InvoiceConditionsConfig (one booking/stay = at most one invoice)
  useEffect(() => {
    const activeConditions = normalizeInvoiceConditions(hotelSettings?.invoiceConditions, {
      isGstEnabled: hotelSettings?.isGstEnabled ?? true,
      defaultGstRate: configuredDefaultGst
    });

    // Respect Condition 6 (Generation Mode) — if manual_only, do not auto-generate background invoices
    if (activeConditions.generationMode === 'manual_only' || activeConditions.triggerEvent === 'manual_only') {
      return;
    }

    const existingBookingIds = new Set(
      invoices.filter(isActiveInvoice).map(inv => inv.bookingId).filter(Boolean)
    );
    const newlySynced: Invoice[] = [];
    let runningInvoices = [...invoices];

    for (const c of checkins) {
      if (!c.id || existingBookingIds.has(c.id)) continue;
      const isCheckedOut = Boolean(c.checkedOutDateTime);
      // If triggerEvent is 'checkout', only auto-generate for checked-out stays
      if (activeConditions.triggerEvent === 'checkout' && !isCheckedOut) continue;
      if (isCheckedOut && !activeConditions.autoGenerateOnCheckout) continue;

      const matchedBooking = bookings.find(b => b.id === c.id) || null;
      const evalResult = evaluateAndBuildInvoice({
        hotelId: c.hotelId || hotelSettings?.id,
        booking: matchedBooking,
        checkin: c,
        rooms,
        existingInvoices: runningInvoices,
        conditions: activeConditions,
        isManualAction: false,
        isCheckoutTrigger: isCheckedOut,
        invoiceType: isCheckedOut ? 'Tax Invoice' : 'Booking Invoice'
      });

      if (evalResult.allowed && evalResult.invoice && !evalResult.duplicatePrevented) {
        const structuredPaid =
          Array.isArray(c.payments) && c.payments.length > 0
            ? c.payments.reduce((s, p) => s + (Number((p as any)?.amount) || 0), 0)
            : null;
        const scalarSplit = Number(c.cashAmountPaid || 0) + Number(c.onlineAmountPaid || 0);
        const totalPaidNow = Math.max(
          0,
          structuredPaid !== null
            ? structuredPaid
            : scalarSplit > 0
            ? scalarSplit
            : Number(c.advanceAmount || 0)
        );
        const invWithPayment: Invoice = {
          ...evalResult.invoice,
          hotelId: c.hotelId || hotelSettings?.id,
          advancePaid: totalPaidNow,
          amountPaid: totalPaidNow,
          pendingAmount: Math.max(0, Number(evalResult.invoice.finalAmount || 0) - totalPaidNow),
          isPaid: totalPaidNow >= Number(evalResult.invoice.finalAmount || 0),
          paymentStatus: totalPaidNow >= Number(evalResult.invoice.finalAmount || 0) ? 'Paid' : totalPaidNow > 0 ? 'Partially Paid' : 'Unpaid'
        };
        existingBookingIds.add(c.id);
        newlySynced.push(invWithPayment);
        runningInvoices.push(invWithPayment);
      }
    }

    if (activeConditions.triggerEvent === 'booking_confirmation') {
      for (const b of bookings) {
        if (!b.id || b.status === 'Cancelled' || existingBookingIds.has(b.id)) continue;
        const evalResult = evaluateAndBuildInvoice({
          hotelId: b.hotelId || hotelSettings?.id,
          booking: b,
          checkin: checkins.find(c => c.id === b.id) || null,
          rooms,
          existingInvoices: runningInvoices,
          conditions: activeConditions,
          isManualAction: false,
          isCheckoutTrigger: false,
          invoiceType: 'Booking Invoice'
        });

        if (evalResult.allowed && evalResult.invoice && !evalResult.duplicatePrevented) {
          existingBookingIds.add(b.id);
          newlySynced.push(evalResult.invoice);
          runningInvoices.push(evalResult.invoice);
        }
      }
    }

    if (newlySynced.length > 0) {
      onUpdateInvoices(deduplicateInvoicesByBooking([...invoices, ...newlySynced]));
    }
  }, [checkins.length, bookings.length]);

  const calcNightsCount = (inDate: string, outDate: string) => {
    const d1 = new Date(inDate);
    const d2 = new Date(outDate);
    const diff = Math.abs(d2.getTime() - d1.getTime());
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return isNaN(days) || days <= 0 ? 1 : days;
  };

  // Deduplicate extraCharges by id and (sourceType, sourceId), ignoring zero/complimentary entries
  const deduplicateExtraCharges = (rawCharges: ExtraCharge[] = []): ExtraCharge[] => {
    const seenIds = new Set<string>();
    const seenSources = new Set<string>();
    const result: ExtraCharge[] = [];
    for (const ec of rawCharges) {
      if (!ec || !(Number(ec.amount) > 0)) continue;
      const cid = String(ec.id || '').trim();
      const srcKey = ec.sourceType && ec.sourceId ? `${ec.sourceType}:${ec.sourceId}` : '';
      if (cid && seenIds.has(cid)) continue;
      if (srcKey && seenSources.has(srcKey)) continue;
      if (cid) seenIds.add(cid);
      if (srcKey) seenSources.add(srcKey);
      result.push(ec);
    }
    return result;
  };

  // billing totals computed live via single buildStayBill() / calculateBill() engine
  const calculateStayTotals = (cProfile: GuestCheckIn) => {
    const now = new Date();
    const todayStr =
      now.getFullYear() +
      '-' +
      String(now.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(now.getDate()).padStart(2, '0');
    const currentHour = now.getHours();

    let targetOutDate = cProfile.checkOutDate || todayStr;
    if (todayStr > targetOutDate) {
      targetOutDate = todayStr;
    }

    let nights = calcNightsCount(cProfile.checkInDate, targetOutDate);
    let isLateCheckout = false;
    if (todayStr >= targetOutDate && currentHour >= 12) {
      nights += 1;
      isLateCheckout = true;
    }
    if (isNaN(nights) || nights <= 0) {
      nights = 1;
    }

    const existingStayInv = invoices.find(
      inv =>
        isActiveInvoice(inv) &&
        !inv.isSeparateInvoice &&
        (inv.bookingId === cProfile.id || inv.checkInId === cProfile.id)
    );
    let activeRate = isGstBillingEnabled ? checkoutGstRate : 0;
    if (existingStayInv) {
      const lockedNoGst =
        existingStayInv.isWithoutGst === true ||
        (existingStayInv.gstRate !== undefined && Number(existingStayInv.gstRate) <= 0) ||
        (existingStayInv.gstRate === undefined && Number(existingStayInv.gst || 0) <= 0);
      activeRate = lockedNoGst
        ? 0
        : Math.max(0.01, Number(existingStayInv.gstRate) || billSettings.roomGstRate || 5);
    }

    const effectiveSettings: BillSettings = {
      ...billSettings,
      roomGstRate: activeRate > 0 ? activeRate : 0,
      foodGstRate: activeRate > 0 ? billSettings.foodGstRate || activeRate : 0,
    };

    const extras = deduplicateExtraCharges(cProfile.extraCharges || []);
    const posExtraTotal = extras
      .filter(e => e.sourceType === 'pos_order')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const laundryExtraTotal = extras
      .filter(e => e.sourceType === 'laundry_order')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const waterExtraTotal = extras
      .filter(e => e.sourceType === 'water_bottle')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const pendingInlineExtra =
      cProfile.id === selectedCheckInId && Number(chargeAmount) > 0 ? Number(chargeAmount) : 0;
    const inlineAdditionalCharges: BillCharge[] =
      pendingInlineExtra > 0
        ? [
            {
              id: 'inline-pending-ec',
              kind:
                chargeCategory === 'Damage'
                  ? 'fine'
                  : chargeCategory === 'Food'
                  ? 'food'
                  : chargeCategory === 'Laundry'
                  ? 'laundry'
                  : chargeCategory === 'Late Checkout'
                  ? 'late_checkout'
                  : 'other',
              description: (chargeDescription || '').trim() || `${chargeCategory} Charge`,
              amount: pendingInlineExtra,
              roomNumber: cProfile.roomNumber,
            },
          ]
        : [];

    // Compute targetOutDate corresponding to nights so buildStayBill uses updated nights
    const syntheticOutDate = (() => {
      const d = new Date((cProfile.checkInDate || todayStr) + 'T00:00:00');
      if (isNaN(d.getTime())) return targetOutDate;
      d.setDate(d.getDate() + nights);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();

    const stayBill = buildStayBill({
      checkin: {
        ...cProfile,
        checkOutDate: syntheticOutDate,
        nights,
        extraCharges: extras,
      },
      rooms,
      settings: effectiveSettings,
      additionalCharges: inlineAdditionalCharges,
      gstEnabledOverride: activeRate > 0,
      discountOverride: Math.max(0, Number(discount) || 0),
    });

    const b = stayBill.bill;
    const roomCharges = b.legacy.roomCharges;
    const extraBedTotal = b.legacy.extraBedCharges;
    const extraPersonTotal = b.legacy.extraPersonCharges;
    const extrasTotal = r2(
      b.legacy.earlyCheckInCharges +
        b.legacy.lateCheckOutCharges +
        b.legacy.foodCharges +
        b.legacy.waterCharges +
        b.legacy.laundryCharges +
        b.legacy.serviceCharges +
        b.legacy.otherCharges +
        b.legacy.fineCharges
    );

    return {
      nights,
      roomCharges,
      extraBedTotal,
      extraPersonTotal,
      extrasTotal,
      posExtraTotal,
      laundryExtraTotal,
      waterExtraTotal,
      subtotal: b.subtotal,
      gst: b.totalTax,
      grandTotal: b.grandTotal,
      totalPaid: b.receipts,
      dueAmount: r2(b.grandTotal - b.receipts),
      isLateCheckout,
    };
  };

  // Keep checkoutPayAmount fully synchronized with outstanding due amount automatically
  useEffect(() => {
    if (activeCheckin && !isAmountOverridden) {
      const totals = calculateStayTotals(activeCheckin);
      const realDue = totals.dueAmount > 0 ? totals.dueAmount : 0;
      const depositVal = activeCheckin.depositBalance ?? 0;
      const applied = Math.min(realDue, depositVal);
      const remaining = realDue - applied;
      setCheckoutPayAmount(parseFloat(remaining.toFixed(2)));
    } else if (!activeCheckin) {
      setCheckoutPayAmount(0);
    }
  }, [selectedCheckInId, discount, chargeAmount, checkoutGstRate, isGstBillingEnabled, activeCheckin?.extraCharges, isAmountOverridden, activeCheckin?.depositBalance]);

  // triggers a new inline ancillary charge

  return {
    activeCheckin, chargeAmount, chargeDescription, chargeCategory, checkins, onUpdateCheckins,
    onAddAuditLog, setChargeDescription, setChargeAmount, setSelectedCheckInId, setIsAmountOverridden,
    calculateStayTotals, setCheckoutPayAmount, setIsFullyPending, setDiscount, setCheckoutNotes,
    checkoutPayAmount, checkoutPayMethod, checkoutHybridRows, checkoutNotes, deduplicateExtraCharges,
    rooms, bookings, hotelSettings, isGstBillingEnabled, checkoutGstRate, invoices, discount,
    onUpdateRooms, onUpdateBookings, onUpdateInvoices, setSelectedInvoice, setInvoiceCategoryFilter,
    setSearch, setIsCheckoutFormOpen, selectedInvoice, configuredDefaultGst,
    setSelectedBookingForNewInvId, setNewInvGuestName, setNewInvMobile, setNewInvRoomNumber,
    setNewInvCheckInDate, setNewInvCheckOutDate, setNewInvRoomCharges, setNewInvHasExtraBed,
    setNewInvExtraBedCount, setNewInvExtraBedRate, setNewInvExtraPersonCharges, setNewInvDiscount,
    setNewInvGstRate, setNewInvAdvancePaid, setNewInvPaymentMethod, setNewInvType, setNewInvNotes,
    setIsBookingInvoiceModalOpen, setNotification, calcNightsCount, billSettings, newInvGuestName,
    newInvCheckInDate, newInvCheckOutDate, newInvHasExtraBed, newInvExtraBedCount, newInvExtraBedRate,
    selectedBookingForNewInvId, newInvGstRate, newInvMobile, newInvRoomNumber, newInvRoomCharges,
    newInvAdvancePaid, newInvPaymentMethod, newInvHybridRows, newInvType, newInvExtraPersonCharges,
    newInvDiscount, newInvNotes, search, dateFilterType, filterStartDate, filterEndDate,
    invoiceCategoryFilter, isConditionsModalOpen, onUpdateHotelSettings, setIsConditionsModalOpen,
    notification, setDateFilterType, setFilterStartDate, setFilterEndDate, posOrders, isCheckoutFormOpen,
    selectedCheckInId, setChargeCategory, setIsGstBillingEnabled, setCheckoutGstRate, isAmountOverridden,
    isFullyPending, setCheckoutHybridRows, setCheckoutPayMethod, isBookingInvoiceModalOpen,
    setNewInvHybridRows,
  };
}
