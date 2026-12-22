// HTTP routes of the "billing" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import { offloadAndPersist } from "../media/media.repository";
import type { Express } from "express";
import { computeAuthoritativePreview } from "./billing.service";
import { executeAuthoritativeCheckIn, executeAuthoritativeCheckoutFinalize } from "../stays/stays.service";
import { getMongoDatabase } from "../../legacy/core";
import { executeNumberCorrection } from "../stays/stays.numberCorrection.service";
import { executeExtendStay, executeLateCheckOut } from "../stays/stays.extendStay.service";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerBillingRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { buildStayOpsDeps, handleCheckoutReviseRoute, handleInvoiceReissueRoute, handleStayOpsHttpError, handleUndoCheckoutRoute, resolveAuthorizedHotelRequest, resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 6755
  // Authoritative Non-Mutating Billing Preview Endpoint (Phase 2)
  app.post("/api/billing/preview", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Active authenticated session required for billing preview.",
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
        error: "Forbidden: Cross-hotel billing preview denied.",
      });
    }

    const effectiveHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || caller.hotelId || "hotel-1"
        : caller.hotelId || requestedHotelId || "hotel-1";

    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const stateData = doc && doc.data ? doc.data : {};

      const preview = computeAuthoritativePreview({
        stateData,
        hotelId: effectiveHotelId,
        payload: body,
      });

      return res.json({
        success: true,
        ...preview,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to compute authoritative billing preview.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 6867
  // Phase 3: Authoritative Check-In Endpoint
  app.post("/api/billing/stays/checkin", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      // [perf] PERF_MEDIA_PREOFFLOAD=1: ID-proof photos (base64) are stored in media_blobs here, before the shared write
      // lock, instead of inside it (where every other hotel's write waits for those blob writes). The state ends up
      // with the same /api/media URLs either way; if storing fails the photos stay inline exactly as before.
      const payload =
        process.env.PERF_MEDIA_PREOFFLOAD === "1" ? (await offloadAndPersist(db, req.body || {})).value : req.body || {};
      const out = await executeAuthoritativeCheckIn(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        payload,
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to process check-in on server.");
    }
  });
  // Extend Stay / night-wise tariff, and Late Check-Out, for an in-house guest (same booking id, no new check-in).
  for (const [path, run, label] of [
    ["/api/billing/stays/extend", executeExtendStay, "extend the stay"],
    ["/api/billing/stays/late-checkout", executeLateCheckOut, "save the late check-out"],
  ] as const) {
    app.post(path, async (req, res) => {
      const ctx = resolveAuthorizedHotelRequest(req, res);
      if (!ctx) return;
      try {
        const db = await getMongoDatabase();
        const out = await run(buildStayOpsDeps(db), {
          hotelId: ctx.effectiveHotelId,
          caller: ctx.caller,
          payload: req.body || {},
          idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
          expectedRevision: req.body?.expectedRevision,
        });
        return res.status(out.status).json(out.body);
      } catch (err: any) {
        return handleStayOpsHttpError(res, err, `Failed to ${label} on server.`);
      }
    });
  }
    // ---- moved from legacy/server.ts line 6886
  // Phase 3: Authoritative Checkout Finalization Endpoint
  app.post("/api/billing/checkout/finalize", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeCheckoutFinalize(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to finalize checkout on server.");
    }
  });
    // ---- moved from legacy/server.ts line 6923
  app.post("/api/billing/checkout/:stayId/revise", handleCheckoutReviseRoute);
    // ---- moved from legacy/server.ts line 6924
  app.post("/api/billing/checkout/revise", handleCheckoutReviseRoute);
    // ---- moved from legacy/server.ts line 6946
  app.post("/api/billing/invoices/:id/reissue", handleInvoiceReissueRoute);
    // ---- moved from legacy/server.ts line 6947
  app.post("/api/billing/invoices/reissue", handleInvoiceReissueRoute);
  // Admin-only, audited correction of recently issued invoice / GRC numbers (amounts never change)
  app.post("/api/billing/number-corrections", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeNumberCorrection(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        payload: req.body || {},
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to correct numbers.");
    }
  });
    // ---- moved from legacy/server.ts line 7004
  app.post("/api/billing/checkout/:stayId/undo", handleUndoCheckoutRoute);
    // ---- moved from legacy/server.ts line 7005
  app.post("/api/billing/checkout/undo", handleUndoCheckoutRoute);
  }
}
