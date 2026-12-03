import React from 'react';
import { getValidHybridSplits, formatHybridLabel } from '../../../billing/HybridSplitPaymentBox';
import { Booking, GuestCheckIn, PaymentRecord } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { getPmsData } from '../../../../data/dummyData';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import { addDaysStr, isRoomDirtyState, isRoomOutOfOrderState } from '../utils/calendarDates';
import type { createCalendarNavigation } from '../utils/createCalendarNavigation';

export function createCalendarBookingActions(model: ReturnType<typeof createCalendarNavigation>) {
  const {
    guestName, guestMobile, nightsCount, targetDateStr, allowBackDatedCheckIn, todayStr,
    isUnallocatedCreate, targetRoomNumber, rooms, getRoomBlockOverlap, instantCheckInNow,
    findOverlappingBooking, canAuthoriseRoomOverride, createDirtyOverride, createDirtyReason,
    mealPlanChoice, targetRate, discountAmount, hotelSettings, applyGstBooking, unifiedBookings, bookings,
    bookingCustomerType, companyName, companyGst, sourceBookingId, loggedInUser, advancePaid, isPayHybrid,
    payHybridRows, payMethod, adultsCount, targetRoomType, bkgSource, onUpdateBookings, onUpdateCheckins,
    onUpdateRooms, onAddAuditLog, currentRole, setIsBookModalOpen, checkins,
  } = model;

  const handleSaveCalendarBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !guestMobile.trim()) {
      showToast('Guest full name and mobile number are required.', 'warning');
      return;
    }

    const nights = Math.max(1, Number(nightsCount) || 1);
    const checkInStr = targetDateStr;
    if (!allowBackDatedCheckIn && checkInStr < todayStr) {
      showToast('Backdated bookings are disabled in Hotel Settings. Enable "Allow Back-Dated Check-In" to select past dates.', 'warning');
      return;
    }
    const checkOutStr = addDaysStr(checkInStr, nights);
    if (checkOutStr <= checkInStr) {
      showToast('Check-out date must be after check-in date.', 'warning');
      return;
    }

    if (!isUnallocatedCreate) {
      if (!targetRoomNumber) {
        showToast('Please select a room or switch to Unallocated Category Reservation.', 'warning');
        return;
      }
      const rmObj = rooms.find((r) => r.number === targetRoomNumber);
      if (rmObj) {
        const blk = getRoomBlockOverlap(rmObj, checkInStr, checkOutStr);
        if (blk && !instantCheckInNow) {
          showToast(`Cannot book Room ${rmObj.number}: ${blk}`, 'error');
          return;
        }
        const overlap = findOverlappingBooking(rmObj.number, checkInStr, checkOutStr);
        if (overlap) {
          showToast(
            `Double-Booking Prevented: Room ${rmObj.number} is already reserved/occupied by ${overlap.guestName} (${overlap.checkInDate} → ${overlap.checkOutDate}).`,
            'error'
          );
          return;
        }

        // Dirty / Out-of-Order protection when checking in immediately
        if (instantCheckInNow && (isRoomDirtyState(rmObj) || isRoomOutOfOrderState(rmObj))) {
          if (!canAuthoriseRoomOverride) {
            showToast(
              `Room ${rmObj.number} is marked "${rmObj.cleaningStatus || rmObj.status}" in Housekeeping. Only Clean rooms can be checked in (or request Manager/Admin override).`,
              'error'
            );
            return;
          }
          if (!createDirtyOverride || !createDirtyReason.trim()) {
            showToast(
              `Please confirm Authorised Room Override and enter a reason to check in to ${rmObj.cleaningStatus || rmObj.status} Room ${rmObj.number}.`,
              'warning'
            );
            return;
          }
        }
      }
    }

    const mealExtra =
      mealPlanChoice === 'CP' ? 300 : mealPlanChoice === 'MAP' ? 700 : mealPlanChoice === 'AP' ? 1100 : 0;
    const grossRoomAmt = r2((Number(targetRate) + mealExtra) * nights);
    const calDiscount = Math.max(0, r2(Number(discountAmount) || 0));
    const netRoomAmt = Math.max(0, r2(grossRoomAmt - calDiscount));
    const activeCalHotel =
      hotelSettings ||
      (getPmsData()?.hotels || []).find((h: any) => h.id === rooms[0]?.hotelId) ||
      (getPmsData()?.hotels || [])[0];
    const configuredCalGst =
      activeCalHotel?.isGstEnabled === false ? 0 : Number(activeCalHotel?.defaultGstRate ?? 5);
    const gstRateVal = applyGstBooking ? (configuredCalGst > 0 ? configuredCalGst : 5) : 0;
    const gstAmtVal = applyGstBooking ? r2((netRoomAmt * gstRateVal) / 100) : 0;
    const calGrandTotal = r2(netRoomAmt + gstAmtVal);

    const existingIds = new Set(unifiedBookings.map((item) => String(item.id || '')));
    let seq = Math.max(1001, bookings.length + 1001);
    while (existingIds.has(`GP-BKG-${seq}`)) seq += 1;
    const newId = `GP-BKG-${seq}`;

    const noteParts = [
      `Booked via Stay Overview (${bookingCustomerType} • Plan: ${mealPlanChoice})`,
      bookingCustomerType === 'Corporate' && companyName.trim() ? `Company: ${companyName.trim()}` : '',
      bookingCustomerType === 'Corporate' && companyGst.trim() ? `GSTIN: ${companyGst.trim()}` : '',
      sourceBookingId.trim() ? `OTA/Ref ID: ${sourceBookingId.trim()}` : '',
      calDiscount > 0 ? `Discount: ₹${calDiscount}` : '',
      instantCheckInNow && createDirtyOverride && createDirtyReason.trim()
        ? `[ROOM OVERRIDE by ${loggedInUser}: ${createDirtyReason.trim()}]`
        : '',
    ]
      .filter(Boolean)
      .join(' • ');

    const advAmt = Math.max(0, r2(Number(advancePaid) || 0));
    const calSplits = isPayHybrid ? getValidHybridSplits(payHybridRows) : [];
    const calPayments: PaymentRecord[] =
      calSplits.length > 0
        ? calSplits.map((sp, idx) => ({
            id: `cal-pay-${Date.now()}-${idx}`,
            date: checkInStr,
            dateTime: `${checkInStr}T12:00:00`,
            amount: r2(sp.amount),
            paymentMethod: sp.method as any,
            paymentType: 'Advance Deposit',
            referenceNo: sp.reference,
            notes: `Hybrid split advance payment (${sp.method})`,
          }))
        : advAmt > 0
        ? [
            {
              id: `cal-pay-${Date.now()}`,
              date: checkInStr,
              dateTime: `${checkInStr}T12:00:00`,
              amount: advAmt,
              paymentMethod: payMethod as any,
              paymentType: 'Advance Deposit',
              notes: `Advance deposit (${payMethod})`,
            },
          ]
        : [];
    const calCashPaid = r2(
      calPayments
        .filter((p) => String(p.paymentMethod || '').toLowerCase() === 'cash')
        .reduce((s, p) => s + Number(p.amount || 0), 0)
    );
    const calOnlinePaid = r2(
      calPayments
        .filter((p) => String(p.paymentMethod || '').toLowerCase() !== 'cash')
        .reduce((s, p) => s + Number(p.amount || 0), 0)
    );

    const checkNow = Boolean(instantCheckInNow && !isUnallocatedCreate && checkInStr <= todayStr);
    const newBooking: Booking = {
      id: newId,
      hotelId: rooms[0]?.hotelId,
      guestName: guestName.trim(),
      mobile: guestMobile.trim(),
      email: '',
      aadhaarNumber: 'PENDING_VERIFICATION',
      address: bookingCustomerType === 'Corporate' && companyName ? companyName : 'Stay Overview Reservation',
      checkInDate: checkInStr,
      checkOutDate: checkOutStr,
      nights,
      adults: Math.max(1, Number(adultsCount) || 2),
      children: 0,
      roomNumber: isUnallocatedCreate ? '' : targetRoomNumber,
      roomType: targetRoomType,
      advanceAmount: advAmt,
      roomSubtotal: grossRoomAmt,
      bookingAmount: netRoomAmt,
      gstRate: gstRateVal,
      gstAmount: gstAmtVal,
      ...({
        discountAmount: calDiscount,
        isWithoutGst: gstRateVal <= 0,
        gstInvoice: gstRateVal > 0,
      } as any),
      paymentMethod: calSplits.length > 0 ? (formatHybridLabel(payHybridRows) as any) : payMethod,
      ...(calPayments.length > 0
        ? {
            payments: calPayments,
            paymentHistory: calPayments.map((p) => ({
              id: p.id,
              date: p.date || checkInStr,
              amount: p.amount,
              paymentMethod: p.paymentMethod,
              notes: p.notes,
            })),
          }
        : {}),
      bookingSource: bkgSource,
      transactionId: sourceBookingId.trim() || undefined,
      status: checkNow ? ('Checked In' as any) : 'Confirmed',
      isCheckedIn: checkNow,
      notes: noteParts,
    };

    if (checkNow && targetRoomNumber) {
      const effectiveRatePerNight = r2(Number(targetRate) + mealExtra);
      const newChk: GuestCheckIn = {
        id: newId,
        hotelId: rooms[0]?.hotelId,
        bookingId: newId,
        guestName: newBooking.guestName,
        mobile: newBooking.mobile,
        emailAddress: '',
        aadhaarNumber: '',
        nationality: 'Indian',
        address: newBooking.address,
        city: '',
        state: '',
        roomNumber: targetRoomNumber,
        roomRate: effectiveRatePerNight,
        checkInDate: checkInStr,
        checkOutDate: checkOutStr,
        nights,
        numGuests: newBooking.adults,
        baseAmount: grossRoomAmt,
        discount: calDiscount,
        discountAmount: calDiscount,
        advanceAmount: advAmt,
        cashAmountPaid: calCashPaid,
        onlineAmountPaid: calOnlinePaid,
        payments: calPayments,
        paymentMethod: newBooking.paymentMethod as any,
        totalAmount: calGrandTotal,
        pendingAmount: Math.max(0, r2(calGrandTotal - advAmt)),
        gstRate: gstRateVal,
        gstAmount: gstAmtVal,
        isWithoutGst: gstRateVal <= 0,
        dateTime: new Date().toISOString(),
        status: 'Active',
      };

      if (hasAuthSessionToken()) {
        try {
          const authRes = await callAuthoritativeBillingApi(
            '/api/billing/stays/checkin',
            {
              hotelId: rooms[0]?.hotelId,
              bookingId: newId,
              booking: newBooking,
              checkin: newChk,
              checkInDate: checkInStr,
              checkOutDate: checkOutStr,
              roomRate: effectiveRatePerNight,
              discountType: 'flat',
              discountValue: calDiscount,
              gstMode: gstRateVal <= 0 ? 'non_gst' : 'gst_extra',
              gstRate: gstRateVal,
              generateCheckinInvoice: false,
            },
            { idempotencyKey: generateIdempotencyKey(`cal-ci-${newId}`) }
          );
          if (authRes?.bookings) onUpdateBookings(authRes.bookings);
          if (authRes?.checkins && onUpdateCheckins) onUpdateCheckins(authRes.checkins);
          if (authRes?.rooms) onUpdateRooms(authRes.rooms);
          publishAuthoritativeStatePatch({
            hotelId: rooms[0]?.hotelId,
            stateRevision: authRes.stateRevision,
            mergeMode: authRes.mergeMode || 'upsert',
            bookings: authRes.bookings,
            checkins: authRes.checkins,
            rooms: authRes.rooms,
            invoices: authRes.invoices,
            auditLogs: authRes.auditLogs,
          });
          if (createDirtyOverride && createDirtyReason.trim()) {
            onAddAuditLog?.(
              'Authorised Room Check-In Override',
              `${loggedInUser} (${currentRole}) authorised check-in to Dirty/Blocked Room ${targetRoomNumber} for ${newBooking.guestName}. Reason: ${createDirtyReason.trim()}`
            );
          }
          onAddAuditLog?.(
            'New Calendar Booking + Check-In',
            `${newBooking.guestName} (${newId}) -> Room ${targetRoomNumber}, ${checkInStr} to ${checkOutStr}.`
          );
          showToast(`${newBooking.guestName} checked in on Room ${targetRoomNumber}.`, 'success');
          setIsBookModalOpen(false);
          return;
        } catch (err: any) {
          showToast(err?.message || 'Check-in failed on server. Please retry.', 'error');
          return;
        }
      }

      onUpdateBookings([newBooking, ...bookings]);
      if (onUpdateCheckins) {
        onUpdateCheckins([newChk, ...checkins]);
      }
      onUpdateRooms(
        rooms.map((r) =>
          r.number === targetRoomNumber
            ? { ...r, status: 'Occupied', cleaningStatus: 'Clean' }
            : r
        )
      );
      if (createDirtyOverride && createDirtyReason.trim()) {
        onAddAuditLog?.(
          'Authorised Room Check-In Override',
          `${loggedInUser} (${currentRole}) authorised check-in to Dirty/Blocked Room ${targetRoomNumber} for ${newBooking.guestName}. Reason: ${createDirtyReason.trim()}`
        );
      }
    } else {
      onUpdateBookings([newBooking, ...bookings]);
      if (!isUnallocatedCreate && targetRoomNumber && checkInStr <= todayStr && checkOutStr > todayStr) {
        onUpdateRooms(
          rooms.map((r) =>
            r.number === targetRoomNumber && r.status === 'Available'
              ? { ...r, status: 'Reserved' }
              : r
          )
        );
      }
    }

    onAddAuditLog?.(
      isUnallocatedCreate ? 'Unallocated Booking Created' : checkNow ? 'Direct Calendar Check-In' : 'Calendar Reservation Created',
      `${newBooking.guestName} • ${isUnallocatedCreate ? `Unallocated (${targetRoomType})` : `Room ${targetRoomNumber}`} • ${checkInStr} → ${checkOutStr} (${nights}N)`
    );

    showToast(
      isUnallocatedCreate
        ? `Created unallocated ${targetRoomType} reservation (${newId}).`
        : checkNow
        ? `Checked in ${newBooking.guestName} to Room ${targetRoomNumber}!`
        : `Reserved Room ${targetRoomNumber} for ${newBooking.guestName} (${checkInStr} → ${checkOutStr}).`,
      'success'
    );
    setIsBookModalOpen(false);
  };

  // Drag & Drop Handlers (with Double-Booking Prevention & Confirmation Modal)

  return {
    ...model,
    handleSaveCalendarBooking,
  };
}
