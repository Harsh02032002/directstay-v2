import React from 'react';
import { saveGuestIdToProfile } from '../../../guests/guestIdProfile';
import { Booking, GuestCheckIn, BookedRoom, SecondaryGuest, PaymentRecord, CFormData, WaterBottleRecord, AllocatedGuestService, ExtraCharge, Invoice, PaymentMethod, BookingSource, BookingStatus, InventoryProduct, InventoryStockMovement } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { evaluateAndBuildInvoice, normalizeInvoiceConditions } from '@directstay/shared/billing/invoiceConditions';
import { requestAtomicGrcNumber } from '@directstay/shared/billing/stayBilling';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import { sendCheckInWelcomeEmail } from '../../../notifications/pmsEmailDispatcher';
import { isValidEmailAddress } from '../../../notifications/bookingEmailService';
import { getTodayDateStr, getCurrentTimeStr, to24hTime, getIstNowParts } from '../utils/checkInDates';
import type { createReservationAction } from '../utils/createReservationAction';

export function createSaveCheckIn(model: ReturnType<typeof createReservationAction>) {
  const {
    isViewOnly, isSubmittingAction, editingCheckIn, isFutureAdvanceArrival, effectiveMode,
    handleCreateReservationAction, setIsSubmittingAction, guestName, mobile,
    validateGuestIdsAndCorporateGstin, checkInMode, adults, isEditingExistingDates, allowBackDatedCheckIn,
    checkInDate, checkOutDate, totalRequestedWaterBottles, waterBottleInventoryProduct, selectedBooking,
    activeSessionBookingId, bookings, isNcStay, isHybridCheckInPay, effectiveDeskReceivedNow,
    activeCheckInSplits, setWizardStep, advanceAmount, finalAmount, settlementEnabled, settlementReason,
    hasExtraBed, selectedRoomNumber, isExtraBedAllowedForRoom, groupRooms, rooms, checkins,
    isRoomOutOfOrderForCheckIn, isRoomDirtyForCheckIn, canAuthoriseHkOverride, hkOverrideApproved,
    hkOverrideReason, onAddAuditLog, loggedInUser, currentRole, getRoomOverlappingBooking, hotelSettings,
    walkInIdSeed, checkInIntentRef, groupBookingId, walkInPreviewBookingId, isCFormRequired, nationality,
    cFormGender, cFormDob, idType, idNumber, cFormPassportCountry, cFormPassportIssueDate,
    cFormPassportExpiryDate, cFormVisaNumber, cFormVisaType, cFormVisaIssueDate, cFormVisaExpiryDate,
    cFormVisaPlaceOfIssue, cFormArrivalDateInIndia, cFormPortOfArrival, cFormAddressInHomeCountry,
    cFormCityInHomeCountry, cFormCountryInHomeCountry, cFormPurposeOfVisit, cFormNextDestination,
    secondaryGuests, loadedPaymentIds, paymentMethod, paymentDate, loadedSinglePaymentMeta,
    singlePaymentRef, paymentNotes, roomType, roomRate, discountEnabled, manualDiscount,
    totalEffectiveDiscount, totalOccupants, extraGuestsCount, effectiveExtraPersonChargesTotal,
    extraBedCount, extraBedRate, effectiveExtraBedTotal, stayNights, loadedExtraChargeIds, tickedServices,
    serviceQtyMap, serviceAmountOf, serviceLineTotalOf, customAddonSingleTotal, customAddonLabel,
    customAddonQty, customAddonNotes, customExtraRows, otherCharges, chargeableWaterBottles,
    chargeableWaterTotal, effectiveChargeableWaterRate, selectedAgentObj, staff, address, addressLine2,
    pincode, composeFullAddress, city, state, country, selectedAgentId, walkInBookingSource, billSettings,
    dob, emailAddress, companyName, checkInGstMode, gstPercent, gstNumber, purposeOfVisit, comingFrom,
    goingTo, tourNo, voucherNumber, arrivalDateInIndia, durationOfStayInIndia, children, maleCount,
    femaleCount, childCount, mealPlan, commissionType, commissionValue, computedAgentCommission,
    idProofFileName, idProofFileData, idProofBackFileName, idProofBackFileData, idTypeLabel, arrivalTime,
    departureTime, stayHours, computedStayHours, earlyCheckInInfo, hasSavedEarlyCheckIn,
    applyEarlyCheckInCharge, earlyCheckInCharge, groupTotalGuests, groupRoomChargesPerNight,
    discountReason, applyExtraPersonCharge, extraPersonQty, effectiveExtraPaxRate,
    effectiveExtraPaxNights, effectiveRoomChargesTotal, gstTax, walkInBookingDate, walkInBookingStatus,
    bookingCategory, bookingCategoryToDisplayType, eventVenueName, groupName, singleExtraCalc,
    complimentaryWaterBottles, invoices, isSameDayStay, settlementTargetInput, onUpdateRooms,
    onUpdateBookings, onUpdateCheckins, waterBottles, posOrders, onUpdateInvoices,
    onUpdateInventoryProducts, inventoryProducts, onUpdateInventoryMovements, inventoryStockMovements,
    onUpdateWaterBottles, customGuestsHotelId, setActivePrintDocument, setInlineBookingSuccess,
    setSelectedBooking, setActiveSessionBookingId, activeSessionCategoryRef, setEditingCheckIn,
    validateBanquetHall, banquetLines, finalizeBanquetHall,
    setIsViewOnly, setIsNcStay, setLoadedExtraChargeIds, setLoadedPaymentIds, setLoadedSinglePaymentMeta,
    setCustomExtraRows, setApplyEarlyCheckInCharge, setEarlyCheckInCustomRate, setSinglePaymentRef,
    onClearInitialEditCheckIn, setChargeableWaterBottles, setComplimentaryWaterBottles,
    availableWaterStock, setShowQuickAddWaterStock, waterRateManuallyEditedRef, setWalkInIdSeed,
    setGuestName, setMobile, setEmailAddress, setAddress, setCity, setState, setCountry, setNationality,
    setCompanyName, setGstNumber, setIdProofFileName, setIdProofFileData, setIdProofBackFileName,
    setIdProofBackFileData, setIdTypeLabel, setIdType, setIdNumber, setSecondaryGuests,
    setSelectedRoomNumber, setApplyExtraPersonCharge, setManualExtraPaxCount, setAdults, setChildren,
    setSelectedServiceIds, setOtherCharges, setAdvanceAmount, setPaidAmount, setManualDiscount,
    setDiscountEnabled, setDiscountInputValue, setSettlementEnabled, setSettlementAdjustmentInput,
    setSettlementTargetInput, setSettlementReason, setIsHybridCheckInPay, setCheckInSplitRows,
    setHasExtraBed, setExtraBedCount, setExtraBedRate, setExtraBedNightsOverride, setExtraPersonQty,
    setExtraPersonRateOverride, setExtraPersonNightsOverride, setIsCFormRequired, setGroupRooms,
    setGroupName, setGroupBookingId, setDob, setComingFrom, setGoingTo, setTourNo, setArrivalDateInIndia,
    setDurationOfStayInIndia, setMaleCount, setFemaleCount, setChildCount, setMealPlan, setVoucherNumber,
    setSelectedAgentId, setCommissionType, setCommissionValue, setGuestSignatureData,
    setReceptionistSignatureData, setWalkInReservationLookup, paymentDateManualRef,
    walkInBookingDateManualRef, setPaymentDate, setWalkInBookingDate, setPrimaryGender, setServiceQtyMap,
    setCustomAddonLabel, setCustomAddonQty, setCustomAddonRate, setCustomAddonNotes, setServicePriceMap,
    userCountTouchedRef, extraChargeTouchedRef, setDiscountReason, setWalkInBookingSource,
    setWalkInBookingStatus,
  } = model;

  const handleSaveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewOnly || isSubmittingAction) return;
    // If new booking has a future arrival date, save as Confirmed Advance Booking (never occupy room early!)
    if (!editingCheckIn && isFutureAdvanceArrival && effectiveMode !== 'walkin') {
      await handleCreateReservationAction('Confirmed', 'Advance Booking Confirmed');
      return;
    }

    setIsSubmittingAction(true);
    try {

    if (!guestName.trim() || !mobile.trim()) {
      showToast('Missing primary guest attributes: Guest Name and Mobile are required.', 'warning');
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

    if (effectiveMode !== 'walkin' && checkInMode === 'single' && !(Number(adults) >= 1)) {
      showToast('Please enter the number of adults (at least 1).', 'warning');
      return;
    }
    const todayIst = getTodayDateStr();
    if (!isEditingExistingDates && !allowBackDatedCheckIn && checkInDate < todayIst) {
      showToast('Past arrival dates cannot be selected for new check-ins.', 'error');
      return;
    }
    if (!checkOutDate || checkOutDate < checkInDate) {
      showToast('Departure date cannot be earlier than arrival date.', 'error');
      return;
    }

    if (!editingCheckIn && totalRequestedWaterBottles > 0) {
      const availWater = Number(waterBottleInventoryProduct?.currentStock ?? 0);
      if (availWater < totalRequestedWaterBottles) {
        showToast(
          availWater <= 0
            ? 'Water Bottle stock in Inventory is 0. Use "+ Add Water Stock to Inventory" in the Water Bottles section, or set bottles to 0.'
            : `Insufficient Water Bottle stock in Inventory (Available: ${availWater}, Requested: ${totalRequestedWaterBottles}). Use "+ Add Water Stock" or reduce bottle quantity.`,
          'error'
        );
        return;
      }
    }

    // 1. Validate Advance Reservation Status (Prevent Cancelled reservations)
    const activeLinkedBooking =
      selectedBooking ||
      (activeSessionBookingId ? bookings.find(b => b.id === activeSessionBookingId) || null : null);
    if (activeLinkedBooking && !editingCheckIn) {
      const currentBookingInState = bookings.find(b => b.id === activeLinkedBooking.id) || activeLinkedBooking;
      const rawSt = String(currentBookingInState.status || '').toLowerCase();
      if (currentBookingInState.status === 'Cancelled' || rawSt === 'cancelled') {
        showToast(`Check-In Blocked: Reservation #${currentBookingInState.id} has been Cancelled and cannot be checked in.`, 'error');
        return;
      }
    }

    // Validate Hybrid / Split Payment if enabled
    if (!isNcStay && isHybridCheckInPay && effectiveDeskReceivedNow > 0 && activeCheckInSplits.length < 2) {
      showToast('Hybrid payment requires at least two payment methods with amounts greater than ₹0.', 'error');
      setWizardStep(4);
      return;
    }
    if (!isNcStay && advanceAmount + effectiveDeskReceivedNow > finalAmount + 0.5) {
      showToast('Total received payment cannot exceed the final payable settlement amount.', 'error');
      setWizardStep(4);
      return;
    }
    if (!isNcStay && settlementEnabled && !settlementReason.trim()) {
      showToast('Please enter Manager Approval / Reason for the negotiated settlement adjustment.', 'warning');
      setWizardStep(4);
      return;
    }

    {
      const badExtraBedRoom =
        checkInMode === 'single'
          ? hasExtraBed && selectedRoomNumber && !isExtraBedAllowedForRoom(selectedRoomNumber)
            ? selectedRoomNumber
            : ''
          : groupRooms.find(g => g.hasExtraBed && !isExtraBedAllowedForRoom(g.roomNumber))?.roomNumber || '';
      if (badExtraBedRoom) {
        showToast(`Room ${badExtraBedRoom} does not allow an extra bed / mattress. Please untick it.`, 'error');
        return;
      }
    }
    if (checkInMode === 'single' && !selectedRoomNumber) {
      showToast('Please select a room allocation.', 'warning');
      return;
    }

    if (checkInMode === 'group' && groupRooms.length === 0) {
      showToast('Group Check-in requires at least one room added to the group allocation.', 'warning');
      return;
    }

    // 2. Walk-In guests are fresh arrivals — never auto-link them to an advance reservation.
    //    Only an explicitly selected advance booking OR a Draft/Waitlist booking created in this exact form session is converted in-place.
    const effectiveBooking: Booking | null = editingCheckIn
      ? (bookings.find(b => b.id === editingCheckIn.id || (editingCheckIn.bookingId && b.id === editingCheckIn.bookingId) || (b.roomNumber === editingCheckIn.roomNumber && b.guestName === editingCheckIn.guestName && !b.isCompleted)) || null)
      : (selectedBooking || (activeSessionBookingId ? bookings.find(b => b.id === activeSessionBookingId) || null : null));

    const prevEditingRooms: string[] = editingCheckIn
      ? [
          editingCheckIn.roomNumber,
          ...(editingCheckIn.bookedRooms || []).map(br => br.roomNumber)
        ].filter(Boolean)
      : [];

    // 3. Validate Room Availability, Readiness, and Active Occupancy for all allocated rooms
    const allocatedRoomNumbers = checkInMode === 'single' ? [selectedRoomNumber] : groupRooms.map(r => r.roomNumber);
    for (const rNum of allocatedRoomNumbers) {
      const roomObj = rooms.find(r => r.number === rNum);
      if (!roomObj) {
        showToast(`Room ${rNum} does not exist in room inventory.`, 'error');
        return;
      }
      const activeOccupant = checkins.find(
        c =>
          !c.checkedOutDateTime &&
          c.id !== (effectiveBooking?.id || '') &&
          c.id !== (editingCheckIn?.id || '') &&
          (c.roomNumber === rNum || (c.bookedRooms || []).some(br => br.roomNumber === rNum))
      );
      if (
        activeOccupant ||
        (roomObj.status === 'Occupied' &&
          effectiveBooking?.roomNumber !== rNum &&
          !prevEditingRooms.includes(rNum))
      ) {
        showToast(
          `Room ${rNum} is currently Occupied${activeOccupant ? ` by ${activeOccupant.guestName}` : ''}. Please select an available room.`,
          'error'
        );
        return;
      }
      if (
        !prevEditingRooms.includes(rNum) &&
        (isRoomOutOfOrderForCheckIn(roomObj) || isRoomDirtyForCheckIn(roomObj))
      ) {
        const stateLabel = isRoomOutOfOrderForCheckIn(roomObj)
          ? roomObj.status
          : roomObj.cleaningStatus || 'Dirty';
        if (!canAuthoriseHkOverride) {
          showToast(
            `Check-In Blocked: Room ${rNum} is currently marked "${stateLabel}" in Housekeeping. Please clean/inspect the room first or request a Manager/Admin override.`,
            'error'
          );
          return;
        }
        if (!hkOverrideApproved || !hkOverrideReason.trim()) {
          showToast(
            `Authorised Override Required: Room ${rNum} is marked "${stateLabel}". Confirm the override checkbox and enter an override reason before checking in.`,
            'warning'
          );
          return;
        }
        onAddAuditLog(
          'Authorised Room Check-In Override',
          `${loggedInUser || currentRole} authorised check-in to Room ${rNum} (${stateLabel}). Reason: ${hkOverrideReason.trim()}`
        );
      }
      const conflictingAdvBooking = getRoomOverlappingBooking(rNum, checkInDate, checkOutDate);
      if (
        conflictingAdvBooking &&
        effectiveBooking?.id !== conflictingAdvBooking.id &&
        editingCheckIn?.id !== conflictingAdvBooking.id
      ) {
        const isConfContinuing =
          Boolean((conflictingAdvBooking as any).isOpenStay) ||
          !String(conflictingAdvBooking.checkOutDate || '').trim();
        showToast(
          `Room ${rNum} already has ${
            isConfContinuing ? 'a Continuing / Open-Stay booking' : 'an overlapping reservation'
          } for ${conflictingAdvBooking.guestName} (${conflictingAdvBooking.checkInDate} → ${
            isConfContinuing ? 'Continuing Stay' : conflictingAdvBooking.checkOutDate
          }). Please select another room or edit that reservation.`,
          'error'
        );
        return;
      }
    }

    const existingIds = new Set([...bookings, ...checkins].map(item => String(item.id || '')));
    const tsSuffix = Number(String(Date.now()).slice(-6));
    let nextCheckInNum = Math.max(1001, tsSuffix);
    while (existingIds.has(`GP-BKG-${nextCheckInNum}`)) {
      nextCheckInNum += 1;
    }

    const checkInIntentScope = JSON.stringify([
      editingCheckIn?.hotelId || effectiveBooking?.hotelId || hotelSettings?.id,
      editingCheckIn?.id, effectiveBooking?.id, checkInMode, walkInIdSeed,
    ]);
    const previousIntent = checkInIntentRef.current?.scope === checkInIntentScope ? checkInIntentRef.current : null;
    const candidateCheckInId = editingCheckIn
      ? editingCheckIn.id
      : effectiveBooking
      ? effectiveBooking.id
      : checkInMode === 'group'
      ? groupBookingId
      : !existingIds.has(walkInPreviewBookingId)
      ? walkInPreviewBookingId
      : `GP-BKG-${nextCheckInNum}`;

    const resolvedCheckInId = previousIntent?.checkInId || candidateCheckInId;

    // Build C-Form object if required or foreign nationality
    let cFormDataObj: CFormData | undefined = editingCheckIn?.cFormData;
    if (isCFormRequired || (nationality && nationality.toLowerCase() !== 'indian' && nationality.toLowerCase() !== 'india')) {
      cFormDataObj = {
        id: editingCheckIn?.cFormData?.id || `CFORM-${Date.now()}`,
        checkInId: resolvedCheckInId,
        guestName,
        gender: cFormGender,
        dob: cFormDob,
        nationality,
        passportNumber: idType === 'Passport' ? idNumber : (cFormPassportCountry ? (idNumber || 'PASS-SPECIFIED') : ''),
        passportCountry: cFormPassportCountry || nationality,
        passportIssueDate: cFormPassportIssueDate,
        passportExpiryDate: cFormPassportExpiryDate,
        visaNumber: cFormVisaNumber || 'VISA-PORT-ARRIVAL',
        visaType: cFormVisaType,
        visaIssueDate: cFormVisaIssueDate,
        visaExpiryDate: cFormVisaExpiryDate,
        visaPlaceOfIssue: cFormVisaPlaceOfIssue,
        arrivalDateInIndia: cFormArrivalDateInIndia,
        portOfArrivalInIndia: cFormPortOfArrival,
        addressInHomeCountry: `${cFormAddressInHomeCountry}, ${cFormCityInHomeCountry}, ${cFormCountryInHomeCountry}`,
        cityInHomeCountry: cFormCityInHomeCountry,
        countryInHomeCountry: cFormCountryInHomeCountry,
        purposeOfVisit: cFormPurposeOfVisit,
        nextDestination: cFormNextDestination,
        cFormNumber: editingCheckIn?.cFormData?.cFormNumber || `BOI-${Math.floor(100000 + Math.random() * 900000)}`,
        status: editingCheckIn?.cFormData?.status || 'Generated',
        generatedAt: editingCheckIn?.cFormData?.generatedAt || new Date().toISOString()
      };
    }

    // Convert secondary guests with backwards compatible tracking 
    const finalSecondaryGuests: SecondaryGuest[] = secondaryGuests
      .filter(sg => sg.fullName.trim().length > 0)
      .map(sg => ({
        fullName: sg.fullName.trim(),
        nationality: sg.nationality || 'Indian',
        idType: sg.idType || 'Aadhaar',
        idNumber: sg.idNumber || '',
        aadhaarNumber: sg.idType === 'Aadhaar' ? sg.idNumber : '',
        passportNumber: sg.idType === 'Passport' ? sg.idNumber : '',
        mobile: sg.mobile || '',
        age: sg.age,
        gender: sg.gender,
        address: ''
      }));

    const loadedPaymentIdSet = new Set(loadedPaymentIds);
    const preservedInStayPayments: PaymentRecord[] = (editingCheckIn?.payments || []).filter(
      p =>
        p &&
        !loadedPaymentIdSet.has(String(p.id || '')) &&
        !String(p.id || '').endsWith('-adv') &&
        !String(p.id || '').includes(`PAY-${resolvedCheckInId}-adv`) &&
        !String(p.id || '').includes(`PAY-${resolvedCheckInId}-checkin`)
    );
    const preservedInStayPaidSum = preservedInStayPayments
      .filter(p => p.paymentType !== 'Advance Deposit')
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);

    const initialPayments: PaymentRecord[] = [];
    const existingAdvSplitList: any[] = Array.isArray((effectiveBooking as any)?.payments)
      ? (effectiveBooking as any).payments.filter((p: any) => Number(p?.amount) > 0)
      : [];
    const existingAdvSplitSum = existingAdvSplitList.reduce((s, p) => s + (Number(p.amount) || 0), 0);

    if (advanceAmount > 0) {
      if (existingAdvSplitList.length > 1 && Math.abs(existingAdvSplitSum - advanceAmount) < 1) {
        existingAdvSplitList.forEach((p, idx) => {
          initialPayments.push({
            id: `PAY-${resolvedCheckInId}-adv-${idx + 1}`,
            amount: Number(p.amount) || 0,
            paymentMethod: (p.paymentMethod || effectiveBooking?.paymentMethod || paymentMethod) as any,
            paymentType: 'Advance Deposit',
            dateTime: p.date ? `${p.date}T00:00:00.000Z` : `${getTodayDateStr()}T00:00:00.000Z`,
            date: p.date || effectiveBooking?.bookingDate || getTodayDateStr(),
            notes: p.notes || `Advance carried forward (${p.paymentMethod})`,
          });
        });
      } else {
        initialPayments.push({
          id: `PAY-${resolvedCheckInId}-adv`,
          amount: advanceAmount,
          paymentMethod: (effectiveBooking?.paymentMethod || paymentMethod) as any,
          paymentType: 'Advance Deposit',
          dateTime: effectiveBooking?.bookingDate
            ? `${effectiveBooking.bookingDate}T00:00:00.000Z`
            : `${getTodayDateStr()}T00:00:00.000Z`,
          date: effectiveBooking?.bookingDate || getTodayDateStr(),
          notes: effectiveBooking
            ? `Advance carried forward from reservation ${effectiveBooking.id}`
            : 'Advance deposit during check-in',
        });
      }
    }

    const payDateLocal = paymentDate || getTodayDateStr();
    if (isHybridCheckInPay && activeCheckInSplits.length > 0) {
      activeCheckInSplits.forEach((sp, idx) => {
        const spDate = sp.sourceDate || payDateLocal;
        const spRef = (sp.ref || sp.reference || '').trim();
        initialPayments.push({
          id: sp.sourcePaymentId || `PAY-${resolvedCheckInId}-checkin-sp-${idx + 1}`,
          amount: Number(sp.amount) || 0,
          paymentMethod: sp.method as any,
          paymentType: sp.sourcePaymentType || 'Partial Payment',
          dateTime: sp.sourceDateTime || `${spDate}T12:00:00`,
          date: spDate,
          referenceNo: spRef || undefined,
          notes:
            sp.sourceNotes ||
            `Check-in Hybrid Payment (${sp.method}${spRef ? ` • Ref: ${spRef}` : ''})`,
        });
      });
    } else if (effectiveDeskReceivedNow > 0) {
      const singleDate = (editingCheckIn && loadedSinglePaymentMeta?.date) || payDateLocal;
      initialPayments.push({
        id: (editingCheckIn && loadedSinglePaymentMeta?.id) || `PAY-${resolvedCheckInId}-checkin`,
        amount: effectiveDeskReceivedNow,
        paymentMethod: paymentMethod as any,
        paymentType: (editingCheckIn && loadedSinglePaymentMeta?.paymentType) || 'Partial Payment',
        dateTime: (editingCheckIn && loadedSinglePaymentMeta?.dateTime) || `${singleDate}T12:00:00`,
        date: singleDate,
        referenceNo: singlePaymentRef.trim() || undefined,
        notes:
          paymentNotes.trim() ||
          (singlePaymentRef.trim()
            ? `Check-in payment received (Ref: ${singlePaymentRef.trim()})`
            : (editingCheckIn && loadedSinglePaymentMeta?.notes) || 'Check-in payment received at desk'),
      });
    }
    initialPayments.push(...preservedInStayPayments);

    const effectivePendingBalance = Math.max(
      0,
      Math.round((finalAmount - advanceAmount - effectiveDeskReceivedNow - preservedInStayPaidSum) * 100) / 100
    );
    const resolvedSummaryPaymentMethod: any =
      isHybridCheckInPay && activeCheckInSplits.length > 0
        ? activeCheckInSplits.map(sp => `${sp.method} ₹${sp.amount}`).join(' + ')
        : paymentMethod;
    const cashDeskNow = isHybridCheckInPay
      ? activeCheckInSplits
          .filter(sp => sp.method === 'Cash')
          .reduce((s, sp) => s + (Number(sp.amount) || 0), 0)
      : paymentMethod === 'Cash'
      ? effectiveDeskReceivedNow
      : 0;
    const onlineDeskNow = Math.max(0, effectiveDeskReceivedNow - cashDeskNow);

    // Construct booked rooms list with agreed negotiated rate directly as originalRate
    const finalBookedRooms: BookedRoom[] = checkInMode === 'single'
      ? [
          {
            roomNumber: selectedRoomNumber,
            category: roomType as any,
            rate: isNcStay ? 0 : roomRate,
            originalRate: isNcStay ? 0 : roomRate,
            discountAmountOfRoom: isNcStay ? 0 : ((discountEnabled || manualDiscount > 0) ? totalEffectiveDiscount : 0),
            guestsCount: totalOccupants,
            extraGuestsCount: isNcStay ? 0 : extraGuestsCount,
            extraPersonChargeApplied: effectiveExtraPersonChargesTotal,
            totalRoomAmount: finalAmount,
            hasExtraBed: !isNcStay && hasExtraBed,
            extraBedCount: isNcStay ? 0 : extraBedCount,
            extraBedRate: isNcStay ? 0 : extraBedRate,
            extraBedTotal: effectiveExtraBedTotal
          }
        ]
      : groupRooms.map(gr => ({
          roomNumber: gr.roomNumber,
          category: gr.category as any,
          rate: isNcStay ? 0 : gr.rate,
          originalRate: isNcStay ? 0 : gr.rate,
          discountAmountOfRoom: 0,
          guestsCount: gr.adults + gr.children,
          extraGuestsCount: isNcStay ? 0 : Math.max(0, (gr.adults + gr.children) - 2),
          extraPersonChargeApplied: 0,
          totalRoomAmount: isNcStay ? 0 : ((gr.rate + (gr.hasExtraBed ? gr.extraBedCount * gr.extraBedRate : 0)) * stayNights),
          hasExtraBed: !isNcStay && gr.hasExtraBed,
          extraBedCount: isNcStay ? 0 : gr.extraBedCount,
          extraBedRate: isNcStay ? 0 : gr.extraBedRate,
          extraBedTotal: isNcStay ? 0 : (gr.hasExtraBed ? gr.extraBedCount * gr.extraBedRate * stayNights : 0),
          guestName: gr.assignedGuestName || guestName,
          guestMobile: gr.assignedGuestMobile || mobile
        }));

    const primaryRoom = checkInMode === 'single' ? selectedRoomNumber : (groupRooms[0]?.roomNumber || '101');

    // Optional hotel services ticked by the admin at check-in (added to the bill only when ticked)
    const nowIsoSrv = new Date().toISOString();
    const isFormService = (id?: string) => String(id || '').startsWith('ALLOC-CHK-');
    const isFormAux = (id?: string) => String(id || '').startsWith('AUX-CHK-') || String(id || '').startsWith('ADDON-CHK-');
    const loadedExtraIdSetForSave = new Set(loadedExtraChargeIds);
    const preservedExtraCharges: ExtraCharge[] = (editingCheckIn?.extraCharges || []).filter(
      ec => !isFormService(ec.id) && !isFormAux(ec.id) && !loadedExtraIdSetForSave.has(String(ec.id || ''))
    );
    // Carry forward any pre-arrival folio / POS charges stored on selectedBooking.otherServices so they stay on the live GuestCheckIn folio
    const bookingOtherServicesList: any[] = Array.isArray((effectiveBooking as any)?.otherServices)
      ? (effectiveBooking as any).otherServices
      : [];
    bookingOtherServicesList.forEach(sv => {
      if (!sv || sv.isPaid === true) return;
      const svId = String(sv.id || sv.orderNumber || '').trim();
      if (!svId) return;
      const alreadyInExtra = preservedExtraCharges.some(
        ec => ec.id === svId || ec.sourceId === svId
      );
      if (!alreadyInExtra && Number(sv.amount) > 0) {
        const svTypeLower = String(sv.serviceType || sv.description || '').toLowerCase();
        const resolvedCat: ExtraCharge['category'] = svTypeLower.includes('food') || svTypeLower.includes('room service') || svId.startsWith('pos-')
          ? 'Food'
          : svTypeLower.includes('laundry')
          ? 'Laundry'
          : 'Other';
        preservedExtraCharges.push({
          id: svId,
          category: resolvedCat,
          description: String(sv.description || sv.itemsSummary || sv.serviceType || 'Room Service'),
          amount: Number(sv.amount) + (Number(sv.taxAmount) || 0),
          taxAmount: Number(sv.taxAmount) || 0,
          dateTime: String(sv.dateTime || nowIsoSrv),
          sourceType: resolvedCat === 'Food' ? 'pos_order' : undefined,
          sourceId: svId,
        } as any);
      }
    });
    const preservedAllocatedServices: AllocatedGuestService[] = (editingCheckIn?.allocatedServices || []).filter(s => !isFormService(s.id));
    const stayServiceAllocations: AllocatedGuestService[] = tickedServices.map(s => {
      const qty = Math.max(1, Number(serviceQtyMap[String(s.id)] ?? 1) || 1);
      return {
        id: `ALLOC-CHK-${s.id}`,
        serviceId: String(s.id),
        serviceName: qty > 1 ? `${String(s.serviceName || 'Service')} × ${qty}` : String(s.serviceName || 'Service'),
        configuredAmount: serviceAmountOf(s),
        chargedAmount: serviceLineTotalOf(s),
        isChargeable: true,
        roomNumber: primaryRoom,
        checkInId: resolvedCheckInId,
        guestName,
        allocatedBy: loggedInUser || 'Reception Desk',
        dateTime: nowIsoSrv
      };
    });
    const stayServiceExtraCharges: ExtraCharge[] = stayServiceAllocations
      .filter(a => a.chargedAmount > 0)
      .map(a => ({
        id: a.id,
        category: 'Other' as const,
        description: `${a.serviceName} (Room ${primaryRoom})`,
        amount: a.chargedAmount,
        dateTime: nowIsoSrv,
        sourceType: 'guest_service' as const,
        sourceId: a.id
      }));
    if (customAddonSingleTotal > 0) {
      stayServiceExtraCharges.push({
        id: `ADDON-CHK-${resolvedCheckInId}`,
        category: 'Other' as const,
        description: `${customAddonLabel.trim()} × ${Math.max(1, Number(customAddonQty) || 1)}${customAddonNotes.trim() ? ` (${customAddonNotes.trim()})` : ''}`,
        amount: customAddonSingleTotal,
        dateTime: nowIsoSrv,
      });
    }
    customExtraRows
      .filter(r => String(r.label || '').trim() && (Number(r.qty) || 0) > 0 && (Number(r.rate) || 0) > 0)
      .forEach(r => {
        const qty = Math.max(1, Number(r.qty) || 1);
        const amt = Math.round(qty * (Number(r.rate) || 0) * 100) / 100;
        stayServiceExtraCharges.push({
          id: r.sourceExtraId || `ci-cx-${r.id}-${resolvedCheckInId}`,
          category: r.sourceCategory || ('Other' as const),
          description: `${String(r.label).trim()} × ${qty}`,
          amount: amt,
          dateTime: r.sourceDateTime || nowIsoSrv,
        });
      });
    // Banquet hall rent / food booked in this form (or kept from the reservation): billed on the stay.
    if (!editingCheckIn) {
      (banquetLines as { serviceId: string; serviceName: string; amount: number }[])
        .filter(l => Number(l.amount) > 0)
        .forEach(l => {
          stayServiceExtraCharges.push({
            id: `BANQ-${l.serviceId}-${resolvedCheckInId}`,
            category: 'Other' as const,
            description: l.serviceName,
            amount: Math.round(Number(l.amount) * 100) / 100,
            dateTime: nowIsoSrv,
          });
        });
    }
    if (otherCharges > 0) {
      stayServiceExtraCharges.push({
        id: `AUX-CHK-${resolvedCheckInId}`,
        category: 'Other' as const,
        description: `Auxiliary Charges (Room ${primaryRoom})`,
        amount: otherCharges,
        dateTime: nowIsoSrv
      });
    }
    const chgWaterRecordId =
      !editingCheckIn && chargeableWaterBottles > 0 && chargeableWaterTotal > 0
        ? `WB-CHG-${Date.now()}`
        : '';
    if (chgWaterRecordId && chargeableWaterBottles > 0 && chargeableWaterTotal > 0) {
      stayServiceExtraCharges.push({
        id: `EC-WB-${chgWaterRecordId}`,
        category: 'Water Bottle',
        description: `Water Bottles (${chargeableWaterBottles} × ₹${effectiveChargeableWaterRate})`,
        amount: chargeableWaterTotal,
        dateTime: nowIsoSrv,
        sourceType: 'water_bottle',
        sourceId: chgWaterRecordId,
      });
    }

    const activeHotelId = editingCheckIn?.hotelId || effectiveBooking?.hotelId || hotelSettings?.id || '';
    const resolvedAgentLabel = selectedAgentObj
      ? `${selectedAgentObj.name}${selectedAgentObj.agencyName && selectedAgentObj.agencyName !== selectedAgentObj.name ? ` (${selectedAgentObj.agencyName})` : ''}`
      : undefined;
    const rawSessionUser = (
      loggedInUser ||
      (typeof window !== 'undefined'
        ? sessionStorage.getItem('pms_user') || localStorage.getItem('pms_user') || ''
        : '')
    ).trim();
    const matchedStaffActor = rawSessionUser
      ? staff.find(
          s =>
            s.username?.toLowerCase() === rawSessionUser.toLowerCase() ||
            s.name?.toLowerCase() === rawSessionUser.toLowerCase()
        )
      : undefined;
    const autoDetectedCheckedInBy = editingCheckIn?.checkedInBy
      ? editingCheckIn.checkedInBy
      : matchedStaffActor
      ? `${matchedStaffActor.name} (${matchedStaffActor.username})`
      : rawSessionUser || currentRole || 'Admin';

    const autoNowIso = new Date().toISOString();
    const autoNowDateStr = getTodayDateStr();
    const autoNowTimeStr = getCurrentTimeStr();
    const combinedPrimaryAddr = [address.trim(), addressLine2.trim(), pincode.trim() ? `PIN: ${pincode.trim()}` : '']
      .filter(Boolean)
      .join(', ');
    const composedGuestAddress = composeFullAddress(combinedPrimaryAddr, city, state, country);
    const resolvedCheckInTimestamp = editingCheckIn?.checkInTimestamp || `${autoNowDateStr} • ${autoNowTimeStr}`;
    const resolvedWalkInSource: BookingSource =
      selectedAgentId && walkInBookingSource === 'Walk-in' ? 'Travel Agent' : walkInBookingSource;

    const persistedGrcNo = String(
      (editingCheckIn as any)?.grcNumber || (effectiveBooking as any)?.grcNumber || ''
    ).trim();
    // Signed-in: POST /api/billing/stays/checkin allocates the GRC atomically on the server when none is sent
    // (and the print/email use its returned record), so skip the separate /api/grc/allocate round trip.
    const allocatedGrcNo =
      persistedGrcNo ||
      (hasAuthSessionToken() ? '' : await requestAtomicGrcNumber({
        existingGrc: persistedGrcNo,
        checkinId: resolvedCheckInId,
        bookingId: effectiveBooking?.id || resolvedCheckInId,
        settings: billSettings,
      }));

    const newCheckIn: GuestCheckIn = {
      ...(editingCheckIn || {}),
      id: resolvedCheckInId,
      grcNumber: allocatedGrcNo,
      hotelId: activeHotelId,
      guestName,
      dob: dob || undefined,
      mobile,
      emailAddress: emailAddress || undefined,
      address: composedGuestAddress,
      city,
      state,
      nationality,
      country,
      idType,
      idNumber,
      aadhaarNumber: idType === 'Aadhaar' ? idNumber : '',
      passportNumber: idType === 'Passport' ? idNumber : (cFormDataObj?.passportNumber || ''),
      companyName: companyName || undefined,
      gstNumber: isNcStay || checkInGstMode === 'non_gst' || gstPercent <= 0 ? undefined : (gstNumber.trim().toUpperCase() || undefined),
      purposeOfVisit: purposeOfVisit || undefined,
      comingFrom: comingFrom.trim() || undefined,
      goingTo: goingTo.trim() || undefined,
      tourNo: tourNo.trim() || voucherNumber.trim() || undefined,
      arrivalDateInIndia: arrivalDateInIndia || undefined,
      durationOfStayInIndia: durationOfStayInIndia || undefined,
      adults: Number(adults) || 1,
      children: Number(children) || 0,
      maleCount: Number(maleCount) || 0,
      femaleCount: Number(femaleCount) || 0,
      childCount: Number(childCount) || 0,
      roomType: roomType || undefined,
      paymentMethod: paymentMethod || undefined,
      mealPlan,
      voucherNumber: voucherNumber || undefined,
      travelAgentId: selectedAgentId || undefined,
      travelAgentName: resolvedAgentLabel,
      commissionType: selectedAgentId ? commissionType : undefined,
      commissionValue: selectedAgentId ? commissionValue : undefined,
      commissionAmount: selectedAgentId ? computedAgentCommission : undefined,
      idProofFileName: idProofFileName || undefined,
      idProofFileData: idProofFileData || undefined,
      idProofBackFileName: idProofBackFileName || undefined,
      idProofBackFileData: idProofBackFileData || undefined,
      idTypeLabel: idType === 'Other' ? idTypeLabel.trim() || undefined : undefined,
      depositBalance: editingCheckIn ? editingCheckIn.depositBalance : 0,
      payments: isNcStay ? [] : initialPayments,
      extraCharges: isNcStay ? [] : [...preservedExtraCharges, ...stayServiceExtraCharges],
      allocatedServices:
        isNcStay
          ? undefined
          : preservedAllocatedServices.length + stayServiceAllocations.length > 0
          ? [...preservedAllocatedServices, ...stayServiceAllocations]
          : undefined,
      checkInDate,
      checkOutDate,
      arrivalTime,
      departureTime,
      isHourlyStay: checkInDate === checkOutDate,
      isBackDated: checkInDate < getTodayDateStr() || (checkInDate === getTodayDateStr() && to24hTime(arrivalTime, getIstNowParts().hhmm) < getIstNowParts().hhmm),
      actualLoggedAt: new Date().toISOString(),
      stayHours: checkInDate === checkOutDate ? (Number(stayHours) || computedStayHours || 3) : undefined,
      isEarlyCheckIn: !isNcStay && (earlyCheckInInfo.isEarly || (hasSavedEarlyCheckIn && applyEarlyCheckInCharge)),
      earlyCheckInHours: isNcStay ? 0 : (earlyCheckInInfo.earlyHours || editingCheckIn?.earlyCheckInHours || 0),
      earlyCheckInCharge: isNcStay ? 0 : earlyCheckInCharge,
      numGuests: checkInMode === 'single' ? Math.max(totalOccupants, 1 + finalSecondaryGuests.length) : groupTotalGuests,
      roomNumber: checkInMode === 'group' ? groupRooms.map(gr => gr.roomNumber).join(', ') : primaryRoom,
      roomRate: isNcStay ? 0 : (checkInMode === 'single' ? roomRate : (groupRoomChargesPerNight / (groupRooms.length || 1))),
      originalRate:
        isNcStay
          ? 0
          : checkInMode === 'single'
          ? roomRate
          : groupRooms.reduce((s, gr) => s + (Number(gr.rate) || 0), 0) /
            Math.max(1, groupRooms.length),
      discount: isNcStay ? 0 : ((discountEnabled || manualDiscount > 0 || settlementEnabled) ? totalEffectiveDiscount : 0),
      discountAmount: isNcStay ? 0 : ((discountEnabled || manualDiscount > 0 || settlementEnabled) ? totalEffectiveDiscount : 0),
      overrideReason: isNcStay
        ? (editingCheckIn?.overrideReason || 'NC (No Charge / Complimentary Stay)')
        : settlementEnabled
        ? settlementReason.trim()
        : discountEnabled && discountReason.trim()
        ? discountReason.trim()
        : editingCheckIn?.overrideReason,
      extraPersonChargeApplied: effectiveExtraPersonChargesTotal,
      extraPersonChargesApplied: effectiveExtraPersonChargesTotal,
      hasExtraPerson: !isNcStay && Boolean(applyExtraPersonCharge),
      extraPersonCount: !isNcStay && applyExtraPersonCharge ? Math.max(1, Number(extraPersonQty) || 1) : 0,
      extraPersonRate: !isNcStay && applyExtraPersonCharge ? effectiveExtraPaxRate : 0,
      extraPersonNights: !isNcStay && applyExtraPersonCharge ? effectiveExtraPaxNights : 0,
      roomSubtotal: effectiveRoomChargesTotal,
      totalAmount: finalAmount,
      gstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : gstPercent,
      gstAmount: isNcStay ? 0 : gstTax,
      isWithoutGst: isNcStay || checkInGstMode === 'non_gst',
      roomRateIncludesGst: !isNcStay && checkInGstMode === 'including_gst',
      ...(isNcStay ? { isNc: true } : { isNc: false }),
      advanceAmount: isNcStay ? 0 : advanceAmount,
      cashAmountPaid: isNcStay ? 0 : cashDeskNow,
      onlineAmountPaid: isNcStay ? 0 : onlineDeskNow,
      pendingAmount: isNcStay ? 0 : effectivePendingBalance,
      dateTime: editingCheckIn?.dateTime || autoNowIso,
      secondaryGuests: finalSecondaryGuests,
      bookedRooms: finalBookedRooms,
      checkedInBy: autoDetectedCheckedInBy,
      checkInTimestamp: resolvedCheckInTimestamp,
      bookingDate: effectiveBooking
        ? (effectiveBooking.bookingDate || checkInDate)
        : (editingCheckIn?.bookingDate || walkInBookingDate || getTodayDateStr()),
      bookingSource: effectiveBooking
        ? effectiveBooking.bookingSource
        : (editingCheckIn?.bookingSource || resolvedWalkInSource),
      bookingStatus: effectiveBooking
        ? ('Confirmed' as BookingStatus)
        : (editingCheckIn?.bookingStatus || walkInBookingStatus),
      // Group Details & Booking Type
      isGroupCheckIn: checkInMode === 'group' || bookingCategory === 'group',
      ...({
        bookingCategory,
        bookingType: bookingCategoryToDisplayType(bookingCategory),
        eventVenueName: bookingCategory === 'event' && eventVenueName.trim() ? eventVenueName.trim() : undefined,
      } as any),
      groupBookingId: checkInMode === 'group' ? groupBookingId : undefined,
      groupName:
        checkInMode === 'group' || bookingCategory === 'event'
          ? (groupName.trim() || (bookingCategory === 'event' ? 'Event / Banquet Block' : `${guestName} Group`))
          : undefined,
      // Extra Bed Details (explicitly zeroed when unchecked or NC so previous values never linger)
      hasExtraBed: !isNcStay && (checkInMode === 'single' ? Boolean(hasExtraBed) : groupRooms.some(g => g.hasExtraBed)),
      extraBedCount: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedQty : 0,
      extraBedRate: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedRate : 0,
      extraBedNights: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedNights : 0,
      extraBedTotal: effectiveExtraBedTotal,
      // C-Form Details
      cFormData: cFormDataObj,
      isCFormRequired: !!cFormDataObj,
      isCFormSubmitted: editingCheckIn?.isCFormSubmitted || false,
      checkedOutDateTime: editingCheckIn ? editingCheckIn.checkedOutDateTime : undefined,
      checkedOutBy: editingCheckIn ? editingCheckIn.checkedOutBy : undefined,
    };

    // Update Room statuses: free previous rooms if room was changed during edit, and set new allocated rooms to Occupied (unless already checked out)
    const isAlreadyCheckedOut = Boolean(editingCheckIn?.checkedOutDateTime);
    const updatedRooms = rooms.map(r => {
      if (!isAlreadyCheckedOut && allocatedRoomNumbers.includes(r.number)) {
        return { ...r, status: 'Occupied' as const, cleaningStatus: 'Clean' as const };
      }
      if (
        editingCheckIn &&
        prevEditingRooms.includes(r.number) &&
        !allocatedRoomNumbers.includes(r.number)
      ) {
        return { ...r, status: 'Available' as const };
      }
      return r;
    });
    const isBrandNewCheckIn = !checkins.some(c => c.id === newCheckIn.id);
    const waterBottleRecordsToSave: WaterBottleRecord[] = [];
    const waterInvMovementsToSave: InventoryStockMovement[] = [];
    if (!editingCheckIn && totalRequestedWaterBottles > 0 && waterBottleInventoryProduct) {
      const prevStock = Number(waterBottleInventoryProduct.currentStock) || 0;
      const newStock = Math.max(0, prevStock - totalRequestedWaterBottles);
      const noteParts: string[] = [];
      if (complimentaryWaterBottles > 0) noteParts.push(`${complimentaryWaterBottles} Complimentary`);
      if (chargeableWaterBottles > 0) noteParts.push(`${chargeableWaterBottles} Chargeable @ ₹${effectiveChargeableWaterRate}`);
      waterInvMovementsToSave.push({
        id: `MOV-WB-CI-${Date.now()}`,
        productId: waterBottleInventoryProduct.id,
        productName: waterBottleInventoryProduct.name,
        type: 'OUT' as const,
        quantity: totalRequestedWaterBottles,
        previousStock: prevStock,
        newStock,
        date: checkInDate,
        time: new Date().toLocaleTimeString(),
        referenceType: 'Housekeeping' as any,
        referenceId: newCheckIn.id,
        notes: `Water Bottles (${noteParts.join(' + ')}) issued at Check-In for Room ${primaryRoom} (${guestName})`,
        performedBy: autoDetectedCheckedInBy,
        hotelId: activeHotelId,
      } as unknown as InventoryStockMovement);
      if (complimentaryWaterBottles > 0) {
        waterBottleRecordsToSave.push({
          id: `WB-COMP-${Date.now()}`,
          hotelId: activeHotelId,
          roomNumber: primaryRoom,
          guestName,
          checkInId: newCheckIn.id,
          checkinId: newCheckIn.id,
          bookingId: effectiveBooking?.id,
          quantity: complimentaryWaterBottles,
          type: 'Complimentary',
          isChargeable: false,
          unitPrice: 0,
          totalAmount: 0,
          chargeAmount: 0,
          date: checkInDate,
          dateTime: `${checkInDate} ${arrivalTime}`,
          deliveredBy: autoDetectedCheckedInBy,
        } as WaterBottleRecord);
      }
      if (chargeableWaterBottles > 0) {
        waterBottleRecordsToSave.push({
          id: chgWaterRecordId || `WB-CHG-${Date.now() + 1}`,
          hotelId: activeHotelId,
          roomNumber: primaryRoom,
          guestName,
          checkInId: newCheckIn.id,
          checkinId: newCheckIn.id,
          bookingId: effectiveBooking?.id,
          quantity: chargeableWaterBottles,
          extraChargeableCount: chargeableWaterBottles,
          type: 'Chargeable',
          isChargeable: true,
          unitPrice: effectiveChargeableWaterRate,
          ratePerBottle: effectiveChargeableWaterRate,
          totalAmount: chargeableWaterTotal,
          chargeAmount: chargeableWaterTotal,
          date: checkInDate,
          dateTime: `${checkInDate} ${arrivalTime}`,
          deliveredBy: autoDetectedCheckedInBy,
        } as WaterBottleRecord);
      }
    }

    const existingPrimaryInvForStayPre = (invoices || []).find(
      i => !i.isSeparateInvoice && (i.bookingId === newCheckIn.id || i.checkInId === newCheckIn.id)
    );
    const existingInvIsNoGstPre = existingPrimaryInvForStayPre
      ? existingPrimaryInvForStayPre.isWithoutGst === true ||
        (existingPrimaryInvForStayPre.gstRate !== undefined && Number(existingPrimaryInvForStayPre.gstRate) <= 0) ||
        (existingPrimaryInvForStayPre.gstRate === undefined && Number(existingPrimaryInvForStayPre.gst || 0) <= 0)
      : false;
    const requestedCheckInNoGstPre = checkInGstMode === 'non_gst' || gstPercent <= 0;
    const mustCreateSeparateInvAtCheckInPre =
      Boolean(existingPrimaryInvForStayPre) && !editingCheckIn && existingInvIsNoGstPre !== requestedCheckInNoGstPre;
    const existingPrimaryIsFinalizedPre = Boolean(
      existingPrimaryInvForStayPre &&
        (existingPrimaryInvForStayPre.isFinalInvoice === true ||
          existingPrimaryInvForStayPre.invoiceStatus === 'Finalized')
    );

    let authoritativeCheckInResult: GuestCheckIn = newCheckIn;

    if (hasAuthSessionToken()) {
      const serverBookingPayload: Booking = effectiveBooking
        ? {
            ...effectiveBooking,
            hotelId: effectiveBooking.hotelId || activeHotelId,
            isCheckedIn: true,
            isCompleted: false,
            status: effectiveBooking.status === 'Cancelled' ? effectiveBooking.status : ('Confirmed' as const),
            guestName,
            dob: dob || effectiveBooking.dob,
            mobile,
            email: emailAddress || effectiveBooking.email,
            emailAddress: emailAddress || effectiveBooking.emailAddress,
            aadhaarNumber: idType === 'Aadhaar' ? idNumber : (effectiveBooking.aadhaarNumber || ''),
            passportNumber: idType === 'Passport' ? idNumber : (effectiveBooking.passportNumber || ''),
            address: composeFullAddress(address, city, state) || effectiveBooking.address,
            nationality: nationality || effectiveBooking.nationality,
            mealPlan,
            checkInDate,
            checkOutDate,
            nights: isSameDayStay ? 1 : stayNights,
            adults: Number(adults) || 1,
            children: Number(children) || 0,
            roomNumber: checkInMode === 'group' ? groupRooms.map(gr => gr.roomNumber).join(', ') : primaryRoom,
            roomType: (roomType || effectiveBooking.roomType) as any,
            bookedRooms: finalBookedRooms,
            roomSubtotal: effectiveRoomChargesTotal,
            bookingAmount: effectiveRoomChargesTotal,
            discount: isNcStay ? 0 : ((discountEnabled || manualDiscount > 0 || settlementEnabled) ? totalEffectiveDiscount : 0),
            discountAmount: isNcStay ? 0 : ((discountEnabled || manualDiscount > 0 || settlementEnabled) ? totalEffectiveDiscount : 0),
            gstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : gstPercent,
            gstAmount: isNcStay ? 0 : gstTax,
            isWithoutGst: isNcStay || checkInGstMode === 'non_gst',
            gstInvoice: !isNcStay && checkInGstMode !== 'non_gst',
            roomRateIncludesGst: !isNcStay && checkInGstMode === 'including_gst',
            ...(isNcStay ? { isNc: true } : { isNc: false }),
            companyName: companyName || undefined,
            gstNumber: isNcStay || checkInGstMode === 'non_gst' || gstPercent <= 0 ? undefined : (gstNumber.trim().toUpperCase() || undefined),
            checkedInBy: autoDetectedCheckedInBy,
            checkInTimestamp: resolvedCheckInTimestamp,
          }
        : {
            id: newCheckIn.id,
            hotelId: activeHotelId,
            guestName,
            dob: dob || undefined,
            mobile,
            email: emailAddress || 'direct.walkin@grandpavilion.in',
            emailAddress: emailAddress || undefined,
            aadhaarNumber: idType === 'Aadhaar' ? idNumber : '',
            passportNumber: idType === 'Passport' ? idNumber : '',
            address: composeFullAddress(address, city, state),
            nationality,
            mealPlan,
            voucherNumber: voucherNumber || undefined,
            travelAgentId: selectedAgentId || undefined,
            travelAgentName: resolvedAgentLabel,
            checkInDate,
            checkOutDate,
            nights: stayNights,
            adults: Number(adults) || 1,
            children: Number(children) || 0,
            roomNumber: checkInMode === 'group' ? groupRooms.map(gr => gr.roomNumber).join(', ') : primaryRoom,
            roomType: roomType as any,
            bookedRooms: finalBookedRooms,
            isGroupCheckIn: checkInMode === 'group' || bookingCategory === 'group',
            ...({
              bookingCategory,
              bookingType: bookingCategoryToDisplayType(bookingCategory),
              eventVenueName: bookingCategory === 'event' && eventVenueName.trim() ? eventVenueName.trim() : undefined,
            } as any),
            bookingDate: walkInBookingDate || getTodayDateStr(),
            roomSubtotal: effectiveRoomChargesTotal,
            bookingAmount: effectiveRoomChargesTotal,
            discount: isNcStay ? 0 : ((discountEnabled || manualDiscount > 0 || settlementEnabled) ? totalEffectiveDiscount : 0),
            discountAmount: isNcStay ? 0 : ((discountEnabled || manualDiscount > 0 || settlementEnabled) ? totalEffectiveDiscount : 0),
            gstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : gstPercent,
            gstAmount: isNcStay ? 0 : gstTax,
            isWithoutGst: isNcStay || checkInGstMode === 'non_gst',
            gstInvoice: !isNcStay && checkInGstMode !== 'non_gst',
            roomRateIncludesGst: !isNcStay && checkInGstMode === 'including_gst',
            ...(isNcStay ? { isNc: true } : { isNc: false }),
            advanceAmount: isNcStay ? 0 : (advanceAmount + effectiveDeskReceivedNow),
            paymentMethod: (isNcStay ? 'Cash' : (isHybridCheckInPay && activeCheckInSplits.length > 0 ? activeCheckInSplits[0].method : paymentMethod)) as PaymentMethod,
            bookingSource: resolvedWalkInSource,
            status: 'Confirmed',
            paymentStatus:
              isNcStay || effectivePendingBalance <= 0
                ? 'Fully Paid'
                : advanceAmount + effectiveDeskReceivedNow > 0
                ? 'Partially Paid'
                : 'Unpaid',
            isCheckedIn: true,
            companyName: companyName || undefined,
            gstNumber: isNcStay || checkInGstMode === 'non_gst' || gstPercent <= 0 ? undefined : (gstNumber.trim().toUpperCase() || undefined),
            checkedInBy: autoDetectedCheckedInBy,
            checkInTimestamp: resolvedCheckInTimestamp,
          };

      const targetNegotiated = Number(settlementTargetInput);
      try {
        const authRes = await callAuthoritativeBillingApi(
          '/api/billing/stays/checkin',
          {
            hotelId: activeHotelId,
            bookingId: serverBookingPayload.id,
            booking: serverBookingPayload,
            checkin: newCheckIn,
            checkInDate,
            checkOutDate,
            roomRate: newCheckIn.roomRate,
            gstMode:
              isNcStay || checkInGstMode === 'non_gst'
                ? 'non_gst'
                : checkInGstMode === 'including_gst'
                ? 'including_gst'
                : 'gst_extra',
            gstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : gstPercent,
            discountType: 'flat',
            discountValue: isNcStay
              ? 0
              : discountEnabled || manualDiscount > 0 || settlementEnabled
              ? totalEffectiveDiscount
              : 0,
            ...(settlementEnabled && Number.isFinite(targetNegotiated) && targetNegotiated > 0
              ? { negotiatedTargetGrandTotal: targetNegotiated }
              : {}),
            ...(waterBottleInventoryProduct && totalRequestedWaterBottles > 0 && !editingCheckIn
              ? {
                  waterProductId: waterBottleInventoryProduct.id,
                  waterDeductQty: totalRequestedWaterBottles,
                  waterBottleRecords: waterBottleRecordsToSave,
                  inventoryMovements: waterInvMovementsToSave,
                }
              : {}),
            generateCheckinInvoice:
              !isNcStay && (!existingPrimaryIsFinalizedPre || mustCreateSeparateInvAtCheckInPre),
          },
          { idempotencyKey: (checkInIntentRef.current = previousIntent || {
            scope: checkInIntentScope,
            checkInId: newCheckIn.id,
            key: generateIdempotencyKey(`checkin-${newCheckIn.id}`),
          }).key }
        );
        authoritativeCheckInResult = (authRes?.checkin as GuestCheckIn) || newCheckIn;
        publishAuthoritativeStatePatch({
          hotelId: activeHotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode || 'upsert',
          checkins: authRes.checkins,
          bookings: authRes.bookings,
          rooms: authRes.rooms,
          invoices: authRes.invoices,
          waterBottles: authRes.waterBottles,
          inventoryProducts: authRes.inventoryProducts,
          inventoryStockMovements: authRes.inventoryStockMovements,
          auditLogs: authRes.auditLogs,
        });
        checkInIntentRef.current = null;
      } catch (err: any) {
        showToast(err?.message || 'Could not complete Check-In on server. Please retry.', 'error');
        return;
      }

      if (isBrandNewCheckIn && isValidEmailAddress((authoritativeCheckInResult as any).email)) {
        void sendCheckInWelcomeEmail({
          hotelId: hotelSettings?.id,
          bookingId: authoritativeCheckInResult.id,
          hotelName: hotelSettings?.name || 'DirectStay Hotel',
          hotelPhone: hotelSettings?.phoneNumber || (hotelSettings as any)?.phone || '',
          hotelAddress: hotelSettings?.address || '',
          guestName: authoritativeCheckInResult.guestName,
          roomNumber: authoritativeCheckInResult.roomNumber,
          roomType: authoritativeCheckInResult.roomType,
          checkInDate: authoritativeCheckInResult.checkInDate,
          checkOutDate: authoritativeCheckInResult.checkOutDate,
          checkOutTime: String((hotelSettings as any)?.checkOutTime || '11:00 AM'),
          wifiName: String((hotelSettings as any)?.wifiName || ''),
          wifiPassword: String((hotelSettings as any)?.wifiPassword || ''),
          recipientEmail: String((authoritativeCheckInResult as any).email),
        });
      }
      if (!editingCheckIn && totalRequestedWaterBottles > 0 && waterBottleInventoryProduct) {
        const remStock = Math.max(0, (Number(waterBottleInventoryProduct.currentStock) || 0) - totalRequestedWaterBottles);
        const minAlert = Number((waterBottleInventoryProduct as any).minStockAlert ?? 5) || 5;
        if (remStock === 0) {
          showToast('Check-In completed! Note: Water Bottle stock in Inventory is now 0.', 'warning');
        } else if (remStock <= minAlert) {
          showToast(`Low Stock Alert: Only ${remStock} water bottle(s) remaining in Inventory.`, 'warning');
        }
      }
    } else {
    onUpdateRooms(updatedRooms);

    // Update existing reservation or create mirrored walk-in booking record (never duplicate an existing reservation)
    if (effectiveBooking) {
      const updatedBkgs = bookings.map(b => 
        b.id === effectiveBooking.id 
          ? { 
              ...b, 
              hotelId: b.hotelId || activeHotelId,
              isCheckedIn: true, 
              isCompleted: false,
              status: b.status === 'Cancelled' ? b.status : ('Confirmed' as const),
              guestName,
              dob: dob || b.dob,
              mobile,
              email: emailAddress || b.email,
              emailAddress: emailAddress || b.emailAddress,
              aadhaarNumber: idType === 'Aadhaar' ? idNumber : (b.aadhaarNumber || ''),
              passportNumber: idType === 'Passport' ? idNumber : (b.passportNumber || ''),
              address: composeFullAddress(address, city, state) || b.address,
              nationality: nationality || b.nationality,
              purposeOfVisit: purposeOfVisit || b.purposeOfVisit,
              comingFrom: comingFrom.trim() || b.comingFrom,
              goingTo: goingTo.trim() || b.goingTo,
              tourNo: tourNo.trim() || b.tourNo || voucherNumber.trim() || b.voucherNumber,
              arrivalDateInIndia: arrivalDateInIndia || b.arrivalDateInIndia,
              durationOfStayInIndia: durationOfStayInIndia || b.durationOfStayInIndia,
              maleCount: Number(maleCount) || 0,
              femaleCount: Number(femaleCount) || 0,
              childCount: Number(childCount) || 0,
              mealPlan,
              voucherNumber: voucherNumber || b.voucherNumber,
              travelAgentId: selectedAgentId || b.travelAgentId,
              travelAgentName: resolvedAgentLabel || b.travelAgentName,
              commissionType: selectedAgentId ? commissionType : b.commissionType,
              commissionValue: selectedAgentId ? commissionValue : b.commissionValue,
              commissionAmount: selectedAgentId ? computedAgentCommission : b.commissionAmount,
              checkInDate,
              checkOutDate,
              nights: isSameDayStay ? 1 : stayNights,
              isHourlyStay: isSameDayStay,
              stayHours: isSameDayStay ? (Number(stayHours) || computedStayHours || 3) : undefined,
              adults: Number(adults) || 1,
              children: Number(children) || 0,
              roomNumber: checkInMode === 'group' ? groupRooms.map(gr => gr.roomNumber).join(', ') : primaryRoom,
              roomType: (roomType || b.roomType) as any,
              bookedRooms: finalBookedRooms,
              isGroupCheckIn: checkInMode === 'group' || bookingCategory === 'group',
              groupName: (checkInMode === 'group' || bookingCategory === 'event') && groupName.trim() ? groupName.trim() : b.groupName,
              ...({
                bookingCategory,
                bookingType: bookingCategoryToDisplayType(bookingCategory),
                eventVenueName:
                  bookingCategory === 'event' && eventVenueName.trim()
                    ? eventVenueName.trim()
                    : (b as any).eventVenueName,
              } as any),
              roomSubtotal: effectiveRoomChargesTotal,
              bookingAmount: effectiveRoomChargesTotal,
              hasExtraBed: !isNcStay && (checkInMode === 'single' ? Boolean(hasExtraBed) : groupRooms.some(g => g.hasExtraBed)),
              extraBedCount: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedQty : 0,
              extraBedRate: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedRate : 0,
              extraBedNights: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedNights : 0,
              extraBedTotal: effectiveExtraBedTotal,
              hasExtraPerson: !isNcStay && Boolean(applyExtraPersonCharge),
              extraPersonCount: !isNcStay && applyExtraPersonCharge ? Math.max(1, Number(extraPersonQty) || 1) : 0,
              extraPersonRate: !isNcStay && applyExtraPersonCharge ? effectiveExtraPaxRate : 0,
              extraPersonNights: !isNcStay && applyExtraPersonCharge ? effectiveExtraPaxNights : 0,
              extraPersonChargeApplied: effectiveExtraPersonChargesTotal,
              earlyCheckInCharge: earlyCheckInCharge,
              gstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : gstPercent,
              gstAmount: isNcStay ? 0 : gstTax,
              isWithoutGst: isNcStay || checkInGstMode === 'non_gst',
              gstInvoice: !isNcStay && checkInGstMode !== 'non_gst',
              roomRateIncludesGst: !isNcStay && checkInGstMode === 'including_gst',
              ...(isNcStay ? { isNc: true } : { isNc: false }),
              // Preserve existing reservation advance payment record without overwriting or double-charging
              advanceAmount: isNcStay ? 0 : (Number(b.advanceAmount) > 0 ? Number(b.advanceAmount) : advanceAmount),
              paymentMethod: b.paymentMethod || paymentMethod,
              payments: isNcStay
                ? []
                : initialPayments.map((p, idx) => ({
                    id: p.id || `pay-ci-${b.id}-${idx + 1}`,
                    bookingId: b.id,
                    amount: Number(p.amount) || 0,
                    paymentMethod: p.paymentMethod,
                    paymentType: p.paymentType,
                    date: (p as any).date || getTodayDateStr(),
                    notes: p.notes,
                  })),
              paymentStatus: (
                isNcStay || effectivePendingBalance <= 0
                  ? 'Fully Paid'
                  : advanceAmount + effectiveDeskReceivedNow > 0
                  ? 'Partially Paid'
                  : 'Unpaid'
              ) as Booking['paymentStatus'],
              companyName: companyName || undefined, 
              gstNumber: isNcStay || checkInGstMode === 'non_gst' || gstPercent <= 0 ? undefined : (gstNumber.trim().toUpperCase() || undefined),
              checkedInBy: autoDetectedCheckedInBy,
              checkInTimestamp: resolvedCheckInTimestamp
            } 
          : b
      );
      onUpdateBookings(updatedBkgs);
    } else {
      // Create mirrored walk-in booking record
      const mirroredBooking: Booking = {
        id: newCheckIn.id,
        hotelId: activeHotelId,
        guestName,
        dob: dob || undefined,
        mobile,
        email: emailAddress || 'direct.walkin@grandpavilion.in',
        emailAddress: emailAddress || undefined,
        aadhaarNumber: idType === 'Aadhaar' ? idNumber : '',
        passportNumber: idType === 'Passport' ? idNumber : '',
        address: composeFullAddress(address, city, state),
        nationality,
        purposeOfVisit: purposeOfVisit || undefined,
        comingFrom: comingFrom.trim() || undefined,
        goingTo: goingTo.trim() || undefined,
        tourNo: tourNo.trim() || voucherNumber.trim() || undefined,
        arrivalDateInIndia: arrivalDateInIndia || undefined,
        durationOfStayInIndia: durationOfStayInIndia || undefined,
        maleCount: Number(maleCount) || 0,
        femaleCount: Number(femaleCount) || 0,
        childCount: Number(childCount) || 0,
        mealPlan,
        voucherNumber: voucherNumber || undefined,
        travelAgentId: selectedAgentId || undefined,
        travelAgentName: resolvedAgentLabel,
        commissionType: selectedAgentId ? commissionType : undefined,
        commissionValue: selectedAgentId ? commissionValue : undefined,
        commissionAmount: selectedAgentId ? computedAgentCommission : undefined,
        checkInDate,
        checkOutDate,
        nights: stayNights,
        adults: Number(adults) || 1,
        children: Number(children) || 0,
        roomNumber: checkInMode === 'group' ? groupRooms.map(gr => gr.roomNumber).join(', ') : primaryRoom,
        roomType: roomType as any,
        bookedRooms: finalBookedRooms,
        isGroupCheckIn: checkInMode === 'group' || bookingCategory === 'group',
        ...({
          bookingCategory,
          bookingType: bookingCategoryToDisplayType(bookingCategory),
          eventVenueName: bookingCategory === 'event' && eventVenueName.trim() ? eventVenueName.trim() : undefined,
        } as any),
        bookingDate: walkInBookingDate || getTodayDateStr(),
        roomSubtotal: effectiveRoomChargesTotal,
        bookingAmount: effectiveRoomChargesTotal,
        hasExtraBed: !isNcStay && (checkInMode === 'single' ? Boolean(hasExtraBed) : groupRooms.some(g => g.hasExtraBed)),
        extraBedCount: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedQty : 0,
        extraBedRate: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedRate : 0,
        extraBedNights: !isNcStay && checkInMode === 'single' && hasExtraBed ? singleExtraCalc.extraBedNights : 0,
        extraBedTotal: effectiveExtraBedTotal,
        hasExtraPerson: !isNcStay && Boolean(applyExtraPersonCharge),
        extraPersonCount: !isNcStay && applyExtraPersonCharge ? Math.max(1, Number(extraPersonQty) || 1) : 0,
        extraPersonRate: !isNcStay && applyExtraPersonCharge ? effectiveExtraPaxRate : 0,
        extraPersonNights: !isNcStay && applyExtraPersonCharge ? effectiveExtraPaxNights : 0,
        extraPersonChargeApplied: effectiveExtraPersonChargesTotal,
        earlyCheckInCharge: earlyCheckInCharge,
        gstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : gstPercent,
        gstAmount: isNcStay ? 0 : gstTax,
        isWithoutGst: isNcStay || checkInGstMode === 'non_gst',
        gstInvoice: !isNcStay && checkInGstMode !== 'non_gst',
        roomRateIncludesGst: !isNcStay && checkInGstMode === 'including_gst',
        ...(isNcStay ? { isNc: true } : { isNc: false }),
        advanceAmount: isNcStay ? 0 : (advanceAmount + effectiveDeskReceivedNow),
        paymentMethod: (isNcStay ? 'Cash' : (isHybridCheckInPay && activeCheckInSplits.length > 0 ? activeCheckInSplits[0].method : paymentMethod)) as PaymentMethod,
        payments: isNcStay
          ? []
          : initialPayments.map((p, idx) => ({
              id: p.id || `pay-wi-${newCheckIn.id}-${idx + 1}`,
              bookingId: newCheckIn.id,
              amount: Number(p.amount) || 0,
              paymentMethod: p.paymentMethod,
              paymentType: p.paymentType,
              date: (p as any).date || getTodayDateStr(),
              notes: p.notes,
            })),
        bookingSource: resolvedWalkInSource,
        status: 'Confirmed',
        paymentStatus:
          isNcStay || effectivePendingBalance <= 0
            ? 'Fully Paid'
            : advanceAmount + effectiveDeskReceivedNow > 0
            ? 'Partially Paid'
            : 'Unpaid',
        isCheckedIn: true,
        companyName: companyName || undefined,
        gstNumber: isNcStay || checkInGstMode === 'non_gst' || gstPercent <= 0 ? undefined : (gstNumber.trim().toUpperCase() || undefined),
        checkedInBy: autoDetectedCheckedInBy,
        checkInTimestamp: resolvedCheckInTimestamp
      };
      onUpdateBookings([...bookings.filter(b => b.id !== mirroredBooking.id), mirroredBooking]);
    }

    // Save check-in (replace if same ID existed, otherwise append)
    const updatedCheckinsList = [
      ...checkins.filter(c => c.id !== newCheckIn.id),
      newCheckIn
    ];
    onUpdateCheckins(updatedCheckinsList);

    if (isBrandNewCheckIn && isValidEmailAddress((newCheckIn as any).email)) {
      void sendCheckInWelcomeEmail({
        hotelId: hotelSettings?.id,
        bookingId: newCheckIn.id,
        hotelName: hotelSettings?.name || 'DirectStay Hotel',
        hotelPhone: hotelSettings?.phoneNumber || (hotelSettings as any)?.phone || '',
        hotelAddress: hotelSettings?.address || '',
        guestName: newCheckIn.guestName,
        roomNumber: newCheckIn.roomNumber,
        roomType: newCheckIn.roomType,
        checkInDate: newCheckIn.checkInDate,
        checkOutDate: newCheckIn.checkOutDate,
        checkOutTime: String((hotelSettings as any)?.checkOutTime || '11:00 AM'),
        wifiName: String((hotelSettings as any)?.wifiName || ''),
        wifiPassword: String((hotelSettings as any)?.wifiPassword || ''),
        recipientEmail: String((newCheckIn as any).email),
      });
    }

    // Generate or update GST Tax Invoice / Folio immediately for this check-in
    // STRICT RULE: If an invoice was ALREADY generated for this booking with a different GST/No-GST mode,
    // NEVER edit or flip GST on that existing invoice — generate a SEPARATE invoice instead!
    const existingPrimaryInvForStay = (invoices || []).find(
      i => !i.isSeparateInvoice && (i.bookingId === newCheckIn.id || i.checkInId === newCheckIn.id)
    );
    const existingInvIsNoGst = existingPrimaryInvForStay
      ? existingPrimaryInvForStay.isWithoutGst === true ||
        (existingPrimaryInvForStay.gstRate !== undefined && Number(existingPrimaryInvForStay.gstRate) <= 0) ||
        (existingPrimaryInvForStay.gstRate === undefined && Number(existingPrimaryInvForStay.gst || 0) <= 0)
      : false;
    const requestedCheckInNoGst = checkInGstMode === 'non_gst' || gstPercent <= 0;
    const mustCreateSeparateInvAtCheckIn =
      Boolean(existingPrimaryInvForStay) && !editingCheckIn && existingInvIsNoGst !== requestedCheckInNoGst;

    const totalCollected = advanceAmount + effectiveDeskReceivedNow + preservedInStayPaidSum;
    const activeConditions = normalizeInvoiceConditions(hotelSettings?.invoiceConditions, {
      ...hotelSettings,
      isGstEnabled: hotelSettings?.isGstEnabled ?? true,
      defaultGstRate: gstPercent
    });

    const evalResult = evaluateAndBuildInvoice({
      hotelId: activeHotelId,
      hotelSettings,
      booking: effectiveBooking,
      checkin: newCheckIn,
      rooms,
      waterBottles,
      posOrders,
      existingInvoices: invoices || [],
      conditions: activeConditions,
      isManualAction: true,
      triggerContext: 'checkin',
      invoiceType: requestedCheckInNoGst ? 'Bill of Supply' : 'Booking Invoice',
      overrideGstRate: gstPercent,
      overrideDiscount: (discountEnabled || manualDiscount > 0 || settlementEnabled) ? totalEffectiveDiscount : 0,
      overrideAdvancePaid: totalCollected,
      overridePaymentMethod: String(resolvedSummaryPaymentMethod),
      createSeparateInvoice: mustCreateSeparateInvAtCheckIn,
      parentInvoiceId: mustCreateSeparateInvAtCheckIn ? existingPrimaryInvForStay?.id : undefined,
    });

    const existingPrimaryIsFinalized = Boolean(
      existingPrimaryInvForStay &&
        (existingPrimaryInvForStay.isFinalInvoice === true ||
          existingPrimaryInvForStay.invoiceStatus === 'Finalized')
    );

    if (!isNcStay && evalResult.invoice && onUpdateInvoices && (!existingPrimaryIsFinalized || mustCreateSeparateInvAtCheckIn)) {
      const invToSave: Invoice = {
        ...evalResult.invoice,
        hotelId: activeHotelId,
        advancePaid: totalCollected,
        amountPaid: totalCollected,
        pendingAmount: Math.max(0, parseFloat(((evalResult.invoice.finalAmount || finalAmount) - totalCollected).toFixed(2))),
        isPaid: (evalResult.invoice.finalAmount || finalAmount) - totalCollected <= 0,
        paymentStatus:
          (evalResult.invoice.finalAmount || finalAmount) - totalCollected <= 0
            ? 'Paid'
            : totalCollected > 0
            ? 'Partially Paid'
            : 'Unpaid',
        paymentMethod: resolvedSummaryPaymentMethod,
        ...(initialPayments.length >= 1
          ? {
              paymentHistory: initialPayments
                .filter(p => p && Number(p.amount) > 0)
                .map(p => ({
                  id: p.id,
                  amount: Number(p.amount) || 0,
                  paymentMethod: String(p.paymentMethod || 'Cash') as any,
                  date: String((p as any).date || getTodayDateStr()).slice(0, 10),
                  notes: p.notes,
                })),
            }
          : {}),
      };
      const updatedInvoicesList = mustCreateSeparateInvAtCheckIn
        ? [invToSave, ...(invoices || [])]
        : [
            ...(invoices || []).filter(
              i =>
                i.id !== invToSave.id &&
                (Boolean(i.isSeparateInvoice) || i.bookingId !== newCheckIn.id)
            ),
            invToSave
          ];
      onUpdateInvoices(updatedInvoicesList);
    }

    // Water Bottle (Complimentary + Chargeable) inventory deduction & logging
    if (!editingCheckIn && totalRequestedWaterBottles > 0) {
      if (waterBottleInventoryProduct && onUpdateInventoryProducts) {
        const prevStock = Number(waterBottleInventoryProduct.currentStock) || 0;
        const newStock = Math.max(0, prevStock - totalRequestedWaterBottles);
        const minAlert = Number((waterBottleInventoryProduct as any).minStockAlert ?? 5) || 5;
        const newStatus: InventoryProduct['status'] =
          newStock <= 0 ? 'Out of Stock' : newStock <= minAlert ? 'Low Stock' : 'In Stock';

        onUpdateInventoryProducts(
          (inventoryProducts || []).map(p =>
            p.id === waterBottleInventoryProduct.id
              ? { ...p, currentStock: newStock, status: newStatus, lastUpdated: new Date().toISOString() }
              : p
          )
        );

        if (onUpdateInventoryMovements && inventoryStockMovements) {
          const noteParts: string[] = [];
          if (complimentaryWaterBottles > 0) noteParts.push(`${complimentaryWaterBottles} Complimentary`);
          if (chargeableWaterBottles > 0) noteParts.push(`${chargeableWaterBottles} Chargeable @ ₹${effectiveChargeableWaterRate}`);
          const movement = {
            id: `MOV-WB-CI-${Date.now()}`,
            productId: waterBottleInventoryProduct.id,
            productName: waterBottleInventoryProduct.name,
            type: 'OUT' as const,
            quantity: totalRequestedWaterBottles,
            previousStock: prevStock,
            newStock,
            date: checkInDate,
            time: new Date().toLocaleTimeString(),
            referenceType: 'Housekeeping' as any,
            referenceId: newCheckIn.id,
            notes: `Water Bottles (${noteParts.join(' + ')}) issued at Check-In for Room ${primaryRoom} (${guestName})`,
            performedBy: autoDetectedCheckedInBy,
            hotelId: activeHotelId
          } as unknown as InventoryStockMovement;
          onUpdateInventoryMovements([movement, ...inventoryStockMovements]);
        }

        if (onUpdateWaterBottles && waterBottles) {
          const newWbRecords: WaterBottleRecord[] = [];
          if (complimentaryWaterBottles > 0) {
            newWbRecords.push({
              id: `WB-COMP-${Date.now()}`,
              hotelId: activeHotelId,
              roomNumber: primaryRoom,
              guestName,
              checkInId: newCheckIn.id,
              checkinId: newCheckIn.id,
              bookingId: effectiveBooking?.id,
              quantity: complimentaryWaterBottles,
              type: 'Complimentary',
              isChargeable: false,
              unitPrice: 0,
              totalAmount: 0,
              chargeAmount: 0,
              date: checkInDate,
              dateTime: `${checkInDate} ${arrivalTime}`,
              deliveredBy: autoDetectedCheckedInBy,
            } as WaterBottleRecord);
          }
          if (chargeableWaterBottles > 0) {
            newWbRecords.push({
              id: chgWaterRecordId || `WB-CHG-${Date.now() + 1}`,
              hotelId: activeHotelId,
              roomNumber: primaryRoom,
              guestName,
              checkInId: newCheckIn.id,
              checkinId: newCheckIn.id,
              bookingId: effectiveBooking?.id,
              quantity: chargeableWaterBottles,
              extraChargeableCount: chargeableWaterBottles,
              type: 'Chargeable',
              isChargeable: true,
              unitPrice: effectiveChargeableWaterRate,
              ratePerBottle: effectiveChargeableWaterRate,
              totalAmount: chargeableWaterTotal,
              chargeAmount: chargeableWaterTotal,
              date: checkInDate,
              dateTime: `${checkInDate} ${arrivalTime}`,
              deliveredBy: autoDetectedCheckedInBy,
            } as WaterBottleRecord);
          }
          if (newWbRecords.length > 0) {
            onUpdateWaterBottles([...newWbRecords, ...waterBottles]);
          }
        }

        if (newStock === 0) {
          showToast('Check-In completed! Note: Water Bottle stock in Inventory is now 0 — use "+ Add Water Stock" or Inventory Store to restock.', 'warning');
        } else if (newStock <= minAlert) {
          showToast(`Low Stock Alert: Only ${newStock} water bottle(s) remaining in Inventory.`, 'warning');
        }
      }
    }
    onAddAuditLog(
      editingCheckIn
        ? 'Guest Stay / Walk-In Record Edited'
        : effectiveBooking
        ? 'Advance Reservation Checked In'
        : 'Walk-In Guest Checked In',
      editingCheckIn
        ? `Updated stay details for ${guestName} (${newCheckIn.id}) in Room ${allocatedRoomNumbers.join(', ')} [By ${autoDetectedCheckedInBy}].`
        : `Guest ${guestName} (${newCheckIn.id}) checked in to Room ${allocatedRoomNumbers.join(', ')} for ${stayNights} night(s) [By ${autoDetectedCheckedInBy} at ${resolvedCheckInTimestamp}].`
    );
    }

    if (editingCheckIn) {
      showToast(`Stay & Walk-In details updated for ${guestName} (Room ${primaryRoom}).`, 'success');
    } else if (effectiveBooking) {
      showToast(`Advance Reservation Check-In completed for ${guestName} (Room ${primaryRoom})!`, 'success');
    } else {
      showToast(`Walk-In Guest ${guestName} directly checked in to Room ${primaryRoom}!`, 'success');
    }

    if (!editingCheckIn) {
      const hallNo = finalizeBanquetHall(effectiveBooking?.id || authoritativeCheckInResult.id, guestName.trim(), mobile.trim());
      if (hallNo) showToast(`Banquet hall booked (${hallNo}). Hall rent and food are on this guest's room bill.`, 'success');
    }

    // Set printable card active & inline confirmation after backend check
    setActivePrintDocument(authoritativeCheckInResult);
    setInlineBookingSuccess({
      id: authoritativeCheckInResult.id,
      actionLabel: editingCheckIn
        ? 'Stay Updated'
        : effectiveBooking
        ? 'Reservation Check-In Completed'
        : 'Guest Checked In',
      guestName: authoritativeCheckInResult.guestName,
      roomsLabel: authoritativeCheckInResult.roomNumber,
      checkInDate: authoritativeCheckInResult.checkInDate,
      checkOutDate: authoritativeCheckInResult.checkOutDate,
      totalAmount: authoritativeCheckInResult.totalAmount || finalAmount,
      paidAmount: Number(authoritativeCheckInResult.advanceAmount || 0) + Number(authoritativeCheckInResult.cashAmountPaid || 0) + Number(authoritativeCheckInResult.onlineAmountPaid || 0),
      status: 'Checked-In',
      bookingCategory,
    });
    // Save the profile independently of check-in confirmation.
    // Authoritative check-in already returns /api/media/... URLs for uploaded photos.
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
      idProofFileData: authoritativeCheckInResult.idProofFileData || idProofFileData,
      idProofBackFileName,
      idProofBackFileData: authoritativeCheckInResult.idProofBackFileData || idProofBackFileData,
    });
    setSelectedBooking(null);
    setActiveSessionBookingId(null);
    activeSessionCategoryRef.current = '';
    setEditingCheckIn(null);
    setIsViewOnly(false);
    setIsNcStay(false);
    setLoadedExtraChargeIds([]);
    setLoadedPaymentIds([]);
    setLoadedSinglePaymentMeta(null);
    setCustomExtraRows([]);
    setApplyEarlyCheckInCharge(false);
    setEarlyCheckInCustomRate('');
    setSinglePaymentRef('');
    onClearInitialEditCheckIn?.();
    setChargeableWaterBottles(0);
    setComplimentaryWaterBottles(Math.min(2, Math.max(0, availableWaterStock - totalRequestedWaterBottles)));
    setShowQuickAddWaterStock(false);
    waterRateManuallyEditedRef.current = false;
    setWalkInIdSeed(Number(String(Date.now()).slice(-6)) + 1);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Reset fields
    setGuestName('');
    setMobile('');
    setEmailAddress('');
    setAddress('');
    setCity('');
    setState('');
    setCountry('India');
    setNationality('Indian');
    setCompanyName('');
    setGstNumber('');
    setIdProofFileName('');
    setIdProofFileData('');
    setIdProofBackFileName('');
    setIdProofBackFileData('');
    setIdTypeLabel('');
    setIdType('Aadhaar');
    setIdNumber('');
    setSecondaryGuests([]);
    setSelectedRoomNumber('');
    setApplyExtraPersonCharge(false);
    setManualExtraPaxCount('');
    setAdults(effectiveMode === 'walkin' ? 2 : '');
    setChildren(effectiveMode === 'walkin' ? 0 : '');
    setSelectedServiceIds([]);
    model.resetBanquetHall?.();
    setOtherCharges(0);
    setAdvanceAmount(0);
    setPaidAmount(0);
    setManualDiscount(0);
    setDiscountEnabled(false);
    setDiscountInputValue(0);
    setSettlementEnabled(false);
    setSettlementAdjustmentInput(0);
    setSettlementTargetInput('');
    setSettlementReason('');
    setIsHybridCheckInPay(false);
    setCheckInSplitRows([
      { id: 'chk-split-1', method: 'Cash', amount: 0, reference: '' },
      { id: 'chk-split-2', method: 'UPI', amount: 0, reference: '' },
    ]);
    setWizardStep(1);
    setHasExtraBed(false);
    setExtraBedCount(1);
    setExtraBedRate(500);
    setExtraBedNightsOverride('');
    setApplyExtraPersonCharge(false);
    setExtraPersonQty(1);
    setExtraPersonRateOverride('');
    setExtraPersonNightsOverride('');
    setManualExtraPaxCount('');
    setIsCFormRequired(false);
    setGroupRooms([]);
    setGroupName('');
    setGroupBookingId(`GRP-BKG-${Math.floor(1000 + Math.random() * 9000)}`);
    setDob('');
    setComingFrom('');
    setGoingTo('');
    setTourNo('');
    setArrivalDateInIndia('');
    setDurationOfStayInIndia('');
    setMaleCount(1);
    setFemaleCount(1);
    setChildCount(0);
    setMealPlan('EP');
    setVoucherNumber('');
    setSelectedAgentId('');
    setCommissionType('percentage');
    setCommissionValue(0);
    setGuestSignatureData('');
    setReceptionistSignatureData('');
    setWalkInReservationLookup('');
    paymentDateManualRef.current = false;
    walkInBookingDateManualRef.current = false;
    setPaymentDate(getTodayDateStr());
    setWalkInBookingDate(getTodayDateStr());
    setWizardStep(1);
    setPrimaryGender('');
    setServiceQtyMap({});
    setCustomAddonLabel('');
    setCustomAddonQty(1);
    setCustomAddonRate(0);
    setCustomAddonNotes('');
      setCustomExtraRows([]);
      setServicePriceMap({});
      setExtraPersonRateOverride('');
      userCountTouchedRef.current = false;
      extraChargeTouchedRef.current = false;
    setDiscountEnabled(false);
    setDiscountInputValue(0);
    setDiscountReason('');
    setSettlementEnabled(false);
    setSettlementAdjustmentInput(0);
    setSettlementTargetInput('');
    setSettlementReason('');
    setIsHybridCheckInPay(false);
    setCheckInSplitRows([
      { id: 'ci-sp-1', method: 'Cash', amount: '', ref: '' },
      { id: 'ci-sp-2', method: 'UPI', amount: '', ref: '' },
    ]);
    setSinglePaymentRef('');
    setWalkInBookingSource('Walk-in');
    setWalkInBookingStatus('Confirmed');
    setWalkInIdSeed(Number(String(Date.now()).slice(-6)));
    } finally {
      setIsSubmittingAction(false);
    }
  };

  return {
    ...model,
    handleSaveCheckIn,
  };
}
