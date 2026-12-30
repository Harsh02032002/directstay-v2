/**
 * One neutral description of a printed bill (room bill or food bill) that every alternative invoice design draws
 * from. Stay invoices are turned into it from InvoicePrintData; POS food bills build it from the POS order.
 * Every amount here is the stored / calculated amount: designs only lay it out, they never recalculate.
 */
import { formatDateLabel, formatMoney } from '../../billing/billCalculator';
import { analysePrintInvoice } from '../invoiceAnalysis';
import type { InvoicePrintData } from '../printTypes';
import { eventBillRows } from '../eventBill';

export interface DesignLine {
  date: string;
  room: string;
  description: string;
  /** Small second line under the description (order number, rate note). */
  detail?: string;
  sac: string;
  qty?: number;
  rate?: number;
  /** Signed: negative on a credit note. */
  amount: number;
  kind?: string;
}

export interface DesignTaxRow {
  rate: number;
  taxable: number;
  cgst: number;
  sgst: number;
  tax: number;
}

export interface DesignPayment {
  date: string;
  method: string;
  reference?: string;
  amount: number;
  reversed?: boolean;
}

export interface DesignHotel {
  name: string;
  logoUrl: string;
  addressLines: string[];
  phone: string;
  email: string;
  website: string;
  gstin: string;
  stateCode: string;
  /** Room SAC on a room bill, food SAC on a food bill (as set in Bill Header). */
  sac: string;
  fssai: string;
  tagline: string;
  accentColor: string;
  jurisdiction: string;
  checkOutTime: string;
}

export interface DesignDoc {
  kind: 'room' | 'food';
  title: string;
  copyLabel: string;
  isTax: boolean;
  isCreditNote: boolean;
  isSuperseded: boolean;
  supersededBy?: string;
  originalInvoice?: string;
  hotel: DesignHotel;
  invoiceNo: string;
  invoiceDate: string;
  guest: {
    name: string;
    mobile: string;
    email: string;
    address: string;
    nationality: string;
    company: string;
    gstin: string;
    tourNo: string;
    grc: string;
    reservationNo: string;
  };
  stay: {
    roomNo: string;
    roomType: string;
    pax: string;
    checkIn: string;
    checkOut: string;
    arrivalDate: string;
    nights: string;
    nightsCount: number;
    plannedOut: string;
    mealPlan: string;
    occupancy: string;
    roomCount: number;
    rate: number;
    placeOfSupply: string;
    comingFrom: string;
    goingTo: string;
  };
  /** Banquet hall invoice: detail rows printed in place of the room stay. */
  eventRows?: Array<[string, string]>;
  order?: { mode?: string; table?: string; servedBy?: string; status?: string };
  lines: DesignLine[];
  /** Gross pre-tax charges (signed). */
  subtotal: number;
  /** Discount as a positive number (0 when none). */
  discount: number;
  /** Extra non-item charge shown on food bills (packaging), positive. */
  packaging: number;
  /** Pre-tax charges after discount (signed). */
  netSubtotal: number;
  taxRows: DesignTaxRow[];
  /** GST-exempt part of the bill (damage fines etc.), positive. */
  nonTaxable: number;
  totalTax: number;
  grandTotal: number;
  advance: number;
  receipts: number;
  balance: number;
  balanceLabel: string;
  payments: DesignPayment[];
  amountInWords: string;
  thankYou: string;
  /** Which kinds of charges the bill has, for tax table labels: "Room", "Food", "Other". */
  components: string[];
  notes: string[];
}

export const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** "1,234.50" / "-1,234.50" / "0.00". */
export const amt = (v: number): string => {
  const n = r2(v);
  if (Math.abs(n) < 0.005) return '0.00';
  return n < 0 ? `-${formatMoney(Math.abs(n))}` : formatMoney(n);
};

/** Tax rate without trailing zeros: 2.5, 6, 9. */
export const pct = (v: number): string => String(Number((Math.abs(Number(v) || 0)).toFixed(2)));

const MONTHS: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

