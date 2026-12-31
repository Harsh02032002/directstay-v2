/**
 * Data shapes for printed hotel documents (invoices, GRC). Shared by Web + Mobile print code.
 */
import type { BillResult } from '../billing/billCalculator';
import type { EventBillInfo } from './eventBill';

export interface PrintHotel {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  gstNumber?: string;
  panNumber?: string;
  logoUrl?: string;
  /** Restaurant bill details from POS settings, used on separate food invoices. */
  restaurantName?: string;
  restaurantLogoUrl?: string;
  fssaiNumber?: string;
  /** 'split' = logo + name on the left, GSTIN / State Code / SAC on the right. Default is the centred header. */
  headerLayout?: 'standard' | 'split';
  tagline?: string;
  stateCode?: string;
  roomSacCode?: string;
  foodSacCode?: string;
  /** Bill design picked in Property Setup → Bill Header. Empty / 'classic' = the standard ledger bill. */
  design?: string;
  /** Colour of the bill design (hex, e.g. "#1e3a8a"); empty = the design's own colours. See designColors.resolveDesignColour. */
  accentColor?: string;
  /** City printed as "Subject to <city> Jurisdiction" by designs that show it. */
  jurisdiction?: string;
  /** Hotel check-out time (e.g. "12:00 PM"), printed by designs that show it. */
  checkOutTime?: string;
}

export interface InvoicePrintData {
  hotel: PrintHotel;
  invoiceNumber: string;
  invoiceDate: string; // "05-Nov-2025"
  reservationNo?: string;
  grcNumber?: string;
  guestName: string;
  guestMobile?: string;
  guestEmail?: string;
  guestAddress?: string;
  guestCity?: string;
  guestState?: string;
  guestNationality?: string;
  placeOfSupply?: string;
  companyName?: string;
  companyGstin?: string;
  comingFrom?: string;
  goingTo?: string;
  tourNo?: string;
  roomLabel: string; // "402 (POD)"
  roomNumber?: string;
  roomType?: string;
  pax?: number | string;
  adults?: number | string;
  children?: number | string;
  bookingSource?: string;
  checkIn?: string; // "04-Nov-2025 01:33 PM"
  checkOut?: string;
  nights?: number;
  durationLabel?: string;
  isHourlyStay?: boolean;
  stayHours?: number | string;
  plannedCheckOutDate?: string;
  isEarlyCheckOut?: boolean;
  earlyCheckOutNote?: string;
  invoiceScope?: string;
  /** Meal plan of the stay (EP / CP / MAP / AP), shown by designs that print a plan table. */
  mealPlan?: string;
  /** Room occupancy (Single / Double / ...), shown by designs that print a plan table. */
  occupancy?: string;
  /** Number of rooms on this bill. */
  roomCount?: number;
  /** Banquet hall invoice: the hall and event are printed in place of room, check-in and nights. */
  eventBill?: EventBillInfo;
  bill: BillResult;
  copyLabel?: string; // ORIGINAL FOR RECIPIENT
  footerNote?: string;
  documentTitle?: string;
  isCreditNote?: boolean;
  isSuperseded?: boolean;
  supersededByInvoiceNumber?: string;
  originalInvoiceNumber?: string;
  creditNoteReason?: string;
  reversedPayments?: Array<{ date: string; method: string; reference?: string; amount: number; note?: string }>;
}

export interface GrcPrintData {
  hotel: PrintHotel;
  regNo: string;
  date: string; // "01-11-2026"
  guestName: string;
  address?: string;
  city?: string;
  state?: string;
  nationality?: string;
  mobile?: string;
  adults?: number | string;
  children?: number | string;
  arrival?: string; // "01-11-2026, 09:11 AM"
  departure?: string;
  roomNo?: string;
  roomType?: string;
  roomCharge?: number | string;
  planName?: string;
  taxMode?: 'Include' | 'Exclude' | string;
  bookingNo?: string;
  company?: string;
  /** Company GSTIN of a corporate booking; printed under Company when present. */
  companyGstin?: string;
  comingFrom?: string;
  goingTo?: string;
  tourNo?: string;
  voucherNo?: string;
  guestIdType?: string;
  guestIdNumber?: string;
  checkInTime?: string; // "12pm noon"
  checkOutTime?: string; // "11am"
  terms?: string[];
}
