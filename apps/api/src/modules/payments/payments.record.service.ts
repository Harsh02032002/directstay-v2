import { r2, toPaise, fromPaise } from '@directstay/shared/billing/billCalculator';
import { isActiveInvoice, resolveConsistentInvoiceTotals } from '@directstay/shared/billing/stayBilling';
import { normalizePaymentDateYmd } from '@directstay/shared/billing/canonicalPayments';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import type { OpHttpResult, ServerCallerCtx, StayOperationDeps } from '../stays/stays.repository';
import {
  AnyRec,
  buildLedgerDocsFromStayPayments,
  runWithLedgerIdempotency,
  upsertPaymentLedgerEntries,
} from './payments.repository';

/**
 * Authoritative Stay / Invoice Payment Recording (`POST /api/payments/record`).
 * Preserves unique transaction IDs (`entries[]`), allows legitimate equal-value payments
 * with distinct IDs, rejects double settlement over remaining balance on settled invoices,
 * and persists atomically to `payment_ledger`, `bookings`, `checkins`, `invoices`, `vouchers`, & `auditLogs`.
 */
export async function executeAuthoritativePaymentRecord(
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
  const bookingId = String(payload.bookingId || '').trim();
  const checkinId = String(payload.checkinId || '').trim();
  const invoiceId = String(payload.invoiceId || '').trim();

  if (!bookingId && !checkinId && !invoiceId) {
    return {
      status: 400,
      body: { success: false, error: 'bookingId, checkinId, or invoiceId is required to record payment.' },
    };
  }

  const rawEntries: AnyRec[] =
    Array.isArray(payload.entries) && payload.entries.length > 0
      ? payload.entries
      : [
          {
            id: payload.paymentId || payload.id,
            amount: payload.amount,
            method: payload.method || payload.paymentMethod || 'Cash',
            paymentType: payload.paymentType,
            date: payload.date,
            reference: payload.reference || payload.transactionId || payload.referenceNo,
            notes: payload.notes,
          },
        ];

  const validEntries = rawEntries
    .filter((e) => e && Number.isFinite(Number(e.amount)) && r2(Number(e.amount)) > 0)
    .map((e, idx) => ({
      id: String(e.id || `PAY-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`).trim(),
      amount: r2(Number(e.amount)),
      method: String(e.method || e.paymentMethod || 'Cash').trim() || 'Cash',
      paymentType: String(e.paymentType || (payload.isAdvance ? 'Advance Deposit' : 'Settle Balance')),
      date: normalizePaymentDateYmd(e.date) || getTodayIst(),
      reference: String(e.reference || e.transactionId || e.referenceNo || '').trim() || undefined,
      notes: String(e.notes || e.note || '').trim() || undefined,
    }));

  if (validEntries.length === 0) {
    return {
      status: 400,
      body: { success: false, error: 'At least one positive payment amount > ₹0 is required.' },
    };
  }

  const idemKey =
    params.idempotencyKey ||
    `pay:${bookingId || checkinId || invoiceId}:${validEntries.map((e) => e.id).join(',')}`;

  return runWithLedgerIdempotency(deps, hotelId, 'payment_record', idemKey, async () => {
    const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
      db: deps.db,
      rawDb: deps.rawDb,
      mongoClient: deps.mongoClient,
      isSandbox: deps.isSandbox,
      withLock: deps.withLock,
      expectedRevision: params.expectedRevision,
      changedKeys: new Set(['bookings', 'checkins', 'invoices', 'vouchers', 'auditLogs']),
      syncMemState: deps.syncMemState,
      syncDomains: deps.syncDomains,
      mutate: async (stateData, ctx) => {
        const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
        const checkinsList: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
        const invoicesList: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
        const vouchersList: AnyRec[] = Array.isArray(stateData.vouchers) ? stateData.vouchers : [];

        const targetInv = invoiceId
          ? invoicesList.find((i) => i && (i.hotelId || 'hotel-1') === hotelId && (i.id === invoiceId || i.invoiceNumber === invoiceId)) || null
          : null;

        const bkgLookup = bookingId || targetInv?.bookingId || checkinId;
        const ciLookup = checkinId || targetInv?.checkInId || bookingId;

        const dbBooking =
          bookingsList.find((b) => b && (b.hotelId || 'hotel-1') === hotelId && (b.id === bkgLookup || b.bookingNo === bkgLookup)) ||
          null;
        const dbCheckin =
          checkinsList.find(
            (c) => c && (c.hotelId || 'hotel-1') === hotelId && (c.id === ciLookup || c.bookingId === (dbBooking?.id || bkgLookup))
          ) || null;

        if (!targetInv && !dbBooking && !dbCheckin) {
          return {
            abortPersist: true,
            result: { status: 404, body: { success: false, error: 'Target stay or invoice record not found.' } },
          };
        }

        const totalNewPaise = validEntries.reduce((s, e) => s + toPaise(e.amount), 0);
        const totalNew = fromPaise(totalNewPaise);
        const todayIst = getTodayIst();
        const stayKey = String(dbBooking?.id || dbCheckin?.id || targetInv?.bookingId || targetInv?.id);
        const recordedBy = `${caller.username || caller.role || 'Staff'} (${caller.role || 'Staff'})`;

        // If targeted by Booking/Check-In WITHOUT an invoiceId and an active finalized primary invoice exists,
        // check whether Hub is attempting an unauthorized post-finalization mutation vs collecting a real unpaid balance.
        const stayKeySet = new Set([dbBooking?.id, dbCheckin?.id, dbCheckin?.bookingId, targetInv?.id].filter(Boolean).map(String));
        const activeFinalizedStayInv =
          targetInv ||
          invoicesList.find(
            (inv) =>
              inv &&
              (inv.hotelId || 'hotel-1') === hotelId &&
              isActiveInvoice(inv) &&
              !inv.isSeparateInvoice &&
              (inv.isFinalInvoice === true || inv.invoiceStatus === 'Finalized') &&
              (stayKeySet.has(String(inv.bookingId || '')) || stayKeySet.has(String(inv.checkInId || '')))
          ) ||
          null;

        if (activeFinalizedStayInv && !targetInv && !payload.allowFinalizedReceivableCollection) {
          return {
            abortPersist: true,
            result: {
              status: 409,
              body: {
                success: false,
                error: `Invoice ${activeFinalizedStayInv.invoiceNumber || activeFinalizedStayInv.id} is already Finalized. Use Post-Checkout Revision or Invoice Settlement for balance collection.`,
              },
            },
          };
        }

        // Invoice receivable settlement validation (prevents duplicate over-collection)
        let updatedInv: AnyRec | null = null;
        const overflowToStay = payload.overflowToStay === true && Boolean(targetInv);
        let invoiceEntries = validEntries;
        let stayEntries: typeof validEntries = [];
        if (targetInv) {
          if (!isActiveInvoice(targetInv)) {
            return {
              abortPersist: true,
              result: {
                status: 400,
                body: { success: false, error: `Cannot record payment against ${targetInv.invoiceStatus || 'inactive'} invoice.` },
              },
            };
          }
          const totals = resolveConsistentInvoiceTotals(targetInv);
          const remaining = totals.balance;
          if (overflowToStay) {
            // The stay grew after this bill was made (extra nights, late check-out, food). Fill the bill's
            // balance first; whatever is left is kept on the stay and goes into the final bill at checkout.
            let leftPaise = Math.max(0, toPaise(remaining));
            invoiceEntries = [];
            stayEntries = [];
            for (const e of validEntries) {
              const ePaise = toPaise(e.amount);
              const toInvPaise = Math.min(ePaise, leftPaise);
              leftPaise -= toInvPaise;
              if (toInvPaise > 0) invoiceEntries.push({ ...e, amount: fromPaise(toInvPaise) });
              const restPaise = ePaise - toInvPaise;
              if (restPaise > 0) {
                stayEntries.push({
                  ...e,
                  id: toInvPaise > 0 ? `${e.id}-STAY` : e.id,
                  amount: fromPaise(restPaise),
                  notes: `Paid towards charges added after bill ${targetInv.invoiceNumber || targetInv.id}`,
                });
              }
            }
            if (stayEntries.length > 0 && !dbBooking && !dbCheckin) {
              return {
                abortPersist: true,
                result: {
                  status: 400,
                  body: { success: false, error: `Only ₹${remaining} is left on this bill and no stay was found to keep the rest.` },
                },
              };
            }
          } else if (remaining <= 0.01) {
            return {
              abortPersist: true,
              result: { status: 409, body: { success: false, duplicate: true, error: 'Duplicate payment prevented: Invoice is already settled in full.' } },
            };
          }
          if (!overflowToStay && totalNew > remaining + 0.01) {
            return {
              abortPersist: true,
              result: {
                status: 400,
                body: { success: false, error: `Payment amount (₹${totalNew}) exceeds remaining receivable (₹${remaining}).` },
              },
            };
          }
          const existingHist: AnyRec[] = Array.isArray(targetInv.paymentHistory) ? [...targetInv.paymentHistory] : [];
          if (existingHist.length === 0 && totals.receipts > 0) {
            existingHist.push({
              id: `PH-INIT-${targetInv.id}`,
              amount: totals.receipts,
              paymentMethod: targetInv.paymentMethod || 'Cash',
              date: String(targetInv.dateCreated || todayIst).slice(0, 10),
              notes: 'Initial / Advance Payment',
            });
          }
          const existingHistIds = new Set(existingHist.map((h) => String(h?.id || '')).filter(Boolean));
          const totalToInv = fromPaise(invoiceEntries.reduce((sum, e) => sum + toPaise(e.amount), 0));
          for (const e of invoiceEntries) {
            if (existingHistIds.has(e.id)) continue;
            existingHist.push({
              id: e.id,
              amount: e.amount,
              paymentMethod: e.method,
              date: e.date,
              referenceNo: e.reference,
              recordedBy,
              notes: e.notes || (totalToInv + totals.receipts >= totals.grandTotal - 0.01 ? 'Final Invoice Settlement' : 'Partial Invoice Payment'),
            });
          }
          const nextPaid = r2(totals.receipts + totalToInv);
          const nextBal = Math.max(0, r2(totals.grandTotal - nextPaid));
          const isPaidNow = nextBal <= 0.01;
          if (invoiceEntries.length > 0) updatedInv = stampEntityVersion(
            {
              ...targetInv,
              paidAmount: nextPaid,
              amountPaid: nextPaid,
              pendingAmount: nextBal,
              outstandingAmount: nextBal,
              isPaid: isPaidNow,
              paymentStatus: isPaidNow ? 'Paid' : 'Partially Paid',
              paymentMethod: invoiceEntries.length > 1 ? invoiceEntries.map((e) => `${e.method} ₹${e.amount}`).join(' + ') : invoiceEntries[0]?.method,
              paymentHistory: existingHist,
            },
            targetInv,
            ctx.nowIso,
            caller.username || 'Staff'
          );
          if (updatedInv) stateData.invoices = invoicesList.map((i) => (i && i.id === targetInv.id ? updatedInv! : i));
        }
        const allEntries = targetInv ? [...invoiceEntries, ...stayEntries] : validEntries;
        const stayEntryIds = new Set(stayEntries.map((e) => e.id));

        const timeLabel = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
        const newPaymentItems = allEntries.map((e, idx) => ({
          id: e.id,
          bookingId: dbBooking?.id || stayKey,
          amount: e.amount,
          paymentMethod: e.method,
          paymentType: e.paymentType,
          transactionId: e.reference || `TXN-${Date.now()}-${idx}`,
          referenceId: e.reference,
          date: e.date,
          dateTime: e.date,
          time: timeLabel,
          recordedBy: caller.username || 'Reception Desk',
          notes: e.notes || `${e.paymentType} (${e.method})`,
        }));

        let updatedBooking: AnyRec | null = null;
        if (dbBooking) {
          const prevPays: AnyRec[] = Array.isArray(dbBooking.payments) ? dbBooking.payments : [];
          const prevIds = new Set(prevPays.map((p) => String(p?.id || '')).filter(Boolean));
          const addedPays = newPaymentItems.filter((np) => !prevIds.has(np.id));
          const mergedPays = [...addedPays, ...prevPays];
          const prevPaidSum = Number(dbBooking.amountPaid ?? dbBooking.advanceAmount ?? 0);
          const nextPaid = r2(prevPaidSum + addedPays.reduce((s, p) => s + p.amount, 0));
          const grandRef = r2(Number(dbBooking.totalPayable ?? dbBooking.totalAmount ?? updatedInv?.totalAmount ?? 0));
          const nextDue = grandRef > 0 ? Math.max(0, r2(grandRef - nextPaid)) : Math.max(0, r2(Number(dbBooking.dueAmount || 0) - totalNew));
          const completeCheckout = Boolean(payload.completeCheckout);
          updatedBooking = stampEntityVersion(
            {
              ...dbBooking,
              amountPaid: nextPaid,
              dueAmount: nextDue,
              paymentStatus: nextDue <= 0.01 ? 'Fully Paid' : 'Partially Paid',
              payments: mergedPays,
              status: completeCheckout ? 'Checked Out' : dbBooking.status,
              isCheckedOut: completeCheckout ? true : dbBooking.isCheckedOut,
            },
            dbBooking,
            ctx.nowIso,
            caller.username || 'Staff'
          );
          stateData.bookings = bookingsList.map((b) => (b && b.id === dbBooking.id ? updatedBooking! : b));
        }

        let updatedCheckin: AnyRec | null = null;
        if (dbCheckin) {
          const prevCiPays: AnyRec[] = Array.isArray(dbCheckin.payments) ? dbCheckin.payments : [];
          const prevIds = new Set(prevCiPays.map((p) => String(p?.id || '')).filter(Boolean));
          const addedPays = newPaymentItems.filter((np) => !prevIds.has(np.id));
          const mergedPays = [...prevCiPays, ...addedPays];
          const activePays = mergedPays.filter((p) => p && Number(p.amount) !== 0 && !String(p.notes || '').toLowerCase().includes('marked as due'));
          const cashSum = r2(activePays.filter((p) => String(p.paymentMethod || '').toLowerCase().includes('cash')).reduce((s, p) => s + Number(p.amount || 0), 0));
          const onlineSum = r2(activePays.filter((p) => !String(p.paymentMethod || '').toLowerCase().includes('cash')).reduce((s, p) => s + Number(p.amount || 0), 0));
          const advSum = r2(activePays.filter((p) => p.paymentType === 'Advance Deposit').reduce((s, p) => s + Number(p.amount || 0), 0));
          const totalCollectedStay = r2(cashSum + onlineSum);
          const ciTotal = r2(Number(dbCheckin.totalAmount ?? updatedBooking?.totalPayable ?? 0));
          const ciPending = ciTotal > 0 ? Math.max(0, r2(ciTotal - totalCollectedStay)) : 0;

          updatedCheckin = stampEntityVersion(
            {
              ...dbCheckin,
              payments: mergedPays,
              advanceAmount: advSum > 0 ? advSum : dbCheckin.advanceAmount,
              cashAmountPaid: cashSum,
              onlineAmountPaid: onlineSum,
              pendingAmount: ciPending,
            },
            dbCheckin,
            ctx.nowIso,
            caller.username || 'Staff'
          );
          stateData.checkins = checkinsList.map((c) => (c && c.id === dbCheckin.id ? updatedCheckin! : c));
        }

        // Persist canonical Voucher(s) & `payment_ledger` entries
        const partyGuest = String(dbBooking?.customerName || dbBooking?.guestName || dbCheckin?.guestName || targetInv?.guestName || 'Guest');
        const newVouchers = allEntries.map((entry, idx) => {
          const toInvoice = Boolean(targetInv) && !stayEntryIds.has(entry.id);
          return {
          id: `VCH-${entry.id}`,
          hotelId,
          voucherNumber: `RV-${String(Date.now() + idx).slice(-5)}`,
          voucherType: 'Receipt',
          date: entry.date,
          amount: entry.amount,
          paymentMode: entry.method,
          partyName: `${partyGuest}${dbBooking?.bookingNo ? ` (Booking ${dbBooking.bookingNo})` : ''}`,
          category: toInvoice ? 'Invoice Receivable Settlement' : 'Room & Folio Settlement',
          referenceNumber: entry.reference || entry.id,
          description: entry.notes || `Payment received via ${entry.method}`,
          createdBy: caller.username || 'Reception Desk',
          sourceType: toInvoice ? 'invoice_payment' : 'booking_payment',
          sourceId: toInvoice ? targetInv!.id : stayKey,
        };
        });
        const existingVchIds = new Set(vouchersList.map((v) => String(v?.id || '')).filter(Boolean));
        const addedVouchers = newVouchers.filter((v) => !existingVchIds.has(v.id));
        stateData.vouchers = [
          ...addedVouchers,
          ...vouchersList,
        ];

        const invLedgerEntries = targetInv ? invoiceEntries : validEntries;
        const ledgerDocs = [
          ...(invLedgerEntries.length > 0
            ? buildLedgerDocsFromStayPayments({
                hotelId,
                stayKey,
                bookingId: dbBooking?.id,
                checkinId: dbCheckin?.id,
                invoiceId: updatedInv?.id,
                invoiceNumber: updatedInv?.invoiceNumber,
                defaultEntryType: updatedInv ? 'invoice_payment' : 'settlement',
                recordedBy,
                nowIso: ctx.nowIso,
                payments: invLedgerEntries,
              })
            : []),
          ...(stayEntries.length > 0
            ? buildLedgerDocsFromStayPayments({
                hotelId,
                stayKey,
                bookingId: dbBooking?.id,
                checkinId: dbCheckin?.id,
                defaultEntryType: 'settlement',
                recordedBy,
                nowIso: ctx.nowIso,
                payments: stayEntries,
              })
            : []),
        ];
        await upsertPaymentLedgerEntries(deps.db, ledgerDocs);

        const modeSummary = validEntries.map((e) => `${e.method} ₹${e.amount}`).join(' + ');
        const auditEntry = {
          id: deps.generateAuditId('AUD-PAY'),
          hotelId,
          timestamp: ctx.nowIso,
          dateTime: ctx.nowIso,
          action: updatedInv ? 'Invoice Payment Recorded' : 'Bill Payment Recorded',
          performedBy: recordedBy,
          details: `Recorded payment ₹${totalNew.toLocaleString('en-IN')} via ${modeSummary} for ${partyGuest}${
            updatedInv ? ` (Invoice ${updatedInv.invoiceNumber})` : ''
          }${
            stayEntries.length > 0
              ? `. ₹${fromPaise(stayEntries.reduce((sum, e) => sum + toPaise(e.amount), 0)).toLocaleString('en-IN')} kept on the stay for charges added after bill ${targetInv?.invoiceNumber || targetInv?.id}`
              : ''
          }.`,
        };
        stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

        return {
          result: {
            status: 200,
            body: {
              success: true,
              mergeMode: 'upsert',
              stateRevision: ctx.revision,
              recordedTotal: totalNew,
              entries: newPaymentItems,
              ledgerEntries: ledgerDocs,
              booking: updatedBooking,
              checkin: updatedCheckin,
              invoice: updatedInv,
              bookings: updatedBooking ? [updatedBooking] : [],
              checkins: updatedCheckin ? [updatedCheckin] : [],
              invoices: updatedInv ? [updatedInv] : [],
              vouchers: addedVouchers,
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
 * Authoritative Explicit Guest Refund Recording (`POST /api/payments/refund`).
 * Separate from Invoice Credit Notes (`CN/...`) — records real outflow to guest in
 * `payment_ledger` (`direction: 'out'`), stay payments, refund vouchers, & audit log.
 */
