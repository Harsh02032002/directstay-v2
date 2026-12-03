// HTTP routes of the "cron" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { runScheduledDailySalesEmailTick } from "../../jobs/dailySalesEmail.job";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerCronRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { buildStayOpsDeps, dispatchEmailNotification, resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 10864
  app.post("/api/cron/daily-sales-reports", async (req, res) => {
    const cronSecretEnv = String(process.env.CRON_SECRET || "").trim();
    const headerSecret = String(req.headers["x-cron-secret"] || req.body?.cronSecret || "").trim();
    const caller = resolveCallerIdentity(req);
    const authorizedBySecret = Boolean(cronSecretEnv && headerSecret && headerSecret === cronSecretEnv);
    const authorizedBySuperAdmin = Boolean(caller.authenticated && caller.isSuperAdmin);
    if (!authorizedBySecret && !authorizedBySuperAdmin) {
      return res.status(caller.authenticated ? 403 : 401).json({
        success: false,
        error: "Unauthorized: SuperAdmin session or valid x-cron-secret required.",
      });
    }
    try {
      const db = await getMongoDatabase();
      const simDate = req.body?.simulateNowIso ? new Date(String(req.body.simulateNowIso)) : new Date();
      const effectiveNow = Number.isNaN(simDate.getTime()) ? new Date() : simDate;
      const stats = await runScheduledDailySalesEmailTick({
        deps: buildStayOpsDeps(db),
        dispatchEmail: dispatchEmailNotification,
        now: effectiveNow,
        onlyHotelId: req.body?.hotelId ? String(req.body.hotelId) : undefined,
      });
      return res.status(200).json({ success: true, ...stats });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Daily sales email cron tick failed.",
      });
    }
  });
  }
}
