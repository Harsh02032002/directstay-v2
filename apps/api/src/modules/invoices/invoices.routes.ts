// HTTP routes of the "invoices" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { evaluateAndBuildInvoice, normalizeInvoiceConditions, deduplicateInvoicesByBooking } from "@directstay/shared/billing/invoiceConditions";
import { InvoiceNumberSeries, normalizeInvoiceNumberingSettings, classifyExistingInvoiceSeries, resolveLegalInvoiceSeries } from "@directstay/shared/billing/invoiceNumbering";
import { getStateRevision } from "../../db/statePersistence";
import { getMongoDatabase, memStateDoc, setMemStateDoc, stateStorageMode, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerInvoicesRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { allocateAtomicInvoiceNumberFromDb, appendServerAuditLog, ensureInvoiceRegistryIndex, resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 3861
  // Atomic Invoice Number Allocation API (called ONLY upon invoice finalization; idempotent on reprints)
  app.post("/api/invoices/allocate", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Valid authentication session required to allocate invoice numbers.",
      });
    }

    const body = req.body || {};
    if (body.isFinalizing === false) {
      return res.status(400).json({
        success: false,
        error: "Invoice numbers are allocated only when an invoice is finalized (drafts do not consume numbers).",
      });
    }

    const requestedHotelId = String(body.hotelId || "").trim();
    const hotelId =
      caller.role === "SuperAdmin" && requestedHotelId
        ? requestedHotelId
        : String(caller.hotelId || requestedHotelId || "hotel-1");

    if (
      requestedHotelId &&
      caller.role !== "SuperAdmin" &&
      caller.hotelId &&
      caller.hotelId !== requestedHotelId
    ) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Cannot allocate invoice numbers for another property.",
      });
    }

    const invoiceId = String(body.invoiceId || "").trim() || null;
    const bookingId = String(body.bookingId || "").trim() || null;
    const suffix = String(body.suffix || "").trim() || undefined;
    const targetDate = body.invoiceDate ? new Date(body.invoiceDate) : new Date();

    try {
      const db = await getMongoDatabase();
      await ensureInvoiceRegistryIndex(db);
      const stateDoc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const stateData = stateDoc && stateDoc.data ? stateDoc.data : {};
      const hotelsArr: any[] = Array.isArray(stateData.hotels) ? stateData.hotels : [];
      const invoicesArr: any[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
      const hotelObj =
        hotelsArr.find((h: any) => h && h.id === hotelId) ||
        (stateStorageMode() !== "mysql" ? await db.collection("hotels").findOne({ id: hotelId }) : null);

      // Idempotency / Reprint protection: if invoiceId already has a finalized official number, return it unchanged
      if (invoiceId) {
        const existingStateInv = invoicesArr.find(
          (i: any) =>
            i &&
            String(i.id || "") === invoiceId &&
            (!i.hotelId || String(i.hotelId) === hotelId) &&
            String(i.invoiceNumber || "").trim() &&
            !String(i.invoiceNumber || "").toUpperCase().startsWith("FOLIO/")
        );
        if (existingStateInv?.invoiceNumber) {
          return res.json({
            success: true,
            invoiceNumber: String(existingStateInv.invoiceNumber).trim(),
            series: classifyExistingInvoiceSeries(existingStateInv) || "GST",
            financialYear: existingStateInv.financialYear || undefined,
            alreadyAssigned: true,
          });
        }
        const existingReg = await db.collection("invoice_registry").findOne({
          hotelId,
          invoiceId,
        });
        if (existingReg?.invoiceNumber) {
          return res.json({
            success: true,
            invoiceNumber: existingReg.invoiceNumber,
            sequence: existingReg.sequence,
            series: existingReg.series,
            financialYear: existingReg.financialYear,
            alreadyAssigned: true,
          });
        }
      }

      const requestedSeriesRaw = String(body.series || "").toUpperCase().trim();
      const legalCheck = resolveLegalInvoiceSeries({
        gstEnabled:
          requestedSeriesRaw === "GST"
            ? true
            : requestedSeriesRaw === "NON_GST"
            ? false
            : body.gstEnabled,
        isWithoutGst:
          requestedSeriesRaw === "NON_GST" ? true : Boolean(body.isWithoutGst),
        totalTax: Number(body.totalTax || 0),
        taxableAmount: Number(body.taxableAmount || 0),
        invoiceType: body.invoiceType,
        hotelGstNumber: hotelObj?.gstNumber,
        hotelIsGstEnabled: hotelObj?.isGstEnabled,
        exemptionReason: body.exemptionReason,
        isExemptTransaction: body.isExemptTransaction,
      });

      if (legalCheck.complianceError) {
        return res.status(400).json({
          success: false,
          error: legalCheck.complianceError,
        });
      }

      const numberingSettings = normalizeInvoiceNumberingSettings(hotelObj);
      const allocated = await allocateAtomicInvoiceNumberFromDb(db, {
        hotelId,
        series: legalCheck.series,
        settings: numberingSettings,
        existingInvoices: invoicesArr,
        invoiceId,
        bookingId,
        suffix,
        exemptionReason: legalCheck.exemptionReason,
        allocatedBy: caller.username || caller.role || "Staff",
        date: targetDate,
      });

      // Record auditable allocation entry
      await db.collection("audit_logs").insertOne({
        id: `AUD-INVNUM-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        hotelId,
        timestamp: new Date().toISOString(),
        user: caller.username || caller.role || "System",
        role: caller.role,
        action: "Invoice Number Allocated",
        details: `Allocated ${allocated.series} invoice number ${allocated.invoiceNumber} (FY ${allocated.financialYear}${
          legalCheck.exemptionReason ? `, Exemption: ${legalCheck.exemptionReason}` : ""
        }).`,
      }).catch(() => {});

      return res.json({
        success: true,
        invoiceNumber: allocated.invoiceNumber,
        sequence: allocated.sequence,
        financialYear: allocated.financialYear,
        series: allocated.series,
        invoiceType: legalCheck.invoiceType,
        alreadyAssigned: false,
      });
    } catch (err: any) {
      console.error("[Invoice Allocate] Error:", err);
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to allocate invoice number.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 6362
  // =========================================================================
  // CENTRALIZED INVOICE CONDITIONS & VALIDATED INVOICE GENERATION API
  // =========================================================================
  app.get("/api/invoices/conditions", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Active authenticated session required.",
      });
    }
    const requestedHotelId = String(req.query.hotelId || req.headers["x-target-hotel-id"] || "").trim();
    if (
      caller.role !== "SuperAdmin" &&
      requestedHotelId &&
      caller.hotelId &&
      requestedHotelId !== caller.hotelId
    ) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Cross-hotel invoice configuration read is not permitted.",
      });
    }
    const targetHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || caller.hotelId || "hotel-1"
        : caller.hotelId || requestedHotelId || "hotel-1";

    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const currentState = doc && doc.data ? doc.data : {};
      const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
      const hotel = hotelsList.find((h) => h && h.id === targetHotelId) || null;
      const conditions = normalizeInvoiceConditions(hotel?.invoiceConditions, hotel);
      return res.status(200).json({
        ok: true,
        success: true,
        hotelId: hotel?.id || targetHotelId,
        invoiceConditions: conditions,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to load invoice conditions.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 6408
  app.put("/api/invoices/conditions", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Active authenticated session required.",
      });
    }
    const roleLower = String(caller.rawRole || caller.role || "").trim().toLowerCase();
    const canConfigureConditions =
      caller.role === "SuperAdmin" ||
      roleLower === "admin" ||
      roleLower === "owner" ||
      roleLower === "hoteladmin" ||
      roleLower === "hotelowner" ||
      roleLower === "manager";
    if (!canConfigureConditions) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Role "${caller.rawRole || caller.role}" cannot modify invoice billing conditions.`,
      });
    }
    const requestedHotelId = String(
      req.body?.hotelId || req.headers["x-target-hotel-id"] || ""
    ).trim();
    if (
      caller.role !== "SuperAdmin" &&
      requestedHotelId &&
      caller.hotelId &&
      requestedHotelId !== caller.hotelId
    ) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Cross-hotel configuration update is not permitted.",
      });
    }
    const effectiveHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || caller.hotelId || "hotel-1"
        : caller.hotelId || requestedHotelId || "hotel-1";

    const incomingConditions = req.body?.invoiceConditions || req.body || {};

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
        let savedConditions = normalizeInvoiceConditions(incomingConditions, null);

        const updatedHotels = hotelsList.map((h) => {
          if (h && h.id === effectiveHotelId) {
            savedConditions = normalizeInvoiceConditions(incomingConditions, h);
            return {
              ...h,
              invoiceConditions: savedConditions,
              isGstEnabled: savedConditions.applyTax,
              defaultGstRate: savedConditions.defaultGstRate,
            };
          }
          return h;
        });

        currentState.hotels = updatedHotels;
        currentState._stateRevision = getStateRevision(currentState) + 1;
        const nowIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        setMemStateDoc({
          _id: "FULL_PMS_BACKUP",
          data: { ...currentState },
          updatedAt: nowIso,
        });
        await syncAllDomainCollections(db, currentState, new Set(["hotels"]));

        return {
          status: 200,
          body: {
            ok: true,
            success: true,
            hotelId: effectiveHotelId,
            invoiceConditions: savedConditions,
          },
        };
      });

      await appendServerAuditLog({
        hotelId: effectiveHotelId,
        action: "Invoice Conditions Updated",
        details: `Updated centralized 8-condition Invoice Configuration (Trigger: ${result.body.invoiceConditions.triggerEvent}, Mode: ${result.body.invoiceConditions.generationMode}, Tax: ${result.body.invoiceConditions.applyTax ? `${result.body.invoiceConditions.defaultGstRate}%` : "Disabled"}).`,
        caller,
        entityType: "invoice_conditions",
        entityId: effectiveHotelId,
      }).catch(() => {});

      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to update invoice conditions.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 6516
  app.post("/api/invoices/generate", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Active authenticated session required to generate invoices.",
      });
    }

    const body = req.body || {};
    const requestedHotelId = String(
      body.hotelId || req.headers["x-target-hotel-id"] || ""
    ).trim();
    if (
      caller.role !== "SuperAdmin" &&
      requestedHotelId &&
      caller.hotelId &&
      requestedHotelId !== caller.hotelId
    ) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Cross-hotel invoice generation denied.",
      });
    }

    const effectiveHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || caller.hotelId || "hotel-1"
        : caller.hotelId || requestedHotelId || "hotel-1";

    const targetBookingId = String(body.bookingId || body.checkInId || "").trim();
    const generationMethod: "automatic" | "manual" =
      body.generationMethod === "automatic" || body.isManualAction === false ? "automatic" : "manual";
    const triggerContext: "checkout" | "checkin" | "booking_confirmation" | "manual" =
      body.triggerContext || (body.isCheckoutTrigger ? "checkout" : generationMethod === "manual" ? "manual" : "checkout");

    try {
      const genResult = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};

        const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
        const bookingsList: any[] = Array.isArray(currentState.bookings) ? currentState.bookings : [];
        const checkinsList: any[] = Array.isArray(currentState.checkins) ? currentState.checkins : [];
        const roomsList: any[] = Array.isArray(currentState.rooms) ? currentState.rooms : [];
        const invoicesList: any[] = Array.isArray(currentState.invoices) ? currentState.invoices : [];

        const hotel =
          hotelsList.find((h) => h && h.id === effectiveHotelId) || hotelsList[0] || null;
        const hotelInvoices = invoicesList.filter(
          (i) => i && (i.hotelId || "hotel-1") === effectiveHotelId
        );
        const hotelRooms = roomsList.filter(
          (r) => r && (r.hotelId || "hotel-1") === effectiveHotelId
        );

        const matchedCheckin =
          body.checkin ||
          body.checkinPayload ||
          (targetBookingId
            ? checkinsList.find(
                (c) =>
                  c &&
                  (c.hotelId || "hotel-1") === effectiveHotelId &&
                  c.id === targetBookingId
              )
            : null);

        const matchedBooking =
          body.booking ||
          body.bookingPayload ||
          (targetBookingId
            ? bookingsList.find(
                (b) =>
                  b &&
                  (b.hotelId || "hotel-1") === effectiveHotelId &&
                  b.id === targetBookingId
              )
            : null);

        const evaluation = evaluateAndBuildInvoice({
          hotelId: effectiveHotelId,
          hotelSettings: hotel,
          conditions: body.conditions || hotel?.invoiceConditions,
          booking: matchedBooking,
          checkin: matchedCheckin,
          rooms: hotelRooms,
          existingInvoices: hotelInvoices,
          generationMethod,
          triggerContext,
          isFinalInvoiceRequest: body.isFinalInvoiceRequest,
          overrideGuestName: body.overrideGuestName,
          overrideMobile: body.overrideMobile,
          overrideRoomNumber: body.overrideRoomNumber,
          overrideCheckInDate: body.overrideCheckInDate,
          overrideCheckOutDate: body.overrideCheckOutDate,
          overrideRoomCharges: body.overrideRoomCharges,
          overrideExtraBedCharges: body.overrideExtraBedCharges,
          overrideFoodCharges: body.overrideFoodCharges,
          overrideWaterOrLaundryCharges: body.overrideWaterOrLaundryCharges,
          overrideOtherCharges: body.overrideOtherCharges,
          overrideDiscount: body.overrideDiscount,
          overrideGstRate: body.overrideGstRate,
          overrideAdvancePaid: body.overrideAdvancePaid,
          additionalSettlementNow: body.additionalSettlementNow,
          overridePaymentMethod: body.overridePaymentMethod,
          overrideInvoiceType: body.overrideInvoiceType || body.invoiceType,
          overrideNotes: body.overrideNotes,
          // Never allow untrusted client flags to overwrite an already-finalized invoice (BUG-P2-05)
          allowUpdateExistingFinalOnCheckout: false,
          createSeparateInvoice: Boolean(body.createSeparateInvoice),
          parentInvoiceId: body.parentInvoiceId,
        });

        if (!evaluation.allowed) {
          return {
            status: 422,
            body: {
              ok: false,
              success: false,
              allowed: false,
              duplicatePrevented: false,
              error: evaluation.blockedReason,
              blockedReason: evaluation.blockedReason,
              blockingReasons: evaluation.blockingReasons,
              conditionResults: evaluation.conditionResults,
              taxBreakdown: evaluation.taxBreakdown,
            },
          };
        }

        if (evaluation.duplicatePrevented && evaluation.existingInvoice) {
          return {
            status: 200,
            body: {
              ok: true,
              success: true,
              allowed: true,
              duplicatePrevented: true,
              updatedExistingInvoice: false,
              message: `Invoice ${evaluation.existingInvoice.invoiceNumber} already exists for this booking/stay. Returning existing invoice.`,
              invoice: evaluation.existingInvoice,
              conditionResults: evaluation.conditionResults,
              taxBreakdown: evaluation.taxBreakdown,
            },
          };
        }

        let builtInv = evaluation.invoice!;
        // Atomic server-side GST / Non-GST invoice numbering on newly finalized invoices
        if (
          !evaluation.updatedExistingInvoice &&
          (builtInv.isFinalInvoice === true || builtInv.invoiceStatus === "Finalized")
        ) {
          const genSeries: InvoiceNumberSeries =
            builtInv.isWithoutGst === true ||
            String(builtInv.invoiceType || "").toLowerCase().trim() === "bill of supply" ||
            Number(builtInv.gst ?? builtInv.taxAmount ?? 0) <= 0
              ? "NON_GST"
              : "GST";
          const genNumSettings = normalizeInvoiceNumberingSettings(hotel);
          const allocatedGen = await allocateAtomicInvoiceNumberFromDb(db, {
            hotelId: effectiveHotelId,
            series: genSeries,
            settings: genNumSettings,
            existingInvoices: hotelInvoices,
            invoiceId: builtInv.id,
            bookingId: builtInv.bookingId || null,
            exemptionReason: body.exemptionReason,
            allocatedBy: caller.username || caller.role || "System",
          });
          builtInv = {
            ...builtInv,
            invoiceNumber: allocatedGen.invoiceNumber,
            invoiceSeries: allocatedGen.series,
            financialYear: allocatedGen.financialYear,
            ...(body.exemptionReason ? { exemptionReason: String(body.exemptionReason).trim() } : {}),
          };
        }
        const otherHotelInvs = invoicesList.filter(
          (i) => i && (i.hotelId || "hotel-1") !== effectiveHotelId
        );
        const updatedHotelInvs = evaluation.updatedExistingInvoice
          ? hotelInvoices.map((i) =>
              i.id === builtInv.id ||
              (builtInv.bookingId && i.bookingId === builtInv.bookingId && !i.isSeparateInvoice && !builtInv.isSeparateInvoice)
                ? builtInv
                : i
            )
          : [builtInv, ...hotelInvoices];

        const finalHotelInvs = deduplicateInvoicesByBooking(updatedHotelInvs);
        currentState.invoices = [...otherHotelInvs, ...finalHotelInvs];

        const nowIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, currentState, new Set(["invoices"]));

        return {
          status: 200,
          body: {
            ok: true,
            success: true,
            allowed: true,
            duplicatePrevented: false,
            updatedExistingInvoice: evaluation.updatedExistingInvoice,
            invoice: builtInv,
            conditionResults: evaluation.conditionResults,
            taxBreakdown: evaluation.taxBreakdown,
          },
        };
      });

      if (genResult.body.success && !genResult.body.duplicatePrevented && genResult.body.invoice) {
        await appendServerAuditLog({
          hotelId: effectiveHotelId,
          action: genResult.body.updatedExistingInvoice ? "Invoice Finalized" : "Invoice Generated",
          details: `${genResult.body.updatedExistingInvoice ? "Updated/Finalized" : "Generated"} ${genResult.body.invoice.invoiceType || "Invoice"} #${genResult.body.invoice.invoiceNumber} for ${genResult.body.invoice.guestName} (Room ${genResult.body.invoice.roomNumber}, Booking: ${genResult.body.invoice.bookingId}) — Total: ₹${genResult.body.invoice.finalAmount}, Payment Status: ${genResult.body.invoice.paymentStatus}.`,
          caller,
          entityType: "invoice",
          entityId: genResult.body.invoice.id,
        }).catch(() => {});
      }

      return res.status(genResult.status).json(genResult.body);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to generate invoice on server.",
      });
    }
  });
  }
}
