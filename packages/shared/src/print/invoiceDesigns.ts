/**
 * Bill designs a hotel can pick in Property Setup → Bill Header. 'classic' is the standard DirectStay ledger bill
 * (printTemplates.renderInvoiceHtml) and stays the default for every hotel. The others lay out the same stored
 * amounts differently; none of them changes a number.
 */
import type { InvoicePrintData } from './printTypes';
import { DesignDoc, printDataToDoc } from './designs/designDoc';
import { renderGstDesign } from './designs/gstDesign';
import { renderLedgerDesign } from './designs/ledgerDesign';
import { renderModernDesign } from './designs/modernDesign';

export type InvoiceDesignId = 'classic' | 'ledger' | 'modern' | 'gst';

export const INVOICE_DESIGN_OPTIONS: Array<{ id: InvoiceDesignId; title: string; text: string }> = [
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
];

export const INVOICE_ACCENT_COLORS: Array<{ id: string; label: string }> = [
  { id: '#1e3a8a', label: 'Blue' },
  { id: '#065f46', label: 'Green' },
  { id: '#7f1d1d', label: 'Maroon' },
  { id: '#111827', label: 'Black' },
  { id: '#9a3412', label: 'Orange' },
  { id: '#5b21b6', label: 'Purple' },
];

export function resolveInvoiceDesign(raw?: unknown): InvoiceDesignId {
  const s = String(raw || '').trim().toLowerCase();
  return s === 'ledger' || s === 'modern' || s === 'gst' ? s : 'classic';
}

/** Draws a bill description in one of the alternative designs. 'classic' is drawn by printTemplates, never here. */
export function renderInvoiceDoc(doc: DesignDoc, design: InvoiceDesignId): string {
  if (design === 'ledger') return renderLedgerDesign(doc);
  if (design === 'gst') return renderGstDesign(doc);
  return renderModernDesign(doc);
}

/** Stay room / food invoice in an alternative design. */
export function renderDesignedInvoiceHtml(d: InvoicePrintData, design: InvoiceDesignId): string {
  return renderInvoiceDoc(printDataToDoc(d), design);
}

export type { DesignDoc, DesignLine, DesignPayment, DesignTaxRow, DesignHotel } from './designs/designDoc';
