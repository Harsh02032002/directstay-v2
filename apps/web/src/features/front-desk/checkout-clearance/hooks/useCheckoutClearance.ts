import { useState, useEffect, useMemo } from 'react';
import { OtherServiceItem, PaymentMethod } from '@directstay/shared/types/hub';
import { useHotelTaxSettings } from '../../../../shared/lib/taxSettings';
import { BillCharge, calculateBill, normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { formatINRDecimal, getLocalTodayDateStr, resolveActualCheckOutDate } from '../../../../shared/lib/formatters';
import {
  applyCheckoutGuestEdits,
  cleanGstin,
  clockToHhmm,
  normalizeCheckoutGuestEdits,
  type CheckoutGuestEdits,
} from '@directstay/shared/billing/checkoutGuestEdits';
import { buildStayBill, isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { billableNightsOverrideOf, stayNights } from '@directstay/shared/billing/folioCollector';
import { solveDiscountForTotal } from '@directstay/shared/billing/negotiate';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { useHotelPaymentModes, buildPaymentOptions } from '../../../billing/PaymentModeDetailsCard';
import { HybridSplitRow, createInitialHybridRows, getValidHybridSplits, getHybridTotal } from '../../../billing/HybridSplitPaymentBox';
import type { CheckoutClearanceModalProps } from '../types';
import { serviceToChargeKind } from '../utils/serviceToChargeKind';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export type CheckoutGstMode = 'non_gst' | 'gst_extra' | 'including_gst';

export const CHECKOUT_GST_MODE_LABELS: Record<CheckoutGstMode, string> = {
  non_gst: 'Non-GST',
  gst_extra: 'GST Extra',
  including_gst: 'Including GST',
};

export function useCheckoutClearance({
  booking,
  hotelId,
  paymentModes,
  existingInvoice,
  allInvoices = [],
  billSettings,
  rawBooking,
  rawCheckin,
  posOrders = [],
  laundryOrders = [],
  waterBottles = [],
  waterBottleEnabled = false,
  rooms = [],
  currentRole,
  onClose,
  onPreviewInvoice,
  onCompleteFinalCheckout,
  onRegisterLostFound,
}: CheckoutClearanceModalProps) {
  // Hotel's own Configuration → Payment Mode (enabled + custom tenders, live UPI QR / Bank card)
  const hotelPayModes = useHotelPaymentModes(hotelId, paymentModes);
  const hotelPayCfg = buildPaymentOptions(hotelPayModes, 'checkout');
  const useConfiguredPay = hotelPayCfg.configured;

  const safeRoomNumbers: string[] =
    Array.isArray(booking.roomNumbers) && booking.roomNumbers.length > 0
      ? booking.roomNumbers
      : [(booking as any).roomNumber || (booking as any).room || '101'];
  const roomDisplay = safeRoomNumbers.join(', ');
  const paymentsList = Array.isArray(booking.payments) ? booking.payments : [];
  const guestName = booking.customerName || (booking as any).guestName || 'Guest';
  const bookingNo = booking.bookingNo || (booking as any).id || 'BK-101';
  const guestMobile = booking.mobile || (booking as any).phone || '';
  const checkInDate = booking.checkInDate || getTodayIst();
  const checkOutDate = booking.checkOutDate || getTodayIst();

  // Guest & stay details that print on the bill and can be corrected here: name, company, GSTIN, address,
  // check-in time, check-out date and time. Only fields that differ from the saved stay are sent.
  const todayStr = getLocalTodayDateStr();
  const autoCheckOutDate = resolveActualCheckOutDate({
    checkInDate,
    plannedCheckOutDate: checkOutDate,
    isOpenStay: booking.isOpenStay,
    actualDateStr: todayStr,
  }).effectiveCheckOutDate;
  const nowClock = () =>
    clockToHhmm(new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }));
  const initialGuestDetails = useMemo(() => {
    const c: any = rawCheckin || {};
    const b: any = rawBooking || {};
    const bk: any = booking || {};
    return {
      guestName: String(c.guestName || b.guestName || bk.customerName || '').replace(/\s+/g, ' ').trim(),
      companyName: String(c.companyName || b.companyName || bk.companyName || '').replace(/\s+/g, ' ').trim(),
      gstNumber: cleanGstin(c.gstNumber || b.gstNumber || c.companyGstin || bk.companyGst || ''),
      address: String(c.address || b.address || bk.address || '').replace(/\s+/g, ' ').trim(),
      checkInTime: clockToHhmm(c.arrivalTime || c.checkInTime || b.arrivalTime || b.checkInTime || bk.checkInTime || ''),
      checkOutTime: nowClock(),
    };
    // Re-read only when another stay is opened (live sync must not wipe what staff are typing).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking?.id]);
  const [guestDetails, setGuestDetails] = useState(initialGuestDetails);
  const [coCheckOutDate, setCoCheckOutDate] = useState<string>(autoCheckOutDate);
  useEffect(() => {
    setGuestDetails(initialGuestDetails);
    setCoCheckOutDate(autoCheckOutDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking?.id]);
  const setGuestDetail = (key: keyof typeof initialGuestDetails, value: string) =>
    setGuestDetails((prev) => ({ ...prev, [key]: value }));
  const guestEditsCheck = useMemo(() => {
    const t = (v: string) => String(v || '').replace(/\s+/g, ' ').trim();
    const e: CheckoutGuestEdits = {};
    if (t(guestDetails.guestName) !== initialGuestDetails.guestName) e.guestName = t(guestDetails.guestName);
    if (t(guestDetails.companyName) !== initialGuestDetails.companyName) e.companyName = t(guestDetails.companyName);
    if (cleanGstin(guestDetails.gstNumber) !== initialGuestDetails.gstNumber) e.gstNumber = cleanGstin(guestDetails.gstNumber);
    if (t(guestDetails.address) !== initialGuestDetails.address) e.address = t(guestDetails.address);
    if (guestDetails.checkInTime && guestDetails.checkInTime !== initialGuestDetails.checkInTime) e.checkInTime = guestDetails.checkInTime;
    if (guestDetails.checkOutTime && guestDetails.checkOutTime !== initialGuestDetails.checkOutTime) e.checkOutTime = guestDetails.checkOutTime;
    return normalizeCheckoutGuestEdits(e);
  }, [guestDetails, initialGuestDetails]);
  const guestEdits = guestEditsCheck.error ? {} : guestEditsCheck.edits;
  const maxCheckOutDate = autoCheckOutDate > todayStr ? autoCheckOutDate : todayStr;
  const checkOutDateError = !/^\d{4}-\d{2}-\d{2}$/.test(coCheckOutDate)
    ? 'Pick a check-out date.'
    : coCheckOutDate < String(checkInDate).slice(0, 10)
    ? 'Check-out date cannot be before the check-in date.'
    : coCheckOutDate > maxCheckOutDate
    ? 'Check-out date cannot be after today.'
    : '';
  const guestDetailsError = guestEditsCheck.error || checkOutDateError;

  // Pre-departure inspection checklist
  const [coRoomInspected, setCoRoomInspected] = useState(true);
  const [coMinibarVerified, setCoMinibarVerified] = useState(true);
  const [coLinenVerified, setCoLinenVerified] = useState(true);

  // Lost & Found quick registration during Checkout
  const [showCheckoutLf, setShowCheckoutLf] = useState(false);
  const [coLfItemName, setCoLfItemName] = useState('');
  const [coLfCategory, setCoLfCategory] = useState('Electronics');
  const [coLfStorage, setCoLfStorage] = useState('Front Desk Safe');
  const [coLfNotes, setCoLfNotes] = useState('');
  const [coLfLoggedItems, setCoLfLoggedItems] = useState<Array<{ itemName: string; category: string }>>([]);

  const handleLogCheckoutFoundItem = () => {
    if (!coLfItemName.trim()) return;
    onRegisterLostFound?.({
      itemName: coLfItemName.trim(),
      category: coLfCategory,
      description: coLfNotes.trim(),
      roomNumber: safeRoomNumbers[0] || roomDisplay,
      bookingId: booking.id,
      guestName,
      guestMobile,
      storageLocation: coLfStorage.trim() || 'Front Desk Safe',
    });
    setCoLfLoggedItems((prev) => [...prev, { itemName: coLfItemName.trim(), category: coLfCategory }]);
    setCoLfItemName('');
    setCoLfNotes('');
  };

  // Existing folio services (read-only) vs ONLY newly added checkout charges (fixes C1 double-charging!)
  const existingServices: OtherServiceItem[] = useMemo(
    () => (Array.isArray(booking.otherServices) ? booking.otherServices : []),
    [booking.otherServices]
  );
  const [addedServices, setAddedServices] = useState<OtherServiceItem[]>([]);
  const [chargeCategory, setChargeCategory] = useState<OtherServiceItem['serviceType']>('DAMAGE / FINE');
  const [chargeDesc, setChargeDesc] = useState('');
  const [chargeAmt, setChargeAmt] = useState<number>(0);
  const [coHasDamageFine, setCoHasDamageFine] = useState(false);

  // Bill adjustments & Tax — strictly locked if an invoice already exists for this stay
  const [taxSettings] = useHotelTaxSettings();
  const settings = billSettings || normalizeBillSettings(taxSettings);
  const configuredRoomGst = settings.roomGstRate;

  const isGstLockedByExistingInvoice = Boolean(
    existingInvoice &&
      !existingInvoice.id.startsWith('FOLIO-') &&
      isActiveInvoice(existingInvoice) &&
      !isSeparateFoodOnlyInvoiceRecord(existingInvoice)
  );
  const settledFood = useMemo(
    () => getSettledFoodInvoiceSummaryForStay(allInvoices, [booking.id, booking.bookingNo]),
    [allInvoices, booking.id, booking.bookingNo]
  );
  const existingInvHasGst = existingInvoice
    ? existingInvoice.isWithoutGst === true
      ? false
      : existingInvoice.gstRate !== undefined
      ? Number(existingInvoice.gstRate) > 0
      : Number(existingInvoice.totalTax || 0) > 0
    : false;

  const [discount, setDiscount] = useState<number>(booking.discountAmount || 0);
  // Manual billable nights (e.g. early check-in at 6 AM billed as 2 nights).
  // 0 = automatic (date-based 6 AM rule).
  const initialNightsOverride = billableNightsOverrideOf(rawCheckin as any, rawBooking as any, booking as any);
  const [nightsOverride, setNightsOverride] = useState<number>(initialNightsOverride);
  const [isGstEnabled, setIsGstEnabled] = useState<boolean>(
    isGstLockedByExistingInvoice
      ? existingInvHasGst
      : Boolean(booking.gstInvoice && Number(booking.taxRate ?? configuredRoomGst) > 0)
  );
  const [isInclusiveGst, setIsInclusiveGst] = useState<boolean>(() =>
    Boolean(
      (rawCheckin as any)?.roomRateIncludesGst ??
        (rawBooking as any)?.roomRateIncludesGst ??
        settings.roomRateIncludesGst
    )
  );

  // GST mode of the bill already made for this stay (null when there is none). Picking another mode at check-out
  // replaces that bill: it is marked Superseded and a new bill is made under a new number.
  const invoiceGstMode: CheckoutGstMode | null = isGstLockedByExistingInvoice
    ? !existingInvHasGst
      ? 'non_gst'
      : ((rawCheckin as any)?.roomRateIncludesGst ??
          (rawBooking as any)?.roomRateIncludesGst ??
          settings.roomRateIncludesGst)
      ? 'including_gst'
      : 'gst_extra'
    : null;
  const selectedGstMode: CheckoutGstMode = !isGstEnabled ? 'non_gst' : isInclusiveGst ? 'including_gst' : 'gst_extra';
  const gstModeChangedFromInvoice = invoiceGstMode !== null && invoiceGstMode !== selectedGstMode;
  // A draft bill (FOLIO/… or not yet finalized) only gets its final number at check-out, so nothing is replaced.
  const existingBillIsDraft = Boolean(
    existingInvoice &&
      (!existingInvoice.invoiceNumber ||
        String(existingInvoice.invoiceNumber).startsWith('FOLIO/') ||
        (existingInvoice.invoiceStatus !== 'Finalized' && existingInvoice.isFinalInvoice !== true))
  );

  // Payment Clearance State (Single, Split Payment, or Refund)
  const [isSplitPayment, setIsSplitPayment] = useState<boolean>(false);
  const [coMarkPaid, setCoMarkPaid] = useState<boolean>(false);
  const [payInputsTouched, setPayInputsTouched] = useState<boolean>(false);
  const [primaryPayMethod, setPrimaryPayMethod] = useState<PaymentMethod>('UPI');
  const [primaryPayAmount, setPrimaryPayAmount] = useState<number>(0);
  const [primaryRef, setPrimaryRef] = useState<string>(`TXN-${Math.floor(100000 + Math.random() * 900000)}`);

  const [secondaryPayMethod, setSecondaryPayMethod] = useState<PaymentMethod>('Cash');
  const [secondaryPayAmount, setSecondaryPayAmount] = useState<number>(0);
  const [secondaryRef, setSecondaryRef] = useState<string>(`CASH-${Math.floor(1000 + Math.random() * 9000)}`);

  // Extra Hybrid / Split rows beyond the first two (Cash + UPI + Card + Bank + custom tenders)
  const [extraSplitRows, setExtraSplitRows] = useState<
    Array<{ id: string; method: PaymentMethod; amount: number; ref: string }>
  >([]);

  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [confirmExplicitRefund, setConfirmExplicitRefund] = useState<boolean>(false);
  const [allowCreditCheckout, setAllowCreditCheckout] = useState<boolean>(false);
  const [splitFoodRoomBill, setSplitFoodRoomBill] = useState<boolean>(false);
  // Independent Settlement state for Split Room Bill & Split Food Bill (each supports Hybrid / Split Payment!)
  const [roomSettleMode, setRoomSettleMode] = useState<string>('UPI');
  const [roomSettleAmt, setRoomSettleAmt] = useState<string>('');
  const [roomHybridRows, setRoomHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0));
  const [foodSettleMode, setFoodSettleMode] = useState<string>('Cash');
  const [foodSettleAmt, setFoodSettleAmt] = useState<string>('');
  const [foodHybridRows, setFoodHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0));

  useEffect(() => {
    if (booking) {
      setAddedServices([]);
      setDiscount(booking.discountAmount || 0);
      setNightsOverride(initialNightsOverride);
      if (isGstLockedByExistingInvoice) {
        setIsGstEnabled(existingInvHasGst);
      } else {
        const bRate = booking.taxRate !== undefined ? Number(booking.taxRate) : configuredRoomGst;
        setIsGstEnabled(Boolean(booking.gstInvoice && bRate > 0));
      }
      setIsInclusiveGst(
        Boolean(
          (rawCheckin as any)?.roomRateIncludesGst ??
            (rawBooking as any)?.roomRateIncludesGst ??
            settings.roomRateIncludesGst
        )
      );
      setIsSplitPayment(false);
      setExtraSplitRows([]);
      setCoMarkPaid(false);
      setPayInputsTouched(false);
      setPrimaryPayAmount(0);
      setSecondaryPayAmount(0);
      setAllowCreditCheckout(false);
      setSplitFoodRoomBill(false);
      setRoomSettleMode('UPI');
      setRoomSettleAmt('');
      setRoomHybridRows(createInitialHybridRows(0));
      setFoodSettleMode('Cash');
      setFoodSettleAmt('');
      setFoodHybridRows(createInitialHybridRows(0));
      setPrimaryRef(`TXN-${Math.floor(100000 + Math.random() * 900000)}`);
      setSecondaryRef(`CASH-${Math.floor(1000 + Math.random() * 9000)}`);
    }
  }, [booking?.id, configuredRoomGst, isGstLockedByExistingInvoice, existingInvHasGst]);

  // Convert ONLY newly added checkout charges to BillCharge[]
  const additionalBillCharges: BillCharge[] = useMemo(
    () =>
      addedServices.map((s) => ({
        id: s.id,
        kind: serviceToChargeKind(s.serviceType, s.description),
        description: s.description,
        amount: r2(s.amount),
        date: getTodayIst(),
        roomNumber: s.roomNumber || safeRoomNumbers[0] || '',
        sourceKey: `chk:${s.id}`,
      })),
    [addedServices, safeRoomNumbers]
  );

  // Single Source of Truth Bill Calculation
  const withNights = (rec: any) => {
    if (!rec) return rec;
    // The stay record's saved "rate includes GST" flag wins over the bill settings, so the GST mode picked on
    // this screen is put on the copy too; otherwise the totals here would not follow the Including GST button.
    const next = { ...rec, roomRateIncludesGst: isInclusiveGst };
    // Nights follow the check-out date picked here (the same date the check-out sends to the server), and a
    // corrected check-in time can move a night under the 6 AM rule, exactly as the server will bill it.
    if (!checkOutDateError) next.checkOutDate = coCheckOutDate;
    applyCheckoutGuestEdits(guestEdits, next);
    if (nightsOverride > 0) next.billableNightsOverride = nightsOverride;
    else delete next.billableNightsOverride;
    return next;
  };
  const buildBillWith = (discountValue: number) =>
      buildStayBill({
        booking: withNights(rawBooking || booking),
        checkin: withNights(rawCheckin || null),
        posOrders,
        laundryOrders,
        waterBottles,
        rooms,
        settings: { ...settings, roomRateIncludesGst: isInclusiveGst },
        additionalCharges: additionalBillCharges,
        gstEnabledOverride: isGstEnabled,
        discountOverride: discountValue,
        ...(settledFood.hasSettledFoodInvoice
          ? {
              excludeFoodOrderNumbers: settledFood.billedPosOrderNumbers,
              excludeAllPriorFood: settledFood.billedPosOrderNumbers.length === 0,
              excludeFoodSettlementPayments: true,
              excludePaymentIds: settledFood.settledFoodPaymentIds,
            }
          : {}),
      });
  const stayBill = useMemo(
    () => buildBillWith(discount),
    // buildBillWith is rebuilt each render from exactly the inputs listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      nightsOverride,
      rawBooking,
      booking,
      rawCheckin,
      posOrders,
      laundryOrders,
      waterBottles,
      rooms,
      settings,
      additionalBillCharges,
      isGstEnabled,
      isInclusiveGst,
      discount,
      settledFood,
      coCheckOutDate,
      checkOutDateError,
      guestEditsCheck,
    ]
  );

  const { folio, bill } = stayBill;
  const nights = folio.nights || Math.max(1, Number(booking.nights) || 1);
  // The stay as this screen bills it (check-out date, check-in time and billable nights picked here): the
  // night-wise tariff row reads it, so it lists exactly the nights on the bill.
  const tariffStay = withNights(rawCheckin || null);
  const autoNights = stayNights(
    String((rawCheckin as any)?.checkInDate || booking.checkInDate || '').slice(0, 10),
    checkOutDateError ? String((rawCheckin as any)?.checkOutDate || booking.checkOutDate || '').slice(0, 10) : coCheckOutDate,
    Number(booking.nights) || undefined,
    guestEdits.checkInTime ||
      String((rawCheckin as any)?.arrivalTime || (rawCheckin as any)?.checkInTime || (rawBooking as any)?.checkInTime || '')
  );

  // "Guest pays" negotiation: find the discount that makes the grand total
  // equal the agreed amount (GST recalculated on the discounted value).
  const applyNegotiatedTotal = (target: number): number | null => {
    const d = solveDiscountForTotal((v) => buildBillWith(v).bill.grandTotal, Number(target));
    if (d === null) return null;
    setDiscount(d);
    return d;
  };
  const roomTariffTotal = r2(
    bill.legacy.roomCharges +
      bill.legacy.extraBedCharges +
      bill.legacy.extraPersonCharges +
      bill.legacy.earlyCheckInCharges +
      bill.legacy.lateCheckOutCharges
  );
  const extrasTotal = r2(bill.subtotal - roomTariffTotal);
  const activeGstRate = bill.headlineGstRate;
  const cgstAmt = bill.cgst;
  const sgstAmt = bill.sgst;
  const gstAmount = bill.totalTax;
  const grandTotal = bill.grandTotal;
  const alreadyPaid = bill.receipts;
  const netOutstanding = bill.balance;
  const refundableExcess = bill.refundDue;

  // Sum of extra Hybrid rows (only when Hybrid / Split is active)
  const extraSplitSum = isSplitPayment
    ? r2(extraSplitRows.reduce((s, r) => s + (Number(r.amount) || 0), 0))
    : 0;

  // If client disabled the currently selected tender in Payment Mode setup, fall back to an enabled one
  useEffect(() => {
    if (!useConfiguredPay) return;
    const opts = hotelPayCfg.options;
    if (!opts.some((o) => o.value === primaryPayMethod)) {
      setPrimaryPayMethod(opts[0].value as PaymentMethod);
    }
    if (!opts.some((o) => o.value === secondaryPayMethod)) {
      setSecondaryPayMethod((opts[1] || opts[0]).value as PaymentMethod);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useConfiguredPay, hotelPayModes]);

  // Keep payment inputs synchronized with checkbox & net balance without prematurely marking unpaid bills as paid
  useEffect(() => {
    if (netOutstanding <= 0) {
      setCoMarkPaid(true);
      setPrimaryPayAmount(0);
      setSecondaryPayAmount(0);
    } else if (coMarkPaid && !payInputsTouched) {
      if (!isSplitPayment) {
        setPrimaryPayAmount(netOutstanding);
        setSecondaryPayAmount(0);
      } else {
        const half = r2(Math.round(netOutstanding / 2));
        setPrimaryPayAmount(half);
        setSecondaryPayAmount(Math.max(0, r2(netOutstanding - half)));
      }
    } else if (!payInputsTouched) {
      setPrimaryPayAmount(0);
      setSecondaryPayAmount(0);
      setCoMarkPaid(false);
    } else {
      const currentEntered = r2(
        (Number(primaryPayAmount) || 0) + (isSplitPayment ? (Number(secondaryPayAmount) || 0) + extraSplitSum : 0)
      );
      setCoMarkPaid(currentEntered >= r2(netOutstanding));
    }
    setRefundAmount(confirmExplicitRefund ? refundableExcess : 0);
  }, [netOutstanding, refundableExcess, isSplitPayment, coMarkPaid, payInputsTouched, extraSplitSum, confirmExplicitRefund]);

  const handleAddCharge = (
    descOverride?: string,
    amtOverride?: number,
    catOverride?: OtherServiceItem['serviceType']
  ) => {
    const finalAmt = r2(amtOverride !== undefined ? amtOverride : chargeAmt);
    const finalDesc = descOverride || chargeDesc.trim() || 'Miscellaneous Charge';
    const finalCat = catOverride || chargeCategory;
    if (finalAmt <= 0) return;

    const newItem: OtherServiceItem = {
      id: `CHK-CHG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      bookingId: booking.id,
      orderNumber: `CHK-${Math.floor(100 + Math.random() * 900)}`,
      roomNumber: safeRoomNumbers[0] || '101',
      roomName: `Room ${safeRoomNumbers[0] || '101'}`,
      serviceType: finalCat,
      description: finalDesc,
      itemsSummary: finalDesc,
      quantity: 1,
      amount: finalAmt,
      taxAmount: 0,
      dateTime: getTodayIst(),
      isPaid: false,
    };

    setAddedServices((prev) => [...prev, newItem]);
    setChargeDesc('');
    setChargeAmt(0);
  };

  const handleRemoveAddedCharge = (id: string) => {
    setAddedServices((prev) => prev.filter((c) => c.id !== id));
  };

  // Authoritative Split Room vs Food Breakdown (100% exact to the paise: Room Split + Food Split === Grand Total)
  const foodPreTaxAuth = r2(Number(bill.legacy.foodCharges) || 0);
  const splitRoomOnlyBill = useMemo(() => {
    const nonFoodCharges = stayBill.folio.charges.filter((c) => c.kind !== 'food');
    return calculateBill({
      charges: nonFoodCharges,
      payments: [],
      discount,
      gstEnabled: isGstEnabled,
      settings: { ...settings, roomRateIncludesGst: isInclusiveGst },
    });
  }, [stayBill.folio.charges, discount, isGstEnabled, settings, isInclusiveGst]);

  const splitFoodGrandTotal =
    foodPreTaxAuth > 0 ? Math.max(0, r2(grandTotal - splitRoomOnlyBill.grandTotal)) : 0;
  const splitFoodGst = Math.max(0, r2(splitFoodGrandTotal - foodPreTaxAuth));
  const splitRoomBalanceDue = Math.max(0, r2(splitRoomOnlyBill.grandTotal - alreadyPaid));
  const splitFoodBalanceDue = Math.max(0, r2(netOutstanding - splitRoomBalanceDue));

  const roomSettlingNow = splitFoodRoomBill
    ? roomSettleMode === '__HYBRID__'
      ? getHybridTotal(roomHybridRows)
      : r2(Math.max(0, parseFloat(roomSettleAmt) || 0))
    : 0;
  const foodSettlingNow = splitFoodRoomBill
    ? foodSettleMode === '__HYBRID__'
      ? getHybridTotal(foodHybridRows)
      : r2(Math.max(0, parseFloat(foodSettleAmt) || 0))
    : 0;

  const totalCollectingNow = splitFoodRoomBill
    ? r2(roomSettlingNow + foodSettlingNow)
    : r2(
        (Number(primaryPayAmount) || 0) + (isSplitPayment ? (Number(secondaryPayAmount) || 0) + extraSplitSum : 0)
      );
  const remainingAfterCollection = Math.max(0, r2(netOutstanding - totalCollectingNow));

  const handleConfirmCheckout = () => {
    if (guestDetailsError) {
      window.alert(`Please fix the guest & stay details first:\n${guestDetailsError}`);
      return;
    }
    if (settledFood.hasSettledFoodInvoice && settledFood.pendingFoodDue > 0) {
      const ok = window.confirm(
        `Separate Food Bill ${settledFood.pendingFoodInvoiceNumbers.join(', ')} still has ${formatINRDecimal(settledFood.pendingFoodDue)} to collect, and it is not in this check-out total.\n\n` +
          `Cancel, and collect it from Invoices → Record Payment first.\nPress OK only if the guest will pay it later.`
      );
      if (!ok) return;
    }
    if (gstModeChangedFromInvoice && invoiceGstMode && !existingBillIsDraft) {
      const ok = window.confirm(
        `Bill ${existingInvoice?.invoiceNumber || ''} was made as ${CHECKOUT_GST_MODE_LABELS[invoiceGstMode]}.\n\n` +
          `Checking out as ${CHECKOUT_GST_MODE_LABELS[selectedGstMode]} marks that bill Superseded and makes a new bill with a new number.\n` +
          `Press OK to continue.`
      );
      if (!ok) return;
    }
    const paymentsToRecord: Array<{ amount: number; method: PaymentMethod; referenceNo: string; notes: string }> = [];

    if (splitFoodRoomBill && foodPreTaxAuth > 0) {
      // 1. Record Room Bill Settlement (Single OR Hybrid Split)
      if (roomSettleMode === '__HYBRID__') {
        getValidHybridSplits(roomHybridRows).forEach((sp, idx) => {
          paymentsToRecord.push({
            amount: r2(sp.amount),
            method: sp.method as PaymentMethod,
            referenceNo: sp.reference || `ROOM-HYB-${Date.now()}-${idx + 1}`,
            notes: `Room Bill Hybrid Settlement (${sp.method})`,
          });
        });
      } else if (roomSettlingNow > 0) {
        paymentsToRecord.push({
          amount: r2(roomSettlingNow),
          method: roomSettleMode as PaymentMethod,
          referenceNo: `ROOM-${Date.now().toString().slice(-6)}`,
          notes: `Room Bill Settlement (${roomSettleMode})`,
        });
      }

      // 2. Record Separate Food Bill Settlement (Single OR Hybrid Split)
      if (foodSettleMode === '__HYBRID__') {
        getValidHybridSplits(foodHybridRows).forEach((sp, idx) => {
          paymentsToRecord.push({
            amount: r2(sp.amount),
            method: sp.method as PaymentMethod,
            referenceNo: sp.reference || `FOOD-HYB-${Date.now()}-${idx + 1}`,
            notes: `Food Bill Hybrid Settlement (${sp.method})`,
          });
        });
      } else if (foodSettlingNow > 0) {
        paymentsToRecord.push({
          amount: r2(foodSettlingNow),
          method: foodSettleMode as PaymentMethod,
          referenceNo: `FOOD-${Date.now().toString().slice(-6)}`,
          notes: `Food Bill Settlement (${foodSettleMode})`,
        });
      }
    } else {
      if (primaryPayAmount > 0) {
        paymentsToRecord.push({
          amount: r2(primaryPayAmount),
          method: primaryPayMethod,
          referenceNo: primaryRef || `TXN-${Date.now()}`,
          notes: isSplitPayment ? 'Checkout Split Payment (Part 1)' : 'Final Checkout Settlement',
        });
      }
      if (isSplitPayment && secondaryPayAmount > 0) {
        paymentsToRecord.push({
          amount: r2(secondaryPayAmount),
          method: secondaryPayMethod,
          referenceNo: secondaryRef || `SPLIT-${Date.now()}`,
          notes: 'Checkout Split Payment (Part 2)',
        });
      }
      if (isSplitPayment) {
        extraSplitRows.forEach((row, idx) => {
          if ((Number(row.amount) || 0) > 0) {
            paymentsToRecord.push({
              amount: r2(Number(row.amount)),
              method: row.method,
              referenceNo: row.ref || `SPLIT-${Date.now()}-${idx + 3}`,
              notes: `Checkout Split Payment (Part ${idx + 3})`,
            });
          }
        });
      }
    }

    onCompleteFinalCheckout({
      bookingId: booking.id,
      addedServices, // ONLY newly added checkout charges!
      updatedDiscount: r2(discount),
      billableNightsOverride: nightsOverride > 0 ? nightsOverride : initialNightsOverride > 0 ? 0 : undefined,
      withGst: isGstEnabled,
      roomRateIncludesGst: isGstEnabled && isInclusiveGst,
      updatedGstRate: isGstEnabled ? configuredRoomGst : 0,
      paymentsToRecord,
      refundAmount: r2(refundAmount),
      isFoodRoomSplitSettled: Boolean(splitFoodRoomBill && foodPreTaxAuth > 0),
      checkOutDate: coCheckOutDate,
      ...(Object.keys(guestEdits).length > 0 ? { guestEdits } : {}),
    });
  };

  return {
    bookingNo, guestName, guestMobile, roomDisplay, onClose, checkInDate, checkOutDate, booking, nights,
    roomTariffTotal, isGstEnabled, settings, safeRoomNumbers, netOutstanding, allowCreditCheckout,
    totalCollectingNow, coRoomInspected, setCoRoomInspected, coMinibarVerified, setCoMinibarVerified,
    waterBottleEnabled, coLinenVerified, setCoLinenVerified, existingServices, coHasDamageFine,
    addedServices, setCoHasDamageFine, onRegisterLostFound, setShowCheckoutLf, showCheckoutLf,
    coLfLoggedItems, coLfItemName, setCoLfItemName, coLfCategory, setCoLfCategory, coLfStorage,
    setCoLfStorage, handleLogCheckoutFoundItem, coLfNotes, setCoLfNotes, handleAddCharge, chargeCategory,
    setChargeCategory, chargeDesc, setChargeDesc, chargeAmt, setChargeAmt, handleRemoveAddedCharge,
    extrasTotal, discount, setDiscount, nightsOverride, setNightsOverride, autoNights, applyNegotiatedTotal, isGstLockedByExistingInvoice, existingInvoice, gstAmount,
    isInclusiveGst, configuredRoomGst, setIsGstEnabled, setIsInclusiveGst, cgstAmt, sgstAmt, grandTotal,
    invoiceGstMode, gstModeChangedFromInvoice, existingBillIsDraft, selectedGstMode,
    paymentsList, alreadyPaid, refundableExcess, foodPreTaxAuth, rawCheckin, rawBooking, posOrders,
    useConfiguredPay, hotelPayCfg, splitFoodGrandTotal, splitFoodRoomBill, setSplitFoodRoomBill,
    setRoomSettleMode, setRoomSettleAmt, splitRoomBalanceDue, setRoomHybridRows, setFoodSettleMode,
    setFoodSettleAmt, splitFoodBalanceDue, setFoodHybridRows, splitRoomOnlyBill, roomSettleMode,
    roomSettleAmt, roomHybridRows, splitFoodGst, foodSettleMode, foodSettleAmt, foodHybridRows,
    roomSettlingNow, foodSettlingNow, remainingAfterCollection, setAllowCreditCheckout, setIsSplitPayment,
    isSplitPayment, settledFood, confirmExplicitRefund, setConfirmExplicitRefund, setPayInputsTouched,
    setCoMarkPaid, setPrimaryPayAmount, setSecondaryPayAmount, primaryPayMethod, setPrimaryPayMethod,
    primaryPayAmount, secondaryPayAmount, extraSplitSum, primaryRef, setPrimaryRef, hotelPayModes,
    secondaryPayMethod, setSecondaryPayMethod, secondaryRef, setSecondaryRef, extraSplitRows,
    setExtraSplitRows, onPreviewInvoice, activeGstRate, handleConfirmCheckout,
    guestDetails, setGuestDetail, initialGuestDetails, guestEdits, guestDetailsError, coCheckOutDate,
    setCoCheckOutDate, autoCheckOutDate, maxCheckOutDate, todayStr, tariffStay, hotelId, currentRole,
  };
}

export type CheckoutClearanceModel = ReturnType<typeof useCheckoutClearance>;
