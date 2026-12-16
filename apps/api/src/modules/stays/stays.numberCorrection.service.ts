// Admin-only correction of recently issued invoice / GRC numbers.
//
// Use case: a hotel moving from its old software sets its own series (e.g. invoice "26-27/0337",
// GRC "HRR/530/26") and a few records were numbered under the previous series on the first day.
// Finalized invoices are otherwise immutable (state sync guard), so this endpoint is the only,
// audited way to correct their number. It never touches amounts, tax or payments.
import { commitAuthoritativeStateMutation } from '../../db/statePersistence';
import { AnyRec, OpHttpResult, ServerCallerCtx, StayOperationDeps } from './stays.repository';

const MAX_AGE_DAYS = 3;
const ADMIN_ROLES = new Set(['SuperAdmin', 'Admin', 'Owner']);
const NUMBER_RE = /^[A-Za-z0-9][A-Za-z0-9/_-]{0,15}$/; // GST Rule 46: max 16 characters

export interface NumberCorrectionPayload {
  invoices?: Array<{ invoiceId: string; newNumber: string }>;
  grcs?: Array<{ checkinId: string; newGrc: string }>;
  reason?: string;
}

function ageDays(iso: string | undefined, nowMs: number): number {
  const t = Date.parse(String(iso || ''));
  return Number.isFinite(t) ? (nowMs - t) / 86400000 : Number.POSITIVE_INFINITY;
}

function seqOf(num: string): number {
  const m = String(num).match(/(\d+)(?:\/\d{2})?$/);
  return m ? Number(m[1]) : 0;
}

