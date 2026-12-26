/**
 * Bill designs a hotel can pick in Tax Setup → Invoice Templates (or Property Setup → Bill Header). 'classic' is the standard DirectStay ledger bill
 * (printTemplates.renderInvoiceHtml) and stays the default for every hotel. The others lay out the same stored
 * amounts differently; none of them changes a number.
 */
import type { InvoicePrintData } from './printTypes';
import { DesignDoc, printDataToDoc } from './designs/designDoc';
import { renderGstDesign } from './designs/gstDesign';
import { renderLedgerDesign } from './designs/ledgerDesign';
import { renderModernDesign } from './designs/modernDesign';
import { ACCENT_DESIGN_IDS, INVOICE_COLOUR_SWATCHES } from './designColors';
import { renderLuxuryDesign } from './designs/luxuryDesigns';
import { renderPremiumDesign } from './designs/premiumDesigns';

export type InvoiceDesignId =
  | 'classic'
  | 'ledger'
  | 'modern'
  | 'gst'
  | 'royal'
  | 'minimal'
  | 'executive'
  | 'heritage'
  | 'noir'
  | 'emerald'
  | 'monogram'
  | 'signature';
const DESIGN_IDS: readonly InvoiceDesignId[] = [
  'classic',
  'ledger',
  'modern',
  'gst',
  'royal',
  'minimal',
  'executive',
  'heritage',
  'noir',
  'emerald',
  'monogram',
  'signature',
];

/** premium: shown with the Premium badge and under the Premium filter of the template gallery. */
export const INVOICE_DESIGN_OPTIONS: Array<{ id: InvoiceDesignId; title: string; text: string; premium?: boolean }> = [
  {
    id: 'classic',
    title: 'Classic Ledger',
    text: 'The standard DirectStay bill: ledger with Charges and Receipts, tax summary and balance. Header style below.',
  },
  {
    id: 'ledger',
    title: 'Hotel Register',
    text:
      'Like a printed hotel bill book: logo and name left, GSTIN / State Code / SAC right, Date · Plan · Occupancy · Rate · Rooms · Days, ' +
      'Date / Description / Amount, payment-mode boxes, check-out time and jurisdiction. Food bill: Particulars / Qty / Rate / Amount.',
  },
  {
    id: 'modern',
    title: 'Modern',
    text: 'Clean layout in your colour: Billed To and Stay Details cards, striped item table and a totals box.',
  },
  {
    id: 'gst',
    title: 'GST Format (Tally style)',
    text: 'The boxed Indian GST invoice: hotel and buyer details, HSN/SAC column, rate-wise GST summary, tax in words and declaration.',
  },
  {
    id: 'royal',
    title: 'Royal Gold',
    text: 'Premium look for luxury hotels: centred serif name between gold rules, navy title band and gold-on-navy total.',
    premium: true,
  },
  {
    id: 'minimal',
    title: 'Minimal',
    text: 'Black and grey only, thin lines and lots of white space. Saves ink and prints sharp on any printer.',
    premium: true,
  },
  {
    id: 'executive',
    title: 'Executive',
    text: 'Dark full-width header with your name in white, a stripe in your colour and soft detail cards.',
    premium: true,
  },
  {
    id: 'heritage',
    title: 'Heritage Palace',
    text: 'Palace style: cream page, maroon and gold double frame, round crest with your logo and a small-caps serif name.',
    premium: true,
  },
  {
    id: 'noir',
    title: 'Noir Gold',
    text: 'Black header with your name in gold, logo in a gold ring, black-and-gold table and total. Bold and luxurious.',
    premium: true,
  },
  {
    id: 'emerald',
    title: 'Emerald Resort',
    text: 'Resort feel: deep green header with a rounded edge, gold touches, GST details as chips and soft mint cards.',
    premium: true,
  },
  {
    id: 'monogram',
    title: 'Boutique Monogram',
    text: 'Boutique hotel look: round monogram (your logo or initials), rose-gold lines, airy letter-spaced name.',
    premium: true,
  },
  {
    id: 'signature',
    title: 'Signature',
    text: 'Split header: a block in your colour with the bill title and number, your logo and name beside it.',
    premium: true,
  },
];

/** Designs that always print in one main colour (blue when none is picked). */
export const ACCENT_DESIGNS = ACCENT_DESIGN_IDS as readonly InvoiceDesignId[];

/** Every design except Classic can be printed in a colour the hotel picks (see designColors.ts). */
export const COLOUR_DESIGNS: readonly InvoiceDesignId[] = DESIGN_IDS.filter((d) => d !== 'classic');

export const INVOICE_ACCENT_COLORS = INVOICE_COLOUR_SWATCHES;

export function resolveInvoiceDesign(raw?: unknown): InvoiceDesignId {
  const s = String(raw || '').trim().toLowerCase() as InvoiceDesignId;
  return DESIGN_IDS.includes(s) ? s : 'classic';
}

/** Draws a bill description in one of the alternative designs. 'classic' is drawn by printTemplates, never here. */
export function renderInvoiceDoc(doc: DesignDoc, design: InvoiceDesignId): string {
  if (design === 'ledger') return renderLedgerDesign(doc);
  if (design === 'gst') return renderGstDesign(doc);
  if (design === 'royal' || design === 'minimal' || design === 'executive') return renderPremiumDesign(doc, design);
  if (design === 'heritage' || design === 'noir' || design === 'emerald' || design === 'monogram' || design === 'signature') {
    return renderLuxuryDesign(doc, design);
  }
  return renderModernDesign(doc);
}

/** Stay room / food invoice in an alternative design. */
export function renderDesignedInvoiceHtml(d: InvoicePrintData, design: InvoiceDesignId): string {
  return renderInvoiceDoc(printDataToDoc(d), design);
}

export type { DesignDoc, DesignLine, DesignPayment, DesignTaxRow, DesignHotel } from './designs/designDoc';
