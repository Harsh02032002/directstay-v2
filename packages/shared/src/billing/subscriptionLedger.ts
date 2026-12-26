// SuperAdmin "Subscription Payments" list: every SaaS payment a hotel made, in one place.
//
// Payments live in three places on a hotel record:
// - subscriptionPayments: payments the hotel submitted (UTR) and payments SuperAdmin recorded.
// - subscriptionInvoices: invoices made by the SuperAdmin "Renew" form. Older invoices were made without a payment
//   entry, so each one without a linked payment is shown as an approved payment of its own.
// - renewalRequest: a pending request that has no payment entry (for example one made while onboarding). It is shown
//   as a pending payment so SuperAdmin can review it.
import type { Hotel, SubscriptionInvoice, SubscriptionPaymentRecord } from '../types/pms';

export type SubscriptionLedgerSource = 'payment' | 'invoice' | 'request';

export interface SubscriptionLedgerRow extends SubscriptionPaymentRecord {
  /** Where the row comes from: a payment entry, an invoice without a payment entry, or a pending request. */
  source: SubscriptionLedgerSource;
  /** The invoice behind the row, when there is one. */
  invoice?: SubscriptionInvoice;
}

const norm = (v: unknown): string => String(v ?? '').trim().toLowerCase();
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** "2026-12-18T11:45:08.493Z" and "2026-12-18 11:45" both become "2026-12-18 11:45" so rows sort together. */
export function ledgerTimestamp(value: unknown): string {
  const s = String(value ?? '').trim();
  if (!s) return '';
  return s.replace('T', ' ').slice(0, 16);
}

function findInvoice(hotel: Hotel, p: SubscriptionPaymentRecord): SubscriptionInvoice | undefined {
  const invoices = Array.isArray(hotel.subscriptionInvoices) ? hotel.subscriptionInvoices : [];
  return invoices.find(
    (inv) => inv && ((p.invoiceId && inv.id === p.invoiceId) || (p.invoiceNumber && inv.invoiceNumber === p.invoiceNumber))
  );
}

function invoiceIsLinked(inv: SubscriptionInvoice, payments: SubscriptionPaymentRecord[]): boolean {
  return payments.some(
    (p) =>
      p &&
      ((p.invoiceId && p.invoiceId === inv.id) ||
        (p.invoiceNumber && p.invoiceNumber === inv.invoiceNumber) ||
        (p.status === 'Approved' && norm(p.utrNumber) !== '' && norm(p.utrNumber) === norm(inv.transactionReference)))
  );
}

export function buildSubscriptionLedger(hotels: Hotel[]): SubscriptionLedgerRow[] {
  const rows: SubscriptionLedgerRow[] = [];
  const seen = new Set<string>();

  for (const hotel of hotels || []) {
    if (!hotel) continue;
    const payments = (Array.isArray(hotel.subscriptionPayments) ? hotel.subscriptionPayments : []).filter(Boolean);

    for (const p of payments) {
      if (!p.id || seen.has(p.id)) continue;
      seen.add(p.id);
      rows.push({ ...p, createdAt: ledgerTimestamp(p.createdAt), source: 'payment', invoice: findInvoice(hotel, p) });
    }

    for (const inv of Array.isArray(hotel.subscriptionInvoices) ? hotel.subscriptionInvoices : []) {
      if (!inv || invoiceIsLinked(inv, payments)) continue;
      const id = `inv:${inv.id || inv.invoiceNumber}`;
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push({
        id,
        hotelId: inv.hotelId || hotel.id,
        hotelName: inv.hotelName || hotel.name,
        packageId: inv.packageId,
        packageName: inv.packageName,
        plan: inv.subscriptionPlan,
        baseAmount: num(inv.baseAmount),
        gstRate: num(inv.gstRate),
        gstAmount: num(inv.gstAmount),
        cgstAmount: num(inv.cgstAmount),
        sgstAmount: num(inv.sgstAmount),
        totalAmount: num(inv.totalAmount),
        paymentMethod: inv.paymentMethod || '',
        utrNumber: inv.transactionReference || undefined,
        status: inv.paymentStatus === 'Pending' ? 'Pending' : 'Approved',
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        createdAt: ledgerTimestamp(inv.createdAt),
        verifiedBy: inv.approvedBy,
        notes: inv.notes,
        source: 'invoice',
        invoice: inv,
      });
    }

    const req = hotel.renewalRequest;
    if (req && req.status === 'Pending') {
      const ref = norm(req.transactionReference);
      const hasPaymentRow = payments.some(
        (p) => p.status === 'Pending' && (ref === '' || norm(p.utrNumber) === ref)
      );
      if (!hasPaymentRow) {
        const base = num(req.baseAmount ?? req.requestedAmount);
        const rate = req.gstRate !== undefined ? num(req.gstRate) : 18;
        const gst = req.gstAmount !== undefined ? num(req.gstAmount) : Math.round((base * rate) / 100);
        rows.push({
          id: `req:${hotel.id}`,
          hotelId: hotel.id,
          hotelName: hotel.name,
          packageId: req.requestedPackageId,
          packageName: req.requestedPackageName || `${req.requestedPlan || ''} Plan`.trim(),
          plan: req.requestedPlan || '',
          baseAmount: base,
          gstRate: rate,
          gstAmount: gst,
          cgstAmount: req.cgstAmount !== undefined ? num(req.cgstAmount) : Number((gst / 2).toFixed(2)),
          sgstAmount: req.sgstAmount !== undefined ? num(req.sgstAmount) : Number((gst / 2).toFixed(2)),
          totalAmount: req.totalAmount !== undefined ? num(req.totalAmount) : base + gst,
          paymentMethod: req.paymentMethod || '',
          utrNumber: req.transactionReference || undefined,
          status: 'Pending',
          isUpgrade: Boolean(req.isUpgrade),
          previousPackageName: req.previousPackageName,
          createdAt: ledgerTimestamp(req.requestedAt),
          notes: req.notes,
          source: 'request',
        });
      }
    }
  }

  rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return rows;
}

