import React from 'react';
import { Booking, RoomCategory, PaymentMethod, BookingStatus, Invoice, BookedRoom } from '@directstay/shared/types/pms';
import { getCurrentTimeStr } from '@directstay/shared/dates/stayTimeUtils';
import { triggerBookingEmail, isValidEmailAddress } from '../../../notifications/bookingEmailService';
import { buildInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { findLinkedCheckinForBooking } from '../../reservationHelpers';
import { getTodayDateStr } from '../utils/reservationDates';
import type { createReservationRoomActions } from '../utils/createReservationRoomActions';

export function createSaveReservation(model: ReturnType<typeof createReservationRoomActions>) {
  const {
    setFormError, guestName, mobile, isMultiRoomMode, multiRoomSelections, editingBooking,
    allowBackDatedCheckIn, checkInDate, checkOutDate, calNights, bookingPrice, advanceAmount,
    totalPayableWithGst, hasExtraBed, extraBedCount, isHybridAdvance, advanceSplitRows, paymentMethod,
    bookingDateInput, transactionId, selectedRoomNumber, rooms, isRoomAvailableForReservation, roomType,
    findAvailableRoomForDates, bookingStatus, email, aadhaarNumber, address, nationality, companyName,
    gstNumber, purposeOfVisit, checkInTime, checkOutTime, stayHours, earlyCheckInInfo, earlyCheckInFee,
    adults, children, maleCount, femaleCount, childCount, mealPlan, occupancyType, singleRate, doubleRate,
    extraBedRate, bookingSource, voucherNumber, notes, roomPrice, discount, singleModeExtraPaxPerNight,
    bookingGstMode, bookingGstRate, calculatedBookingGst, bookedServicesPayload, selectedAgentId,
    selectedAgentObj, commissionType, commissionValue, effectiveCommissionAmount, bookings,
    onUpdateCheckins, checkins, onUpdateInvoices, invoices, buildBookingStayBill, hotelSettings,
    onUpdateRooms, onAddAuditLog, customBookingId, onUpdateBookings, setSavedBooking,
    setShowWhatsAppModal, handleCloseForm,
  } = model;

  const handleCreateBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!guestName.trim() || !mobile.trim()) {
      setFormError('Guest Name and Mobile Number are required.');
      return;
    }

    if (isMultiRoomMode && multiRoomSelections.length === 0) {
      setFormError('Please select at least one room from the room picker.');
      return;
    }

    if (!editingBooking && !allowBackDatedCheckIn && checkInDate && checkInDate < getTodayDateStr()) {
      setFormError('Arrival date cannot be in the past for new advance bookings.');
      return;
    }

    if (checkOutDate && checkInDate && checkOutDate < checkInDate) {
      setFormError('Departure date cannot be before Arrival date.');
      return;
    }

    const nightsCount = calNights();
    if (checkOutDate && checkInDate && checkOutDate < checkInDate) {
      setFormError('Check-out date cannot occur before the scheduled Check-in date.');
      return;
    }

    if (bookingPrice <= 0) {
      setFormError('Booking amount must be greater than zero.');
      return;
    }

    if (advanceAmount < 0 || advanceAmount > totalPayableWithGst) {
      setFormError(`Advance amount must be between ₹0 and the total payable amount (₹${totalPayableWithGst.toLocaleString()}).`);
      return;
    }

    const resolvedBookedRooms: BookedRoom[] | undefined =
      isMultiRoomMode && multiRoomSelections.length > 0
        ? multiRoomSelections
        : undefined;
    const totalExtraBedsFromMulti = resolvedBookedRooms
      ? resolvedBookedRooms.reduce((s, r) => s + (r.hasExtraBed ? Math.max(1, Number(r.extraBedCount) || 1) : 0), 0)
      : hasExtraBed
      ? Math.max(1, Number(extraBedCount) || 1)
      : 0;

    let updatedBookings: Booking[];
    let finalBooking: Booking;

    const activeHybridSplits = isHybridAdvance
      ? advanceSplitRows.filter(r => (Number(r.amount) || 0) > 0)
      : [];
    if (isHybridAdvance && advanceAmount > 0 && activeHybridSplits.length < 2) {
      setFormError('Hybrid payment requires at least two payment methods with amounts greater than ₹0.');
      return;
    }
    if (advanceAmount > totalPayableWithGst + 0.5) {
      setFormError(`Advance received (₹${advanceAmount}) cannot exceed Total Payable (₹${totalPayableWithGst}).`);
      return;
    }

    const effectiveAdvPaymentMethod: PaymentMethod =
      isHybridAdvance && activeHybridSplits.length > 0
        ? activeHybridSplits[0].method
        : paymentMethod;
    const buildAdvancePaymentItems = (bkgId: string) => {
      const bDate = bookingDateInput || getTodayDateStr();
      if (isHybridAdvance && activeHybridSplits.length > 0) {
        return activeHybridSplits.map((sp, idx) => ({
          id: `pay-adv-${bkgId}-${idx + 1}`,
          bookingId: bkgId,
          amount: Number(sp.amount) || 0,
          paymentMethod: sp.method,
          paymentType: 'Advance Deposit',
          transactionId: sp.ref.trim() || `ADV-${bkgId}-${idx + 1}`,
          date: bDate,
          time: getCurrentTimeStr(),
          recordedBy: 'Front Desk',
          notes: `Advance Deposit (${sp.method})`,
        }));
      }
      if (advanceAmount > 0) {
        return [
          {
            id: `pay-adv-${bkgId}`,
            bookingId: bkgId,
            amount: advanceAmount,
            paymentMethod: effectiveAdvPaymentMethod,
            paymentType: 'Advance Deposit',
            transactionId: transactionId.trim() || `ADV-${bkgId}`,
            date: bDate,
            time: getCurrentTimeStr(),
            recordedBy: 'Front Desk',
            notes: 'Advance deposit',
          },
        ];
      }
      return [];
    };

    if (editingBooking) {
      let allocatedRoomNumber = resolvedBookedRooms
        ? resolvedBookedRooms.map(r => r.roomNumber).join(', ')
        : selectedRoomNumber || editingBooking.roomNumber;
      if (!resolvedBookedRooms && selectedRoomNumber) {
        const typedRoom = rooms.find(r => String(r.number).toLowerCase() === selectedRoomNumber.toLowerCase());
        if (!typedRoom) {
          setFormError(`Room "${selectedRoomNumber}" does not exist. Please type a valid room number or clear it.`);
          return;
        }
        allocatedRoomNumber = String(typedRoom.number);
        if (typedRoom.number !== editingBooking.roomNumber && !isRoomAvailableForReservation(typedRoom, checkInDate, checkOutDate, editingBooking.id)) {
          setFormError(`Room ${typedRoom.number} is already booked or occupied for ${checkInDate} to ${checkOutDate || 'Open Stay'}.`);
          return;
        }
      }
      const needsReallocation =
        !resolvedBookedRooms &&
        !selectedRoomNumber &&
        (editingBooking.roomType !== roomType ||
          editingBooking.checkInDate !== checkInDate ||
          editingBooking.checkOutDate !== checkOutDate);
      if (needsReallocation) {
        const suitableRoom = findAvailableRoomForDates(roomType, checkInDate, checkOutDate, editingBooking.id);
        if (!suitableRoom) {
          setFormError(`No ${roomType} rooms are available for ${checkInDate} to ${checkOutDate} due to existing reservations or occupancy.`);
          return;
        }
        allocatedRoomNumber = suitableRoom.number;
      }

      const prevRawSt = String(editingBooking.status || '').toLowerCase();
      const autoStatus: BookingStatus =
        editingBooking.status === 'Cancelled' || prevRawSt === 'cancelled'
          ? 'Cancelled'
          : prevRawSt === 'no-show' || prevRawSt === 'no show'
          ? 'No-Show'
          : editingBooking.isCompleted || prevRawSt === 'checked-out' || prevRawSt === 'checked out' || prevRawSt === 'checkedout'
          ? 'Checked-Out'
          : editingBooking.isCheckedIn || prevRawSt === 'checked in' || prevRawSt === 'checked-in'
          ? 'Checked-In'
          : bookingStatus === 'Draft'
          ? 'Draft'
          : advanceAmount > 0 || bookingStatus === 'Confirmed'
          ? 'Confirmed'
          : 'In Process';

      finalBooking = {
        ...editingBooking,
        guestName: guestName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        aadhaarNumber: aadhaarNumber.trim(),
        address: address.trim(),
        nationality: nationality.trim() || 'Indian',
        companyName: companyName.trim() || undefined,
        gstNumber: gstNumber.trim().toUpperCase() || undefined,
        purposeOfVisit: purposeOfVisit || undefined,
        checkInDate,
        checkOutDate: checkOutDate || '',
        checkInTime,
        checkOutTime: checkOutTime || '',
        isHourlyStay: Boolean(checkOutDate && checkInDate === checkOutDate),
        stayHours: (checkOutDate && checkInDate === checkOutDate && stayHours !== '') ? Number(stayHours) : undefined,
        isEarlyCheckIn: earlyCheckInInfo.isEarly,
        earlyCheckInHours: earlyCheckInInfo.hoursEarly,
        earlyCheckInCharge: earlyCheckInFee,
        isBackDated: checkInDate < getTodayDateStr(),
        actualLoggedAt: new Date().toISOString(),
        nights: nightsCount,
        adults: Number(adults) || 1,
        children: Number(children) || 0,
        maleCount: Number(maleCount) || 0,
        femaleCount: Number(femaleCount) || 0,
        childCount: Number(childCount) || 0,
        mealPlan,
        occupancyType,
        singleRate,
        doubleRate,
        hasExtraBed: totalExtraBedsFromMulti > 0,
        extraBedCount: totalExtraBedsFromMulti > 0 ? totalExtraBedsFromMulti : undefined,
        extraBedRate: hasExtraBed ? extraBedRate : resolvedBookedRooms?.[0]?.extraBedRate,
        roomType: resolvedBookedRooms ? (((resolvedBookedRooms[0] as any).roomType || resolvedBookedRooms[0].category || roomType) as RoomCategory) : roomType,
        roomNumber: allocatedRoomNumber,
        bookedRooms: resolvedBookedRooms,
        isGroupCheckIn: Boolean(resolvedBookedRooms && resolvedBookedRooms.length > 1),
        bookingSource,
        status: autoStatus,
        isCompleted: Boolean(editingBooking.isCompleted),
        advanceAmount,
        paymentMethod: effectiveAdvPaymentMethod,
        payments: buildAdvancePaymentItems(editingBooking.id),
        voucherNumber: voucherNumber.trim() || undefined,
        transactionId: transactionId.trim() || undefined,
        notes: notes.trim() || editingBooking.notes,
        bookingAmount: bookingPrice,
        roomSubtotal: !resolvedBookedRooms
          ? Math.max(0, Math.round(roomPrice * Math.max(1, nightsCount) * 100) / 100)
          : undefined,
        discountAmount:
          !resolvedBookedRooms && discount > 0
            ? Math.max(0, Math.round(discount * 100) / 100)
            : editingBooking.discountAmount,
        extraPersonChargeApplied: !resolvedBookedRooms
          ? singleModeExtraPaxPerNight * Math.max(1, nightsCount)
          : 0,
        gstRate: bookingGstMode === 'non_gst' ? 0 : bookingGstRate,
        gstAmount: calculatedBookingGst,
        isWithoutGst: bookingGstMode === 'non_gst' || bookingGstRate <= 0,
        gstInvoice: bookingGstMode !== 'non_gst' && bookingGstRate > 0,
        roomRateIncludesGst: bookingGstMode === 'including_gst',
        bookedServices: bookedServicesPayload,
        travelAgentId: selectedAgentId || undefined,
        travelAgentName: selectedAgentObj ? `${selectedAgentObj.name}${selectedAgentObj.agencyName ? ` (${selectedAgentObj.agencyName})` : ''}` : undefined,
        commissionType: selectedAgentId ? commissionType : undefined,
        commissionValue: selectedAgentId ? commissionValue : undefined,
        commissionAmount: selectedAgentId ? effectiveCommissionAmount : undefined,
        bookingDate: bookingDateInput || editingBooking.bookingDate,
        paymentStatus: advanceAmount >= totalPayableWithGst ? 'Fully Paid' : (advanceAmount > 0 ? 'Partially Paid' : 'Unpaid'),
      };
      delete (finalBooking as any).isStandaloneWalkin;

      const existsInBookings = bookings.some(b => b.id === editingBooking.id);
      updatedBookings = existsInBookings
        ? bookings.map(b => (b.id === editingBooking.id ? finalBooking : b))
        : [...bookings, finalBooking];

      if (onUpdateCheckins && checkins.length > 0) {
        const linkedCi = findLinkedCheckinForBooking(editingBooking, checkins);
        if (linkedCi) {
          onUpdateCheckins(
            checkins.map(ci =>
              ci.id === linkedCi.id
                ? {
                    ...ci,
                    guestName: finalBooking.guestName,
                    mobile: finalBooking.mobile,
                    emailAddress: finalBooking.email,
                    address: finalBooking.address,
                    companyName: finalBooking.companyName,
                    gstNumber: finalBooking.gstNumber,
                    checkInDate: finalBooking.checkInDate,
                    checkOutDate: finalBooking.checkOutDate,
                    roomNumber: allocatedRoomNumber,
                    bookedRooms: finalBooking.bookedRooms,
                    advanceAmount: finalBooking.advanceAmount,
                  }
                : ci
            )
          );
        }
      }

      if (onUpdateInvoices && invoices) {
        const existingInv = invoices.find(inv => inv.bookingId === editingBooking.id && !inv.isSeparateInvoice);
        if (existingInv) {
          // STRICT RULE: Never edit or flip GST / No-GST on an already-generated invoice.
          const lockedWithoutGst =
            existingInv.isWithoutGst === true ||
            (existingInv.gstRate !== undefined && Number(existingInv.gstRate) <= 0) ||
            (existingInv.gstRate === undefined && Number(existingInv.gst || 0) <= 0);
          const { stayBill: syncedStayBill, nightsCount: syncedNights } = buildBookingStayBill(
            finalBooking,
            !lockedWithoutGst
          );
          const syncedRoomNumbers =
            syncedStayBill.folio.roomNumbers.length > 0
              ? syncedStayBill.folio.roomNumbers
              : [allocatedRoomNumber || existingInv.roomNumber];
          const syncedInv = {
            ...existingInv,
            ...(buildInvoiceRecord({
              id: existingInv.id,
              invoiceNumber: existingInv.invoiceNumber,
              hotelId: existingInv.hotelId || hotelSettings?.id,
              bookingId: finalBooking.id,
              guestName: finalBooking.guestName,
              guestMobile: finalBooking.mobile,
              guestAddress: finalBooking.address,
              companyName: finalBooking.companyName,
              guestGstNumber: finalBooking.gstNumber,
              roomNumbers: syncedRoomNumbers,
              checkInDate,
              checkOutDate,
              nights: syncedNights,
              bill: syncedStayBill.bill,
              paymentMethod: finalBooking.paymentMethod,
              dateCreated: existingInv.dateCreated,
              invoiceStatus: existingInv.invoiceStatus || 'Generated',
              extra: {
                nationality: finalBooking.nationality,
                voucherNumber: finalBooking.voucherNumber,
                invoiceType: existingInv.invoiceType,
                notes: existingInv.notes,
              },
            }) as Invoice),
          };
          onUpdateInvoices(invoices.map(inv => inv.id === existingInv.id ? syncedInv : inv));
        }
      }

      // Update room reservation statuses ONLY when checkInDate === today (future bookings do NOT block today's rack)
      const prevRoomNums = String(editingBooking.roomNumber || '').split(',').map(s => s.trim()).filter(Boolean);
      const nextRoomNums = String(allocatedRoomNumber || '').split(',').map(s => s.trim()).filter(Boolean);
      const updatedRooms = rooms.map(r => {
        if (prevRoomNums.includes(r.number) && !nextRoomNums.includes(r.number) && r.status === 'Reserved') {
          return { ...r, status: 'Available' as const };
        }
        if (nextRoomNums.includes(r.number) && autoStatus !== 'Cancelled' && checkInDate === getTodayDateStr() && r.status === 'Available') {
          return { ...r, status: 'Reserved' as const };
        }
        if (nextRoomNums.includes(r.number) && (autoStatus === 'Cancelled' || checkInDate > getTodayDateStr()) && r.status === 'Reserved') {
          return { ...r, status: 'Available' as const };
        }
        return r;
      });
      onUpdateRooms(updatedRooms);

      if (onAddAuditLog) {
        const stayDatesLabel = checkOutDate ? `${checkInDate} to ${checkOutDate}` : `${checkInDate} (Open Stay)`;
        onAddAuditLog('Reservation Updated', `Updated reservation ${finalBooking.id} for ${finalBooking.guestName} (Room ${allocatedRoomNumber}, ${stayDatesLabel}).`);
      }
    } else {
      let allocatedRoomNumber = selectedRoomNumber;
      const stayDatesLabel = checkOutDate ? `${checkInDate} to ${checkOutDate}` : `${checkInDate} (Open Stay)`;
      if (resolvedBookedRooms && resolvedBookedRooms.length > 0) {
        for (const br of resolvedBookedRooms) {
          const chosenRoom = rooms.find(r => r.number === br.roomNumber);
          if (!chosenRoom || !isRoomAvailableForReservation(chosenRoom, checkInDate, checkOutDate)) {
            setFormError(`Room ${br.roomNumber} is already booked or occupied for ${stayDatesLabel}. Please deselect it.`);
            return;
          }
        }
        allocatedRoomNumber = resolvedBookedRooms.map(r => r.roomNumber).join(', ');
      } else if (allocatedRoomNumber) {
        const chosenRoom = rooms.find(r => String(r.number).toLowerCase() === String(allocatedRoomNumber).toLowerCase());
        if (!chosenRoom) {
          setFormError(`Room "${allocatedRoomNumber}" does not exist. Please type a valid room number or leave it blank for auto-allocation.`);
          return;
        }
        allocatedRoomNumber = String(chosenRoom.number);
        if (!isRoomAvailableForReservation(chosenRoom, checkInDate, checkOutDate)) {
          setFormError(`Room ${allocatedRoomNumber} is already booked or occupied for ${stayDatesLabel}. Please choose an available room.`);
          return;
        }
      } else {
        const suitableRoom = findAvailableRoomForDates(roomType, checkInDate, checkOutDate);
        if (!suitableRoom) {
          setFormError(`All ${roomType} rooms are already booked or occupied for ${stayDatesLabel}. Please select another room category or date range.`);
          return;
        }
        allocatedRoomNumber = suitableRoom.number;
      }

      const allIdPool = new Set([
        ...bookings.map(b => String(b.id || '')),
        ...(invoices || []).map(inv => String(inv.bookingId || ''))
      ]);
      const tsSuffix = Number(String(Date.now()).slice(-6));
      let candidateNum = Math.max(1001, tsSuffix);
      while (allIdPool.has(`GP-BKG-${candidateNum}`)) {
        candidateNum += 1;
      }
      const trimmedCustomId = customBookingId.trim();
      const newBkgId = trimmedCustomId && !allIdPool.has(trimmedCustomId) ? trimmedCustomId : `GP-BKG-${candidateNum}`;

      finalBooking = {
        id: newBkgId,
        guestName: guestName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        aadhaarNumber: aadhaarNumber.trim(),
        address: address.trim(),
        nationality: nationality.trim() || 'Indian',
        companyName: companyName.trim() || undefined,
        gstNumber: gstNumber.trim().toUpperCase() || undefined,
        purposeOfVisit: purposeOfVisit || undefined,
        checkInDate,
        checkOutDate: checkOutDate || '',
        checkInTime,
        checkOutTime: checkOutTime || '',
        isHourlyStay: Boolean(checkOutDate && checkInDate === checkOutDate),
        stayHours: (checkOutDate && checkInDate === checkOutDate && stayHours !== '') ? Number(stayHours) : undefined,
        isEarlyCheckIn: earlyCheckInInfo.isEarly,
        earlyCheckInHours: earlyCheckInInfo.hoursEarly,
        earlyCheckInCharge: earlyCheckInFee,
        isBackDated: checkInDate < getTodayDateStr(),
        actualLoggedAt: new Date().toISOString(),
        nights: nightsCount,
        adults: Number(adults) || 2,
        children: Number(children) || 0,
        maleCount: Number(maleCount) || 0,
        femaleCount: Number(femaleCount) || 0,
        childCount: Number(childCount) || 0,
        mealPlan,
        occupancyType,
        singleRate,
        doubleRate,
        hasExtraBed: totalExtraBedsFromMulti > 0,
        extraBedCount: totalExtraBedsFromMulti > 0 ? totalExtraBedsFromMulti : undefined,
        extraBedRate: hasExtraBed ? extraBedRate : resolvedBookedRooms?.[0]?.extraBedRate,
        roomNumber: allocatedRoomNumber,
        roomType: resolvedBookedRooms ? (((resolvedBookedRooms[0] as any).roomType || resolvedBookedRooms[0].category || roomType) as RoomCategory) : roomType,
        bookedRooms: resolvedBookedRooms,
        isGroupCheckIn: Boolean(resolvedBookedRooms && resolvedBookedRooms.length > 1),
        advanceAmount,
        paymentMethod: effectiveAdvPaymentMethod,
        payments: buildAdvancePaymentItems(newBkgId),
        voucherNumber: voucherNumber.trim() || undefined,
        transactionId: transactionId.trim() || undefined,
        bookingSource,
        status: advanceAmount > 0 ? 'Confirmed' : 'In Process',
        notes: notes.trim() || 'Advance Booking',
        isCheckedIn: false,
        bookingAmount: bookingPrice,
        roomSubtotal: !resolvedBookedRooms
          ? Math.max(0, Math.round(roomPrice * Math.max(1, nightsCount) * 100) / 100)
          : undefined,
        ...(!resolvedBookedRooms && discount > 0
          ? { discountAmount: Math.max(0, Math.round(discount * 100) / 100) }
          : {}),
        extraPersonChargeApplied: !resolvedBookedRooms
          ? singleModeExtraPaxPerNight * Math.max(1, nightsCount)
          : 0,
        gstRate: bookingGstMode === 'non_gst' ? 0 : bookingGstRate,
        gstAmount: calculatedBookingGst,
        isWithoutGst: bookingGstMode === 'non_gst' || bookingGstRate <= 0,
        gstInvoice: bookingGstMode !== 'non_gst' && bookingGstRate > 0,
        roomRateIncludesGst: bookingGstMode === 'including_gst',
        bookedServices: bookedServicesPayload,
        travelAgentId: selectedAgentId || undefined,
        travelAgentName: selectedAgentObj ? `${selectedAgentObj.name}${selectedAgentObj.agencyName ? ` (${selectedAgentObj.agencyName})` : ''}` : undefined,
        commissionType: selectedAgentId ? commissionType : undefined,
        commissionValue: selectedAgentId ? commissionValue : undefined,
        commissionAmount: selectedAgentId ? effectiveCommissionAmount : undefined,
        paymentStatus: advanceAmount >= totalPayableWithGst ? 'Fully Paid' : (advanceAmount > 0 ? 'Partially Paid' : 'Unpaid'),
        bookingDate: bookingDateInput || getTodayDateStr(),
      };

      updatedBookings = [...bookings, finalBooking];

      if (checkInDate === getTodayDateStr() && finalBooking.status !== 'Cancelled') {
        const allocatedNums = allocatedRoomNumber.split(',').map(s => s.trim()).filter(Boolean);
        const updatedRooms = rooms.map(r => allocatedNums.includes(r.number) && r.status === 'Available' ? { ...r, status: 'Reserved' as const } : r);
        onUpdateRooms(updatedRooms);
      }
      if (onAddAuditLog) {
        onAddAuditLog('Reservation Created', `Created reservation ${finalBooking.id} for ${finalBooking.guestName} (Room ${allocatedRoomNumber}, ${checkInDate} to ${checkOutDate}).`);
      }
    }

    onUpdateBookings(updatedBookings);

    if (isValidEmailAddress(finalBooking.email)) {
      void triggerBookingEmail(finalBooking, {
        hotelId: finalBooking.hotelId || hotelSettings?.id,
        hotelName: hotelSettings?.name || 'DirectStay Hotel',
        eventType: editingBooking ? 'booking_updated' : 'booking_confirmation',
      });
    }

    setSavedBooking(finalBooking);
    setShowWhatsAppModal(true);

    handleCloseForm();
  };

  return {
    ...model,
    handleCreateBooking,
  };
}
