import { BookingRecord, GuestPerson, InvoiceRecord, OtherServiceItem, RoomAsset } from '@directstay/shared/types/hub';
import { type Room, type Booking, type Invoice } from '@directstay/shared/types/pms';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function classifyExtraChargeServiceType(ec: {
  category?: string;
  sourceType?: string;
  description?: string;
  serviceType?: string;
}): OtherServiceItem['serviceType'] {
  const cat = String(ec.category || '').toLowerCase();
  const st = String(ec.sourceType || '').toLowerCase();
  const sv = String(ec.serviceType || '').toLowerCase();
  const desc = String(ec.description || '').toLowerCase();
  if (
    st === 'pos_order' ||
    cat === 'food' ||
    cat.includes('food') ||
    cat.includes('restaurant') ||
    cat.includes('kitchen') ||
    sv === 'pos_food' ||
    desc.startsWith('food bill')
  ) {
    return 'POS_FOOD';
  }
  if (st === 'water_bottle' || cat.includes('water') || desc.includes('water bottle')) {
    return 'WATER BOTTLE';
  }
  if (
    st === 'laundry' ||
    cat.includes('laundry') ||
    sv.includes('laundry') ||
    desc.includes('laundry') ||
    desc.includes('dry clean') ||
    /\biron(ing)?\b/.test(desc)
  ) {
    return 'LAUNDRY';
  }
  if (
    cat === 'damage' ||
    sv.includes('damage') ||
    sv.includes('fine') ||
    desc.includes('fine') ||
    desc.includes('damage')
  ) {
    return 'DAMAGE / FINE';
  }
  return 'SPA / OTHER';
}

/**
 * Pure runtime guard: returns the active finalized primary invoice for a booking if one exists.
 * Used to prevent unauthorized post-finalization mutations (BUG-P2-07).
 */
export function findActiveFinalizedInvoiceForBooking(
  bookingId: string,
  invoicesList: Array<Partial<Invoice & InvoiceRecord>>
): (Partial<Invoice & InvoiceRecord>) | undefined {
  return (invoicesList || []).find(
    (inv) =>
      inv &&
      !inv.isSuperseded &&
      !inv.isSeparateInvoice &&
      (inv.bookingId === bookingId || (inv as any).checkInId === bookingId || inv.bookingNo === bookingId) &&
      ((inv as any).isFinalInvoice === true || inv.invoiceStatus === 'Finalized')
  );
}