/** "27-Nov-2026 09:18 PM" → "27/11/2026 9:18PM"; "2026-11-27" → "27/11/2026". Anything else stays as it is. */
/** "2026-12-26T14:54:42.944Z" (a saved UTC time) → "26/12/2026 8:24pm" in India time. */
function isoInstantLabel(s: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(s)) return null;
  const t = new Date(s);
  if (Number.isNaN(t.getTime())) return null;
  const ist = new Date(t.getTime() + 330 * 60000);
  const p2 = (v: number) => String(v).padStart(2, '0');
  const h = ist.getUTCHours();
  return `${p2(ist.getUTCDate())}/${p2(ist.getUTCMonth() + 1)}/${ist.getUTCFullYear()} ${h % 12 || 12}:${p2(ist.getUTCMinutes())}${h < 12 ? 'am' : 'pm'}`;
}

export function slashDate(raw: string): string {
  const s = String(raw || '').trim();
  const iso = isoInstantLabel(s);
  if (iso) return iso;
  let m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[\s-](\d{4})(.*)$/);
  if (m && MONTHS[m[2].toLowerCase()]) {
    const time = m[4].trim().replace(/^0(\d)/, '$1').replace(/\s*([AP]M)$/i, '$1');
    return `${m[1].padStart(2, '0')}/${MONTHS[m[2].toLowerCase()]}/${m[3]}${time ? ` ${time}` : ''}`;
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(.*)$/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}${m[4].trim() ? ` ${m[4].trim()}` : ''}`;
  return s;
}

/** Date part of a "27-Nov-2026 09:18 PM" style label. */
const datePart = (s: string) => {
  const m = String(s || '').trim().match(/^(\d{1,2}[\s-][A-Za-z]{3}[\s-]\d{4}|\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
};

/** EP / CP / MAP / AP from whatever the stay stored ("CP (With Breakfast)", "Only Rooms", "EP(SG)"). */
export function mealPlanCode(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return 'EP';
  if (/^only rooms?$/i.test(s)) return 'EP';
  const m = s.match(/^(EP|CP|MAP|AP)\b/i) || s.match(/^(EP|CP|MAP|AP)\(/i);
  return m ? m[1].toUpperCase() : s;
}

export function occupancyLabel(occupancy?: string, adults?: unknown): string {
  const o = String(occupancy || '').trim();
  if (o) return o;
  const n = Math.max(1, Math.floor(Number(adults) || 1));
  return n === 1 ? 'Single' : n === 2 ? 'Double' : n === 3 ? 'Triple' : `${n} Pax`;
}

/** "12:00 PM" → "12 NOON", "11:00 AM" → "11:00 AM", "11am" → "11 AM". */
export function checkOutTimeLabel(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i);
  if (!m) return s.toUpperCase();
  const hh = Number(m[1]);
  const mm = m[2] || '00';
  const ap = m[3].toUpperCase() === 'P' ? 'PM' : 'AM';
  if (hh === 12 && mm === '00' && ap === 'PM') return '12 NOON';
  return mm === '00' && !m[2] ? `${hh} ${ap}` : `${hh}:${mm} ${ap}`;
}

export type PaymentModeKey = 'cash' | 'card' | 'company' | 'upi';

export const PAYMENT_MODE_LABELS: Record<PaymentModeKey, string> = {
  cash: 'Cash',
  card: 'Credit Card',
  company: 'Bill to Company',
  upi: 'UPI / Online',
};

/** Which payment-mode boxes to tick, from the payment methods recorded on the bill. */
export function paymentModesUsed(payments: DesignPayment[]): Set<PaymentModeKey> {
  const out = new Set<PaymentModeKey>();
  for (const p of payments) {
    if (p.reversed || Math.abs(Number(p.amount) || 0) < 0.005) continue;
    const m = String(p.method || '').toLowerCase();
    if (/company|city\s*ledger|btc|corporate|credit\s*(a\/c|account)/.test(m)) out.add('company');
    else if (/card|debit|credit|pos\s*machine|swipe/.test(m)) out.add('card');
    else if (/cash/.test(m)) out.add('cash');
    else if (m) out.add('upi');
  }
  return out;
}

const componentOf = (kind?: string): string =>
  kind === 'food' ? 'Food' : kind === 'fine' ? 'Other' : kind === 'laundry' || kind === 'other' || kind === 'service' ? 'Other' : 'Room';

/** Builds the neutral bill description from the data a stay invoice prints from. */
export function printDataToDoc(d: InvoicePrintData): DesignDoc {
  const a = analysePrintInvoice(d);
  const { b, isCreditNote, isTax, h } = a;
  const sign = (n: number) => (isCreditNote ? -Math.abs(Number(n) || 0) : Number(n) || 0);
  const kind: DesignDoc['kind'] = a.isSeparateFoodInvoice ? 'food' : 'room';

  const lines: DesignLine[] = [];
  if (a.chargeLines.length > 0) {
    for (const l of a.chargeLines) {
      const rawDate = String(l.dateLabel || '').trim();
      const date = /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? formatDateLabel(rawDate) || rawDate : rawDate;
      if (kind === 'food') {
        const f = a.parseFoodLine(l);
        lines.push({
          date: date || d.invoiceDate,
          room: String(l.roomNumber || a.primaryRoomShort || ''),
          description: f.dishName,
          detail: f.orderRef ? `Order #${f.orderRef}` : undefined,
          sac: String(l.sac || h.foodSacCode || '996331'),
          qty: f.qty,
          rate: f.unitRate,
          amount: sign(l.charges),
          kind: l.kind,
        });
      } else {
        const qty = Number(l.qty) > 0 ? Number(l.qty) : undefined;
        const rate = l.unitRate !== undefined && Number(l.unitRate) > 0 ? Number(l.unitRate) : undefined;
        lines.push({
          date:
            date ||
            (l.kind === 'room' ? `${a.billableNightsCount} Night${a.billableNightsCount > 1 ? 's' : ''}` : ''),
          room: String(l.roomNumber || a.primaryRoomShort || ''),
          description: String(l.description || ''),
          sac: String(l.sac || (l.kind === 'food' ? '996331' : l.kind === 'fine' ? '' : '996311')),
          qty,
          rate,
          amount: sign(l.charges),
          kind: l.kind,
        });
      }
    }
  } else {
    const fallback = isCreditNote
      ? -Math.abs(b.netSubtotal ?? b.subtotal ?? b.grandTotal)
      : b.taxableAmount || b.grandTotal;
    lines.push(
      kind === 'food'
        ? { date: d.invoiceDate, room: a.primaryRoomShort, description: 'Restaurant & Food Charges', sac: '996331', qty: 1, rate: Math.abs(fallback), amount: fallback, kind: 'food' }
        : {
            date: `${a.billableNightsCount} Night${a.billableNightsCount > 1 ? 's' : ''}`,
            room: a.primaryRoomShort,
            description: `Room Charges @ ${formatMoney(Math.abs(fallback) / a.billableNightsCount)}`,
            sac: '996311',
            amount: fallback,
            kind: 'room',
          }
    );
  }

  const absGross = Math.abs(Number(b.subtotal || 0));
  const absDiscount = Math.abs(Number(b.discount || 0));
  const absNet = Math.abs(Number(b.netSubtotal ?? Math.max(0, absGross - absDiscount)));
  const absTaxable = Math.abs(Number(b.taxableAmount || 0));
  const positiveTaxRows = (b.taxRows || []).filter((r) => Math.abs(Number(r?.rate || 0)) > 0);
  const slabs = !isTax
    ? []
    : positiveTaxRows.length > 0
    ? positiveTaxRows
    : [{ rate: Math.abs(Number(b.headlineGstRate || 5)), taxable: absTaxable, cgst: Math.abs(b.cgst), sgst: Math.abs(b.sgst), tax: Math.abs(b.totalTax) }];

  const payments: DesignPayment[] = [];
  if (isCreditNote) {
    for (const p of d.reversedPayments || []) {
      payments.push({ date: formatDateLabel(p.date) || p.date || d.invoiceDate, method: p.method || 'Cash', reference: p.reference, amount: -Math.abs(Number(p.amount || 0)), reversed: true });
    }
  } else if (Array.isArray(b.paymentItems) && b.paymentItems.length > 0) {
    for (const p of b.paymentItems) {
      payments.push({ date: formatDateLabel(p.date) || p.date || d.invoiceDate, method: p.method || 'Cash', reference: p.reference, amount: Number(p.amount || 0) });
    }
  } else if (b.receipts > 0) {
    payments.push({ date: d.invoiceDate, method: 'Cash / Desk', amount: Number(b.receipts) });
  }

  const roomLine = a.chargeLines.find((l) => l.kind === 'room');
  const roomRate = roomLine
    ? Number(roomLine.unitRate) > 0
      ? Number(roomLine.unitRate)
      : Math.abs(Number(roomLine.charges || 0)) / Math.max(1, Number(roomLine.qty) > 0 ? Number(roomLine.qty) : a.billableNightsCount)
    : 0;
  const roomNos = String(d.roomNumber || d.roomLabel || '')
    .replace(/\s*\(.*\)$/, '')
    .split(/[,/]+/)
    .map((x) => x.trim())
    .filter(Boolean);

  const components = Array.from(new Set(lines.map((l) => componentOf(l.kind))));
  const notes = [d.earlyCheckOutNote].map((x) => String(x || '').trim()).filter(Boolean);

  return {
    kind,
    title: a.resolvedDocTitle,
    copyLabel: d.copyLabel || 'ORIGINAL FOR RECIPIENT',
    isTax,
    isCreditNote,
    isSuperseded: a.isSupersededInv,
    supersededBy: d.supersededByInvoiceNumber,
    originalInvoice: a.origInvoiceRef || undefined,
    hotel: {
      name: a.hotelDisplayName,
      logoUrl: a.headerLogoUrl,
      addressLines: a.addressLines,
      phone: String(h.phone || ''),
      email: a.hotelEmail,
      website: String(h.website || ''),
      gstin: isTax ? a.hotelGstin : '',
      stateCode: String(h.stateCode || ''),
      sac: String((kind === 'food' ? h.foodSacCode : h.roomSacCode) || ''),
      fssai: a.foodFssai,
      tagline: String(h.tagline || ''),
      accentColor: String(h.accentColor || ''),
      jurisdiction: String(h.jurisdiction || ''),
      checkOutTime: checkOutTimeLabel(h.checkOutTime),
    },
    invoiceNo: String(d.invoiceNumber || '—'),
    invoiceDate: String(d.invoiceDate || '—'),
    guest: {
      name: String(d.guestName || ''),
      mobile: String(d.guestMobile || ''),
      email: String(d.guestEmail || ''),
      address: a.guestAddrParts.join(', '),
      nationality: String(d.guestNationality || ''),
      company: String(d.companyName || ''),
      gstin: isTax ? String(d.companyGstin || '') : '',
      tourNo: String(d.tourNo || ''),
      grc: String(d.grcNumber || ''),
      reservationNo: String(d.reservationNo || ''),
    },
    stay: {
      roomNo: String(d.roomNumber || d.roomLabel || ''),
      roomType: String(d.roomType || ''),
      pax: a.paxDisplay,
      checkIn: String(d.checkIn || ''),
      checkOut: String(d.checkOut || ''),
      arrivalDate: datePart(String(d.checkIn || '')),
      nights: a.nightsDisplay,
      nightsCount: a.billableNightsCount,
      plannedOut: String(d.plannedCheckOutDate || ''),
      mealPlan: mealPlanCode(d.mealPlan),
      occupancy: occupancyLabel(d.occupancy, d.adults ?? d.pax),
      roomCount: Number(d.roomCount) > 0 ? Number(d.roomCount) : Math.max(1, roomNos.length),
      rate: r2(roomRate),
      placeOfSupply: a.placeOfSupply,
      comingFrom: String(d.comingFrom || ''),
      goingTo: String(d.goingTo || ''),
    },
    eventRows: d.eventBill ? eventBillRows(d.eventBill) : undefined,
    lines,
    subtotal: sign(absGross),
    discount: isCreditNote ? 0 : absDiscount,
    packaging: 0,
    netSubtotal: sign(absNet),
    taxRows: slabs.map((t) => ({ rate: Math.abs(Number(t.rate)), taxable: sign(t.taxable), cgst: sign(t.cgst), sgst: sign(t.sgst), tax: sign(t.tax) })),
    nonTaxable: isTax ? sign(Math.max(0, r2(absNet - absTaxable))) : 0,
    totalTax: isCreditNote ? -Math.abs(Number(b.totalTax || 0)) : Number(b.totalTax || 0),
    grandTotal: isCreditNote ? -Math.abs(Number(b.grandTotal || 0)) : Number(b.grandTotal || 0),
    advance: 0,
    receipts: isCreditNote ? 0 : Number(b.receipts || 0),
    balance: isCreditNote ? 0 : b.refundDue > 0 ? b.refundDue : Number(b.balance || 0),
    balanceLabel: isCreditNote ? 'Balance' : b.refundDue > 0 ? 'Refund Due' : 'Balance',
    payments,
    amountInWords: String(b.amountInWords || ''),
    thankYou: d.footerNote || '',
    components,
    notes,
  };
}
