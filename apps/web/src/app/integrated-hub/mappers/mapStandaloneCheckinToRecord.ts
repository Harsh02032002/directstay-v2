import { BookingRecord, GuestPerson, OtherServiceItem, PaymentRecordItem } from '@directstay/shared/types/hub';
import { BillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { extractExplicitRoomTax } from '@directstay/shared/billing/dashboardRoomTax';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { type Room, type GuestCheckIn } from '@directstay/shared/types/pms';
import { classifyExtraChargeServiceType, normalizeDocType } from './roomAndDocMappers';

export function mapStandaloneCheckinToRecord(
  c: GuestCheckIn,
  rooms: Room[],
  settings?: BillSettings
): BookingRecord {
  const anyC = c as any;
  const stay = buildStayBill({
    booking: null,
    checkin: c,
    rooms,
    settings,
  });
  const roomNums = stay.folio.roomNumbers;
  const matchedRm = rooms.find((r) => r.number === c.roomNumber);
  const unitRate = Number(c.roomRate) || matchedRm?.rate || 2000;
  const nights = stay.folio.nights;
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
  const dueAmount = stay.bill.balance;
  const isCheckedOut = c.status === 'Checked Out';
  const isCheckedIn = !isCheckedOut;

  const extraServices: OtherServiceItem[] = (c.extraCharges || []).map((ec, idx) => ({
    id: ec.id || `srv-${c.id}-${idx}`,
    bookingId: c.id,
    orderNumber: `ORD-${idx + 1}`,
    roomNumber: c.roomNumber || '',
    roomName: `Room ${c.roomNumber || ''}`,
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
    dateTime: ec.dateTime || c.checkInDate,
    isPaid: false,
  }));

  const primaryDocImg =
    c.idProofFileData ||
    c.aadhaarUploadData ||
    c.passportUploadData ||
    c.guestPhotoData ||
    anyC.idDocumentFront ||
    anyC.documentImageUrl;

  const primaryDocNum = c.idNumber || c.aadhaarNumber || c.passportNumber || '';
  const primaryDocType = normalizeDocType(
    c.idType || (c.passportNumber ? 'Passport' : 'Aadhaar Card')
  );

  const guestsList: GuestPerson[] = [
    {
      id: `gst-${c.id}`,
      name: c.guestName || 'Guest',
      phone: anyC.phone || c.mobile || '',
      email: anyC.email || c.emailAddress || '',
      gender: 'Female',
      age: 28,
      dob: '',
      isAdult: true,
      documentType: primaryDocType,
      documentNumber: primaryDocNum,
      documentImageUrl: primaryDocImg,
    },
  ];

  if (Array.isArray(c.secondaryGuests) && c.secondaryGuests.length > 0) {
    c.secondaryGuests.forEach((sg, idx) => {
      const anySg = sg as any;
      if (!sg.fullName) return;
      guestsList.push({
        id: `gst-sec-${c.id}-${idx}`,
        name: sg.fullName,
        phone: anyC.phone || c.mobile || '',
        email: anyC.email || c.emailAddress || '',
        gender: 'Female',
        age: 25,
        dob: '',
        isAdult: true,
        documentType: normalizeDocType(sg.idType),
        documentNumber: sg.idNumber || '',
        documentImageUrl: anySg.idFileData || anySg.documentImageUrl,
      });
    });
  }

  const paymentsList: PaymentRecordItem[] = (c.payments || []).map((p, idx) => {
    const anyP = p as any;
    return {
      id: p.id || `pay-${c.id}-${idx}`,
      bookingId: c.id,
      amount: r2(p.amount || 0),
      paymentMethod: anyP.method || p.paymentMethod || 'UPI',
      transactionId: anyP.reference || anyP.transactionId || anyP.transactionReference || `TXN-${idx + 1}`,
      date: (p.dateTime || c.checkInDate).slice(0, 10),
      time: '12:00 PM',
      recordedBy: anyP.recordedBy || anyP.collectedBy || 'Front Desk',
      notes: p.notes || p.paymentType,
    };
  });

  return {
    id: c.id,
    bookingNo: c.id.replace(/^#/, ''),
    billId: `BL-${c.id.replace(/[^0-9A-Za-z]/g, '').slice(-6)}`,
    grcNumber: c.grcNumber,
    bookingType: c.companyName ? 'Corporate' : 'Personal',
    companyName: c.companyName,
    companyGst: c.gstNumber,
    gstInvoice: stay.folio.gstEnabled,
    customerName: c.guestName || 'Guest',
    mobile: anyC.phone || c.mobile || '',
    email: anyC.email || c.emailAddress || '',
    address: c.address || '',
    city: c.city || '',
    state: c.state || '',
    nationality: c.nationality || 'Indian',
    comingFrom: c.comingFrom || undefined,
    goingTo: c.goingTo || undefined,
    tourNo: c.tourNo || c.voucherNumber || undefined,
    voucherNumber: c.voucherNumber,
    hasExtraBed: c.hasExtraBed,
    extraBedCount: c.extraBedCount,
    extraBedRate: c.extraBedRate,
    extraBedCharges: r2(stay.bill.legacy.extraBedCharges),
    baseRoomCharges: r2(stay.bill.legacy.roomCharges),
    hasExtraPerson: Boolean(c.hasExtraPerson || stay.bill.legacy.extraPersonCharges > 0),
    extraPersonCount: Number(c.extraPersonCount ?? 0) || undefined,
    extraPersonRate: Number(c.extraPersonRate ?? 0) || undefined,
    extraPersonNights: Number(c.extraPersonNights ?? nights) || undefined,
    extraPersonCharges: r2(stay.bill.legacy.extraPersonCharges),
    earlyCheckInCharge: r2(stay.bill.legacy.earlyCheckInCharges || c.earlyCheckInCharge || 0),
    lateCheckOutCharge: r2(stay.bill.legacy.lateCheckOutCharges || 0),
    fineCharges: r2(stay.bill.legacy.fineCharges || 0),
    numGuests: Math.max((Number(c.adults) || 1) + (Number(c.children) || 0), guestsList.length),
    adults: Math.max(Number(c.adults) || 1, guestsList.length),
    children: Number(c.children) || 0,
    checkInDate: c.checkInDate,
    checkOutDate: c.checkOutDate,
    isOpenStay: false,
    expectedArrivalTime: anyC.checkInTime || c.arrivalTime || '12:00 PM',
    checkInTime: anyC.checkInTime || c.arrivalTime || '12:00 PM',
    checkOutTime: anyC.checkOutTime || c.departureTime || '11:00 AM',
    nights,
    status: isCheckedOut ? 'Checked Out' : 'Checked In',
    paymentStatus:
      stay.bill.paymentStatus === 'Paid' ? 'Fully Paid' : stay.bill.paymentStatus,
    isCheckedIn,
    isCheckedOut,
    source: 'WALK-IN',
    bookedOn: c.checkInDate,
    requirements: [
      {
        id: `req-${c.id}`,
        categoryName: matchedRm?.category || 'Standard',
        qty: 1,
        planName: 'Only Rooms',
        unitPrice: unitRate,
        assignedRooms: roomNums,
      },
    ],
    roomNumbers: roomNums,
    roomCategorySummary: `${matchedRm?.category || 'Standard'} (${roomNums.join(', ')})`,
    roomSubtotal,
    otherServicesTotal,
    discountType: 'flat',
    discountValue: discountAmount,
    discountAmount,
    taxRate,
    taxAmount,
    roomTaxAmount,
    totalPayable,
    amountPaid,
    dueAmount,
    guests: guestsList,
    payments: paymentsList,
    otherServices: extraServices,
    remarks: anyC.specialRequests || '',
  };
}
