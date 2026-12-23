import { r2 } from '@directstay/shared/billing/billCalculator';
import { normalizeCanonicalPayBucket, normalizePaymentDateYmd } from '@directstay/shared/billing/canonicalPayments';
import { mergeRetainedPaymentsOnUndoCheckout } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { stayRefundRoom } from '@directstay/shared/billing/stayRefundGuard';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import type { OpHttpResult, ServerCallerCtx, StayOperationDeps } from '../stays/stays.repository';
import {
  AnyRec,
  PaymentLedgerDoc,
  isRefundAuthorizedRole,
  runWithLedgerIdempotency,
  upsertPaymentLedgerEntries,
} from './payments.repository';

export async function executeAuthoritativePaymentRefund(
  deps: StayOperationDeps,
  params: {
    hotelId: string;
    caller: ServerCallerCtx;
    payload: AnyRec;
    idempotencyKey?: string;
    expectedRevision?: number | null;
  }
): Promise<OpHttpResult> {
  const { hotelId, caller, payload } = params;
  if (!isRefundAuthorizedRole(caller.rawRole || caller.role)) {
    return {
      status: 403,
      body: { success: false, error: `Forbidden: Role "${caller.rawRole || caller.role}" is not permitted to issue customer refunds.` },
    };
  }

  const bookingId = String(payload.bookingId || '').trim();
  const checkinId = String(payload.checkinId || '').trim();
  const invoiceId = String(payload.invoiceId || '').trim();
  const refundAmt = r2(Number(payload.amount || 0));
  const method = String(payload.method || payload.paymentMethod || 'UPI').trim() || 'UPI';
  const refundDate = normalizePaymentDateYmd(payload.date) || getTodayIst();
  const reason = String(payload.reason || payload.notes || 'Customer Refund Issued').trim();

  if (!bookingId && !checkinId && !invoiceId) {
    return { status: 400, body: { success: false, error: 'bookingId, checkinId, or invoiceId is required for refund.' } };
  }
  if (!Number.isFinite(refundAmt) || refundAmt <= 0) {
    return { status: 400, body: { success: false, error: 'Refund amount must be positive (> ₹0).' } };
  }

  const refundId = String(payload.refundId || payload.id || `REF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).trim();
  const idemKey = params.idempotencyKey || `refund:${bookingId || checkinId || invoiceId}:${refundId}`;

  return runWithLedgerIdempotency(deps, hotelId, 'payment_refund', idemKey, async () => {
    const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
      db: deps.db,
      rawDb: deps.rawDb,
      mongoClient: deps.mongoClient,
      isSandbox: deps.isSandbox,
      withLock: deps.withLock,
      expectedRevision: params.expectedRevision,
      changedKeys: new Set(['bookings', 'checkins', 'vouchers', 'auditLogs']),
      syncMemState: deps.syncMemState,
      syncDomains: deps.syncDomains,
      mutate: async (stateData, ctx) => {
        const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
        const checkinsList: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
        const vouchersList: AnyRec[] = Array.isArray(stateData.vouchers) ? stateData.vouchers : [];

        const dbBooking =
          bookingsList.find((b) => b && (b.hotelId || 'hotel-1') === hotelId && (b.id === (bookingId || checkinId) || b.bookingNo === bookingId)) ||
          null;
        const dbCheckin =
          checkinsList.find(
            (c) => c && (c.hotelId || 'hotel-1') === hotelId && (c.id === (checkinId || bookingId) || c.bookingId === (dbBooking?.id || bookingId))
          ) || null;

        if (!dbBooking && !dbCheckin) {
          return { abortPersist: true, result: { status: 404, body: { success: false, error: 'Target stay not found.' } } };
        }

        const existingPays = mergeRetainedPaymentsOnUndoCheckout({
          guestPayments: dbCheckin?.payments,
          bookingPayments: dbBooking?.payments,
        });
        const netCollected = r2(existingPays.reduce((s, p) => s + Number(p.amount || 0), 0));
        // Refund vouchers already in Finance for this stay (an older invoice re-issue wrote only the voucher)
        // also used up the money received, so they count too.
        const stayRoom = stayRefundRoom({
          stayKeys: [dbBooking?.id, dbBooking?.bookingNo, dbCheckin?.id, dbCheckin?.bookingId],
          stayInvoiceNumbers: (Array.isArray(stateData.invoices) ? stateData.invoices : [])
            .filter(
              (inv: AnyRec) =>
                inv &&
                (inv.hotelId || 'hotel-1') === hotelId &&
                [dbBooking?.id, dbCheckin?.id].filter(Boolean).some((k) => inv.bookingId === k || inv.checkInId === k)
            )
            .map((inv: AnyRec) => inv.invoiceNumber),
          payments: existingPays,
          vouchers: vouchersList.filter((v) => v && (v.hotelId || 'hotel-1') === hotelId),
          stayGrandTotal: 0,
        });
        const baseRefundable = netCollected > 0 ? netCollected : r2(Number(dbBooking?.amountPaid ?? dbCheckin?.advanceAmount ?? 0));
        const voucherOnlyRefunds = r2(Math.max(0, stayRoom.alreadyRefunded - (stayRoom.received - netCollected)));
        const maxRefundable = r2(Math.max(0, baseRefundable - voucherOnlyRefunds));
        if (refundAmt > maxRefundable + 0.01) {
          return {
            abortPersist: true,
            result: {
              status: 400,
              body: {
                success: false,
                error: `Refund ₹${refundAmt} exceeds net collected receipts (₹${maxRefundable}). Cannot create unbacked refund.`,
              },
            },
          };
        }

        const stayKey = String(dbBooking?.id || dbCheckin?.id);
        const recordedBy = `${caller.username || caller.role || 'Admin'} (${caller.role || 'Admin'})`;
        const refEntry = {
          id: refundId,
          bookingId: dbBooking?.id || stayKey,
          amount: -refundAmt,
          paymentMethod: method,
          paymentType: 'Refund',
          transactionId: payload.reference || `REF-${Date.now().toString().slice(-6)}`,
          date: refundDate,
          dateTime: refundDate,
          recordedBy: caller.username || 'Admin',
          notes: reason,
        };

        let updatedBooking: AnyRec | null = null;
        if (dbBooking) {
          const prevPays: AnyRec[] = Array.isArray(dbBooking.payments) ? dbBooking.payments : [];
          const nextPays = [...prevPays, refEntry];
          const netPaid = r2(Math.max(0, Number(dbBooking.amountPaid || 0) - refundAmt));
          updatedBooking = stampEntityVersion(
            {
              ...dbBooking,
              payments: nextPays,
              amountPaid: netPaid,
              refundAmount: r2(Number(dbBooking.refundAmount || 0) + refundAmt),
              paymentStatus: netPaid <= 0 ? 'Refunded' : dbBooking.paymentStatus,
            },
            dbBooking,
            ctx.nowIso,
            caller.username || 'Admin'
          );
          stateData.bookings = bookingsList.map((b) => (b && b.id === dbBooking.id ? updatedBooking! : b));
        }

        let updatedCheckin: AnyRec | null = null;
        if (dbCheckin) {
          const prevCiPays: AnyRec[] = Array.isArray(dbCheckin.payments) ? dbCheckin.payments : [];
          const nextCiPays = [...prevCiPays, refEntry];
          const cashSum = r2(nextCiPays.filter((p) => String(p.paymentMethod || '').toLowerCase().includes('cash')).reduce((s, p) => s + Number(p.amount || 0), 0));
          const onlineSum = r2(nextCiPays.filter((p) => !String(p.paymentMethod || '').toLowerCase().includes('cash')).reduce((s, p) => s + Number(p.amount || 0), 0));
          updatedCheckin = stampEntityVersion(
            {
              ...dbCheckin,
              payments: nextCiPays,
              cashAmountPaid: cashSum,
              onlineAmountPaid: onlineSum,
            },
            dbCheckin,
            ctx.nowIso,
            caller.username || 'Admin'
          );
          stateData.checkins = checkinsList.map((c) => (c && c.id === dbCheckin.id ? updatedCheckin! : c));
        }

        const guestName = String(dbBooking?.customerName || dbBooking?.guestName || dbCheckin?.guestName || 'Guest');
        const refVoucher = {
          id: `VCH-${refundId}`,
          hotelId,
          voucherNumber: `RF-${Date.now().toString().slice(-5)}`,
          voucherType: 'Payment',
          date: refundDate,
          amount: refundAmt,
          paymentMode: method,
          partyName: guestName,
          category: 'Guest Refund',
          referenceNumber: refEntry.transactionId,
          description: reason,
          createdBy: caller.username || 'Admin',
          sourceType: 'refund',
          sourceId: stayKey,
        };
        stateData.vouchers = [refVoucher, ...vouchersList];

        const ledgerDoc: PaymentLedgerDoc = {
          hotelId,
          paymentId: refundId,
          stayKey,
          bookingId: dbBooking?.id,
          checkinId: dbCheckin?.id,
          invoiceId: invoiceId || undefined,
          entryType: 'refund',
          direction: 'out',
          amount: refundAmt,
          signedAmount: -refundAmt,
          method,
          modeBucket: normalizeCanonicalPayBucket(method),
          date: refundDate,
          reference: refEntry.transactionId,
          notes: reason,
          recordedBy,
          createdAt: ctx.nowIso,
          updatedAt: ctx.nowIso,
        };
        await upsertPaymentLedgerEntries(deps.db, [ledgerDoc]);

        const auditEntry = {
          id: deps.generateAuditId('AUD-REF'),
          hotelId,
          timestamp: ctx.nowIso,
          dateTime: ctx.nowIso,
          action: 'Explicit Refund Recorded',
          performedBy: recordedBy,
          details: `Issued explicit refund of ₹${refundAmt.toLocaleString('en-IN')} via ${method} to ${guestName}. Reason: ${reason}.`,
        };
        stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

        return {
          result: {
            status: 200,
            body: {
              success: true,
              mergeMode: 'upsert',
              stateRevision: ctx.revision,
              refund: refEntry,
              ledgerEntry: ledgerDoc,
              booking: updatedBooking,
              checkin: updatedCheckin,
              bookings: updatedBooking ? [updatedBooking] : [],
              checkins: updatedCheckin ? [updatedCheckin] : [],
              vouchers: [refVoucher],
              auditLogs: [auditEntry],
            },
          },
        };
      },
    });
    return committed.result;
  });
}

/**
 * Authoritative Undo Check-Out (`POST /api/billing/checkout/:stayId/undo`).
 * - Reverses finalized primary checkout invoice via immutable Credit Note (`CN/...`) + `Superseded` lock.
 * - Retains ALL real cash/UPI receipts intact in stay & `payment_ledger` (NO phantom refunds).
 * - Excludes already-settled separate Food Bills (`-F`) from reopened folio so Re-Checkout never double-bills food or double-collects.
 */
