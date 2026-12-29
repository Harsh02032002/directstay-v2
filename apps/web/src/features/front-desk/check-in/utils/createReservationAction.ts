import { saveGuestIdToProfile } from '../../../guests/guestIdProfile';
import { Booking, BookingStatus } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { getTodayDateStr, formatDdmmyyyy } from '../utils/checkInDates';
import type { useCheckInFormActions } from '../hooks/useCheckInFormActions';

export function createReservationAction(model: ReturnType<typeof useCheckInFormActions>) {
  const {
    isSubmittingAction, guestName, mobile, validateGuestIdsAndCorporateGstin, checkInMode, adults,
    isEditingExistingDates, allowBackDatedCheckIn, checkInDate, checkOutDate, groupRooms,
    selectedRoomNumber, isExtraBedAllowedForRoom, hasExtraBed, rooms, isRoomTrulyAvailable, isNcStay,
    isHybridCheckInPay, effectiveDeskReceivedNow, activeCheckInSplits, advanceAmount, finalAmount,
    settlementEnabled, settlementReason, setIsSubmittingAction, bookings, checkins, selectedBooking,
    activeSessionBookingId, activeSessionCategoryRef, bookingCategory, groupBookingId, setGroupBookingId,
    walkInPreviewBookingId, hotelSettings, address, addressLine2, pincode, paymentDate, paymentMethod,
    singlePaymentRef, roomType, roomRate, standardRate, children, secondaryGuests, extraBedCount,
    extraBedRate, tickedServices, serviceLineTotalOf, companyName, eventVenueName, specialRequestTags,
    specialRequestNotes, dob, emailAddress, nationality, idType, idNumber, groupName, checkInGstMode,
    gstPercent, gstNumber, arrivalTime, departureTime, stayNights, mealPlan, purposeOfVisit, comingFrom,
    goingTo, tourNo, voucherNumber, selectedAgentId, commissionType, commissionValue,
    computedAgentCommission, walkInBookingSource, bookingCategoryToDisplayType, effectiveRoomChargesTotal,
    totalEffectiveDiscount, singleExtraCalc, effectiveExtraBedTotal, applyExtraPersonCharge,
    extraPersonQty, effectiveExtraPaxRate, effectiveExtraPaxNights, effectiveExtraPersonChargesTotal,
    onUpdateBookings, setActiveSessionBookingId, isFutureAdvanceArrival, onAddAuditLog,
    customGuestsHotelId, city, state, country, idTypeLabel, idProofFileName, idProofFileData,
    idProofBackFileName, idProofBackFileData, setInlineBookingSuccess, setSelectedBooking, setIsNcStay,
    validateBanquetHall, banquetLines, finalizeBanquetHall,
  } = model;

  const handleCreateReservationAction = async (
    targetStatus: 'Confirmed' | 'Draft' | 'Waiting',
    actionLabelOverride?: string
  ) => {
    if (isSubmittingAction) return;
    if (!guestName.trim() || !mobile.trim()) {
      showToast('Guest Full Name and Mobile Number are required.', 'warning');
      return;
    }
    if (!validateGuestIdsAndCorporateGstin()) {
      return;
    }
    const hallErr = validateBanquetHall();
    if (hallErr) {
      showToast(hallErr, 'error');
      return;
    }
    if (checkInMode === 'single' && !(Number(adults) >= 1)) {
      showToast('Please enter the number of adults (at least 1).', 'warning');
      return;
    }

    const todayIst = getTodayDateStr();
    if (!isEditingExistingDates && !allowBackDatedCheckIn && checkInDate < todayIst) {
      showToast('Past arrival dates cannot be selected for new bookings.', 'error');
      return;
    }
    if (!checkOutDate || checkOutDate < checkInDate) {
      showToast('Departure date cannot be earlier than arrival date.', 'error');
      return;
    }

    const isMulti = checkInMode === 'group' && groupRooms.length > 0;
    const allocatedRoomNumbers = isMulti
      ? groupRooms.map(r => r.roomNumber).filter(Boolean)
      : selectedRoomNumber
      ? [selectedRoomNumber]
      : [];

    const bedBlockedRoom = isMulti
      ? groupRooms.find(g => g.hasExtraBed && !isExtraBedAllowedForRoom(g.roomNumber))?.roomNumber
      : hasExtraBed && allocatedRoomNumbers[0] && !isExtraBedAllowedForRoom(allocatedRoomNumbers[0])
      ? allocatedRoomNumbers[0]
      : '';
    if (bedBlockedRoom) {
      showToast(`Room ${bedBlockedRoom} does not allow an extra bed / mattress. Please untick it.`, 'error');
      return;
    }

    if (targetStatus === 'Confirmed' && allocatedRoomNumbers.length === 0) {
      showToast('Please select at least one available room for the reservation.', 'warning');
      return;
    }

    if (targetStatus === 'Confirmed') {
      for (const rNum of allocatedRoomNumbers) {
        const rmObj = rooms.find(r => r.number === rNum);
        if (!rmObj || !isRoomTrulyAvailable(rmObj, checkInDate, checkOutDate)) {
          showToast(
            `Room ${rNum} is not available for ${formatDdmmyyyy(checkInDate)} → ${formatDdmmyyyy(checkOutDate)}. Please choose another room or date range.`,
            'error'
          );
          return;
        }
      }
    }

    if (!isNcStay && isHybridCheckInPay && effectiveDeskReceivedNow > 0 && activeCheckInSplits.length < 2) {
      showToast('Hybrid payment requires at least two payment methods with amounts greater than ₹0.', 'error');
      return;
    }
    if (!isNcStay && advanceAmount + effectiveDeskReceivedNow > finalAmount + 0.5) {
      showToast('Total received payment cannot exceed the final payable amount.', 'error');
      return;
    }
    if (settlementEnabled && !settlementReason.trim()) {
      showToast('Please enter a reason for the negotiated settlement adjustment.', 'warning');
      return;
    }

    setIsSubmittingAction(true);
    try {
      const existingIds = new Set([...bookings, ...checkins].map(item => String(item.id || '')));
      let nextNum = Math.max(1001, Number(String(Date.now()).slice(-6)));
      while (existingIds.has(`GP-BKG-${nextNum}`)) nextNum += 1;
      // If the guest/staff switched booking type (e.g. Corporate -> Event) after already saving this session,
      // treat it as a separate booking (new ID) rather than overwriting the earlier one.
      const categoryChangedSinceSave =
        !selectedBooking &&
        Boolean(activeSessionBookingId) &&
        Boolean(activeSessionCategoryRef.current) &&
        activeSessionCategoryRef.current !== bookingCategory;
      let effectiveGroupBookingId = groupBookingId;
      if (categoryChangedSinceSave && isMulti) {
        let grpNum = Math.floor(1000 + Math.random() * 9000);
        while (existingIds.has(`GRP-BKG-${grpNum}`)) grpNum += 1;
        effectiveGroupBookingId = `GRP-BKG-${grpNum}`;
        setGroupBookingId(effectiveGroupBookingId);
      }
      const newResId =
        selectedBooking?.id ||
        (categoryChangedSinceSave ? '' : activeSessionBookingId) ||
        (isMulti
          ? effectiveGroupBookingId
          : !existingIds.has(walkInPreviewBookingId)
          ? walkInPreviewBookingId
          : `GP-BKG-${nextNum}`);

      const activeHotelId =
        selectedBooking?.hotelId ||
        rooms.find(r => r.number === allocatedRoomNumbers[0])?.hotelId ||
        hotelSettings?.id ||
        '';

      const combinedAddr = [address.trim(), addressLine2.trim(), pincode.trim() ? `PIN: ${pincode.trim()}` : '']
        .filter(Boolean)
        .join(', ');

      const payDateLocal = paymentDate || getTodayDateStr();
      const totalCollectedNow = isNcStay ? 0 : Math.round((advanceAmount + effectiveDeskReceivedNow) * 100) / 100;
      const reservationPayments: any[] = [];
      if (!isNcStay && isHybridCheckInPay && activeCheckInSplits.length > 0) {
        activeCheckInSplits.forEach((sp, idx) => {
          const amt = Number(sp.amount) || 0;
          if (amt <= 0) return;
          reservationPayments.push({
            id: `PAY-${newResId}-adv-${idx + 1}`,
            amount: amt,
            method: sp.method,
            paymentMethod: sp.method,
            paymentType: 'Advance Deposit',
            date: payDateLocal,
            dateTime: `${payDateLocal}T12:00:00`,
            referenceId: sp.ref || (sp as any).reference || undefined,
            notes: (sp.ref || (sp as any).reference)
              ? `Advance Hybrid (${sp.method}) • Ref: ${sp.ref || (sp as any).reference}`
              : `Advance Hybrid (${sp.method})`,
          });
        });
      } else if (totalCollectedNow > 0) {
        reservationPayments.push({
          id: `PAY-${newResId}-adv-1`,
          amount: totalCollectedNow,
          method: paymentMethod,
          paymentMethod,
          paymentType: 'Advance Deposit',
          date: payDateLocal,
          dateTime: `${payDateLocal}T12:00:00`,
          referenceId: singlePaymentRef || undefined,
          notes: singlePaymentRef ? `Advance Payment (${paymentMethod}) • Ref: ${singlePaymentRef}` : `Advance Payment (${paymentMethod})`,
        });
      }

      const resolvedMethodLabel =
        isHybridCheckInPay && activeCheckInSplits.length > 0
          ? activeCheckInSplits.map(sp => `${sp.method} ₹${sp.amount}`).join(' + ')
          : paymentMethod;

      const bookedRoomsPayload = isMulti
        ? groupRooms.map(gr => ({
            roomNumber: gr.roomNumber,
            category: gr.category as any,
            roomType: gr.category,
            rate: isNcStay ? 0 : gr.rate,
            originalRate: isNcStay ? 0 : (gr.originalRate || gr.rate),
            guestsCount: (Number(gr.adults) || 1) + (Number(gr.children) || 0),
            guestName: gr.assignedGuestName || guestName.trim(),
            guestMobile: gr.assignedGuestMobile || mobile.trim(),
            hasExtraBed: isNcStay ? false : gr.hasExtraBed,
            extraBedCount: isNcStay ? 0 : (gr.hasExtraBed ? gr.extraBedCount : 0),
            extraBedRate: isNcStay ? 0 : (gr.hasExtraBed ? gr.extraBedRate : 0),
          }))
        : allocatedRoomNumbers[0]
        ? [
            {
              roomNumber: allocatedRoomNumbers[0],
              category: (roomType || 'Standard') as any,
              roomType: roomType || 'Standard',
              rate: isNcStay ? 0 : roomRate,
              originalRate: isNcStay ? 0 : standardRate,
              guestsCount: (Number(adults) || 1) + (Number(children) || 0) + secondaryGuests.length,
              guestName: guestName.trim(),
              guestMobile: mobile.trim(),
              hasExtraBed: isNcStay ? false : hasExtraBed,
              extraBedCount: isNcStay ? 0 : (hasExtraBed ? extraBedCount : 0),
              extraBedRate: isNcStay ? 0 : (hasExtraBed ? extraBedRate : 0),
            },
          ]
        : undefined;

      const bookedServicesPayload = isNcStay
        ? []
        : tickedServices.map(s => ({
            serviceId: String(s.id),
            serviceName: String(s.serviceName || 'Hotel Service'),
            amount: serviceLineTotalOf(s),
            isChargeable: serviceLineTotalOf(s) > 0,
          })).concat(
            banquetLines.map((l: { serviceId: string; serviceName: string; amount: number }) => ({
              serviceId: l.serviceId,
              serviceName: l.serviceName,
              amount: l.amount,
              isChargeable: l.amount > 0,
            }))
          );

      const notesPieces = [
        isNcStay ? 'NC (No Charge / Complimentary Stay)' : '',
        bookingCategory === 'corporate' ? `Corporate Booking${companyName ? `: ${companyName}` : ''}` : '',
        bookingCategory === 'event' ? `Event / Banquet${eventVenueName ? `: ${eventVenueName}` : ''}` : '',
        specialRequestTags.length > 0 ? `Preferences: ${specialRequestTags.join(', ')}` : '',
        specialRequestNotes.trim() ? `Notes: ${specialRequestNotes.trim()}` : '',
      ].filter(Boolean);

      const newBookingRecord: Booking = {
        id: newResId,
        hotelId: activeHotelId,
        guestName: guestName.trim(),
        dob: dob || undefined,
        mobile: mobile.trim(),
        email: emailAddress.trim() || undefined,
        address: combinedAddr || undefined,
        nationality: nationality || 'Indian',
        aadhaarNumber: idType === 'Aadhaar' ? idNumber : undefined,
        passportNumber: idType === 'Passport' ? idNumber : undefined,
        companyName:
          companyName.trim() ||
          (bookingCategory === 'group' || bookingCategory === 'event' ? groupName.trim() : '') ||
          undefined,
        gstNumber: checkInGstMode === 'non_gst' || gstPercent <= 0 ? undefined : (gstNumber.trim().toUpperCase() || undefined),
        roomNumber: allocatedRoomNumbers.join(', '),
        roomType: (isMulti ? groupRooms[0]?.category : roomType) || 'Standard',
        checkInDate,
        checkOutDate,
        checkInTime: arrivalTime,
        checkOutTime: departureTime,
        nights: stayNights,
        adults: Number(adults) || 1,
        children: Number(children) || 0,
        mealPlan,
        purposeOfVisit: purposeOfVisit || 'Leisure',
        comingFrom: comingFrom.trim() || undefined,
        goingTo: goingTo.trim() || undefined,
        tourNo: tourNo.trim() || voucherNumber.trim() || undefined,
        voucherNumber: voucherNumber.trim() || tourNo.trim() || undefined,
        travelAgentId: selectedAgentId || undefined,
        commissionType: selectedAgentId ? commissionType : undefined,
        commissionValue: selectedAgentId ? commissionValue : undefined,
        commissionAmount: selectedAgentId ? computedAgentCommission : undefined,
        bookingDate: getTodayDateStr(),
        bookingSource:
          bookingCategory === 'corporate'
            ? 'Corporate'
            : walkInBookingSource || 'Direct',
        ...({
          bookingCategory,
          bookingType: bookingCategoryToDisplayType(bookingCategory),
          eventVenueName: bookingCategory === 'event' && eventVenueName.trim() ? eventVenueName.trim() : undefined,
        } as any),
        status: targetStatus as BookingStatus,
        isCheckedIn: false,
        isCompleted: false,
        roomSubtotal: effectiveRoomChargesTotal,
        bookingAmount: effectiveRoomChargesTotal,
        discount: isNcStay ? 0 : totalEffectiveDiscount,
        advanceAmount: totalCollectedNow,
        amountPaid: totalCollectedNow,
        dueAmount: isNcStay ? 0 : Math.max(0, Math.round((finalAmount - totalCollectedNow) * 100) / 100),
        totalAmount: finalAmount,
        gstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : gstPercent,
        isWithoutGst: isNcStay || checkInGstMode === 'non_gst',
        gstInvoice: !isNcStay && checkInGstMode !== 'non_gst',
        roomRateIncludesGst: !isNcStay && checkInGstMode === 'including_gst',
        ...(isNcStay ? { isNc: true } : { isNc: false }),
        paymentMethod: (isNcStay ? 'Cash' : resolvedMethodLabel) as any,
        paymentStatus:
          isNcStay
            ? 'Paid'
            : totalCollectedNow >= finalAmount && finalAmount > 0
            ? 'Paid'
            : totalCollectedNow > 0
            ? 'Partially Paid'
            : 'Unpaid',
        payments: reservationPayments,
        bookedRooms: bookedRoomsPayload,
        bookedServices: bookedServicesPayload.length > 0 ? bookedServicesPayload : undefined,
        hasExtraBed: !isMulti ? Boolean(hasExtraBed) : groupRooms.some(g => g.hasExtraBed),
        extraBedCount: !isMulti && hasExtraBed ? singleExtraCalc.extraBedQty : 0,
        extraBedRate: !isMulti && hasExtraBed ? singleExtraCalc.extraBedRate : 0,
        extraBedNights: !isMulti && hasExtraBed ? singleExtraCalc.extraBedNights : undefined,
        extraBedTotal: effectiveExtraBedTotal,
        hasExtraPerson: Boolean(applyExtraPersonCharge),
        extraPersonCount: applyExtraPersonCharge ? Math.max(1, Number(extraPersonQty) || 1) : 0,
        extraPersonRate: applyExtraPersonCharge ? effectiveExtraPaxRate : 0,
        extraPersonNights: applyExtraPersonCharge ? effectiveExtraPaxNights : undefined,
        extraPersonChargeApplied: effectiveExtraPersonChargesTotal,
        groupBookingId: isMulti ? newResId : undefined,
        groupName: (isMulti || bookingCategory === 'event' || bookingCategory === 'group') && groupName.trim() ? groupName.trim() : undefined,
        specialRequests: notesPieces.join(' | ') || undefined,
        createdAt: new Date().toISOString(),
      } as Booking;

      // Verify backend health before confirming inline success
      try {
        const res = await fetch('/api/health');
        if (!res.ok) {
          throw new Error(`Server returned HTTP ${res.status}`);
        }
      } catch (netErr: any) {
        showToast(
          `Backend server did not confirm the booking (${netErr?.message || 'connection failed'}). Please retry.`,
          'error'
        );
        return;
      }

      const nextBookings = bookings.some(b => b.id === newResId)
        ? bookings.map(b => (b.id === newResId ? newBookingRecord : b))
        : [newBookingRecord, ...bookings];
      onUpdateBookings(nextBookings);
      // Remember this booking ID for this form session so Draft -> Waitlist -> Confirm / Check-In
      // converts the SAME booking in-place instead of creating duplicate room bookings!
      setActiveSessionBookingId(newResId);
      activeSessionCategoryRef.current = bookingCategory;
      const hallNo = finalizeBanquetHall(newResId, guestName.trim(), mobile.trim());
      if (hallNo) showToast(`Banquet hall booked (${hallNo}). Hall rent and food are on this guest's room bill.`, 'success');

      const resolvedLabel =
        actionLabelOverride ||
        (targetStatus === 'Draft'
          ? 'Draft Saved'
          : targetStatus === 'Waiting'
          ? 'Added to Waitlist'
          : isFutureAdvanceArrival
          ? 'Advance Booking Confirmed'
          : 'Reservation Confirmed');

      onAddAuditLog(
        resolvedLabel,
        `${resolvedLabel} #${newResId} for ${guestName.trim()} (${allocatedRoomNumbers.join(', ') || 'Room TBD'}, ${formatDdmmyyyy(checkInDate)} → ${formatDdmmyyyy(checkOutDate)}, ₹${finalAmount}).`
      );

      // Save the guest's ID (type, number, front/back photos) into their Guest Profile for next time
      void saveGuestIdToProfile(customGuestsHotelId, {
        name: guestName,
        mobile,
        email: emailAddress,
        nationality,
        address,
        city,
        state,
        country,
        companyName,
        gstNumber,
        idType,
        idTypeLabel,
        idNumber,
        idProofFileName,
        idProofFileData,
        idProofBackFileName,
        idProofBackFileData,
      });

      setInlineBookingSuccess({
        id: newResId,
        actionLabel: resolvedLabel,
        guestName: guestName.trim(),
        roomsLabel: allocatedRoomNumbers.length > 0 ? allocatedRoomNumbers.join(', ') : 'Unassigned',
        checkInDate,
        checkOutDate,
        totalAmount: finalAmount,
        paidAmount: totalCollectedNow,
        status: targetStatus,
        bookingCategory,
      });

      showToast(
        `${resolvedLabel}: #${newResId} for ${guestName.trim()} (${formatDdmmyyyy(checkInDate)} → ${formatDdmmyyyy(checkOutDate)}).`,
        'success'
      );

      if (targetStatus === 'Confirmed') {
        setSelectedBooking(null);
        setIsNcStay(false);
      }
    } finally {
      setIsSubmittingAction(false);
    }
  };

  return {
    ...model,
    handleCreateReservationAction,
  };
}
