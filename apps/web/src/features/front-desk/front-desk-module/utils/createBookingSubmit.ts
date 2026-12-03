import React from 'react';
import { getValidHybridSplits } from '../../../billing/HybridSplitPaymentBox';
import { BookedCategoryRequirement, BookingRecord, GuestPerson, PaymentMethod } from '@directstay/shared/types/hub';
import { showToast } from '@directstay/shared/lib/toast';
import { validateIdProofNumber } from '@directstay/shared/validation/idValidation';
import type { createBookingPricing } from '../utils/createBookingPricing';

export function createBookingSubmit(model: ReturnType<typeof createBookingPricing>) {
  const {
    requirements, rooms, findOverlappingBookingForRoom, editingId, bookings, primaryDocNumber,
    primaryDocType, customerName, additionalOccupants, gstInvoice, bookingType, companyGst, advancePaid,
    normalizedSubTab, mobile, email, primaryDocImage, totalPayable, companyName, address, comingFrom,
    goingTo, tourNo, numGuests, checkInDate, checkOutDate, expectedArrivalTime, isOpenStay, nights,
    source, sourceBookingId, todayIsoStr, extraPaxCount, extraPaxRatePerNight, extraPaxSubtotal,
    roomSubtotal, discountType, discountValue, discountAmount, taxRate, taxAmount, isAdvanceHybrid,
    advanceHybridRows, advanceMethod, onSaveFullBooking, onClearDraftSeed, setLifecycleBanner,
    checkInDayName, checkOutDayName, onSubTabChange,
  } = model;

  const handleSaveBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Enforce 1-to-1 physical room assignment so 2 categories/rooms are never stacked onto 1 room
    const usedRoomNumbers = new Set<string>();
    const normalizedRequirements: BookedCategoryRequirement[] = [];

    for (const req of requirements) {
      let distinctAssigned = (req.assignedRooms || []).filter((rn) => !usedRoomNumbers.has(rn));
      if (distinctAssigned.length === 0) {
        const needed = Math.max(1, req.qty || 1);
        const catAvail = rooms
          .filter(
            (r) =>
              r.category === req.categoryName &&
              r.status === 'Available' &&
              !usedRoomNumbers.has(r.number) &&
              !findOverlappingBookingForRoom(r.number)
          )
          .slice(0, needed)
          .map((r) => r.number);
        distinctAssigned = catAvail;
      }
      distinctAssigned.forEach((rn) => usedRoomNumbers.add(rn));
      if (distinctAssigned.length > 0) {
        normalizedRequirements.push({
          ...req,
          assignedRooms: distinctAssigned,
          qty: distinctAssigned.length,
        });
      }
    }

    if (normalizedRequirements.length === 0) {
      const availableFallbackRoom =
        rooms.find((r) => r.status === 'Available' && !findOverlappingBookingForRoom(r.number)) ||
        rooms[0];
      const fallbackNum = availableFallbackRoom?.number || '101';
      const firstReq = requirements[0];
      normalizedRequirements.push({
        id: firstReq?.id || `req-${Date.now()}`,
        categoryName: availableFallbackRoom?.category || firstReq?.categoryName || 'Standard',
        qty: 1,
        planName: firstReq?.planName || 'Only Rooms',
        unitPrice: availableFallbackRoom?.rate || firstReq?.unitPrice || 2000,
        assignedRooms: [fallbackNum],
      });
    }

    const finalRooms = Array.from(new Set(normalizedRequirements.flatMap((r) => r.assignedRooms)));

    // Strict Overlap & Continuing-Booking Check before saving
    for (const rn of finalRooms) {
      const conflict = findOverlappingBookingForRoom(rn);
      if (conflict) {
        const rangeLabel = conflict.isOpenStay
          ? `${conflict.checkInDate} → Continuing / Open Stay`
          : `${conflict.checkInDate} to ${conflict.checkOutDate}`;
        showToast(
          `Room ${rn} already has ${conflict.isOpenStay ? 'a continuing booking' : 'a reservation'} under Booking ${conflict.bookingNo} (${conflict.customerName}) for ${rangeLabel}. Please choose another available room or edit that reservation.`,
          'error',
          7000,
          'Same-Room Booking Conflict'
        );
        return;
      }
    }

    const existingBooking = editingId ? bookings.find((b) => b.id === editingId) : undefined;

    // ID-Type-Specific Validation (Aadhaar = 12 numeric digits, PAN, Passport, DL, Voter ID, etc.)
    const existingPriNum = String(existingBooking?.guests?.[0]?.documentNumber || '').trim();
    const existingPriType = String(existingBooking?.guests?.[0]?.documentType || 'Aadhaar Card');
    const enteredPriNum = primaryDocNumber.trim();
    const priIdChanged =
      !existingBooking ||
      enteredPriNum !== existingPriNum ||
      String(primaryDocType || 'Aadhaar Card') !== existingPriType;

    let normalizedPriDocNum = enteredPriNum || existingPriNum || '';
    if (enteredPriNum && priIdChanged) {
      const priCheck = validateIdProofNumber(primaryDocType || 'Aadhaar Card', enteredPriNum, {
        guestLabel: customerName.trim() || 'Primary Guest',
      });
      if (!priCheck.valid) {
        showToast(priCheck.error || 'Invalid Guest ID proof number.', 'error', 6000, 'Invalid ID Proof');
        return;
      }
      normalizedPriDocNum = priCheck.normalized;
    }

    // Validate Co-Occupant IDs when entered
    const normalizedCoOccIdMap = new Map<string, string>();
    for (let i = 0; i < additionalOccupants.length; i++) {
      const occ = additionalOccupants[i];
      if (!occ.name.trim()) continue;
      const occIdNum = String(occ.idNumber || '').trim();
      if (!occIdNum) continue;
      const prevOcc = existingBooking?.guests?.find((g) => g.id === occ.id);
      const occUnchanged =
        Boolean(existingBooking && prevOcc) &&
        String(prevOcc?.documentNumber || '').trim() === occIdNum &&
        String(prevOcc?.documentType || 'Aadhaar Card') === String(occ.docType || 'Aadhaar Card');
      if (!occUnchanged) {
        const occCheck = validateIdProofNumber(occ.docType || 'Aadhaar Card', occIdNum, {
          guestLabel: occ.name.trim() || `Co-Guest #${i + 2}`,
        });
        if (!occCheck.valid) {
          showToast(occCheck.error || 'Invalid Co-Guest ID proof number.', 'error', 6000, 'Invalid ID Proof');
          return;
        }
        normalizedCoOccIdMap.set(occ.id, occCheck.normalized);
      }
    }

    // Keep Company GSTIN only when GST Invoice is enabled (never store/print Company GSTIN on Non-GST stays)
    const normalizedCompanyGst: string | undefined =
      gstInvoice && bookingType === 'Corporate'
        ? companyGst.trim().toUpperCase() || undefined
        : undefined;

    const bookingNo = existingBooking
      ? existingBooking.bookingNo
      : `#${bookings.length + 101}`;
    const paidAmount = existingBooking ? existingBooking.amountPaid : advancePaid;
    const isWalkInImmediate = normalizedSubTab === 'walkin';

    const existingPrimary = existingBooking?.guests?.[0];
    const primaryGuest: GuestPerson = {
      id: existingPrimary?.id || `gst-pri-${Date.now()}`,
      name: customerName.trim() || 'Walk-In Guest',
      phone: mobile.trim() || '9829011223',
      email: email.trim() || 'guest@directstay.in',
      gender: existingPrimary?.gender || 'Male',
      age: existingPrimary?.age || 32,
      dob: existingPrimary?.dob || '1994-05-12',
      isAdult: true,
      documentType: primaryDocType || 'Aadhaar Card',
      documentNumber: normalizedPriDocNum,
      documentImageUrl: primaryDocImage || existingPrimary?.documentImageUrl,
    };

    const coGuests: GuestPerson[] = additionalOccupants
      .filter((o) => o.name.trim())
      .map((o) => ({
        id: o.id,
        name: o.name.trim(),
        phone: mobile.trim() || '9829011223',
        email: email.trim() || 'guest@directstay.in',
        gender: o.gender,
        age: o.age,
        dob: '1996-01-01',
        isAdult: o.age >= 12,
        documentType: o.docType || 'Aadhaar Card',
        documentNumber: normalizedCoOccIdMap.get(o.id) ?? (o.idNumber || ''),
        documentImageUrl: o.docImage,
      }));

    const grandPayable = totalPayable + (existingBooking ? existingBooking.otherServicesTotal : 0);
    const balanceDue = Math.max(0, Math.round((grandPayable - paidAmount) * 100) / 100);

    const record: BookingRecord = {
      id: existingBooking ? existingBooking.id : `bkg-${Date.now()}`,
      bookingNo,
      billId: existingBooking ? existingBooking.billId : `20261100${Math.floor(100 + Math.random() * 899)}`,
      bookingType,
      companyName: bookingType === 'Corporate' ? companyName : undefined,
      companyGst: normalizedCompanyGst,
      gstInvoice,
      customerName: customerName.trim() || 'Walk-In Guest',
      mobile: mobile.trim() || '9829011223',
      email: email.trim() || 'guest@directstay.in',
      address,
      comingFrom: comingFrom.trim() || undefined,
      goingTo: goingTo.trim() || undefined,
      tourNo: tourNo.trim() || undefined,
      voucherNumber: tourNo.trim() || existingBooking?.voucherNumber || undefined,
      numGuests: Math.max(numGuests, 1 + coGuests.length),
      adults: Math.max(numGuests, 1 + coGuests.length),
      children: 0,
      checkInDate,
      checkOutDate,
      checkInTime: existingBooking?.checkInTime || `${checkInDate}, ${expectedArrivalTime}`,
      checkOutTime: isOpenStay ? 'Open Stay (12:00 PM Daily Auto-Prompt)' : `${checkOutDate}, 11:00 AM`,
      nights,
      isOpenStay,
      expectedArrivalTime,
      status: existingBooking
        ? existingBooking.status
        : isWalkInImmediate
        ? 'Checked In'
        : 'Confirmed',
      paymentStatus:
        balanceDue <= 0 && paidAmount > 0
          ? 'Fully Paid'
          : paidAmount > 0
          ? 'Advance Paid'
          : 'Unpaid',
      isCheckedIn: existingBooking ? existingBooking.isCheckedIn : isWalkInImmediate,
      isCheckedOut: existingBooking ? existingBooking.isCheckedOut : false,
      source: isWalkInImmediate ? 'WALK-IN' : source,
      sourceBookingId: sourceBookingId || undefined,
      bookedOn: existingBooking ? existingBooking.bookedOn : todayIsoStr,
      hasExtraBed: extraPaxCount > 0,
      extraBedCount: extraPaxCount,
      extraBedRate: extraPaxRatePerNight,
      extraPersonCharges: extraPaxSubtotal,
      requirements: normalizedRequirements,
      roomNumbers: finalRooms,
      roomCategorySummary: normalizedRequirements
        .map((r) => `${r.assignedRooms.length}x ${r.categoryName} (${r.planName})`)
        .join(', '),
      roomSubtotal,
      otherServicesTotal: existingBooking ? existingBooking.otherServicesTotal : 0,
      discountType,
      discountValue,
      discountAmount,
      taxRate,
      taxAmount,
      totalPayable: grandPayable,
      amountPaid: paidAmount,
      dueAmount: balanceDue,
      guests: [primaryGuest, ...coGuests],
      payments: existingBooking
        ? existingBooking.payments
        : isAdvanceHybrid && getValidHybridSplits(advanceHybridRows).length > 0
        ? getValidHybridSplits(advanceHybridRows).map((sp, idx) => ({
            id: `pay-${Date.now()}-${idx}`,
            bookingId: `bkg-${Date.now()}`,
            amount: sp.amount,
            paymentMethod: sp.method as PaymentMethod,
            transactionId:
              sp.method === 'Cash'
                ? 'CASH-ADV'
                : `UTR${Math.floor(10000000 + Math.random() * 90000000)}`,
            date: checkInDate,
            time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
            recordedBy: 'Front Desk',
            notes: 'Hybrid split advance collected at reservation creation',
          }))
        : advancePaid > 0
        ? [
            {
              id: `pay-${Date.now()}`,
              bookingId: `bkg-${Date.now()}`,
              amount: advancePaid,
              paymentMethod: advanceMethod,
              transactionId:
                advanceMethod === 'Cash'
                  ? 'CASH-ADV'
                  : `UTR${Math.floor(10000000 + Math.random() * 90000000)}`,
              date: checkInDate,
              time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
              recordedBy: 'Front Desk',
              notes: 'Advance collected at reservation creation (Carried forward to folio)',
            },
          ]
        : [],
      otherServices: existingBooking ? existingBooking.otherServices : [],
    };

    onSaveFullBooking(record, Boolean(editingId));
    onClearDraftSeed();
    setLifecycleBanner(
      `Booking ${record.bookingNo} (${record.customerName}) saved for Room ${record.roomNumbers.join(
        ', '
      )} with ${taxRate}% GST (${checkInDayName} to ${
        isOpenStay ? 'Open Stay 12:00 PM Daily' : checkOutDayName
      }). Advance ₹${paidAmount} linked to folio.`
    );
    onSubTabChange('dashboard');
  };

  return {
    ...model,
    handleSaveBookingSubmit,
  };
}