// Mappers from App.tsx MongoDB types -> IntegratedAdminPmsHub types
export function mapAppRoomToAsset(r: Room, bookings: BookingRecord[]): RoomAsset {
  const todayStr = getTodayIst();
  const checkedInBkg = bookings.find(
    (b) =>
      b.roomNumbers.includes(r.number) &&
      b.isCheckedIn &&
      !b.isCheckedOut &&
      b.status !== 'Checked Out' &&
      b.status !== 'Cancelled' &&
      b.status !== 'No-Show'
  );
  // Future advance bookings (checkInDate > todayStr) must NOT mark the room as Booked today on Live Room Rack
  const todayReservedBkg = !checkedInBkg
    ? bookings.find(
        (b) =>
          b.roomNumbers.includes(r.number) &&
          b.status !== 'Checked Out' &&
          b.status !== 'Cancelled' &&
          b.status !== 'No-Show' &&
          (!b.checkInDate || b.checkInDate <= todayStr) &&
          (!b.checkOutDate || b.checkOutDate >= todayStr)
      )
    : undefined;
  const activeBkg = checkedInBkg || todayReservedBkg;
  const normalizedCleanSt: RoomAsset['cleaningStatus'] =
    r.cleaningStatus === 'In Progress'
      ? 'In Progress'
      : r.cleaningStatus === 'Inspection' || r.cleaningStatus === 'Needs Inspection'
      ? 'Inspection'
      : r.cleaningStatus === 'Dirty' || r.status === 'Dirty'
      ? 'Dirty'
      : 'Clean';

  let status: RoomAsset['status'] = 'Available';
  if (activeBkg?.isCheckedIn) status = 'Occupied';
  else if (activeBkg) status = 'Confirmed';
  else if (
    r.status === 'Maintenance' ||
    r.status === 'Out of Order' ||
    r.status === 'Out of Service' ||
    r.status === 'Blocked'
  ) {
    status = 'Out of Service';
  } else if (normalizedCleanSt !== 'Clean') {
    status = 'Dirty';
  }

  const preservedCategory = String(r.category || '').trim() || 'Standard';
  const preservedBedType = String(r.bedType || '').trim() || 'King Size Bed';
  const hasExplicitExtraPax =
    r.extraPersonCharge !== undefined &&
    r.extraPersonCharge !== null &&
    Number.isFinite(Number(r.extraPersonCharge));

  return {
    id: r.id,
    number: r.number,
    name: `Room ${r.number}`,
    groupId: `grp-${preservedCategory.toLowerCase().replace(/\s+/g, '-')}`,
    category: preservedCategory,
    rate: Number(r.rate) || 2000,
    mealsRate: (Number(r.rate) || 2000) + 500,
    status,
    cleaningStatus: normalizedCleanSt,
    floor: r.floor || '1st Floor',
    bedType: preservedBedType,
    maxOccupancy: r.maxOccupancy ?? 3,
    baseOccupancy: r.baseOccupancy ?? 2,
    extraPersonCharge: hasExplicitExtraPax ? Number(r.extraPersonCharge) : 500,
    allowExtraBed: r.allowExtraBed,
    isLive: true,
    amenities: Array.isArray(r.amenities) ? r.amenities : [],
    images: Array.isArray(r.images) ? r.images : undefined,
    currentBookingId: activeBkg?.id,
    currentGuestName: activeBkg?.customerName,
    currentNights: activeBkg?.nights,
    blockedReason: r.outOfOrderReason,
    assignedStaff: r.assignedStaff,
    verifiedBy: r.verifiedBy,
    verificationTime: r.verificationTime,
    housekeepingPriority: r.housekeepingPriority,
    housekeepingNotes: r.housekeepingNotes,
    cleaningCompletedAt: r.cleaningCompletedAt || r.verificationTime,
  };
}

export function mapAssetToAppRoom(rm: RoomAsset, hotelId: string, existingRoom?: Room): Room {
  let status: Room['status'] = 'Available';
  if (rm.status === 'Occupied') status = 'Occupied';
  else if (rm.status === 'Confirmed') status = 'Reserved';
  else if (rm.status === 'Out of Service') status = 'Out of Service';
  else if (rm.status === 'Dirty' || (rm.cleaningStatus && rm.cleaningStatus !== 'Clean')) status = 'Dirty';

  const mappedCleaning: Room['cleaningStatus'] =
    rm.cleaningStatus === 'In Progress'
      ? 'In Progress'
      : rm.cleaningStatus === 'Inspection'
      ? 'Needs Inspection'
      : rm.cleaningStatus === 'Dirty'
      ? 'Dirty'
      : 'Clean';

  const resolvedCategory = String(rm.category || existingRoom?.category || '').trim() || 'Standard';
  const resolvedBedType = String(rm.bedType || existingRoom?.bedType || '').trim() || 'King Size Bed';

  return {
    ...(existingRoom || {}),
    id: rm.id,
    hotelId,
    number: rm.number,
    category: resolvedCategory,
    ...(existingRoom?.type !== undefined ? { type: resolvedCategory } : {}),
    rate: rm.rate,
    status,
    cleaningStatus: mappedCleaning,
    assignedStaff: rm.assignedStaff,
    verifiedBy: rm.verifiedBy,
    verificationTime: rm.verificationTime,
    housekeepingPriority: rm.housekeepingPriority,
    housekeepingNotes: rm.housekeepingNotes,
    cleaningCompletedAt: rm.cleaningCompletedAt,
    floor: rm.floor || existingRoom?.floor || '1st Floor',
    bedType: resolvedBedType,
    maxOccupancy: rm.maxOccupancy ?? existingRoom?.maxOccupancy,
    baseOccupancy: rm.baseOccupancy ?? existingRoom?.baseOccupancy,
    extraPersonCharge: rm.extraPersonCharge ?? existingRoom?.extraPersonCharge,
    allowExtraBed: rm.allowExtraBed !== undefined ? rm.allowExtraBed : existingRoom?.allowExtraBed,
    amenities: Array.isArray(rm.amenities) ? rm.amenities : existingRoom?.amenities,
    images: rm.images !== undefined ? rm.images : existingRoom?.images,
    outOfOrderReason: rm.blockedReason,
  };
}

