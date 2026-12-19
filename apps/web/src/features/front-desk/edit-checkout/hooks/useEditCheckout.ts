import React, { useState, useMemo } from 'react';
import { GuestCheckIn, Booking, ExtraCharge } from '@directstay/shared/types/pms';
import { BillPayment, BillSettings, calculateBill, normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { billableNightsOverrideOf, stayNights } from '@directstay/shared/billing/folioCollector';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { showToast } from '@directstay/shared/lib/toast';
import { checkoutEditVersion } from '../../../../data/billingApi';
import type { EditCheckoutModalProps, EditablePaymentRow } from '../types';
import { toLocalYmd, normalizeMode, toTime24 } from '../utils/inputFormat';

export function useEditCheckout({
  guest,
  rooms,
  bookings,
  checkins,
  invoices,
  posOrders = [],
  waterBottles = [],
  hotelSettings,
  loggedInUser,
  onUpdateCheckins,
  onUpdateBookings,
  onUpdateInvoices,
  onAddAuditLog,
  onClose,
}: EditCheckoutModalProps) {
  const matchedBooking = useMemo(
    () =>
      bookings.find(
        (b) =>
          b.id === guest.id ||
          ((guest as any).bookingId && b.id === (guest as any).bookingId)
      ) || null,
    [bookings, guest]
  );

  const existingStayInv = useMemo(
    () =>
      invoices.find(
        (inv) =>
          !inv.isSeparateInvoice && !String(inv.id || '').startsWith('FOLIO-') &&
          inv.invoiceStatus !== 'Superseded' &&
          inv.invoiceStatus !== 'Cancelled' &&
          (inv.bookingId === guest.id ||
            inv.checkInId === guest.id ||
            (matchedBooking && inv.bookingId === matchedBooking.id))
      ) || null,
    [invoices, guest, matchedBooking]
  );

  const [editGuestName, setEditGuestName] = useState<string>(() => guest.guestName || matchedBooking?.guestName || '');
  const [editGuestMobile, setEditGuestMobile] = useState<string>(() => guest.mobile || matchedBooking?.mobile || '');
  const [editGuestEmail, setEditGuestEmail] = useState<string>(
    () => guest.emailAddress || (guest as any).email || matchedBooking?.email || ''
  );
  const [editGuestCompanyName, setEditGuestCompanyName] = useState<string>(
    () => guest.companyName || matchedBooking?.companyName || existingStayInv?.companyName || ''
  );
  const [editGuestGstNumber, setEditGuestGstNumber] = useState<string>(
    () => guest.gstNumber || matchedBooking?.gstNumber || existingStayInv?.guestGstNumber || ''
  );
  const [editGuestAddress, setEditGuestAddress] = useState<string>(
    () => guest.address || matchedBooking?.address || (existingStayInv as any)?.billingAddress || ''
  );
  const [editGuestIdType, setEditGuestIdType] = useState<string>(() => guest.idType || 'Aadhaar');
  const [editGuestIdNumber, setEditGuestIdNumber] = useState<string>(
    () => guest.idNumber || matchedBooking?.aadhaarNumber || ''
  );
  const [editGuestNumGuests, setEditGuestNumGuests] = useState<number>(
    () => Number((guest as any).numberOfGuests || guest.adults || matchedBooking?.adults || 1)
  );

  const [editCheckInDate, setEditCheckInDate] = useState<string>(() =>
    toLocalYmd(guest.checkInDate)
  );
  const [editCheckOutDate, setEditCheckOutDate] = useState<string>(() =>
    toLocalYmd(guest.checkOutDate || guest.checkedOutDateTime)
  );
  const [editCheckInTime, setEditCheckInTime] = useState<string>(() =>
    toTime24((guest as any).arrivalTime || (guest as any).checkInTime || (matchedBooking as any)?.checkInTime) ||
    toTime24((existingStayInv as any)?.arrivalTime)
  );
  const [editCheckOutTime, setEditCheckOutTime] = useState<string>(() =>
    toTime24(guest.checkedOutDateTime || (existingStayInv as any)?.checkedOutDateTime) ||
    toTime24((existingStayInv as any)?.departureTime || (guest as any).departureTime)
  );
  const [editRoomRate, setEditRoomRate] = useState<number>(() => {
    const fallback = rooms.find((r) => r.number === guest.roomNumber)?.rate || 2000;
    return Number(guest.roomRate) > 0 ? Number(guest.roomRate) : fallback;
  });
  const [editRoomRateInput, setEditRoomRateInput] = useState<string>(() => {
    const fallback = rooms.find((r) => r.number === guest.roomNumber)?.rate || 2000;
    const init = Number(guest.roomRate) > 0 ? Number(guest.roomRate) : fallback;
    return init > 0 ? String(init) : '';
  });
  const [editDiscount, setEditDiscount] = useState<number>(() =>
    Math.max(
      0,
      Number(existingStayInv?.discount ?? guest.discount ?? (matchedBooking as any)?.discount ?? 0) || 0
    )
  );

  // Manual billable nights; 0 = automatic from dates (6 AM rule).
  const [editNights, setEditNights] = useState<number>(() =>
    billableNightsOverrideOf(guest as any, matchedBooking as any)
  );

  type GstOptionMode = 'non_gst' | 'gst_extra' | 'including_gst';

  const [editGstMode, setEditGstMode] = useState<GstOptionMode>(() => {
    const isNoGst =
      guest.isWithoutGst === true ||
      (guest.gstRate !== undefined && Number(guest.gstRate) <= 0) ||
      (existingStayInv &&
        (existingStayInv.isWithoutGst === true ||
          (existingStayInv.gstRate !== undefined && Number(existingStayInv.gstRate) <= 0) ||
          (existingStayInv.gstRate === undefined && Number(existingStayInv.gst || 0) <= 0)));
    if (isNoGst) return 'non_gst';
    if (guest.roomRateIncludesGst || (existingStayInv as any)?.roomRateIncludesGst) return 'including_gst';
    return 'gst_extra';
  });

  const [editExtraCharges, setEditExtraCharges] = useState<ExtraCharge[]>(() =>
    Array.isArray(guest.extraCharges) ? [...guest.extraCharges] : []
  );
  const [newChargeCategory, setNewChargeCategory] = useState<
    'Laundry' | 'Water Bottle' | 'Food' | 'Extra Bed' | 'Late Checkout' | 'Damage' | 'Other'
  >('Laundry');
  const [newChargeDesc, setNewChargeDesc] = useState<string>('');
  const [newChargeAmt, setNewChargeAmt] = useState<number | ''>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const revisionSavingRef = React.useRef(false);
  const revisionIntentRef = React.useRef<string | null>(null);
  const expectedCheckoutEntities = React.useRef({
    checkin: checkoutEditVersion(guest),
    ...(matchedBooking ? { booking: checkoutEditVersion(matchedBooking) } : {}),
    ...(existingStayInv ? { invoice: checkoutEditVersion(existingStayInv) } : {}),
  });

  // Hydrate initial payment rows without duplicates
  const [paymentRows, setPaymentRows] = useState<EditablePaymentRow[]>(() => {
    const rows: EditablePaymentRow[] = [];
    const seenKeys = new Set<string>();
    const defaultOutDate = toLocalYmd(guest.checkedOutDateTime || guest.checkOutDate);

    if (Array.isArray(guest.payments) && guest.payments.length > 0) {
      guest.payments.forEach((p, i) => {
        const amt = Number(p?.amount) || 0;
        if (amt <= 0) return;
        const dt = toLocalYmd(p.dateTime || guest.checkInDate || defaultOutDate);
        const mode = normalizeMode(p.paymentMethod);
        const pType: EditablePaymentRow['paymentType'] =
          (p as any).paymentType === 'Advance Deposit'
            ? 'Advance Deposit'
            : (p as any).paymentType === 'Room Service'
            ? 'Room Service'
            : 'Settle Balance';
        const key = `${p.id || i}:${amt}:${mode}:${dt}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        rows.push({
          id: p.id || `edit-pay-${i + 1}`,
          date: dt,
          method: mode,
          paymentType: pType,
          amount: amt,
          notes: p.notes || (p as any).referenceId || (p as any).referenceNo || '',
        });
      });
    } else if (existingStayInv && Array.isArray((existingStayInv as any).paymentHistory)) {
      ((existingStayInv as any).paymentHistory as any[]).forEach((ph, i) => {
        const amt = Number(ph?.amount) || 0;
        if (amt <= 0) return;
        const dt = toLocalYmd(ph.date || ph.dateTime || defaultOutDate);
        const mode = normalizeMode(ph.paymentMethod || ph.method);
        const isAdv = String(ph.id || ph.notes || '').toLowerCase().includes('adv');
        rows.push({
          id: ph.id || `edit-ph-${i + 1}`,
          date: dt,
          method: mode,
          paymentType: isAdv ? 'Advance Deposit' : 'Settle Balance',
          amount: amt,
          notes: ph.notes || ph.note || '',
        });
      });
    }

    if (rows.length === 0) {
      const adv = Number(guest.advanceAmount || matchedBooking?.advanceAmount || 0);
      if (adv > 0) {
        rows.push({
          id: `PAY-${guest.id}-adv`,
          date: toLocalYmd(guest.checkInDate),
          method: normalizeMode(matchedBooking?.paymentMethod || guest.paymentMethod || 'Cash'),
          paymentType: 'Advance Deposit',
          amount: adv,
          notes: 'Advance Deposit',
        });
      }
      const invPaid = Number(existingStayInv?.paidAmount || 0);
      const extraPaid = Math.max(0, r2(invPaid - adv));
      if (extraPaid > 0) {
        rows.push({
          id: `PAY-CO-${guest.id}`,
          date: defaultOutDate,
          method: normalizeMode(existingStayInv?.paymentMethod || guest.paymentMethod || 'Cash'),
          paymentType: 'Settle Balance',
          amount: extraPaid,
          notes: 'Checkout Settlement',
        });
      }
    }

    if (rows.length === 0) {
      rows.push({
        id: `PAY-CO-${Date.now()}`,
        date: defaultOutDate,
        method: 'Cash',
        paymentType: 'Settle Balance',
        amount: 0,
        notes: 'Checkout Settlement',
      });
    }

    return rows;
  });

  // Live recalculated bill
  const liveCalc = useMemo(() => {
    const baseSettings = normalizeBillSettings(hotelSettings);
    const configuredGst = Number(hotelSettings?.defaultGstRate ?? baseSettings.roomGstRate ?? 5) || 5;
    const resolvedGstRate = editGstMode === 'non_gst' ? 0 : (Number(existingStayInv?.gstRate) || configuredGst);
    const gstEnabled = editGstMode !== 'non_gst' && resolvedGstRate > 0;
    const roomRateIncludesGst = editGstMode === 'including_gst';

    const effectiveSettings: BillSettings = {
      ...baseSettings,
      roomGstRate: gstEnabled ? resolvedGstRate : 0,
      foodGstRate: gstEnabled ? (baseSettings.foodGstRate || resolvedGstRate) : 0,
      roomRateIncludesGst,
    };

    const tempCheckin: GuestCheckIn = {
      ...guest,
      guestName: editGuestName.trim() || guest.guestName,
      mobile: editGuestMobile.trim() || guest.mobile,
      companyName: editGuestCompanyName.trim(),
      gstNumber: editGuestGstNumber.trim(),
      checkInDate: editCheckInDate,
      checkOutDate: editCheckOutDate,
      roomRate: editRoomRate,
      roomRateIncludesGst,
      isWithoutGst: editGstMode === 'non_gst',
      gstRate: resolvedGstRate,
      extraCharges: editExtraCharges,
      payments: [],
      advanceAmount: 0,
      cashAmountPaid: 0,
      onlineAmountPaid: 0,
    };
    if (editNights > 0) (tempCheckin as any).billableNightsOverride = editNights;
    else delete (tempCheckin as any).billableNightsOverride;

    const tempBooking = matchedBooking
      ? ({
          ...matchedBooking,
          guestName: editGuestName.trim() || matchedBooking.guestName,
          mobile: editGuestMobile.trim() || matchedBooking.mobile,
          companyName: editGuestCompanyName.trim(),
          gstNumber: editGuestGstNumber.trim(),
          checkInDate: editCheckInDate,
          checkOutDate: editCheckOutDate,
          roomRateIncludesGst,
          isWithoutGst: editGstMode === 'non_gst',
          gstRate: resolvedGstRate,
          advanceAmount: 0,
          payments: [],
        } as Booking)
      : null;

    if (tempBooking) {
      if (editNights > 0) (tempBooking as any).billableNightsOverride = editNights;
      else delete (tempBooking as any).billableNightsOverride;
    }
    const stayBill = buildStayBill({
      booking: tempBooking,
      checkin: tempCheckin,
      posOrders,
      waterBottles,
      rooms,
      settings: effectiveSettings,
      gstEnabledOverride: gstEnabled,
      discountOverride: Math.max(0, Number(editDiscount) || 0),
    });

    const activePayItems: BillPayment[] = paymentRows
      .filter((r) => (Number(r.amount) || 0) > 0)
      .map((r, i) => ({
        id: r.id || `ep-${i}`,
        amount: r2(Number(r.amount) || 0),
        method: r.method,
        date: r.date,
        note: r.notes,
      }));

    const finalBill = calculateBill({
      charges: stayBill.folio.charges,
      payments: activePayItems,
      discount: Math.max(0, Number(editDiscount) || 0),
      gstEnabled,
      settings: effectiveSettings,
    });

    let cashTotal = 0;
    let upiTotal = 0;
    let cardBankTotal = 0;
    activePayItems.forEach((p) => {
      const m = p.method.toLowerCase();
      if (m.includes('cash')) cashTotal += p.amount;
      else if (m.includes('upi')) upiTotal += p.amount;
      else cardBankTotal += p.amount;
    });

    return {
      nights: editNights > 0 ? editNights : stayNights(editCheckInDate || guest.checkInDate, editCheckOutDate, undefined, editCheckInTime),
      autoNights: stayNights(editCheckInDate || guest.checkInDate, editCheckOutDate, undefined, editCheckInTime),
      charges: stayBill.folio.charges,
      roomNumbers:
        stayBill.folio.roomNumbers.length > 0 ? stayBill.folio.roomNumbers : [guest.roomNumber],
      bill: finalBill,
      settings: effectiveSettings,
      baseSettings,
      gstEnabled,
      gstRate: finalBill.isGstInvoice ? finalBill.headlineGstRate || resolvedGstRate : 0,
      grandTotal: finalBill.grandTotal,
      totalPaid: finalBill.receipts,
      balanceDue: finalBill.balance,
      cashTotal: r2(cashTotal),
      upiTotal: r2(upiTotal),
      cardBankTotal: r2(cardBankTotal),
    };
  }, [
    editNights,
    guest,
    matchedBooking,
    existingStayInv,
    hotelSettings,
    posOrders,
    waterBottles,
    rooms,
    editCheckInDate,
    editCheckOutDate,
    editRoomRate,
    editDiscount,
    editGstMode,
    editExtraCharges,
    paymentRows,
  ]);

  const handleAddExtraCharge = () => {
    const amt = Math.max(0, Number(newChargeAmt) || 0);
    if (amt <= 0) {
      showToast('Please enter a charge amount greater than ₹0.', 'warning');
      return;
    }
    const mappedCat: ExtraCharge['category'] =
      newChargeCategory === 'Water Bottle'
        ? 'Water Bottle'
        : newChargeCategory === 'Extra Bed'
        ? 'Extra Bed'
        : newChargeCategory;
    const desc =
      newChargeDesc.trim() ||
      (newChargeCategory === 'Water Bottle'
        ? 'Water Bottle Charge'
        : newChargeCategory === 'Extra Bed'
        ? 'Extra Bed / Mattress Charge'
        : `${newChargeCategory} Charge`);

    const item: ExtraCharge = {
      id: `EC-EDIT-${Date.now()}`,
      category: mappedCat,
      description: desc,
      amount: amt,
      dateTime: new Date().toISOString(),
    };
    setEditExtraCharges((prev) => [...prev, item]);
    setNewChargeDesc('');
    setNewChargeAmt('');
    showToast(`Added ${desc} (₹${amt.toLocaleString('en-IN')})`, 'success');
  };

  return {
    revisionSavingRef, isSaving, paymentRows, liveCalc, guest, editCheckOutDate, hotelSettings,
    setIsSaving, revisionIntentRef, matchedBooking, editGuestName, editGuestMobile, editGuestEmail,
    editGuestCompanyName, editGuestGstNumber, editGuestAddress, editGuestIdType, editGuestIdNumber,
    editGuestNumGuests, editCheckInDate, editRoomRate, editGstMode, editDiscount, editExtraCharges,
    expectedCheckoutEntities, onClose, loggedInUser, checkins, onUpdateCheckins, onUpdateBookings,
    bookings, invoices, existingStayInv, onUpdateInvoices, onAddAuditLog, setEditGuestName,
    setEditGuestMobile, setEditGuestEmail, setEditGuestCompanyName, setEditGuestGstNumber,
    setEditGuestNumGuests, setEditGuestIdType, setEditGuestIdNumber, setEditGuestAddress,
    setEditCheckInDate, setEditCheckOutDate, editCheckInTime, setEditCheckInTime, editCheckOutTime, setEditCheckOutTime, editRoomRateInput, setEditRoomRateInput, setEditRoomRate,
    setEditDiscount, editNights, setEditNights, setEditGstMode, newChargeCategory, setNewChargeCategory, newChargeDesc,
    setNewChargeDesc, newChargeAmt, setNewChargeAmt, handleAddExtraCharge, setEditExtraCharges,
    setPaymentRows,
  };
}

export type EditCheckoutModel = ReturnType<typeof useEditCheckout>;
