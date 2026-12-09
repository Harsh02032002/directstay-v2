import { BookingRecord, InvoiceRecord } from '@directstay/shared/types/hub';
import { BillChargeKind, BillPayment, r2 } from '@directstay/shared/billing/billCalculator';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const ROOM_ONLY_KINDS: BillChargeKind[] = [
  'room',
  'extra_bed',
  'extra_person',
  'early_checkin',
  'late_checkout',
];

export function capPayments(payments: BillPayment[], cap: number): BillPayment[] {
  let rem = Math.max(0, r2(cap));
  const out: BillPayment[] = [];
  for (const p of payments) {
    const amt = r2(p.amount);
    if (amt < 0) {
      out.push(p);
      continue;
    }
    if (rem <= 0) break;
    const take = Math.min(amt, rem);
    if (take > 0) {
      out.push({ ...p, amount: r2(take) });
      rem = r2(rem - take);
    }
  }
  return out;
}

export function normalizeIsoDate(raw?: string): string {
  if (!raw) return '';
  const s = String(raw).trim();
  const m1 = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m1) return `${m1[1]}-${m1[2]}-${m1[3]}`;
  const m2 = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m2) return `${m2[3]}-${m2[2].padStart(2, '0')}-${m2[1].padStart(2, '0')}`;
  const dt = new Date(s);
  return isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0, 10);
}

export function syntheticBookingFromInvoice(inv: InvoiceRecord): BookingRecord {
  const ci = normalizeIsoDate(inv.checkInDateTime) || getTodayIst();
  const co = normalizeIsoDate(inv.checkOutDateTime) || ci;
  const hasGst = !(
    inv.isWithoutGst === true ||
    (inv.gstRate !== undefined && Number(inv.gstRate) <= 0) ||
    (inv.gstRate === undefined && Number(inv.totalTax || 0) <= 0)
  );
  return {
    id: inv.bookingId || inv.id,
    bookingNo: inv.bookingNo || inv.bookingId || inv.invoiceNumber,
    billId: inv.invoiceNumber,
    bookingType: inv.companyName ? 'Corporate' : 'Personal',
    companyName: inv.companyName,
    companyGst: hasGst ? inv.gstNumber : undefined,
    gstInvoice: hasGst,
    customerName: inv.customerName || 'Guest',
    mobile: inv.mobile || '',
    email: '',
    address: '',
    numGuests: 1,
    adults: 1,
    children: 0,
    checkInDate: ci,
    checkOutDate: co,
    nights: Math.max(1, Number(inv.nights) || 1),
    status: 'Checked Out',
    paymentStatus: inv.paymentStatus === 'Paid' ? 'Fully Paid' : inv.amountPaid > 0 ? 'Partially Paid' : 'Unpaid',
    isCheckedIn: false,
    isCheckedOut: true,
    source: 'WALK-IN',
    bookedOn: normalizeIsoDate(inv.bookedOnDateTime) || ci,
    requirements: [],
    roomNumbers: Array.isArray(inv.roomNumbers) && inv.roomNumbers.length > 0 ? inv.roomNumbers : [''],
    roomCategorySummary: `Room ${(inv.roomNumbers || []).join(', ')}`,
    roomSubtotal: Number(inv.roomCharges) || 0,
    otherServicesTotal: Number(inv.otherServicesCharges) || 0,
    discountType: 'flat',
    discountValue: Number(inv.discount) || 0,
    discountAmount: Number(inv.discount) || 0,
    taxRate: hasGst ? Number(inv.gstRate) || 5 : 0,
    taxAmount: Number(inv.totalTax) || 0,
    totalPayable: Number(inv.grandTotal) || 0,
    amountPaid: Number(inv.amountPaid) || 0,
    dueAmount: Number(inv.balanceDue) || 0,
    guests: [],
    payments: [],
    otherServices: [],
  };
}
