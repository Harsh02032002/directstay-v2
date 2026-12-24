import { useState, useRef, useEffect } from 'react';
import { GuestCheckIn, ExtraCharge, PaymentRecord } from '@directstay/shared/types/pms';
import { BillCharge, BillPayment, BillSettings, calculateBill, normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { billableNightsOverrideOf, stayNights } from '@directstay/shared/billing/folioCollector';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { getLocalTodayDateStr, resolveActualCheckOutDate } from '../../../../shared/lib/formatters';
import { buildStayBill, isActiveInvoice, isSeparateFoodOnlyInvoiceRecord, requestAtomicGrcNumber, toGrcPrintData } from '@directstay/shared/billing/stayBilling';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { defaultGrcTerms, renderGrcHtml } from '@directstay/shared/print/printTemplates';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { useHotelPaymentModes, buildPaymentOptions } from '../../../billing/PaymentModeDetailsCard';
import { HybridSplitRow, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { SplitMode } from '../utils/paymentTypes';
import type { useFrontDesk } from '../hooks/useFrontDesk';

export function useCheckoutConfirmation(model: ReturnType<typeof useFrontDesk>) {
  const {
    hotelSettings, bookings, onUpdateCheckins, checkins, rooms, invoices, posOrders, waterBottles,
  } = model;

  const [viewingGrc, setViewingGrc] = useState<GuestCheckIn | null>(null);
  const [viewingDocument, setViewingDocument] = useState<{ title: string; type: string; guestName: string; roomNumber: string; date: string; fileData?: string } | null>(null);

  // Edit In-House / Walk-In Guest Modal State
  const [editingInHouseGuest, setEditingInHouseGuest] = useState<GuestCheckIn | null>(null);
  const [isSavingCheckoutRevision, setIsSavingCheckoutRevision] = useState(false);
  const checkoutRevisionSavingRef = useRef(false);
  const checkoutRevisionIntentRef = useRef<string | null>(null);
  const [editGuestName, setEditGuestName] = useState('');
  const [editGuestMobile, setEditGuestMobile] = useState('');
  const [editGuestEmail, setEditGuestEmail] = useState('');
  const [editGuestAddress, setEditGuestAddress] = useState('');
  const [editGuestIdType, setEditGuestIdType] = useState('Aadhaar');
  const [editGuestIdNumber, setEditGuestIdNumber] = useState('');
  const [editGuestRoomNo, setEditGuestRoomNo] = useState('');
  const [editGuestCheckInDate, setEditGuestCheckInDate] = useState('');
  const [editGuestCheckOutDate, setEditGuestCheckOutDate] = useState('');
  // Set when the edit box was opened by "Continue Stay": the check-out date before extending.
  const [continueStayFrom, setContinueStayFrom] = useState<string | null>(null);
  // Optional new per-night rate for the extended nights (blank = same rate).
  const [continueRate, setContinueRate] = useState('');
  const [editGuestNumGuests, setEditGuestNumGuests] = useState(2);
  const [editGuestRoomRate, setEditGuestRoomRate] = useState(2000);
  const [editGuestAdvance, setEditGuestAdvance] = useState(0);
  const [editGuestCompanyName, setEditGuestCompanyName] = useState('');
  const [editGuestGstNumber, setEditGuestGstNumber] = useState('');
  const [editGuestBookingType, setEditGuestBookingType] = useState<'Individual' | 'Group' | 'Corporate' | 'Event / Banquet'>('Individual');
  const [editGuestBookingSource, setEditGuestBookingSource] = useState<string>('Walk-in');
  const [coSplitFoodBill, setCoSplitFoodBill] = useState<boolean>(false);
  const [coRoomSettleMode, setCoRoomSettleMode] = useState<string>('UPI');
  const [coRoomSettleAmt, setCoRoomSettleAmt] = useState<string>('');
  const [coRoomHybridRows, setCoRoomHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0));
  const [coFoodSettleMode, setCoFoodSettleMode] = useState<string>('Cash');
  const [coFoodSettleAmt, setCoFoodSettleAmt] = useState<string>('');
  const [coFoodHybridRows, setCoFoodHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0));
  const [editGuestHasExtraBed, setEditGuestHasExtraBed] = useState(false);
  const [editGuestExtraBedCount, setEditGuestExtraBedCount] = useState(1);
  const [editGuestExtraBedRate, setEditGuestExtraBedRate] = useState(500);
  const [editGuestHasExtraPerson, setEditGuestHasExtraPerson] = useState(false);
  const [editGuestExtraPersonCount, setEditGuestExtraPersonCount] = useState(0);
  const [editGuestExtraPersonRate, setEditGuestExtraPersonRate] = useState(500);
  const [editGuestExtraCharges, setEditGuestExtraCharges] = useState<ExtraCharge[]>([]);
  const [editExtraChargesDirty, setEditExtraChargesDirty] = useState(false);
  const [editNewSvcCategory, setEditNewSvcCategory] = useState<ExtraCharge['category']>('Other');
  const [editNewSvcDesc, setEditNewSvcDesc] = useState('');
  const [editNewSvcAmount, setEditNewSvcAmount] = useState<string>('');
  const [editGuestDiscount, setEditGuestDiscount] = useState(0);
  const [editGuestPaymentMethod, setEditGuestPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Online' | 'Custom'>('UPI');
  const [editCustomPayLabel, setEditCustomPayLabel] = useState('');
  type GstOptionMode = 'non_gst' | 'gst_extra' | 'including_gst';
  const [editGuestGstMode, setEditGuestGstMode] = useState<GstOptionMode>('gst_extra');

  // Hybrid / Split payment (e.g. ₹2000 Cash + rest UPI) for In-House Edit & Check-Out modals
  const SPLIT_MODES: SplitMode[] = ['Cash', 'UPI', 'Card', 'Bank', 'Other'];
  const emptySplit: Record<SplitMode, number | ''> = { Cash: '', UPI: '', Card: '', Bank: '', Other: '' };
  const [editHybridPay, setEditHybridPay] = useState(false);
  const [editSplit, setEditSplit] = useState<Record<SplitMode, number | ''>>(emptySplit);
  const [editSplitOtherLabel, setEditSplitOtherLabel] = useState('');
  const [editPaymentDirty, setEditPaymentDirty] = useState(false);
  const editSplitTotal = SPLIT_MODES.reduce((s, m) => s + (Number(editSplit[m]) || 0), 0);
  const normalizeSplitMode = (m: any): SplitMode => {
    const v = String(m || '').toLowerCase();
    if (v === 'cash') return 'Cash';
    if (v === 'upi') return 'UPI';
    if (v === 'card') return 'Card';
    if (v === 'bank' || v === 'online' || v === 'bank transfer' || v === 'neft') return 'Bank';
    return 'Other';
  };

  // Check-Out Confirmation & Room Damage / Fine Modal State
  const [checkoutConfirmGuest, setCheckoutConfirmGuest] = useState<GuestCheckIn | null>(null);
  const [coHasDamageFine, setCoHasDamageFine] = useState<boolean>(false);
  const [coDamageDesc, setCoDamageDesc] = useState<string>('');
  const [coDamageAmount, setCoDamageAmount] = useState<number>(0);
  const [coPayAmount, setCoPayAmount] = useState<number>(0);
  const [coPayAmountTouched, setCoPayAmountTouched] = useState<boolean>(false);
  const [coPayMethod, setCoPayMethod] = useState<'UPI' | 'Cash' | 'Card' | 'Bank' | 'Custom'>('UPI');
  const [coCustomPayLabel, setCoCustomPayLabel] = useState<string>('');

  // Hotel's own Configuration → Payment Mode (enabled + custom tenders, live UPI QR / Bank card)
  const hotelPayModes = useHotelPaymentModes(
    (hotelSettings as any)?.id,
    (hotelSettings as any)?.paymentModes
  );
  const hotelPayCfg = buildPaymentOptions(hotelPayModes, 'checkout');
  const useConfiguredPay = hotelPayCfg.configured;
  const CO_BUILTIN_VALUES = ['Cash', 'UPI', 'Card', 'Bank Transfer'];
  const coBuiltinEnabled = (v: string) => !useConfiguredPay || hotelPayCfg.options.some((o) => o.value === v);
  const coConfiguredExtras = useConfiguredPay
    ? hotelPayCfg.options.filter((o) => !CO_BUILTIN_VALUES.includes(o.value))
    : [];
  const coSelectValue =
    coPayMethod === 'Custom' && coConfiguredExtras.some((o) => o.value === coCustomPayLabel.trim())
      ? `custom::${coCustomPayLabel.trim()}`
      : coPayMethod;
  const coDetailsValue =
    coPayMethod === 'Custom' ? coCustomPayLabel.trim() : coPayMethod === 'Bank' ? 'Bank Transfer' : coPayMethod;
  useEffect(() => {
    if (!useConfiguredPay || coPayMethod === 'Custom') return;
    const current = coPayMethod === 'Bank' ? 'Bank Transfer' : coPayMethod;
    if (hotelPayCfg.options.some((o) => o.value === current)) return;
    const first = hotelPayCfg.options[0];
    if (CO_BUILTIN_VALUES.includes(first.value)) {
      setCoPayMethod((first.value === 'Bank Transfer' ? 'Bank' : first.value) as any);
    } else {
      setCoPayMethod('Custom');
      setCoCustomPayLabel(first.value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useConfiguredPay, coPayMethod, hotelPayModes]);
  const [coHybridPay, setCoHybridPay] = useState<boolean>(false);
  const [coSplit, setCoSplit] = useState<Record<SplitMode, number | ''>>(emptySplit);
  const [coSplitOtherLabel, setCoSplitOtherLabel] = useState<string>('');
  const [coSplitTarget, setCoSplitTarget] = useState<'checkout' | 'advance'>('checkout');
  const coSplitTotal = r2(SPLIT_MODES.reduce((s, m) => s + (Number(coSplit[m]) || 0), 0));
  const [coRoomInspected, setCoRoomInspected] = useState<boolean>(true);
  const [coMinibarVerified, setCoMinibarVerified] = useState<boolean>(true);
  const [coLinenVerified, setCoLinenVerified] = useState<boolean>(true);
  // Editable bill adjustments in the Check-Out modal (same fields as "Edit Invoice"). A key that is absent = automatic value.
  const [coOv, setCoOv] = useState<Record<string, string>>({});
  const [coMarkPaid, setCoMarkPaid] = useState<boolean>(false);
  const coOvNum = (ov: Record<string, string>, key: string): number | undefined => {
    if (!(key in ov)) return undefined;
    const n = Number(ov[key]);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  };
  const [isConditionsModalOpen, setIsConditionsModalOpen] = useState<boolean>(false);
  const [editingCheckedOutGuest, setEditingCheckedOutGuest] = useState<GuestCheckIn | null>(null);
  const [checkedOutHistoryFilter, setCheckedOutHistoryFilter] = useState<'today' | '7days' | 'all'>('today');
  const [checkedOutSearch, setCheckedOutSearch] = useState<string>('');
  const preCheckoutGuestSnapRef = useRef<{
    id: string;
    payments?: PaymentRecord[];
    extraCharges?: ExtraCharge[];
    cashAmountPaid?: number;
    onlineAmountPaid?: number;
    advanceAmount?: number;
    totalAmount?: number;
    gstAmount?: number;
    discount?: number;
    pendingAmount?: number;
  } | null>(null);

  const handleOpenCheckoutConfirmModal = (guest: GuestCheckIn) => {
    preCheckoutGuestSnapRef.current = {
      id: guest.id,
      payments: Array.isArray(guest.payments) ? guest.payments.map(p => ({ ...p })) : [],
      extraCharges: Array.isArray(guest.extraCharges) ? guest.extraCharges.map(ec => ({ ...ec })) : [],
      cashAmountPaid: Number(guest.cashAmountPaid) || 0,
      onlineAmountPaid: Number(guest.onlineAmountPaid) || 0,
      advanceAmount: Number(guest.advanceAmount) || 0,
      totalAmount: Number(guest.totalAmount) || 0,
      gstAmount: Number(guest.gstAmount) || 0,
      discount: Number(guest.discount ?? guest.discountAmount ?? 0) || 0,
      pendingAmount: Number(guest.pendingAmount) || 0,
    };
    setCheckoutConfirmGuest(guest);
    setCoHasDamageFine(false);
    setCoDamageDesc('');
    setCoDamageAmount(0);
    setCoPayAmountTouched(false);
    setCoPayAmount(0);
    setCoPayMethod((guest.paymentMethod as any) === 'Cash' ? 'Cash' : 'UPI');
    setCoCustomPayLabel('');
    setCoHybridPay(false);
    setCoSplit(emptySplit);
    setCoSplitOtherLabel('');
    setCoRoomInspected(true);
    setCoMinibarVerified(true);
    setCoLinenVerified(true);
    setCoOv({});
    setCoSplitFoodBill(false);
    setCoRoomSettleMode('UPI');
    setCoRoomSettleAmt('');
    setCoRoomHybridRows(createInitialHybridRows(0));
    setCoFoodSettleMode('Cash');
    setCoFoodSettleAmt('');
    setCoFoodHybridRows(createInitialHybridRows(0));
    const initialCalc = computeConfirmGuestFinancials(guest, 0, {}, { atCheckout: true });
    setCoMarkPaid(initialCalc.balanceDue <= 0);
    setCoSplitTarget(initialCalc.balanceDue <= 0 && initialCalc.alreadyPaid > 0 ? 'advance' : 'checkout');
  };

  const handlePrintGuestGrc = async (guest: GuestCheckIn) => {
    const billSettings = normalizeBillSettings(hotelSettings);
    const matchedBooking =
      bookings.find(
        b =>
          b.id === guest.id ||
          ((guest as any).bookingId && b.id === (guest as any).bookingId)
      ) || null;
    const persistedRegNo = String((guest as any).grcNumber || (matchedBooking as any)?.grcNumber || '').trim();
    const regNo =
      persistedRegNo ||
      (await requestAtomicGrcNumber({
        existingGrc: persistedRegNo,
        checkinId: guest.id,
        bookingId: matchedBooking?.id || (guest as any).bookingId || guest.id,
        settings: billSettings,
      })) ||
      'PENDING (Assigned by Server)';
    if (!persistedRegNo && regNo && !regNo.startsWith('PENDING')) {
      onUpdateCheckins(
        checkins.map(c => (c.id === guest.id ? ({ ...c, grcNumber: regNo } as GuestCheckIn) : c))
      );
    }
    const roomObj = rooms.find(r => r.number === guest.roomNumber);
    const rawTerms = Array.isArray(hotelSettings?.grcTerms)
      ? hotelSettings.grcTerms.filter(t => String(t || '').trim().length > 0)
      : undefined;
    const grcData = toGrcPrintData({
      hotel: hotelSettings,
      regNo,
      booking: matchedBooking,
      checkin: guest,
      roomRate: Number(guest.roomRate) || roomObj?.rate,
      roomType: guest.roomType || roomObj?.category,
      settings: billSettings,
      terms: rawTerms && rawTerms.length > 0 ? rawTerms : defaultGrcTerms(),
    });
    openPrintWindow(renderGrcHtml(grcData), true);
  };

  const computeConfirmGuestFinancials = (
    guest: GuestCheckIn,
    extraPendingFine = 0,
    ov: Record<string, string> = coOv,
    opts: { atCheckout?: boolean } = {}
  ) => {
    // At check-out, bill up to the day the guest actually leaves — the same date the check-out sends
    // to the server — so an overstay (planned out yesterday) or an early check-out shows the nights
    // that will be billed. Lists (In-House, Departures) keep the booked check-out date.
    const effectiveOut = opts.atCheckout
      ? resolveActualCheckOutDate({
          checkInDate: guest.checkInDate,
          plannedCheckOutDate: guest.checkOutDate,
          isOpenStay: (guest as any).isOpenStay,
          actualDateStr: getLocalTodayDateStr(),
        }).effectiveCheckOutDate || getTodayIst()
      : guest.checkOutDate || getTodayIst();
    const autoNights = stayNights(guest.checkInDate, effectiveOut, (guest as any).nights, String((guest as any).arrivalTime || (guest as any).checkInTime || ''));
    // Manual billable nights (e.g. 6 AM early check-in billed as 2 nights).
    const ovNightsRaw = coOvNum(ov, 'nights');
    const ovNights =
      ovNightsRaw !== undefined && Math.floor(ovNightsRaw) >= 1 && Math.floor(ovNightsRaw) <= 366
        ? Math.floor(ovNightsRaw)
        : 0;
    const nightsOverride = ovNights || billableNightsOverrideOf(guest as any);
    const nights = nightsOverride || autoNights;
    const baseSettings = normalizeBillSettings(hotelSettings);

    // STRICT IMMUTABILITY: If an invoice already exists for this stay, lock GST rate to that invoice's tax mode
    const matchedBooking =
      bookings.find(
        b =>
          b.id === guest.id ||
          ((guest as any).bookingId && b.id === (guest as any).bookingId)
      ) || null;
    const existingStayInv = invoices.find(
      inv =>
        isActiveInvoice(inv) &&
        !inv.isSeparateInvoice &&
        !isSeparateFoodOnlyInvoiceRecord(inv) &&
        (inv.bookingId === guest.id ||
          inv.checkInId === guest.id ||
          (matchedBooking && inv.bookingId === matchedBooking.id))
    );
    const settledFood = getSettledFoodInvoiceSummaryForStay(invoices, [
      guest.id,
      (guest as any).bookingId,
      matchedBooking?.id,
    ]);

    const guestDefaultGst =
      guest.isWithoutGst === true || (guest.gstRate !== undefined && Number(guest.gstRate) <= 0)
        ? 0
        : guest.gstRate !== undefined && Number.isFinite(Number(guest.gstRate))
        ? Number(guest.gstRate)
        : hotelSettings?.isGstEnabled === false
        ? 0
        : baseSettings.roomGstRate;

    const ovGst = coOvNum(ov, 'gst');
    const ovGstMode = ov?.gstMode;
    let resolvedGstRate = ovGst ?? guestDefaultGst;
    let isInclusiveRate = Boolean(guest.roomRateIncludesGst);
    if (ovGstMode === 'non_gst') {
      resolvedGstRate = 0;
      isInclusiveRate = false;
    } else if (ovGstMode === 'including_gst') {
      resolvedGstRate = ovGst ?? (Number(hotelSettings?.defaultGstRate ?? 5) || 5);
      isInclusiveRate = true;
    } else if (ovGstMode === 'gst_extra') {
      resolvedGstRate = ovGst ?? (Number(hotelSettings?.defaultGstRate ?? 5) || 5);
      isInclusiveRate = false;
    }
    const existingIsFinalized = Boolean(
      existingStayInv && (existingStayInv.isFinalInvoice || existingStayInv.invoiceStatus === 'Finalized')
    );
    if (existingStayInv && (existingIsFinalized || !ovGstMode)) {
      const lockedNoGst =
        existingStayInv.isWithoutGst === true ||
        (existingStayInv.gstRate !== undefined && Number(existingStayInv.gstRate) <= 0) ||
        (existingStayInv.gstRate === undefined && Number(existingStayInv.gst || 0) <= 0);
      resolvedGstRate = lockedNoGst
        ? 0
        : Math.max(0.01, Number(existingStayInv.gstRate) || baseSettings.roomGstRate || 5);
    }

    const gstEnabled = resolvedGstRate > 0;
    const effectiveSettings: BillSettings = {
      ...baseSettings,
      roomGstRate: gstEnabled ? resolvedGstRate : 0,
      foodGstRate: gstEnabled
        ? ovGst !== undefined
          ? resolvedGstRate
          : baseSettings.foodGstRate || resolvedGstRate
        : 0,
      roomRateIncludesGst: isInclusiveRate,
    };

    const fallbackRate =
      rooms.find(r => r.number === guest.roomNumber)?.rate || 2000;
    const checkinForFolio: GuestCheckIn = {
      ...guest,
      checkOutDate: effectiveOut,
      roomRateIncludesGst: isInclusiveRate,
      isWithoutGst: !gstEnabled,
      gstRate: resolvedGstRate,
      ...(nightsOverride ? ({ billableNightsOverride: nightsOverride } as any) : {}),
      roomRate:
        (guest as any).isNc === true
          ? 0
          : guest.isGroupCheckIn && Array.isArray(guest.bookedRooms) && guest.bookedRooms.length > 0
          ? guest.roomRate
          : Number(guest.roomRate) > 0
          ? Number(guest.roomRate)
          : fallbackRate,
      payments: Array.isArray(guest.payments)
        ? guest.payments.filter(
            p => p && Number(p.amount) !== 0 && !String(p.notes || '').toLowerCase().includes('marked as due')
          )
        : undefined,
    };

    const extraChargesNow: BillCharge[] = [];
    if (Number(extraPendingFine) > 0) {
      extraChargesNow.push({
        id: 'co-pending-fine',
        kind: 'fine',
        description: coDamageDesc.trim() || 'Room Damage / Breakage Penalty',
        amount: Math.max(0, Number(extraPendingFine)),
        roomNumber: guest.roomNumber,
      });
    }

    const extraPaymentsNow: BillPayment[] = [];
    if (!Array.isArray(checkinForFolio.payments) || checkinForFolio.payments.length === 0) {
      const deskPaid =
        Math.max(0, Number(checkinForFolio.cashAmountPaid) || 0) +
        Math.max(0, Number(checkinForFolio.onlineAmountPaid) || 0);
      if (deskPaid > 0) {
        extraPaymentsNow.push({
          id: `desk-${checkinForFolio.id}`,
          amount: r2(deskPaid),
          method: String(checkinForFolio.paymentMethod || 'Cash'),
          date: checkinForFolio.checkInDate,
          note: 'Check-In Desk Payment',
        });
      }
    }

    const ovDiscount = coOvNum(ov, 'discount');
    const bookingForFolio =
      matchedBooking && nightsOverride
        ? ({ ...matchedBooking, billableNightsOverride: nightsOverride } as any)
        : matchedBooking;
    const stayBill = buildStayBill({
      booking: bookingForFolio,
      checkin: checkinForFolio,
      posOrders,
      waterBottles,
      rooms,
      settings: effectiveSettings,
      additionalCharges: extraChargesNow,
      additionalPayments: extraPaymentsNow,
      gstEnabledOverride: gstEnabled,
      discountOverride: ovDiscount !== undefined ? Math.max(0, ovDiscount) : undefined,
      ...(settledFood.hasSettledFoodInvoice
        ? {
            excludeFoodOrderNumbers: settledFood.billedPosOrderNumbers,
            excludeAllPriorFood: settledFood.billedPosOrderNumbers.length === 0,
            excludeFoodSettlementPayments: true,
            excludePaymentIds: settledFood.settledFoodPaymentIds,
          }
        : {}),
    });

    const ovRoom = coOvNum(ov, 'room');
    const ovExtraBed = coOvNum(ov, 'extraBed');
    const ovExtraPerson = coOvNum(ov, 'extraPerson');
    const ovFood = coOvNum(ov, 'food');
    const ovWater = coOvNum(ov, 'water');
    const ovPaid = coOvNum(ov, 'paid');

    let finalBill = stayBill.bill;
    let finalCharges = stayBill.folio.charges;
    let finalPayments = stayBill.folio.payments;
    let finalSettings = effectiveSettings;

    if (
      ovRoom !== undefined ||
      ovExtraBed !== undefined ||
      ovExtraPerson !== undefined ||
      ovFood !== undefined ||
      ovWater !== undefined ||
      ovPaid !== undefined
    ) {
      let adjustedCharges = [...stayBill.folio.charges];
      let adjustedPayments = [...stayBill.folio.payments];

      if (ovRoom !== undefined) {
        adjustedCharges = adjustedCharges.filter(c => c.kind !== 'room');
        if (ovRoom > 0) {
          adjustedCharges.push({
            id: `ovr-room-${guest.roomNumber}`,
            kind: 'room',
            description: 'Room Charges',
            amount: Math.max(0, ovRoom),
            rate: r2(Math.max(0, ovRoom) / Math.max(1, nights)),
            nights,
            roomNumber: guest.roomNumber,
            sourceKey: `ovr-room:${guest.roomNumber}`,
          });
        }
        finalSettings = { ...effectiveSettings, roomRateIncludesGst: false };
      }
      if (ovExtraBed !== undefined) {
        adjustedCharges = adjustedCharges.filter(c => c.kind !== 'extra_bed');
        if (ovExtraBed > 0) {
          adjustedCharges.push({
            id: `ovr-xbed-${guest.roomNumber}`,
            kind: 'extra_bed',
            description: 'Extra Bed Charges',
            amount: Math.max(0, ovExtraBed),
            roomNumber: guest.roomNumber,
            sourceKey: `ovr-xbed:${guest.roomNumber}`,
          });
        }
      }
      if (ovExtraPerson !== undefined) {
        adjustedCharges = adjustedCharges.filter(c => c.kind !== 'extra_person');
        if (ovExtraPerson > 0) {
          adjustedCharges.push({
            id: `ovr-xpax-${guest.roomNumber}`,
            kind: 'extra_person',
            description: 'Extra Person Charges',
            amount: Math.max(0, ovExtraPerson),
            roomNumber: guest.roomNumber,
            sourceKey: `ovr-xpax:${guest.roomNumber}`,
          });
        }
      }
      if (ovFood !== undefined) {
        adjustedCharges = adjustedCharges.filter(c => c.kind !== 'food');
        if (ovFood > 0) {
          adjustedCharges.push({
            id: `ovr-food-${guest.roomNumber}`,
            kind: 'food',
            description: 'Food & Restaurant Charges',
            amount: Math.max(0, ovFood),
            roomNumber: guest.roomNumber,
            sourceKey: `ovr-food:${guest.roomNumber}`,
          });
        }
      }
      if (ovWater !== undefined) {
        adjustedCharges = adjustedCharges.filter(c => c.kind !== 'water' && c.kind !== 'laundry');
        if (ovWater > 0) {
          adjustedCharges.push({
            id: `ovr-water-${guest.roomNumber}`,
            kind: 'water',
            description: 'Water / Laundry Charges',
            amount: Math.max(0, ovWater),
            roomNumber: guest.roomNumber,
            sourceKey: `ovr-water:${guest.roomNumber}`,
          });
        }
      }
      if (ovPaid !== undefined) {
        const cleanPaid = r2(Math.max(0, ovPaid));
        adjustedPayments =
          cleanPaid > 0
            ? [
                {
                  id: 'ovr-paid',
                  amount: cleanPaid,
                  method: String(guest.paymentMethod || 'Cash'),
                  date: effectiveOut,
                  note: 'Advance / Paid',
                },
              ]
            : [];
      }

      finalCharges = adjustedCharges;
      finalPayments = adjustedPayments;
      finalBill = calculateBill({
        charges: adjustedCharges,
        payments: adjustedPayments,
        discount: stayBill.folio.discount,
        gstEnabled,
        settings: finalSettings,
      });
    }

    const roomCharges = finalBill.legacy.roomCharges;
    const extraBedTotal = finalBill.legacy.extraBedCharges;
    const extraPersonTotal = finalBill.legacy.extraPersonCharges;
    const earlyCheckInTotal = finalBill.legacy.earlyCheckInCharges;
    const foodSum = finalBill.legacy.foodCharges;
    const waterSum = finalBill.legacy.waterCharges;
    const laundryOnlySum = finalBill.legacy.laundryCharges;
    const laundrySum = r2(waterSum + laundryOnlySum);
    const damageSum = finalBill.legacy.fineCharges;
    const otherExtrasSum = r2(finalBill.legacy.serviceCharges + finalBill.legacy.otherCharges);
    const discountVal = finalBill.discount;
    const subtotal = finalBill.netSubtotal ?? r2(finalBill.subtotal - finalBill.discount);
    const gstRate = finalBill.isGstInvoice ? finalBill.headlineGstRate || resolvedGstRate : 0;
    const roomGstRate = resolvedGstRate;
    const gstAmount = finalBill.totalTax;
    const cgst = finalBill.cgst;
    const sgst = finalBill.sgst;
    const grandTotal = finalBill.grandTotal;
    const alreadyPaid = finalBill.receipts;
    const balanceDue = finalBill.balance;

    return {
      autoNights,
      nightsOverride,
      nights,
      roomCharges,
      extraBedTotal,
      extraPersonTotal,
      earlyCheckInTotal,
      foodSum,
      waterSum,
      laundryOnlySum,
      laundrySum,
      damageSum,
      otherExtrasSum,
      discountVal,
      subtotal,
      gstRate,
      roomGstRate,
      gstAmount,
      cgst,
      sgst,
      grandTotal,
      alreadyPaid,
      balanceDue,
      refundDue: finalBill.refundDue,
      settledFood,
      bill: finalBill,
      charges: finalCharges,
      payments: finalPayments,
      settings: finalSettings,
      baseSettings,
      gstEnabled,
      roomNumbers:
        stayBill.folio.roomNumbers.length > 0
          ? stayBill.folio.roomNumbers
          : [guest.roomNumber],
    };
  };

  return {
    ...model,
    checkoutConfirmGuest, coDamageAmount, coDamageDesc, setCheckoutConfirmGuest, setCoDamageDesc,
    setCoDamageAmount, coSplitOtherLabel, coHybridPay, SPLIT_MODES, coSplit, coPayMethod,
    coCustomPayLabel, coOv, coSplitTarget, coSplitTotal, computeConfirmGuestFinancials, coSplitFoodBill,
    coRoomSettleMode, coRoomHybridRows, coRoomSettleAmt, coFoodSettleMode, coFoodHybridRows,
    coFoodSettleAmt, coMarkPaid, coPayAmountTouched, coPayAmount, coOvNum, preCheckoutGuestSnapRef,
    checkoutRevisionSavingRef, checkoutRevisionIntentRef, setEditingInHouseGuest, setEditPaymentDirty,
    setEditGuestName, setEditGuestMobile, setEditGuestEmail, setEditGuestAddress, setEditGuestIdType,
    setEditGuestIdNumber, setEditGuestRoomNo, setEditGuestCheckInDate, setEditGuestCheckOutDate, continueStayFrom, setContinueStayFrom, continueRate, setContinueRate,
    setEditGuestNumGuests, setEditGuestRoomRate, setEditGuestCompanyName, setEditGuestGstNumber,
    setEditGuestBookingType, setEditGuestBookingSource, setEditGuestHasExtraBed,
    setEditGuestExtraBedCount, setEditGuestExtraBedRate, setEditGuestHasExtraPerson,
    setEditGuestExtraPersonCount, setEditGuestExtraPersonRate, setEditGuestExtraCharges,
    setEditExtraChargesDirty, setEditNewSvcCategory, setEditNewSvcDesc, setEditNewSvcAmount,
    setEditGuestDiscount, setEditGuestGstMode, normalizeSplitMode, setEditGuestAdvance, setEditHybridPay,
    setEditSplit, setEditSplitOtherLabel, setEditGuestPaymentMethod, setEditCustomPayLabel, emptySplit,
    editingInHouseGuest, editGuestGstMode, editGuestRoomNo, editGuestCheckInDate, editGuestCheckOutDate,
    editGuestNumGuests, editGuestRoomRate, editGuestHasExtraBed, editGuestExtraBedCount,
    editGuestExtraBedRate, editGuestHasExtraPerson, editGuestExtraPersonCount, editGuestExtraPersonRate,
    editGuestExtraCharges, editGuestDiscount, editExtraChargesDirty, editPaymentDirty, editHybridPay,
    editSplitTotal, editGuestAdvance, editGuestPaymentMethod, editSplit, editGuestName, editGuestMobile,
    editSplitOtherLabel, editCustomPayLabel, setIsSavingCheckoutRevision, editGuestEmail,
    editGuestCompanyName, editGuestGstNumber, editGuestAddress, editGuestIdType, editGuestIdNumber,
    editGuestBookingType, editGuestBookingSource, handleOpenCheckoutConfirmModal, setViewingGrc,
    handlePrintGuestGrc, checkedOutHistoryFilter, checkedOutSearch, setCheckedOutSearch,
    setCheckedOutHistoryFilter, setEditingCheckedOutGuest, setViewingDocument, viewingGrc,
    isSavingCheckoutRevision, editNewSvcCategory, editNewSvcDesc, editNewSvcAmount, viewingDocument,
    coRoomInspected, setCoRoomInspected, coMinibarVerified, setCoMinibarVerified, coLinenVerified,
    setCoLinenVerified, coHasDamageFine, setCoHasDamageFine, setCoOv, useConfiguredPay, hotelPayCfg,
    setCoSplitFoodBill, setCoRoomSettleMode, setCoRoomSettleAmt, setCoRoomHybridRows, setCoFoodSettleMode,
    setCoFoodSettleAmt, setCoFoodHybridRows, setCoMarkPaid, setCoPayAmount, setCoPayAmountTouched,
    setCoHybridPay, setCoSplitTarget, setCoSplit, coSelectValue, setCoPayMethod, setCoCustomPayLabel,
    coBuiltinEnabled, coConfiguredExtras, hotelPayModes, coDetailsValue, setCoSplitOtherLabel,
    editingCheckedOutGuest, isConditionsModalOpen, setIsConditionsModalOpen,
  };
}