/**
 * The payment entry to keep on the hotel when SuperAdmin approves a renewal with the "Renew" form: a pending payment
 * with the same UTR becomes approved and points at the new invoice; otherwise a new approved entry is added.
 */
export function recordApprovedSubscriptionPayment(
  existing: SubscriptionPaymentRecord[] | undefined,
  invoice: SubscriptionInvoice,
  opts: { paymentId: string; at: string; by: string }
): SubscriptionPaymentRecord[] {
  const list = Array.isArray(existing) ? existing.filter(Boolean) : [];
  const ref = norm(invoice.transactionReference);
  const approvedFields = {
    status: 'Approved' as const,
    verifiedAt: opts.at,
    verifiedBy: opts.by,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    packageId: invoice.packageId,
    packageName: invoice.packageName,
    plan: invoice.subscriptionPlan,
    baseAmount: invoice.baseAmount,
    gstRate: invoice.gstRate,
    gstAmount: invoice.gstAmount,
    cgstAmount: invoice.cgstAmount,
    sgstAmount: invoice.sgstAmount,
    totalAmount: invoice.totalAmount,
  };
  const idx = ref ? list.findIndex((p) => p.status === 'Pending' && norm(p.utrNumber) === ref) : -1;
  if (idx >= 0) {
    return list.map((p, i) => (i === idx ? { ...p, ...approvedFields } : p));
  }
  const entry: SubscriptionPaymentRecord = {
    id: opts.paymentId,
    hotelId: invoice.hotelId,
    hotelName: invoice.hotelName,
    paymentMethod: invoice.paymentMethod,
    utrNumber: invoice.transactionReference || undefined,
    createdAt: opts.at,
    notes: invoice.notes,
    ...approvedFields,
  };
  return [entry, ...list];
}

/**
 * The payment entries to keep when SuperAdmin rejects a hotel's renewal request: the pending payment the hotel
 * submitted with that UTR becomes rejected, so the payments list stops showing it as waiting.
 */
export function recordRejectedSubscriptionPayment(
  existing: SubscriptionPaymentRecord[] | undefined,
  transactionReference: string | undefined,
  opts: { at: string; by: string }
): SubscriptionPaymentRecord[] {
  const list = Array.isArray(existing) ? existing.filter(Boolean) : [];
  const ref = norm(transactionReference);
  if (!ref) return list;
  return list.map((p) =>
    p.status === 'Pending' && norm(p.utrNumber) === ref ? { ...p, status: 'Rejected' as const, verifiedAt: opts.at, verifiedBy: opts.by } : p
  );
}

/**
 * The hotel after it sent a renewal payment from /admin: the pending request plus the payment entry the server
 * added. The app saves the whole hotel list afterwards, so the entry must be in it or that save would drop it.
 */
export function withSubmittedRenewal<T extends { subscriptionPayments?: SubscriptionPaymentRecord[]; renewalRequest?: any }>(
  hotel: T,
  renewalRequest: any,
  payment?: SubscriptionPaymentRecord | null
): T {
  const list = Array.isArray(hotel.subscriptionPayments) ? hotel.subscriptionPayments.filter(Boolean) : [];
  const next = payment && payment.id && !list.some((p) => p.id === payment.id) ? [payment, ...list] : list;
  return { ...hotel, renewalRequest, subscriptionPayments: next };
}
