import type { Db } from "mongodb";
import { deduplicateInvoicesByBooking } from "@directstay/shared/billing/invoiceConditions";
import { invoiceKeptOnStayDelete, isIssuedNumberedInvoice } from "@directstay/shared/billing/stayBilling";
import {
  InvoiceNumberSeries,
  normalizeInvoiceNumberingSettings,
  resolveDynamicFinancialYear,
  classifyExistingInvoiceSeries,
} from "@directstay/shared/billing/invoiceNumbering";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export async function normalizeSyncedCheckinsAndInvoices(params: {
  db: Db;
  data: Record<string, any>;
  prevData: Record<string, any>;
  mergedStateData: Record<string, any>;
  caller: any;
  callerHotelId: string;
  explicitDeletedInvSet: Set<string>;
  explicitDeletedBkgSet: Set<string>;
  isSuperAdminCaller: boolean;
  legacyCtx: LegacyRouteContext;
}): Promise<void> {
  const {
    db,
    data,
    prevData,
    mergedStateData,
    caller,
    callerHotelId,
    explicitDeletedInvSet,
    explicitDeletedBkgSet,
    isSuperAdminCaller,
    legacyCtx,
  } = params;
  const {
    allocateAtomicGrcFromDb,
    allocateAtomicInvoiceNumberFromDb,
    ensureGrcRegistryIndex,
    ensureInvoiceRegistryIndex,
    parseGrcSeqNumber,
    resolveFinancialYearParts,
  } = legacyCtx;

        // Server-side GRC Number Uniqueness Guard (atomic, backed by MongoDB grc_counters + unique grc_registry)
        if (Array.isArray(data.checkins) && Array.isArray(mergedStateData.checkins)) {
          const prevCheckinIds = new Set(
            (Array.isArray(prevData.checkins) ? prevData.checkins : []).map((c: any) => String(c?.id || ""))
          );
          const usedGrcByHotel = new Map<string, Set<string>>();
          const maxSeqByHotel = new Map<string, number>();

          for (const rec of [
            ...(Array.isArray(prevData.checkins) ? prevData.checkins : []),
            ...(Array.isArray(prevData.bookings) ? prevData.bookings : []),
          ]) {
            if (!rec) continue;
            const hId = String(rec.hotelId || "hotel-1");
            const grc = String(rec.grcNumber || "").trim();
            if (!usedGrcByHotel.has(hId)) usedGrcByHotel.set(hId, new Set());
            if (grc) {
              usedGrcByHotel.get(hId)!.add(grc.toUpperCase());
              const seq = parseGrcSeqNumber(grc);
              if (seq > (maxSeqByHotel.get(hId) || 0)) maxSeqByHotel.set(hId, seq);
            }
          }

          const hotelsArr: any[] = Array.isArray(mergedStateData.hotels) ? mergedStateData.hotels : [];
          const normalizedCheckins: any[] = [];
          for (const c of mergedStateData.checkins) {
            if (!c || prevCheckinIds.has(String(c.id || ""))) {
              normalizedCheckins.push(c);
              continue;
            }
            const hId = String(c.hotelId || callerHotelId || "hotel-1");
            const usedSet = usedGrcByHotel.get(hId) || new Set<string>();
            usedGrcByHotel.set(hId, usedSet);
            const rawGrc = String(c.grcNumber || "").trim();
            const hotelObj = hotelsArr.find((h: any) => h && h.id === hId);
            const prefix = String(hotelObj?.grcPrefix || "GRC").replace(/[-/\s]+$/, "") || "GRC";
            const fyParts = resolveFinancialYearParts(new Date());
            const yr2 = fyParts.fyShortYear;

            if (!rawGrc || usedSet.has(rawGrc.toUpperCase())) {
              const allocated = await allocateAtomicGrcFromDb(db, {
                hotelId: hId,
                prefix,
                financialYear: fyParts.fyLabel,
                yr2,
                existingMaxSeq: maxSeqByHotel.get(hId) || 0,
                minSeq: Number(hotelObj?.nextGrcSequence || 1),
                checkinId: String(c.id || "") || null,
                bookingId: String(c.bookingId || c.id || "") || null,
                existingUsedSet: usedSet,
              });
              usedSet.add(allocated.grcNumber.toUpperCase());
              if (allocated.sequence > (maxSeqByHotel.get(hId) || 0)) {
                maxSeqByHotel.set(hId, allocated.sequence);
              }
              normalizedCheckins.push({ ...c, grcNumber: allocated.grcNumber });
            } else {
              // Valid non-colliding GRC (e.g. pre-allocated via /api/grc/allocate) — ensure counter & registry track it
              const upper = rawGrc.toUpperCase();
              usedSet.add(upper);
              const seq = parseGrcSeqNumber(rawGrc);
              if (seq > (maxSeqByHotel.get(hId) || 0)) maxSeqByHotel.set(hId, seq);
              try {
                await ensureGrcRegistryIndex(db);
                await db.collection("grc_registry").updateOne(
                  { hotelId: hId, grcNumberUpper: upper },
                  {
                    $setOnInsert: {
                      hotelId: hId,
                      grcNumber: rawGrc,
                      grcNumberUpper: upper,
                      financialYear: fyParts.fyLabel,
                      sequence: seq,
                      checkinId: String(c.id || "") || null,
                      bookingId: String(c.bookingId || c.id || "") || null,
                      createdAt: new Date().toISOString(),
                    },
                  },
                  { upsert: true }
                );
                if (seq > 0) {
                  const counterId = `${hId}:GRC:${fyParts.fyLabel}`;
                  await db.collection("grc_counters").updateOne(
                    { _id: counterId as any },
                    { $max: { seq } },
                    { upsert: true }
                  );
                }
              } catch {
                // Non-fatal registry sync fallback
              }
              normalizedCheckins.push(c);
            }
          }
          mergedStateData.checkins = normalizedCheckins;
        }

        // Enforce authoritative service catalog pricing, complimentary ₹0 rule, and stable sourceId deduplication on checkins
        if (Array.isArray(mergedStateData.checkins)) {
          const allWaterAndServices: any[] = Array.isArray(mergedStateData.waterBottles)
            ? mergedStateData.waterBottles
            : [];
          const catalogPriceMap = new Map<
            string,
            { name: string; amount: number; hotelId: string }
          >();
          for (const item of allWaterAndServices) {
            if (item && item.recordType === "service_catalog" && item.id) {
              const amt = Number(item.configuredAmount ?? item.chargeAmount ?? 0);
              if (Number.isFinite(amt) && amt >= 0) {
                catalogPriceMap.set(String(item.id), {
                  name: String(item.serviceName || "Room Service"),
                  amount: amt,
                  hotelId: String(item.hotelId || "hotel-1"),
                });
              }
            }
          }

          // Records that this normalisation does not change keep their object identity (and the array keeps its
          // identity when no record changes), so the state store can skip them instead of re-serialising and
          // re-writing every check-in of every hotel on each sync. The stored content is exactly the same as before.
          let anyCheckinChanged = false;
          const normalizedAllCheckins = mergedStateData.checkins.map((c: any) => {
            if (!c) return c;
            const seenReqIds = new Set<string>();
            const seenAllocIds = new Set<string>();
            const sanitizedAllocations: any[] = [];
            const complimentaryIds = new Set<string>();
            const chargeableMap = new Map<
              string,
              { amount: number; description: string; dateTime: string }
            >();
            let allocChanged = false;
            let extrasChanged = !Array.isArray(c.extraCharges);

            if (Array.isArray(c.allocatedServices)) {
              for (const srv of c.allocatedServices) {
                if (!srv || !srv.id) {
                  allocChanged = true;
                  continue;
                }
                const allocId = String(srv.id);
                const reqId = srv.requestId ? String(srv.requestId) : allocId;
                if (seenAllocIds.has(allocId) || seenReqIds.has(reqId)) {
                  allocChanged = true;
                  continue;
                }
                seenAllocIds.add(allocId);
                seenReqIds.add(reqId);

                const catalogEntry = catalogPriceMap.get(String(srv.serviceId || ""));
                const authoritativeAmt = catalogEntry
                  ? catalogEntry.amount
                  : Math.max(0, Number(srv.configuredAmount) || 0);
                const authoritativeName = catalogEntry
                  ? catalogEntry.name
                  : String(srv.serviceName || "Service");
                const isChargeable = Boolean(srv.isChargeable);
                const chargedAmount = isChargeable ? authoritativeAmt : 0;

                const nextSrv = withPatch(srv, {
                  serviceName: authoritativeName,
                  configuredAmount: authoritativeAmt,
                  chargedAmount,
                  isChargeable,
                });
                if (nextSrv !== srv) allocChanged = true;
                sanitizedAllocations.push(nextSrv);

                if (isChargeable) {
                  chargeableMap.set(allocId, {
                    amount: authoritativeAmt,
                    description: authoritativeName,
                    dateTime: srv.dateTime || new Date().toISOString(),
                  });
                } else {
                  complimentaryIds.add(allocId);
                }
              }
            }

            const rawExtras: any[] = Array.isArray(c.extraCharges) ? c.extraCharges : [];
            const seenExtraIds = new Set<string>();
            const seenSourceKeys = new Set<string>();
            const sanitizedExtras: any[] = [];

            for (const ec of rawExtras) {
              if (!ec || !ec.id) {
                extrasChanged = true;
                continue;
              }
              const ecId = String(ec.id);
              if (complimentaryIds.has(ecId)) {
                extrasChanged = true;
                continue; // Never allow a complimentary service into extraCharges
              }
              if (seenExtraIds.has(ecId)) {
                extrasChanged = true;
                continue; // Prevent duplicate extra charges by id
              }
              if (ec.sourceType && ec.sourceId) {
                const sourceKey = `${ec.sourceType}:${ec.sourceId}`;
                if (seenSourceKeys.has(sourceKey)) {
                  extrasChanged = true;
                  continue; // Prevent duplicate extra charges by (sourceType, sourceId)
                }
                seenSourceKeys.add(sourceKey);
              }
              seenExtraIds.add(ecId);
              if (chargeableMap.has(ecId)) {
                const auth = chargeableMap.get(ecId)!;
                const nextEc = withPatch(ec, {
                  amount: auth.amount,
                  description: ec.description || auth.description,
                });
                if (nextEc !== ec) extrasChanged = true;
                sanitizedExtras.push(nextEc);
              } else {
                sanitizedExtras.push(ec);
              }
            }

            // Nothing to correct: the spread below would only rebuild the same content ({...c} with the same
            // allocatedServices and extraCharges), so keep the stored record itself.
            if (!allocChanged && !extrasChanged) return c;
            anyCheckinChanged = true;
            return {
              ...c,
              allocatedServices: Array.isArray(c.allocatedServices)
                ? sanitizedAllocations
                : c.allocatedServices,
              extraCharges: sanitizedExtras,
            };
          });
          if (anyCheckinChanged) mergedStateData.checkins = normalizedAllCheckins;
        }

        // Enforce STRICT finalized invoice immutability + GST immutability on existing invoices + preserve separate invoices
        if (Array.isArray(mergedStateData.invoices)) {
          const isFinalizedInvRecord = (i: any): boolean =>
            Boolean(i && (i.isFinalInvoice === true || i.invoiceStatus === "Finalized"));

          const prevInvoicesById = new Map<string, any>();
          if (Array.isArray(prevData.invoices)) {
            for (const pInv of prevData.invoices) {
              if (pInv && pInv.id) {
                prevInvoicesById.set(String(pInv.id), pInv);
              }
            }
          }

          // A guest / booking deleted by an authorized Admin/Owner/SuperAdmin of their own hotel.
          const deletedWithItsStay = (prevInv: any): boolean => {
            const belongsToCaller =
              isSuperAdminCaller || !callerHotelId || !prevInv?.hotelId || prevInv.hotelId === callerHotelId;
            return Boolean(
              belongsToCaller &&
                (explicitDeletedInvSet.has(String(prevInv?.id || "")) ||
                  (prevInv?.bookingId && explicitDeletedBkgSet.has(String(prevInv.bookingId))) ||
                  (prevInv?.checkInId && explicitDeletedBkgSet.has(String(prevInv.checkInId))) ||
                  (prevInv?.checkinId && explicitDeletedBkgSet.has(String(prevInv.checkinId))))
            );
          };
          // An issued invoice number is part of the GST series: deleting the guest cancels the bill, it never
          // removes it, so the series has no gaps.
          const keptOnDeleteMeta = {
            at: new Date().toISOString(),
            by: String(caller?.username || caller?.rawRole || caller?.role || "").trim() || undefined,
          };

          const dedupedInvs = deduplicateInvoicesByBooking(mergedStateData.invoices).map((inv: any) => {
            if (!inv) return inv;
            const prevInv = inv.id ? prevInvoicesById.get(String(inv.id)) : undefined;

            if (prevInv && isIssuedNumberedInvoice(prevInv) && deletedWithItsStay(prevInv)) {
              return invoiceKeptOnStayDelete(prevInv, keptOnDeleteMeta) || prevInv;
            }

            // HARD IMMUTABILITY GUARD (BUG-P2-06):
            // Once an invoice is Finalized (isFinalInvoice === true or invoiceStatus === 'Finalized'),
            // its amounts, GST, discount, charges, and paymentHistory MUST NEVER be silently modified.
            // Only an explicit superseding audit link (preserving ALL original financial fields) is permitted.
            if (prevInv && isFinalizedInvRecord(prevInv)) {
              if (
                inv.isSuperseded === true &&
                inv.supersededByInvoiceId &&
                inv.supersededByInvoiceNumber &&
                !prevInv.isSuperseded
              ) {
                return {
                  ...prevInv,
                  isSuperseded: true,
                  invoiceStatus: "Superseded",
                  supersededByInvoiceId: inv.supersededByInvoiceId,
                  supersededByInvoiceNumber: inv.supersededByInvoiceNumber,
                  supersededAt: inv.supersededAt || new Date().toISOString(),
                };
              }
              return prevInv;
            }

            // Auditable Credit Note / Reversal records (e.g. Undo Check-Out of a Finalized invoice):
            // Persist as immutable finalized Credit Note without applying positive GST billing formulas.
            const isCreditNoteRec =
              inv.isCreditNote === true ||
              String(inv.invoiceType || "").toLowerCase().trim() === "credit note";
            if (isCreditNoteRec) {
              const cnFinal = Number(inv.finalAmount ?? inv.totalAmount ?? 0);
              const cnTax = Number(inv.taxAmount ?? inv.gst ?? 0);
              const cnCgst = Number(inv.cgst ?? parseFloat((cnTax / 2).toFixed(2)));
              const cnSgst = Number(inv.sgst ?? parseFloat((cnTax - cnCgst).toFixed(2)));
              return {
                ...inv,
                isCreditNote: true,
                invoiceType: "Credit Note",
                isSeparateInvoice: true,
                isFinalInvoice: true,
                invoiceStatus: "Finalized",
                gst: cnTax,
                taxAmount: cnTax,
                cgst: cnCgst,
                sgst: cnSgst,
                finalAmount: cnFinal,
                totalAmount: cnFinal,
                advancePaid: 0,
                paidAmount: 0,
                amountPaid: 0,
                pendingAmount: 0,
                outstandingAmount: 0,
                isPaid: true,
                paymentStatus: inv.paymentStatus || "Refunded",
              };
            }

            const isV2 = inv.billEngine === "v2";
            const rawOther = Math.max(0, Number(inv.otherCharges || 0));
            const rawFine = Math.max(0, Number(inv.fineCharges || 0));
            // In billEngine === 'v2' (stayBilling.ts), otherCharges already includes fineCharges — NEVER double-count.
            const nonDuplicateOtherAndFine = isV2 ? rawOther : rawOther + rawFine;

            const sub = Math.max(
              0,
              Number(
                inv.subtotal !== undefined && Number.isFinite(Number(inv.subtotal))
                  ? Number(inv.subtotal)
                  : Number(inv.roomCharges || 0) +
                    Number(inv.extraBedCharges || 0) +
                    Number(inv.extraPersonCharges || 0) +
                    Number(inv.earlyCheckInCharges || 0) +
                    Number(inv.lateCheckOutCharges || 0) +
                    Number(inv.foodCharges || 0) +
                    Number(inv.waterCharges || 0) +
                    Number(inv.laundryCharges || 0) +
                    Number(inv.serviceCharges || 0) +
                    nonDuplicateOtherAndFine +
                    Number(inv.extraChargesTotal || 0)
              )
            );
            const disc = Math.max(0, Number(inv.discount || 0));
            const netPreTax = Math.max(0, parseFloat((sub - disc).toFixed(2)));

            // Extract authoritative taxable slabs from taxRows whenever available (excludes GST-exempt Damage Fines & GST-exempt items)
            const validTaxRows = Array.isArray(inv.taxRows)
              ? inv.taxRows.filter(
                  (tr: any) =>
                    tr &&
                    Number.isFinite(Number(tr.rate)) &&
                    Number(tr.rate) > 0 &&
                    Number.isFinite(Number(tr.taxable)) &&
                    Number(tr.taxable) >= 0
                )
              : [];
            const hasAuthoritativeTaxRows = validTaxRows.length > 0;
            const taxRowsTaxableSum = hasAuthoritativeTaxRows
              ? parseFloat(
                  validTaxRows.reduce((acc: number, tr: any) => acc + Number(tr.taxable || 0), 0).toFixed(2)
                )
              : null;
            const taxRowsCgstSum = hasAuthoritativeTaxRows
              ? parseFloat(
                  validTaxRows.reduce((acc: number, tr: any) => acc + Number(tr.cgst || 0), 0).toFixed(2)
                )
              : null;
            const taxRowsSgstSum = hasAuthoritativeTaxRows
              ? parseFloat(
                  validTaxRows.reduce((acc: number, tr: any) => acc + Number(tr.sgst || 0), 0).toFixed(2)
                )
              : null;
            const taxRowsTaxSum = hasAuthoritativeTaxRows
              ? parseFloat(
                  validTaxRows.reduce((acc: number, tr: any) => acc + Number(tr.tax || 0), 0).toFixed(2)
                )
              : null;

            // GST-exempt Damage Fine is NEVER taxed. Use taxRows sum when available, else netPreTax - rawFine.
            const gstTaxableBase =
              taxRowsTaxableSum !== null
                ? taxRowsTaxableSum
                : Math.max(0, parseFloat((netPreTax - rawFine).toFixed(2)));

            // If this non-finalized invoice ID already existed on the server, lock its original GST / No-GST mode
            // without corrupting v2 / Including-GST / GST-exempt-fine exact billCalculator tax totals.
            let effectiveNoGst: boolean;
            let effectiveGstRate: number;
            let gstAmt: number;

            if (prevInv) {
              const prevWasNoGst =
                prevInv.isWithoutGst === true ||
                (prevInv.gstRate !== undefined && Number(prevInv.gstRate) <= 0) ||
                (prevInv.gstRate === undefined && Number(prevInv.gst || 0) <= 0);
              effectiveNoGst = prevWasNoGst;
              effectiveGstRate = prevWasNoGst
                ? 0
                : Number(prevInv.gstRate) > 0
                ? Number(prevInv.gstRate)
                : 5;
              gstAmt = effectiveNoGst
                ? 0
                : hasAuthoritativeTaxRows && taxRowsTaxSum !== null
                ? Math.max(0, taxRowsTaxSum)
                : isV2 && inv.gst !== undefined && Number.isFinite(Number(inv.gst))
                ? Math.max(0, Number(inv.gst))
                : gstTaxableBase > 0
                ? parseFloat(((gstTaxableBase * effectiveGstRate) / 100).toFixed(2))
                : Math.max(0, Number(prevInv.gst || 0));
            } else {
              effectiveNoGst =
                inv.isWithoutGst === true ||
                (inv.gstRate !== undefined && Number(inv.gstRate) <= 0) ||
                (inv.gstRate === undefined && Number(inv.gst || 0) <= 0);
              effectiveGstRate = effectiveNoGst
                ? 0
                : Number(inv.gstRate) > 0
                ? Number(inv.gstRate)
                : 5;
              gstAmt = effectiveNoGst
                ? 0
                : hasAuthoritativeTaxRows && taxRowsTaxSum !== null
                ? Math.max(0, taxRowsTaxSum)
                : inv.gst !== undefined && Number.isFinite(Number(inv.gst))
                ? Math.max(0, Number(inv.gst))
                : gstTaxableBase > 0
                ? parseFloat(((gstTaxableBase * effectiveGstRate) / 100).toFixed(2))
                : 0;
            }

            const cgst = effectiveNoGst
              ? 0
              : hasAuthoritativeTaxRows && taxRowsCgstSum !== null
              ? taxRowsCgstSum
              : isV2 && inv.cgst !== undefined && Number.isFinite(Number(inv.cgst))
              ? Number(inv.cgst)
              : parseFloat((gstAmt / 2).toFixed(2));
            const sgst = effectiveNoGst
              ? 0
              : hasAuthoritativeTaxRows && taxRowsSgstSum !== null
              ? taxRowsSgstSum
              : isV2 && inv.sgst !== undefined && Number.isFinite(Number(inv.sgst))
              ? Number(inv.sgst)
              : parseFloat((gstAmt - cgst).toFixed(2));

            // Authoritative taxableAmount: reflects GST-taxable base when GST is enabled, or netPreTax for Non-GST.
            const resolvedTaxableAmount = effectiveNoGst ? netPreTax : gstTaxableBase;

            // Grand total ALWAYS equals net pre-tax charges (including GST-exempt Damage Fines) + GST.
            const finalAmt =
              isV2 && Number(inv.finalAmount) > 0 && !effectiveNoGst && !hasAuthoritativeTaxRows
                ? Number(inv.finalAmount)
                : parseFloat((netPreTax + gstAmt).toFixed(2));

            const paidAmt = Math.max(0, Number(inv.paidAmount ?? inv.advancePaid ?? inv.amountPaid ?? 0));
            const pendingAmt = Math.max(0, parseFloat((finalAmt - paidAmt).toFixed(2)));
            const isTrulyPaid =
              inv.paymentStatus === "Refunded" || inv.paymentStatus === "Cancelled"
                ? false
                : finalAmt > 0
                ? pendingAmt <= 0 && paidAmt >= finalAmt
                : Boolean(inv.isPaid);
            const paymentStatus =
              inv.paymentStatus === "Refunded" || inv.paymentStatus === "Cancelled"
                ? inv.paymentStatus
                : isTrulyPaid
                ? "Paid"
                : paidAmt > 0
                ? "Partially Paid"
                : "Unpaid";
            const invoiceStatus =
              inv.invoiceStatus ||
              (inv.isFinalInvoice === true ||
              inv.invoiceType === "Tax Invoice" ||
              inv.invoiceType === "Stay Checkout Invoice"
                ? "Finalized"
                : "Generated");
            const resolvedIsFinal =
              inv.isFinalInvoice === true || invoiceStatus === "Finalized";
            // Same values as already stored → keep the stored record (identical content, lets the store skip it).
            return withPatch(inv, {
              isFinalInvoice: resolvedIsFinal,
              isWithoutGst: effectiveNoGst,
              subtotal: sub,
              discount: disc,
              taxableAmount: resolvedTaxableAmount,
              gstRate: effectiveGstRate,
              gst: gstAmt,
              taxAmount: gstAmt,
              cgst,
              sgst,
              finalAmount: finalAmt,
              totalAmount: finalAmt,
              advancePaid: paidAmt,
              paidAmount: paidAmt,
              amountPaid: paidAmt,
              pendingAmount: pendingAmt,
              outstandingAmount: pendingAmt,
              isPaid: isTrulyPaid,
              paymentStatus,
              invoiceStatus,
            });
          });

          // Preserve any historical finalized / numbered invoices that a client payload omitted. One whose guest
          // or booking was deleted is kept as Cancelled (number kept); only an un-numbered draft goes.
          const presentInvIds = new Set(dedupedInvs.map((i: any) => String(i?.id || "")).filter(Boolean));
          for (const [prevId, prevInv] of prevInvoicesById.entries()) {
            if ((isFinalizedInvRecord(prevInv) || isIssuedNumberedInvoice(prevInv)) && !presentInvIds.has(prevId)) {
              if (!deletedWithItsStay(prevInv)) {
                dedupedInvs.push(prevInv);
              } else {
                const kept = invoiceKeptOnStayDelete(prevInv, keptOnDeleteMeta);
                if (kept) dedupedInvs.push(kept);
              }
            }
          }
          mergedStateData.invoices = dedupedInvs;

          // Server-side Dynamic Invoice Number Registry & Duplicate/Cancellation Guard:
          // - Registers every newly finalized invoice into invoice_registry (never modifying historical invoices)
          // - Resolves concurrent client-side number collisions atomically via allocateAtomicInvoiceNumberFromDb
          // - Marks Cancelled / Superseded invoices in invoice_registry WITHOUT deleting them so numbers are NEVER reused
          try {
            await ensureInvoiceRegistryIndex(db);
            const hotelsForInvNum: any[] = Array.isArray(mergedStateData.hotels) ? mergedStateData.hotels : [];
            const seenFinalNumbersByHotel = new Map<string, string>(); // `${hotelId}::${upper}` -> invId
            const registryStatusUpdates: Array<{ hId: string; numU: string; status: "Cancelled" | "Superseded" }> = [];
            for (const existingInv of dedupedInvs) {
              if (!existingInv || !existingInv.id || !existingInv.invoiceNumber) continue;
              const prevMatch = prevInvoicesById.get(String(existingInv.id));
              if (prevMatch && isFinalizedInvRecord(prevMatch)) {
                const hId = String(existingInv.hotelId || callerHotelId || "hotel-1");
                const numU = String(existingInv.invoiceNumber).trim().toUpperCase();
                seenFinalNumbersByHotel.set(`${hId}::${numU}`, String(existingInv.id));
                if (existingInv.invoiceStatus === "Cancelled" || existingInv.invoiceStatus === "Superseded" || existingInv.isSuperseded) {
                  registryStatusUpdates.push({
                    hId,
                    numU,
                    status: existingInv.invoiceStatus === "Cancelled" ? "Cancelled" : "Superseded",
                  });
                }
              }
            }
            // Every sync sees every historical Cancelled/Superseded invoice of every hotel again. Writing each one back
            // (one database round trip + commit per invoice) made every save slower as history grew, so read the
            // registry rows once and only write the ones whose status is not already the target. updateOne has no
            // upsert, so a missing row was never written before either. If the lookup fails, write them all as before.
            if (registryStatusUpdates.length > 0) {
              const registryStatus = await readInvoiceRegistryStatuses(db, registryStatusUpdates);
              for (const u of registryStatusUpdates) {
                const key = `${u.hId}::${u.numU}`;
                if (registryStatus && (!registryStatus.has(key) || registryStatus.get(key) === u.status)) continue;
                await db.collection("invoice_registry").updateOne(
                  { hotelId: u.hId, invoiceNumberUpper: u.numU },
                  {
                    $set: {
                      status: u.status,
                      updatedAt: new Date().toISOString(),
                    },
                  }
                );
                if (registryStatus && registryStatus.get(key) !== AMBIGUOUS_REGISTRY_STATUS) registryStatus.set(key, u.status);
              }
            }

            for (let idx = 0; idx < dedupedInvs.length; idx++) {
              const inv = dedupedInvs[idx];
              if (!inv || !inv.id) continue;
              const prevInv = prevInvoicesById.get(String(inv.id));
              if (prevInv && isFinalizedInvRecord(prevInv)) continue; // Already finalized historical invoice — NEVER renumber!
              if (!isFinalizedInvRecord(inv)) continue; // Drafts / active folios never consume invoice numbers
              if (inv.isCreditNote === true || String(inv.invoiceType || "").toLowerCase().trim() === "credit note") continue;
              const invIdStr = String(inv.id);
              if (invIdStr.startsWith("FOLIO-")) continue;

              const hId = String(inv.hotelId || callerHotelId || "hotel-1");
              const hotelObjForInv = hotelsForInvNum.find((h: any) => h && h.id === hId);
              const numSettings = normalizeInvoiceNumberingSettings(hotelObjForInv);
              const invSeries: InvoiceNumberSeries = classifyExistingInvoiceSeries(inv) || (inv.isWithoutGst ? "NON_GST" : "GST");
              const rawNum = String(inv.invoiceNumber || "").trim();
              const numU = rawNum.toUpperCase();
              const collisionKey = `${hId}::${numU}`;
              const existingRegDoc = rawNum
                ? await db.collection("invoice_registry").findOne({ hotelId: hId, invoiceNumberUpper: numU })
                : null;
              const collidesWithOther =
                !rawNum ||
                numU.startsWith("FOLIO/") ||
                (seenFinalNumbersByHotel.has(collisionKey) && seenFinalNumbersByHotel.get(collisionKey) !== invIdStr) ||
                (existingRegDoc && existingRegDoc.invoiceId && String(existingRegDoc.invoiceId) !== invIdStr);

              if (collidesWithOther) {
                const isFoodSplitSuffix =
                  String(inv.invoiceScope || "").toLowerCase() === "food_only" || numU.endsWith("-F");
                const allocated = await allocateAtomicInvoiceNumberFromDb(db, {
                  hotelId: hId,
                  series: invSeries,
                  settings: numSettings,
                  existingInvoices: dedupedInvs,
                  invoiceId: invIdStr,
                  bookingId: inv.bookingId || null,
                  suffix: isFoodSplitSuffix ? "-F" : undefined,
                  exemptionReason: inv.exemptionReason,
                  allocatedBy: caller.username || caller.role || "System",
                });
                dedupedInvs[idx] = {
                  ...inv,
                  invoiceNumber: allocated.invoiceNumber,
                  invoiceSeries: allocated.series,
                  financialYear: allocated.financialYear,
                };
                seenFinalNumbersByHotel.set(`${hId}::${allocated.invoiceNumber.toUpperCase()}`, invIdStr);
              } else {
                const fy = resolveDynamicFinancialYear(
                  new Date(),
                  numSettings.financialYearStartMonth,
                  numSettings.financialYearLabel
                );
                const seriesPrefix = invSeries === "GST" ? numSettings.gstPrefix : numSettings.nonGstPrefix;
                await db.collection("invoice_registry").updateOne(
                  { hotelId: hId, invoiceNumberUpper: numU },
                  {
                    $setOnInsert: {
                      hotelId: hId,
                      invoiceNumber: rawNum,
                      invoiceNumberUpper: numU,
                      series: invSeries,
                      prefix: seriesPrefix,
                      financialYear: inv.financialYear || fy.fyLabel,
                      invoiceId: invIdStr,
                      bookingId: inv.bookingId || null,
                      status: "Finalized",
                      exemptionReason: inv.exemptionReason || null,
                      allocatedBy: caller.username || caller.role || "System",
                      createdAt: new Date().toISOString(),
                    },
                  },
                  { upsert: true }
                ).catch(() => {});
                seenFinalNumbersByHotel.set(collisionKey, invIdStr);
              }
            }
          } catch (regErr) {
            console.warn("[DB Sync] Invoice registry guard warning:", regErr);
          }
        }
}

