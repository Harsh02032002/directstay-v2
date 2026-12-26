import type { PosOrderRecord } from '@directstay/shared/types/hub';
import { cleanOrderItemBaseName } from '@directstay/shared/billing/posBilling';
import { amountToIndianWords, r2 } from '@directstay/shared/billing/billCalculator';
import type { DesignDoc, DesignPayment } from '@directstay/shared/print/invoiceDesigns';
import {
  type PosA4HotelInfo,
  type PosA4InvoiceOptions,
  computeDisplayTaxBreakdown,
  resolvePosInvoiceCustomerDetails,
} from './helpers';

/**
 * Describes a POS food bill for the alternative bill designs. Uses the order's stored totals and GST exactly as the
 * standard A4 food bill and the thermal receipt do; nothing is recalculated.
 */
export function posOrderToDesignDoc(order: PosOrderRecord, hotel: PosA4HotelInfo, options: PosA4InvoiceOptions = {}): DesignDoc {
  const cust = resolvePosInvoiceCustomerDetails(order, options.linkedBooking);
  const t = computeDisplayTaxBreakdown(order, options.configuredFnbGst ?? hotel.foodGstRate ?? 5);
  const isTax = !t.isNoGst;
  const sac = hotel.foodSacCode || '996331';

  const lines: DesignDoc['lines'] = order.items.map((it) => {
    const name = cleanOrderItemBaseName(it.name, it.variant);
    return {
      date: order.dateTime || '',
      room: cust.roomNumber,
      description: it.variant ? `${name} (${it.variant})` : name,
      detail: it.addons && it.addons.length > 0 ? `Add-ons: ${it.addons.join(', ')}` : undefined,
      sac,
      qty: Number(it.qty) || 0,
      rate: Number(it.price) || 0,
      amount: r2((Number(it.qty) || 0) * (Number(it.price) || 0)),
      kind: 'food',
    };
  });

  const payments: DesignPayment[] =
    Array.isArray(order.payments) && order.payments.length > 0
      ? order.payments.map((p) => ({ date: order.dateTime || '', method: p.method, reference: p.reference, amount: Number(p.amount) || 0 }))
      : t.amountPaid > 0
      ? [{ date: order.dateTime || '', method: order.paymentMethod || 'Cash', amount: t.amountPaid }]
      : [];

  return {
    kind: 'food',
    title: isTax ? 'RESTAURANT & FOOD TAX INVOICE' : 'RESTAURANT & FOOD BILL OF SUPPLY',
    copyLabel: 'ORIGINAL FOR RECIPIENT',
    isTax,
    isCreditNote: false,
    isSuperseded: false,
    hotel: {
      name: hotel.name,
      logoUrl: hotel.logoUrl || '',
      addressLines: String(hotel.address || '')
        .split(/\n/)
        .map((l) => l.trim())
        .filter(Boolean),
      phone: hotel.phone || '',
      email: hotel.email || '',
      website: hotel.website || '',
      gstin: isTax ? hotel.gstin || '' : '',
      stateCode: hotel.stateCode || '',
      sac: hotel.foodSacCode || '',
      fssai: hotel.fssai || '',
      tagline: hotel.tagline || '',
      accentColor: hotel.accentColor || '',
      jurisdiction: hotel.jurisdiction || '',
      checkOutTime: '',
    },
    invoiceNo: order.orderNumber || order.id,
    invoiceDate: order.dateTime || '',
    guest: {
      name: cust.name,
      mobile: cust.phone,
      email: '',
      address: cust.address,
      nationality: cust.nationality,
      company: cust.companyName,
      gstin: isTax ? cust.gstin : '',
      tourNo: cust.tourNo,
      grc: '',
      reservationNo: cust.bookingNo,
    },
    stay: {
      roomNo: cust.roomNumber,
      roomType: '',
      pax: order.pax ? String(order.pax) : '',
      checkIn: '',
      checkOut: '',
      arrivalDate: '',
      nights: '',
      nightsCount: 0,
      plannedOut: '',
      mealPlan: '',
      occupancy: '',
      roomCount: cust.roomNumber ? 1 : 0,
      rate: 0,
      placeOfSupply: '',
      comingFrom: '',
      goingTo: '',
    },
    order: {
      mode: order.orderType || 'Dine In',
      table: order.tableNumber ? String(order.tableNumber) : undefined,
      servedBy: order.waiterName || undefined,
      status: order.paymentStatus || undefined,
    },
    lines,
    subtotal: t.subtotal,
    discount: t.discount,
    packaging: t.packaging,
    netSubtotal: t.taxableAmount,
    taxRows: isTax ? [{ rate: t.effectiveGstRate, taxable: t.taxableAmount, cgst: t.cgst, sgst: t.sgst, tax: t.taxTotal }] : [],
    nonTaxable: 0,
    totalTax: t.taxTotal,
    grandTotal: t.grandTotal,
    advance: t.advanceApplied,
    receipts: t.amountPaid,
    balance: t.balanceDue,
    balanceLabel: 'Balance',
    payments,
    amountInWords: amountToIndianWords(t.grandTotal),
    thankYou: '',
    components: ['Food'],
    notes: [],
  };
}
