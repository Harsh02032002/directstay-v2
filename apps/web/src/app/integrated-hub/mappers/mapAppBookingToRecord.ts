import { BookingRecord, GuestPerson, OtherServiceItem, PaymentRecordItem } from '@directstay/shared/types/hub';
import { BillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { extractExplicitRoomTax } from '@directstay/shared/billing/dashboardRoomTax';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { type Room, type Booking, type GuestCheckIn } from '@directstay/shared/types/pms';
import { classifyExtraChargeServiceType, normalizeDocType } from './roomAndDocMappers';

export function mapAppBookingToRecord(
  b: Booking,
  checkins: GuestCheckIn[],
  rooms: Room[],
  settings?: BillSettings
): BookingRecord {
  const anyB = b as any;
  const linkedCheckin = checkins.find(
    (c) =>
      c.id === b.id ||
      (c as any).bookingId === b.id ||
      (c.roomNumber === b.roomNumber &&
        c.checkInDate === b.checkInDate &&
        (c.guestName === b.guestName || c.guestName === anyB.customerName))
  );
  const anyC = linkedCheckin as any;
  const isCheckedOut = Boolean(
    b.isCompleted ||
      anyB.isCheckedOut ||
      (linkedCheckin &&
        (linkedCheckin.id === b.id || anyC?.bookingId === b.id) &&
        linkedCheckin.status === 'Checked Out')
  );
  const isCheckedIn = Boolean(
    !isCheckedOut &&
      (b.isCheckedIn ||
        anyB.isCheckedIn ||
        b.status === 'Checked In' ||
        (linkedCheckin &&
          (linkedCheckin.id === b.id || anyC?.bookingId === b.id) &&
          linkedCheckin.status === 'Active'))
  );
  const status: BookingRecord['status'] =
    b.status === 'Cancelled'
      ? 'Cancelled'
      : (b.status as string) === 'No-Show'
      ? 'No-Show'
      : isCheckedOut
      ? 'Checked Out'
      : isCheckedIn
      ? 'Checked In'
      : b.status === 'Pending'
      ? 'Pending'
      : 'Confirmed';

  const stay = buildStayBill({
    booking: b,
    checkin: linkedCheckin || null,
    rooms,
    settings,
  });
  const roomNums = stay.folio.roomNumbers;
  const matchedRm = rooms.find((r) => r.number === roomNums[0]);
  const nights = stay.folio.nights;
  const unitRate =
    matchedRm?.rate ||
    (b.bookingAmount && nights ? r2(b.bookingAmount / Math.max(1, nights)) : 2000);

  const roomSubtotal = r2(
    stay.bill.legacy.roomCharges +
      stay.bill.legacy.extraBedCharges +
      stay.bill.legacy.extraPersonCharges +
      stay.bill.legacy.earlyCheckInCharges +
      stay.bill.legacy.lateCheckOutCharges
  );
  const otherServicesTotal = r2(stay.bill.subtotal - roomSubtotal);
  const discountAmount = stay.bill.discount;
  const taxRate = stay.bill.headlineGstRate;
  const taxAmount = stay.bill.totalTax;
  const roomTaxAmount = extractExplicitRoomTax(stay.bill.roomTax);
  const totalPayable = stay.bill.grandTotal;
  const amountPaid = stay.bill.receipts;
  const dueAmount =
    status === 'Cancelled' || status === 'No-Show' ? 0 : stay.bill.balance;

  const extraServices: OtherServiceItem[] = (linkedCheckin?.extraCharges || []).map((ec, idx) => ({
    id: ec.id || `srv-${b.id}-${idx}`,
    bookingId: b.id,
    orderNumber: `ORD-${idx + 1}`,
    roomNumber: roomNums[0] || '',
    roomName: `Room ${roomNums[0] || ''}`,
    serviceType: classifyExtraChargeServiceType({
      category: ec.category,
      sourceType: (ec as any).sourceType,
      description: ec.description,
    }),
    description: ec.description || ec.category || 'Room Charge',
    itemsSummary: ec.description || 'Service',
    quantity: 1,
    amount: r2(ec.amount || 0),
    taxAmount: 0,
    dateTime: ec.dateTime || b.checkInDate,
    isPaid: false,
  }));

  const isOpenStay = Boolean(anyB.isOpenStay || (b.notes && b.notes.includes('[OPEN-STAY]')));

  const toLocalYmd = (raw?: string, fallback = ''): string => {
    const s = String(raw || '').trim();
    if (!s) return fallback;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dt = new Date(s);
    if (!Number.isNaN(dt.getTime())) {
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }
    return s.slice(0, 10) || fallback;
  };

  const rawBookingPayments: PaymentRecordItem[] = Array.isArray(anyB.payments)
    ? [...anyB.payments]
    : [];
  const genuineNonSyntheticSum = r2(
    rawBookingPayments
      .filter((p) => p && !String(p.id || '').startsWith('pay-adv-') && Number(p.amount) > 0)
      .reduce((s, p) => s + Number(p.amount || 0), 0)
  );
  // Drop stale synthetic pay-adv-* wrapper if genuine split/check-in payments already cover it (UI-BUG-03 Part A)
  const paymentsList: PaymentRecordItem[] = rawBookingPayments.filter((p) => {
    if (!p) return false;
    const isSynthAdv = String(p.id || '') === `pay-adv-${b.id}`;
    if (isSynthAdv && genuineNonSyntheticSum > 0 && genuineNonSyntheticSum >= Number(p.amount || 0) - 0.01) {
      return false;
    }
    return true;
  });

  const seenPaymentIds = new Set(paymentsList.map((p) => String(p?.id || '')).filter(Boolean));
  const linkedCheckinPosPays = (linkedCheckin?.payments || []).filter(
    (p) => p && Number(p.amount) > 0 && !String(p.notes || '').toLowerCase().includes('marked as due')
  );
  const existingPosSum = r2(
    paymentsList.reduce((s, p) => s + (Number(p?.amount) > 0 ? Number(p.amount) : 0), 0)
  );
  const linkedPosSum = r2(linkedCheckinPosPays.reduce((s, p) => s + Number(p.amount || 0), 0));

  const hasAdvanceEntry =
    paymentsList.some((p) => {
      const pid = String(p?.id || '').toLowerCase();
      const notes = String(p?.notes || '').toLowerCase();
      const ptype = String((p as any)?.paymentType || '').toLowerCase();
      return (
        pid.includes('adv') ||
        pid.includes('checkin') ||
        notes.includes('advance') ||
        notes.includes('check-in') ||
        notes.includes('hybrid') ||
        ptype.includes('advance') ||
        ptype.includes('partial')
      );
    }) ||
    (Number(b.advanceAmount) > 0 &&
      (existingPosSum >= Number(b.advanceAmount) - 0.01 ||
        linkedPosSum >= Number(b.advanceAmount) - 0.01));

  if (!hasAdvanceEntry && Number(b.advanceAmount) > 0) {
    const advId = `pay-adv-${b.id}`;
    seenPaymentIds.add(advId);
    paymentsList.push({
      id: advId,
      bookingId: b.id,
      amount: r2(b.advanceAmount),
      paymentMethod: (b.paymentMethod as any) || 'UPI',
      transactionId: b.transactionId || `ADV-${b.id}`,
      date: b.bookingDate || b.checkInDate,
      time: '12:00 PM',
      recordedBy: b.createdBy || 'Front Desk',
      notes: 'Advance deposit',
    });
  }
  if (Number(b.refundAmount) > 0 && !seenPaymentIds.has(`pay-ref-${b.id}`)) {
    seenPaymentIds.add(`pay-ref-${b.id}`);
    paymentsList.push({
      id: `pay-ref-${b.id}`,
      bookingId: b.id,
      amount: -r2(b.refundAmount),
      paymentMethod: (b.paymentMethod as any) || 'UPI',
      transactionId: `REF-${b.id}`,
      date: b.bookingDate || b.checkInDate,
      time: '12:00 PM',
      recordedBy: 'Front Desk',
      notes: b.cancellationReason ? `Refund: ${b.cancellationReason}` : 'Cancellation Refund',
    });
  }
  linkedCheckinPosPays.forEach((p, idx) => {
    const anyP = p as any;
    const pid = String(p.id || `pay-${b.id}-${idx}`);
    if (seenPaymentIds.has(pid)) return;
    if (
      p.paymentType === 'Advance Deposit' &&
      paymentsList.some((bp) => String(bp.id || '') === `pay-adv-${b.id}`)
    ) {
      return;
    }
    const pMethodNorm = String(anyP.method || p.paymentMethod || 'UPI').toLowerCase();
    const isCheckInDeskPay =
      String(p.id || '').includes('-checkin') ||
      String(p.notes || '').toLowerCase().includes('check-in');
    if (
      isCheckInDeskPay &&
      paymentsList.some(
        (bp) =>
          Math.abs(bp.amount - p.amount) < 0.01 &&
          String(bp.paymentMethod || '').toLowerCase() === pMethodNorm
      )
    ) {
      return;
    }
    seenPaymentIds.add(pid);
    paymentsList.push({
      id: pid,
      bookingId: b.id,
      amount: r2(p.amount || 0),
      paymentMethod: anyP.method || p.paymentMethod || 'UPI',
      transactionId: anyP.reference || anyP.transactionId || anyP.transactionReference || `TXN-${idx + 1}`,
      date: toLocalYmd(anyP.date || p.dateTime, b.checkInDate),
      time: '12:00 PM',
      recordedBy: anyP.recordedBy || anyP.collectedBy || 'Front Desk',
      notes: p.notes || p.paymentType,
    });
  });

  const custName = b.guestName || anyB.customerName || anyB.name || linkedCheckin?.guestName || 'Guest';

  const primaryDocImg =
    anyB.idProofFileData ||
    anyB.aadhaarUploadData ||
    anyB.passportUploadData ||
    anyB.documentImageUrl ||
    linkedCheckin?.idProofFileData ||
    linkedCheckin?.aadhaarUploadData ||
    linkedCheckin?.passportUploadData ||
    linkedCheckin?.guestPhotoData ||
    anyC?.idDocumentFront;

  const primaryDocNum =
    b.aadhaarNumber ||
    b.passportNumber ||
    anyB.idNumber ||
    anyB.idProofNumber ||
    linkedCheckin?.idNumber ||
    linkedCheckin?.aadhaarNumber ||
    linkedCheckin?.passportNumber ||
    '';

  const primaryDocType = normalizeDocType(
    anyB.idType ||
      anyB.idProofType ||
      linkedCheckin?.idType ||
      (b.passportNumber || linkedCheckin?.passportNumber ? 'Passport' : 'Aadhaar Card')
  );

  let mappedGuests: GuestPerson[] = [];
  if (Array.isArray(anyB.guests) && anyB.guests.length > 0) {
    mappedGuests = anyB.guests.map((g: GuestPerson, idx: number) => ({
      ...g,
      documentType: normalizeDocType(g.documentType || (idx === 0 ? primaryDocType : 'Aadhaar Card')),
      documentNumber: g.documentNumber || (idx === 0 ? primaryDocNum : ''),
      documentImageUrl: g.documentImageUrl || (idx === 0 ? primaryDocImg : undefined),
    }));
  } else {
    mappedGuests = [
      {
        id: `gst-${b.id}`,
        name: custName,
        phone: b.mobile || anyB.mobile || anyC?.phone || linkedCheckin?.mobile || '',
        email: b.email || anyB.email || anyC?.email || linkedCheckin?.emailAddress || '',
        gender: 'Male',
        age: 30,
        dob: '',
        isAdult: true,
        documentType: primaryDocType,
        documentNumber: primaryDocNum,
        documentImageUrl: primaryDocImg,
      },
    ];
  }

  if (Array.isArray(linkedCheckin?.secondaryGuests) && linkedCheckin.secondaryGuests.length > 0) {
    linkedCheckin.secondaryGuests.forEach((sg, idx) => {
      const anySg = sg as any;
      const sgName = sg.fullName || anySg.name || '';
      if (!sgName) return;
      const alreadyExists = mappedGuests.some(
        (mg) => mg.name.toLowerCase().trim() === sgName.toLowerCase().trim()
      );
      if (!alreadyExists) {
        mappedGuests.push({
          id: `gst-sec-${b.id}-${idx}`,
          name: sgName,
          phone: b.mobile || anyC?.phone || linkedCheckin?.mobile || '',
          email: b.email || anyC?.email || linkedCheckin?.emailAddress || '',
          gender: 'Female',
          age: 26,
          dob: '',
          isAdult: true,
          documentType: normalizeDocType(sg.idType),
          documentNumber: sg.idNumber || '',
          documentImageUrl: anySg.idFileData || anySg.documentImageUrl,
        });
      }
    });
  }

  return {
    id: b.id,
    bookingNo: anyB.bookingNo || b.id.replace(/^#/, ''),
    billId: anyB.billId || `BL-${b.id.replace(/[^0-9A-Za-z]/g, '').slice(-6)}`,
    grcNumber: anyB.grcNumber || linkedCheckin?.grcNumber,
    bookingType: b.companyName || linkedCheckin?.companyName ? 'Corporate' : 'Personal',
    companyName: b.companyName || linkedCheckin?.companyName,
    companyGst: b.gstNumber || linkedCheckin?.gstNumber,
    gstInvoice: stay.folio.gstEnabled,
    customerName: custName,
    mobile: b.mobile || anyB.mobile || anyC?.phone || linkedCheckin?.mobile || '',
    email: b.email || anyB.email || anyC?.email || linkedCheckin?.emailAddress || '',
    address: b.address || anyB.address || linkedCheckin?.address || '',
    city: anyB.city || linkedCheckin?.city || '',
    state: anyB.state || linkedCheckin?.state || '',
    nationality: b.nationality || linkedCheckin?.nationality || 'Indian',
    comingFrom: b.comingFrom || linkedCheckin?.comingFrom || undefined,
    goingTo: b.goingTo || linkedCheckin?.goingTo || undefined,
    tourNo: b.tourNo || linkedCheckin?.tourNo || b.voucherNumber || linkedCheckin?.voucherNumber || undefined,
    voucherNumber: b.voucherNumber || linkedCheckin?.voucherNumber,
    hasExtraBed: b.hasExtraBed ?? linkedCheckin?.hasExtraBed,
    extraBedCount: b.extraBedCount ?? linkedCheckin?.extraBedCount,
    extraBedRate: b.extraBedRate ?? linkedCheckin?.extraBedRate,
    extraBedCharges: r2(stay.bill.legacy.extraBedCharges),
    baseRoomCharges: r2(stay.bill.legacy.roomCharges),
    hasExtraPerson: Boolean(
      linkedCheckin?.hasExtraPerson ||
        (b as any).hasExtraPerson ||
        stay.bill.legacy.extraPersonCharges > 0
    ),
    extraPersonCount: Number(linkedCheckin?.extraPersonCount ?? (b as any).extraPersonCount ?? 0) || undefined,
    extraPersonRate: Number(linkedCheckin?.extraPersonRate ?? (b as any).extraPersonRate ?? 0) || undefined,
    extraPersonNights: Number(linkedCheckin?.extraPersonNights ?? (b as any).extraPersonNights ?? nights) || undefined,
    extraPersonCharges: r2(stay.bill.legacy.extraPersonCharges),
    earlyCheckInCharge: r2(stay.bill.legacy.earlyCheckInCharges || b.earlyCheckInCharge || linkedCheckin?.earlyCheckInCharge || 0),
    lateCheckOutCharge: r2(stay.bill.legacy.lateCheckOutCharges || 0),
    fineCharges: r2(stay.bill.legacy.fineCharges || 0),
    numGuests: Math.max((Number(b.adults) || 1) + (Number(b.children) || 0), mappedGuests.length),
    adults: Math.max(Number(b.adults) || 1, mappedGuests.length),
    children: Number(b.children) || 0,
    checkInDate: b.checkInDate,
    checkOutDate: b.checkOutDate,
    isOpenStay,
    expectedArrivalTime: anyB.expectedArrivalTime || '12:00 PM',
    checkInTime: anyC?.checkInTime || linkedCheckin?.arrivalTime || b.checkInTime || anyB.checkInTime || '12:00 PM',
    checkOutTime: anyC?.checkOutTime || linkedCheckin?.departureTime || b.checkOutTime || anyB.checkOutTime || '11:00 AM',
    nights,
    status,
    paymentStatus:
      Number(b.refundAmount) > 0 && status === 'Cancelled'
        ? ('Refunded' as any)
        : stay.bill.paymentStatus === 'Paid'
        ? 'Fully Paid'
        : stay.bill.paymentStatus,
    isCheckedIn,
    isCheckedOut,
    source: (b.bookingSource === 'Walk-in' ? 'WALK-IN' : (b.bookingSource as any)) || anyB.source || 'WALK-IN',
    bookedOn: b.bookingDate || b.checkInDate,
    requirements:
      Array.isArray(anyB.requirements) && anyB.requirements.length > 0
        ? roomNums.length === 1 && anyB.requirements.length > 1
          ? [
              {
                ...anyB.requirements[0],
                categoryName: matchedRm?.category || b.roomType || anyB.requirements[0].categoryName || 'Standard',
                qty: 1,
                unitPrice: matchedRm?.rate || unitRate,
                assignedRooms: roomNums,
              },
            ]
          : anyB.requirements
        : [
            {
              id: `req-${b.id}`,
              categoryName: b.roomType || matchedRm?.category || 'Standard',
              qty: Math.max(1, roomNums.length),
              planName: 'Only Rooms',
              unitPrice: unitRate,
              assignedRooms: roomNums,
            },
          ],
    roomNumbers: roomNums,
    roomCategorySummary:
      roomNums.length === 1 && typeof anyB.roomCategorySummary === 'string' && anyB.roomCategorySummary.includes(',')
        ? `1x ${matchedRm?.category || b.roomType || 'Standard'} (Only Rooms)`
        : anyB.roomCategorySummary || `${b.roomType || matchedRm?.category || 'Standard'} (${roomNums.join(', ')})`,
    roomSubtotal,
    otherServicesTotal,
    discountType: anyB.discountType || 'flat',
    discountValue: anyB.discountValue ?? discountAmount,
    discountAmount,
    taxRate,
    taxAmount,
    roomTaxAmount,
    totalPayable,
    amountPaid,
    dueAmount,
    refundAmount: b.refundAmount,
    cancellationReason: b.cancellationReason,
    guests: mappedGuests,
    payments: paymentsList,
    otherServices:
      Array.isArray(anyB.otherServices) && anyB.otherServices.length > 0
        ? anyB.otherServices.map((sv: any) => ({
            ...sv,
            serviceType: classifyExtraChargeServiceType({
              category: sv.category,
              sourceType: sv.sourceType,
              serviceType: sv.serviceType,
              description: sv.description || sv.itemsSummary,
            }),
          }))
        : extraServices,
    remarks: b.notes || anyB.remarks,
  };
}
