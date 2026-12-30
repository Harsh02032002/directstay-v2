import React, { useState, useEffect } from 'react';
import { GuestDeleteModalTarget } from '../../../guests/GuestDeleteConfirmModal';
import { Booking, RoomCategory, BookingSource, PaymentMethod, BookingStatus, Invoice, WaterBottleRecord, BookedServiceSelection, MealPlanType, BookedRoom } from '@directstay/shared/types/pms';
import { getCurrentTimeStr } from '@directstay/shared/dates/stayTimeUtils';
import { showToast } from '@directstay/shared/lib/toast';
import { BillCharge, BillSettings, normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { ReservationSegment } from '../../reservationHelpers';
import { ReservationViewProps } from '../types';
import { getTodayDateStr, getFutureDateStr } from '../utils/reservationDates';

export function useReservations({
  bookings,
  rooms,
  checkins = [],
  onUpdateCheckins,
  posOrders = [],
  loggedInUser,
  currentRole,
  onUpdateBookings,
  onUpdateRooms,
  onCheckIn,
  onCheckOut,
  onOpenCalendar,
  hotelSettings,
  invoices = [],
  onUpdateInvoices,
  onAddAuditLog,
  waterBottles,
  onUpdateWaterBottles,
  initialPreselectedBooking,
  onClearInitialPreselect,
  onMoveToDeletedFolder,
  travelAgents = [],
  onUpdateTravelAgents,
  onCascadeDeleteGuest,
}: ReservationViewProps) {
  const [deleteGuestTarget, setDeleteGuestTarget] = useState<GuestDeleteModalTarget | null>(null);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);

  // Date-Wise Filter state: All, Today, Yesterday, Date, This Month, From -> To Date
  const [dateFilterType, setDateFilterType] = useState<'All' | 'Today' | 'Yesterday' | 'Date' | 'This Month' | 'Range'>('All');
  const [filterSingleDate, setFilterSingleDate] = useState<string>(getTodayDateStr());
  const [filterStartDate, setFilterStartDate] = useState(getTodayDateStr());
  const [filterEndDate, setFilterEndDate] = useState(getFutureDateStr(7));

  // Edit reservation state
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);

  // Cancel & Refund + Payment Failure state
  const [cancellingBooking, setCancellingBooking] = useState<Booking | null>(null);
  const [refundAmountInput, setRefundAmountInput] = useState<number>(0);
  const [refundModeInput, setRefundModeInput] = useState<string>('UPI');
  const [refundRefInput, setRefundRefInput] = useState<string>('');
  const [cancelReasonInput, setCancelReasonInput] = useState<string>('Guest requested cancellation');

  const [paymentIssueBooking, setPaymentIssueBooking] = useState<Booking | null>(null);
  const [paymentFailureReasonInput, setPaymentFailureReasonInput] = useState<string>('UPI / Online Transaction Declined or Timed Out');

  // Form Fields
  const [customBookingId, setCustomBookingId] = useState('');
  const [bookingDateInput, setBookingDateInput] = useState(getTodayDateStr());
  const [guestName, setGuestName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [address, setAddress] = useState('');
  const [nationality, setNationality] = useState('Indian');
  const [companyName, setCompanyName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const allowBackDatedCheckIn = Boolean(hotelSettings?.allowBackDatedCheckIn);
  const [purposeOfVisit, setPurposeOfVisit] = useState('Personal / Leisure');
  const [checkInDate, setCheckInDate] = useState(getTodayDateStr());
  const [checkOutDate, setCheckOutDate] = useState(getFutureDateStr(1));
  const [checkInTime, setCheckInTime] = useState(getCurrentTimeStr());
  const [checkOutTime, setCheckOutTime] = useState(hotelSettings?.checkOutTime || '11:00 AM');
  const [roomType, setRoomType] = useState<RoomCategory>('Standard');
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>('');
  const [adults, setAdults] = useState<number | ''>(2);
  const [children, setChildren] = useState<number | ''>(0);
  const [maleCount, setMaleCount] = useState<number>(1);
  const [femaleCount, setFemaleCount] = useState<number>(1);
  const [childCount, setChildCount] = useState<number>(0);
  const [mealPlan, setMealPlan] = useState<MealPlanType>('EP');
  const [occupancyType, setOccupancyType] = useState<'Single' | 'Double'>('Double');
  const [singleRate, setSingleRate] = useState<number>(1800);
  const [doubleRate, setDoubleRate] = useState<number>(2000);
  const [hasExtraBed, setHasExtraBed] = useState<boolean>(false);
  const [extraBedCount, setExtraBedCount] = useState<number>(1);
  const [extraBedRate, setExtraBedRate] = useState<number>(500);
  const [bookingSource, setBookingSource] = useState<BookingSource>('Direct');
  const [bookingStatus, setBookingStatus] = useState<BookingStatus>('In Process');
  const [stayHours, setStayHours] = useState<number | ''>('');
  const [roomPrice, setRoomPrice] = useState(2000);
  const [bookingPrice, setBookingPrice] = useState(2000);
  const [bookingGstRate, setBookingGstRate] = useState<number>(
    hotelSettings?.isGstEnabled === false ? 0 : Number(hotelSettings?.defaultGstRate ?? 5)
  );
  type GstOptionMode = 'non_gst' | 'gst_extra' | 'including_gst';
  const [bookingGstMode, setBookingGstMode] = useState<GstOptionMode>(() => {
    if (hotelSettings?.isGstEnabled === false) return 'non_gst';
    if (hotelSettings?.roomRateIncludesGst) return 'including_gst';
    return 'gst_extra';
  });

  // Hybrid / Split Advance Payment State
  const [isHybridAdvance, setIsHybridAdvance] = useState<boolean>(false);
  const [advanceSplitRows, setAdvanceSplitRows] = useState<
    Array<{ id: string; method: PaymentMethod; amount: number | ''; ref: string }>
  >([
    { id: 'adv-sp-1', method: 'Cash', amount: '', ref: '' },
    { id: 'adv-sp-2', method: 'UPI', amount: '', ref: '' },
  ]);

  // Corporate / Multi-Room Selection State (driven by No. of Rooms)
  const [numberOfRooms, setNumberOfRooms] = useState<number>(1);
  const [isMultiRoomMode, setIsMultiRoomMode] = useState<boolean>(false);
  const [multiRoomSelections, setMultiRoomSelections] = useState<BookedRoom[]>([]);

  // Travel Agent & Commission State
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [commissionType, setCommissionType] = useState<'percentage' | 'fixed'>('percentage');
  const [commissionValue, setCommissionValue] = useState<number>(0);
  const [showQuickAddAgent, setShowQuickAddAgent] = useState<boolean>(false);
  const [quickAgentName, setQuickAgentName] = useState('');
  const [quickAgencyName, setQuickAgencyName] = useState('');
  const [quickAgentMobile, setQuickAgentMobile] = useState('');
  const [quickAgentCommType, setQuickAgentCommType] = useState<'percentage' | 'fixed'>('percentage');
  const [quickAgentCommVal, setQuickAgentCommVal] = useState<string>('10');

  // Voucher Number for Step 2 Advance Payment
  const [voucherNumber, setVoucherNumber] = useState('');

  // Optional hotel services (configured under Front Desk > Guest Services, or added on-the-fly)
  const [customServices, setCustomServices] = useState<WaterBottleRecord[]>([]);
  const [showAddServiceBox, setShowAddServiceBox] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState<number>(500);
  const [newServiceIsPerPerson, setNewServiceIsPerPerson] = useState<boolean>(false);

  const [serviceCustomRates, setServiceCustomRates] = useState<Record<string, number>>({});
  const [servicePerPerson, setServicePerPerson] = useState<Record<string, boolean>>({});
  const [serviceQuantities, setServiceQuantities] = useState<Record<string, number>>({});

  const serviceCatalog = React.useMemo(() => {
    const fromProps = (waterBottles || []).filter(w => w.recordType === 'service_catalog');
    const existingIds = new Set(fromProps.map(s => String(s.id)));
    const merged = [...fromProps];
    for (const cs of customServices) {
      if (!existingIds.has(String(cs.id))) {
        merged.push(cs);
      }
    }
    return merged;
  }, [waterBottles, customServices]);

  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

  const serviceAmountOf = (s: WaterBottleRecord) => {
    const sid = String(s.id);
    const unitPrice = serviceCustomRates[sid] !== undefined
      ? serviceCustomRates[sid]
      : Math.max(0, Number(s.configuredAmount ?? s.chargeAmount ?? 0));
    const isPerPerson = servicePerPerson[sid] !== undefined
      ? servicePerPerson[sid]
      : Boolean((s as any).isPerPerson);
    const defaultQty = isPerPerson ? Math.max(1, Number(adults) || 1) : 1;
    const qty = serviceQuantities[sid] !== undefined ? serviceQuantities[sid] : defaultQty;
    return unitPrice * qty;
  };

  const tickedServices = serviceCatalog.filter(s => selectedServiceIds.includes(String(s.id)));
  // Hall rent and banquet food booked with this reservation are not catalog services: keep them on edit.
  const keptHallServices: BookedServiceSelection[] = (editingBooking?.bookedServices || []).filter(s =>
    String(s?.serviceId || '').startsWith('banquet-')
  );
  const servicesTotal =
    tickedServices.reduce((sum, s) => sum + serviceAmountOf(s), 0) +
    keptHallServices.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

  const bookedServicesPayload: BookedServiceSelection[] = tickedServices.map(s => {
    const sid = String(s.id);
    const unitPrice = serviceCustomRates[sid] !== undefined
      ? serviceCustomRates[sid]
      : Math.max(0, Number(s.configuredAmount ?? s.chargeAmount ?? 0));
    const isPerPerson = servicePerPerson[sid] !== undefined
      ? servicePerPerson[sid]
      : Boolean((s as any).isPerPerson);
    const defaultQty = isPerPerson ? Math.max(1, Number(adults) || 1) : 1;
    const qty = serviceQuantities[sid] !== undefined ? serviceQuantities[sid] : defaultQty;
    const label = isPerPerson
      ? `${String(s.serviceName || 'Service')} (₹${unitPrice.toLocaleString('en-IN')} × ${qty} Person${qty > 1 ? 's' : ''})`
      : qty > 1
      ? `${String(s.serviceName || 'Service')} (₹${unitPrice.toLocaleString('en-IN')} × ${qty})`
      : `${String(s.serviceName || 'Service')} (₹${unitPrice.toLocaleString('en-IN')})`;
    return {
      serviceId: sid,
      serviceName: label,
      amount: serviceAmountOf(s)
    };
  }).concat(keptHallServices);

  const handleCreateCustomService = () => {
    const trimmed = newServiceName.trim();
    if (!trimmed) {
      showToast('Please enter a service name.', 'warning');
      return;
    }
    const sId = `SRV-CUST-${Date.now()}`;
    const newRecord: WaterBottleRecord = {
      id: sId,
      serviceId: sId,
      hotelId: hotelSettings?.id || 'hotel-1',
      recordType: 'service_catalog',
      serviceName: trimmed,
      configuredAmount: newServicePrice,
      chargeAmount: newServicePrice,
      unitPrice: newServicePrice,
      totalAmount: newServicePrice,
      isChargeable: true,
      roomNumber: 'CATALOG',
      quantity: 1,
      date: getTodayDateStr(),
      dateTime: new Date().toISOString(),
      deliveredBy: 'Front Desk'
    };
    (newRecord as any).isPerPerson = newServiceIsPerPerson;

    setCustomServices(prev => [...prev, newRecord]);
    if (onUpdateWaterBottles && waterBottles) {
      onUpdateWaterBottles([...waterBottles, newRecord]);
    }

    // Auto-select this newly created service
    setSelectedServiceIds(prev => [...prev, sId]);
    setServiceCustomRates(prev => ({ ...prev, [sId]: newServicePrice }));
    setServicePerPerson(prev => ({ ...prev, [sId]: newServiceIsPerPerson }));
    const defaultQty = newServiceIsPerPerson ? Math.max(1, Number(adults) || 1) : 1;
    setServiceQuantities(prev => ({ ...prev, [sId]: defaultQty }));

    // Reset inputs
    setNewServiceName('');
    setNewServicePrice(500);
    setNewServiceIsPerPerson(false);
    setShowAddServiceBox(false);
    showToast(`Service "${trimmed}" added and selected.`, 'success');

    // Background persistence to backend
    fetch('/api/guest-services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceName: trimmed,
        amount: newServicePrice,
        hotelId: hotelSettings?.id || 'hotel-1',
        isPerPerson: newServiceIsPerPerson,
      })
    }).catch(() => {});
  };
  // Progressive Wizard & Save Confirmation states
  const [formStep, setFormStep] = useState(1);
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');
  const [savedBooking, setSavedBooking] = useState<Booking | null>(null);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);

  const [formError, setFormError] = useState('');

  // Handle prefill from Room Matrix click or PMS Overview Quick Book
  useEffect(() => {
    if (initialPreselectedBooking) {
      if (initialPreselectedBooking.roomNumber) setSelectedRoomNumber(initialPreselectedBooking.roomNumber);
      if (initialPreselectedBooking.roomType) setRoomType(initialPreselectedBooking.roomType as RoomCategory);
      if (initialPreselectedBooking.checkInDate) {
        setCheckInDate(initialPreselectedBooking.checkInDate);
        setCheckOutDate(initialPreselectedBooking.checkInDate);
      }
      if (initialPreselectedBooking.checkInTime) setCheckInTime(initialPreselectedBooking.checkInTime);
      const rm = rooms.find(r => r.number === initialPreselectedBooking.roomNumber);
      if (rm) {
        setRoomPrice(rm.rate);
        setBookingPrice(rm.rate);
      }
      setIsFormOpen(true);
      setFormStep(1);
      onClearInitialPreselect?.();
      return;
    }

    try {
      const quickDraftRaw = sessionStorage.getItem('directstay_quick_booking_draft');
      if (quickDraftRaw) {
        const parsedDraft = JSON.parse(quickDraftRaw);
        if (!parsedDraft?.bookingMode || parsedDraft.bookingMode === 'reservations') {
          sessionStorage.removeItem('directstay_quick_booking_draft');
          if (parsedDraft.checkInDate) setCheckInDate(String(parsedDraft.checkInDate));
          if (parsedDraft.checkOutDate) setCheckOutDate(String(parsedDraft.checkOutDate));
          if (parsedDraft.numGuests) setAdults(Math.max(1, Number(parsedDraft.numGuests)));
          if (parsedDraft.extraBeds !== undefined) {
            const eb = Number(parsedDraft.extraBeds) || 0;
            setHasExtraBed(eb > 0);
            if (eb > 0) setExtraBedCount(eb);
          }
          if (parsedDraft.extraPersonRate) setExtraBedRate(Number(parsedDraft.extraPersonRate) || 500);
          const firstReq = Array.isArray(parsedDraft.requirements) ? parsedDraft.requirements[0] : null;
          const assignedRmNo = firstReq?.assignedRooms?.[0] || parsedDraft?.preselectedRoom?.number || '';
          if (assignedRmNo) setSelectedRoomNumber(String(assignedRmNo));
          if (firstReq?.categoryName) setRoomType(firstReq.categoryName as RoomCategory);
          const rm = rooms.find(r => r.number === String(assignedRmNo)) || rooms.find(r => r.category === firstReq?.categoryName);
          const effectiveRate = Number(firstReq?.unitPrice) || rm?.rate || 2000;
          const nCount = parsedDraft.checkInDate && parsedDraft.checkOutDate
            ? Math.max(1, Math.ceil((new Date(parsedDraft.checkOutDate).getTime() - new Date(parsedDraft.checkInDate).getTime()) / (1000 * 60 * 60 * 24)))
            : 1;
          setRoomPrice(effectiveRate);
          setBookingPrice(effectiveRate * nCount);
          if (parsedDraft.withGst === false || Number(parsedDraft.gstRate) === 0) {
            setBookingGstRate(0);
            setBookingGstMode('non_gst');
          } else if (parsedDraft.roomRateIncludesGst) {
            setBookingGstRate(
              hotelSettings?.isGstEnabled === false
                ? 0
                : Number(hotelSettings?.defaultGstRate ?? 5)
            );
            setBookingGstMode('including_gst');
          } else {
            setBookingGstRate(
              hotelSettings?.isGstEnabled === false
                ? 0
                : Number(hotelSettings?.defaultGstRate ?? 5)
            );
            setBookingGstMode('gst_extra');
          }
          setIsFormOpen(true);
          setFormStep(1);
          return;
        }
      }

      const preselectRaw = sessionStorage.getItem('pms_preselect_room');
      const openAdvance = sessionStorage.getItem('pms_open_advance_modal');
      if (preselectRaw) {
        sessionStorage.removeItem('pms_preselect_room');
        sessionStorage.removeItem('pms_open_advance_modal');
        const parsed = JSON.parse(preselectRaw);
        if (parsed?.roomNumber) setSelectedRoomNumber(String(parsed.roomNumber));
        if (parsed?.roomType) setRoomType(parsed.roomType as RoomCategory);
        if (parsed?.checkInDate) {
          setCheckInDate(String(parsed.checkInDate));
          setCheckOutDate(getFutureDateStr(1, String(parsed.checkInDate)));
        }
        const rm = rooms.find(r => r.number === String(parsed?.roomNumber));
        const effectiveRate = Number(parsed?.rate) || rm?.rate || 2000;
        setRoomPrice(effectiveRate);
        setBookingPrice(effectiveRate);
        setIsFormOpen(true);
        setFormStep(1);
      } else if (openAdvance === '1') {
        sessionStorage.removeItem('pms_open_advance_modal');
        setIsFormOpen(true);
        setFormStep(1);
      }
    } catch {
      // ignore storage errors
    }
  }, [initialPreselectedBooking, rooms, onClearInitialPreselect]);

  // Calculate nights dynamically (supports same-day / short-hour stays and open/flexible stays)
  const calNights = () => {
    if (!checkOutDate) return 1; // Open / Flexible stay defaults to 1 night base
    if (checkInDate === checkOutDate) return 1; // Same-day hourly stay count as 1 unit
    const start = new Date(checkInDate);
    const end = new Date(checkOutDate);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return isNaN(diffDays) || diffDays <= 0 ? 1 : diffDays;
  };

  const calNightsForDates = (startStr: string, endStr: string) => {
    if (!endStr) return 1; // Open stay
    if (startStr === endStr) return 1;
    const start = new Date(startStr);
    const end = new Date(endStr);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return isNaN(diffDays) || diffDays <= 0 ? 1 : diffDays;
  };

  const billSettings = normalizeBillSettings(hotelSettings);
  const configuredDefaultGst =
    hotelSettings?.isGstEnabled === false ? 0 : billSettings.roomGstRate;

  const buildBookingStayBill = (bk: Booking, forceGstMode?: boolean) => {
    const nightsCount = bk.nights || calNightsForDates(bk.checkInDate, bk.checkOutDate) || 1;
    const roomObj = rooms.find(r => r.category === bk.roomType || r.number === bk.roomNumber);
    const roomRate = roomObj?.rate || 2000;
    const isBookingWithoutGst =
      forceGstMode !== undefined
        ? !forceGstMode
        : bk.isWithoutGst === true || (bk.gstRate !== undefined && Number(bk.gstRate) <= 0);
    const effectiveRate = isBookingWithoutGst
      ? 0
      : forceGstMode === true
      ? configuredDefaultGst > 0
        ? configuredDefaultGst
        : 5
      : Number(bk.gstRate) > 0
      ? Number(bk.gstRate)
      : configuredDefaultGst;

    const effectiveSettings: BillSettings = {
      ...billSettings,
      roomGstRate: isBookingWithoutGst ? 0 : effectiveRate,
      foodGstRate: isBookingWithoutGst ? 0 : billSettings.foodGstRate || effectiveRate,
      roomRateIncludesGst: Boolean(bk.roomRateIncludesGst),
    };

    const rawBookingAmount = Number(bk.bookingAmount) || roomRate * nightsCount;
    const exBedTotal =
      bk.hasExtraBed && (!Array.isArray(bk.bookedRooms) || bk.bookedRooms.length === 0)
        ? (Number(bk.extraBedCount) || 1) * (Number(bk.extraBedRate) || 500) * nightsCount
        : 0;
    // In ReservationView, bk.bookingAmount includes extraBed when saved from the form — avoid double-charging Extra Bed (H13)
    const adjustedRoomBookingAmount =
      exBedTotal > 0 && rawBookingAmount > exBedTotal
        ? r2(rawBookingAmount - exBedTotal)
        : rawBookingAmount;

    const bookingForFolio: Booking = {
      ...bk,
      nights: nightsCount,
      bookingAmount: adjustedRoomBookingAmount,
    };

    const serviceCharges: BillCharge[] = (bk.bookedServices || [])
      .filter(sv => sv && Number(sv.amount) > 0)
      .map((sv, idx) => ({
        id: `bsvc-${sv.serviceId || idx}`,
        kind: 'service' as const,
        description: sv.serviceName || 'Booked Service',
        amount: Number(sv.amount),
        roomNumber: bk.roomNumber || 'TBD',
        sourceKey: `bsvc:${sv.serviceId || idx}`,
      }));

    return {
      stayBill: buildStayBill({
        booking: bookingForFolio,
        rooms,
        settings: effectiveSettings,
        additionalCharges: serviceCharges,
        gstEnabledOverride: !isBookingWithoutGst && effectiveRate > 0,
      }),
      nightsCount,
      isBookingWithoutGst,
      effectiveRate,
    };
  };

  // ==================== REDESIGNED RESERVATIONS LIST STATE & ACTIONS ====================
  const [viewMode, setViewMode] = useState<'list' | 'table' | 'grid'>('list');
  const [segmentFilter, setSegmentFilter] = useState<'All' | ReservationSegment>(() => {
    try {
      const savedSeg = sessionStorage.getItem('pms_reservation_segment');
      if (savedSeg) {
        sessionStorage.removeItem('pms_reservation_segment');
        return savedSeg as 'All' | ReservationSegment;
      }
    } catch {}
    return 'All';
  });

  useEffect(() => {
    const handleSidebarReservationNav = (evt: Event) => {
      const detail = (evt as CustomEvent)?.detail;
      if (detail?.segment) {
        try {
          sessionStorage.removeItem('pms_reservation_segment');
        } catch {}
        setSegmentFilter(detail.segment as 'All' | ReservationSegment);
        setStatusFilter('All');
        setDateFilterType('All');
        if (detail.segment === 'Group') {
          setIsMultiRoomMode(true);
          setNumberOfRooms((prev) => Math.max(2, prev));
        }
      }
      if (detail?.openModal) {
        setEditingBooking(null);
        setIsFormOpen(true);
        setFormStep(1);
      }
    };
    window.addEventListener('directstay:reservation-nav', handleSidebarReservationNav);
    return () => window.removeEventListener('directstay:reservation-nav', handleSidebarReservationNav);
  }, []);

  return {
    invoices, setViewingInvoice, buildBookingStayBill, billSettings, hotelSettings, onUpdateInvoices,
    onAddAuditLog, viewingInvoice, configuredDefaultGst, bookings, calNightsForDates, calNights, rooms,
    selectedRoomNumber, roomType, adults, children, hasExtraBed, extraBedCount, extraBedRate,
    multiRoomSelections, isMultiRoomMode, roomPrice, bookingPrice, travelAgents, selectedAgentId,
    bookingStatus, commissionType, commissionValue, tickedServices, keptHallServices, serviceAmountOf, advanceAmount,
    paymentMethod, bookingGstMode, bookingGstRate, setDoubleRate, setSingleRate, occupancyType,
    setRoomPrice, setBookingPrice, checkInDate, setMultiRoomSelections, setAdults, quickAgentName,
    quickAgencyName, quickAgentMobile, quickAgentCommType, quickAgentCommVal, onUpdateTravelAgents,
    setSelectedAgentId, setCommissionType, setCommissionValue, setBookingSource, setShowQuickAddAgent,
    setQuickAgentName, setQuickAgencyName, setQuickAgentMobile, setRoomType, setSelectedRoomNumber,
    checkOutDate, setCheckInDate, setCheckOutDate, editingBooking, setIsFormOpen, setEditingBooking,
    setFormStep, setBookingDateInput, setGuestName, setMobile, setEmail, setAadhaarNumber, setAddress,
    setNationality, setCompanyName, setGstNumber, setPurposeOfVisit, setStayHours, setCheckInTime,
    setCheckOutTime, setChildren, setMaleCount, setFemaleCount, setChildCount, setMealPlan,
    setOccupancyType, setHasExtraBed, setExtraBedCount, setExtraBedRate, setNumberOfRooms,
    setIsMultiRoomMode, setVoucherNumber, setBookingStatus, setBookingGstRate, setBookingGstMode,
    setAdvanceAmount, setIsHybridAdvance, setAdvanceSplitRows, setSelectedServiceIds, setPaymentMethod,
    setTransactionId, setNotes, setFormError, setCustomBookingId, segmentFilter, onCheckIn, checkins,
    guestName, mobile, allowBackDatedCheckIn, isHybridAdvance, advanceSplitRows, bookingDateInput,
    transactionId, email, aadhaarNumber, address, nationality, companyName, gstNumber, purposeOfVisit,
    checkInTime, checkOutTime, stayHours, maleCount, femaleCount, childCount, mealPlan, singleRate,
    doubleRate, bookingSource, voucherNumber, notes, bookedServicesPayload, onUpdateCheckins,
    onUpdateRooms, customBookingId, onUpdateBookings, setSavedBooking, setShowWhatsAppModal,
    setCancellingBooking, setRefundAmountInput, setRefundModeInput, setRefundRefInput,
    setCancelReasonInput, cancellingBooking, refundAmountInput, refundModeInput, refundRefInput,
    cancelReasonInput, paymentIssueBooking, paymentFailureReasonInput, setPaymentIssueBooking, search,
    sourceFilter, statusFilter, dateFilterType, filterSingleDate, filterStartDate, filterEndDate,
    posOrders, waterBottles, currentRole, loggedInUser, onCheckOut, onCascadeDeleteGuest,
    setDeleteGuestTarget, onMoveToDeletedFolder, setSegmentFilter, setStatusFilter, onOpenCalendar,
    setViewMode, viewMode, setSearch, setDateFilterType, setFilterSingleDate, setFilterStartDate,
    setFilterEndDate, isFormOpen, formError, showQuickAddAgent, setQuickAgentCommVal, numberOfRooms,
    serviceCatalog, servicesTotal, setShowAddServiceBox, showAddServiceBox, newServiceName,
    setNewServiceName, newServicePrice, setNewServicePrice, newServiceIsPerPerson,
    setNewServiceIsPerPerson, handleCreateCustomService, selectedServiceIds, serviceCustomRates,
    servicePerPerson, serviceQuantities, setServiceQuantities, setServiceCustomRates, setServicePerPerson,
    showWhatsAppModal, savedBooking, setPaymentFailureReasonInput, deleteGuestTarget,
  };
}
