/**
 * Canonical payment_ledger repository, ledger builders, and idempotency wrapper.
 */
import { Db } from 'mongodb';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { normalizeCanonicalPayBucket, normalizePaymentDateYmd } from '@directstay/shared/billing/canonicalPayments';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  claimIdempotencyKey,
  completeIdempotencyKey,
  releaseIdempotencyKey,
} from '../../db/statePersistence';
import type { OpHttpResult, StayOperationDeps } from '../stays/stays.repository';

export type AnyRec = Record<string, any>;

export interface PaymentLedgerDoc {
  hotelId: string;
  paymentId: string;
  stayKey: string;
  bookingId?: string;
  checkinId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  posOrderId?: string;
  entryType: 'advance' | 'settlement' | 'pos_settlement' | 'invoice_payment' | 'refund';
  direction: 'in' | 'out';
  amount: number;
  signedAmount: number;
  method: string;
  modeBucket: 'cash' | 'upi' | 'icici';
  date: string;
  reference?: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

let paymentLedgerIndexesReady = false;

export async function ensurePaymentLedgerIndexes(db: Db): Promise<void> {
  if (paymentLedgerIndexesReady) return;
  try {
    const col = db.collection('payment_ledger');
    // Independent indexes: create them in parallel (one round trip instead of three after a restart)
    await Promise.all([
      col.createIndex({ hotelId: 1, paymentId: 1 }, { unique: true, name: 'uniq_hotel_payment_id' }),
      col.createIndex({ hotelId: 1, stayKey: 1, date: 1 }, { name: 'idx_hotel_stay_date' }),
      col.createIndex({ hotelId: 1, invoiceId: 1 }, { name: 'idx_hotel_invoice' }),
    ]);
    paymentLedgerIndexesReady = true;
  } catch {
    paymentLedgerIndexesReady = true;
  }
}

export async function upsertPaymentLedgerEntries(
  db: Db,
  entries: PaymentLedgerDoc[]
): Promise<void> {
  if (!Array.isArray(entries) || entries.length === 0) return;
  await ensurePaymentLedgerIndexes(db);
  const col = db.collection('payment_ledger');
  // One bulkWrite round trip instead of one sequential updateOne per entry. Same filters/updates; if a paymentId
  // repeats in the batch the last entry wins, exactly like the old sequential loop (and avoids upsert races).
  const lastByKey = new Map<string, PaymentLedgerDoc>();
  for (const entry of entries) {
    if (!entry || !entry.hotelId || !entry.paymentId || r2(entry.amount) === 0) continue;
    lastByKey.set(`${entry.hotelId}\u0000${entry.paymentId}`, entry);
  }
  if (lastByKey.size === 0) return;
  const ops = Array.from(lastByKey.values()).map((entry) => ({
    updateOne: {
      filter: { hotelId: entry.hotelId, paymentId: entry.paymentId },
      update: {
        $set: {
          stayKey: entry.stayKey,
          bookingId: entry.bookingId,
          checkinId: entry.checkinId,
          invoiceId: entry.invoiceId,
          invoiceNumber: entry.invoiceNumber,
          posOrderId: entry.posOrderId,
          entryType: entry.entryType,
          direction: entry.direction,
          amount: Math.abs(r2(entry.amount)),
          signedAmount: r2(entry.signedAmount),
          method: entry.method,
          modeBucket: entry.modeBucket,
          date: entry.date,
          reference: entry.reference,
          notes: entry.notes,
          recordedBy: entry.recordedBy,
          updatedAt: entry.updatedAt,
        },
        $setOnInsert: {
          hotelId: entry.hotelId,
          paymentId: entry.paymentId,
          createdAt: entry.createdAt,
        },
      },
      upsert: true,
    },
  }));
  await col.bulkWrite(ops as any, { ordered: false });
}

export function buildLedgerDocsFromStayPayments(params: {
  hotelId: string;
  stayKey: string;
  bookingId?: string;
  checkinId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  posOrderId?: string;
  defaultEntryType: PaymentLedgerDoc['entryType'];
  recordedBy: string;
  nowIso: string;
  payments: AnyRec[];
}): PaymentLedgerDoc[] {
  const { hotelId, stayKey, bookingId, checkinId, invoiceId, invoiceNumber, posOrderId, defaultEntryType, recordedBy, nowIso } = params;
  const out: PaymentLedgerDoc[] = [];
  const seen = new Set<string>();
  const todayIst = getTodayIst();

  (Array.isArray(params.payments) ? params.payments : []).forEach((p, idx) => {
    if (!p) return;
    const rawAmt = r2(Number(p.amount) || 0);
    if (rawAmt === 0) return;
    const notesStr = String(p.notes || p.note || '').trim();
    if (notesStr.toLowerCase().includes('marked as due')) return;
    const paymentId = String(p.id || `${stayKey}:pay:${idx}:${Date.now()}`).trim();
    if (seen.has(paymentId)) return;
    seen.add(paymentId);

    const isRefund =
      rawAmt < 0 ||
      String(p.paymentType || '').toLowerCase() === 'refund' ||
      paymentId.toLowerCase().startsWith('ref-');
    const isAdv =
      !isRefund &&
      (String(p.paymentType || '').toLowerCase().includes('advance') ||
        notesStr.toLowerCase().includes('advance'));
    const method = String(p.paymentMethod || p.method || 'Cash').trim() || 'Cash';
    const date = normalizePaymentDateYmd(p.date || p.dateTime) || todayIst;

    out.push({
      hotelId,
      paymentId,
      stayKey,
      bookingId,
      checkinId,
      invoiceId,
      invoiceNumber,
      posOrderId,
      entryType: isRefund ? 'refund' : isAdv ? 'advance' : defaultEntryType,
      direction: isRefund ? 'out' : 'in',
      amount: Math.abs(rawAmt),
      signedAmount: isRefund ? -Math.abs(rawAmt) : Math.abs(rawAmt),
      method,
      modeBucket: normalizeCanonicalPayBucket(method),
      date,
      reference: p.referenceId || p.referenceNo || p.transactionId || p.reference || undefined,
      notes: notesStr || undefined,
      recordedBy,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });

  return out;
}


export const isRefundAuthorizedRole = (role?: string | null): boolean => {
  const r = String(role || '').trim().toLowerCase();
  return ['superadmin', 'owner', 'hotelowner', 'admin', 'hoteladmin', 'manager', 'accounts'].includes(r);
};


export async function runWithLedgerIdempotency(
  deps: StayOperationDeps,
  hotelId: string,
  operation: string,
  idempotencyKey: string,
  fn: () => Promise<OpHttpResult>
): Promise<OpHttpResult> {
  const claim = await claimIdempotencyKey({
    db: deps.db,
    rawDb: deps.rawDb,
    hotelId,
    scope: operation,
    key: idempotencyKey,
    isSandbox: deps.isSandbox,
  });
  if (claim?.action === 'replay' && claim.cachedResponse) {
    return claim.cachedResponse as OpHttpResult;
  }
  try {
    const out = await fn();
    if (claim?.recordId) {
      if (out.status >= 200 && out.status < 300) {
        await completeIdempotencyKey({
          db: deps.db,
          rawDb: deps.rawDb,
          recordId: claim.recordId,
          response: out,
          isSandbox: deps.isSandbox,
        });
      } else {
        await releaseIdempotencyKey({
          db: deps.db,
          rawDb: deps.rawDb,
          recordId: claim.recordId,
          isSandbox: deps.isSandbox,
        });
      }
    }
    return out;
  } catch (err) {
    if (claim?.recordId) {
      await releaseIdempotencyKey({
        db: deps.db,
        rawDb: deps.rawDb,
        recordId: claim.recordId,
        isSandbox: deps.isSandbox,
      });
    }
    throw err;
  }
}

