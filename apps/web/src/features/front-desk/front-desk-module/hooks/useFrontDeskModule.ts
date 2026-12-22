import { useEffect, useState, useMemo } from 'react';
import { HybridSplitRow, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { GuestDeleteModalTarget } from '../../../guests/GuestDeleteConfirmModal';
import { BookedCategoryRequirement, BookingRecord, BookingSource, GuestPerson, MealPlanType, PaymentMethod } from '@directstay/shared/types/hub';
import { calculateNights, getDayName, getLocalTodayDateStr, hasBookingDateOverlap } from '../../../../shared/lib/formatters';
import { useHotelTaxSettings } from '../../../../shared/lib/taxSettings';
import { normalizeBillSettings } from '@directstay/shared/billing/billCalculator';
import { FrontDeskModuleProps } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useFrontDeskModule({
  activeSubTab,
  onSubTabChange,
  rooms,
  assetGroups,
  bookings,
  checkins = [],
  tasks = [],
  waterLogs,
  waterBottleEnabled = false,
  billSettings,
  loggedInUser,
  onPrintGrc,
  draftBookingSeed,
  onClearDraftSeed,
  onSaveFullBooking,
  onSelectBooking,
  onOpenCheckIn,
  onQuickCheckOut,
  onOpenRecordPayment,
  onOpenInvoice,
  onOpenPreviewDocument,
  onUpdateGuestDoc,
  onOpenRoomOrder,
  onAddWaterLog,
  onExtendStay,
  onLateCheckOut,
  onChangeRoom,
  onCancelOrNoShowBooking,
  onDeleteGuestRecord,
}: FrontDeskModuleProps) {
  const [deleteGuestTarget, setDeleteGuestTarget] = useState<GuestDeleteModalTarget | null>(null);
  const normalizedSubTab =
    activeSubTab === 'billing'
      ? 'checkout'
      : activeSubTab === 'settings' || activeSubTab === 'calendar'
      ? 'dashboard'
      : activeSubTab;

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const todayIsoStr = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch {
      return getTodayIst();
    }
  }, []);

  const [fdDatePreset, setFdDatePreset] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'all' | 'custom'>('today');
  const [fdFromDate, setFdFromDate] = useState<string>(todayIsoStr);
  const [fdToDate, setFdToDate] = useState<string>(todayIsoStr);
  const [lifecycleBanner, setLifecycleBanner] = useState<string | null>(null);
  const [fdPage, setFdPage] = useState(1);
  const [fdPageSize, setFdPageSize] = useState(10);

  const applyFdDatePreset = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'all') => {
    setFdDatePreset(preset);
    if (preset === 'all') {
      setFdFromDate('');
      setFdToDate('');
    } else if (preset === 'today') {
      setFdFromDate(todayIsoStr);
      setFdToDate(todayIsoStr);
    } else if (preset === 'yesterday') {
      const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      setFdFromDate(y);
      setFdToDate(y);
    } else if (preset === 'this_week') {
      const w = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
      setFdFromDate(w);
      setFdToDate(todayIsoStr);
    } else if (preset === 'this_month') {
      setFdFromDate(`${todayIsoStr.slice(0, 7)}-01`);
      setFdToDate(todayIsoStr);
    }
  };

  useEffect(() => {
    setFdPage(1);
  }, [search, sourceFilter, statusFilter, fdDatePreset, fdFromDate, fdToDate, normalizedSubTab]);

  const [taxSettings] = useHotelTaxSettings();
  const settings = billSettings || normalizeBillSettings(taxSettings);
  const configuredRoomGst = settings.roomGstRate;

  // Step-2 Create / Update Booking State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bookingType, setBookingType] = useState<'Personal' | 'Corporate'>('Personal');
  const [companyName, setCompanyName] = useState('');
  const [companyGst, setCompanyGst] = useState('');
  const [gstInvoice, setGstInvoice] = useState(true);
  const [gstSlab, setGstSlab] = useState<number>(configuredRoomGst);

  useEffect(() => {
    setGstSlab(configuredRoomGst);
  }, [configuredRoomGst, editingId]);
  const [checkInDate, setCheckInDate] = useState(() => getTodayIst());
  const [checkOutDate, setCheckOutDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [isOpenStay, setIsOpenStay] = useState(false);
  const [expectedArrivalTime, setExpectedArrivalTime] = useState('12:00 PM');
  const [numGuests, setNumGuests] = useState(2);
  const [extraBeds, setExtraBeds] = useState(0);
  const [extraPersonRate, setExtraPersonRate] = useState<number>(() => {
    const rmCharge = Number(rooms[0]?.extraPersonCharge);
    return rmCharge > 0 ? rmCharge : 500;
  });
  const [mobile, setMobile] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [comingFrom, setComingFrom] = useState('');
  const [goingTo, setGoingTo] = useState('');
  const [tourNo, setTourNo] = useState('');
  const [source, setSource] = useState<BookingSource>('WALK-IN');
  const [sourceBookingId, setSourceBookingId] = useState('');
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [advanceMethod, setAdvanceMethod] = useState<PaymentMethod>('UPI');
  const [isAdvanceHybrid, setIsAdvanceHybrid] = useState<boolean>(false);
  const [advanceHybridRows, setAdvanceHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0));
  const [primaryDocType, setPrimaryDocType] = useState<GuestPerson['documentType']>('Aadhaar Card');
  const [primaryDocNumber, setPrimaryDocNumber] = useState<string>('');
  const [primaryDocImage, setPrimaryDocImage] = useState<string | undefined>(undefined);
  const [additionalOccupants, setAdditionalOccupants] = useState<
    Array<{
      id: string;
      name: string;
      age: number;
      gender: 'Male' | 'Female' | 'Other';
      idNumber: string;
      docType?: GuestPerson['documentType'];
      docImage?: string;
    }>
  >([]);
  const [requirements, setRequirements] = useState<BookedCategoryRequirement[]>(() => {
    const defaultCat = assetGroups[0]?.name || rooms[0]?.category || 'Standard';
    const defaultPrice = assetGroups[0]?.basePrice || rooms[0]?.rate || 2000;
    const defaultRm = rooms.find((r) => r.status === 'Available')?.number || rooms[0]?.number || '';
    return [
      {
        id: 'req-1',
        categoryName: defaultCat,
        qty: 1,
        planName: 'Only Rooms',
        unitPrice: defaultPrice,
        assignedRooms: defaultRm ? [defaultRm] : [],
      },
    ];
  });

  // Room Shift / Change Modal State
  const [roomShiftModalBooking, setRoomShiftModalBooking] = useState<BookingRecord | null>(null);
  const [shiftTargetRoom, setShiftTargetRoom] = useState<string>('');

  // Cancel / Refund Modal State
  const [cancelModalBooking, setCancelModalBooking] = useState<BookingRecord | null>(null);
  const [cancelMode, setCancelMode] = useState<'Cancelled' | 'No-Show'>('Cancelled');
  const [cancelRefundAmt, setCancelRefundAmt] = useState<number>(0);
  const [cancelRefundMethod, setCancelRefundMethod] = useState<PaymentMethod>('UPI');
  const [isCancelHybrid, setIsCancelHybrid] = useState<boolean>(false);
  const [cancelHybridRows, setCancelHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0));
  const [cancelRefundRef, setCancelRefundRef] = useState<string>('');
  const [cancelReason, setCancelReason] = useState<string>('Guest requested cancellation prior to arrival');

  // Water log state (Total Bottles, Complimentary Free Bottles, Auto Chargeable, Rate per Bottle)
  const [waterRoom, setWaterRoom] = useState(() => rooms[0]?.number || '');
  const [waterTotalBottles, setWaterTotalBottles] = useState<number>(2);
  const [waterFreeBottles, setWaterFreeBottles] = useState<number>(0);
  const [waterRatePerBottle, setWaterRatePerBottle] = useState<number>(() => settings.waterBottleRate || 20);

  useEffect(() => {
    if (settings.waterBottleRate > 0) {
      setWaterRatePerBottle(settings.waterBottleRate);
    }
  }, [settings.waterBottleRate]);

  useEffect(() => {
    if (!waterRoom && rooms.length > 0) {
      setWaterRoom(rooms[0].number);
    }
    if (requirements.length === 1 && requirements[0].assignedRooms.length === 0 && rooms.length > 0 && !editingId) {
      const avail = rooms.find((r) => r.status === 'Available') || rooms[0];
      setRequirements([
        {
          id: 'req-1',
          categoryName: avail.category,
          qty: 1,
          planName: 'Only Rooms',
          unitPrice: avail.rate,
          assignedRooms: [avail.number],
        },
      ]);
    }
  }, [rooms, waterRoom, editingId]);

  // Lifecycle Report Sub-filter
  const [lifecycleReportType, setLifecycleReportType] = useState<string>('advance_res');

  // Guest Identity Documents Search & Category Filter
  const [docSearch, setDocSearch] = useState('');
  const [docCategory, setDocCategory] = useState<'All' | 'Aadhaar' | 'Passport' | 'PAN' | 'Voter'>('All');

  useEffect(() => {
    if (!draftBookingSeed) return;
    if (draftBookingSeed.editingBooking) {
      const eb = draftBookingSeed.editingBooking;
      setEditingId(eb.id);
      setBookingType(eb.bookingType);
      setCompanyName(eb.companyName || '');
      setCompanyGst(eb.companyGst || '');
      setGstInvoice(eb.gstInvoice);
      setGstSlab(eb.taxRate || 5);
      setCheckInDate(eb.checkInDate);
      setCheckOutDate(eb.checkOutDate);
      setIsOpenStay(Boolean(eb.isOpenStay));
      setNumGuests(eb.numGuests);
      setMobile(eb.mobile);
      setCustomerName(eb.customerName);
      setEmail(eb.email);
      setAddress(eb.address);
      setComingFrom(eb.comingFrom || '');
      setGoingTo(eb.goingTo || '');
      setTourNo(eb.tourNo || eb.voucherNumber || '');
      setSource(eb.source);
      setSourceBookingId(eb.sourceBookingId || '');
      setDiscountType(eb.discountType);
      setDiscountValue(eb.discountValue);
      setRequirements(eb.requirements);
      const priG = eb.guests?.[0];
      setPrimaryDocType(priG?.documentType || 'Aadhaar Card');
      setPrimaryDocNumber(priG?.documentNumber || '');
      setPrimaryDocImage(priG?.documentImageUrl);
      setAdditionalOccupants(
        (eb.guests || []).slice(1).map((cg) => ({
          id: cg.id,
          name: cg.name,
          age: cg.age || 26,
          gender: cg.gender || 'Female',
          idNumber: cg.documentNumber || '',
          docType: cg.documentType || 'Aadhaar Card',
          docImage: cg.documentImageUrl,
        }))
      );
    } else {
      setEditingId(null);
      setCheckInDate(draftBookingSeed.checkInDate);
      setCheckOutDate(draftBookingSeed.checkOutDate);
      setIsOpenStay(Boolean(draftBookingSeed.isOpenStay));
      setNumGuests(draftBookingSeed.numGuests);
      setExtraBeds(draftBookingSeed.extraBeds ?? 0);
      if (draftBookingSeed.withGst !== undefined) {
        setGstInvoice(draftBookingSeed.withGst);
      }
      if (draftBookingSeed.gstRate !== undefined && draftBookingSeed.gstRate > 0) {
        setGstSlab(draftBookingSeed.gstRate);
      }
      if (draftBookingSeed.extraPersonRate && draftBookingSeed.extraPersonRate > 0) {
        setExtraPersonRate(draftBookingSeed.extraPersonRate);
      }
      if (draftBookingSeed.requirements && draftBookingSeed.requirements.length > 0) {
        const usedRoomSet = new Set<string>();
        setRequirements(
          draftBookingSeed.requirements.map((req, idx) => {
            let assigned = (req.assignedRooms || []).filter((rn) => !usedRoomSet.has(rn));
            if (idx === 0 && draftBookingSeed.preselectedRoom && assigned.length === 0) {
              assigned = [draftBookingSeed.preselectedRoom.number];
            }
            if (assigned.length === 0) {
              const needed = Math.max(1, req.qty || 1);
              const catMatches = rooms
                .filter(
                  (r) =>
                    r.category === req.categoryName &&
                    r.status === 'Available' &&
                    !usedRoomSet.has(r.number)
                )
                .slice(0, needed)
                .map((r) => r.number);
              assigned =
                catMatches.length > 0
                  ? catMatches
                  : rooms
                      .filter((r) => r.status === 'Available' && !usedRoomSet.has(r.number))
                      .slice(0, needed)
                      .map((r) => r.number);
            }
            assigned.forEach((rn) => usedRoomSet.add(rn));
            return {
              ...req,
              assignedRooms: assigned,
              qty: Math.max(1, assigned.length),
            };
          })
        );
      } else if (draftBookingSeed.preselectedRoom) {
        const rm = draftBookingSeed.preselectedRoom;
        setRequirements([
          {
            id: `req-${Date.now()}`,
            categoryName: rm.category,
            qty: 1,
            planName: 'Only Rooms',
            unitPrice: rm.rate,
            assignedRooms: [rm.number],
          },
        ]);
      }
      setTimeout(() => {
        document.getElementById('frontdesk-booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [draftBookingSeed]);

  const nights = isOpenStay ? 1 : calculateNights(checkInDate, checkOutDate);
  const checkInDayName = getDayName(checkInDate);
  const checkOutDayName = getDayName(checkOutDate);

  const getPlanRate = (categoryName: string, planName: MealPlanType): number => {
    const grp = assetGroups.find((g) => g.name === categoryName);
    if (!grp) return 2000;
    const foundPlan = grp.planPrices.find((p) => p.planName === planName);
    return foundPlan ? foundPlan.price : grp.basePrice;
  };

  // Strict Overlap Validation: Check if a room is already booked or has an active continuing/open stay for overlapping dates
  const findOverlappingBookingForRoom = (roomNumber: string): BookingRecord | undefined => {
    const cleanRoom = String(roomNumber || '').trim();
    if (!cleanRoom) return undefined;
    const todayLocal = getLocalTodayDateStr();
    const candidateRange = {
      checkInDate,
      checkOutDate: isOpenStay ? '' : checkOutDate,
      isOpenStay,
      isActiveInHouse: false,
    };

    const bookingConflict = bookings.find((b) => {
      if (b.id === editingId) return false;
      if (
        b.isCheckedOut ||
        b.status === 'Checked Out' ||
        b.status === 'Cancelled' ||
        b.status === 'No-Show'
      ) {
        return false;
      }
      const bRooms = (b.roomNumbers || []).map((rn) => String(rn).trim());
      if (!bRooms.includes(cleanRoom)) return false;
      return hasBookingDateOverlap(
        candidateRange,
        {
          checkInDate: b.checkInDate,
          checkOutDate: b.isOpenStay ? '' : b.checkOutDate,
          isOpenStay: Boolean(b.isOpenStay),
          isActiveInHouse: Boolean(b.isCheckedIn && !b.isCheckedOut),
        },
        todayLocal
      );
    });
    if (bookingConflict) return bookingConflict;

    // Fallback check against active check-ins in case a standalone walk-in record exists outside bookings[]
    const checkinConflict = (checkins || []).find((c) => {
      if (!c || c.checkedOutDateTime) return false;
      if (c.id === editingId || (c as any).bookingId === editingId) return false;
      const st = String(c.status || '').toLowerCase().replace(/[\s_-]/g, '');
      if (st === 'checkedout' || st === 'completed' || st === 'cancelled' || (c as any).isCheckedOut) {
        return false;
      }
      const cRooms = [
        String(c.roomNumber || '').trim(),
        ...((c.bookedRooms || []).map((br) => String(br.roomNumber || '').trim())),
      ].filter(Boolean);
      if (!cRooms.includes(cleanRoom)) return false;
      const cOpenStay = Boolean((c as any).isOpenStay) || !String(c.checkOutDate || '').trim();
      return hasBookingDateOverlap(
        candidateRange,
        {
          checkInDate: c.checkInDate || todayLocal,
          checkOutDate: cOpenStay ? '' : c.checkOutDate,
          isOpenStay: cOpenStay,
          isActiveInHouse: true,
        },
        todayLocal
      );
    });

    if (checkinConflict) {
      return {
        id: checkinConflict.id,
        bookingNo: (checkinConflict as any).bookingNo || checkinConflict.id,
        customerName: checkinConflict.guestName || 'In-House Guest',
        mobile: checkinConflict.mobile || '',
        checkInDate: checkinConflict.checkInDate || todayLocal,
        checkOutDate: checkinConflict.checkOutDate || '',
        isOpenStay: Boolean((checkinConflict as any).isOpenStay) || !String(checkinConflict.checkOutDate || '').trim(),
        isCheckedIn: true,
        isCheckedOut: false,
        status: 'Checked In',
        roomNumbers: [cleanRoom],
      } as BookingRecord;
    }

    return undefined;
  };

  const openBookingForEdit = (booking: BookingRecord) => {
    setEditingId(booking.id);
    setBookingType(booking.bookingType);
    setCompanyName(booking.companyName || '');
    setCompanyGst(booking.companyGst || '');
    setGstInvoice(booking.gstInvoice);
    setGstSlab(booking.taxRate || 5);
    setCheckInDate(booking.checkInDate);
    setCheckOutDate(booking.checkOutDate);
    setIsOpenStay(Boolean(booking.isOpenStay));
    setNumGuests(booking.numGuests);
    setMobile(booking.mobile);
    setCustomerName(booking.customerName);
    setEmail(booking.email);
    setAddress(booking.address);
    setComingFrom(booking.comingFrom || '');
    setGoingTo(booking.goingTo || '');
    setTourNo(booking.tourNo || booking.voucherNumber || '');
    setSource(booking.source);
    setRequirements(booking.requirements);
    const priG = booking.guests?.[0];
    setPrimaryDocType(priG?.documentType || 'Aadhaar Card');
    setPrimaryDocNumber(priG?.documentNumber || '');
    setPrimaryDocImage(priG?.documentImageUrl);
    setAdditionalOccupants(
      (booking.guests || []).slice(1).map((cg) => ({
        id: cg.id,
        name: cg.name,
        age: cg.age || 26,
        gender: cg.gender || 'Female',
        idNumber: cg.documentNumber || '',
        docType: cg.documentType || 'Aadhaar Card',
        docImage: cg.documentImageUrl,
      }))
    );
    onSubTabChange('reservations');
    setTimeout(() => {
      document.getElementById('frontdesk-booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  return {
    setRequirements, assetGroups, requirements, nights, rooms, numGuests, extraBeds, extraPersonRate,
    discountType, discountValue, gstInvoice, configuredRoomGst, findOverlappingBookingForRoom, editingId,
    bookings, primaryDocNumber, primaryDocType, customerName, additionalOccupants, bookingType,
    companyGst, advancePaid, normalizedSubTab, mobile, email, primaryDocImage, companyName, address,
    comingFrom, goingTo, tourNo, checkInDate, checkOutDate, expectedArrivalTime, isOpenStay, source,
    sourceBookingId, todayIsoStr, isAdvanceHybrid, advanceHybridRows, advanceMethod, onSaveFullBooking,
    onClearDraftSeed, setLifecycleBanner, checkInDayName, checkOutDayName, onSubTabChange, search,
    sourceFilter, statusFilter, fdDatePreset, fdFromDate, fdToDate, checkins, docSearch, docCategory,
    setEditingId, lifecycleBanner, onExtendStay, onLateCheckOut, onQuickCheckOut, openBookingForEdit, onOpenCheckIn,
    onPrintGrc, onOpenRecordPayment, setCancelModalBooking, setCancelMode, setCancelRefundAmt,
    setCancelReason, applyFdDatePreset, setFdDatePreset, setFdFromDate, setFdToDate, setSearch,
    setSourceFilter, setStatusFilter, fdPage, fdPageSize, onSelectBooking, setBookingType, setCompanyName,
    setCompanyGst, setGstInvoice, setGstSlab, setCheckInDate, setCheckOutDate, setIsOpenStay,
    setNumGuests, setMobile, setCustomerName, setEmail, setAddress, setComingFrom, setGoingTo, setTourNo,
    setSource, setPrimaryDocType, setPrimaryDocNumber, setPrimaryDocImage, setAdditionalOccupants,
    setRoomShiftModalBooking, setShiftTargetRoom, onOpenRoomOrder, onDeleteGuestRecord,
    setDeleteGuestTarget, onOpenInvoice, setFdPageSize, setFdPage, setExtraBeds, setExtraPersonRate,
    getPlanRate, setExpectedArrivalTime, setDiscountType, setDiscountValue, setAdvancePaid,
    setIsAdvanceHybrid, setAdvanceHybridRows, setAdvanceMethod, taxSettings, waterRoom, waterTotalBottles,
    waterFreeBottles, waterRatePerBottle, waterLogs, waterBottleEnabled, setWaterRoom,
    setWaterTotalBottles, setWaterFreeBottles, setWaterRatePerBottle, onAddWaterLog, loggedInUser,
    setDocCategory, setDocSearch, onOpenPreviewDocument, onUpdateGuestDoc, setLifecycleReportType,
    lifecycleReportType, tasks, roomShiftModalBooking, shiftTargetRoom, onChangeRoom, cancelModalBooking,
    cancelMode, cancelRefundAmt, cancelRefundMethod, isCancelHybrid, setIsCancelHybrid,
    setCancelHybridRows, setCancelRefundMethod, cancelHybridRows, cancelRefundRef, setCancelRefundRef,
    cancelReason, onCancelOrNoShowBooking, deleteGuestTarget,
  };
}
