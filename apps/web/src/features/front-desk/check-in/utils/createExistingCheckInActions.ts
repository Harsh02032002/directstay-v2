import { GuestCheckIn, PaymentMethod } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { getTodayDateStr, getTomorrowDateStr, getCurrentTimeStr } from '../utils/checkInDates';
import type { useGuestRegistrationState } from '../hooks/useGuestRegistrationState';

export function createExistingCheckInActions(model: ReturnType<typeof useGuestRegistrationState>) {
  const {
    setGuestName, setMobile, setEmailAddress, setAddress, setCity, setState, setCountry, setNationality,
    setIdType, setIdNumber, setPurposeOfVisit, setSecondaryGuests, rooms, isRoomTrulyAvailable,
    setSelectedRoomNumber, setAdults, setChildren, setOtherCharges, setAdvanceAmount, setCheckedInBy,
    setEditingCheckIn, setIsViewOnly, setSelectedBooking, setCheckInMode, setDob, setCompanyName,
    setGstNumber, setComingFrom, setGoingTo, setTourNo, setArrivalDateInIndia, setDurationOfStayInIndia,
    setMealPlan, setVoucherNumber, setSelectedAgentId, setCommissionType, setCommissionValue,
    setMaleCount, setFemaleCount, setChildCount, setIdProofFileName, setIdProofFileData,
    setIdProofBackFileName, setIdProofBackFileData, setIdTypeLabel, setSelectedServiceIds, setRoomRate,
    setManualDiscount, setDiscountEnabled, setDiscountMode, setDiscountInputValue, setSettlementEnabled,
    setSettlementAdjustmentInput, setSettlementTargetInput, setSettlementReason, setCheckInDate,
    setCheckOutDate, setArrivalTime, setDepartureTime, setApplyEarlyCheckInCharge,
    setEarlyCheckInCustomRate, setLoadedExtraChargeIds, setCustomExtraRows, setCustomAddonLabel,
    setCustomAddonQty, setCustomAddonRate, setCustomAddonNotes, bookings, setLoadedPaymentIds,
    setLoadedSinglePaymentMeta, setIsHybridCheckInPay, setCheckInSplitRows, setPaidAmount,
    setPaymentMethod, setSinglePaymentRef, setWizardStep, invoices, setGstPercent, configuredDefaultGst,
    setCheckInGstMode, setHasExtraBed, setIsNcStay, setExtraBedCount, setExtraBedRate,
    setExtraBedNightsOverride, extraChargeTouchedRef, setApplyExtraPersonCharge, setExtraPersonQty,
    setExtraPersonRateOverride, setExtraPersonNightsOverride, setManualExtraPaxCount, loggedInUser,
    setGuestSignatureData, setReceptionistSignatureData, setGroupName, setGroupBookingId, setGroupRooms,
    setActiveSubTab,
  } = model;

  const triggerQuickFill = () => {
    const firstNames = ['Debasish', 'Chinmayee', 'Sulata', 'Saurav', 'Suchitra', 'Priyanka', 'Satyagyan'];
    const lastNames = ['Mishra', 'Pradhan', 'Nayak', 'Panigrahi', 'Patra', 'Choudhury', 'Hota'];
    const cities = ['Berhampur', 'Bhubaneswar', 'Gopalpur', 'Chhatrapur', 'Puri'];
    
    const randItem = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)];
    
    setGuestName(`${randItem(firstNames)} ${randItem(lastNames)}`);
    setMobile(`94${Math.floor(10000000 + Math.random() * 90000000)}`);
    setEmailAddress('guest.pavilion@gmail.com');
    setAddress(`Ganesh Nagar, Courtpeta 3rd Lane, near Engineering School`);
    setCity(randItem(cities));
    setState('Odisha');
    setCountry('India');
    setNationality('Indian');
    setIdType('Aadhaar');
    setIdNumber(`${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`);
    setPurposeOfVisit('Sightseeing');
    
    // Add secondary companion
    setSecondaryGuests([
      {
        fullName: `${randItem(firstNames)} ${randItem(lastNames)}`,
        idType: 'Driving License',
        idNumber: `OD-07-${Math.floor(1000 + Math.random() * 9000)}`,
        nationality: 'Indian'
      }
    ]);

    // Pick first available room (free from advance reservations & occupancy)
    const avail = rooms.find(r => isRoomTrulyAvailable(r));
    if (avail) {
      setSelectedRoomNumber(avail.number);
    } else {
      setSelectedRoomNumber('');
    }
    setAdults(3);
    setChildren(0);
    setOtherCharges(200);
    setAdvanceAmount(1000);
    setCheckedInBy('Raghu Sir (Owner)');
  };

  const handleEditCheckIn = (c: GuestCheckIn, viewOnlyMode = false) => {
    setEditingCheckIn(c);
    setIsViewOnly(Boolean(viewOnlyMode));
    setSelectedBooking(null);
    setCheckInMode(c.isGroupCheckIn ? 'group' : 'single');
    setGuestName(c.guestName || '');
    setDob(c.dob || '');
    setMobile(c.mobile || '');
    setEmailAddress(c.emailAddress || '');
    setAddress(c.address || '');
    setCity(c.city || '');
    setState(c.state || '');
    setCountry(c.country || 'India');
    setNationality(c.nationality || 'Indian');
    setCompanyName(c.companyName || '');
    setGstNumber(c.gstNumber || '');
    setComingFrom(c.comingFrom || '');
    setGoingTo(c.goingTo || '');
    setTourNo(c.tourNo || c.voucherNumber || '');
    setArrivalDateInIndia(c.arrivalDateInIndia || '');
    setDurationOfStayInIndia(c.durationOfStayInIndia || '');
    setMealPlan(c.mealPlan || 'EP');
    setPurposeOfVisit(c.purposeOfVisit || 'Leisure');
    setVoucherNumber(c.voucherNumber || '');
    setSelectedAgentId(c.travelAgentId || '');
    setCommissionType(c.commissionType || 'percentage');
    setCommissionValue(c.commissionValue || 0);
    setMaleCount(c.maleCount ?? 1);
    setFemaleCount(c.femaleCount ?? 1);
    setChildCount(c.childCount ?? 0);
    setIdType(c.idType || (c.passportNumber ? 'Passport' : 'Aadhaar'));
    setIdNumber(c.idNumber || c.aadhaarNumber || c.passportNumber || '');
    setIdProofFileName(c.idProofFileName || '');
    setIdProofFileData(c.idProofFileData || '');
    setIdProofBackFileName((c as any).idProofBackFileName || '');
    setIdProofBackFileData((c as any).idProofBackFileData || '');
    setIdTypeLabel((c as any).idTypeLabel || '');
    setSecondaryGuests(c.secondaryGuests || []);
    setSelectedServiceIds((c.allocatedServices || []).filter(s => String(s.id).startsWith('ALLOC-CHK-')).map(s => String(s.serviceId)));
    setSelectedRoomNumber(c.roomNumber || '');
    setRoomRate(c.roomRate || 2000);
    const loadedCheckInDisc = Number(c.discount ?? c.discountAmount ?? 0);
    setManualDiscount(loadedCheckInDisc);
    setDiscountEnabled(loadedCheckInDisc > 0);
    setDiscountMode('fixed');
    setDiscountInputValue(loadedCheckInDisc);
    setSettlementEnabled(false);
    setSettlementAdjustmentInput(0);
    setSettlementTargetInput('');
    setSettlementReason('');
    setCheckInDate(c.checkInDate || getTodayDateStr());
    setCheckOutDate(c.checkOutDate || getTomorrowDateStr());
    setArrivalTime(c.arrivalTime || getCurrentTimeStr());
    setDepartureTime(c.departureTime || '11:00 AM');
    const savedEarlyFee = Math.max(0, Number(c.earlyCheckInCharge) || 0);
    setApplyEarlyCheckInCharge(savedEarlyFee > 0);
    setEarlyCheckInCustomRate(savedEarlyFee > 0 ? savedEarlyFee : '');
    setAdults(c.adults ?? Math.max(1, (c.numGuests || 2) - (c.secondaryGuests?.length || 0)));
    setChildren(c.children ?? 0);

    // Load editable custom extra charges (non-water, non-POS, non-service-catalog) without double-counting
    const editableCustomExtras = (c.extraCharges || []).filter(ec => {
      if (!ec || Number(ec.amount) <= 0) return false;
      const idStr = String(ec.id || '');
      const catLower = String(ec.category || '').toLowerCase();
      const srcType = String((ec as any).sourceType || '').toLowerCase();
      if (
        idStr.startsWith('ALLOC-CHK-') ||
        idStr.startsWith('AUX-CHK-') ||
        idStr.startsWith('ADDON-CHK-') ||
        idStr.startsWith('EC-WB-') ||
        srcType === 'water_bottle' ||
        srcType === 'pos_order' ||
        srcType === 'guest_service' ||
        catLower.includes('water') ||
        catLower === 'food'
      ) {
        return false;
      }
      return true;
    });
    setLoadedExtraChargeIds(editableCustomExtras.map(ec => String(ec.id || '')).filter(Boolean));
    setCustomExtraRows(
      editableCustomExtras.map((ec, idx) => {
        const rawDesc = String(ec.description || ec.category || 'Extra Charge').trim();
        const qtyMatch = rawDesc.match(/^(.*?)\s*[×x]\s*(\d+)\s*$/i);
        const parsedLabel = qtyMatch ? qtyMatch[1].trim() : rawDesc;
        const parsedQty = qtyMatch ? Math.max(1, parseInt(qtyMatch[2], 10) || 1) : 1;
        const parsedAmount = Math.max(0, Number(ec.amount) || 0);
        const parsedRate = parsedQty > 1 ? Math.round((parsedAmount / parsedQty) * 100) / 100 : parsedAmount;
        return {
          id: String(ec.id || `edit-cx-${idx + 1}`),
          label: parsedLabel,
          qty: parsedQty,
          rate: parsedRate,
          sourceExtraId: String(ec.id || ''),
          sourceCategory: ec.category,
          sourceDateTime: ec.dateTime,
        };
      })
    );
    setCustomAddonLabel('');
    setCustomAddonQty(1);
    setCustomAddonRate(0);
    setCustomAddonNotes('');
    setOtherCharges(0);

    // Prefill ALL existing positive payments (Advance Deposit + Partial Payment) cleanly with zero duplication
    const linkedBookingForPayments = bookings.find(b => b.id === c.id);
    const rawStayPayments: any[] =
      Array.isArray(c.payments) && c.payments.length > 0
        ? c.payments
        : Array.isArray((linkedBookingForPayments as any)?.payments)
        ? (linkedBookingForPayments as any).payments
        : [];
    const existingPositivePayments = rawStayPayments.filter(
      p =>
        p &&
        Number(p.amount) > 0 &&
        !String(p.notes || '').toLowerCase().includes('marked as due')
    );
    if (existingPositivePayments.length >= 2) {
      setAdvanceAmount(0);
      setLoadedPaymentIds(existingPositivePayments.map(p => String(p.id || '')).filter(Boolean));
      setLoadedSinglePaymentMeta(null);
      setIsHybridCheckInPay(true);
      setCheckInSplitRows(
        existingPositivePayments.map((p, idx) => ({
          id: `chk-split-edit-${idx + 1}`,
          method: ((p as any).method || p.paymentMethod || 'Cash') as PaymentMethod,
          amount: Number(p.amount) || 0,
          ref: (p as any).referenceId || p.referenceNo || '',
          reference: (p as any).referenceId || p.referenceNo || '',
          sourcePaymentId: String(p.id || ''),
          sourceDate: String((p as any).date || p.dateTime || '').slice(0, 10) || undefined,
          sourceDateTime: p.dateTime,
          sourcePaymentType: p.paymentType,
          sourceNotes: p.notes,
        }))
      );
      setPaidAmount(existingPositivePayments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
      setPaymentMethod(((existingPositivePayments[0] as any).method || existingPositivePayments[0].paymentMethod || 'Cash') as any);
      setSinglePaymentRef('');
    } else if (existingPositivePayments.length === 1) {
      const singlePay = existingPositivePayments[0];
      setAdvanceAmount(0);
      setLoadedPaymentIds([String(singlePay.id || '')].filter(Boolean));
      setLoadedSinglePaymentMeta({
        id: String(singlePay.id || ''),
        date: String((singlePay as any).date || singlePay.dateTime || '').slice(0, 10) || undefined,
        dateTime: singlePay.dateTime,
        paymentType: singlePay.paymentType,
        notes: singlePay.notes,
      });
      setIsHybridCheckInPay(false);
      setCheckInSplitRows([
        { id: 'chk-split-1', method: 'Cash', amount: 0, ref: '' },
        { id: 'chk-split-2', method: 'UPI', amount: 0, ref: '' },
      ]);
      setPaidAmount(Number(singlePay.amount) || 0);
      setPaymentMethod(((singlePay as any).method || singlePay.paymentMethod || 'Cash') as any);
      setSinglePaymentRef((singlePay as any).referenceId || singlePay.referenceNo || '');
    } else {
      setAdvanceAmount(Number(c.advanceAmount) || 0);
      setLoadedPaymentIds([]);
      setLoadedSinglePaymentMeta(null);
      setIsHybridCheckInPay(false);
      setCheckInSplitRows([
        { id: 'chk-split-1', method: 'Cash', amount: 0, ref: '' },
        { id: 'chk-split-2', method: 'UPI', amount: 0, ref: '' },
      ]);
      setPaidAmount((Number(c.cashAmountPaid) || 0) + (Number(c.onlineAmountPaid) || 0));
      setPaymentMethod((c.paymentMethod as any) || (c.onlineAmountPaid && !c.cashAmountPaid ? 'UPI' : 'Cash'));
      setSinglePaymentRef('');
    }
    setWizardStep(1);
    const existingStayInv = (invoices || []).find(
      inv =>
        isActiveInvoice(inv) &&
        !inv.isSeparateInvoice &&
        !isSeparateFoodOnlyInvoiceRecord(inv) &&
        (inv.bookingId === c.id || inv.checkInId === c.id)
    );
    if (existingStayInv) {
      const lockedNoGst =
        existingStayInv.isWithoutGst === true ||
        (existingStayInv.gstRate !== undefined && Number(existingStayInv.gstRate) <= 0) ||
        (existingStayInv.gstRate === undefined && Number(existingStayInv.gst || 0) <= 0);
      setGstPercent(lockedNoGst ? 0 : Number(existingStayInv.gstRate) || configuredDefaultGst || 5);
      setCheckInGstMode(lockedNoGst ? 'non_gst' : (existingStayInv as any).roomRateIncludesGst ? 'including_gst' : 'gst_extra');
    } else if (c.isWithoutGst === true || (c.gstRate !== undefined && Number(c.gstRate) <= 0) || (c as any).gstInvoice === false) {
      setGstPercent(0);
      setCheckInGstMode('non_gst');
    } else if (c.roomRateIncludesGst) {
      setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : Number(c.gstRate) || 5);
      setCheckInGstMode('including_gst');
    } else {
      setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : Number(c.gstRate) || 5);
      setCheckInGstMode('gst_extra');
    }
    setHasExtraBed(!((c as any).isNc === true) && Boolean(c.hasExtraBed));
    setIsNcStay(Boolean((c as any).isNc === true));
    setExtraBedCount(Math.max(1, Number(c.extraBedCount) || 1));
    setExtraBedRate(c.extraBedRate !== undefined ? Number(c.extraBedRate) : 500);
    setExtraBedNightsOverride(c.extraBedNights ? Number(c.extraBedNights) : '');
    const linkedBkgForExtras = bookings.find(
      b => b.id === c.id || (c.bookingId && b.id === c.bookingId)
    );
    const cSavedExtraPax = Number(
      c.extraPersonChargeApplied ||
        c.extraPersonChargesApplied ||
        linkedBkgForExtras?.extraPersonChargeApplied ||
        0
    );
    const cEpRate =
      c.extraPersonRate !== undefined && Number(c.extraPersonRate) >= 0
        ? Number(c.extraPersonRate)
        : linkedBkgForExtras?.extraPersonRate !== undefined && Number(linkedBkgForExtras.extraPersonRate) >= 0
        ? Number(linkedBkgForExtras.extraPersonRate)
        : undefined;
    const cEpNights =
      Number(c.extraPersonNights || linkedBkgForExtras?.extraPersonNights || 0) || undefined;
    const cEpQtyRaw = Number(c.extraPersonCount || linkedBkgForExtras?.extraPersonCount || 0);
    const cEpQtyInferred =
      cEpQtyRaw > 0
        ? cEpQtyRaw
        : cSavedExtraPax > 0 && cEpRate && cEpRate > 0
        ? Math.max(1, Math.round(cSavedExtraPax / (cEpRate * (cEpNights || 1))))
        : 1;
    const shouldApplyExtraPax = Boolean(
      c.hasExtraPerson || linkedBkgForExtras?.hasExtraPerson || cSavedExtraPax > 0
    );
    extraChargeTouchedRef.current = true;
    setApplyExtraPersonCharge(shouldApplyExtraPax);
    setExtraPersonQty(Math.max(1, cEpQtyInferred));
    setExtraPersonRateOverride(cEpRate !== undefined ? cEpRate : '');
    setExtraPersonNightsOverride(cEpNights ? cEpNights : '');
    setManualExtraPaxCount('');
    setCheckedInBy(c.checkedInBy || loggedInUser || 'Front Desk Executive');
    setGuestSignatureData(c.guestSignatureData || '');
    setReceptionistSignatureData(c.receptionistSignatureData || '');
    if (c.isGroupCheckIn && c.bookedRooms && c.bookedRooms.length > 0) {
      setGroupName(c.groupName || `${c.guestName} Group`);
      setGroupBookingId(c.groupBookingId || c.id);
      setGroupRooms(
        c.bookedRooms.map((br, idx) => ({
          id: `GR-EDIT-${idx}`,
          roomNumber: br.roomNumber,
          category: String(br.category || 'Standard'),
          rate: br.rate || c.roomRate || 2000,
          originalRate: br.originalRate || br.rate || 2000,
          adults: br.guestsCount || 2,
          children: 0,
          assignedGuestName: br.guestName || c.guestName,
          assignedGuestMobile: br.guestMobile || c.mobile,
          hasExtraBed: Boolean(br.hasExtraBed),
          extraBedCount: br.extraBedCount || 1,
          extraBedRate: br.extraBedRate || 500
        }))
      );
    }
    setActiveSubTab('form');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    showToast(
      viewOnlyMode
        ? `Viewing Stay Details #${c.id} (${c.guestName}, Room ${c.roomNumber}) — Read-Only.`
        : `Editing Stay Record #${c.id} (${c.guestName}, Room ${c.roomNumber}).`,
      'info'
    );
  };

  // Auto-load guest stay when navigated here from In-House Roster (View or Edit button)

  return {
    ...model,
    handleEditCheckIn,
  };
}
