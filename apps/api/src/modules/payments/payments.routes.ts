// HTTP routes of the "payments" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { executeAuthoritativePaymentRecord, executeAuthoritativePaymentRefund } from "./payments.service";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerPaymentsRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { buildStayOpsDeps, handleStayOpsHttpError, resolveAuthorizedHotelRequest } = legacyCtx;
    // ---- moved from legacy/server.ts line 6950
  // Phase 5: Authoritative Payment Recording, Explicit Refunds & Undo Check-Out
  app.post("/api/payments/record", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativePaymentRecord(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to record payment on server.");
    }
  });
    // ---- moved from legacy/server.ts line 6968
  app.post("/api/payments/refund", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativePaymentRefund(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to record refund on server.");
    }
  });
  }
}
