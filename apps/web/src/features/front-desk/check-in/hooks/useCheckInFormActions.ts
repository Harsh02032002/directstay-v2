import React, { useEffect } from 'react';
import { Room } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { validateIdProofNumber } from '@directstay/shared/validation/idValidation';
import { GroupRoomItem } from '../utils/groupRoom';
import type { createExistingCheckInActions } from '../utils/createExistingCheckInActions';

export function useCheckInFormActions(model: ReturnType<typeof createExistingCheckInActions>) {
  const {
    initialEditCheckIn, initialViewOnly, handleEditCheckIn, setEditingCheckIn, setIsViewOnly, setIsNcStay,
    setLoadedExtraChargeIds, setLoadedPaymentIds, setLoadedSinglePaymentMeta, setCustomExtraRows,
    setApplyEarlyCheckInCharge, setEarlyCheckInCustomRate, setSinglePaymentRef, onClearInitialEditCheckIn,
    setGuestName, setMobile, setEmailAddress, setAddress, setCity, setState, setCountry, setNationality,
    setCompanyName, setGstNumber, setIdProofFileName, setIdProofFileData, setIdProofBackFileName,
    setIdProofBackFileData, setIdTypeLabel, setIdType, setIdNumber, setSecondaryGuests,
    setSelectedRoomNumber, setApplyExtraPersonCharge, setManualExtraPaxCount, setAdults, effectiveMode,
    setChildren, setSelectedServiceIds, setOtherCharges, setAdvanceAmount, setPaidAmount,
    setManualDiscount, setDiscountEnabled, setDiscountInputValue, setSettlementEnabled,
    setSettlementAdjustmentInput, setSettlementTargetInput, setSettlementReason, setIsHybridCheckInPay,
    setCheckInSplitRows, setWizardStep, setHasExtraBed, setExtraBedCount, setExtraBedRate,
    setExtraBedNightsOverride, setExtraPersonQty, setExtraPersonRateOverride,
    setExtraPersonNightsOverride, setIsCFormRequired, setGroupRooms, setGroupName, setDob, setComingFrom,
    setGoingTo, setTourNo, setArrivalDateInIndia, setDurationOfStayInIndia, setMaleCount, setFemaleCount,
    setChildCount, setMealPlan, setVoucherNumber, setSelectedAgentId, setCommissionType,
    setCommissionValue, setGuestSignatureData, setReceptionistSignatureData, groupRooms, rooms,
    isRoomTrulyAvailable, guestName, mobile, setQuickGroupSelectedRooms, setShowQuickGroupPicker,
    userCountTouchedRef, selectedRoomNumber, roomRate, adults, children, hasExtraBed, extraBedCount,
    extraBedRate, checkInDate, checkOutDate, setCheckInMode, editingCheckIn, idNumber, idType,
    secondaryGuests,
  } = model;

  const lastAppliedInitialEditKeyRef = React.useRef<string>('');
  useEffect(() => {
    if (!initialEditCheckIn) {
      lastAppliedInitialEditKeyRef.current = '';
      return;
    }
    const key = `${initialEditCheckIn.id}:${initialViewOnly ? 'view' : 'edit'}`;
    if (lastAppliedInitialEditKeyRef.current === key) return;
    lastAppliedInitialEditKeyRef.current = key;
    handleEditCheckIn(initialEditCheckIn, Boolean(initialViewOnly));
  }, [initialEditCheckIn, initialViewOnly]);

  const handleCancelEditCheckIn = () => {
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
      { id: 'chk-split-1', method: 'Cash', amount: 0, ref: '' },
      { id: 'chk-split-2', method: 'UPI', amount: 0, ref: '' },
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
    showToast('Edit cancelled.', 'info');
  };

  // Helper: Add multiple selected rooms to Group / Event / Corporate booking in 1 click
  const handleAddMultipleGroupRooms = (roomNumbersToAdd: string[]) => {
    const validAdds = roomNumbersToAdd
      .filter(rn => !groupRooms.some(gr => gr.roomNumber === rn))
      .map(rn => rooms.find(r => r.number === rn))
      .filter((r): r is Room => Boolean(r && isRoomTrulyAvailable(r)));
    if (validAdds.length === 0) {
      showToast('Select at least one available room to add to the group.', 'warning');
      return;
    }
    setGroupRooms(prev => [
      ...prev,
      ...validAdds.map((avail, idx) => ({
        id: `GR-${Date.now()}-${prev.length + idx + 1}`,
        roomNumber: avail.number,
        category: avail.category,
        rate: avail.rate,
        originalRate: avail.rate,
        adults: 2,
        children: 0,
        assignedGuestName: guestName ? `${guestName} (Rm ${avail.number})` : '',
        assignedGuestMobile: mobile || '',
        hasExtraBed: false,
        extraBedCount: 1,
        extraBedRate: Number(avail.extraPersonCharge) > 0 ? Number(avail.extraPersonCharge) : 500,
      })),
    ]);
    setQuickGroupSelectedRooms([]);
    setShowQuickGroupPicker(false);
    showToast(`Added ${validAdds.length} room(s) to Group Booking.`, 'success');
  };

  // Helper: convert an Individual single-room booking into a multi-room booking and add one more room
  const handleAddExtraRoomFromSingle = () => {
    userCountTouchedRef.current = true;
    const cur = rooms.find(r => r.number === selectedRoomNumber);
    const seed: GroupRoomItem[] = cur
      ? [
          {
            id: `GR-${Date.now()}-0`,
            roomNumber: cur.number,
            category: cur.category,
            rate: Number(roomRate) || cur.rate,
            originalRate: cur.rate,
            adults: Number(adults) || 2,
            children: Number(children) || 0,
            assignedGuestName: guestName,
            assignedGuestMobile: mobile,
            hasExtraBed: cur.allowExtraBed === false ? false : hasExtraBed,
            extraBedCount,
            extraBedRate,
          },
        ]
      : [];
    const next = rooms.find(r => r.number !== selectedRoomNumber && isRoomTrulyAvailable(r, checkInDate, checkOutDate));
    if (!next) {
      showToast('No other room is available for the selected dates.', 'warning');
      return;
    }
    seed.push({
      id: `GR-${Date.now()}-1`,
      roomNumber: next.number,
      category: next.category,
      rate: next.rate,
      originalRate: next.rate,
      adults: 2,
      children: 0,
      assignedGuestName: guestName ? `${guestName} (Rm ${next.number})` : '',
      assignedGuestMobile: mobile,
      hasExtraBed: false,
      extraBedCount: 1,
      extraBedRate: Number(next.extraPersonCharge) > 0 ? Number(next.extraPersonCharge) : 500,
    });
    setGroupRooms(seed);
    setCheckInMode('group');
    showToast('Extra room added. You can now manage all rooms in the rooming list.', 'success');
  };



























  const validateGuestIdsAndCorporateGstin = (): boolean => {
    const prevIdNum = editingCheckIn
      ? String(editingCheckIn.idNumber || editingCheckIn.aadhaarNumber || editingCheckIn.passportNumber || '').trim()
      : '';
    const prevIdType = editingCheckIn ? String(editingCheckIn.idType || 'Aadhaar') : '';
    const enteredId = idNumber.trim();
    const idChanged =
      !editingCheckIn || enteredId !== prevIdNum || String(idType || 'Aadhaar') !== prevIdType;

    if (enteredId && idChanged) {
      const idRes = validateIdProofNumber(idType || 'Aadhaar', enteredId, {
        guestLabel: guestName.trim() || 'Primary Guest',
      });
      if (!idRes.valid) {
        showToast(idRes.error || 'Invalid Guest ID proof number.', 'error');
        return false;
      }
    }

    for (let i = 0; i < secondaryGuests.length; i++) {
      const sg = secondaryGuests[i];
      const sgNum = String(sg.idNumber || '').trim();
      if (!sgNum) continue;
      const prevSg = editingCheckIn?.secondaryGuests?.[i];
      const sgUnchanged =
        Boolean(editingCheckIn && prevSg) &&
        String(prevSg?.idNumber || '').trim() === sgNum &&
        String(prevSg?.idType || 'Aadhaar') === String(sg.idType || 'Aadhaar');
      if (!sgUnchanged) {
        const sgRes = validateIdProofNumber(sg.idType || 'Aadhaar', sgNum, {
          guestLabel: sg.fullName?.trim() || `Companion Guest #${i + 2}`,
        });
        if (!sgRes.valid) {
          showToast(sgRes.error || 'Invalid Companion Guest ID number.', 'error');
          return false;
        }
      }
    }

    return true;
  };

  // Helper: Confirm Advance Booking / Confirm Reservation Only / Save as Draft / Add to Waitlist
  // Never sets room status to Occupied! Persists to bookings & verifies backend sync before showing inline success.

  return {
    ...model,
    validateGuestIdsAndCorporateGstin, handleCancelEditCheckIn, handleAddExtraRoomFromSingle,
    handleAddMultipleGroupRooms,
  };
}
