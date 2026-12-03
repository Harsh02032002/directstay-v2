/**
 * Shared types, helpers, and idempotency wrapper for authoritative stay operations.
 */
import { Db, MongoClient } from 'mongodb';
import { BillPayment, r2 } from '@directstay/shared/billing/billCalculator';
import { InvoiceNumberSeries } from '@directstay/shared/billing/invoiceNumbering';
import {
  claimIdempotencyKey,
  completeIdempotencyKey,
  releaseIdempotencyKey,
} from '../../db/statePersistence';

export type AnyRec = Record<string, any>;

export interface OpHttpResult {
  status: number;
  body: Record<string, any>;
}

export interface ServerCallerCtx {
  authenticated: boolean;
  fromSession?: boolean;
  role?: string | null;
  rawRole?: string | null;
  hotelId?: string | null;
  username?: string | null;
}

export interface StayOperationDeps {
  db: Db;
  rawDb: Db | null;
  mongoClient: MongoClient | null;
  isSandbox: boolean;
  withLock: <T>(fn: () => Promise<T>) => Promise<T>;
  syncMemState: (data: Record<string, any>, updatedAt: string) => void;
  syncDomains: (
    data: Record<string, any>,
    keys: Set<string>,
    previous?: Record<string, any>
  ) => Promise<void>;
  allocateGrc: (
    db: Db,
    opts: {
      hotelId: string;
      prefix?: string;
      financialYear?: string;
      existingMaxSeq?: number;
      minSeq?: number;
      checkinId?: string | null;
      bookingId?: string | null;
      existingUsedSet?: Set<string>;
    }
  ) => Promise<{ grcNumber: string; sequence: number; financialYear: string }>;
  allocateInvoiceNumber: (
    db: Db,
    opts: {
      hotelId: string;
      series: InvoiceNumberSeries;
      settings: any;
      existingInvoices?: any[];
      invoiceId?: string | null;
      bookingId?: string | null;
      suffix?: string;
      exemptionReason?: string;
      allocatedBy?: string;
      date?: Date;
    }
  ) => Promise<{ invoiceNumber: string; sequence: number; financialYear: string; series: InvoiceNumberSeries }>;
  generateAuditId: (prefix?: string) => string;
}


export const n = (v: unknown, fallback = 0): number => {
  const x = Number(v);
  return Number.isFinite(x) ? x : fallback;
};

/** Returns only hotel-scoped records that were added or modified in this mutation (keeps HTTP responses ~3 KB vs 3 MB). */

export function diffChangedHotelItems(
  prevList: AnyRec[],
  nextList: AnyRec[],
  hotelId: string
): AnyRec[] {
  const prevById = new Map<string, AnyRec>();
  for (const item of prevList || []) {
    if (item?.id && (item.hotelId || 'hotel-1') === hotelId) {
      prevById.set(String(item.id), item);
    }
  }
  const out: AnyRec[] = [];
  for (const item of nextList || []) {
    if (!item?.id || (item.hotelId || 'hotel-1') !== hotelId) continue;
    const prev = prevById.get(String(item.id));
    if (!prev || prev !== item) {
      out.push(item);
    }
  }
  return out;
}


export const normRoomList = (v: unknown): string[] =>
  Array.from(
    new Set(
      (Array.isArray(v) ? v : String(v || '').split(','))
        .map((s) => String(s || '').trim())
        .filter(Boolean)
    )
  );


export const formatIstTimeLabel = (isoStr?: string): string => {
  try {
    const dt = isoStr ? new Date(isoStr) : new Date();
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
};


export const deriveMethodSummary = (payments: BillPayment[], fallback = 'Cash'): string => {
  const positive = (payments || []).filter((p) => p && n(p.amount) > 0);
  if (positive.length === 0) return fallback;
  const distinct = Array.from(new Set(positive.map((p) => String(p.method || fallback).trim())));
  if (distinct.length > 1) {
    const summary = distinct
      .map((m) => `${m} ₹${r2(positive.filter((p) => String(p.method).trim() === m).reduce((s, p) => s + n(p.amount), 0))}`)
      .join(' + ');
    return `Hybrid (${summary})`;
  }
  return distinct[0] || fallback;
};


export const isActiveInv = (inv: AnyRec | null | undefined): boolean => {
  if (!inv || inv.isSuperseded === true) return false;
  if (inv.isCreditNote === true || String(inv.invoiceType || '').toLowerCase().trim() === 'credit note') return false;
  const st = String(inv.invoiceStatus || '').toLowerCase().trim();
  return st !== 'superseded' && st !== 'cancelled' && st !== 'void';
};

/** Executes idempotent wrapper with automatic release on failure. */

export async function withIdempotency<T>(
  deps: StayOperationDeps,
  hotelId: string,
  scope: string,
  key: string | undefined,
  fn: () => Promise<T>
): Promise<{ replayed: boolean; payload: T }> {
  const claim = await claimIdempotencyKey({
    db: deps.db,
    rawDb: deps.rawDb,
    hotelId,
    scope,
    key,
    isSandbox: deps.isSandbox,
  });
  if (claim?.action === 'replay') {
    return { replayed: true, payload: claim.cachedResponse as T };
  }
  try {
    const result = await fn();
    const resStatus = Number((result as any)?.status ?? 200);
    if (claim?.recordId) {
      if (resStatus >= 200 && resStatus < 300) {
        await completeIdempotencyKey({
          db: deps.db,
          rawDb: deps.rawDb,
          recordId: claim.recordId,
          response: result,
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
    return { replayed: false, payload: result };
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

/**
 * Authoritative Public Hotel Direct Booking Creation (rejects cross-hotel fallback, overlaps,
 * and client tariff/tax/NC tampering; recomputes from DB room catalog & hotel tax rules).
 */

export const isValidIsoYmd = (raw: unknown): boolean => /^\d{4}-\d{2}-\d{2}$/.test(String(raw || '').trim());

export const normalizePayMode = (raw?: unknown): string => {
  const m = String(raw || '').toLowerCase();
  if (m.includes('cash')) return 'Cash';
  if (m.includes('card') || m.includes('pos')) return 'Card';
  if (m.includes('bank') || m.includes('neft') || m.includes('rtgs') || m.includes('imps') || m.includes('icici')) {
    return 'Bank Transfer';
  }
  if (m.includes('cheque')) return 'Cheque';
  if (m.includes('online')) return 'Online';
  return m.includes('upi') ? 'UPI' : String(raw || 'Cash').trim() || 'Cash';
};

/**
 * Authoritative Post-Checkout Revision (`POST /api/billing/checkout/:stayId/revise`).
 * Fixes repeated Edit Checkout refresh-reset regression (`8000 -> 8500 -> 8000`):
 * Never mutates finalized invoices in place; instead atomically marks previous active
 * primary finalized invoice(s) as `Superseded` (registry + state), allocates a fresh
 * dynamic GST/BOS invoice number, recalculates via `billCalculator`, and commits
 * `invoices`, `checkins`, `bookings`, and `auditLogs` durably before returning HTTP 200.
 */
