import { GuestCheckIn } from '@directstay/shared/types/pms';
import { normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { stayNights } from '@directstay/shared/billing/folioCollector';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { buildEditedGuestDraftCheckin } from '../utils/guestDraft';
import { SplitMode } from '../utils/paymentTypes';
import { showToast } from '@directstay/shared/lib/toast';

const istTodayIso = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
const addDaysIso = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const roomListOf = (rec: any): string[] => {
  const out = new Set<string>();
  for (const br of Array.isArray(rec?.bookedRooms) ? rec.bookedRooms : []) if (br?.roomNumber) out.add(String(br.roomNumber).trim());
  for (const rn of Array.isArray(rec?.roomNumbers) ? rec.roomNumbers : []) if (rn) out.add(String(rn).trim());
  for (const rn of String(rec?.roomNumber || '').split(',')) if (rn.trim()) out.add(rn.trim());
  return Array.from(out);
};
import type { createUndoCheckout } from '../utils/createUndoCheckout';

export function createInHouseEditActions(model: ReturnType<typeof createUndoCheckout>) {
  const {
    checkoutRevisionSavingRef, checkoutRevisionIntentRef, setEditingInHouseGuest, setEditPaymentDirty,
    setEditGuestName, setEditGuestMobile, setEditGuestEmail, setEditGuestAddress, setEditGuestIdType,
    setEditGuestIdNumber, setEditGuestRoomNo, setEditGuestCheckInDate, setEditGuestCheckOutDate,
    setEditGuestNumGuests, setEditGuestRoomRate, setEditGuestCompanyName, setEditGuestGstNumber, bookings,
    setEditGuestBookingType, setEditGuestBookingSource, setEditGuestHasExtraBed,
    setEditGuestExtraBedCount, setEditGuestExtraBedRate, rooms, setEditGuestHasExtraPerson,
    setEditGuestExtraPersonCount, setEditGuestExtraPersonRate, setEditGuestExtraCharges,
    setEditExtraChargesDirty, setEditNewSvcCategory, setEditNewSvcDesc, setEditNewSvcAmount,
    setEditGuestDiscount, setEditGuestGstMode, normalizeSplitMode, SPLIT_MODES, setEditGuestAdvance,
    setEditHybridPay, setEditSplit, setEditSplitOtherLabel, setEditGuestPaymentMethod,
    setEditCustomPayLabel, emptySplit, editingInHouseGuest, hotelSettings, editGuestGstMode,
    editGuestRoomNo, editGuestCheckInDate, editGuestCheckOutDate, editGuestNumGuests, editGuestRoomRate,
    editGuestHasExtraBed, editGuestExtraBedCount, editGuestExtraBedRate, editGuestHasExtraPerson,
    editGuestExtraPersonCount, editGuestExtraPersonRate, editGuestExtraCharges, editGuestDiscount,
    editExtraChargesDirty, waterBottles, posOrders, chargeMatchesPosOrder, editPaymentDirty,
    editHybridPay, editSplitTotal, editGuestAdvance, editGuestPaymentMethod, editSplit,
    setContinueStayFrom, continueStayFrom, continueRate, setContinueRate,
  } = model;

  /**
   * Per-night rate changes for the stay. Continue Stay may set a new rate from
   * the first extended night; earlier changes are kept.
   */
  const resolveNightRates = (): Array<{ from: string; rate: number }> | undefined => {
    if (!editingInHouseGuest) return undefined;
    const existing = (Array.isArray((editingInHouseGuest as any).nightRates) ? (editingInHouseGuest as any).nightRates : [])
      .filter((r: any) => r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.from)) && Number(r.rate) >= 0);
    if (!continueStayFrom) return existing.length ? existing : undefined;
    const kept = existing.filter((r: any) => String(r.from) < continueStayFrom);
    const rate = Number(continueRate);
    const baseRate = Math.max(0, Number(editGuestRoomRate) || 0);
    if (String(continueRate).trim() !== '' && Number.isFinite(rate) && rate >= 0 && rate !== baseRate) {
      kept.push({ from: continueStayFrom, rate: Math.round(rate * 100) / 100 });
    }
    return kept.length ? kept : undefined;
  };

  const handleOpenEditInHouseGuest = (guest: GuestCheckIn) => {
    if (checkoutRevisionSavingRef.current) return;
    checkoutRevisionIntentRef.current = null;
    setContinueStayFrom(null);
    setContinueRate('');
    setEditingInHouseGuest(guest);
    setEditPaymentDirty(false);
    setEditGuestName(guest.guestName || '');
    setEditGuestMobile(guest.mobile || '');
    setEditGuestEmail(guest.emailAddress || '');
    setEditGuestAddress(guest.address || '');
    setEditGuestIdType(guest.idType || (guest.passportNumber ? 'Passport' : 'Aadhaar'));
    setEditGuestIdNumber(guest.idNumber || guest.aadhaarNumber || guest.passportNumber || '');
    setEditGuestRoomNo(guest.roomNumber || '');
    setEditGuestCheckInDate(guest.checkInDate || '');
    setEditGuestCheckOutDate(guest.checkOutDate || '');
    setEditGuestNumGuests(guest.numGuests || 1);
    setEditGuestRoomRate(guest.roomRate || 2000);
    setEditGuestCompanyName(guest.companyName || '');
    setEditGuestGstNumber(guest.gstNumber || '');
    const matchedBkgForType =
      bookings.find(b => b.id === guest.id || b.id === guest.bookingId) ||
      bookings.find(b => b.roomNumber === guest.roomNumber && !b.isCompleted && b.guestName === guest.guestName) ||
      null;
    const rawTypeVal = String(
      (guest as any).bookingCategory ||
      (guest as any).bookingType ||
      (matchedBkgForType as any)?.bookingCategory ||
      (matchedBkgForType as any)?.bookingType ||
      (guest.isGroupCheckIn ? 'group' : guest.companyName ? 'corporate' : 'individual')
    ).toLowerCase();
    setEditGuestBookingType(
      rawTypeVal.includes('event') || rawTypeVal.includes('banquet')
        ? 'Event / Banquet'
        : rawTypeVal.includes('corp')
        ? 'Corporate'
        : rawTypeVal.includes('group')
        ? 'Group'
        : 'Individual'
    );
    setEditGuestBookingSource(
      String((guest as any).bookingSource || matchedBkgForType?.bookingSource || 'Walk-in')
    );
    setEditGuestHasExtraBed(Boolean(guest.hasExtraBed));
    setEditGuestExtraBedCount(guest.extraBedCount || 1);
    setEditGuestExtraBedRate(guest.extraBedRate || 500);
    const roomObjForEdit = rooms.find(r => r.number === guest.roomNumber);
    const epAmtExisting = Number(guest.extraPersonChargeApplied || 0);
    const hasEpExisting = Boolean(guest.hasExtraPerson || epAmtExisting > 0);
    const guestNightsInit = stayNights(guest.checkInDate, guest.checkOutDate, undefined, String((guest as any).arrivalTime || (guest as any).checkInTime || ''));
    const epCntExisting =
      Number(guest.extraPersonCount) > 0
        ? Number(guest.extraPersonCount)
        : hasEpExisting
        ? 1
        : 0;
    const epRateExisting =
      Number(guest.extraPersonRate) > 0
        ? Number(guest.extraPersonRate)
        : epAmtExisting > 0 && epCntExisting > 0
        ? r2(epAmtExisting / (epCntExisting * Math.max(1, Number(guest.extraPersonNights) || guestNightsInit)))
        : Number(roomObjForEdit?.extraPersonCharge) || 500;
    setEditGuestHasExtraPerson(hasEpExisting);
    setEditGuestExtraPersonCount(epCntExisting);
    setEditGuestExtraPersonRate(epRateExisting);
    setEditGuestExtraCharges(
      Array.isArray(guest.extraCharges) ? guest.extraCharges.map(ec => ({ ...ec })) : []
    );
    setEditExtraChargesDirty(false);
    setEditNewSvcCategory('Other');
    setEditNewSvcDesc('');
    setEditNewSvcAmount('');
    setEditGuestDiscount(guest.discount || 0);
    const isNoGst =
      guest.isWithoutGst === true ||
      (guest.gstRate !== undefined && Number(guest.gstRate) <= 0);
    if (isNoGst) {
      setEditGuestGstMode('non_gst');
    } else if (guest.roomRateIncludesGst) {
      setEditGuestGstMode('including_gst');
    } else {
      setEditGuestGstMode('gst_extra');
    }

    // Collect ALL existing paid transactions (Advance Deposit + Partial Payment + legacy desk/advance fields)
    const matchedBkg =
      bookings.find(b => b.id === guest.id || b.id === guest.bookingId) ||
      bookings.find(b => b.roomNumber === guest.roomNumber && !b.isCompleted && b.guestName === guest.guestName) ||
      null;

    const rawPayList: any[] = [];
    const seenIds = new Set<string>();
    const pushPayRec = (p: any) => {
      if (!p) return;
      const amt = Number(p.amount) || 0;
      if (amt <= 0) return;
      if (String(p.notes || '').toLowerCase().includes('marked as due')) return;
      const pid = String(p.id || '');
      if (pid && seenIds.has(pid)) return;
      if (pid) seenIds.add(pid);
      rawPayList.push(p);
    };

    if (Array.isArray(guest.payments) && guest.payments.length > 0) {
      guest.payments.forEach(pushPayRec);
    } else if (Array.isArray((matchedBkg as any)?.payments) && (matchedBkg as any).payments.length > 0) {
      (matchedBkg as any).payments.forEach(pushPayRec);
    }

    const byMode: Record<SplitMode, number> = { Cash: 0, UPI: 0, Card: 0, Bank: 0, Other: 0 };
    let otherLabel = '';
    if (rawPayList.length > 0) {
      rawPayList.forEach(p => {
        const methodRaw = p.paymentMethod || p.method || 'Cash';
        const k = normalizeSplitMode(methodRaw);
        byMode[k] = r2(byMode[k] + (Number(p.amount) || 0));
        if (k === 'Other' && !otherLabel) otherLabel = String(methodRaw || '');
      });
    } else {
      // Legacy fallback when payments[] array is absent
      const cashAmt = Math.max(0, Number(guest.cashAmountPaid) || 0);
      const onlineAmt = Math.max(0, Number(guest.onlineAmountPaid) || 0);
      const advAmt = Math.max(0, Number(guest.advanceAmount) || 0);
      if (cashAmt > 0) byMode.Cash = r2(byMode.Cash + cashAmt);
      if (onlineAmt > 0) {
        const k = normalizeSplitMode(guest.paymentMethod || 'UPI');
        byMode[k === 'Cash' ? 'UPI' : k] = r2(byMode[k === 'Cash' ? 'UPI' : k] + onlineAmt);
      }
      if (cashAmt === 0 && onlineAmt === 0 && advAmt > 0) {
        const k = normalizeSplitMode(guest.paymentMethod || matchedBkg?.paymentMethod || 'UPI');
        byMode[k] = r2(byMode[k] + advAmt);
        if (k === 'Other') otherLabel = String(guest.paymentMethod || '');
      }
    }

    const totalExistingPaid = r2(SPLIT_MODES.reduce((s, m) => s + byMode[m], 0));
    const usedModes = SPLIT_MODES.filter(m => byMode[m] > 0);
    setEditGuestAdvance(totalExistingPaid);

    if (usedModes.length > 1) {
      setEditHybridPay(true);
      setEditSplit({
        Cash: byMode.Cash || '',
        UPI: byMode.UPI || '',
        Card: byMode.Card || '',
        Bank: byMode.Bank || '',
        Other: byMode.Other || '',
      });
      setEditSplitOtherLabel(otherLabel);
      const biggest = usedModes.reduce((best, m) => (byMode[m] > byMode[best] ? m : best), usedModes[0]);
      setEditGuestPaymentMethod((biggest === 'Bank' ? 'Online' : biggest === 'Other' ? 'Custom' : biggest) as any);
      setEditCustomPayLabel(biggest === 'Other' ? otherLabel : '');
    } else if (usedModes.length === 1) {
      setEditHybridPay(false);
      setEditSplit(emptySplit);
      setEditSplitOtherLabel('');
      const singleMode = usedModes[0];
      if (singleMode === 'Bank') {
        setEditGuestPaymentMethod('Online');
        setEditCustomPayLabel('');
      } else if (singleMode === 'Other') {
        setEditGuestPaymentMethod('Custom');
        setEditCustomPayLabel(otherLabel || String(guest.paymentMethod || ''));
      } else {
        setEditGuestPaymentMethod(singleMode as any);
        setEditCustomPayLabel('');
      }
    } else {
      setEditHybridPay(false);
      setEditSplit(emptySplit);
      setEditSplitOtherLabel('');
      const rawPrevMethod = String(guest.paymentMethod || 'UPI');
      if (['UPI', 'Cash', 'Card', 'Online'].includes(rawPrevMethod)) {
        setEditGuestPaymentMethod(rawPrevMethod as any);
        setEditCustomPayLabel('');
      } else {
        setEditGuestPaymentMethod('Custom');
        setEditCustomPayLabel(rawPrevMethod);
      }
    }
  };

  /**
   * Single-source-of-truth live calculation for the Edit In-House Guest modal using buildStayBill().
   * Includes ALL stay charges (Room, Extra Bed, Extra Person, Early Check-In, Water, Laundry, Services, POS)
   * and avoids double-counting existing payments.
   */
  const computeEditGuestBill = () => {
    if (!editingInHouseGuest) return null;
    const baseSettings = normalizeBillSettings(hotelSettings as any);
    const defaultRoomGst = Number(hotelSettings?.defaultGstRate ?? baseSettings.roomGstRate ?? 5) || 5;
    const gstEnabled = editGuestGstMode !== 'non_gst';
    const resolvedGstRate = gstEnabled ? defaultRoomGst : 0;
    const isInclusive = editGuestGstMode === 'including_gst';

    const effectiveSettings = {
      ...baseSettings,
      roomGstRate: resolvedGstRate,
      foodGstRate: gstEnabled ? baseSettings.foodGstRate || resolvedGstRate : 0,
      roomRateIncludesGst: isInclusive,
    };

    const matchedBooking =
      bookings.find(b => b.id === editingInHouseGuest.id || b.id === editingInHouseGuest.bookingId) ||
      bookings.find(b => b.roomNumber === editingInHouseGuest.roomNumber && !b.isCompleted && b.guestName === editingInHouseGuest.guestName) ||
      null;

    const {
      draftCheckin,
      effectiveExtraBedNights,
      effectiveExtraPersonNights,
      extraPersonChargeApplied: draftExtraPersonApplied,
    } = buildEditedGuestDraftCheckin({
      guest: editingInHouseGuest,
      roomNumber: editGuestRoomNo || editingInHouseGuest.roomNumber,
      checkInDate: editGuestCheckInDate || editingInHouseGuest.checkInDate,
      checkOutDate: editGuestCheckOutDate || editingInHouseGuest.checkOutDate,
      numGuests: Number(editGuestNumGuests) || 1,
      roomRate: Math.max(0, Number(editGuestRoomRate) || 0),
      hasExtraBed: editGuestHasExtraBed,
      extraBedCount: editGuestHasExtraBed ? Math.max(1, Number(editGuestExtraBedCount) || 1) : 0,
      extraBedRate: Math.max(0, Number(editGuestExtraBedRate) || 0),
      hasExtraPerson: editGuestHasExtraPerson,
      extraPersonCount: editGuestHasExtraPerson ? Math.max(1, Number(editGuestExtraPersonCount) || 1) : 0,
      extraPersonRate: Math.max(0, Number(editGuestExtraPersonRate) || 0),
      extraCharges: editGuestExtraCharges,
      discount: Math.max(0, Number(editGuestDiscount) || 0),
      gstEnabled,
      gstRate: resolvedGstRate,
      isInclusive,
    });

    // When Extra Services were edited in the modal, let edited draftCheckin.extraCharges be authoritative over stale waterBottles & removed POS orders
    const effectiveWaterBottles = editExtraChargesDirty ? [] : waterBottles;
    const removedEditExtras = editExtraChargesDirty
      ? (editingInHouseGuest.extraCharges || []).filter(
          (orig) => !editGuestExtraCharges.some((cur) => cur.id === orig.id)
        )
      : [];
    const effectivePosOrders =
      removedEditExtras.length > 0
        ? posOrders.filter((po) => !removedEditExtras.some((ec) => chargeMatchesPosOrder(ec, po)))
        : posOrders;

    const nightRates = resolveNightRates();
    if (nightRates) (draftCheckin as any).nightRates = nightRates;
    else delete (draftCheckin as any).nightRates;
    const stay = buildStayBill({
      booking: matchedBooking,
      checkin: draftCheckin,
      posOrders: effectivePosOrders,
      waterBottles: effectiveWaterBottles,
      rooms,
      settings: effectiveSettings,
      gstEnabledOverride: gstEnabled,
      discountOverride: Math.max(0, Number(editGuestDiscount) || 0),
    });

    const bill = stay.bill;
    const totalPaid = editPaymentDirty
      ? r2(editHybridPay ? editSplitTotal : Math.max(0, Number(editGuestAdvance) || 0))
      : r2(bill.receipts);
    const netDue = Math.max(0, r2(bill.grandTotal - totalPaid));
    const roomAndBed = r2(bill.legacy.roomCharges + bill.legacy.extraBedCharges);
    const otherStayCharges = r2(
      bill.legacy.extraPersonCharges +
      bill.legacy.earlyCheckInCharges +
      bill.legacy.lateCheckOutCharges +
      bill.legacy.foodCharges +
      bill.legacy.waterCharges +
      bill.legacy.laundryCharges +
      bill.legacy.serviceCharges +
      bill.legacy.fineCharges +
      bill.legacy.otherCharges
    );

    return {
      stay,
      bill,
      matchedBooking,
      nights: stay.folio.nights,
      effectiveExtraBedNights,
      effectiveExtraPersonNights,
      extraPersonChargeApplied: draftExtraPersonApplied,
      roomCharges: bill.legacy.roomCharges,
      extraBedCharges: bill.legacy.extraBedCharges,
      roomAndBed,
      otherStayCharges,
      subtotal: bill.subtotal,
      discountVal: bill.discount,
      gstRate: resolvedGstRate,
      gstAmt: bill.totalTax,
      grandTotal: bill.grandTotal,
      totalPaid,
      netDue,
      isInclusive,
    };
  };

  const getEditGrandTotal = (): number => {
    const calc = computeEditGuestBill();
    return calc ? calc.grandTotal : 0;
  };

  const handleToggleHybridPay = (on: boolean) => {
    setEditPaymentDirty(true);
    setEditHybridPay(on);
    if (on) {
      // Pre-fill the current advance into the currently selected mode so only the split needs adjusting
      const key = normalizeSplitMode(editGuestPaymentMethod);
      const next: Record<SplitMode, number | ''> = { ...emptySplit };
      next[key] = Math.max(0, Number(editGuestAdvance) || 0) || '';
      setEditSplit(next);
    } else {
      // Collapse back to a single amount + the biggest mode
      const biggest = SPLIT_MODES.reduce(
        (best, m) => ((Number(editSplit[m]) || 0) > (Number(editSplit[best]) || 0) ? m : best),
        'Cash' as SplitMode
      );
      if (editSplitTotal > 0) {
        setEditGuestAdvance(editSplitTotal);
        setEditGuestPaymentMethod((biggest === 'Bank' ? 'Online' : biggest === 'Other' ? 'Custom' : biggest) as any);
      }
    }
  };

  /**
   * Continue Stay: the guest stays on past the planned check-out. Opens the same edit box with the check-out date
   * moved one night later (from today if the planned date has already passed), so the bill is recalculated and
   * saved by the normal in-house save. Blocked when another booking needs the room on those dates.
   */
  const handleContinueStay = (guest: GuestCheckIn, extraNights = 1): boolean => {
    if (checkoutRevisionSavingRef.current) return false;
    const today = istTodayIso();
    const planned = String(guest.checkOutDate || '').slice(0, 10);
    const base = planned && planned > today ? planned : today;
    const newCheckOut = addDaysIso(base, Math.max(1, Math.floor(extraNights) || 1));
    const guestRooms = roomListOf(guest);
    const linkedIds = new Set([guest.id, (guest as any).bookingId].filter(Boolean).map(String));
    const conflict = (bookings || []).find((b: any) => {
      if (!b || linkedIds.has(String(b.id))) return false;
      const st = String(b.status || '').toLowerCase();
      if (b.isCompleted || b.isCheckedOut || st.includes('cancel') || st.includes('no-show') || st.includes('checked out') || st.includes('checked-out')) return false;
      if (b.isCheckedIn) return false; // the stay in this room right now (this guest's own booking)
      const rooms = roomListOf(b);
      if (!rooms.some((r) => guestRooms.includes(r))) return false;
      const bIn = String(b.checkInDate || '').slice(0, 10);
      const bOut = String(b.checkOutDate || bIn).slice(0, 10);
      return Boolean(bIn) && bIn < newCheckOut && bOut > base;
    });
    if (conflict) {
      showToast(
        `Room ${guestRooms.join(', ')} is booked for ${(conflict as any).guestName || 'another guest'} from ${String((conflict as any).checkInDate).slice(0, 10)}. Transfer the guest to another room or change that booking first.`,
        'error',
        8000,
        'Cannot continue stay'
      );
      return false;
    }
    handleOpenEditInHouseGuest(guest);
    setEditGuestCheckOutDate(newCheckOut);
    setContinueStayFrom(planned || base);
    return true;
  };

  return {
    ...model,
    computeEditGuestBill, resolveNightRates, handleOpenEditInHouseGuest, handleToggleHybridPay, getEditGrandTotal, handleContinueStay,
  };
}
