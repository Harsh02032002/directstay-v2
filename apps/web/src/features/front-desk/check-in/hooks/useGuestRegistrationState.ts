import React, { useState, useEffect, useMemo } from 'react';
import { fetchCustomGuests } from '../../../guests/customGuestsApi';
import { Booking, GuestCheckIn, Room, RoomCategory, SecondaryGuest, PaymentRecord, WaterBottleRecord, ExtraCharge, MealPlanType, PaymentMethod, BookingSource, BookingStatus } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { hasBookingDateOverlap } from '../../../../shared/lib/formatters';
import { calculateEarlyCheckIn } from '@directstay/shared/dates/stayTimeUtils';
import { nightAuditCheckInDate } from '@directstay/shared/billing/folioCollector';
import { BillCharge, calculateBill, normalizeBillSettings } from '@directstay/shared/billing/billCalculator';
import { calculateCheckInExtraCharges } from '../../checkInExtraCharges';
import { isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { collectStayCharges } from '@directstay/shared/billing/folioCollector';
import { useHotelPaymentModes, buildPaymentOptions } from '../../../billing/PaymentModeDetailsCard';
import { getTodayDateStr, addDaysYmd, getFutureDateStr, to12hTime, getCurrentTimeStr, getTomorrowDateStr, getIstNowParts, to24hTime } from '../utils/checkInDates';
import { GroupRoomItem } from '../utils/groupRoom';
import type { useCheckInForm } from '../hooks/useCheckInForm';
import { useOptionalAppShell } from '../../../../app/app-shell/context';
import {
  banquetBill,
  buildHallBookingRecord,
  findHallClash,
  addDaysIso,
  hallRentFor,
  hotelHalls,
  slotHours,
  timeToMin,
  SLOT_LABEL,
  type BanquetSlot,
} from '@directstay/shared/banquet/banquet';
import { hallOnlyQuote, type HallGstMode } from '@directstay/shared/banquet/hallInvoice';

export function useGuestRegistrationState(model: ReturnType<typeof useCheckInForm>) {
  const {
    currentRole, mode, onSwitchTab, selectedBooking, bookings, checkins, waterBottles, hotelSettings,
    onUpdateHotelSettings, onAddAuditLog, initialViewOnly, rooms, activeSessionBookingId,
    activeSessionCategoryRef, initialEditCheckIn, invoices, posOrders, chargeableWaterBottles,
    chargeableWaterTotal, effectiveChargeableWaterRate, travelAgents, loggedInUser,
    setActiveSessionBookingId, setSelectedBooking,
  } = model;

  const [resSearchQuery, setResSearchQuery] = useState('');
  const [hkOverrideApproved, setHkOverrideApproved] = useState(false);
  const [hkOverrideReason, setHkOverrideReason] = useState('');
  const canAuthoriseHkOverride = ['SuperAdmin', 'Owner', 'Admin', 'Manager'].includes(
    String(currentRole || '')
  );
  const isRoomDirtyForCheckIn = (r: Room): boolean => {
    const cs = String(r.cleaningStatus || '').toLowerCase();
    return (
      r.status === 'Dirty' ||
      cs === 'dirty' ||
      cs === 'in progress' ||
      cs === 'needs inspection' ||
      cs === 'inspection'
    );
  };
  const isRoomOutOfOrderForCheckIn = (r: Room): boolean => {
    const st = String(r.status || '').toLowerCase();
    return (
      st === 'maintenance' ||
      st === 'out of order' ||
      st === 'out of service' ||
      st === 'blocked'
    );
  };
  const [arrivalQueueFilter, setArrivalQueueFilter] = useState<'today' | 'all' | 'date'>('today');
  const [filterArrivalDate, setFilterArrivalDate] = useState<string>(getTodayDateStr());
  const [localMode, setLocalMode] = useState<'walkin' | 'checkin'>(mode);
  useEffect(() => {
    setLocalMode(mode);
  }, [mode]);
  const effectiveMode: 'walkin' | 'checkin' = onSwitchTab ? mode : localMode;
  const switchWorkflowTab = (target: 'walkin' | 'checkin') => {
    if (onSwitchTab) {
      onSwitchTab(target);
    } else {
      setLocalMode(target);
    }
  };
  const [checkInBookingKind, setCheckInBookingKind] = useState<'walkin' | 'reservation' | 'group'>('reservation');
  useEffect(() => {
    if (selectedBooking) {
      const hasMulti =
        (selectedBooking.bookedRooms && selectedBooking.bookedRooms.length > 1) ||
        String(selectedBooking.roomNumber || '').split(',').map(x => x.trim()).filter(Boolean).length > 1;
      setCheckInBookingKind(hasMulti ? 'group' : 'reservation');
    }
  }, [selectedBooking]);

  // Walk-In Booking Information state (Part 2.A & Part 3)
  const [walkInBookingDate, setWalkInBookingDate] = useState<string>(getTodayDateStr());
  const [walkInBookingSource, setWalkInBookingSource] = useState<BookingSource>('Walk-in');
  const [walkInBookingStatus, setWalkInBookingStatus] = useState<BookingStatus>('Confirmed');
  const [walkInReservationLookup, setWalkInReservationLookup] = useState<string>('');
  const [walkInIdSeed, setWalkInIdSeed] = useState<number>(() => Number(String(Date.now()).slice(-6)));

  const walkInPreviewBookingId = React.useMemo(() => {
    const existingIds = new Set([...bookings, ...checkins].map(item => String(item.id || '')));
    let candidateNum = Math.max(1001, walkInIdSeed);
    while (existingIds.has(`GP-BKG-${candidateNum}`)) {
      candidateNum += 1;
    }
    return `GP-BKG-${candidateNum}`;
  }, [bookings, checkins, walkInIdSeed]);

  // Optional hotel services (configured under Front Desk > Guest Services). Charged ONLY when the admin ticks them.
  const serviceCatalog = React.useMemo(
    () => (waterBottles || []).filter(w => w.recordType === 'service_catalog'),
    [waterBottles]
  );
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const serviceAmountOf = (s: WaterBottleRecord) => Math.max(0, Number(s.configuredAmount ?? s.chargeAmount ?? 0));
  const [folioFilter, setFolioFilter] = useState<'active' | 'checkedout' | 'all'>('active');
  const [folioDatePreset, setFolioDatePreset] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'all' | 'custom'>('today');
  const [folioFromDate, setFolioFromDate] = useState<string>(() => getTodayDateStr());
  const [folioToDate, setFolioToDate] = useState<string>(() => getTodayDateStr());

  const applyFolioDatePreset = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'all') => {
    setFolioDatePreset(preset);
    const today = getTodayDateStr();
    if (preset === 'all') {
      setFolioFromDate('');
      setFolioToDate('');
    } else if (preset === 'today') {
      setFolioFromDate(today);
      setFolioToDate(today);
    } else if (preset === 'yesterday') {
      const y = addDaysYmd(today, -1);
      setFolioFromDate(y);
      setFolioToDate(y);
    } else if (preset === 'this_week') {
      const w = addDaysYmd(today, -6);
      setFolioFromDate(w);
      setFolioToDate(today);
    } else if (preset === 'this_month') {
      setFolioFromDate(`${today.slice(0, 7)}-01`);
      setFolioToDate(today);
    }
  };

  const matchesFolioDate = (ci?: string, co?: string): boolean => {
    if (folioDatePreset === 'all' && !folioFromDate && !folioToDate) return true;
    const cIn = String(ci || '').slice(0, 10);
    const cOut = String(co || '').slice(0, 10);
    if (!cIn && !cOut) return folioDatePreset === 'all';
    if (folioFromDate && folioToDate && cIn && cOut) {
      return cIn <= folioToDate && cOut >= folioFromDate;
    }
    if (folioFromDate && cIn && cIn < folioFromDate && cOut && cOut < folioFromDate) return false;
    if (folioToDate && cIn && cIn > folioToDate) return false;
    return true;
  };
  const [showAllCheckedInGuests, setShowAllCheckedInGuests] = useState(false);
  
  // 1. Hotel Configuration state (direct edits)
  const [showConfig, setShowConfig] = useState(false);
  const [configLogo, setConfigLogo] = useState(hotelSettings.logoUrl);
  const [configName, setConfigName] = useState(hotelSettings.name);
  const [configAddress, setConfigAddress] = useState(hotelSettings.address);
  const [configGST, setConfigGST] = useState(hotelSettings.gstNumber);
  const [configPhone, setConfigPhone] = useState(hotelSettings.phoneNumber);
  const [configEmail, setConfigEmail] = useState(hotelSettings.emailAddress);
  const [configWebsite, setConfigWebsite] = useState(hotelSettings.website);

  useEffect(() => {
    // Sync with props when loaded/changed
    setConfigLogo(hotelSettings.logoUrl);
    setConfigName(hotelSettings.name);
    setConfigAddress(hotelSettings.address);
    setConfigGST(hotelSettings.gstNumber);
    setConfigPhone(hotelSettings.phoneNumber);
    setConfigEmail(hotelSettings.emailAddress);
    setConfigWebsite(hotelSettings.website);
  }, [hotelSettings]);

  const handleApplyBranding = () => {
    onUpdateHotelSettings({
      logoUrl: configLogo,
      name: configName,
      address: configAddress,
      gstNumber: configGST,
      phoneNumber: configPhone,
      emailAddress: configEmail,
      website: configWebsite
    });
    onAddAuditLog('Hotel Settings Updated', `Configured branding parameters: ${configName}`);
    setShowConfig(false);
  };

  // 2. Primary Guest Details state
  const [guestName, setGuestName] = useState('');
  const [dob, setDob] = useState('');
  const [mobile, setMobile] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('India');
  const [nationality, setNationality] = useState('Indian');
  const [companyName, setCompanyName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [comingFrom, setComingFrom] = useState('');
  const [goingTo, setGoingTo] = useState('');
  const [tourNo, setTourNo] = useState('');
  const [arrivalDateInIndia, setArrivalDateInIndia] = useState('');
  const [durationOfStayInIndia, setDurationOfStayInIndia] = useState('');
  const [idProofFileName, setIdProofFileName] = useState('');
  const [idProofFileData, setIdProofFileData] = useState('');
  // Back side of the ID (e.g. Aadhaar address side) and a free-text name for custom IDs (ID type "Other")
  const [idProofBackFileName, setIdProofBackFileName] = useState('');
  const [idProofBackFileData, setIdProofBackFileData] = useState('');
  const [idTypeLabel, setIdTypeLabel] = useState('');
  // Registered guest profiles now come from /api/custom-guests (cached for the guest search below)
  const customGuestsHotelId = String((hotelSettings as any)?.id || '');
  useEffect(() => {
    if (customGuestsHotelId) void fetchCustomGuests(customGuestsHotelId);
  }, [customGuestsHotelId]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // 3. ID Details state
  const [idType, setIdType] = useState('Aadhaar');
  const [idNumber, setIdNumber] = useState('');
  const [cformFromDate, setCformFromDate] = useState(() => addDaysYmd(getTodayDateStr(), -30));
  const [cformToDate, setCformToDate] = useState(() => getTodayDateStr());

  // 4. Additional Guests state (unlimited)
  const [secondaryGuests, setSecondaryGuests] = useState<SecondaryGuest[]>([]);
  const [selectedCheckInForView, setSelectedCheckInForView] = useState<GuestCheckIn | null>(null);

  const handleAddSecondaryGuest = () => {
    userCountTouchedRef.current = true;
    extraChargeTouchedRef.current = false;
    setSecondaryGuests(prev => {
      const next = [
        ...prev,
        { fullName: '', mobile: '', age: '', gender: '', idType: 'Aadhaar', idNumber: '', nationality: 'Indian' }
      ];
      setManualExtraPaxCount(next.length);
      return next;
    });
  };

  const handleRemoveSecondaryGuest = (index: number) => {
    userCountTouchedRef.current = true;
    extraChargeTouchedRef.current = false;
    setSecondaryGuests(prev => {
      const next = prev.filter((_, i) => i !== index);
      setManualExtraPaxCount(next.length);
      return next;
    });
  };

  const handleSecondaryGuestChange = (index: number, field: keyof SecondaryGuest, value: string) => {
    setSecondaryGuests(prev => prev.map((sg, i) => {
      if (i === index) {
        return { ...sg, [field]: value };
      }
      return sg;
    }));
  };

  const handleUpdateSecondaryGuest = (index: number, field: keyof SecondaryGuest, value: any) => {
    setSecondaryGuests(prev => prev.map((sg, i) => (i === index ? { ...sg, [field]: value } : sg)));
  };

  const handleSyncExtraGuestRows = (rawCount: number) => {
    const count = Math.min(20, Math.max(0, Math.floor(Number(rawCount) || 0)));
    extraChargeTouchedRef.current = false;
    setManualExtraPaxCount(count);
    setSecondaryGuests(prev => {
      if (prev.length === count) return prev;
      if (prev.length < count) {
        const added: SecondaryGuest[] = Array.from({ length: count - prev.length }, () => ({
          fullName: '',
          mobile: '',
          age: '',
          gender: '',
          idType: 'Aadhaar',
          idNumber: '',
          nationality: 'Indian',
        }));
        return [...prev, ...added];
      }
      return prev.slice(0, count);
    });
  };

  // v3 5-Step Guided Check-In Wizard, Custom Add-On, Discount/Settlement Switches & Hybrid Payment State
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [primaryGender, setPrimaryGender] = useState<string>('');
  const [serviceQtyMap, setServiceQtyMap] = useState<Record<string, number>>({});
  const [customAddonLabel, setCustomAddonLabel] = useState<string>('');
  const [customAddonQty, setCustomAddonQty] = useState<number>(1);
  const [customAddonRate, setCustomAddonRate] = useState<number>(0);
  const [customAddonNotes, setCustomAddonNotes] = useState<string>('');
  const [customExtraRows, setCustomExtraRows] = useState<
    Array<{
      id: string;
      label: string;
      qty: number | '';
      rate: number | '';
      sourceExtraId?: string;
      sourceCategory?: ExtraCharge['category'];
      sourceDateTime?: string;
    }>
  >([]);
  const [stayHours, setStayHours] = useState<number | ''>('');
  const [servicePriceMap, setServicePriceMap] = useState<Record<string, number | ''>>({});
  const [extraPersonRateOverride, setExtraPersonRateOverride] = useState<number | ''>('');
  const userCountTouchedRef = React.useRef(false);
  const extraChargeTouchedRef = React.useRef(false);
  const [discountEnabled, setDiscountEnabled] = useState<boolean>(false);
  const [discountMode, setDiscountMode] = useState<'percent' | 'fixed'>('fixed');
  const [discountInputValue, setDiscountInputValue] = useState<number>(0);
  const [discountReason, setDiscountReason] = useState<string>('');
  const [settlementEnabled, setSettlementEnabled] = useState<boolean>(false);
  const [settlementMode, setSettlementMode] = useState<'adjustment' | 'exact'>('adjustment');
  const [settlementAdjustmentInput, setSettlementAdjustmentInput] = useState<number>(0);
  const [settlementTargetInput, setSettlementTargetInput] = useState<number | ''>('');
  const [settlementReason, setSettlementReason] = useState<string>('');
  const [gstInvoiceCategory, setGstInvoiceCategory] = useState<'B2C' | 'B2B'>('B2C');
  const [isHybridCheckInPay, setIsHybridCheckInPay] = useState<boolean>(false);
  const [checkInSplitRows, setCheckInSplitRows] = useState<
    Array<{
      id: string;
      method: PaymentMethod;
      amount: number | '';
      ref: string;
      reference?: string;
      sourcePaymentId?: string;
      sourceDate?: string;
      sourceDateTime?: string;
      sourcePaymentType?: PaymentRecord['paymentType'];
      sourceNotes?: string;
    }>
  >([
    { id: 'ci-sp-1', method: 'Cash', amount: '', ref: '' },
    { id: 'ci-sp-2', method: 'UPI', amount: '', ref: '' },
  ]);
  const [singlePaymentRef, setSinglePaymentRef] = useState<string>('');
  const [isViewOnly, setIsViewOnly] = useState<boolean>(Boolean(initialViewOnly));
  const [loadedExtraChargeIds, setLoadedExtraChargeIds] = useState<string[]>([]);
  const [loadedPaymentIds, setLoadedPaymentIds] = useState<string[]>([]);
  const [loadedSinglePaymentMeta, setLoadedSinglePaymentMeta] = useState<{
    id?: string;
    date?: string;
    dateTime?: string;
    paymentType?: PaymentRecord['paymentType'];
    notes?: string;
  } | null>(null);
  const [confirmGuestChecked, setConfirmGuestChecked] = useState<boolean>(true);
  const [confirmRoomChecked, setConfirmRoomChecked] = useState<boolean>(true);

  // 5. Room Details & Pricing variables
  const [isEditBannerExpanded, setIsEditBannerExpanded] = useState<boolean>(false);
  const [selectedRoomNumber, setSelectedRoomNumber] = useState('');
  const [roomType, setRoomType] = useState('');
  const [adults, setAdults] = useState<number | ''>(mode === 'walkin' ? 2 : '');
  const [children, setChildren] = useState<number | ''>(mode === 'walkin' ? 0 : '');
  const [maleCount, setMaleCount] = useState<number>(1);
  const [femaleCount, setFemaleCount] = useState<number>(1);
  const [childCount, setChildCount] = useState<number>(0);
  const [mealPlan, setMealPlan] = useState<MealPlanType>('EP');
  const [purposeOfVisit, setPurposeOfVisit] = useState('Leisure');
  const [voucherNumber, setVoucherNumber] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [commissionType, setCommissionType] = useState<'percentage' | 'fixed'>('percentage');
  const [commissionValue, setCommissionValue] = useState<number>(0);

  // Pricing State
  const [standardRate, setStandardRate] = useState(mode === 'walkin' ? 2000 : 0);
  const [roomRate, setRoomRate] = useState(mode === 'walkin' ? 2000 : 0); // Flexible room rate per night (Check-In page starts empty until a room is chosen)
  const [manualDiscount, setManualDiscount] = useState<number>(0); // Independent discount concession (Point 8)
  const [extraPersonCharge, setExtraPersonCharge] = useState(500);
  const [baseOccupancy, setBaseOccupancy] = useState(2);
  const [editingCheckIn, setEditingCheckIn] = useState<GuestCheckIn | null>(null);

  // Renew Price: resets adjusted room tariff back to standard catalog rack rate without touching separate discount
  const handleRenewPrice = () => {
    const selectedRoom = rooms.find(r => r.number === selectedRoomNumber);
    const catalogRate = selectedRoom?.rate || standardRate || 2000;
    setRoomRate(catalogRate);
    showToast(`Room tariff reset to fixed catalog rate (₹${catalogRate}/night).`, 'info');
  };

  // Sync prefill from PMS Overview Quick Walk-In / Check-In
  useEffect(() => {
    try {
      const preselectRaw = sessionStorage.getItem('pms_preselect_room');
      if (preselectRaw) {
        sessionStorage.removeItem('pms_preselect_room');
        const parsed = JSON.parse(preselectRaw);
        if (parsed?.roomNumber) {
          setSelectedRoomNumber(String(parsed.roomNumber));
        }
        if (parsed?.roomType) {
          setRoomType(parsed.roomType as RoomCategory);
        }
        if (parsed?.rate) {
          setStandardRate(Number(parsed.rate));
          setRoomRate(Number(parsed.rate));
        }
        if (parsed?.checkInDate) {
          setCheckInDate(String(parsed.checkInDate));
          setCheckOutDate(getFutureDateStr(1, String(parsed.checkInDate)));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Sync pricing upon room selection (only when selectedRoomNumber or booking identity changes — never wipe manual edits on background polls)
  const lastSyncedSingleRoomRef = React.useRef<string>('');
  useEffect(() => {
    if (!selectedRoomNumber) {
      lastSyncedSingleRoomRef.current = '';
      if (effectiveMode !== 'walkin' && !editingCheckIn && !selectedBooking) {
        setRoomRate(0);
        setStandardRate(0);
      }
      return;
    }
    const selectedRoom = rooms.find(r => r.number === selectedRoomNumber);
    if (!selectedRoom) return;
    if (selectedRoom.allowExtraBed === false) {
      setHasExtraBed(false);
    }
    const syncKey = `${selectedRoomNumber}:${selectedBooking?.id || ''}:${editingCheckIn?.id || ''}`;
    if (lastSyncedSingleRoomRef.current === syncKey) return;
    lastSyncedSingleRoomRef.current = syncKey;

    setRoomType(selectedRoom.category);
    setStandardRate(selectedRoom.rate);
    if (editingCheckIn && editingCheckIn.roomNumber === selectedRoomNumber && editingCheckIn.roomRate) {
      setRoomRate(editingCheckIn.roomRate);
    } else if (selectedBooking && selectedBooking.roomNumber === selectedRoomNumber && (selectedBooking.roomSubtotal || selectedBooking.bookingAmount)) {
      const bNights = Math.max(1, Number(selectedBooking.nights) || 1);
      if (Number(selectedBooking.roomSubtotal) > 0) {
        setRoomRate(Math.round(Number(selectedBooking.roomSubtotal) / bNights));
      } else if (selectedBooking.bookedRooms?.[0]?.rate) {
        setRoomRate(Number(selectedBooking.bookedRooms[0].rate));
      } else {
        const embeddedBed =
          selectedBooking.hasExtraBed && (!selectedBooking.bookedRooms || selectedBooking.bookedRooms.length === 0)
            ? (Number(selectedBooking.extraBedCount) || 1) * (Number(selectedBooking.extraBedRate) || 500) * bNights
            : 0;
        const embeddedPax = Number(selectedBooking.extraPersonChargeApplied || 0);
        const embeddedEarly = Number(selectedBooking.earlyCheckInCharge || 0);
        const pureRoomTotal = Math.max(
          0,
          Number(selectedBooking.bookingAmount || 0) - embeddedBed - embeddedPax - embeddedEarly
        );
        setRoomRate(pureRoomTotal > 0 ? Math.round(pureRoomTotal / bNights) : selectedRoom.rate);
      }
    } else {
      setRoomRate(selectedRoom.rate);
    }
    // Resolve extraPersonCharge & baseOccupancy from Room, Category Definitions, or Sibling Rooms
    let catExtra = 0;
    let catBase = 0;
    let catMax = 0;
    try {
      const catHotelId = String(selectedRoom.hotelId || rooms[0]?.hotelId || 'hotel-1').trim() || 'hotel-1';
      const storedCats =
        typeof window !== 'undefined'
          ? localStorage.getItem(`directstay_room_categories:${catHotelId}`) ||
            localStorage.getItem('directstay_room_categories')
          : null;
      if (storedCats) {
        const parsed = JSON.parse(storedCats);
        if (Array.isArray(parsed)) {
          const match = parsed.find(
            (c: any) => String(c.name || '').trim().toLowerCase() === String(selectedRoom.category || '').trim().toLowerCase()
          );
          if (match) {
            catExtra = Number(match.extra || match.extraPaxFee || 0);
            catBase = Number(match.baseOcc || 0);
            catMax = Number(match.maxOcc || 0);
          }
        }
      }
    } catch {}

    const siblingRoom = rooms.find(
      r =>
        String(r.category || '').trim().toLowerCase() === String(selectedRoom.category || '').trim().toLowerCase() &&
        (Number(r.extraPersonCharge) > 0 || Number(r.baseOccupancy) > 0)
    );

    const configuredExtra =
      Number(selectedRoom.extraPersonCharge) > 0
        ? Number(selectedRoom.extraPersonCharge)
        : catExtra > 0
        ? catExtra
        : Number(siblingRoom?.extraPersonCharge) > 0
        ? Number(siblingRoom?.extraPersonCharge)
        : Number((hotelSettings as any)?.defaultExtraPersonCharge) > 0
        ? Number((hotelSettings as any).defaultExtraPersonCharge)
        : 500;

    const configuredExtraBed =
      Number((selectedRoom as any).extraBedRate) > 0
        ? Number((selectedRoom as any).extraBedRate)
        : Number(selectedRoom.extraPersonCharge) > 0
        ? Number(selectedRoom.extraPersonCharge)
        : catExtra > 0
        ? catExtra
        : Number(siblingRoom?.extraPersonCharge) > 0
        ? Number(siblingRoom?.extraPersonCharge)
        : Number((hotelSettings as any)?.defaultExtraBedRate) > 0
        ? Number((hotelSettings as any).defaultExtraBedRate)
        : configuredExtra > 0
        ? configuredExtra
        : 500;

    const resolvedBaseOcc =
      Number(selectedRoom.baseOccupancy) > 0
        ? Number(selectedRoom.baseOccupancy)
        : catBase > 0
        ? catBase
        : Number(siblingRoom?.baseOccupancy) > 0
        ? Number(siblingRoom?.baseOccupancy)
        : 2;

    setExtraPersonCharge(configuredExtra);
    const isEditingSameRoom = Boolean(
      editingCheckIn && String(editingCheckIn.roomNumber || '') === String(selectedRoomNumber || '')
    );
    const isSelectedBookingSameRoom = Boolean(
      selectedBooking && String(selectedBooking.roomNumber || '') === String(selectedRoomNumber || '')
    );
    if (isEditingSameRoom) {
      if (editingCheckIn?.extraPersonRate !== undefined && Number(editingCheckIn.extraPersonRate) >= 0) {
        setExtraPersonRateOverride(Number(editingCheckIn.extraPersonRate));
      } else {
        setExtraPersonRateOverride('');
      }
      if (editingCheckIn?.hasExtraBed && editingCheckIn.extraBedRate !== undefined) {
        setExtraBedRate(Number(editingCheckIn.extraBedRate));
      } else {
        setExtraBedRate(configuredExtraBed);
      }
      extraChargeTouchedRef.current = true;
    } else if (isSelectedBookingSameRoom) {
      if (selectedBooking?.extraPersonRate !== undefined && Number(selectedBooking.extraPersonRate) >= 0) {
        setExtraPersonRateOverride(Number(selectedBooking.extraPersonRate));
      } else {
        setExtraPersonRateOverride('');
      }
      if (selectedBooking?.hasExtraBed && selectedBooking.extraBedRate !== undefined) {
        setExtraBedRate(Number(selectedBooking.extraBedRate));
      } else {
        setExtraBedRate(configuredExtraBed);
      }
      extraChargeTouchedRef.current = Boolean(
        selectedBooking?.hasExtraPerson || Number(selectedBooking?.extraPersonChargeApplied || 0) > 0
      );
    } else {
      setExtraPersonRateOverride(''); // Autofill newly selected room's extra pax rate
      setExtraBedRate(configuredExtraBed); // Autofill newly selected room's extra bed rate
      extraChargeTouchedRef.current = false;
    }
    setBaseOccupancy(resolvedBaseOcc);
  }, [selectedRoomNumber, rooms, selectedBooking, editingCheckIn]);

  // Negotiated room rate is the direct base room tariff (e.g. ₹1800 instead of ₹2000 rack); discount applies ONLY when explicitly enabled
  const discountPerNight = discountEnabled && Number(discountInputValue) > 0
    ? Math.max(0, standardRate - roomRate)
    : 0;

  // 6. Stay Details state (Strict Asia/Kolkata timezone + hotel configured checkout time)
  const defaultHotelCheckOutTime = to12hTime(hotelSettings?.checkOutTime, '11:00 AM');
  const [checkInDate, setCheckInDate] = useState(getTodayDateStr());
  const [arrivalTime, setArrivalTime] = useState(getCurrentTimeStr());
  const [checkOutDate, setCheckOutDate] = useState(getTomorrowDateStr());
  const [departureTime, setDepartureTime] = useState(defaultHotelCheckOutTime);

  // Redesigned Single-Page Check-In / Reservation States
  const resolveBookingCategoryFromRecord = (
    rec?: any,
    fallbackBooking?: any
  ): 'individual' | 'group' | 'corporate' | 'event' => {
    const rawExplicit = String(
      rec?.bookingCategory ||
        rec?.bookingType ||
        fallbackBooking?.bookingCategory ||
        fallbackBooking?.bookingType ||
        ''
    )
      .trim()
      .toLowerCase();
    if (rawExplicit) {
      if (rawExplicit.includes('event') || rawExplicit.includes('banquet')) return 'event';
      if (rawExplicit.includes('corp')) return 'corporate';
      if (rawExplicit.includes('group')) return 'group';
      if (rawExplicit.includes('indiv')) return 'individual';
    }
    const src = rec || fallbackBooking;
    if (!src) return 'individual';
    const multiCount =
      (Array.isArray(src.bookedRooms) && src.bookedRooms.length) ||
      String(src.roomNumber || '')
        .split(',')
        .map((x: string) => x.trim())
        .filter(Boolean).length;
    if (src.isGroupCheckIn || multiCount > 1) return 'group';
    if (
      src.companyName ||
      src.gstNumber ||
      String(src.bookingSource || '').toLowerCase() === 'corporate'
    ) {
      return 'corporate';
    }
    return 'individual';
  };

  const bookingCategoryToDisplayType = (
    cat: 'individual' | 'group' | 'corporate' | 'event'
  ): 'Individual' | 'Group' | 'Corporate' | 'Event / Banquet' =>
    cat === 'event'
      ? 'Event / Banquet'
      : cat === 'corporate'
      ? 'Corporate'
      : cat === 'group'
      ? 'Group'
      : 'Individual';

  const [bookingCategory, setBookingCategory] = useState<'individual' | 'group' | 'corporate' | 'event'>(() => {
    const initialSource = editingCheckIn || selectedBooking;
    const matchedBkg = editingCheckIn
      ? bookings.find(
          b =>
            b.id === editingCheckIn.id ||
            (editingCheckIn.bookingId && b.id === editingCheckIn.bookingId) ||
            (b.roomNumber === editingCheckIn.roomNumber && b.guestName === editingCheckIn.guestName && !b.isCompleted)
        )
      : selectedBooking;
    return resolveBookingCategoryFromRecord(initialSource, matchedBkg);
  });
  const [addressLine2, setAddressLine2] = useState<string>('');
  const [pincode, setPincode] = useState<string>('');
  const [guestSearchTerm, setGuestSearchTerm] = useState<string>('');
  const [showPackagesSection, setShowPackagesSection] = useState<boolean>(false);
  const [showExtraChargesSection, setShowExtraChargesSection] = useState<boolean>(false);
  const isExtraBedAllowedForRoom = (roomNumber: string) =>
    rooms.find(r => r.number === roomNumber)?.allowExtraBed !== false;
  const [showSpecialReqSection, setShowSpecialReqSection] = useState<boolean>(false);
  const [specialRequestTags, setSpecialRequestTags] = useState<string[]>([]);
  const [specialRequestNotes, setSpecialRequestNotes] = useState<string>('');
  const [commEmail, setCommEmail] = useState<boolean>(true);
  const [commSms, setCommSms] = useState<boolean>(true);
  const [showQuickGroupPicker, setShowQuickGroupPicker] = useState<boolean>(false);
  const [quickGroupSelectedRooms, setQuickGroupSelectedRooms] = useState<string[]>([]);
  const [showAdvanceLookup, setShowAdvanceLookup] = useState<boolean>(false);
  const [eventVenueName, setEventVenueName] = useState<string>('');
  const [isSubmittingAction, setIsSubmittingAction] = useState<boolean>(false);
  const checkInIntentRef = React.useRef<{ scope: string; checkInId: string; key: string } | null>(null);
  const [inlineBookingSuccess, setInlineBookingSuccess] = useState<{
    id: string;
    actionLabel: string;
    guestName: string;
    roomsLabel: string;
    checkInDate: string;
    checkOutDate: string;
    totalAmount: number;
    paidAmount: number;
    status: string;
    bookingCategory?: 'individual' | 'group' | 'corporate' | 'event';
  } | null>(null);

  const calcStayDays = (inDate: string, outDate: string) => {
    if (!inDate || !outDate) return 1;
    const m1 = String(inDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const m2 = String(outDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m1 || !m2) return 1;
    const u1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
    const u2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
    const days = Math.round((u2 - u1) / 86400000);
    return Number.isNaN(days) || days <= 0 ? 1 : days;
  };

  const todayIstStr = getTodayDateStr();
  // Hotel day changes at 6 AM: arriving before 06:00 counts the previous date's night (e.g. in 16-Dec 03:00 = night of 15-Dec)
  const rawDateNights =
    checkInDate && checkOutDate && checkInDate !== checkOutDate
      ? calcStayDays(nightAuditCheckInDate(checkInDate, arrivalTime), checkOutDate)
      : calcStayDays(checkInDate, checkOutDate);
  // Preserve billable nights when viewing a same-day early-checked-out stay (e.g. checked in 30-Nov, planned 02-Dec, checked out 30-Nov)
  const stayNights =
    editingCheckIn &&
    Boolean(editingCheckIn.checkedOutDateTime) &&
    !editingCheckIn.isHourlyStay &&
    checkInDate &&
    checkOutDate &&
    checkInDate === checkOutDate
      ? Math.max(
          rawDateNights,
          Number((editingCheckIn as any).nights) || 0,
          Number(editingCheckIn.extraPersonNights) || 0,
          calcStayDays(
            checkInDate,
            String(
              (editingCheckIn as any).plannedCheckOutDate ||
                (editingCheckIn as any).checkoutUndoSnapshot?.guest?.checkOutDate ||
                ''
            ).slice(0, 10)
          )
        )
      : rawDateNights;
  const isEditingExistingDates = Boolean(editingCheckIn || selectedBooking);
  const isFutureAdvanceArrival = Boolean(!editingCheckIn && !selectedBooking && checkInDate > todayIstStr);
  const isSameDayStay = Boolean(checkInDate && checkOutDate && checkInDate === checkOutDate);

  const computedStayHours = useMemo(() => {
    if (!isSameDayStay) return null;
    try {
      const nowIst = getIstNowParts();
      const in24 = to24hTime(arrivalTime, nowIst.hhmm);
      const out24 = to24hTime(departureTime, '18:00');
      const [inH, inM] = in24.split(':').map(Number);
      const [outH, outM] = out24.split(':').map(Number);
      const diffMin = (outH * 60 + outM) - (inH * 60 + inM);
      if (diffMin <= 0) return 3;
      return Math.max(1, Math.round(diffMin / 60));
    } catch {
      return 3;
    }
  }, [isSameDayStay, arrivalTime, departureTime]);

  const handleSelectStayHours = (hrs: number) => {
    setStayHours(hrs);
    try {
      const nowIst = getIstNowParts();
      const in24 = to24hTime(arrivalTime, nowIst.hhmm);
      const [inH, inM] = in24.split(':').map(Number);
      let outTotalMinutes = inH * 60 + inM + hrs * 60;
      if (outTotalMinutes >= 24 * 60) {
        outTotalMinutes = 23 * 60 + 59;
      }
      const outH = Math.floor(outTotalMinutes / 60);
      const outM = outTotalMinutes % 60;
      const hhmm = `${String(outH).padStart(2, '0')}:${String(outM).padStart(2, '0')}`;
      setDepartureTime(to12hTime(hhmm, '06:00 PM'));
    } catch {
      // fallback
    }
  };

  // Sync bookingCategory when an existing booking OR in-house check-in is loaded for editing (never altering its saved dates!)
  useEffect(() => {
    if (editingCheckIn) {
      const matchedBkg = bookings.find(
        b =>
          b.id === editingCheckIn.id ||
          (editingCheckIn.bookingId && b.id === editingCheckIn.bookingId) ||
          (b.roomNumber === editingCheckIn.roomNumber && b.guestName === editingCheckIn.guestName && !b.isCompleted)
      );
      const resolvedCat = resolveBookingCategoryFromRecord(editingCheckIn, matchedBkg);
      setBookingCategory(resolvedCat);
      return;
    }
    if (!selectedBooking) return;
    setBookingCategory(resolveBookingCategoryFromRecord(selectedBooking));
    setShowAdvanceLookup(true);
  }, [editingCheckIn, selectedBooking]);

  const handleArrivalDateChange = (rawNewDate: string) => {
    if (!rawNewDate) return;
    const nextIn = rawNewDate;
    setCheckInDate(nextIn);
    // Do NOT force-overwrite checkOutDate mid-typing if nextIn < checkOutDate!
    // Only advance checkOutDate if same-day mode is on or arrival moved strictly past checkout.
    if (isSameDayStay) {
      setCheckOutDate(nextIn);
    } else if (!checkOutDate || nextIn > checkOutDate) {
      setCheckOutDate(getFutureDateStr(1, nextIn));
    }
  };

  const handleArrivalDateBlur = () => {
    if (!checkInDate) return;
    if (checkOutDate && checkOutDate === checkInDate) {
      const in24 = to24hTime(arrivalTime, getIstNowParts().hhmm);
      const out24 = to24hTime(departureTime, '18:00');
      if (out24 <= in24) {
        handleSelectStayHours(Number(stayHours) || 3);
      }
    } else if (!checkOutDate || checkOutDate < checkInDate) {
      setCheckOutDate(getFutureDateStr(1, checkInDate));
    }
  };

  const handleArrivalTimeChange = (newHhmm: string) => {
    if (!newHhmm) return;
    const nextArr = to12hTime(newHhmm, getIstNowParts().displayTime);
    setArrivalTime(nextArr);
    if (isSameDayStay) {
      const out24 = to24hTime(departureTime, '18:00');
      if (out24 <= newHhmm) {
        const [inH, inM] = newHhmm.split(':').map(Number);
        const hrs = Number(stayHours) || 3;
        const outTotalMin = Math.min(23 * 60 + 59, inH * 60 + inM + hrs * 60);
        const hhmmOut = `${String(Math.floor(outTotalMin / 60)).padStart(2, '0')}:${String(outTotalMin % 60).padStart(2, '0')}`;
        setDepartureTime(to12hTime(hhmmOut, '06:00 PM'));
      }
    }
  };

  // Never clamp/force-reset checkOutDate inside onChange!
  // Browser date inputs emit partial values mid-typing (e.g. typing "2" of "21" emits "02").
  // Clamping in onChange snaps the field back and blocks keyboard typing. Validate on blur / submit instead.
  const handleDepartureDateChange = (rawNewOut: string) => {
    if (!rawNewOut) return;
    setCheckOutDate(rawNewOut);
    if (rawNewOut === checkInDate) {
      const hrs = Number(stayHours) || 3;
      if (!stayHours) setStayHours(hrs);
      const in24 = to24hTime(arrivalTime, getIstNowParts().hhmm);
      const out24 = to24hTime(departureTime, '18:00');
      if (out24 <= in24) {
        handleSelectStayHours(hrs);
      }
    }
  };

  const handleDepartureDateBlur = () => {
    if (!checkOutDate || !checkInDate) return;
    if (checkOutDate < checkInDate) {
      setCheckOutDate(checkInDate);
      const hrs = Number(stayHours) || 3;
      if (!stayHours) setStayHours(hrs);
      const in24 = to24hTime(arrivalTime, getIstNowParts().hhmm);
      const out24 = to24hTime(departureTime, '18:00');
      if (out24 <= in24) {
        handleSelectStayHours(hrs);
      }
      showToast('Departure date cannot be earlier than arrival date.', 'warning');
    } else if (checkOutDate === checkInDate) {
      const in24 = to24hTime(arrivalTime, getIstNowParts().hhmm);
      const out24 = to24hTime(departureTime, '18:00');
      if (out24 <= in24) {
        handleSelectStayHours(Number(stayHours) || 3);
      }
    }
  };

  const handleDepartureTimeChange = (newHhmm: string) => {
    if (!newHhmm) return;
    setDepartureTime(to12hTime(newHhmm, defaultHotelCheckOutTime));
  };

  // Switch booking category while strictly preserving selected dates!
  const handleSelectBookingCategory = (nextCat: 'individual' | 'group' | 'corporate' | 'event') => {
    setBookingCategory(nextCat);
    if (nextCat === 'individual') {
      setCheckInMode('single');
      setShowQuickGroupPicker(false);
    } else if (nextCat === 'group' || nextCat === 'event') {
      setCheckInMode('group');
      if (groupRooms.length === 0) {
        const firstRoom =
          (selectedRoomNumber && rooms.find(r => r.number === selectedRoomNumber)) ||
          rooms.find(r => isRoomTrulyAvailable(r));
        if (firstRoom) {
          setGroupRooms([
            {
              id: `GR-${Date.now()}-1`,
              roomNumber: firstRoom.number,
              category: firstRoom.category,
              rate: firstRoom.rate,
              originalRate: firstRoom.rate,
              adults: Number(adults) || 2,
              children: Number(children) || 0,
              assignedGuestName: guestName || '',
              assignedGuestMobile: mobile || '',
              hasExtraBed: false,
              extraBedCount: 1,
              extraBedRate: Number(firstRoom.extraPersonCharge) > 0 ? Number(firstRoom.extraPersonCharge) : 500,
            },
          ]);
        }
      }
      if (nextCat === 'event' && !groupName) {
        setGroupName('Event / Banquet Block');
      }
    } else if (nextCat === 'corporate') {
      setWalkInBookingSource('Corporate');
    }
  };

  // Apply booking category preset from Sidebar / Reservation List ("+ New Event Booking", etc.)
  useEffect(() => {
    const applyCategoryPreset = (rawCat: unknown) => {
      const cat = String(rawCat || '').trim().toLowerCase();
      if (!cat) return;
      if (cat === 'event' || cat === 'event / banquet') {
        handleSelectBookingCategory('event');
        setPurposeOfVisit('Event / Banquet Booking');
      } else if (cat === 'group') {
        handleSelectBookingCategory('group');
      } else if (cat === 'corporate') {
        handleSelectBookingCategory('corporate');
      } else if (cat === 'individual' || cat === 'room' || cat === 'standard') {
        handleSelectBookingCategory('individual');
        setPurposeOfVisit('Leisure');
      }
    };

    if (!editingCheckIn && !selectedBooking) {
      try {
        const savedCat = sessionStorage.getItem('pms_booking_category');
        if (savedCat) {
          sessionStorage.removeItem('pms_booking_category');
          applyCategoryPreset(savedCat);
        }
      } catch {
        // ignore storage errors
      }
    }

    const handleSidebarCheckInNav = (evt: Event) => {
      const detail = (evt as CustomEvent)?.detail;
      if (detail?.bookingCategory) {
        try {
          sessionStorage.removeItem('pms_booking_category');
        } catch {}
        applyCategoryPreset(detail.bookingCategory);
      }
    };
    window.addEventListener('directstay:checkin-nav', handleSidebarCheckInNav);
    return () => window.removeEventListener('directstay:checkin-nav', handleSidebarCheckInNav);
  }, []);

  // 7. Extra Person & Extra Bed/Mattress State (Both strictly OFF by default — independent checkboxes!)
  const [applyExtraPersonCharge, setApplyExtraPersonCharge] = useState<boolean>(false);
  const [extraPersonQty, setExtraPersonQty] = useState<number>(1);
  const [extraPersonNightsOverride, setExtraPersonNightsOverride] = useState<number | ''>('');
  const [manualExtraPaxCount, setManualExtraPaxCount] = useState<number | ''>('');
  const activeSelectedRoomObj = rooms.find(r => r.number === selectedRoomNumber);
  const selectedRoomMaxOccupancy = React.useMemo(() => {
    if (Number(activeSelectedRoomObj?.maxOccupancy) > 0) {
      return Number(activeSelectedRoomObj?.maxOccupancy);
    }
    try {
      const catHotelId =
        String(activeSelectedRoomObj?.hotelId || rooms[0]?.hotelId || 'hotel-1').trim() || 'hotel-1';
      const storedCats =
        typeof window !== 'undefined'
          ? localStorage.getItem(`directstay_room_categories:${catHotelId}`) ||
            localStorage.getItem('directstay_room_categories')
          : null;
      if (storedCats && activeSelectedRoomObj?.category) {
        const parsed = JSON.parse(storedCats);
        if (Array.isArray(parsed)) {
          const match = parsed.find(
            (c: any) => String(c.name || '').trim().toLowerCase() === String(activeSelectedRoomObj.category || '').trim().toLowerCase()
          );
          if (match && Number(match.maxOcc || match.maxOccupancy) > 0) {
            return Number(match.maxOcc || match.maxOccupancy);
          }
        }
      }
    } catch {}
    const sibling = rooms.find(
      r =>
        String(r.category || '').trim().toLowerCase() === String(activeSelectedRoomObj?.category || '').trim().toLowerCase() &&
        Number(r.maxOccupancy) > 0
    );
    if (sibling && Number(sibling.maxOccupancy) > 0) {
      return Number(sibling.maxOccupancy);
    }
    return Math.max(baseOccupancy, 3);
  }, [activeSelectedRoomObj, rooms, baseOccupancy]);
  const singleTotalOccupants = Math.max(
    (Number(adults) || 1) + (Number(children) || 0),
    1 + secondaryGuests.length
  );
  const totalOccupants = singleTotalOccupants;
  const extraGuestsCount = Math.max(0, singleTotalOccupants - baseOccupancy);
  const extraGuestExplicitCount =
    manualExtraPaxCount !== ''
      ? Math.max(0, Number(manualExtraPaxCount) || 0)
      : secondaryGuests.length;
  const effectiveExtraPaxRate =
    extraPersonRateOverride !== '' ? Math.max(0, Number(extraPersonRateOverride) || 0) : extraPersonCharge;
  const effectiveExtraPaxNights =
    extraPersonNightsOverride !== '' ? Math.max(1, Math.floor(Number(extraPersonNightsOverride) || 1)) : stayNights;

  // --- SUB-NAVIGATION TABS ---
  const [activeSubTab, setActiveSubTab] = useState<'form' | 'folios' | 'cform'>('form');

  // --- CHECK-IN MODE (SINGLE vs GROUP) ---
  const [checkInMode, setCheckInMode] = useState<'single' | 'group'>('single');

  // --- EXTRA BED / MATTRESS STATE (OFF BY DEFAULT) ---
  const [hasExtraBed, setHasExtraBed] = useState<boolean>(false);
  const [extraBedCount, setExtraBedCount] = useState<number>(1);
  const [extraBedRate, setExtraBedRate] = useState<number>(500);
  const [extraBedNightsOverride, setExtraBedNightsOverride] = useState<number | ''>('');
  const effectiveExtraBedNights =
    extraBedNightsOverride !== '' ? Math.max(1, Math.floor(Number(extraBedNightsOverride) || 1)) : stayNights;

  const singleExtraCalc = calculateCheckInExtraCharges({
    extraPerson: {
      enabled: applyExtraPersonCharge,
      quantity: extraPersonQty,
      ratePerNight: effectiveExtraPaxRate,
      applicableNights: effectiveExtraPaxNights,
    },
    extraBed: {
      enabled: hasExtraBed && activeSelectedRoomObj?.allowExtraBed !== false,
      quantity: extraBedCount,
      ratePerNight: extraBedRate,
      applicableNights: effectiveExtraBedNights,
    },
    roomNumber: selectedRoomNumber || '101',
  });
  const resolvedSingleExtraPaxCount = singleExtraCalc.extraPersonQty;
  const extraPersonChargesTotal = singleExtraCalc.extraPersonTotal;

  // --- C-FORM STATE (FOREIGN GUEST REGISTRATION) ---
  const [isCFormRequired, setIsCFormRequired] = useState<boolean>(false);
  const [cFormGender, setCFormGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [cFormDob, setCFormDob] = useState<string>('1992-05-15');
  const [cFormPassportNumber, setCFormPassportNumber] = useState<string>('');
  const [cFormPassportCountry, setCFormPassportCountry] = useState<string>('');
  const [cFormPassportIssueDate, setCFormPassportIssueDate] = useState<string>('2020-01-10');
  const [cFormPassportExpiryDate, setCFormPassportExpiryDate] = useState<string>('2030-01-09');
  const [cFormVisaNumber, setCFormVisaNumber] = useState<string>('');
  const [cFormVisaType, setCFormVisaType] = useState<string>('Tourist');
  const [cFormVisaIssueDate, setCFormVisaIssueDate] = useState<string>('2023-01-01');
  const [cFormVisaExpiryDate, setCFormVisaExpiryDate] = useState<string>('2028-01-01');
  const [cFormVisaPlaceOfIssue, setCFormVisaPlaceOfIssue] = useState<string>('Indian Embassy');
  const [cFormArrivalDateInIndia, setCFormArrivalDateInIndia] = useState<string>(getTodayDateStr());
  const [cFormPortOfArrival, setCFormPortOfArrival] = useState<string>('New Delhi Airport (DEL)');
  const [cFormHomeCountryAddress, setCFormHomeCountryAddress] = useState<string>('');
  const [cFormAddressInHomeCountry, setCFormAddressInHomeCountry] = useState<string>('');
  const [cFormCityInHomeCountry, setCFormCityInHomeCountry] = useState<string>('');
  const [cFormCountryInHomeCountry, setCFormCountryInHomeCountry] = useState<string>('');
  const [cFormPurposeOfVisit, setCFormPurposeOfVisit] = useState<string>('Tourism');
  const [cFormNextDestination, setCFormNextDestination] = useState<string>('Goa');

  // Auto-detect foreign guest nationality to enable C-Form
  useEffect(() => {
    if (nationality && nationality.toLowerCase() !== 'indian' && nationality.toLowerCase() !== 'india') {
      setIsCFormRequired(true);
      if (!cFormPassportCountry) setCFormPassportCountry(nationality);
      if (!cFormCountryInHomeCountry) setCFormCountryInHomeCountry(nationality);
    }
  }, [nationality]);

  // --- GROUP CHECK-IN STATE ---
  const [groupName, setGroupName] = useState<string>('');
  const [groupBookingId, setGroupBookingId] = useState<string>(() => `GRP-BKG-${Math.floor(1000 + Math.random() * 9000)}`);


  const [groupRooms, setGroupRooms] = useState<GroupRoomItem[]>([]);

  // Check if a room has an active Advance Reservation overlapping [startStr, endStr]
  const getRoomOverlappingBooking = (
    roomNum: string,
    startStr: string = checkInDate,
    endStr: string = checkOutDate
  ): Booking | undefined => {
    if (!roomNum) return undefined;
    const targetRoom = String(roomNum).trim();
    const todayStr = getTodayDateStr();
    const effectiveStart = startStr || todayStr;
    const effectiveEnd = endStr || getFutureDateStr(1, effectiveStart);
    return bookings.find(b => {
      if (selectedBooking && b.id === selectedBooking.id) return false;
      if (
        activeSessionBookingId &&
        b.id === activeSessionBookingId &&
        (!activeSessionCategoryRef.current || activeSessionCategoryRef.current === bookingCategory)
      ) {
        return false;
      }
      if (editingCheckIn && b.id === editingCheckIn.id) return false;
      const rawSt = String(b.status || '').toLowerCase().replace(/[\s_-]/g, '');
      if (b.status === 'Cancelled' || rawSt === 'cancelled' || rawSt === 'noshow' || rawSt === 'draft' || rawSt === 'waiting') return false;
      if (b.isCompleted || (b as any).isCheckedOut || rawSt === 'checkedout' || rawSt === 'completed') return false;
      const matchingCheckIn = checkins.find(c => c.id === b.id || (c as any).bookingId === b.id);
      if (
        matchingCheckIn &&
        (matchingCheckIn.checkedOutDateTime ||
          String(matchingCheckIn.status || '').toLowerCase().replace(/[\s_-]/g, '') === 'checkedout')
      ) {
        return false;
      }
      const bRooms = String(b.roomNumber || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const inMulti = (b.bookedRooms || []).some(br => String(br.roomNumber || '').trim() === targetRoom);
      if (!bRooms.includes(targetRoom) && !inMulti) return false;
      if (!b.checkInDate) return false;
      const bIsOpenStay =
        Boolean((b as any).isOpenStay) ||
        !String(b.checkOutDate || '').trim() ||
        String((b as any).notes || '').toUpperCase().includes('[OPEN-STAY]');
      const bIsCheckedIn = Boolean(b.isCheckedIn || rawSt === 'checkedin');
      const bEnd = b.checkOutDate || getFutureDateStr(1, b.checkInDate);
      // Ignore past un-checked-in reservations whose departure date has already passed (unless Open Stay)
      if (!bIsCheckedIn && !bIsOpenStay && bEnd <= todayStr && b.checkInDate < todayStr) {
        return false;
      }
      return hasBookingDateOverlap(
        {
          checkInDate: effectiveStart,
          checkOutDate: !String(endStr || '').trim() ? '' : effectiveEnd,
          isOpenStay: !String(endStr || '').trim(),
          isActiveInHouse: false,
        },
        {
          checkInDate: b.checkInDate,
          checkOutDate: bIsOpenStay ? '' : b.checkOutDate,
          isOpenStay: bIsOpenStay,
          isActiveInHouse: bIsCheckedIn,
        },
        todayStr
      );
    });
  };

  const isRoomTrulyAvailable = (
    r: Room,
    rangeStart: string = checkInDate,
    rangeEnd: string = checkOutDate
  ): boolean => {
    const isCurrentEditedRoom = Boolean(
      editingCheckIn &&
        (editingCheckIn.roomNumber === r.number ||
          (editingCheckIn.bookedRooms || []).some(br => br.roomNumber === r.number))
    );
    const activeSessionBkgObj = activeSessionBookingId
      ? bookings.find(b => b.id === activeSessionBookingId)
      : undefined;
    const isSelectedReservationRoom = Boolean(
      (selectedBooking &&
        (selectedBooking.roomNumber === r.number ||
          (selectedBooking.bookedRooms || []).some(br => br.roomNumber === r.number))) ||
      (activeSessionBkgObj &&
        (activeSessionBkgObj.roomNumber === r.number ||
          (activeSessionBkgObj.bookedRooms || []).some(br => br.roomNumber === r.number)))
    );
    if (isCurrentEditedRoom) return true;

    const todayStr = getTodayDateStr();
    const effStart = rangeStart || todayStr;
    const effEnd = rangeEnd && rangeEnd > effStart ? rangeEnd : getFutureDateStr(1, effStart);

    const isMaint = isRoomOutOfOrderForCheckIn(r);
    const isDirtyNow = effStart <= todayStr && isRoomDirtyForCheckIn(r);
    if ((isMaint || isDirtyNow) && !canAuthoriseHkOverride) return false;

    if (isSelectedReservationRoom) return true;

    // Validate active in-house occupant overlap against the FULL selected date range [effStart, effEnd)
    const hasOverlappingOccupant = checkins.some(c => {
      if (c.checkedOutDateTime) return false;
      const cSt = String(c.status || '').toLowerCase().replace(/[\s_-]/g, '');
      if (cSt === 'checkedout' || cSt === 'completed' || cSt === 'cancelled' || (c as any).isCheckedOut) return false;
      if (c.id === (selectedBooking?.id || '') || c.id === (editingCheckIn?.id || '')) return false;
      const matchesRoom =
        c.roomNumber === r.number || (c.bookedRooms || []).some(br => br.roomNumber === r.number);
      if (!matchesRoom) return false;
      const occStart = c.checkInDate || todayStr;
      const occIsOpenStay =
        Boolean((c as any).isOpenStay) ||
        !String(c.checkOutDate || '').trim() ||
        String((c as any).notes || '').toUpperCase().includes('[OPEN-STAY]');
      return hasBookingDateOverlap(
        {
          checkInDate: effStart,
          checkOutDate: !String(rangeEnd || '').trim() ? '' : effEnd,
          isOpenStay: !String(rangeEnd || '').trim(),
          isActiveInHouse: false,
        },
        {
          checkInDate: occStart,
          checkOutDate: occIsOpenStay ? '' : c.checkOutDate,
          isOpenStay: occIsOpenStay,
          isActiveInHouse: true,
        },
        todayStr
      );
    });

    // If room is flagged Occupied in inventory without an active checkin record, block for current/today dates
    const isOccupiedNowWithoutRecord =
      r.status === 'Occupied' && effStart <= todayStr && effEnd > todayStr;

    const overlappingBooking = getRoomOverlappingBooking(r.number, effStart, effEnd);
    const isReservedToday =
      r.status === 'Reserved' &&
      effStart <= todayStr &&
      effEnd > todayStr &&
      Boolean(overlappingBooking);

    return !hasOverlappingOccupant && !isOccupiedNowWithoutRecord && !overlappingBooking && !isReservedToday;
  };

  useEffect(() => {
    if (effectiveMode !== 'walkin') return;
    if (!selectedRoomNumber || editingCheckIn) return;
    const rm = rooms.find(r => r.number === selectedRoomNumber);
    if (!rm || !isRoomTrulyAvailable(rm)) {
      setSelectedRoomNumber('');
    }
  }, [effectiveMode, checkInDate, checkOutDate, bookings, selectedBooking, editingCheckIn, rooms, selectedRoomNumber]);

  const handleAddGroupRoom = () => {
    const avail = rooms.find(r => isRoomTrulyAvailable(r) && !groupRooms.some(gr => gr.roomNumber === r.number));
    if (!avail) {
      showToast('No additional available rooms (free from advance bookings/occupancy) to add to group allocation.', 'warning');
      return;
    }
    setGroupRooms(prev => [
      ...prev,
      {
        id: `GR-${Date.now()}-${prev.length + 1}`,
        roomNumber: avail.number,
        category: avail.category,
        rate: avail.rate,
        originalRate: avail.rate,
        adults: 2,
        children: 0,
        assignedGuestName: guestName ? `${guestName} (Rm ${avail.number})` : '',
        assignedGuestMobile: mobile,
        hasExtraBed: false,
        extraBedCount: 1,
        extraBedRate: avail.extraPersonCharge || 0
      }
    ]);
  };

  const handleRemoveGroupRoom = (id: string) => {
    setGroupRooms(prev => prev.filter(gr => gr.id !== id));
  };

  const handleUpdateGroupRoom = (id: string, field: keyof GroupRoomItem, value: any) => {
    if (field === 'hasExtraBed' && value) {
      const target = groupRooms.find(g => g.id === id);
      if (target && rooms.find(r => r.number === target.roomNumber)?.allowExtraBed === false) {
        showToast(`Room ${target.roomNumber} does not allow an extra bed / mattress.`, 'warning');
        return;
      }
    }
    setGroupRooms(prev => prev.map(gr => {
      if (gr.id === id) {
        const updated = { ...gr, [field]: value };
        if (field === 'adults' || field === 'children' || field === 'roomNumber') {
          extraChargeTouchedRef.current = false;
        }
        if (field === 'roomNumber') {
          const rm = rooms.find(r => r.number === value);
          if (rm) {
            updated.category = rm.category;
            updated.rate = rm.rate;
            updated.originalRate = rm.rate;
            updated.extraBedRate = rm.extraPersonCharge || 0;
            if (rm.allowExtraBed === false) {
              updated.hasExtraBed = false;
            }
          }
        }
        return updated;
      }
      return gr;
    }));
  };

  // C-Form Search & Filters
  const [cFormSearch, setCFormSearch] = useState('');
  const [cFormStatusFilter, setCFormStatusFilter] = useState<'All' | 'Pending' | 'Generated' | 'Submitted'>('All');
  const [viewingCFormModal, setViewingCFormModal] = useState<GuestCheckIn | null>(null);

  // 8. Billing Section Live aggregates
  const [otherCharges, setOtherCharges] = useState(0);
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [paymentDate, setPaymentDate] = useState(() => getTodayDateStr());
  const paymentDateManualRef = React.useRef(false);
  const walkInBookingDateManualRef = React.useRef(false);
  const [paymentNotes, setPaymentNotes] = useState('');

  // Keep paymentDate & walkInBookingDate aligned with checkInDate for back-dated entries unless manually overridden
  useEffect(() => {
    if (editingCheckIn) return;
    const todayIst = getTodayDateStr();
    const isBack = Boolean(checkInDate && checkInDate < todayIst);
    if (isBack) {
      if (!paymentDateManualRef.current) setPaymentDate(checkInDate);
      if (!walkInBookingDateManualRef.current) setWalkInBookingDate(checkInDate);
    } else if (checkInDate) {
      if (!paymentDateManualRef.current) setPaymentDate(todayIst);
      if (!walkInBookingDateManualRef.current) setWalkInBookingDate(todayIst);
    }
  }, [checkInDate, editingCheckIn]);

  // Hotel's own Configuration → Payment Mode (enabled + custom tenders, live UPI QR / Bank card)
  const hotelPayModes = useHotelPaymentModes(
    (hotelSettings as any)?.id,
    (hotelSettings as any)?.paymentModes
  );
  const hotelPayCfg = buildPaymentOptions(hotelPayModes, 'checkin');
  const useConfiguredPay = hotelPayCfg.configured;
  useEffect(() => {
    if (!useConfiguredPay || isHybridCheckInPay || editingCheckIn) return;
    if (!hotelPayCfg.options.some((o) => o.value === paymentMethod)) {
      setPaymentMethod(hotelPayCfg.options[0].value as PaymentMethod);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useConfiguredPay, isHybridCheckInPay, paymentMethod, hotelPayModes, editingCheckIn]);

  const [isNcStay, setIsNcStay] = useState<boolean>(() => Boolean((initialEditCheckIn as any)?.isNc === true));
  const roomChargesTotal = roomRate * stayNights;
  const extraBedTotal = singleExtraCalc.extraBedTotal;

  // Group mode totals
  const groupRoomChargesPerNight = groupRooms.reduce((sum, r) => sum + Number(r.rate || 0), 0);
  const groupExtraBedPerNight = groupRooms.reduce(
    (sum, r) => sum + (r.hasExtraBed ? Math.max(1, Number(r.extraBedCount) || 1) * Math.max(0, Number(r.extraBedRate) || 0) : 0),
    0
  );
  const groupRoomChargesTotal = groupRoomChargesPerNight * stayNights;
  const groupExtraBedChargesTotal = groupExtraBedPerNight * effectiveExtraBedNights;
  const groupTotalGuests = groupRooms.reduce((sum, r) => sum + Number(r.adults || 0) + Number(r.children || 0), 0);
  const groupBaseOccupancy = groupRooms.reduce((sum, r) => {
    const rmObj = rooms.find(rm => rm.number === r.roomNumber);
    return sum + (rmObj?.baseOccupancy ?? 2);
  }, 0);
  const groupExtraGuestsCount = groupRooms.reduce((sum, r) => {
    const rmObj = rooms.find(rm => rm.number === r.roomNumber);
    const base = rmObj?.baseOccupancy ?? 2;
    return sum + Math.max(0, Number(r.adults || 0) + Number(r.children || 0) - base);
  }, 0);
  const groupExtraPersonChargesTotal = applyExtraPersonCharge
    ? Math.max(1, Number(extraPersonQty) || 1) * effectiveExtraPaxRate * effectiveExtraPaxNights
    : 0;

  const effectiveTotalOccupants = checkInMode === 'single' ? totalOccupants : groupTotalGuests;
  const effectiveBaseOccupancy = checkInMode === 'single' ? baseOccupancy : Math.max(2, groupBaseOccupancy);
  const effectiveExtraGuestsCount = checkInMode === 'single' ? extraGuestsCount : groupExtraGuestsCount;
  const effectiveExtraPersonChargesTotal =
    !isNcStay && applyExtraPersonCharge
      ? checkInMode === 'single'
        ? extraPersonChargesTotal
        : groupExtraPersonChargesTotal
      : 0;
  const effectiveRoomChargesTotal = isNcStay
    ? 0
    : checkInMode === 'single'
    ? roomChargesTotal
    : groupRoomChargesTotal;
  const effectiveExtraBedTotal = isNcStay
    ? 0
    : checkInMode === 'single'
    ? extraBedTotal
    : groupExtraBedChargesTotal;

  // Auto-apply Extra Person Charge when occupants exceed Room base occupancy
  useEffect(() => {
    if (editingCheckIn) return;
    const targetExtra = checkInMode === 'group' ? groupExtraGuestsCount : extraGuestsCount;
    if (!extraChargeTouchedRef.current) {
      if (targetExtra > 0) {
        setApplyExtraPersonCharge(true);
        setExtraPersonQty(targetExtra);
      } else {
        setApplyExtraPersonCharge(false);
        setExtraPersonQty(1);
      }
    }
  }, [checkInMode, extraGuestsCount, groupExtraGuestsCount, editingCheckIn]);

  // Ticked optional hotel services (exclude any service already billed on a separate invoice)
  const separatelyBilledServiceNames = React.useMemo(() => {
    const targetId = editingCheckIn?.id || selectedBooking?.id || '';
    if (!targetId) return new Set<string>();
    const names = new Set<string>();
    (invoices || []).forEach(inv => {
      if (
        (inv.isSeparateInvoice || String(inv.id || '').startsWith('INV-SEP-')) &&
        inv.invoiceStatus !== 'Cancelled' &&
        (inv.bookingId === targetId || inv.checkInId === targetId)
      ) {
        (((inv as any).items || (inv as any).ledgerLines || []) as any[]).forEach((ln: any) => {
          const desc = String(ln?.description || ln?.name || '').toLowerCase().trim();
          if (desc) names.add(desc);
        });
      }
    });
    return names;
  }, [invoices, editingCheckIn?.id, selectedBooking?.id]);

  const tickedServices = serviceCatalog.filter(s => {
    if (!selectedServiceIds.includes(String(s.id))) return false;
    const sLower = String(s.serviceName || '').toLowerCase().trim();
    for (const billedDesc of separatelyBilledServiceNames) {
      if (sLower && billedDesc.includes(sLower)) return false;
    }
    return true;
  });
  const serviceUnitOf = (s: WaterBottleRecord) => {
    const ov = servicePriceMap[String(s.id)];
    return ov !== undefined && ov !== '' ? Math.max(0, Number(ov) || 0) : serviceAmountOf(s);
  };
  const serviceLineTotalOf = (s: WaterBottleRecord) => {
    const qty = Math.max(1, Number(serviceQtyMap[String(s.id)] ?? 1) || 1);
    return serviceUnitOf(s) * qty;
  };
  const servicesTotal = tickedServices.reduce((sum, s) => sum + serviceLineTotalOf(s), 0);
  const customAddonSingleTotal =
    customAddonLabel.trim() && (Number(customAddonQty) || 0) > 0 && (Number(customAddonRate) || 0) > 0
      ? Math.round((Number(customAddonQty) || 1) * (Number(customAddonRate) || 0) * 100) / 100
      : 0;

  const customExtraRowCharges: BillCharge[] = customExtraRows
    .filter(r => String(r.label || '').trim() && (Number(r.qty) || 0) > 0 && (Number(r.rate) || 0) > 0)
    .map(r => ({
      id: `ci-cx-${r.id}`,
      kind: 'service' as const,
      description: `${String(r.label).trim()} × ${Math.max(1, Number(r.qty) || 1)}`,
      amount: Math.round(Math.max(1, Number(r.qty) || 1) * (Number(r.rate) || 0) * 100) / 100,
    }));
  const customExtraRowsTotal = customExtraRowCharges.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  // ---- Banquet hall booked inside this form (Event / Banquet). Hall rent and food are billed on the
  // stay as service lines, so they print on the same room invoice at check-out. ----
  const shellCtx = useOptionalAppShell();

  // New check-in / reservation: if the Channel Manager rate calendar has a rate for this room category,
  // meal plan and check-in date, use it as the room tariff. Staff can still type a different tariff;
  // a value they typed is never overwritten.
  const calendarAutoRateRef = React.useRef<number | null>(null);
  useEffect(() => {
    if (!selectedRoomNumber || editingCheckIn || selectedBooking || !checkInDate) return;
    const room = rooms.find(r => r.number === selectedRoomNumber);
    if (!room) return;
    const hotelId = String(shellCtx?.effectiveTenantHotelId || room.hotelId || '').trim();
    if (!hotelId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/ota/calendar-rates?hotelId=${encodeURIComponent(hotelId)}&date=${encodeURIComponent(checkInDate)}`,
          {
            headers: {
              'x-session-token': sessionStorage.getItem('pms_session_token') || '',
              'x-user-role': sessionStorage.getItem('pms_role') || '',
              'x-hotel-id': hotelId,
              'x-target-hotel-id': hotelId,
            },
          }
        );
        if (!res.ok || cancelled) return;
        const json = await res.json();
        const byPlan = Object.entries(json?.rates || {}).find(
          ([cat]) => cat.trim().toLowerCase() === String(room.category || '').trim().toLowerCase()
        )?.[1] as Record<string, number> | undefined;
        const calRate = Number(byPlan?.[String(mealPlan || 'EP').toUpperCase()] || 0);
        const catalog = Number(room.rate || 0);
        const lastAuto = calendarAutoRateRef.current;
        const next = calRate > 0 ? calRate : catalog;
        setRoomRate(prev => {
          const untouched = !prev || prev === catalog || (lastAuto !== null && prev === lastAuto);
          return untouched ? next : prev;
        });
        calendarAutoRateRef.current = calRate > 0 ? calRate : null;
      } catch {
        // Rate calendar is optional: keep the room's own rate.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedRoomNumber, checkInDate, mealPlan, editingCheckIn, selectedBooking, rooms, shellCtx?.effectiveTenantHotelId]);
  /** What an Event / Banquet booking is for. "hall" needs no room and gets its own hall invoice. */
  const [eventMode, setEventMode] = useState<'hall' | 'both' | 'rooms'>('hall');
  const hallOn = eventMode !== 'rooms';
  const [hallDiscount, setHallDiscount] = useState('');
  const [hallAdvance, setHallAdvance] = useState('');
  /** Hybrid / split payment for a hall-only booking (e.g. ₹5,000 cash + ₹10,000 UPI). */
  const [hallSplitOn, setHallSplitOn] = useState(false);
  const [hallSplits, setHallSplits] = useState<{ id: string; method: string; amount: string; ref: string }[]>([
    { id: 'hs-1', method: 'Cash', amount: '', ref: '' },
    { id: 'hs-2', method: 'UPI', amount: '', ref: '' },
  ]);
  const [hallPayMethod, setHallPayMethod] = useState('Cash');
  const [hallOnlyWithGst, setHallOnlyWithGst] = useState(true);
  /** Hall-only booking: GST mode, guest-pays amount, no-charge and payment reference. */
  const [hallGstMode, setHallGstMode] = useState<HallGstMode>('gst_extra');
  const [hallTarget, setHallTarget] = useState('');
  const [hallTargetOn, setHallTargetOn] = useState(false);
  const [hallDiscountOn, setHallDiscountOn] = useState(false);
  const [hallNc, setHallNc] = useState(false);
  const [hallUtr, setHallUtr] = useState('');
  const [savedHallBooking, setSavedHallBooking] = useState<any | null>(null);
  const [hallId, setHallId] = useState('');
  const [hallEventType, setHallEventType] = useState('Wedding');
  const [hallSlot, setHallSlot] = useState<BanquetSlot>('full');
  const [hallStart, setHallStart] = useState('10:00');
  const [hallEnd, setHallEnd] = useState('16:00');
  const [hallGuests, setHallGuests] = useState('');
  const [hallFoc, setHallFoc] = useState('');
  const [hallPlate, setHallPlate] = useState('');
  const [hallMenu, setHallMenu] = useState('');
  const [keptBanquetServices, setKeptBanquetServices] = useState<{ serviceId: string; serviceName: string; amount: number }[]>([]);
  const eventHalls = useMemo(() => {
    const fromShell = hotelHalls(shellCtx?.activeHotelObj);
    return (fromShell.length > 0 ? fromShell : hotelHalls(hotelSettings)).filter(h => h.active);
  }, [shellCtx?.activeHotelObj, hotelSettings]);
  const hallBookingsAll: any[] = Array.isArray(shellCtx?.posAdvanceBookings) ? shellCtx.posAdvanceBookings : [];
  const hallActive = bookingCategory === 'event' && hallOn && !editingCheckIn && keptBanquetServices.length === 0;
  /** A reservation or stay that is already saved keeps its rooms, so hall-only is for new bookings. */
  const hallOnlyAllowed = !editingCheckIn && !selectedBooking && keptBanquetServices.length === 0;
  const hallOnly = hallActive && eventMode === 'hall' && hallOnlyAllowed;
  const hallObj = eventHalls.find(h => h.id === hallId);
  /** A hall-only booking can run over several days (arrival → departure, counted like nights). */
  const hallDays = hallOnly && !isSameDayStay ? Math.max(1, Math.round(Number(stayNights) || 1)) : 1;
  const hallEndDate = hallDays > 1 ? addDaysIso(checkInDate, hallDays - 1) : checkInDate;
  const hallHours = hallSlot === 'hourly' ? slotHours(hallStart, hallEnd) : 0;
  const hallGuestCount = Math.max(0, Math.round(Number(hallGuests) || 0));
  const hallFocCount = Math.max(0, Math.round(Number(hallFoc) || 0));
  const hallFoodPax = Math.max(0, hallGuestCount - hallFocCount);
  const hallPlateRate = Math.max(0, Number(hallPlate) || 0);
  const hallRentVal = hallActive && hallObj ? hallRentFor(hallObj, hallSlot, hallHours) * hallDays : 0;
  const hallFoodVal = hallActive && hallObj ? Math.round(hallFoodPax * hallPlateRate * hallDays * 100) / 100 : 0;
  const hallStatusOf = (h: (typeof eventHalls)[number]) => {
    const price = hallRentFor(h, hallSlot, hallHours);
    if (price <= 0 && !(h.perPlateRate > 0)) return { ok: false, why: `No ${SLOT_LABEL[hallSlot].toLowerCase()} rent set`, price };
    if (hallGuestCount > h.capacity) return { ok: false, why: `Holds only ${h.capacity} guests`, price };
    const clash = findHallClash(hallBookingsAll, { hallId: h.id, date: checkInDate, endDate: hallEndDate, slot: hallSlot, start: hallStart, end: hallEnd });
    if (clash) return { ok: false, why: `Booked: ${clash.bookingNumber} (${clash.eventTime})`, price };
    return { ok: true, why: '', price };
  };
  const hallGstAllowed = (hotelSettings as any)?.isGstEnabled !== false && Number(hallObj?.gstRate ?? 18) > 0;
  /** Add-ons, custom charges and other charges picked in the form, billed on the hall invoice. */
  const hallExtras: { description: string; amount: number }[] = [
    ...tickedServices.map(sv => {
      const qty = Math.max(1, Number(serviceQtyMap[String(sv.id)] ?? 1) || 1);
      return { description: `${String(sv.serviceName || 'Service')}${qty > 1 ? ` × ${qty}` : ''}`, amount: serviceLineTotalOf(sv) };
    }),
    ...(customAddonSingleTotal > 0
      ? [{ description: `${customAddonLabel.trim()} × ${Math.max(1, Number(customAddonQty) || 1)}`, amount: customAddonSingleTotal }]
      : []),
    ...customExtraRowCharges.map(c => ({ description: String(c.description), amount: Number(c.amount) || 0 })),
    ...((Number(otherCharges) || 0) > 0 ? [{ description: 'Other charges', amount: Number(otherCharges) || 0 }] : []),
  ].filter(x => x.amount > 0);
  const hallEffectiveGstMode: HallGstMode = hallGstAllowed ? hallGstMode : 'non_gst';
  const hallQuote = hallOnlyQuote({
    hallName: hallObj?.name,
    hallRent: hallRentVal,
    foodAmount: hallFoodVal,
    extras: hallObj ? hallExtras : [],
    gstMode: hallEffectiveGstMode,
    gstRate: Number(hallObj?.gstRate ?? 18) || 0,
    discount: hallDiscountOn ? Number(hallDiscount) || 0 : 0,
    targetTotal: hallTargetOn && String(hallTarget).trim() !== '' ? Number(hallTarget) : null,
    nc: hallNc,
    hotel: (shellCtx?.activeHotelObj as any) || (hotelSettings as any) || null,
  });
  const hallOnlyBill = {
    ...banquetBill({ hallRent: 0, guests: 0, focPax: 0, plateRate: 0, discount: 0, gstRate: 0 }),
    hallRent: hallQuote.hallRent,
    chargeablePax: hallFoodPax,
    foodAmount: hallQuote.foodAmount,
    discount: hallQuote.discount,
    subtotal: hallQuote.subtotal,
    gstRate: hallQuote.rate,
    gstAmount: hallQuote.gstAmount,
    cgst: hallQuote.cgst,
    sgst: hallQuote.sgst,
    total: hallQuote.total,
  };
  const banquetLines: { serviceId: string; serviceName: string; amount: number }[] = editingCheckIn
    ? []
    : hallActive
      ? hallObj
        ? [
            ...(hallRentVal > 0
              ? [{
                  serviceId: 'banquet-hall-rent',
                  serviceName: `Banquet Hall: ${hallObj.name} (${SLOT_LABEL[hallSlot]}${hallSlot === 'hourly' ? `, ${hallHours} hr` : ''})`,
                  amount: hallRentVal,
                }]
              : []),
            ...(hallFoodVal > 0
              ? [{ serviceId: 'banquet-food', serviceName: `Banquet Food: ${hallFoodPax} × ₹${hallPlateRate.toLocaleString('en-IN')}`, amount: hallFoodVal }]
              : []),
          ]
        : []
      : keptBanquetServices;
  const banquetTotal = banquetLines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const validateBanquetHall = (): string => {
    if (!hallActive) return '';
    if (!hallObj) return 'Choose a banquet hall, or select "Rooms only".';
    if (checkInDate < getTodayDateStr()) return 'The event date (check-in date) cannot be in the past.';
    if (hallSlot !== 'full') {
      const a = timeToMin(hallStart);
      const b = timeToMin(hallEnd);
      if (a === null || b === null) return 'Enter the hall time as HH:MM (24 hour), e.g. 18:30.';
      if (b <= a) return 'Hall end time must be after the start time.';
    }
    if (hallGuestCount <= 0) return 'Enter how many guests will come to the event.';
    if (hallFocCount > hallGuestCount) return 'FOC guests cannot be more than total guests.';
    const hs = hallStatusOf(hallObj);
    if (!hs.ok) return `${hallObj.name}: ${hs.why}.`;
    if (hallRentVal + hallFoodVal <= 0) return 'Hall rent and food are both ₹0. Enter a plate rate or set the hall rent.';
    return '';
  };
  const eventTitle = /^event \/ banquet block$/i.test(groupName.trim()) ? '' : groupName.trim();
  const hallSplitRows = hallSplits
    .map(r => ({ method: r.method || 'Cash', amount: Math.round((Number(r.amount) || 0) * 100) / 100, ref: String(r.ref || '').trim() }))
    .filter(r => r.amount > 0);
  const hallAdvanceValue = hallNc
    ? 0
    : hallSplitOn
      ? Math.round(hallSplitRows.reduce((x, r) => x + r.amount, 0) * 100) / 100
      : Math.max(0, Number(hallAdvance) || 0);
  /** Hall-only booking: saved on the Banquet list with its own bill. No room or stay is made. */
  const saveHallOnlyBooking = () => {
    if (!hallOnly || !shellCtx?.handleUpdatePosAdvanceBookings) return;
    const fail = (msg: string) => showToast(msg, 'error');
    if (!guestName.trim()) return fail('Enter the host name.');
    if (mobile.replace(/\D/g, '').length < 10) return fail('Enter a valid 10-digit mobile number.');
    const err = validateBanquetHall();
    if (err) return fail(err);
    if (!hallObj) return;
    if (hallOnlyBill.total <= 0 && !hallNc) return fail('The total must be more than ₹0.');
    if (hallTargetOn && String(hallTarget).trim() !== '' && Number(hallTarget) > hallQuote.grossEntered * (hallEffectiveGstMode === 'gst_extra' ? 1 + hallQuote.rate / 100 : 1) + 0.01)
      return fail('Guest pays amount cannot be more than the bill. Use custom charges to add more.');
    if (gstInvoiceCategory === 'B2B' && !gstNumber.trim()) return fail('Enter the company GSTIN for a B2B invoice.');
    if (hallSplitOn && hallSplitRows.length === 0) return fail('Enter an amount in at least one split payment row.');
    if (hallAdvanceValue > hallOnlyBill.total + 0.001) return fail('The advance cannot be more than the total.');
    const hotelId = shellCtx.effectiveTenantHotelId || shellCtx.selectedHotelId || (hotelSettings as any)?.id || '';
    const record: any = {
      ...buildHallBookingRecord({
        hotelId,
        existing: hallBookingsAll.filter((b: any) => !b.hotelId || b.hotelId === hotelId),
        todayStr: getTodayDateStr(),
        nowIso: new Date().toISOString(),
        timeLabel: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        recordedBy: loggedInUser || 'Admin',
        hall: hallObj,
        eventName: eventTitle,
        eventType: hallEventType,
        eventDate: checkInDate,
        slot: hallSlot,
        startTime: hallStart,
        endTime: hallEnd,
        guests: hallGuestCount,
        focPax: hallFocCount,
        plateRate: hallPlateRate,
        menu: hallMenu.trim(),
        bill: hallOnlyBill,
        hostName: guestName.trim(),
        mobile: mobile.trim(),
        companyName: companyName.trim(),
        gstNumber: gstNumber.trim().toUpperCase(),
        notes: eventVenueName.trim(),
        advanceAmount: hallAdvanceValue,
        paymentMethod: hallSplitOn ? `Split (${hallSplitRows.map(r => r.method).join(' + ')})` : hallPayMethod,
      }),
      ...(hallDays > 1
        ? { eventEndDate: hallEndDate, days: hallDays, eventTime: `${hallSlot === 'full' ? 'Full Day' : `${hallStart} - ${hallEnd}`} × ${hallDays} days` }
        : {}),
      guestAddress: composeFullAddress([address.trim(), String(addressLine2 || '').trim()].filter(Boolean).join(', '), city, state, country) + (String(pincode || '').trim() ? ` - ${String(pincode).trim()}` : '') || undefined,
      guestEmail: emailAddress.trim() || undefined,
      addressLine1: address.trim() || undefined,
      addressLine2: String(addressLine2 || '').trim() || undefined,
      city: city || undefined,
      state: state || undefined,
      country: country || undefined,
      pincode: String(pincode || '').trim() || undefined,
      nationality: nationality || undefined,
      dob: dob || undefined,
      idType: idNumber ? idType : undefined,
      idNumber: idNumber || undefined,
      idProofFileName: idProofFileName || undefined,
      idProofFileData: idProofFileData || undefined,
      idProofBackFileName: idProofBackFileName || undefined,
      idProofBackFileData: idProofBackFileData || undefined,
      comingFrom: comingFrom || undefined,
      goingTo: goingTo || undefined,
      tourNo: tourNo || undefined,
      purposeOfVisit: purposeOfVisit || undefined,
      secondaryGuests: (secondaryGuests || []).filter((g: any) => String(g?.name || '').trim()),
      specialRequestTags: specialRequestTags?.length ? specialRequestTags : undefined,
      specialRequestNotes: String(specialRequestNotes || '').trim() || undefined,
      // Bill details (amounts saved pre-tax; the hall invoice adds GST on top).
      hallRent: hallQuote.hallRent,
      foodAmount: hallQuote.foodAmount,
      extraCharges: hallQuote.extraCharges,
      gstMode: hallEffectiveGstMode,
      gstInvoiceCategory,
      isNc: hallNc || undefined,
      negotiatedTotal: hallTargetOn && String(hallTarget).trim() !== '' ? Number(hallTarget) : undefined,
      discountReason: discountReason || undefined,
      paymentReference: hallUtr.trim() || undefined,
      commEmail,
      commSms,
    };
    if (hallSplitOn && hallSplitRows.length > 0 && Array.isArray(record.payments) && record.payments.length > 0) {
      const p0 = record.payments[0];
      record.payments = hallSplitRows.map((r, i) => ({
        ...p0,
        id: `${p0.id}-${i + 1}`,
        method: r.method,
        amount: r.amount,
        ...(r.ref ? { reference: r.ref, utr: r.ref } : {}),
      }));
      record.splitPayments = hallSplitRows;
    } else if (hallUtr.trim() && Array.isArray(record.payments)) {
      record.payments = record.payments.map((p: any) => ({ ...p, reference: hallUtr.trim(), utr: hallUtr.trim() }));
    }
    shellCtx.handleUpdatePosAdvanceBookings([record, ...hallBookingsAll]);
    try {
      onAddAuditLog?.('Banquet Hall Booked', `${record.bookingNumber}: ${hallObj.name} on ${checkInDate} (${record.eventTime}), ${hallGuestCount} guests, total ₹${record.totalAmount}, advance ₹${record.advanceAmount}`);
    } catch {
      /* audit is best effort */
    }
    showToast(`${hallObj.name} booked (${record.bookingNumber}).`, 'success');
    setSavedHallBooking(record);
    resetBanquetHall();
    setGuestName('');
    setMobile('');
    setEmailAddress('');
    setAddress('');
    setCompanyName('');
    setGstNumber('');
    setGroupName('');
    setEventVenueName('');
    setHallTarget('');
    setHallTargetOn(false);
    setHallDiscountOn(false);
    setHallNc(false);
    setHallUtr('');
    setHallSplitOn(false);
    setHallSplits([
      { id: 'hs-1', method: 'Cash', amount: '', ref: '' },
      { id: 'hs-2', method: 'UPI', amount: '', ref: '' },
    ]);
    setSelectedServiceIds([]);
    setCustomExtraRows([]);
    setOtherCharges(0);
    setCustomAddonLabel('');
    setCustomAddonRate(0 as any);
    setSecondaryGuests([]);
    setIdNumber('');
    setIdProofFileName('');
    setIdProofFileData('');
    setIdProofBackFileName('');
    setIdProofBackFileData('');
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  /** After the stay is saved: put the hall on the Banquet list (for the clash check), linked to the stay. */
  const finalizeBanquetHall = (stayId: string, hostName: string, hostMobile: string) => {
    if (!hallActive || !hallObj || !shellCtx?.handleUpdatePosAdvanceBookings) return '';
    const hotelId = shellCtx.effectiveTenantHotelId || shellCtx.selectedHotelId || (hotelSettings as any)?.id || '';
    const mine = hallBookingsAll.filter((b: any) => !b.hotelId || b.hotelId === hotelId);
    const bill = banquetBill({ hallRent: hallRentVal, guests: hallGuestCount, focPax: hallFocCount, plateRate: hallPlateRate, discount: 0, gstRate: hallObj.gstRate });
    const record: any = buildHallBookingRecord({
      hotelId,
      existing: mine,
      todayStr: getTodayDateStr(),
      nowIso: new Date().toISOString(),
      timeLabel: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      recordedBy: loggedInUser || 'Admin',
      hall: hallObj,
      eventName: groupName.trim(),
      eventType: hallEventType,
      eventDate: checkInDate,
      slot: hallSlot,
      startTime: hallStart,
      endTime: hallEnd,
      guests: hallGuestCount,
      focPax: hallFocCount,
      plateRate: hallPlateRate,
      menu: hallMenu.trim(),
      bill,
      hostName,
      mobile: hostMobile,
      companyName: companyName.trim(),
      gstNumber: gstNumber.trim().toUpperCase(),
      notes: 'Billed on the room bill (Front Desk)',
      advanceAmount: 0,
      paymentMethod: String(paymentMethod || 'Cash'),
    });
    const linked = {
      ...record,
      advanceAmount: 0,
      balanceAmount: 0,
      payments: [],
      paymentStatus: 'On Room Bill',
      billedOnStay: true,
      billedStayId: stayId,
      linkedRoomBookingIds: stayId ? [stayId] : [],
    };
    shellCtx.handleUpdatePosAdvanceBookings([linked, ...hallBookingsAll]);
    try {
      onAddAuditLog?.('Banquet Hall Booked', `${record.bookingNumber}: ${hallObj.name} on ${checkInDate} (${record.eventTime}), ${hallGuestCount} guests, on room bill of ${stayId}`);
    } catch {
      /* audit is best effort */
    }
    return String(record.bookingNumber);
  };
  const resetBanquetHall = () => {
    setEventMode('hall');
    setHallDiscount('');
    setHallAdvance('');
    setHallId('');
    setHallSlot('full');
    setHallGuests('');
    setHallFoc('');
    setHallPlate('');
    setHallMenu('');
    setKeptBanquetServices([]);
  };
  const banquetCharges: BillCharge[] = banquetLines.map((l, i) => ({
    id: `ci-banquet-${i}`,
    kind: 'service' as const,
    description: l.serviceName,
    amount: l.amount,
  }));

  const customAddonTotal = customAddonSingleTotal + customExtraRowsTotal + banquetTotal;

  // Early check-in surcharge detection & customizable toggle (defaults to false so agreed tariff is not inflated)
  const [applyEarlyCheckInCharge, setApplyEarlyCheckInCharge] = useState<boolean>(() =>
    Boolean(editingCheckIn?.earlyCheckInCharge && Number(editingCheckIn.earlyCheckInCharge) > 0)
  );
  const [earlyCheckInCustomRate, setEarlyCheckInCustomRate] = useState<number | ''>(() =>
    editingCheckIn?.earlyCheckInCharge ? Number(editingCheckIn.earlyCheckInCharge) : ''
  );

  const earlyCheckInInfo = calculateEarlyCheckIn(arrivalTime, hotelSettings);
  const hasSavedEarlyCheckIn = Boolean(editingCheckIn && Number(editingCheckIn.earlyCheckInCharge) > 0);
  const effectiveEarlyCheckInCharge = ((earlyCheckInInfo.isEarly || hasSavedEarlyCheckIn) && applyEarlyCheckInCharge)
    ? (earlyCheckInCustomRate !== '' ? Math.max(0, Number(earlyCheckInCustomRate)) : earlyCheckInInfo.chargeAmount)
    : 0;
  const earlyCheckInCharge = isNcStay ? 0 : effectiveEarlyCheckInCharge;

  const billSettings = normalizeBillSettings(hotelSettings);
  const configuredDefaultGst =
    hotelSettings?.isGstEnabled === false ? 0 : billSettings.roomGstRate;

  const resolveInitialGstState = (): { pct: number; mode: GstOptionMode } => {
    if (initialEditCheckIn) {
      const initInv = (invoices || []).find(
        inv =>
          isActiveInvoice(inv) &&
          !inv.isSeparateInvoice &&
          !isSeparateFoodOnlyInvoiceRecord(inv) &&
          (inv.bookingId === initialEditCheckIn.id || inv.checkInId === initialEditCheckIn.id)
      );
      if (initInv) {
        const invNoGst =
          initInv.isWithoutGst === true ||
          (initInv.gstRate !== undefined && Number(initInv.gstRate) <= 0) ||
          (initInv.gstRate === undefined && Number(initInv.gst || 0) <= 0);
        if (invNoGst) return { pct: 0, mode: 'non_gst' };
        return {
          pct: Number(initInv.gstRate) || configuredDefaultGst || 5,
          mode: (initInv as any).roomRateIncludesGst ? 'including_gst' : 'gst_extra',
        };
      }
      if (
        initialEditCheckIn.isWithoutGst === true ||
        (initialEditCheckIn.gstRate !== undefined && Number(initialEditCheckIn.gstRate) <= 0)
      ) {
        return { pct: 0, mode: 'non_gst' };
      }
      if (initialEditCheckIn.roomRateIncludesGst) {
        return {
          pct: configuredDefaultGst > 0 ? configuredDefaultGst : Number(initialEditCheckIn.gstRate) || 5,
          mode: 'including_gst',
        };
      }
      return {
        pct: configuredDefaultGst > 0 ? configuredDefaultGst : Number(initialEditCheckIn.gstRate) || 5,
        mode: 'gst_extra',
      };
    }
    if (hotelSettings?.isGstEnabled === false) return { pct: 0, mode: 'non_gst' };
    if (hotelSettings?.roomRateIncludesGst) return { pct: configuredDefaultGst, mode: 'including_gst' };
    return { pct: configuredDefaultGst, mode: 'gst_extra' };
  };

  type GstOptionMode = 'non_gst' | 'gst_extra' | 'including_gst';
  const [gstPercent, setGstPercent] = useState<number>(() => resolveInitialGstState().pct);
  const [checkInGstMode, setCheckInGstMode] = useState<GstOptionMode>(() => resolveInitialGstState().mode);

  // Collect existing folio charges already attached to this booking/stay (POS Room Service orders, chargeable water, laundry, booking otherServices) — strictly deduplicated by sourceKey
  const existingStayFolioCharges: BillCharge[] = React.useMemo(() => {
    if (!selectedBooking && !editingCheckIn) return [];
    const existingOtherServiceIds = new Set(
      (Array.isArray((selectedBooking as any)?.otherServices)
        ? (selectedBooking as any).otherServices
        : []
      )
        .map((sv: any) => String(sv?.id || sv?.orderNumber || '').trim())
        .filter(Boolean)
    );
    const filteredPosOrders = (posOrders || []).filter(
      po =>
        !existingOtherServiceIds.has(String(po.id || '').trim()) &&
        !existingOtherServiceIds.has(String(po.orderNumber || '').trim())
    );
    const collected = collectStayCharges({
      booking: selectedBooking || null,
      checkin: editingCheckIn || null,
      posOrders: filteredPosOrders,
      waterBottles,
      rooms,
      settings: billSettings,
    });
    const loadedExtraIdSet = new Set(loadedExtraChargeIds);
    const seenKeys = new Set<string>();
    return collected.charges.filter(ch => {
      if (
        ch.kind === 'room' ||
        ch.kind === 'extra_bed' ||
        ch.kind === 'extra_person' ||
        ch.kind === 'early_checkin' ||
        String(ch.id || '').startsWith('ALLOC-CHK-') ||
        String(ch.id || '').startsWith('AUX-CHK-') ||
        loadedExtraIdSet.has(String(ch.id || ''))
      ) {
        return false;
      }
      const dedupKey = String(ch.sourceKey || ch.id || ch.description || '');
      if (dedupKey && seenKeys.has(dedupKey)) return false;
      if (dedupKey) seenKeys.add(dedupKey);
      return true;
    });
  }, [selectedBooking, editingCheckIn, posOrders, waterBottles, rooms, billSettings, loadedExtraChargeIds]);

  const existingStayFolioSubtotal =
    Math.round(
      existingStayFolioCharges.reduce((sum, ch) => sum + (Number(ch.amount) || 0), 0) * 100
    ) / 100;

  const activeNetSubtotal = isNcStay
    ? 0
    : (checkInMode === 'single'
        ? roomChargesTotal + extraPersonChargesTotal + extraBedTotal + otherCharges + servicesTotal + customAddonTotal + existingStayFolioSubtotal
        : groupRoomChargesTotal + groupExtraPersonChargesTotal + groupExtraBedChargesTotal + otherCharges + servicesTotal + customAddonTotal + existingStayFolioSubtotal) + earlyCheckInCharge;

  const netSubtotal = activeNetSubtotal;

  useEffect(() => {
    if (!selectedBooking && !editingCheckIn && !initialEditCheckIn) {
      if (hotelSettings?.isGstEnabled === false) {
        setGstPercent(0);
        setCheckInGstMode('non_gst');
      } else if (hotelSettings?.roomRateIncludesGst) {
        setGstPercent(normalizeBillSettings(hotelSettings).roomGstRate);
        setCheckInGstMode('including_gst');
      } else {
        setGstPercent(normalizeBillSettings(hotelSettings).roomGstRate);
        setCheckInGstMode('gst_extra');
      }
    }
  }, [hotelSettings?.isGstEnabled, hotelSettings?.defaultGstRate, hotelSettings?.roomRateIncludesGst, selectedBooking, editingCheckIn, initialEditCheckIn]);

  // Pick up quick walk-in draft from QuickAddBookingModal if navigated here
  useEffect(() => {
    try {
      const quickDraftRaw = sessionStorage.getItem('directstay_quick_booking_draft');
      if (!quickDraftRaw) return;
      const parsedDraft = JSON.parse(quickDraftRaw);
      if (parsedDraft?.bookingMode === 'walkin') {
        sessionStorage.removeItem('directstay_quick_booking_draft');
        if (parsedDraft.checkInDate) setCheckInDate(String(parsedDraft.checkInDate));
        if (parsedDraft.checkOutDate) setCheckOutDate(String(parsedDraft.checkOutDate));
        if (parsedDraft.numGuests) setAdults(Math.max(1, Number(parsedDraft.numGuests)));
        const firstReq = Array.isArray(parsedDraft.requirements) ? parsedDraft.requirements[0] : null;
        const assignedRmNo = firstReq?.assignedRooms?.[0] || parsedDraft?.preselectedRoom?.number || '';
        if (assignedRmNo) setSelectedRoomNumber(String(assignedRmNo));
        if (firstReq?.categoryName) setRoomType(String(firstReq.categoryName));
        if (firstReq?.unitPrice) setRoomRate(Number(firstReq.unitPrice));
        if (parsedDraft.withGst === false || Number(parsedDraft.gstRate) === 0) {
          setGstPercent(0);
          setCheckInGstMode('non_gst');
        } else if (parsedDraft.roomRateIncludesGst) {
          setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
          setCheckInGstMode('including_gst');
        } else {
          setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
          setCheckInGstMode('gst_extra');
        }
        setApplyExtraPersonCharge(Boolean(parsedDraft.hasExtraPerson));
        if (parsedDraft.hasExtraPerson) {
          setExtraPersonQty(Math.max(1, Number(parsedDraft.extraPersonCount) || 1));
          if (parsedDraft.extraPersonRate !== undefined) {
            setExtraPersonRateOverride(Math.max(0, Number(parsedDraft.extraPersonRate) || 0));
          }
        }
        setHasExtraBed(Boolean(parsedDraft.hasExtraBed));
        if (parsedDraft.hasExtraBed) {
          setExtraBedCount(Math.max(1, Number(parsedDraft.extraBeds) || 1));
          if (parsedDraft.extraBedRate !== undefined) {
            setExtraBedRate(Math.max(0, Number(parsedDraft.extraBedRate) || 0));
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [configuredDefaultGst]);

  const activeStayTargetId = editingCheckIn?.id || selectedBooking?.id || '';
  const existingStayPrimaryInvoice = activeStayTargetId
    ? (invoices || []).find(
        inv =>
          isActiveInvoice(inv) &&
          !inv.isSeparateInvoice &&
          !isSeparateFoodOnlyInvoiceRecord(inv) &&
          (inv.bookingId === activeStayTargetId || inv.checkInId === activeStayTargetId)
      )
    : undefined;
  const isCheckInGstLockedByExistingInvoice = Boolean(editingCheckIn && existingStayPrimaryInvoice);

  // Keep locked GST mode strictly synchronized with the stay's primary invoice or saved check-in
  // (immune to React StrictMode double-effect mounts and background prop refreshes)
  useEffect(() => {
    if (!editingCheckIn) return;
    if (existingStayPrimaryInvoice) {
      const lockedNoGst =
        existingStayPrimaryInvoice.isWithoutGst === true ||
        (existingStayPrimaryInvoice.gstRate !== undefined && Number(existingStayPrimaryInvoice.gstRate) <= 0) ||
        (existingStayPrimaryInvoice.gstRate === undefined && Number(existingStayPrimaryInvoice.gst || 0) <= 0);
      const lockedPct = lockedNoGst
        ? 0
        : Number(existingStayPrimaryInvoice.gstRate) || configuredDefaultGst || 5;
      const lockedMode: GstOptionMode = lockedNoGst
        ? 'non_gst'
        : (existingStayPrimaryInvoice as any).roomRateIncludesGst
        ? 'including_gst'
        : 'gst_extra';
      setGstPercent(lockedPct);
      setCheckInGstMode(lockedMode);
    } else if (
      (editingCheckIn as any).isWithoutGst === true ||
      ((editingCheckIn as any).gstRate !== undefined && Number((editingCheckIn as any).gstRate) <= 0) ||
      (editingCheckIn as any).gstInvoice === false
    ) {
      setGstPercent(0);
      setCheckInGstMode('non_gst');
    } else if ((editingCheckIn as any).roomRateIncludesGst) {
      setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : Number((editingCheckIn as any).gstRate) || 5);
      setCheckInGstMode('including_gst');
    } else {
      setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : Number((editingCheckIn as any).gstRate) || 5);
      setCheckInGstMode('gst_extra');
    }
  }, [editingCheckIn?.id, (editingCheckIn as any)?.isWithoutGst, (editingCheckIn as any)?.gstRate, (editingCheckIn as any)?.roomRateIncludesGst, (editingCheckIn as any)?.gstInvoice, existingStayPrimaryInvoice?.id, existingStayPrimaryInvoice?.isWithoutGst, existingStayPrimaryInvoice?.gstRate, configuredDefaultGst]);

  // Live Billing Preview via single calculateBill() engine
  const liveCheckInCharges: BillCharge[] = isNcStay
    ? []
    : checkInMode === 'single'
      ? [
          ...(roomChargesTotal > 0
            ? [
                {
                  id: 'ci-room',
                  kind: 'room' as const,
                  description: 'Room Charges',
                  amount: roomChargesTotal,
                  nights: stayNights,
                  rate: roomRate,
                  roomNumber: selectedRoomNumber || '101',
                },
              ]
            : []),
          ...(applyExtraPersonCharge && extraPersonChargesTotal > 0
            ? [
                {
                  id: 'ci-xpax',
                  kind: 'extra_person' as const,
                  description: `Extra Person (${singleExtraCalc.extraPersonQty} × ₹${singleExtraCalc.extraPersonRate} × ${singleExtraCalc.extraPersonNights}N)`,
                  amount: extraPersonChargesTotal,
                  roomNumber: selectedRoomNumber || '101',
                },
              ]
            : []),
          ...(hasExtraBed && extraBedTotal > 0
            ? [
                {
                  id: 'ci-xbed',
                  kind: 'extra_bed' as const,
                  description: `Extra Bed / Mattress (${singleExtraCalc.extraBedQty} × ₹${singleExtraCalc.extraBedRate} × ${singleExtraCalc.extraBedNights}N)`,
                  amount: extraBedTotal,
                  roomNumber: selectedRoomNumber || '101',
                },
              ]
            : []),
          ...tickedServices.map((s, idx) => {
            const qty = Math.max(1, Number(serviceQtyMap[String(s.id)] ?? 1) || 1);
            return {
              id: `ci-svc-${s.id || idx}`,
              kind: 'service' as const,
              description: qty > 1 ? `${String(s.serviceName || 'Service')} × ${qty}` : String(s.serviceName || 'Service'),
              amount: serviceLineTotalOf(s),
              roomNumber: selectedRoomNumber || '101',
            };
          }),
          ...(customAddonSingleTotal > 0
            ? [
                {
                  id: 'ci-custom-addon',
                  kind: 'service' as const,
                  description: `${customAddonLabel.trim()} × ${Math.max(1, Number(customAddonQty) || 1)}`,
                  amount: customAddonSingleTotal,
                  roomNumber: selectedRoomNumber || '101',
                },
              ]
            : []),
          ...customExtraRowCharges,
          ...banquetCharges,
          ...(otherCharges > 0
            ? [
                {
                  id: 'ci-other',
                  kind: 'other' as const,
                  description: 'Auxiliary Charges',
                  amount: otherCharges,
                  roomNumber: selectedRoomNumber || '101',
                },
              ]
            : []),
          ...(earlyCheckInCharge > 0
            ? [
                {
                  id: 'ci-early',
                  kind: 'early_checkin' as const,
                  description: 'Early Check-In Charges',
                  amount: earlyCheckInCharge,
                  roomNumber: selectedRoomNumber || '101',
                },
              ]
            : []),
          ...(!editingCheckIn && chargeableWaterBottles > 0 && chargeableWaterTotal > 0
            ? [
                {
                  id: 'ci-water-chg',
                  kind: 'water' as const,
                  description: `Water Bottles (${chargeableWaterBottles} × ₹${effectiveChargeableWaterRate})`,
                  amount: chargeableWaterTotal,
                  quantity: chargeableWaterBottles,
                  rate: effectiveChargeableWaterRate,
                  roomNumber: selectedRoomNumber || '101',
                },
              ]
            : []),
          ...existingStayFolioCharges,
        ]
      : [
          ...groupRooms.map((gr, idx) => ({
            id: `ci-gr-room-${idx}`,
            kind: 'room' as const,
            description: 'Room Charges',
            amount: Number(gr.rate || 0) * stayNights,
            nights: stayNights,
            rate: Number(gr.rate || 0),
            roomNumber: gr.roomNumber,
          })),
          ...(applyExtraPersonCharge && groupExtraPersonChargesTotal > 0
            ? [
                {
                  id: 'ci-gr-xpax',
                  kind: 'extra_person' as const,
                  description: `Extra Person (${Math.max(1, Number(extraPersonQty) || 1)} × ₹${effectiveExtraPaxRate} × ${effectiveExtraPaxNights}N)`,
                  amount: groupExtraPersonChargesTotal,
                },
              ]
            : []),
          ...groupRooms
            .filter(gr => gr.hasExtraBed && Number(gr.extraBedRate) > 0)
            .map((gr, idx) => ({
              id: `ci-gr-xbed-${idx}`,
              kind: 'extra_bed' as const,
              description: `Extra Bed / Mattress (${Number(gr.extraBedCount) || 1} × ₹${Number(gr.extraBedRate) || 0} × ${effectiveExtraBedNights}N)`,
              amount: (Number(gr.extraBedCount) || 1) * Number(gr.extraBedRate || 0) * effectiveExtraBedNights,
              roomNumber: gr.roomNumber,
            })),
          ...tickedServices.map((s, idx) => {
            const qty = Math.max(1, Number(serviceQtyMap[String(s.id)] ?? 1) || 1);
            return {
              id: `ci-gr-svc-${s.id || idx}`,
              kind: 'service' as const,
              description: qty > 1 ? `${String(s.serviceName || 'Service')} × ${qty}` : String(s.serviceName || 'Service'),
              amount: serviceLineTotalOf(s),
            };
          }),
          ...(customAddonSingleTotal > 0
            ? [
                {
                  id: 'ci-gr-custom-addon',
                  kind: 'service' as const,
                  description: `${customAddonLabel.trim()} × ${Math.max(1, Number(customAddonQty) || 1)}`,
                  amount: customAddonSingleTotal,
                },
              ]
            : []),
          ...customExtraRowCharges,
          ...banquetCharges,
          ...(otherCharges > 0
            ? [
                {
                  id: 'ci-gr-other',
                  kind: 'other' as const,
                  description: 'Auxiliary Charges',
                  amount: otherCharges,
                },
              ]
            : []),
          ...(earlyCheckInCharge > 0
            ? [
                {
                  id: 'ci-gr-early',
                  kind: 'early_checkin' as const,
                  description: 'Early Check-In Charges',
                  amount: earlyCheckInCharge,
                },
              ]
            : []),
          ...(!editingCheckIn && chargeableWaterBottles > 0 && chargeableWaterTotal > 0
            ? [
                {
                  id: 'ci-gr-water-chg',
                  kind: 'water' as const,
                  description: `Water Bottles (${chargeableWaterBottles} × ₹${effectiveChargeableWaterRate})`,
                  amount: chargeableWaterTotal,
                  quantity: chargeableWaterBottles,
                  rate: effectiveChargeableWaterRate,
                  roomNumber: groupRooms[0]?.roomNumber || '101',
                },
              ]
            : []),
          ...existingStayFolioCharges,
        ];

  // Compute v3 Discount (On/Off: % or Fixed) + Negotiated Settlement Adjustment (Subtract or Exact GST-inclusive Target)
  const rawChargesSubtotal = liveCheckInCharges.reduce((sum, ch) => sum + (Number(ch.amount) || 0), 0);
  const computedBaseDiscount = discountEnabled
    ? Math.min(
        rawChargesSubtotal,
        discountMode === 'percent'
          ? Math.round(((rawChargesSubtotal * Math.min(100, Math.max(0, Number(discountInputValue) || 0))) / 100) * 100) / 100
          : Math.max(0, Number(discountInputValue) || 0)
      )
    : Math.max(0, Number(manualDiscount) || 0);
  const afterBaseDiscount = Math.max(0, rawChargesSubtotal - computedBaseDiscount);
  const gstFactorForTarget = gstPercent > 0 ? 1 + gstPercent / 100 : 1;
  const standardPayableAfterDisc = Math.round(afterBaseDiscount * gstFactorForTarget * 100) / 100;
  const computedNegotiatedAdjustment = settlementEnabled
    ? settlementMode === 'exact' && settlementTargetInput !== ''
      ? Math.max(
          0,
          Math.round(
            (afterBaseDiscount - Math.min(Number(settlementTargetInput) || 0, standardPayableAfterDisc) / gstFactorForTarget) * 100
          ) / 100
        )
      : Math.min(afterBaseDiscount, Math.max(0, Number(settlementAdjustmentInput) || 0))
    : 0;
  const totalEffectiveDiscount = Math.min(
    rawChargesSubtotal,
    Math.round((computedBaseDiscount + computedNegotiatedAdjustment) * 100) / 100
  );

  // Hybrid / Split Payment live totals
  const activeCheckInSplits = isHybridCheckInPay
    ? checkInSplitRows.filter(r => (Number(r.amount) || 0) > 0)
    : [];
  const hybridCheckInReceivedSum =
    Math.round(activeCheckInSplits.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
  const effectiveDeskReceivedNow = isNcStay
    ? 0
    : isHybridCheckInPay
    ? hybridCheckInReceivedSum
    : Math.max(0, Number(paidAmount) || 0);

  const liveCheckInBill = calculateBill({
    charges: liveCheckInCharges,
    payments: isNcStay
      ? []
      : [
          ...(advanceAmount > 0
            ? [{ id: 'ci-adv', amount: advanceAmount, method: selectedBooking?.paymentMethod || paymentMethod }]
            : []),
          ...(isHybridCheckInPay
            ? activeCheckInSplits.map((sp, i) => ({
                id: `ci-sp-${i}`,
                amount: Number(sp.amount) || 0,
                method: sp.method,
              }))
            : effectiveDeskReceivedNow > 0
            ? [{ id: 'ci-paid', amount: effectiveDeskReceivedNow, method: paymentMethod }]
            : []),
        ],
    discount: isNcStay ? 0 : totalEffectiveDiscount,
    gstEnabled: !isNcStay && checkInGstMode !== 'non_gst' && gstPercent > 0,
    settings: {
      ...billSettings,
      roomGstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : gstPercent,
      foodGstRate: isNcStay || checkInGstMode === 'non_gst' ? 0 : billSettings.foodGstRate,
      roomRateIncludesGst: !isNcStay && checkInGstMode === 'including_gst',
    },
  });

  const gstTax = liveCheckInBill.totalTax;
  const finalAmount = liveCheckInBill.grandTotal;
  const balanceAmount = liveCheckInBill.balance;

  // Travel Agent Commission Calculation (Auto-calculated on Check-In / Confirmed booking)
  const selectedAgentObj = travelAgents.find(a => a.id === selectedAgentId);
  const computedAgentCommission = selectedAgentId
    ? commissionType === 'percentage'
      ? Math.round((Math.max(0, activeNetSubtotal) * Math.max(0, Number(commissionValue) || 0)) / 100)
      : Math.round(Math.max(0, Number(commissionValue) || 0))
    : 0;

  const handleSelectTravelAgent = (id: string) => {
    setSelectedAgentId(id);
    const ag = travelAgents.find(a => a.id === id);
    if (ag) {
      setCommissionType(ag.commissionType || 'percentage');
      setCommissionValue(Number(ag.commissionValue) || 0);
      setWalkInBookingSource('Travel Agent');
    } else if (walkInBookingSource === 'Travel Agent') {
      setWalkInBookingSource('Direct');
    }
  };

  useEffect(() => {
    if (selectedBooking?.travelAgentId) {
      setWalkInBookingSource('Travel Agent');
    }
  }, [selectedBooking?.id]);

  // Signature & Reception Verification Section meta
  const [checkedInBy, setCheckedInBy] = useState(loggedInUser || 'Front Desk Executive');
  const [registrationLoggedTime, setRegistrationLoggedTime] = useState(getCurrentTimeStr());
  const [guestSignatureData, setGuestSignatureData] = useState<string>('');
  const [receptionistSignatureData, setReceptionistSignatureData] = useState<string>('');

  useEffect(() => {
    if (loggedInUser && (!checkedInBy || checkedInBy === 'Raghu Sir (Owner)' || checkedInBy === 'Front Desk Executive')) {
      setCheckedInBy(loggedInUser);
    }
  }, [loggedInUser]);

  // Completed print document container
  const [activePrintDocument, setActivePrintDocument] = useState<GuestCheckIn | null>(null);
  const [whatsappStatus, setWhatsappStatus] = useState<string | null>(null);

  // Check if booking has already completed stay or checked out
  const isBookingCheckedOutOrCompleted = (b: Booking) => {
    const rawSt = String(b.status || '').toLowerCase().replace(/[\s_-]/g, '');
    if (b.isCompleted || (b as any).isCheckedOut || rawSt === 'checkedout' || rawSt === 'completed') return true;
    const matchingCheckin = checkins.find(
      c =>
        c.id === b.id ||
        ((c as any).bookingId && (c as any).bookingId === b.id) ||
        (c.roomNumber === b.roomNumber &&
          c.guestName === b.guestName &&
          (!b.checkInDate || !c.checkInDate || c.checkInDate === b.checkInDate))
    );
    if (
      matchingCheckin &&
      (matchingCheckin.checkedOutDateTime ||
        String(matchingCheckin.status || '').toLowerCase() === 'checked out')
    ) {
      return true;
    }
    // Only treat a Stay Checkout Invoice as completed when the guest had actually checked in
    if (b.isCheckedIn || matchingCheckin) {
      const matchingCheckoutInvoice = (invoices || []).find(
        inv =>
          !inv.isSeparateInvoice &&
          !String(inv.id || '').startsWith('INV-SEP-') &&
          inv.invoiceStatus !== 'Cancelled' &&
          inv.invoiceStatus !== 'Superseded' &&
          (inv.bookingId === b.id || (inv.checkInId && inv.checkInId === b.id)) &&
          inv.invoiceType === 'Stay Checkout Invoice' &&
          (inv.invoiceStatus === 'Finalized' || inv.isFinalInvoice)
      );
      if (matchingCheckoutInvoice) return true;
    }
    return false;
  };

  // Check if booking is currently checked in (active in-house)
  const isBookingAlreadyCheckedIn = (b: Booking) => {
    const rawSt = String(b.status || '').toLowerCase().replace(/[\s_-]/g, '');
    if (b.isCheckedIn || rawSt === 'checkedin') return true;
    return checkins.some(
      c =>
        !c.checkedOutDateTime &&
        (c.id === b.id || (c.roomNumber === b.roomNumber && c.guestName === b.guestName))
    );
  };

  // Eligible advance reservations (only pending advance reservations waiting to check in)
  const eligibleReservations = bookings
    .filter(b => {
      const rawSt = String(b.status || '').toLowerCase().replace(/[\s_-]/g, '');
      if (b.status === 'Cancelled' || rawSt === 'cancelled') return false;
      // Do NOT show guests who have already completed checkout
      if (isBookingCheckedOutOrCompleted(b)) return false;
      // Do NOT show guests who are already checked in (in-house)
      if (isBookingAlreadyCheckedIn(b)) return false;
      return true;
    })
    .sort((a, b) => {
      const today = getTodayDateStr();
      const aToday = a.checkInDate === today ? 0 : 1;
      const bToday = b.checkInDate === today ? 0 : 1;
      if (aToday !== bToday) return aToday - bToday;
      return (a.checkInDate || '').localeCompare(b.checkInDate || '');
    });

  const todayEligibleReservations = eligibleReservations.filter(b => {
    const today = getTodayDateStr();
    return b.checkInDate === today;
  });

  const dateEligibleReservations = eligibleReservations.filter(b => {
    return b.checkInDate === filterArrivalDate;
  });

  const displayedQueueReservations =
    arrivalQueueFilter === 'today'
      ? todayEligibleReservations
      : arrivalQueueFilter === 'date'
      ? dateEligibleReservations
      : eligibleReservations;

  const filteredEligibleReservations = displayedQueueReservations.filter(b => {
    if (!resSearchQuery.trim()) return true;
    const q = resSearchQuery.trim().toLowerCase();
    return (
      (b.guestName || '').toLowerCase().includes(q) ||
      (b.id || '').toLowerCase().includes(q) ||
      (b.mobile || '').toLowerCase().includes(q) ||
      (b.roomNumber || '').toLowerCase().includes(q) ||
      (b.roomType || '').toLowerCase().includes(q)
    );
  });

  // Helper to compose address without duplicating city/state/country already present in address
  const composeFullAddress = (addr: string, cityVal: string, stateVal: string, countryVal?: string) => {
    const base = (addr || '').trim();
    const baseLower = base.toLowerCase();
    const parts: string[] = [];
    if (base) parts.push(base);
    if (cityVal && cityVal.trim() && !baseLower.includes(cityVal.trim().toLowerCase())) {
      parts.push(cityVal.trim());
    }
    if (stateVal && stateVal.trim() && !baseLower.includes(stateVal.trim().toLowerCase())) {
      parts.push(stateVal.trim());
    }
    if (countryVal && countryVal.trim() && !baseLower.includes(countryVal.trim().toLowerCase())) {
      parts.push(countryVal.trim());
    }
    return parts.join(', ');
  };

  // Detect if a guest being entered in Walk-in mode already has an eligible advance reservation (by Mobile Number or Booking Reference)
  const matchingExistingReservation = React.useMemo(() => {
    if (selectedBooking || editingCheckIn) return undefined;
    const lookupRaw = walkInReservationLookup.trim();
    const lookupLower = lookupRaw.toLowerCase();
    const lookupDigits = lookupRaw.replace(/\D/g, '');
    const mobileDigits = mobile.replace(/\D/g, '');
    const normalizedMobileTail = mobileDigits.length >= 10 ? mobileDigits.slice(-10) : mobileDigits;

    if (lookupRaw.length < 3 && mobileDigits.length < 5) return undefined;

    return eligibleReservations.find(b => {
      if (isBookingAlreadyCheckedIn(b)) return false;
      const bIdLower = String(b.id || '').toLowerCase();
      const bMobDigits = String(b.mobile || '').replace(/\D/g, '');
      const bMobTail = bMobDigits.length >= 10 ? bMobDigits.slice(-10) : bMobDigits;

      // 1. Match by Booking Reference / Booking ID or Mobile typed in lookup box
      if (lookupRaw.length >= 3) {
        if (bIdLower === lookupLower || bIdLower.includes(lookupLower)) return true;
        if (lookupDigits.length >= 5 && bMobDigits && (bMobDigits.includes(lookupDigits) || lookupDigits.includes(bMobTail))) {
          return true;
        }
      }

      // 2. Match by Guest Mobile Number typed in the registration form
      if (mobileDigits.length >= 5 && bMobDigits) {
        if (normalizedMobileTail.length === 10 && bMobTail === normalizedMobileTail) return true;
        if (bMobDigits.includes(mobileDigits)) return true;
      }

      return false;
    });
  }, [selectedBooking, editingCheckIn, walkInReservationLookup, mobile, eligibleReservations]);

  const populateFormFromBooking = (b: Booking, notify = false) => {
    const existingActiveCheckIn = checkins.find(c => c.id === b.id && !c.checkedOutDateTime);
    if (existingActiveCheckIn) {
      setEditingCheckIn(existingActiveCheckIn);
    } else {
      setEditingCheckIn(null);
    }
    setGuestName(b.guestName || '');
    setDob(b.dob || existingActiveCheckIn?.dob || '');
    setMobile(b.mobile || '');
    setEmailAddress(b.emailAddress || b.email || existingActiveCheckIn?.emailAddress || '');
    const rawAddr = (b.address || existingActiveCheckIn?.address || '').trim();
    const cleanedAddrParts = rawAddr
      ? rawAddr
          .split(',')
          .map(p => p.trim())
          .filter(p => Boolean(p) && !/^\d{5,6}$/.test(p) && p.toLowerCase() !== 'india')
      : [];
    setAddress(rawAddr);
    setCity(
      existingActiveCheckIn?.city ||
        (b as any).city ||
        (cleanedAddrParts.length >= 2
          ? cleanedAddrParts[cleanedAddrParts.length - 1]
          : cleanedAddrParts[0] || '')
    );
    setState(
      existingActiveCheckIn?.state ||
        (b as any).state ||
        (cleanedAddrParts.length >= 2
          ? cleanedAddrParts[cleanedAddrParts.length - 1]
          : '')
    );
    setCountry(existingActiveCheckIn?.country || 'India');
    setCheckInDate(b.checkInDate || getTodayDateStr());
    setCheckOutDate(b.checkOutDate || getTomorrowDateStr());
    setArrivalTime(getCurrentTimeStr());
    setRegistrationLoggedTime(getCurrentTimeStr());
    if (b.checkOutTime) setDepartureTime(b.checkOutTime);
    setAdvanceAmount(Number(b.advanceAmount) || 0);
    const loadedBookingDiscount = Number((b as any).discount || (b as any).discountAmount || 0);
    setManualDiscount(loadedBookingDiscount);
    setDiscountEnabled(loadedBookingDiscount > 0);
    setDiscountMode('fixed');
    setDiscountInputValue(loadedBookingDiscount);
    setSettlementEnabled(false);
    setSettlementAdjustmentInput(0);
    setSettlementTargetInput('');
    setSettlementReason('');
    setIsHybridCheckInPay(false);
    setCheckInSplitRows([
      { id: 'chk-split-1', method: 'Cash', amount: 0, reference: '' },
      { id: 'chk-split-2', method: 'UPI', amount: 0, reference: '' },
    ]);
    setPaidAmount(0);
    setNationality(b.nationality || existingActiveCheckIn?.nationality || 'Indian');
    setAdults(b.adults || 2);
    setChildren(b.children || 0);
    setMaleCount(b.maleCount ?? Math.max(1, (b.adults || 2) - 1));
    setFemaleCount(b.femaleCount ?? ((b.adults || 2) > 1 ? 1 : 0));
    setChildCount(b.childCount ?? (b.children || 0));
    setMealPlan(b.mealPlan || 'EP');
    setPurposeOfVisit(b.purposeOfVisit || 'Leisure');
    setComingFrom(b.comingFrom || existingActiveCheckIn?.comingFrom || '');
    setGoingTo(b.goingTo || existingActiveCheckIn?.goingTo || '');
    setTourNo(b.tourNo || existingActiveCheckIn?.tourNo || b.voucherNumber || existingActiveCheckIn?.voucherNumber || '');
    setArrivalDateInIndia(b.arrivalDateInIndia || existingActiveCheckIn?.arrivalDateInIndia || '');
    setDurationOfStayInIndia(b.durationOfStayInIndia || existingActiveCheckIn?.durationOfStayInIndia || '');
    setVoucherNumber(b.voucherNumber || '');
    setSelectedAgentId(b.travelAgentId || '');
    setCommissionType(b.commissionType || 'percentage');
    setCommissionValue(b.commissionValue || 0);
    setSelectedServiceIds((b.bookedServices || []).map(s => String(s.serviceId)));
    setEventMode('rooms');
    setKeptBanquetServices(
      (b.bookedServices || [])
        .filter(s => String(s?.serviceId || '').startsWith('banquet-'))
        .map(s => ({ serviceId: String(s.serviceId), serviceName: String(s.serviceName || 'Banquet'), amount: Number(s.amount) || 0 }))
    );
    setPaymentMethod(b.paymentMethod || 'UPI');
    setCompanyName(b.companyName || '');
    setGstNumber(b.gstNumber || '');
    setHasExtraBed(Boolean(b.hasExtraBed));
    setExtraBedCount(Math.max(1, Number(b.extraBedCount) || 1));
    setExtraBedRate(b.extraBedRate !== undefined ? Number(b.extraBedRate) : 500);
    setExtraBedNightsOverride(b.extraBedNights ? Number(b.extraBedNights) : '');
    const savedExtraPaxAmt = Number(
      b.extraPersonChargeApplied || existingActiveCheckIn?.extraPersonChargeApplied || 0
    );
    const hasSavedExtraPerson = Boolean(
      b.hasExtraPerson || existingActiveCheckIn?.hasExtraPerson || savedExtraPaxAmt > 0
    );
    setApplyExtraPersonCharge(hasSavedExtraPerson);
    setExtraPersonQty(
      Math.max(
        1,
        Number(b.extraPersonCount || existingActiveCheckIn?.extraPersonCount) ||
          Math.max(1, (Number(b.adults) || 2) + (Number(b.children) || 0) - 2)
      )
    );
    if (b.extraPersonRate !== undefined && Number(b.extraPersonRate) >= 0) {
      setExtraPersonRateOverride(Number(b.extraPersonRate));
    } else if (existingActiveCheckIn?.extraPersonRate !== undefined) {
      setExtraPersonRateOverride(Number(existingActiveCheckIn.extraPersonRate));
    } else {
      setExtraPersonRateOverride('');
    }
    setExtraPersonNightsOverride(
      b.extraPersonNights
        ? Number(b.extraPersonNights)
        : existingActiveCheckIn?.extraPersonNights
        ? Number(existingActiveCheckIn.extraPersonNights)
        : ''
    );
    setManualExtraPaxCount('');
    setGuestSignatureData(existingActiveCheckIn?.guestSignatureData || b.guestSignatureData || '');
    setReceptionistSignatureData(existingActiveCheckIn?.receptionistSignatureData || b.receptionistSignatureData || '');
    const parsedCsvRoomNumbers = String(b.roomNumber || '')
      .split(',')
      .map(rn => rn.trim())
      .filter(Boolean);

    const extractedVenueFromNotes = (() => {
      if ((b as any).eventVenueName) return String((b as any).eventVenueName).trim();
      const sr = String((b as any).specialRequests || '');
      const m = sr.match(/Event\s*\/\s*Banquet\s*:\s*([^|]+)/i);
      return m && m[1] ? m[1].trim() : '';
    })();
    setEventVenueName(extractedVenueFromNotes);

    if (b.bookedRooms && b.bookedRooms.length > 1) {
      setCheckInMode('group');
      setGroupName(b.groupName || b.companyName || `${b.guestName} Corporate Group`);
      setGroupBookingId(b.groupBookingId || b.id);
      setGroupRooms(
        b.bookedRooms.map((br, idx) => {
          const matchedGroupRm = rooms.find(r => r.number === br.roomNumber);
          const defaultRmExtraRate =
            Number(matchedGroupRm?.extraPersonCharge) > 0 ? Number(matchedGroupRm?.extraPersonCharge) : 500;
          return {
            id: `GR-ADV-${idx}`,
            roomNumber: br.roomNumber,
            category: String((br as any).roomType || br.category || matchedGroupRm?.category || b.roomType || 'Standard'),
            rate: Number(br.rate) || Number(matchedGroupRm?.rate) || 2000,
            originalRate: Number(br.originalRate || br.rate || matchedGroupRm?.rate) || 2000,
            adults: Number(br.guestsCount) || 2,
            children: 0,
            assignedGuestName: br.guestName || b.guestName,
            assignedGuestMobile: br.guestMobile || b.mobile,
            hasExtraBed: Boolean(br.hasExtraBed),
            extraBedCount: Number(br.extraBedCount) || 1,
            extraBedRate: Number(br.extraBedRate) > 0 ? Number(br.extraBedRate) : defaultRmExtraRate,
          };
        })
      );
    } else if (parsedCsvRoomNumbers.length > 1) {
      const bNightsForGroup = b.nights || calcStayDays(b.checkInDate, b.checkOutDate) || 1;
      const avgPerRoomNight =
        b.bookingAmount && parsedCsvRoomNumbers.length > 0
          ? Math.round(b.bookingAmount / (bNightsForGroup * parsedCsvRoomNumbers.length))
          : 0;
      setCheckInMode('group');
      setGroupName(b.groupName || b.companyName || `${b.guestName} Group`);
      setGroupBookingId(b.groupBookingId || b.id);
      setGroupRooms(
        parsedCsvRoomNumbers.map((rn, idx) => {
          const rmObj = rooms.find(r => r.number === rn);
          const resolvedRate = Number(rmObj?.rate) || avgPerRoomNight || 2000;
          return {
            id: `GR-ADV-${idx}`,
            roomNumber: rn,
            category: String(rmObj?.category || b.roomType || 'Standard'),
            rate: resolvedRate,
            originalRate: resolvedRate,
            adults: 2,
            children: 0,
            assignedGuestName: b.guestName,
            assignedGuestMobile: b.mobile,
            hasExtraBed: idx === 0 ? Boolean(b.hasExtraBed) : false,
            extraBedCount: Number(b.extraBedCount) || 1,
            extraBedRate: Number(b.extraBedRate) || 500,
          };
        })
      );
    } else {
      setCheckInMode('single');
    }
    if (b.passportNumber && !b.aadhaarNumber) {
      setIdType('Passport');
      setIdNumber(b.passportNumber);
    } else if (b.aadhaarNumber) {
      setIdType('Aadhaar');
      setIdNumber(b.aadhaarNumber);
    } else {
      setIdType('Aadhaar');
      setIdNumber('');
    }
    // ID photos the guest uploaded (QR self check-in / online booking) carry over to the check-in form.
    const bAny = b as any;
    const frontDoc = String(bAny.idProofFileData || bAny.idProofUrl || '');
    const backDoc = String(bAny.idProofBackFileData || bAny.idProofBackUrl || '');
    setIdProofFileName(frontDoc ? String(bAny.idProofFileName || 'Guest uploaded ID') : '');
    setIdProofFileData(frontDoc);
    setIdProofBackFileName(backDoc ? String(bAny.idProofBackFileName || 'Guest uploaded ID (back)') : '');
    setIdProofBackFileData(backDoc);
    setIdTypeLabel('');

    const primaryRoomNum =
      String(b.bookedRooms?.[0]?.roomNumber || parsedCsvRoomNumbers[0] || b.roomNumber || '').trim();
    const matchingRoom = rooms.find(r => r.number === primaryRoomNum || r.number === b.roomNumber);
    const bNights = b.nights || calcStayDays(b.checkInDate, b.checkOutDate) || 1;
    let resolvedRoomNum = b.roomNumber || primaryRoomNum || '';

    if (matchingRoom) {
      resolvedRoomNum = b.bookedRooms && b.bookedRooms.length > 1 ? b.roomNumber : matchingRoom.number;
      setSelectedRoomNumber(matchingRoom.number);
      setRoomType(matchingRoom.category);
      setStandardRate(matchingRoom.rate);

      if (b.bookedRooms && b.bookedRooms.length > 0 && Number(b.bookedRooms[0].rate) > 0) {
        setRoomRate(Number(b.bookedRooms[0].rate));
      } else if (Number(b.roomSubtotal) > 0 && parsedCsvRoomNumbers.length <= 1) {
        setRoomRate(Math.round(Number(b.roomSubtotal) / bNights));
      } else if (b.bookingAmount && parsedCsvRoomNumbers.length <= 1) {
        const embeddedBed =
          b.hasExtraBed && (!b.bookedRooms || b.bookedRooms.length === 0)
            ? (Number(b.extraBedCount) || 1) * (Number(b.extraBedRate) || 500) * bNights
            : 0;
        const embeddedPax = Number(b.extraPersonChargeApplied || 0);
        const embeddedEarly = Number(b.earlyCheckInCharge || 0);
        const pureRoomTotal = Math.max(0, Number(b.bookingAmount) - embeddedBed - embeddedPax - embeddedEarly);
        setRoomRate(pureRoomTotal > 0 ? Math.round(pureRoomTotal / bNights) : matchingRoom.rate);
      } else {
        setRoomRate(matchingRoom.rate);
      }

      setExtraPersonCharge(
        Number(matchingRoom.extraPersonCharge) > 0 ? Number(matchingRoom.extraPersonCharge) : 500
      );
      setBaseOccupancy(matchingRoom.baseOccupancy ?? 2);
    } else {
      const fallbackRoom =
        rooms.find(r => r.category === b.roomType && r.status !== 'Occupied') ||
        rooms.find(r => r.status !== 'Occupied') ||
        rooms[0];
      resolvedRoomNum = b.roomNumber || fallbackRoom?.number || '';
      setSelectedRoomNumber(primaryRoomNum || fallbackRoom?.number || '');
      setRoomType(b.roomType || fallbackRoom?.category || 'Standard');
      const defaultRate = fallbackRoom?.rate || 2000;
      setStandardRate(defaultRate);
      if (b.bookedRooms && b.bookedRooms.length > 0 && Number(b.bookedRooms[0].rate) > 0) {
        setRoomRate(Number(b.bookedRooms[0].rate));
      } else if (b.bookingAmount && parsedCsvRoomNumbers.length <= 1) {
        setRoomRate(Math.round(b.bookingAmount / bNights));
      } else {
        setRoomRate(defaultRate);
      }
      setExtraPersonCharge(
        Number(fallbackRoom?.extraPersonCharge) > 0 ? Number(fallbackRoom?.extraPersonCharge) : 500
      );
      setBaseOccupancy(fallbackRoom?.baseOccupancy ?? 2);
    }

    const isBkgWithoutGst =
      b.isWithoutGst === true || (b.gstRate !== undefined && Number(b.gstRate) <= 0);
    if (isBkgWithoutGst) {
      setGstPercent(0);
      setCheckInGstMode('non_gst');
    } else if (b.roomRateIncludesGst) {
      setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : Number(b.gstRate) || 5);
      setCheckInGstMode('including_gst');
    } else {
      setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : Number(b.gstRate) || 5);
      setCheckInGstMode('gst_extra');
    }

    if (notify) {
      showToast(
        `Autofilled Advance Booking details for ${b.guestName}${resolvedRoomNum ? ` (Rooms: ${resolvedRoomNum})` : ''}!`,
        'success'
      );
    }
  };

  const lastPopulatedBookingRef = React.useRef<string>('');

  const handleSelectAdvanceBooking = (b: Booking) => {
    lastPopulatedBookingRef.current = `${b.id}:${rooms.length > 0 ? 'ready' : 'empty'}`;
    setActiveSessionBookingId(null);
    activeSessionCategoryRef.current = '';
    setSelectedBooking(b);
    populateFormFromBooking(b, true);
  };

  // Autofill dynamic template on selecting booking (without wiping typed fields on background room polls)
  useEffect(() => {
    if (!selectedBooking) {
      lastPopulatedBookingRef.current = '';
      return;
    }
    const key = `${selectedBooking.id}:${rooms.length > 0 ? 'ready' : 'empty'}`;
    if (lastPopulatedBookingRef.current !== key) {
      const shouldToast = !lastPopulatedBookingRef.current.startsWith(`${selectedBooking.id}:`);
      lastPopulatedBookingRef.current = key;
      populateFormFromBooking(selectedBooking, shouldToast);
    }
  }, [selectedBooking, rooms]);

  // When switching to Walk-In mode, ensure form is ready for direct walk-in check-in
  const prevEffectiveModeRef = React.useRef<'walkin' | 'checkin'>(effectiveMode);
  useEffect(() => {
    const prevMode = prevEffectiveModeRef.current;
    prevEffectiveModeRef.current = effectiveMode;
    if (effectiveMode === 'walkin') {
      if (prevMode !== 'walkin' && selectedBooking) {
        setSelectedBooking(null);
      }
      setEditingCheckIn(null);
      paymentDateManualRef.current = false;
      walkInBookingDateManualRef.current = false;
      setWalkInBookingDate(getTodayDateStr());
      setWalkInBookingSource('Walk-in');
      setWalkInBookingStatus('Confirmed');
      if (!selectedRoomNumber) {
        const firstAvail = rooms.find(r => isRoomTrulyAvailable(r));
        if (firstAvail) {
          setSelectedRoomNumber(firstAvail.number);
        }
      }
    }
  }, [effectiveMode]);

  return {
    ...model,
    setGuestName, setMobile, setEmailAddress, setAddress, setCity, setState, setCountry, setNationality,
    setIdType, setIdNumber, setPurposeOfVisit, setSecondaryGuests, isRoomTrulyAvailable,
    setSelectedRoomNumber, setAdults, setChildren, setOtherCharges, setAdvanceAmount, setCheckedInBy,
    setEditingCheckIn, setIsViewOnly, setCheckInMode, setDob, setCompanyName, setGstNumber, setComingFrom,
    setGoingTo, setTourNo, setArrivalDateInIndia, setDurationOfStayInIndia, setMealPlan, setVoucherNumber,
    setSelectedAgentId, setCommissionType, setCommissionValue, setMaleCount, setFemaleCount,
    setChildCount, setIdProofFileName, setIdProofFileData, setIdProofBackFileName, setIdProofBackFileData,
    setIdTypeLabel, setSelectedServiceIds, setRoomRate, setManualDiscount, setDiscountEnabled,
    setDiscountMode, setDiscountInputValue, setSettlementEnabled, setSettlementAdjustmentInput,
    setSettlementTargetInput, setSettlementReason, setCheckInDate, setCheckOutDate, setArrivalTime,
    setDepartureTime, setApplyEarlyCheckInCharge, setEarlyCheckInCustomRate, setLoadedExtraChargeIds,
    setCustomExtraRows, setCustomAddonLabel, setCustomAddonQty, setCustomAddonRate, setCustomAddonNotes,
    setLoadedPaymentIds, setLoadedSinglePaymentMeta, setIsHybridCheckInPay, setCheckInSplitRows,
    setPaidAmount, setPaymentMethod, setSinglePaymentRef, setWizardStep, setGstPercent,
    configuredDefaultGst, setCheckInGstMode, setHasExtraBed, setIsNcStay, setExtraBedCount,
    setExtraBedRate, setExtraBedNightsOverride, extraChargeTouchedRef, setApplyExtraPersonCharge,
    setExtraPersonQty, setExtraPersonRateOverride, setExtraPersonNightsOverride, setManualExtraPaxCount,
    setGuestSignatureData, setReceptionistSignatureData, setGroupName, setGroupBookingId, setGroupRooms,
    setActiveSubTab, effectiveMode, setIsCFormRequired, groupRooms, guestName, mobile,
    setQuickGroupSelectedRooms, setShowQuickGroupPicker, userCountTouchedRef, selectedRoomNumber,
    roomRate, adults, children, hasExtraBed, extraBedCount, extraBedRate, checkInDate, checkOutDate,
    editingCheckIn, idNumber, idType, secondaryGuests, isSubmittingAction, checkInMode,
    isEditingExistingDates, isExtraBedAllowedForRoom, isNcStay, isHybridCheckInPay,
    effectiveDeskReceivedNow, activeCheckInSplits, advanceAmount, finalAmount, settlementEnabled,
    settlementReason, setIsSubmittingAction, bookingCategory, groupBookingId, walkInPreviewBookingId,
    address, addressLine2, pincode, paymentDate, paymentMethod, singlePaymentRef, roomType, standardRate,
    hallOn, eventMode, setEventMode, hallOnlyAllowed, hallOnly, hallOnlyBill, hallGstAllowed, hallOnlyWithGst,
    setHallOnlyWithGst, hallDiscount, setHallDiscount, hallAdvance, setHallAdvance, hallPayMethod, setHallPayMethod,
    saveHallOnlyBooking, savedHallBooking, setSavedHallBooking, hallGstMode, setHallGstMode, hallEffectiveGstMode,
    hallTarget, setHallTarget, hallTargetOn, setHallTargetOn, hallDiscountOn, setHallDiscountOn, hallNc, setHallNc,
    hallUtr, setHallUtr, hallQuote, hallExtras, hallDays, hallEndDate, hallSplitOn, setHallSplitOn, hallSplits, setHallSplits, hallAdvanceValue, hallId, setHallId, hallEventType, setHallEventType, hallSlot, setHallSlot, hallStart,
    setHallStart, hallEnd, setHallEnd, hallGuests, setHallGuests, hallFoc, setHallFoc, hallPlate, setHallPlate,
    hallMenu, setHallMenu, keptBanquetServices, eventHalls, hallObj, hallHours, hallFoodPax, hallPlateRate,
    hallRentVal, hallFoodVal, hallStatusOf, banquetLines, validateBanquetHall, finalizeBanquetHall, resetBanquetHall,
    tickedServices, serviceLineTotalOf, companyName, eventVenueName, specialRequestTags,
    specialRequestNotes, dob, emailAddress, nationality, groupName, checkInGstMode, gstPercent, gstNumber,
    arrivalTime, departureTime, stayNights, mealPlan, purposeOfVisit, comingFrom, goingTo, tourNo,
    voucherNumber, selectedAgentId, commissionType, commissionValue, computedAgentCommission,
    walkInBookingSource, bookingCategoryToDisplayType, effectiveRoomChargesTotal, totalEffectiveDiscount,
    singleExtraCalc, effectiveExtraBedTotal, applyExtraPersonCharge, extraPersonQty,
    effectiveExtraPaxRate, effectiveExtraPaxNights, effectiveExtraPersonChargesTotal,
    isFutureAdvanceArrival, customGuestsHotelId, city, state, country, idTypeLabel, idProofFileName,
    idProofFileData, idProofBackFileName, idProofBackFileData, setInlineBookingSuccess, isViewOnly,
    isRoomOutOfOrderForCheckIn, isRoomDirtyForCheckIn, canAuthoriseHkOverride, hkOverrideApproved,
    hkOverrideReason, getRoomOverlappingBooking, walkInIdSeed, checkInIntentRef, isCFormRequired,
    cFormGender, cFormDob, cFormPassportCountry, cFormPassportIssueDate, cFormPassportExpiryDate,
    cFormVisaNumber, cFormVisaType, cFormVisaIssueDate, cFormVisaExpiryDate, cFormVisaPlaceOfIssue,
    cFormArrivalDateInIndia, cFormPortOfArrival, cFormAddressInHomeCountry, cFormCityInHomeCountry,
    cFormCountryInHomeCountry, cFormPurposeOfVisit, cFormNextDestination, loadedPaymentIds,
    loadedSinglePaymentMeta, paymentNotes, discountEnabled, manualDiscount, totalOccupants,
    extraGuestsCount, loadedExtraChargeIds, serviceQtyMap, serviceAmountOf, customAddonSingleTotal,
    customAddonLabel, customAddonQty, customAddonNotes, customExtraRows, otherCharges, selectedAgentObj,
    composeFullAddress, billSettings, arrivalDateInIndia, durationOfStayInIndia, maleCount, femaleCount,
    childCount, stayHours, computedStayHours, earlyCheckInInfo, hasSavedEarlyCheckIn,
    applyEarlyCheckInCharge, earlyCheckInCharge, groupTotalGuests, groupRoomChargesPerNight,
    discountReason, gstTax, walkInBookingDate, walkInBookingStatus, isSameDayStay, settlementTargetInput,
    setActivePrintDocument, setWalkInIdSeed, setWalkInReservationLookup, paymentDateManualRef,
    walkInBookingDateManualRef, setPaymentDate, setWalkInBookingDate, setPrimaryGender, setServiceQtyMap,
    setServicePriceMap, setDiscountReason, setWalkInBookingSource, setWalkInBookingStatus,
    activePrintDocument, setWhatsappStatus, extraPersonChargesTotal, showConfig, setShowConfig,
    configLogo, setConfigLogo, configName, setConfigName, configAddress, setConfigAddress, configGST,
    setConfigGST, configPhone, setConfigPhone, configEmail, setConfigEmail, configWebsite,
    setConfigWebsite, handleApplyBranding, whatsappStatus, switchWorkflowTab, activeSubTab,
    isEditBannerExpanded, setIsEditBannerExpanded, showAllCheckedInGuests, setShowAllCheckedInGuests,
    handleAddGroupRoom, arrivalQueueFilter, todayEligibleReservations, filterArrivalDate,
    dateEligibleReservations, eligibleReservations, setArrivalQueueFilter, setFilterArrivalDate,
    resSearchQuery, setResSearchQuery, handleSelectAdvanceBooking, filteredEligibleReservations,
    walkInReservationLookup, matchingExistingReservation, handleRenewPrice, extraBedTotal,
    handleUpdateGroupRoom, handleRemoveGroupRoom, groupExtraBedPerNight, groupRoomChargesTotal,
    groupExtraBedChargesTotal, baseOccupancy, selectedRoomMaxOccupancy, handleArrivalDateChange,
    handleDepartureDateChange, earlyCheckInCustomRate, setIsDraggingFile, isDraggingFile,
    cFormPassportNumber, setCFormPassportNumber, setCFormPassportIssueDate, setCFormPassportExpiryDate,
    setCFormVisaNumber, setCFormVisaType, setCFormVisaExpiryDate, setCFormPortOfArrival,
    setCFormNextDestination, cFormHomeCountryAddress, setCFormHomeCountryAddress, handleAddSecondaryGuest,
    handleRemoveSecondaryGuest, handleSecondaryGuestChange, effectiveTotalOccupants,
    effectiveBaseOccupancy, manualExtraPaxCount, effectiveExtraGuestsCount, resolvedSingleExtraPaxCount,
    extraPersonCharge, setExtraPersonCharge, servicesTotal, serviceCatalog, selectedServiceIds,
    effectiveEarlyCheckInCharge, paidAmount, checkInSplitRows, balanceAmount,
    isCheckInGstLockedByExistingInvoice, existingStayPrimaryInvoice, existingStayFolioCharges,
    existingStayFolioSubtotal, setShowAdvanceLookup, showAdvanceLookup, inlineBookingSuccess,
    activeSelectedRoomObj, customAddonTotal, handleSelectBookingCategory, todayIstStr, setStayHours,
    handleSelectStayHours, handleArrivalDateBlur, handleArrivalTimeChange, handleDepartureDateBlur,
    handleDepartureTimeChange, handleSelectTravelAgent, setEventVenueName, setHkOverrideApproved,
    setHkOverrideReason, singleTotalOccupants, extraPersonRateOverride, extraPersonNightsOverride,
    extraBedNightsOverride, showQuickGroupPicker, quickGroupSelectedRooms, groupExtraGuestsCount,
    groupExtraPersonChargesTotal, setShowExtraChargesSection, customExtraRowsTotal,
    showExtraChargesSection, guestSearchTerm, setGuestSearchTerm, setAddressLine2, setPincode,
    setCFormPassportCountry, handleUpdateSecondaryGuest, setShowPackagesSection, showPackagesSection,
    serviceUnitOf, servicePriceMap, customAddonRate, setShowSpecialReqSection, showSpecialReqSection,
    setSpecialRequestTags, setSpecialRequestNotes, liveCheckInCharges, discountMode, discountInputValue,
    setSettlementMode, settlementMode, settlementAdjustmentInput, commEmail, setCommEmail, commSms,
    setCommSms, setGstInvoiceCategory, gstInvoiceCategory, useConfiguredPay, hotelPayCfg, hotelPayModes,
    matchesFolioDate, folioFilter, setFolioFilter, applyFolioDatePreset, folioDatePreset, folioFromDate,
    setFolioDatePreset, setFolioFromDate, folioToDate, setFolioToDate, calcStayDays,
    setSelectedCheckInForView, selectedCheckInForView, cformFromDate, setCformFromDate, cformToDate,
    setCformToDate,
  };
}
