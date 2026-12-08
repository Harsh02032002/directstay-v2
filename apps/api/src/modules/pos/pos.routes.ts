// HTTP routes of the "pos" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { executeAuthoritativePosOrder, executeAuthoritativePosSettle } from "../stays/stays.service";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerPosRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { buildStayOpsDeps, handleStayOpsHttpError, resolveAuthorizedHotelRequest } = legacyCtx;
    // ---- moved from legacy/server.ts line 7008
  // Phase 3: Authoritative POS Order Upsert & Room Folio Sync
  app.post("/api/pos/orders", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativePosOrder(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to save POS order on server.");
    }
  });
    // ---- moved from legacy/server.ts line 7027
  // Phase 3: Authoritative Single-Order / Table FIFO POS Settlement
  app.post("/api/pos/orders/:id/settle", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const bodyOrderIds = Array.isArray(req.body?.orderIds)
        ? req.body.orderIds.map(String).filter(Boolean)
        : [];
      const out = await executeAuthoritativePosSettle(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        orderIds: bodyOrderIds.length > 0 ? bodyOrderIds : [String(req.params.id || "")].filter(Boolean),
        payments: Array.isArray(req.body?.payments) ? req.body.payments : [],
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to settle POS order on server.");
    }
  });
    // ---- moved from legacy/server.ts line 7046
  app.post("/api/pos/tables/:tableId/settle", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const bodyOrderIds = Array.isArray(req.body?.orderIds) ? req.body.orderIds.map(String) : [];
      let targetIds = bodyOrderIds;
      if (targetIds.length === 0) {
        const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const allOrders: any[] = Array.isArray(doc?.data?.posOrders) ? doc.data.posOrders : [];
        const tblKey = String(req.params.tableId || "").trim().toLowerCase();
        targetIds = allOrders
          .filter(
            (o) =>
              o &&
              (o.hotelId || "hotel-1") === ctx.effectiveHotelId &&
              String(o.tableNumber || o.tableNo || "").trim().toLowerCase() === tblKey &&
              o.paymentStatus !== "Paid" &&
              String(o.status || "").toLowerCase() !== "cancelled"
          )
          .reverse()
          .map((o) => String(o.id));
      }
      const out = await executeAuthoritativePosSettle(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        orderIds: targetIds,
        payments: Array.isArray(req.body?.payments) ? req.body.payments : [],
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to settle table orders on server.");
    }
  });
  }
}