export function normalizeDocType(raw?: string): GuestPerson['documentType'] {
  if (!raw) return 'Aadhaar Card';
  const low = raw.toLowerCase();
  if (low.includes('passport')) return 'Passport';
  if (low.includes('pan')) return 'Pan Card';
  if (low.includes('driving') || low.includes('license') || low.includes('dl')) return 'Driving License';
  if (low.includes('voter')) return 'Voter Id Card';
  if (low.includes('visa')) return 'Visa';
  if (low.includes('aadhaar') || low.includes('aadhar')) return 'Aadhaar Card';
  return 'Aadhaar Card';
}

export type DeferredCollection = 'assetGroups' | 'roomBlocks' | 'priceHistory' | 'otaChannels' |
  'vendorBills' | 'miscIncome' | 'otaSettlements' | 'rbacMatrix';

export const deferredModuleCollections = new Map<string, Promise<any[]>>();
export let deferredModuleSession = '';
export const deferredCollectionKey = (role: string, hotelId: string, collection: string) =>
  JSON.stringify([role, hotelId, collection]);

export function mapRecordToAppBooking(rec: BookingRecord, hotelId: string, existing?: Booking): Booking {
  const baseNote = rec.remarks || '';
  const notesWithFlag = rec.isOpenStay && !baseNote.includes('[OPEN-STAY]') ? `[OPEN-STAY] ${baseNote}`.trim() : baseNote;
  const primaryGuest = rec.guests?.[0];
  return {
    ...(existing || {}),
    id: rec.id,
    hotelId,
    guestName: rec.customerName,
    mobile: rec.mobile,
    email: rec.email,
    aadhaarNumber: primaryGuest?.documentNumber || existing?.aadhaarNumber || '',
    address: rec.address ?? existing?.address,
    comingFrom: rec.comingFrom ?? existing?.comingFrom,
    goingTo: rec.goingTo ?? existing?.goingTo,
    tourNo: rec.tourNo ?? existing?.tourNo,
    voucherNumber: rec.voucherNumber ?? rec.tourNo ?? existing?.voucherNumber,
    checkInDate: rec.checkInDate,
    checkOutDate: rec.checkOutDate,
    nights: rec.nights,
    adults: rec.adults || rec.numGuests || 1,
    children: rec.children || 0,
    roomNumber: rec.roomNumbers.length > 1 ? rec.roomNumbers.join(', ') : (rec.roomNumbers[0] || existing?.roomNumber || ''),
    roomType: rec.requirements[0]?.categoryName || existing?.roomType || 'Standard',
    advanceAmount: rec.amountPaid,
    paymentMethod: (rec.payments[0]?.paymentMethod === 'UPI' ||
    rec.payments[0]?.paymentMethod === 'Cash' ||
    rec.payments[0]?.paymentMethod === 'Card'
      ? rec.payments[0].paymentMethod
      : existing?.paymentMethod || 'UPI') as any,
    bookingSource: existing?.bookingSource || (rec.source === 'WALK-IN' ? 'Walk-in' : (rec.source as any)) || 'Walk-in',
    status:
      rec.isCheckedOut || rec.status === 'Checked Out'
        ? 'CheckedOut'
        : rec.status === 'Checked In'
        ? 'Checked In'
        : rec.status === 'No-Show'
        ? ('No-Show' as any)
        : rec.status === 'Cancelled'
        ? 'Cancelled'
        : rec.status === 'Pending'
        ? (existing?.status === 'Advance' || existing?.status === 'In Process' || existing?.status === 'Waiting' ? existing.status : 'Pending')
        : 'Confirmed',
    isCheckedIn: rec.isCheckedIn,
    isCompleted: rec.isCheckedOut || rec.status === 'Checked Out',
    bookingAmount: rec.roomSubtotal,
    gstRate: rec.gstInvoice && rec.taxRate > 0 ? rec.taxRate : 0,
    gstAmount: rec.gstInvoice && rec.taxRate > 0 ? rec.taxAmount : 0,
    isWithoutGst: !rec.gstInvoice || rec.taxRate <= 0,
    paymentStatus:
      rec.dueAmount <= 0 && rec.amountPaid > 0
        ? 'Fully Paid'
        : rec.amountPaid > 0
        ? 'Partially Paid'
        : 'Unpaid',
    transactionId: rec.payments[0]?.transactionId || existing?.transactionId || '',
    bookingDate: rec.bookedOn || existing?.bookingDate,
    refundAmount: rec.refundAmount ?? existing?.refundAmount,
    cancellationReason: rec.cancellationReason ?? existing?.cancellationReason,
    companyName: rec.companyName ?? existing?.companyName,
    gstNumber: rec.companyGst ?? existing?.gstNumber,
    notes: notesWithFlag,
      bookedRooms:
        existing?.bookedRooms && existing.bookedRooms.length === rec.roomNumbers.length
          ? existing.bookedRooms
          : rec.roomNumbers.map((rn) => {
              const rate = rec.requirements[0]?.unitPrice || 2000;
              return {
                roomNumber: rn,
                category: rec.requirements[0]?.categoryName || 'Standard',
                rate,
                originalRate: rate,
                discountAmountOfRoom: 0,
                guestsCount: 2,
                extraGuestsCount: 0,
                extraPersonChargeApplied: 0,
                totalRoomAmount: rate * Math.max(1, rec.nights),
              };
            }),
      // Preserve full PMS record fields in MongoDB so guest documents, co-guests, GRC, and folios never get wiped
      ...({
        bookingNo: rec.bookingNo,
        billId: rec.billId,
        grcNumber: rec.grcNumber ?? (existing as any)?.grcNumber,
        city: rec.city ?? (existing as any)?.city,
        state: rec.state ?? (existing as any)?.state,
        hasExtraBed: rec.hasExtraBed ?? existing?.hasExtraBed,
        extraBedCount: rec.extraBedCount ?? existing?.extraBedCount,
        extraBedRate: rec.extraBedRate ?? existing?.extraBedRate,
        earlyCheckInCharge: rec.earlyCheckInCharge ?? existing?.earlyCheckInCharge,
        customerName: rec.customerName,
      isOpenStay: rec.isOpenStay,
      expectedArrivalTime: rec.expectedArrivalTime,
      checkInTime: rec.checkInTime,
      checkOutTime: rec.checkOutTime,
      isCheckedOut: rec.isCheckedOut || rec.status === 'Checked Out',
      roomNumbers: rec.roomNumbers,
      roomCategorySummary: rec.roomCategorySummary,
      requirements: rec.requirements,
      roomSubtotal: rec.roomSubtotal,
      otherServicesTotal: rec.otherServicesTotal,
      discountType: rec.discountType,
      discountValue: rec.discountValue,
      discountAmount: rec.discountAmount,
      gstInvoice: rec.gstInvoice && rec.taxRate > 0,
      taxRate: rec.gstInvoice && rec.taxRate > 0 ? rec.taxRate : 0,
      taxAmount: rec.gstInvoice && rec.taxRate > 0 ? rec.taxAmount : 0,
      totalPayable: rec.totalPayable,
      amountPaid: rec.amountPaid,
      dueAmount: rec.dueAmount,
      guests: rec.guests,
      payments: rec.payments,
      otherServices: rec.otherServices,
      idType: primaryGuest?.documentType || 'Aadhaar Card',
      idNumber: primaryGuest?.documentNumber || '',
      idProofFileData: primaryGuest?.documentImageUrl,
      documentImageUrl: primaryGuest?.documentImageUrl,
    } as any ),
  };
}
export function setDeferredModuleSession(next: string) {
  deferredModuleSession = next;
}

