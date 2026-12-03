// HTTP routes of the "superadmin" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerSuperadminRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 8545
  // Protected SuperAdmin-Only API Endpoint
  app.get("/api/superadmin/overview", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication required.",
      });
    }
    if (caller.role !== "SuperAdmin") {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Role "${caller.rawRole || caller.role}" is not authorized to access SuperAdmin SaaS endpoints.`,
      });
    }
    try {
      const db = await getMongoDatabase();
      const [hotelsCount, packagesCount] = await Promise.all([
        db.collection("hotels").countDocuments(),
        db.collection("packages").countDocuments(),
      ]);
      return res.json({
        success: true,
        role: caller.role,
        metrics: { hotelsCount, packagesCount },
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to load SuperAdmin overview",
      });
    }
  });
  }
}
