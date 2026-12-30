/**
 * Tax invoice of a banquet hall booking that has its own bill (hall only, not on a room bill).
 * Uses the same billing engine, number series and print designs as the room invoices.
 */
import { calculateBill, normalizeBillSettings, type BillCharge, type BillResult } from '../billing/billCalculator';
import { buildInvoiceRecord } from '../billing/stayBilling';
import type { EventBillInfo } from '../print/eventBill';
import { SLOT_LABEL, isHallBooking, slotHours, type BanquetSlot } from './banquet';

type AnyRec = Record<string, any>;

export const HALL_RENT_SAC = '997212';
export const EVENT_CATERING_SAC = '996334';

/** True for a hall booking that is billed on its own (not on a guest's room bill). */
export function hasOwnHallBill(booking: AnyRec | null | undefined): boolean {
  return Boolean(booking && isHallBooking(booking) && !booking.billedOnStay && Number(booking.totalAmount) > 0);
}

function hallCharges(b: AnyRec): BillCharge[] {
  const slot = (b.slot as BanquetSlot) || 'full';
  const hours = slot === 'hourly' ? slotHours(b.startTime, b.endTime) : 0;
  const chargeable = Math.max(0, (Number(b.pax) || 0) - (Number(b.focPax) || 0));
  const plate = Number(b.ratePerPax) || 0;
  const explicitGstRate = Math.max(0, Number(b.gstRate) || 0);
  const date = String(b.eventDate || '').slice(0, 10);
  const charges: BillCharge[] = [
    {
      id: 'hall-rent',
      kind: 'service',
      description: `Banquet Hall: ${b.hallName} (${SLOT_LABEL[slot] || 'Full Day'}${hours ? `, ${hours} hr` : ''})`,
      amount: Number(b.hallRent) || 0,
      roomNumber: String(b.hallName || ''),
      date,
      explicitGstRate,
    },
    {
      id: 'hall-food',
      kind: 'service',
      description: `Banquet Food: ${chargeable} × ₹${plate.toLocaleString('en-IN')}`,
      amount: Number(b.foodAmount) || 0,
      roomNumber: String(b.hallName || ''),
      date,
      explicitGstRate,
    },
  ];
  return charges.filter((c) => Number(c.amount) > 0);
}

export function hallBookingBill(booking: AnyRec, hotel?: AnyRec | null): BillResult {
  const gstRate = Math.max(0, Number(booking.gstRate) || 0);
  const bill = calculateBill({
    charges: hallCharges(booking),
    payments: (Array.isArray(booking.payments) ? booking.payments : []).map((p: AnyRec, i: number) => ({
      id: String(p.id || `hall-pay-${i}`),
      amount: Number(p.amount) || 0,
      method: String(p.method || p.paymentMethod || 'Cash'),
      date: String(p.date || booking.bookingDate || '').slice(0, 10),
      note: p.paymentType ? String(p.paymentType) : undefined,
    })),
    discount: Number(booking.discount) || 0,
    gstEnabled: gstRate > 0,
    // The hall has its own GST rate; there is no room on this bill.
    settings: { ...normalizeBillSettings(null, hotel || {}), roomGstRate: gstRate },
  });
  const withSac = <T extends { type?: string; description?: string; sac?: string }>(l: T): T =>
    l.type === 'charge'
      ? { ...l, sac: String(l.description || '').startsWith('Banquet Food') ? EVENT_CATERING_SAC : HALL_RENT_SAC }
      : l;
  return { ...bill, lines: bill.lines.map(withSac), chargeLines: bill.chargeLines.map(withSac) };
}

/**
 * The saved invoice of a hall booking. It is "Generated" while money is still due, so the balance can be
 * updated, and "Finalized" (locked, like a check-out invoice) once it is fully paid.
 */
export function buildHallInvoiceRecord(params: {
  booking: AnyRec;
  hotel?: AnyRec | null;
  hotelId: string;
  id: string;
  invoiceNumber: string;
  dateCreated?: string;
}): AnyRec {
  const b = params.booking;
  const bill = hallBookingBill(b, params.hotel);
  const eventDate = String(b.eventDate || '').slice(0, 10);
  const timing = b.slot === 'full' || !b.slot ? 'Full Day' : `${b.startTime} - ${b.endTime}`;
  const eventBill: EventBillInfo = {
    hallName: String(b.hallName || 'Banquet Hall'),
    eventLabel: [b.eventType, b.eventName].map((x) => String(x || '').trim()).filter(Boolean).join(' - '),
    eventDate,
    timing,
    guests: Number(b.pax) || 0,
  };
  const paid = bill.paymentStatus === 'Paid';
  return buildInvoiceRecord({
    id: params.id,
    invoiceNumber: params.invoiceNumber,
    hotelId: params.hotelId,
    bookingId: String(b.id),
    guestName: String(b.guestOrGroupName || b.guestName || 'Guest'),
    guestMobile: String(b.mobile || b.phone || ''),
    guestAddress: String(b.guestAddress || ''),
    companyName: String(b.companyName || ''),
    guestGstNumber: String(b.gstNumber || ''),
    roomNumbers: [eventBill.hallName],
    checkInDate: eventDate,
    checkOutDate: eventDate,
    nights: 1,
    bill,
    paymentMethod: String(b.paymentMethod || 'Cash'),
    dateCreated: params.dateCreated,
    invoiceStatus: paid ? 'Finalized' : 'Generated',
    extra: {
      isFinalInvoice: paid,
      bookingNo: String(b.bookingNumber || b.id),
      banquetBookingId: String(b.id),
      banquetBookingNumber: String(b.bookingNumber || ''),
      eventBill,
    },
  });
}

/** The live (not cancelled) invoice already made for this hall booking, if any. */
export function findHallInvoice(invoices: AnyRec[] | null | undefined, bookingId: string): AnyRec | undefined {
  return (invoices || []).find(
    (i) => i && i.banquetBookingId === bookingId && i.invoiceStatus !== 'Cancelled' && !i.isSuperseded
  );
}
