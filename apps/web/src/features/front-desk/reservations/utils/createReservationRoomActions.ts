import { Room, RoomCategory, BookedRoom } from '@directstay/shared/types/pms';
import { validateRoomAllocationForDates } from '../../reservationHelpers';
import { getTodayDateStr, getFutureDateStr } from '../utils/reservationDates';
import type { createReservationFormActions } from '../utils/createReservationFormActions';

export function createReservationRoomActions(model: ReturnType<typeof createReservationFormActions>) {
  const {
    segmentFilter, onCheckIn, setEditingBooking, setCustomBookingId, generateNextReservationId,
    setBookingDateInput, setGuestName, setMobile, setEmail, setAadhaarNumber, setAddress, setNationality,
    setCompanyName, setGstNumber, setPurposeOfVisit, setCheckInDate, setCheckOutDate, setStayHours,
    dynamicCategories, rooms, setRoomType, setSelectedRoomNumber, setAdults, setChildren, setMaleCount,
    setFemaleCount, setChildCount, setMealPlan, setOccupancyType, setSingleRate, setDoubleRate,
    setHasExtraBed, setExtraBedCount, setExtraBedRate, setNumberOfRooms, setIsMultiRoomMode,
    setMultiRoomSelections, setSelectedAgentId, setCommissionType, setCommissionValue,
    setShowQuickAddAgent, setVoucherNumber, setBookingSource, setBookingStatus, setRoomPrice,
    setBookingPrice, setBookingGstRate, configuredDefaultGst, setBookingGstMode, hotelSettings,
    setAdvanceAmount, setIsHybridAdvance, setAdvanceSplitRows, setSelectedServiceIds, setPaymentMethod,
    setTransactionId, setNotes, setFormStep, setFormError, setIsFormOpen, checkInDate, checkOutDate,
    editingBooking, bookings, checkins, isMultiRoomMode, multiRoomSelections, selectedRoomNumber,
    computeAutoPriceForStay, calNights, adults, children, roomType, syncMultiRoomBookingPrice,
  } = model;

  const handleNewBookingClick = () => {
    const targetCategory =
      segmentFilter === 'Event / Banquet'
        ? 'event'
        : segmentFilter === 'Group'
        ? 'group'
        : segmentFilter === 'Corporate'
        ? 'corporate'
        : 'individual';
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('pms_booking_category', targetCategory);
        window.history.pushState({}, '', '/admin/frontDesk/checkin');
        window.dispatchEvent(
          new CustomEvent('directstay:checkin-nav', {
            detail: {
              bookingCategory: targetCategory,
              checkInDate: getTodayDateStr(),
            },
          })
        );
      }
    } catch {}
    if (onCheckIn) {
      onCheckIn(null as any);
      return;
    }
    setEditingBooking(null);
    setCustomBookingId(generateNextReservationId());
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
    const firstCat = dynamicCategories[0] || ('' as RoomCategory);
    const firstRate = rooms.find(r => r.category === firstCat)?.rate || rooms[0]?.rate || 0;
    setRoomType(firstCat);
    setSelectedRoomNumber('');
    setAdults(2);
    setChildren(0);
    setMaleCount(1);
    setFemaleCount(1);
    setChildCount(0);
    setMealPlan('EP');
    setOccupancyType('Double');
    setSingleRate(Math.max(0, firstRate - 200));
    setDoubleRate(firstRate);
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
    setRoomPrice(firstRate);
    setBookingPrice(firstRate);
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
    setFormStep(1);
    setFormError('');
    setIsFormOpen(true);
  };

  const isRoomAvailableForReservation = (
    r: Room,
    startStr: string = checkInDate,
    endStr: string = checkOutDate,
    excludeBookingId: string | undefined = editingBooking?.id
  ): boolean => {
    const check = validateRoomAllocationForDates({
      targetRoomNumbers: [String(r.number || '').trim()],
      checkInDate: startStr,
      checkOutDate: endStr,
      excludeBookingId,
      rooms,
      bookings,
      checkins,
      todayStr: getTodayDateStr(),
    });
    return check.valid;
  };

  const findAvailableRoomForDates = (
    category: RoomCategory,
    startStr: string,
    endStr: string,
    excludeBookingId?: string
  ): Room | undefined => {
    return rooms.find(
      r => r.category === category && isRoomAvailableForReservation(r, startStr, endStr, excludeBookingId)
    );
  };

  const selectedRoomList: string[] =
    isMultiRoomMode && multiRoomSelections.length > 0
      ? multiRoomSelections.map(mr => String(mr.roomNumber).trim())
      : selectedRoomNumber
      ? selectedRoomNumber.split(',').map(s => s.trim()).filter(Boolean)
      : [];

  const categoriesForPicker = (
    dynamicCategories && dynamicCategories.length > 0
      ? dynamicCategories
      : Array.from(new Set(rooms.map(r => r.category).filter(Boolean)))
  ) as RoomCategory[];

  const handleToggleRoom = (rm: Room) => {
    const rmNum = String(rm.number).trim();
    const isPicked = selectedRoomList.includes(rmNum);
    let nextNumbers: string[];
    if (isPicked) {
      nextNumbers = selectedRoomList.filter(num => num !== rmNum);
    } else {
      nextNumbers = [...selectedRoomList, rmNum];
    }

    if (nextNumbers.length === 0) {
      setSelectedRoomNumber('');
      setIsMultiRoomMode(false);
      setMultiRoomSelections([]);
      setNumberOfRooms(1);
      const defaultRm = rooms[0];
      const rate = defaultRm?.rate || 2000;
      setRoomPrice(rate);
      setDoubleRate(rate);
      setSingleRate(Math.max(0, rate - 200));
      setBookingPrice(computeAutoPriceForStay(rate, Math.max(1, calNights()), Number(adults) || 1, Number(children) || 0, defaultRm));
    } else if (nextNumbers.length === 1) {
      const singleNum = nextNumbers[0];
      const single = rooms.find(r => String(r.number).trim() === singleNum) || rm;
      setSelectedRoomNumber(single.number);
      setRoomType(single.category);
      setIsMultiRoomMode(false);
      setMultiRoomSelections([]);
      setNumberOfRooms(1);
      const rate = Number(single.rate) || 2000;
      setRoomPrice(rate);
      setDoubleRate(rate);
      setSingleRate(Math.max(0, rate - 200));
      setBookingPrice(computeAutoPriceForStay(rate, Math.max(1, calNights()), Number(adults) || 1, Number(children) || 0, single));
    } else {
      const chosenRooms = nextNumbers.map(num => rooms.find(r => String(r.number).trim() === num)).filter(Boolean) as Room[];
      const nextSelections: BookedRoom[] = chosenRooms.map(r => {
        const nightlyRate = Number(r.rate) || 2000;
        return {
          roomNumber: r.number,
          category: r.category,
          roomType: r.category,
          rate: nightlyRate,
          originalRate: nightlyRate,
          discountAmountOfRoom: 0,
          occupancy: 'Double' as const,
          occupancyType: 'Double' as const,
          guestsCount: 2,
          extraGuestsCount: 0,
          extraPersonChargeApplied: 0,
          totalRoomAmount: nightlyRate * Math.max(1, calNights()),
          hasExtraBed: false,
          extraBedCount: 1,
          extraBedRate: Number(r.extraPersonCharge) > 0 ? Number(r.extraPersonCharge) : 500,
        };
      });
      setSelectedRoomNumber(nextNumbers.join(', '));
      setRoomType(chosenRooms[0]?.category || roomType);
      setIsMultiRoomMode(true);
      setMultiRoomSelections(nextSelections);
      setNumberOfRooms(nextNumbers.length);
      const totalGuests = nextSelections.reduce((s, r) => s + (Number(r.guestsCount) || 1), 0);
      if (totalGuests > 0) setAdults(totalGuests);
      syncMultiRoomBookingPrice(nextSelections);
    }
  };

  const handleNumberOfRoomsChange = (rawCount: number) => {
    const count = Math.max(1, Math.min(50, Math.floor(rawCount) || 1));
    setNumberOfRooms(count);
    if (count <= 1) {
      if (selectedRoomList.length > 1) {
        const firstNum = selectedRoomList[0];
        const single = rooms.find(r => String(r.number).trim() === firstNum);
        if (single) {
          setSelectedRoomNumber(single.number);
          setRoomType(single.category);
          const rate = Number(single.rate) || 2000;
          setRoomPrice(rate);
          setDoubleRate(rate);
          setSingleRate(Math.max(0, rate - 200));
          setBookingPrice(computeAutoPriceForStay(rate, Math.max(1, calNights()), Number(adults) || 1, Number(children) || 0, single));
        }
      }
      setIsMultiRoomMode(false);
      setMultiRoomSelections([]);
      return;
    }

    setIsMultiRoomMode(true);
    const availList = rooms.filter(r => isRoomAvailableForReservation(r, checkInDate, checkOutDate, editingBooking?.id));
    let nextNums = [...selectedRoomList];
    if (nextNums.length > count) {
      nextNums = nextNums.slice(0, count);
    } else if (nextNums.length < count) {
      for (const rm of availList) {
        if (nextNums.length >= count) break;
        if (nextNums.includes(String(rm.number).trim())) continue;
        nextNums.push(String(rm.number).trim());
      }
    }
    const chosenRooms = nextNums.map(num => rooms.find(r => String(r.number).trim() === num)).filter(Boolean) as Room[];
    const nextSelections: BookedRoom[] = chosenRooms.map(r => {
      const nightlyRate = Number(r.rate) || 2000;
      return {
        roomNumber: r.number,
        category: r.category,
        roomType: r.category,
        rate: nightlyRate,
        originalRate: nightlyRate,
        discountAmountOfRoom: 0,
        occupancy: 'Double' as const,
        occupancyType: 'Double' as const,
        guestsCount: 2,
        extraGuestsCount: 0,
        extraPersonChargeApplied: 0,
        totalRoomAmount: nightlyRate * Math.max(1, calNights()),
        hasExtraBed: false,
        extraBedCount: 1,
        extraBedRate: Number(r.extraPersonCharge) > 0 ? Number(r.extraPersonCharge) : 500,
      };
    });
    setSelectedRoomNumber(nextNums.join(', '));
    if (chosenRooms[0]) setRoomType(chosenRooms[0].category);
    setMultiRoomSelections(nextSelections);
    const totalGuests = nextSelections.reduce((s, r) => s + (Number(r.guestsCount) || 1), 0);
    if (totalGuests > 0) setAdults(totalGuests);
    syncMultiRoomBookingPrice(nextSelections);
  };

  return {
    ...model,
    isRoomAvailableForReservation, findAvailableRoomForDates, handleNewBookingClick, selectedRoomList,
    handleNumberOfRoomsChange, categoriesForPicker, handleToggleRoom,
  };
}
