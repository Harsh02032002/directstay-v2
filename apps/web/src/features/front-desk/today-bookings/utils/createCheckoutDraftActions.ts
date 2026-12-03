import { getValidHybridSplits } from '../../../billing/HybridSplitPaymentBox';
import { Booking, GuestCheckIn, Room, PaymentRecord, ExtraCharge } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { resolveActualCheckOutDate } from '../../../../shared/lib/formatters';
import { normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import type { createBookingEditActions } from '../utils/createBookingEditActions';

export function createCheckoutDraftActions(model: ReturnType<typeof createBookingEditActions>) {
  const {
    setCheckoutBooking, checkins, setCheckoutCheckIn, rooms, getBookingAmountVal, setRoomChecked,
    setNoDamage, setMinibarChecked, setWaterBottlesVerified, setLaundryVerified, setVerificationStatus,
    setHasRoomDamageFine, setDamageItemDesc, setDamageFineAmount, setSettleAmount, setSettleMethod,
    setSettleNotes, hotelSettings, setCheckoutGstRate, setIsManagerApproved, setManagerApprover,
    setManagerNotes, setMarkAsDue, setIsCheckoutModalOpen, checkoutBooking, bookings, checkoutGstRate,
    posOrders, waterBottles, checkoutCheckIn, newChargeAmount, newChargeDesc, newChargeCategory,
    onUpdateCheckins, setNewChargeDesc, setNewChargeAmount, damageFineAmount, damageItemDesc,
    setFoodBillModalData, setFoodBillItemDesc, setFoodBillBaseAmount, setFoodBillDate, setFoodBillTime,
    setFoodBillApplyGst, setFoodBillGstRate, foodBillModalData, foodBillBaseAmount, foodBillApplyGst,
    foodBillGstRate, foodBillItemDesc, foodBillDate, foodBillTime, onAddAuditLog, settleMethod,
    settleHybridRows, settleNotes, settleAmount,
  } = model;

  const handleOpenCheckoutModal = (booking: Booking) => {
    setCheckoutBooking(booking);
    
    // Find matching check-in
    const matchedCheckin = checkins.find(c => c.id === booking.id || (c.roomNumber === booking.roomNumber && !c.checkedOutDateTime));
    if (matchedCheckin) {
      setCheckoutCheckIn(JSON.parse(JSON.stringify(matchedCheckin))); // clone
    } else {
      // Fallback if no check-in record existed
      const fallbackCheckIn: GuestCheckIn = {
        id: booking.id,
        guestName: booking.guestName,
        mobile: booking.mobile,
        aadhaarNumber: booking.aadhaarNumber || '',
        nationality: 'Indian',
        address: booking.address,
        city: 'Bhubaneswar',
        state: 'Odisha',
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate,
        numGuests: booking.adults + booking.children,
        roomNumber: booking.roomNumber,
        roomRate: rooms.find(r => r.number === booking.roomNumber)?.rate || 2500,
        hasExtraPerson: Boolean((booking as any).hasExtraPerson || Number((booking as any).extraPersonChargeApplied || 0) > 0),
        extraPersonCount: Number((booking as any).extraPersonCount || 0) || undefined,
        extraPersonRate: Number((booking as any).extraPersonRate || 0) || undefined,
        extraPersonNights: Number((booking as any).extraPersonNights || booking.nights || 1) || undefined,
        extraPersonChargeApplied: Number((booking as any).extraPersonChargeApplied || 0) || undefined,
        totalAmount: getBookingAmountVal(booking),
        advanceAmount: booking.advanceAmount,
        cashAmountPaid: booking.paymentMethod === 'Cash' ? booking.advanceAmount : 0,
        onlineAmountPaid: booking.paymentMethod !== 'Cash' ? booking.advanceAmount : 0,
        pendingAmount: Math.max(0, getBookingAmountVal(booking) - booking.advanceAmount),
        dateTime: booking.checkInDate + 'T14:00:00',
        payments: booking.advanceAmount > 0 ? [{
          id: `PAY-${Date.now()}-adv`,
          amount: booking.advanceAmount,
          paymentMethod: booking.paymentMethod === 'Cash' ? 'Cash' : 'UPI',
          paymentType: 'Advance Deposit',
          dateTime: new Date().toISOString(),
          notes: 'Advance deposit'
        }] : [],
        extraCharges: []
      };
      setCheckoutCheckIn(fallbackCheckIn);
    }

    // Reset checklists (pre-verified by default so admin can quickly confirm or add damage fine)
    setRoomChecked(true);
    setNoDamage(true);
    setMinibarChecked(true);
    setWaterBottlesVerified(true);
    setLaundryVerified(true);
    setVerificationStatus('Approved');
    setHasRoomDamageFine(false);
    setDamageItemDesc('');
    setDamageFineAmount(0);
    
    // Reset settle form & initialize GST mode from booking/checkin/settings
    setSettleAmount(0);
    setSettleMethod('UPI');
    setSettleNotes('');
    const initGst =
      booking.gstRate !== undefined
        ? Number(booking.gstRate)
        : matchedCheckin?.gstRate !== undefined
        ? Number(matchedCheckin.gstRate)
        : hotelSettings?.isGstEnabled === false
        ? 0
        : Number(hotelSettings?.defaultGstRate ?? 5);
    setCheckoutGstRate(initGst);

    // Reset manager approval
    setIsManagerApproved(false);
    setManagerApprover('');
    setManagerNotes('');
    setMarkAsDue(false);

    setIsCheckoutModalOpen(true);
  };

  // Settle Checkout Financials live via centralized buildStayBill + IST date helpers
  const getCheckoutFinancialSummary = (cProfile: GuestCheckIn) => {
    const matchedBkg =
      checkoutBooking ||
      bookings.find(
        b => b.id === cProfile.id || ((cProfile as any).bookingId && b.id === (cProfile as any).bookingId)
      ) ||
      null;
    const baseSettings = normalizeBillSettings(hotelSettings);
    const gstEnabled = checkoutGstRate > 0;
    const inclGst = Boolean(
      (cProfile as any).roomRateIncludesGst ?? (matchedBkg as any)?.roomRateIncludesGst ?? baseSettings.roomRateIncludesGst
    );
    const effectiveSettings = {
      ...baseSettings,
      roomGstRate: gstEnabled ? checkoutGstRate : 0,
      foodGstRate: gstEnabled ? checkoutGstRate : 0,
      roomRateIncludesGst: inclGst,
    };

    const sysTodayStr = getTodayIst();
    const { effectiveCheckOutDate } = resolveActualCheckOutDate({
      checkInDate: cProfile.checkInDate || matchedBkg?.checkInDate,
      plannedCheckOutDate: cProfile.checkOutDate || matchedBkg?.checkOutDate,
      isOpenStay: (cProfile as any).isOpenStay || (matchedBkg as any)?.isOpenStay,
      actualDateStr: sysTodayStr,
    });

    const { folio, bill } = buildStayBill({
      booking: matchedBkg
        ? { ...matchedBkg, checkOutDate: effectiveCheckOutDate }
        : null,
      checkin: { ...cProfile, checkOutDate: effectiveCheckOutDate },
      posOrders,
      waterBottles,
      rooms,
      settings: effectiveSettings,
      gstEnabledOverride: gstEnabled,
    });

    const bookingPrice = bill.legacy.roomCharges;
    const extraCharges = r2(
      bill.legacy.extraBedCharges +
        bill.legacy.extraPersonCharges +
        bill.legacy.earlyCheckInCharges +
        bill.legacy.lateCheckOutCharges +
        bill.legacy.laundryCharges +
        bill.legacy.serviceCharges +
        bill.legacy.fineCharges
    );
    const foodCharges = bill.legacy.foodCharges;
    const waterCharges = bill.legacy.waterCharges;
    const otherCharges = bill.legacy.otherCharges;
    const advancePaid = r2(cProfile.advanceAmount || 0);
    const additionalPayment = r2(Math.max(0, bill.receipts - advancePaid));

    return {
      nights: folio.nights,
      bookingPrice,
      roomCharges: bookingPrice,
      extraCharges,
      extrasTotal: r2(extraCharges + foodCharges + waterCharges + otherCharges),
      foodCharges,
      waterCharges,
      otherCharges,
      subtotal: bill.subtotal,
      gstRate: gstEnabled ? checkoutGstRate : 0,
      cgst: bill.cgst,
      sgst: bill.sgst,
      gst: bill.totalTax,
      grandTotal: bill.grandTotal,
      advancePaid,
      additionalPayment,
      totalPaid: bill.receipts,
      dueAmount: bill.balance,
      depositBalance: cProfile.depositBalance || 0,
      isLateCheckout: bill.legacy.lateCheckOutCharges > 0,
    };
  };

  // Add extra charge on-the-fly inside Checkout Modal
  const handleAddLocalExtraCharge = () => {
    if (!checkoutCheckIn) return;
    const parsedAmt = Number(newChargeAmount);
    if (!parsedAmt || parsedAmt <= 0) {
      showToast('Please enter a valid Price (₹) greater than 0.', 'warning');
      return;
    }
    const finalDesc = (newChargeDesc || '').trim() || `${newChargeCategory} Charge`;
    const newCharge: ExtraCharge = {
      id: `EC-${Date.now()}`,
      category: newChargeCategory,
      description: finalDesc,
      amount: parsedAmt,
      dateTime: new Date().toISOString()
    };
    const updatedStay: GuestCheckIn = {
      ...checkoutCheckIn,
      extraCharges: [...(checkoutCheckIn.extraCharges || []), newCharge]
    };
    setCheckoutCheckIn(updatedStay);
    if (onUpdateCheckins) {
      onUpdateCheckins(checkins.map(c => c.id === updatedStay.id ? updatedStay : c));
    }
    showToast(`Added ₹${parsedAmt.toLocaleString()} (${finalDesc}) to stay bill`, 'success');
    // Reset form
    setNewChargeDesc('');
    setNewChargeAmount(0);
  };

  // Add Room Damage / Penalty Fine directly inside Checkout Modal
  const handleAddDamageFineToStay = (presetDesc?: string, presetAmt?: number) => {
    if (!checkoutCheckIn) return;
    const amt = presetAmt !== undefined ? Number(presetAmt) : Number(damageFineAmount);
    if (!amt || amt <= 0) {
      showToast('Please enter a valid Room Damage / Fine Amount (₹) greater than 0.', 'warning');
      return;
    }
    const desc = (presetDesc !== undefined ? presetDesc : damageItemDesc).trim() || 'Room Damage / Breakage Fine';
    const newFine: ExtraCharge = {
      id: `EC-FINE-${Date.now()}`,
      category: 'Damage',
      description: `Damage Fine: ${desc}`,
      amount: amt,
      dateTime: new Date().toISOString()
    };
    const updatedStay: GuestCheckIn = {
      ...checkoutCheckIn,
      extraCharges: [...(checkoutCheckIn.extraCharges || []), newFine]
    };
    setCheckoutCheckIn(updatedStay);
    if (onUpdateCheckins) {
      onUpdateCheckins(checkins.map(c => c.id === updatedStay.id ? updatedStay : c));
    }
    showToast(`Added Room Damage Fine ₹${amt.toLocaleString('en-IN')} (${desc}) to guest bill`, 'success');
    setDamageItemDesc('');
    setDamageFineAmount(0);
  };

  // Dedicated Food Bill Handlers (Point 3 & 4: Back-date entry & 5% GST option)
  const handleOpenFoodBillModal = (room: Room, activeBooking?: Booking) => {
    const linkedStay = checkins.find(c => String(c.roomNumber) === String(room.number) && !c.checkedOutDateTime) ||
                       checkins.find(c => c.id === activeBooking?.id);
    setFoodBillModalData({ room, booking: activeBooking, checkin: linkedStay });
    setFoodBillItemDesc('');
    setFoodBillBaseAmount(0);
    setFoodBillDate(new Date().toISOString().split('T')[0]);
    const d = new Date();
    setFoodBillTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    setFoodBillApplyGst(true);
    setFoodBillGstRate(5);
  };

  const handleSubmitFoodBill = () => {
    if (!foodBillModalData) return;
    const baseAmt = Number(foodBillBaseAmount);
    if (!baseAmt || baseAmt <= 0) {
      showToast('Please enter a valid Food Amount (₹) greater than 0.', 'warning');
      return;
    }
    const gstAmt = foodBillApplyGst ? Math.round(baseAmt * (foodBillGstRate / 100) * 100) / 100 : 0;
    const totalFoodBill = Math.round((baseAmt + gstAmt) * 100) / 100;
    const itemDesc = foodBillItemDesc.trim() || 'Restaurant / Room Service Food Bill';
    const taxNote = foodBillApplyGst ? ` (Incl. ${foodBillGstRate}% GST: ₹${gstAmt})` : ' (Without GST)';
    const dateNote = ` [Date: ${foodBillDate} ${foodBillTime}]`;

    const newCharge: ExtraCharge = {
      id: `EC-FOOD-${Date.now()}`,
      category: 'Food',
      description: `${itemDesc}${taxNote}${dateNote}`,
      amount: totalFoodBill,
      dateTime: `${foodBillDate}T${foodBillTime}:00`
    };

    if (foodBillModalData.checkin && onUpdateCheckins) {
      const stay = foodBillModalData.checkin;
      const prevExtras = stay.extraCharges || [];
      const updatedStay: GuestCheckIn = {
        ...stay,
        extraCharges: [...prevExtras, newCharge],
        pendingAmount: (stay.pendingAmount || 0) + totalFoodBill
      };
      const nextCheckins = checkins.map(c => c.id === stay.id ? updatedStay : c);
      onUpdateCheckins(nextCheckins);
    }

    if (onAddAuditLog) {
      onAddAuditLog(
        'Food Bill Posted',
        `Posted Food Bill of ₹${totalFoodBill} (Base: ₹${baseAmt}, GST: ₹${gstAmt}) for Room ${foodBillModalData.room.number} (${foodBillModalData.booking?.guestName || 'Guest'}). Bill Date: ${foodBillDate} ${foodBillTime}.`
      );
    }

    showToast(`Food bill of ₹${totalFoodBill} posted to Room ${foodBillModalData.room.number} successfully!`, 'success');
    setFoodBillModalData(null);
  };

  // Remove extra charge inside Checkout Modal
  const handleRemoveLocalExtraCharge = (id: string) => {
    if (!checkoutCheckIn) return;
    const updatedStay: GuestCheckIn = {
      ...checkoutCheckIn,
      extraCharges: (checkoutCheckIn.extraCharges || []).filter(c => c.id !== id)
    };
    setCheckoutCheckIn(updatedStay);
    if (onUpdateCheckins) {
      onUpdateCheckins(checkins.map(c => c.id === updatedStay.id ? updatedStay : c));
    }
  };

  // Settle partial or full payment inside Checkout Modal
  const handleAddLocalPayment = () => {
    if (!checkoutCheckIn) return;
    if (settleMethod === 'Hybrid') {
      const validSplits = getValidHybridSplits(settleHybridRows);
      if (validSplits.length === 0) return;
      const baseTs = Date.now();
      const newPayments: PaymentRecord[] = validSplits.map((sp, idx) => ({
        id: `PAY-SETTLE-${baseTs}-${idx}`,
        amount: sp.amount,
        paymentMethod: sp.method as any,
        paymentType: 'Settle Balance',
        dateTime: new Date().toISOString(),
        notes: settleNotes ? `${settleNotes} (Hybrid ${sp.method})` : `Hybrid split checkout (${sp.method})`
      }));
      setCheckoutCheckIn(prev => {
        if (!prev) return null;
        return { ...prev, payments: [...(prev.payments || []), ...newPayments] };
      });
      setSettleAmount(0);
      setSettleNotes('');
      setSettleMethod('UPI');
      return;
    }
    if (settleAmount <= 0) return;
    const newPayment: PaymentRecord = {
      id: `PAY-SETTLE-${Date.now()}`,
      amount: settleAmount,
      paymentMethod: settleMethod,
      paymentType: 'Settle Balance',
      dateTime: new Date().toISOString(),
      notes: settleNotes || 'Settle checkout balance'
    };
    setCheckoutCheckIn(prev => {
      if (!prev) return null;
      const existing = prev.payments || [];
      return {
        ...prev,
        payments: [...existing, newPayment]
      };
    });
    // Reset payment fields
    setSettleAmount(0);
    setSettleNotes('');
  };

  // Process stay checkout, updates, and tax invoice generation

  return {
    ...model,
    getCheckoutFinancialSummary, handleOpenFoodBillModal, handleOpenCheckoutModal,
    handleAddDamageFineToStay, handleAddLocalExtraCharge, handleRemoveLocalExtraCharge,
    handleAddLocalPayment, handleSubmitFoodBill,
  };
}