export async function executeNumberCorrection(
  deps: StayOperationDeps,
  params: { hotelId: string; caller: ServerCallerCtx; payload: NumberCorrectionPayload; nowMs?: number }
): Promise<OpHttpResult> {
  const { hotelId, caller } = params;
  const nowMs = params.nowMs ?? Date.now();
  if (!ADMIN_ROLES.has(String(caller.role || ''))) {
    return { status: 403, body: { success: false, error: 'Only Admin / Owner / SuperAdmin can correct numbers.' } };
  }
  const invReqs = Array.isArray(params.payload?.invoices) ? params.payload.invoices : [];
  const grcReqs = Array.isArray(params.payload?.grcs) ? params.payload.grcs : [];
  const reason = String(params.payload?.reason || '').trim();
  if (!invReqs.length && !grcReqs.length) {
    return { status: 400, body: { success: false, error: 'Nothing to correct.' } };
  }
  if (reason.length < 5) {
    return { status: 400, body: { success: false, error: 'A reason (at least 5 characters) is required.' } };
  }
  for (const r of [...invReqs.map((i) => i.newNumber), ...grcReqs.map((g) => g.newGrc)]) {
    if (!NUMBER_RE.test(String(r || '').trim())) {
      return { status: 400, body: { success: false, error: `Invalid number "${r}".` } };
    }
  }

  const registryOps: Array<() => Promise<unknown>> = [];

  const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
    db: deps.db,
    rawDb: deps.rawDb,
    mongoClient: deps.mongoClient,
    isSandbox: deps.isSandbox,
    withLock: deps.withLock,
    changedKeys: new Set(['invoices', 'bookings', 'checkins', 'auditLogs']),
    syncMemState: deps.syncMemState,
    syncDomains: deps.syncDomains,
    mutate: async (stateData, ctx) => {
      const fail = (status: number, error: string) => ({
        result: { status, body: { success: false, error } },
        abortPersist: true,
      });
      const invoices: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
      const checkins: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
      const bookings: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
      const mine = (r: AnyRec) => r && String(r.hotelId || 'hotel-1') === hotelId;

      const usedInv = new Set(invoices.filter(mine).map((i) => String(i.invoiceNumber || '').toUpperCase()));
      const usedGrc = new Set(
        [...checkins, ...bookings].filter(mine).map((r) => String(r.grcNumber || '').toUpperCase()).filter(Boolean)
      );
      const changes: string[] = [];

      // Release every old number first, so a swap inside the same request is allowed.
      const invTargets = invReqs.map((r) => ({ r, inv: invoices.find((i) => mine(i) && String(i.id) === String(r.invoiceId)) }));
      for (const { r, inv } of invTargets) {
        if (!inv) return fail(404, `Invoice ${r.invoiceId} not found.`);
        if (inv.isSuperseded || String(inv.invoiceStatus || '') === 'Superseded') {
          return fail(409, `Invoice ${inv.invoiceNumber} is superseded and cannot be renumbered.`);
        }
        if (String(inv.invoiceType || '').toLowerCase() === 'credit note') {
          return fail(409, `Credit note ${inv.invoiceNumber} cannot be renumbered.`);
        }
        const created = inv.createdAt || inv.dateCreated || inv.updatedAt;
        if (ageDays(created, nowMs) > MAX_AGE_DAYS) {
          return fail(409, `Invoice ${inv.invoiceNumber} is older than ${MAX_AGE_DAYS} days; use Re-Issue instead.`);
        }
        usedInv.delete(String(inv.invoiceNumber || '').toUpperCase());
      }
      const grcTargets = grcReqs.map((r) => ({ r, ci: checkins.find((c) => mine(c) && String(c.id) === String(r.checkinId)) }));
      for (const { r, ci } of grcTargets) {
        if (!ci) return fail(404, `Check-in ${r.checkinId} not found.`);
        const when = ci.checkedInAt || ci.createdAt || ci.updatedAt || ci.checkInDate;
        if (ageDays(when, nowMs) > MAX_AGE_DAYS) {
          return fail(409, `GRC ${ci.grcNumber} is older than ${MAX_AGE_DAYS} days and cannot be renumbered.`);
        }
        usedGrc.delete(String(ci.grcNumber || '').toUpperCase());
      }

      for (const { r, inv } of invTargets) {
        const next = String(r.newNumber).trim();
        if (usedInv.has(next.toUpperCase())) return fail(409, `Invoice number ${next} is already used.`);
        usedInv.add(next.toUpperCase());
        const old = String(inv!.invoiceNumber || '');
        if (old === next) continue;
        const invIdx = invoices.indexOf(inv!);
        invoices[invIdx] = {
          ...inv!,
          invoiceNumber: next,
          sequence: seqOf(next) || inv!.sequence,
          previousInvoiceNumber: old,
          numberCorrectedAt: ctx.nowIso,
          numberCorrectedBy: caller.username || caller.role || 'Admin',
          updatedAt: ctx.nowIso,
        };
        changes.push(`Invoice ${old} → ${next}`);
        const invId = String(inv!.id);
        const series = String(inv!.invoiceSeries || (inv!.isWithoutGst ? 'NON_GST' : 'GST'));
        const prefix = next.includes('/') ? next.slice(0, next.lastIndexOf('/')) : next.replace(/\d+$/, '').replace(/[-/]$/, '');
        const fy = String(inv!.financialYear || '');
        registryOps.push(() =>
          deps.db.collection('invoice_registry').deleteOne({ hotelId, invoiceNumberUpper: old.toUpperCase(), invoiceId: invId })
        );
        registryOps.push(() =>
          deps.db.collection('invoice_registry').updateOne(
            { hotelId, invoiceNumberUpper: next.toUpperCase() },
            {
              $setOnInsert: {
                hotelId,
                invoiceNumber: next,
                invoiceNumberUpper: next.toUpperCase(),
                series,
                prefix,
                sequence: seqOf(next),
                financialYear: fy,
                invoiceId: invId,
                bookingId: inv!.bookingId || null,
                status: 'Finalized',
                allocatedBy: `${caller.username || caller.role || 'Admin'} (number correction)`,
                createdAt: ctx.nowIso,
              },
            },
            { upsert: true }
          )
        );
      }

      for (const { r, ci } of grcTargets) {
        const next = String(r.newGrc).trim();
        if (usedGrc.has(next.toUpperCase())) return fail(409, `GRC ${next} is already used.`);
        usedGrc.add(next.toUpperCase());
        const old = String(ci!.grcNumber || '');
        if (old === next) continue;
        checkins[checkins.indexOf(ci!)] = { ...ci!, grcNumber: next, previousGrcNumber: old, updatedAt: ctx.nowIso };
        bookings.forEach((b, bi) => {
          if (mine(b) && String(b.grcNumber || '') === old && (String(b.id) === String(ci!.bookingId) || !ci!.bookingId)) {
            bookings[bi] = { ...b, grcNumber: next, updatedAt: ctx.nowIso };
          }
        });
        changes.push(`GRC ${old} → ${next}`);
        const ciId = String(ci!.id);
        const yr = (next.match(/\/(\d{2})$/) || [])[1] || '';
        registryOps.push(() => deps.db.collection('grc_registry').deleteOne({ hotelId, grcNumberUpper: old.toUpperCase() }));
        registryOps.push(() =>
          deps.db.collection('grc_registry').updateOne(
            { hotelId, grcNumberUpper: next.toUpperCase() },
            {
              $setOnInsert: {
                hotelId,
                grcNumber: next,
                grcNumberUpper: next.toUpperCase(),
                sequence: seqOf(next),
                yr2: yr,
                checkinId: ciId,
                bookingId: ci!.bookingId || null,
                createdAt: ctx.nowIso,
              },
            },
            { upsert: true }
          )
        );
      }

      const summary = `${changes.join('; ')}. Reason: ${reason}`;
      stateData.auditLogs = [
        {
          id: deps.generateAuditId('AUD-NUM'),
          hotelId,
          timestamp: ctx.nowIso,
          dateTime: ctx.nowIso,
          action: 'Invoice / GRC Number Corrected',
          performedBy: `${caller.username || caller.role || 'Admin'} (${caller.role || 'Admin'})`,
          details: summary,
        },
        ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : []),
      ];
      return { result: { status: 200, body: { success: true, changes, stateRevision: ctx.revision } } };
    },
  });

  if (committed.result.status === 200) {
    for (const op of registryOps) {
      try {
        await op();
      } catch (e) {
        console.warn('[NumberCorrection] registry update warning:', e);
      }
    }
  }
  return committed.result;
}
