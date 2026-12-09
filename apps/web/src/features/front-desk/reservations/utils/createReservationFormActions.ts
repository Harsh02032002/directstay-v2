import { Booking, RoomCategory, PaymentMethod, TravelAgent, BookedRoom } from '@directstay/shared/types/pms';
import { getCurrentTimeStr } from '@directstay/shared/dates/stayTimeUtils';
import { showToast } from '@directstay/shared/lib/toast';
import { getFutureDateStr, getTodayDateStr } from '../utils/reservationDates';
import type { createReservationInvoiceActions } from '../utils/createReservationInvoiceActions';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function createReservationFormActions(model: ReturnType<typeof createReservationInvoiceActions>) {
  const {
    selectedRoomNumber, rooms, roomType, setDoubleRate, setSingleRate, occupancyType, setRoomPrice,
    setBookingPrice, computeAutoPriceForStay, calNights, adults, children, hasExtraBed, extraBedCount,
    extraBedRate, checkInDate, multiRoomSelections, setMultiRoomSelections, setAdults, quickAgentName,
    hotelSettings, quickAgencyName, quickAgentMobile, quickAgentCommType, quickAgentCommVal,
    onUpdateTravelAgents, travelAgents, setSelectedAgentId, setCommissionType, setCommissionValue,
    setBookingSource, setShowQuickAddAgent, setQuickAgentName, setQuickAgencyName, setQuickAgentMobile,
    setRoomType, setSelectedRoomNumber, calNightsForDates, checkOutDate, isMultiRoomMode, setCheckInDate,
    setCheckOutDate, editingBooking, bookingPrice, roomPrice, activeMatchedRoom, setIsFormOpen,
    setEditingBooking, setFormStep, setBookingDateInput, setGuestName, setMobile, setEmail,
    setAadhaarNumber, setAddress, setNationality, setCompanyName, setGstNumber, setPurposeOfVisit,
    setStayHours, setCheckInTime, setCheckOutTime, setChildren, setMaleCount, setFemaleCount,
    setChildCount, setMealPlan, setOccupancyType, setHasExtraBed, setExtraBedCount, setExtraBedRate,
    setNumberOfRooms, setIsMultiRoomMode, setVoucherNumber, setBookingStatus, setBookingGstRate,
    configuredDefaultGst, setBookingGstMode, setAdvanceAmount, setIsHybridAdvance, setAdvanceSplitRows,
    setSelectedServiceIds, setPaymentMethod, setTransactionId, setNotes, setFormError, setCustomBookingId,
    bookings, invoices,
  } = model;

  const handleRenewReservationPrice = () => {
    const matchedRoom = selectedRoomNumber ? rooms.find(r => r.number === selectedRoomNumber) : rooms.find(r => r.category === roomType);
    const catDefault = matchedRoom?.rate || 2000;
    setDoubleRate(catDefault);
    const sgl = Math.max(0, catDefault - 200);
    setSingleRate(sgl);
    const curRate = occupancyType === 'Single' ? sgl : catDefault;
    setRoomPrice(curRate);
    setBookingPrice(
      computeAutoPriceForStay(curRate, Math.max(1, calNights()), Number(adults) || 1, Number(children) || 0, matchedRoom, hasExtraBed, extraBedCount, extraBedRate)
    );
    showToast(`Reservation rate renewed to standard catalog rate (₹${catDefault}/night).`, 'info');
  };

  const syncMultiRoomBookingPrice = (nextMultiRooms: BookedRoom[], nightsCount: number = Math.max(1, calNights())) => {
    const nightly = nextMultiRooms.reduce((sum, mr) => {
      const rmRate = Number(mr.rate) || 0;
      const exBed = mr.hasExtraBed ? (Math.max(1, Number(mr.extraBedCount) || 1) * (Number(mr.extraBedRate) || 0)) : 0;
      return sum + rmRate + exBed;
    }, 0);
    if (nightly > 0) {
      setBookingPrice(nightly * Math.max(1, nightsCount));
    }
  };

  // Room management and multi-room functions are declared below next to isRoomAvailableForReservation

  const handleNightsInputChange = (rawNights: number) => {
    const nightsVal = Math.max(1, Math.min(365, Math.floor(rawNights) || 1));
    const nextOut = getFutureDateStr(nightsVal, checkInDate);
    handleCheckOutDateChange(nextOut);
  };

  const updateMultiRoomEntry = (roomNum: string, updates: Partial<BookedRoom>) => {
    const next = multiRoomSelections.map(mr => (mr.roomNumber === roomNum ? { ...mr, ...updates } : mr));
    setMultiRoomSelections(next);
    if (updates.guestsCount !== undefined) {
      const totalGuestsAcrossRooms = next.reduce((s, r) => s + (Number(r.guestsCount) || 1), 0);
      if (totalGuestsAcrossRooms > 0) setAdults(totalGuestsAcrossRooms);
    }
    syncMultiRoomBookingPrice(next);
  };

  const handleQuickAddTravelAgent = () => {
    if (!quickAgentName.trim()) {
      showToast('Please enter the Travel Agent name.', 'warning');
      return;
    }
    const newAgent: TravelAgent = {
      id: `AGT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      hotelId: hotelSettings?.id,
      name: quickAgentName.trim(),
      agencyName: quickAgencyName.trim() || quickAgentName.trim(),
      mobile: quickAgentMobile.trim() || '',
      commissionType: quickAgentCommType,
      commissionValue: Math.max(0, Number(quickAgentCommVal) || 0),
      status: 'Active',
      createdAt: getTodayIst(),
    };
    if (onUpdateTravelAgents) {
      onUpdateTravelAgents([newAgent, ...travelAgents]);
    }
    setSelectedAgentId(newAgent.id);
    setCommissionType(newAgent.commissionType);
    setCommissionValue(newAgent.commissionValue);
    setBookingSource('Travel Agent');
    setShowQuickAddAgent(false);
    setQuickAgentName('');
    setQuickAgencyName('');
    setQuickAgentMobile('');
    showToast(`Travel Agent "${newAgent.name}" added and selected!`, 'success');
  };

  // Helper to sync prices when room type is changed
  const handleRoomTypeChange = (category: RoomCategory) => {
    setRoomType(category);
    const matchingRooms = rooms.filter(r => r.category === category);
    const firstRm = matchingRooms[0];
    const defaultRate = firstRm?.rate || 2000;
    setRoomPrice(defaultRate);
    setDoubleRate(defaultRate);
    setSingleRate(Math.max(0, defaultRate - 200));
    if (selectedRoomNumber && !matchingRooms.some(r => r.number === selectedRoomNumber)) {
      setSelectedRoomNumber(firstRm?.number || '');
    }
    const nightsCount = calNightsForDates(checkInDate, checkOutDate);
    if (!isMultiRoomMode) {
      setBookingPrice(computeAutoPriceForStay(defaultRate, nightsCount, Number(adults) || 1, Number(children) || 0, firstRm));
    }
  };

  // Sync pricing when dates change without resetting custom user tariffs or edited booking prices
  const handleCheckInDateChange = (val: string) => {
    let cleanVal = val;
    setCheckInDate(cleanVal);
    let effectiveOut = checkOutDate;
    if (!effectiveOut || effectiveOut <= cleanVal) {
      effectiveOut = getFutureDateStr(1, cleanVal);
      setCheckOutDate(effectiveOut);
    }
    const nightsCount = Math.max(1, calNightsForDates(cleanVal, effectiveOut));

    // Preserve existing negotiated booking price when duration has not changed
    if (editingBooking) {
      return;
    }

    if (bookingPrice > 0 && nightsCount > 0) {
      // Stay length is preserved, keep user's entered price intact
      return;
    }

    if (isMultiRoomMode && multiRoomSelections.length > 0) {
      syncMultiRoomBookingPrice(multiRoomSelections, nightsCount);
    } else {
      setBookingPrice(computeAutoPriceForStay(roomPrice, nightsCount, Number(adults) || 1, Number(children) || 0, activeMatchedRoom));
    }
  };

  const handleCheckOutDateBlur = () => {
    if (checkOutDate && checkInDate && checkOutDate < checkInDate) {
      setCheckOutDate(checkInDate);
      showToast('Departure date cannot be before Arrival date.', 'warning');
    }
  };

  const handleCheckOutDateChange = (val: string) => {
    const prevNights = calNightsForDates(checkInDate, checkOutDate);
    setCheckOutDate(val);
    if (!val || (checkInDate && val < checkInDate)) {
      // Allow mid-typing intermediate digits (e.g. typing "2" then "1" for 21st) without snapping back
      return;
    }
    const nightsCount = calNightsForDates(checkInDate, val);

    if (editingBooking) {
      if (nightsCount !== prevNights && prevNights > 0 && bookingPrice > 0) {
        const customPerNight = Math.round(bookingPrice / prevNights);
        setBookingPrice(customPerNight * Math.max(1, nightsCount));
      }
      return;
    }

    if (nightsCount === prevNights && bookingPrice > 0) {
      return;
    }

    if (isMultiRoomMode && multiRoomSelections.length > 0) {
      syncMultiRoomBookingPrice(multiRoomSelections, nightsCount);
    } else {
      const customRate = (bookingPrice > 0 && prevNights > 0 && bookingPrice !== computeAutoPriceForStay(roomPrice, prevNights, Number(adults) || 1, Number(children) || 0, activeMatchedRoom))
        ? Math.round(bookingPrice / prevNights)
        : roomPrice;
      setBookingPrice(computeAutoPriceForStay(customRate, nightsCount, Number(adults) || 1, Number(children) || 0, activeMatchedRoom));
    }
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingBooking(null);
    setFormStep(1);
    setBookingDateInput(getTodayDateStr());
    setGuestName('');
    setMobile('');
    setEmail('');
    setAadhaarNumber('');
    setAddress('');
    setNationality('Indian');
    setCompanyName('');
    setGstNumber('');
    setPurposeOfVisit('Personal / Leisure');
    setCheckInDate(getTodayDateStr());
    setCheckOutDate(getFutureDateStr(1));
    setStayHours('');
    setCheckInTime(getCurrentTimeStr());
    setCheckOutTime(hotelSettings?.checkOutTime || '11:00 AM');
    setRoomType('Standard');
    setSelectedRoomNumber('');
    setAdults(2);
    setChildren(0);
    setMaleCount(1);
    setFemaleCount(1);
    setChildCount(0);
    setMealPlan('EP');
    setOccupancyType('Double');
    setSingleRate(1800);
    setDoubleRate(2000);
    setHasExtraBed(false);
    setExtraBedCount(1);
    setExtraBedRate(500);
    setNumberOfRooms(1);
    setIsMultiRoomMode(false);
    setMultiRoomSelections([]);
    setSelectedAgentId('');
    setCommissionType('percentage');
    setCommissionValue(0);
    setShowQuickAddAgent(false);
    setVoucherNumber('');
    setBookingSource('Direct');
    setBookingStatus('In Process');
    setRoomPrice(2000);
    setBookingPrice(2000);
    setBookingGstRate(configuredDefaultGst);
    setBookingGstMode(
      hotelSettings?.isGstEnabled === false
        ? 'non_gst'
        : hotelSettings?.roomRateIncludesGst
        ? 'including_gst'
        : 'gst_extra'
    );
    setAdvanceAmount(0);
    setIsHybridAdvance(false);
    setAdvanceSplitRows([
      { id: 'adv-sp-1', method: 'Cash', amount: '', ref: '' },
      { id: 'adv-sp-2', method: 'UPI', amount: '', ref: '' },
    ]);
    setSelectedServiceIds([]);
    setPaymentMethod('Cash');
    setTransactionId('');
    setNotes('');
    setFormError('');
  };

  const handleEditClick = (bk: Booking) => {
    setEditingBooking(bk);
    setCustomBookingId(bk.id || '');
    setBookingDateInput(bk.bookingDate && /^\d{4}-\d{2}-\d{2}/.test(bk.bookingDate) ? bk.bookingDate.slice(0, 10) : getTodayDateStr());
    setGuestName(bk.guestName || '');
    setMobile(bk.mobile || '');
    setEmail(bk.email || '');
    setAadhaarNumber(bk.aadhaarNumber || '');
    setAddress(bk.address || '');
    setNationality(bk.nationality || 'Indian');
    setCompanyName(bk.companyName || '');
    setGstNumber(bk.gstNumber || '');
    setPurposeOfVisit(bk.purposeOfVisit || 'Personal / Leisure');
    setCheckInDate(bk.checkInDate || getTodayDateStr());
    setCheckOutDate(bk.checkOutDate || getFutureDateStr(1));
    setCheckInTime(bk.checkInTime || getCurrentTimeStr());
    setCheckOutTime(bk.checkOutTime || hotelSettings?.checkOutTime || '11:00 AM');
    setRoomType(bk.roomType || 'Standard');
    setSelectedRoomNumber(bk.roomNumber && !bk.roomNumber.includes(',') ? bk.roomNumber : '');
    const ad = bk.adults ?? 2;
    const ch = bk.children ?? 0;
    setAdults(ad);
    setChildren(ch);
    setMaleCount(bk.maleCount ?? Math.ceil(ad / 2));
    setFemaleCount(bk.femaleCount ?? Math.floor(ad / 2));
    setChildCount(bk.childCount ?? ch);
    setMealPlan(bk.mealPlan || 'EP');
    setOccupancyType(bk.occupancyType || 'Double');
    setHasExtraBed(Boolean(bk.hasExtraBed));
    setExtraBedCount(bk.extraBedCount || 1);
    setExtraBedRate(bk.extraBedRate || 500);
    if (Array.isArray(bk.bookedRooms) && bk.bookedRooms.length > 1) {
      setNumberOfRooms(bk.bookedRooms.length);
      setIsMultiRoomMode(true);
      setMultiRoomSelections(bk.bookedRooms);
    } else {
      setNumberOfRooms(1);
      setIsMultiRoomMode(false);
      setMultiRoomSelections([]);
    }
    setSelectedAgentId(bk.travelAgentId || '');
    setCommissionType(bk.commissionType || 'percentage');
    setCommissionValue(bk.commissionValue ?? 0);
    setVoucherNumber(bk.voucherNumber || '');
    setBookingSource(bk.bookingSource || 'Direct');
    setBookingStatus(bk.status || (Number(bk.advanceAmount || 0) > 0 ? 'Confirmed' : 'In Process'));
    setStayHours(bk.stayHours || '');
    const roomObj = rooms.find(r => r.number === bk.roomNumber) || rooms.find(r => r.category === bk.roomType);
    const rate = roomObj?.rate || 2000;
    setRoomPrice(rate);
    setSingleRate(bk.singleRate || Math.max(0, rate - 200));
    setDoubleRate(bk.doubleRate || rate);
    const nightsCount = bk.nights || calNightsForDates(bk.checkInDate, bk.checkOutDate) || 1;
    setBookingPrice(bk.bookingAmount || rate * nightsCount);
    const isBkWithoutGst = bk.isWithoutGst === true || (bk.gstRate !== undefined && Number(bk.gstRate) <= 0);
    setBookingGstRate(
      isBkWithoutGst
        ? 0
        : configuredDefaultGst > 0
        ? configuredDefaultGst
        : Number(bk.gstRate) || 5
    );
    setBookingGstMode(
      isBkWithoutGst
        ? 'non_gst'
        : bk.roomRateIncludesGst
        ? 'including_gst'
        : 'gst_extra'
    );
    setSelectedServiceIds((bk.bookedServices || []).map(s => String(s.serviceId)));
    setAdvanceAmount(bk.advanceAmount || 0);
    const existingAdvPays: any[] = Array.isArray((bk as any).payments) ? (bk as any).payments : [];
    if (existingAdvPays.length > 1) {
      setIsHybridAdvance(true);
      setAdvanceSplitRows(
        existingAdvPays.map((p, idx) => ({
          id: String(p.id || `adv-sp-${idx + 1}`),
          method: (p.paymentMethod || 'Cash') as PaymentMethod,
          amount: Number(p.amount) || 0,
          ref: String(p.transactionId || p.reference || ''),
        }))
      );
      setPaymentMethod((existingAdvPays[0]?.paymentMethod || bk.paymentMethod || 'Cash') as PaymentMethod);
    } else {
      setIsHybridAdvance(false);
      setAdvanceSplitRows([
        { id: 'adv-sp-1', method: 'Cash', amount: '', ref: '' },
        { id: 'adv-sp-2', method: 'UPI', amount: '', ref: '' },
      ]);
      setPaymentMethod(bk.paymentMethod || 'Cash');
    }
    setTransactionId(bk.transactionId || '');
    setNotes(bk.notes || '');
    setFormError('');
    setFormStep(1);
    setIsFormOpen(true);
  };

  const dynamicCategories = Array.from(
    new Set(rooms.map(r => r.category).filter((c): c is RoomCategory => Boolean(c)))
  );

  const generateNextReservationId = () => {
    const allIdPool = new Set([
      ...bookings.map(b => String(b.id || '')),
      ...(invoices || []).map(inv => String(inv.bookingId || ''))
    ]);
    const tsSuffix = Number(String(Date.now()).slice(-6));
    let candidateNum = Math.max(1001, tsSuffix);
    while (allIdPool.has(`GP-BKG-${candidateNum}`)) {
      candidateNum += 1;
    }
    return `GP-BKG-${candidateNum}`;
  };

  return {
    ...model,
    generateNextReservationId, dynamicCategories, syncMultiRoomBookingPrice, handleCloseForm,
    handleEditClick, handleQuickAddTravelAgent, handleCheckInDateChange, handleCheckOutDateChange,
    handleCheckOutDateBlur, handleNightsInputChange, handleRenewReservationPrice,
  };
}