/**
 * Current invoice_registry status per `${hotelId}::${invoiceNumberUpper}` for the given invoices, read in one query.
 * Returns null when the lookup fails, so the caller falls back to writing every row.
 */
const AMBIGUOUS_REGISTRY_STATUS = Symbol("ambiguous registry status");

async function readInvoiceRegistryStatuses(
  db: Db,
  items: Array<{ hId: string; numU: string }>
): Promise<Map<string, unknown> | null> {
  try {
    const hotelIds = Array.from(new Set(items.map((i) => i.hId)));
    const numbers = Array.from(new Set(items.map((i) => i.numU)));
    const docs = await db
      .collection("invoice_registry")
      .find({ hotelId: { $in: hotelIds }, invoiceNumberUpper: { $in: numbers } })
      .toArray();
    const out = new Map<string, unknown>();
    for (const d of docs as any[]) {
      if (d && d.hotelId !== undefined && d.invoiceNumberUpper !== undefined) {
        const key = `${d.hotelId}::${d.invoiceNumberUpper}`;
        // Several rows for one number (only possible without the unique index): which one updateOne hits is not
        // known here, so never skip the write for that number.
        out.set(key, out.has(key) ? AMBIGUOUS_REGISTRY_STATUS : d.status);
      }
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * `{ ...orig, ...patch }`, except that `orig` itself is returned when every patched field already has exactly that
 * value (own property, Object.is). The content is the same either way; keeping the object lets the state store skip
 * unchanged records.
 */
function withPatch<T extends Record<string, any>>(orig: T, patch: Record<string, unknown>): T {
  for (const k of Object.keys(patch)) {
    if (!Object.prototype.hasOwnProperty.call(orig, k) || !Object.is(orig[k], patch[k])) {
      return { ...orig, ...patch } as T;
    }
  }
  return orig;
}
