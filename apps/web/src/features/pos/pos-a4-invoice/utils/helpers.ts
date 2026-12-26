import { resolveDesignColour } from '@directstay/shared/print/designColors';
import type { BookingRecord, PosMenuItem, PosOrderRecord } from '@directstay/shared/types/hub';
import { cleanOrderItemBaseName, computePosDisplayTaxBreakdown } from '@directstay/shared/billing/posBilling';
import { r2 } from '@directstay/shared/billing/billCalculator';

export interface PosA4HotelInfo {
  name: string;
  outletName?: string;
  logoUrl?: string;
  address?: string;
  gstin?: string;
  phone?: string;
  email?: string;
  website?: string;
  foodGstRate?: number;
  /** FSSAI licence number of the restaurant / kitchen. */
  fssai?: string;
  /** 'split' = the hotel's own food bill header (GSTIN top-right, logo left, name centre, details below). */
  headerLayout?: 'standard' | 'split';
  tagline?: string;
  stateCode?: string;
  foodSacCode?: string;
  /** Bill design picked in Bill Header ('classic' = the standard A4 food bill). */
  design?: string;
  accentColor?: string;
  jurisdiction?: string;
}

export interface PosA4InvoiceOptions {
  linkedBooking?: BookingRecord | null;
  menuItems?: PosMenuItem[];
  configuredFnbGst?: number;
}

export interface ResolvedPosCustomerDetails {
  name: string;
  phone: string;
  address: string;
  companyName: string;
  gstin: string;
  tourNo: string;
  nationality: string;
  roomNumber: string;
  bookingNo: string;
}

export function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtInr(n: unknown): string {
  const num = r2(Number(n) || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function fmtInrAscii(n: unknown): string {
  const num = r2(Number(n) || 0);
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const GENERIC_POS_NAMES = new Set([
  'walk-in diner',
  'walk-in guest',
  'takeaway customer',
  'in-house guest',
  'counter guest',
]);

/**
 * Resolves customer details for a POS order, falling back to linked PMS room booking
 * details if the order is room-connected (read-only; never mutates historical records).
 */
export function resolvePosInvoiceCustomerDetails(
  order: PosOrderRecord,
  linkedBooking?: BookingRecord | null
): ResolvedPosCustomerDetails {
  const rawOrderName = String(order.customerName || '').trim();
  const isGenericOrderName = !rawOrderName || GENERIC_POS_NAMES.has(rawOrderName.toLowerCase());
  const bookingGuestName = String(linkedBooking?.customerName || '').trim();

  const name = !isGenericOrderName
    ? rawOrderName
    : bookingGuestName || rawOrderName;

  const phone = String(order.customerPhone || linkedBooking?.mobile || '').trim();
  const address = String(order.customerAddress || linkedBooking?.address || '').trim();
  const companyName = String(order.companyName || linkedBooking?.companyName || '').trim();
  const gstin = String(order.customerGstin || linkedBooking?.companyGst || '').trim().toUpperCase();
  const tourNo = String(
    order.tourNo || linkedBooking?.tourNo || linkedBooking?.voucherNumber || ''
  ).trim();
  const nationality = String(order.nationality || linkedBooking?.nationality || '').trim();
  const roomNumber = String(
    order.roomNumber || linkedBooking?.roomNumbers?.[0] || ''
  ).trim();
  const bookingNo = String(linkedBooking?.bookingNo || '').trim();

  return {
    name,
    phone,
    address,
    companyName,
    gstin,
    tourNo,
    nationality,
    roomNumber,
    bookingNo,
  };
}

export function resolvePosHotelInfo(
  hotelName: string,
  hotelSettings?: Record<string, any> | null,
  outletName?: string
): PosA4HotelInfo {
  return {
    // Restaurant name (POS settings) wins; otherwise the hotel name.
    name: String(
      hotelSettings?.posRestaurantName || hotelSettings?.name || hotelSettings?.hotelName || hotelName || 'DirectStay Hotel'
    ).trim(),
    outletName: String(outletName || hotelSettings?.posOutletName || '').trim() || undefined,
    // Restaurant logo (POS settings) wins; otherwise the hotel logo.
    logoUrl: String(hotelSettings?.posLogoUrl || hotelSettings?.logoUrl || '').trim() || undefined,
    fssai: String(hotelSettings?.posFssaiNumber || hotelSettings?.fssai || '').trim() || undefined,
    address: String(hotelSettings?.address || '').trim() || undefined,
    gstin: String(hotelSettings?.gstNumber || hotelSettings?.gstin || '').trim().toUpperCase() || undefined,
    phone: String(hotelSettings?.phoneNumber || hotelSettings?.phone || '').trim() || undefined,
    email: String(hotelSettings?.emailAddress || hotelSettings?.email || '').trim() || undefined,
    website: String(hotelSettings?.website || '').trim() || undefined,
    foodGstRate:
      hotelSettings?.foodGstRate !== undefined ? Number(hotelSettings.foodGstRate) : undefined,
    headerLayout: hotelSettings?.invoiceHeaderLayout === 'split' ? 'split' : 'standard',
    tagline: String(hotelSettings?.invoiceTagline || '').trim() || undefined,
    stateCode: String(hotelSettings?.invoiceStateCode || '').trim() || undefined,
    foodSacCode: String(hotelSettings?.foodSacCode || '').trim() || undefined,
    design: String(hotelSettings?.invoiceDesign || '').trim() || undefined,
    accentColor: resolveDesignColour(hotelSettings) || undefined,
    jurisdiction: String(hotelSettings?.invoiceJurisdiction || '').trim() || undefined,
  };
}

export function resolveItemCategory(
  item: PosOrderRecord['items'][number],
  menuItems?: PosMenuItem[]
): string {
  if (item.category && String(item.category).trim()) {
    return String(item.category).trim();
  }
  if (Array.isArray(menuItems) && menuItems.length > 0) {
    const found = menuItems.find(
      (m) =>
        m.id === item.itemId ||
        String(m.name || '').trim().toLowerCase() ===
          cleanOrderItemBaseName(item.name, item.variant).toLowerCase()
    );
    if (found?.category) return String(found.category).trim();
  }
  return '';
}

export function computeDisplayTaxBreakdown(order: PosOrderRecord, fallbackGstRate = 5) {
  return computePosDisplayTaxBreakdown(order, fallbackGstRate);
}
