// HTTP routes of the "system" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { activeMongoUri, extractDbName, mongoDb } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerSystemRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { activeSessions, emailDispatchHistory, getEmailProviderConfig, resolveCallerIdentity, serverStartedAt, sseClients, systemLogs } = legacyCtx;
    // ---- moved from legacy/server.ts line 8579
  // Protected SuperAdmin System Monitoring & Operational Health Endpoint
  app.get("/api/system/monitoring", async (req, res) => {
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
        error: "Forbidden: System monitoring is restricted to SuperAdmin.",
      });
    }

    const emailCfg = getEmailProviderConfig();
    return res.json({
      success: true,
      uptimeSeconds: Math.floor((Date.now() - serverStartedAt) / 1000),
      database: {
        connected: Boolean(mongoDb),
        dbName: mongoDb ? mongoDb.databaseName : extractDbName(activeMongoUri),
      },
      realtime: {
        protocol: "SSE (Server-Sent Events)",
        activeConnections: sseClients.size,
      },
      activeSessionsCount: activeSessions.size,
      email: {
        configured: emailCfg.configured,
        provider: emailCfg.provider,
        requiredEnvVars: ["EMAIL_WEBHOOK_URL", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"],
        recentDispatches: emailDispatchHistory.slice(0, 20),
      },
      recentLogs: systemLogs.slice(0, 50),
    });
  });
  }
}
