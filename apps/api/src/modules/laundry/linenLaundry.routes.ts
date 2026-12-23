// Hotel linen laundry routes (stock by location, laundry batches, laundry costs). Guest laundry is elsewhere.
import type { Express } from "express";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { executeLinenAction } from "./linenLaundry.service";

export function registerLinenLaundryRoutes(app: Express, legacyCtx: LegacyRouteContext): void {
  const { buildStayOpsDeps, handleStayOpsHttpError, resolveAuthorizedHotelRequest } = legacyCtx;
  // POST /api/laundry/linen/:action  (setup | issue | collect | send | stage | receive | cost | adjust | writeoff)
  app.post("/api/laundry/linen/:action", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeLinenAction(buildStayOpsDeps(db), {
        action: String(req.params.action || ""),
        hotelId: ctx.effectiveHotelId,
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to save the laundry change on server.");
    }
  });
}
