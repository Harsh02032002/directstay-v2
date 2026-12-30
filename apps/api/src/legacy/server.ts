// Legacy server bootstrap: middleware, shared helpers and route registration. Module state and persistence live in
// ./core.ts, helper factories in ./server*.ts, and the routes in apps/api/src/modules/*/*.routes.ts.
import express from "express";
import fs from "fs";
import path from "path";
import { WEB_ROOT } from "./webRoot";
import { createV2Router } from "./v2Bridge";
import { installPlatform } from "../platform/install";
import { installProcessHandlers, onShutdown, shutdown } from "../platform/lifecycle";
import { currentContext } from "../platform/requestContext";
import { errorHandler } from "../middleware/error.middleware";
import type { SessionStore } from "../middleware/auth.middleware";
import { pingDb, mongoPoolStats } from "../db/mongo";
import { env as platformEnv } from "../config/env";
import { offloadForResponse, rehydrateNonDurable, hasNonDurableBlobs, loadBlob, mediaBlobCount } from "../modules/media/media.repository";
import {
  collectionStore,
  stateStorageMode,
  atlasFlushPending,
  atlasFlushRunning,
  waitForPendingStateFlush,
  getMongoDatabase,
  memStateDoc,
  syncAllDomainCollections,
  withStateWriteLock,
  mongoClient,
  mongoDb,
  rawMongoDb,
  closeMySql,
} from "./core";
import { createServerAuthAndAudit, type SystemLogEntry } from "./serverAuthAudit";
import { createServerEmailDispatch } from "./serverEmailDispatch";
import { createServerNotifications } from "./serverNotifications";
import { createServerAllocators } from "./serverAllocators";
import { createServerStayAndReset } from "./serverStayAndReset";
import { createServerDomainHelpers } from "./serverDomainHelpers";
import { registerServerWebAndCrons } from "./serverWebAndCrons";
import { registerStateRoutes } from "../modules/state/state.routes";
import { registerPublicRoutes } from "../modules/public/public.routes";
import { registerGrcRoutes } from "../modules/grc/grc.routes";
import { registerInvoicesRoutes } from "../modules/invoices/invoices.routes";
import { registerHotelsRoutes } from "../modules/hotels/hotels.routes";
import { registerAuditLogsRoutes } from "../modules/audit-logs/auditLogs.routes";
import { registerCustomGuestsRoutes } from "../modules/guests/customGuests.routes";
import { registerReservationImportRoutes } from "../modules/stays/stays.import.routes";
import { registerOcrRoutes } from "../modules/ocr/ocr.routes";
import { registerBillingRoutes } from "../modules/billing/billing.routes";
import { registerPaymentsRoutes } from "../modules/payments/payments.routes";
import { registerPosRoutes } from "../modules/pos/pos.routes";
import { registerAuthRoutes } from "../modules/auth/auth.routes";
import { registerSubscriptionsRoutes } from "../modules/subscriptions/subscriptions.routes";
import { registerChannelManagerRoutes } from "../modules/channelManager/channelManager.routes";
import { registerSuperadminRoutes } from "../modules/superadmin/superadmin.routes";
import { registerSystemRoutes } from "../modules/system/system.routes";
import { registerTenantRoutes } from "../modules/tenant/tenant.routes";
import { registerNotificationsRoutes } from "../modules/notifications/notifications.routes";
import { registerBookingsRoutes } from "../modules/bookings/bookings.routes";
import { registerEmailRoutes } from "../modules/email/email.routes";
import { registerGuestServicesRoutes } from "../modules/guest-services/guestServices.routes";
import { registerLinenLaundryRoutes } from "../modules/laundry/linenLaundry.routes";
import { registerCouponRoutes } from "../modules/superadmin/coupons.routes";
import { registerFinanceRoutes } from "../modules/finance/finance.routes";
import { registerReportsRoutes } from "../modules/reports/reports.routes";
import { registerCronRoutes } from "../modules/cron/cron.routes";
import { registerPmsModulesRoutes } from "../modules/pms-modules/pmsModules.routes";
import { registerOtaRoutes } from "../modules/ota/ota.routes";
import { startAiosellAutoSyncWatcher } from "../modules/ota/aiosellAutoSync";
import { startAuditLogRetentionJob } from "../modules/audit-logs/auditLogs.repository";
import { registerAiRoutes } from "../modules/ai/ai.routes";
import { registerPlatformRoutes } from "../modules/platform/platform.routes";
import { registerWebsiteRoutes } from "../modules/website/website.routes";
import { registerSeoRoutes } from "../modules/seo/seo.routes";
import { registerAccountDeletionRoutes } from "../modules/platform/accountDeletion.routes";
import { registerPushRoutes } from "../modules/push/push.routes";



async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  // [v2] Set once the HTTP server listens (the startup DB check may need to stop it).
  let listeningServer: import("node:http").Server | null = null;

  // [v2] Platform layer (apps/api/src/platform/install.ts), installed before everything else: request ids,
  // structured access log + latency metrics, security headers / CORS allowlist, rate limits, request timeouts,
  // gzip for JSON, /api/health/live + /api/health/ready + /api/ready.
  const platform = installPlatform(app, { pingDb: () => pingDb(rawMongoDb) });

  // A reverse proxy that forwards /api onto an app that already mounts /api
  // produces /api/api/... . Collapse that before routing so the real handlers match.
  app.use((req, _res, next) => {
    const collapse = (value: string) => value.replace(/^\/api\/api(?=\/|$)/, "/api");
    if (typeof req.url === "string" && (req.url.startsWith("/api/api/") || req.url === "/api/api")) {
      req.url = collapse(req.url);
    }
    const original = (req as any).originalUrl;
    if (typeof original === "string" && (original.startsWith("/api/api/") || original === "/api/api")) {
      (req as any).originalUrl = collapse(original);
    }
    next();
  });

  // Redirect direct VPS IP:3005 browser navigation to canonical HTTPS domain (production port 3005 only)
  app.use((req, res, next) => {
    const isProdDirectStay = String(process.env.DIRECTSTAY_MODE || "").toLowerCase() === "production";
    const rawHost = String(req.headers.host || "").split(":")[0].trim();
    if (isProdDirectStay && PORT === 3005 && rawHost === "169.58.108.201" && !req.path.startsWith("/api/")) {
      return res.redirect(301, `https://directstay.online${req.originalUrl || "/"}`);
    }
    next();
  });

  // [v2] Request id, security headers, CORS and OPTIONS are handled by the platform layer above (same headers as
  // v1, plus an origin allowlist when CORS_ORIGINS is set). Kept here: the v1 cookie and the hot-path trace.
  app.use((req, res, next) => {
    const requestId = String((req as any).requestId || "");
    res.setHeader("Set-Cookie", "pms_backend_active=1; Path=/; SameSite=Lax");
    const isTrackedHotPath =
      req.method === "POST" &&
      (req.path === "/api/auth/login" ||
        req.path === "/api/billing/stays/checkin" ||
        req.path === "/api/payments/record" ||
        req.path === "/api/payments/refund" ||
        req.path.startsWith("/api/billing/checkout/"));
    if (isTrackedHotPath) {
      const startedAt = Date.now();
      res.on("finish", () => {
        const ms = Date.now() - startedAt;
        if (ms >= 800 || res.statusCode >= 400) {
          console.log(
            `[API_TRACE] reqId=${requestId} ${req.method} ${req.path} status=${res.statusCode} durationMs=${ms}`
          );
        }
      });
    }
    next();
  });

  app.use(express.json({ limit: "25mb" }));
  // [v2] Refuse MongoDB operators in query strings, and in login / public / v2 bodies.
  platform.afterBodyParser();

  // [v2] New modular API (routes -> service -> repository), sharing this server's DB connection and its session
  // registry (logout and expiry apply to /api/v2 immediately).
  const v2Sessions: SessionStore = {
    async find(token) {
      if (!activeSessions.has(token)) await hydrateSessionFromMongo(token);
      const sess = activeSessions.get(token);
      if (!sess) return null;
      return {
        username: sess.username,
        role: normalizeRole(sess.role),
        hotelId: sess.hotelId,
        isSuperAdmin: Boolean(sess.isSuperAdmin),
        expiresAt: sess.expiresAt,
      };
    },
  };
  const v2 = createV2Router({
    getDb: () => rawMongoDb,
    sessions: v2Sessions,
    metricsExtra: () => ({
      mongoPool: mongoPoolStats(),
      rateLimit: platform.rateLimitStats(),
      activeSessions: activeSessions.size,
      notificationStreams: sseClients.size,
      statePersistence: {
        storage: stateStorageMode(),
        flushPending: atlasFlushPending,
        flushRunning: atlasFlushRunning,
        ...(collectionStore ? { collections: collectionStore.stats() } : {}),
      },
    }),
  });
  app.use("/api/v2", v2.router);

  // Content-addressed media: large inline base64 images are served as /api/media/<sha1> and stored durably in the
  // media_blobs collection (src/server/mediaStore.ts). Responses use URLs; incoming URLs of blobs that are not
  // durable yet are turned back into data URIs so state never stores a dangling URL.
  function offloadDataUrisToMediaUrls(val: any): any {
    return offloadForResponse(rawMongoDb, val);
  }

  function rehydrateMediaUrlsToDataUris(val: any): any {
    return rehydrateNonDurable(val);
  }

  app.get("/api/media/:hash", async (req, res) => {
    const hash = String(req.params.hash || "").trim();
    try {
      const entry = await loadBlob(rawMongoDb, hash);
      if (!entry) {
        return res.status(404).end();
      }
      res.setHeader("Content-Type", entry.mime);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.send(entry.buf);
    } catch {
      return res.status(503).end();
    }
  });

  // Lightweight live build version endpoint so open browser tabs auto-load new frontend deployments without manual refresh
  app.get("/api/version", (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    let buildId = "";
    try {
      const htmlPath = path.join(WEB_ROOT, "dist", "index.html");
      if (fs.existsSync(htmlPath)) {
        const html = fs.readFileSync(htmlPath, "utf8");
        const match = html.match(/\/assets\/(index-[^"'\s?]+\.js)/);
        if (match && match[1]) {
          buildId = match[1];
        }
      }
    } catch {}
    // A test server (TEST_SITE_BANNER=true, never in production mode) tells the web app to show a "TEST SITE" strip.
    const testSite =
      /^(1|true|yes|on)$/i.test(String(process.env.TEST_SITE_BANNER || "").trim()) &&
      String(process.env.DIRECTSTAY_MODE || "").toLowerCase() !== "production";
    return res.json({ success: true, buildId, ...(testSite ? { testSite: true } : {}) });
  });

  app.use((req, _res, next) => {
    if (req.body && typeof req.body === "object" && hasNonDurableBlobs()) {
      req.body = rehydrateMediaUrlsToDataUris(req.body);
    }
    next();
  });


  const authAudit = createServerAuthAndAudit();
  const {
    activeSessions,
    revokedSessionTokens,
    persistSessionToMongo,
    deleteSessionFromMongo,
    normalizeRole,
    extractSessionToken,
    hydrateSessionFromMongo,
    resolveCallerIdentity,
    isCallerAuthorizedForHotel,
    parseAuditTimestampMs,
    sortAuditLogsNewestFirst,
    formatAuthoritativeActor,
    mergeAuditLogsAppendOnly,
    appendServerAuditLog,
    serverStartedAt,
    redactSensitiveData,
    systemLogs,
    recordSystemLog,
    ALLOWED_AUDIT_READ_ROLES,
  } = authAudit;

  // Initial background connection attempt to MongoDB Atlas + restore active sessions + warm state cache
  getMongoDatabase()
    .then(async (db) => {
      console.log(
        stateStorageMode() === "mysql"
          ? `✅ Connected to MySQL database: "${db.databaseName}" (state storage: mysql)`
          : `✅ Connected to MongoDB Atlas database: "${db.databaseName}" (state storage: ${stateStorageMode()})`
      );
      // Warm FULL_PMS_BACKUP into memory immediately so login & dashboard loads take <5ms.
      // [v2] Not in collection storage: the state is loaded on first use, never at startup.
      if (stateStorageMode() === "document") db.collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any })
        .then((doc) => {
          if (doc?.data) {
            offloadDataUrisToMediaUrls(doc.data);
            console.log(`⚡ In-memory PMS state & media cache warmed (${(doc.data.hotels || []).length} hotels, ${mediaBlobCount()} media blobs ready)`);
          }
        })
        .catch(() => {});
      if (stateStorageMode() !== "mysql") {
        try {
          await db
            .collection("invoices")
            .createIndex({ hotelId: 1, bookingId: 1 }, { background: true, name: "idx_hotel_booking_invoice" });
        } catch {}
      }
      try {
        const now = Date.now();
        const storedSessions = await db
          .collection("pms_sessions")
          .find({ expiresAt: { $gt: now } })
          .toArray();
        for (const s of storedSessions) {
          const tok = String(s.token || s._id || "");
          if (tok) {
            const restoredRole = String(s.role || "");
            const restoredUser = String(s.username || "");
            activeSessions.set(tok, {
              username: restoredUser,
              role: restoredRole,
              rawRole: s.rawRole ? String(s.rawRole) : restoredRole,
              hotelId: String(s.hotelId || ""),
              isSuperAdmin: Boolean(
                s.isSuperAdmin ||
                  normalizeRole(restoredRole) === "SuperAdmin"
              ),
              issuedAt: Number(s.issuedAt || now),
              expiresAt: Number(s.expiresAt || now + 3600_000),
            });
          }
        }
      } catch {}
    })
    .catch((err) => {
      // [v2] The database is in the other storage format: reading or writing it would lose data. Stop.
      if (err?.code === "storage_mode_mismatch") {
        console.error(`❌ ${err.message}`);
        void shutdown(listeningServer, { reason: "storage_mode_mismatch", exitCode: 1, drainMs: 1000 });
        return;
      }
      console.warn(`⚠️ Initial ${platformEnv().stateStorage === "mysql" ? "MySQL" : "MongoDB Atlas"} connection warning:`, err.message);
    });

  // API health checks
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", database: mongoDb ? "connected" : "disconnected" });
  });


  const emailDispatch = createServerEmailDispatch();
  const {
    emailDispatchHistory,
    isReservedSafeTestEmail,
    getEmailProviderConfig,
    dispatchEmailNotification,
  } = emailDispatch;

  const notifications = createServerNotifications({
    normalizeRole,
    resolveCallerIdentity,
  });
  const {
    sseClients,
    isNotificationAuthorizedForCaller,
    sanitizeNotificationForClient,
    broadcastSseEventToAuthorized,
    persistNotificationsBatch,
    TRUSTED_PLAN_PRICES,
    loadAllNotificationsFromDb,
    handleMarkAllRead,
    handleMarkOneRead,
  } = notifications;

  const allocators = createServerAllocators();
  const {
    ensureGrcRegistryIndex,
    resolveFinancialYearParts,
    parseGrcSeqNumber,
    allocateAtomicGrcFromDb,
    ensureInvoiceRegistryIndex,
    getRegistryMaxSeqForSeries,
    allocateAtomicInvoiceNumberFromDb,
  } = allocators;

  const stayAndReset = createServerStayAndReset(app, {
    resolveCallerIdentity,
    allocateAtomicGrcFromDb,
    allocateAtomicInvoiceNumberFromDb,
    getEmailProviderConfig,
  });
  const {
    pendingHotelCustomGuests,
    buildStayOpsDeps,
    resolveAuthorizedHotelRequest,
    handleStayOpsHttpError,
    handleCheckoutReviseRoute,
    handleInvoiceReissueRoute,
    handleUndoCheckoutRoute,
    isRateLimited,
    posHandoffNonces,
    passwordResetOtpStore,
    maskEmailAddress,
    lookupAccountForPasswordReset,
  } = stayAndReset;

  const domainHelpers = createServerDomainHelpers({
    resolveCallerIdentity,
    buildStayOpsDeps,
    handleStayOpsHttpError,
  });
  const {
    processedServiceAllocationRequestIds,
    processedServiceCreateRequestIds,
    verifyAuthorizedHotelStaffForService,
    processedFinanceIdempotencyKeys,
    verifyFinanceAccess,
    appendFinancialAuditLog,
    handleClosingRoute,
    SALES_EMAIL_ADMIN_ROLES,
    handleSaveDailySalesSchedule,
    ALLOWED_MODULE_COLLECTIONS,
    OTA_ROOM_TYPE_CATALOG,
    redactOtaLogPayload,
    ensureHotelOtaChannels,
    computeHotelInventoryMatrix,
    resolveHotelAiosellConfig,
  } = domainHelpers;

  const legacyRouteCtx = {
    ALLOWED_AUDIT_READ_ROLES,
    ALLOWED_MODULE_COLLECTIONS,
    OTA_ROOM_TYPE_CATALOG,
    PORT,
    SALES_EMAIL_ADMIN_ROLES,
    TRUSTED_PLAN_PRICES,
    activeSessions,
    allocateAtomicGrcFromDb,
    allocateAtomicInvoiceNumberFromDb,
    appendFinancialAuditLog,
    appendServerAuditLog,
    broadcastSseEventToAuthorized,
    buildStayOpsDeps,
    computeHotelInventoryMatrix,
    deleteSessionFromMongo,
    dispatchEmailNotification,
    emailDispatchHistory,
    ensureGrcRegistryIndex,
    ensureHotelOtaChannels,
    ensureInvoiceRegistryIndex,
    extractSessionToken,
    formatAuthoritativeActor,
    getEmailProviderConfig,
    getRegistryMaxSeqForSeries,
    handleCheckoutReviseRoute,
    handleClosingRoute,
    handleInvoiceReissueRoute,
    handleMarkAllRead,
    handleMarkOneRead,
    handleSaveDailySalesSchedule,
    handleStayOpsHttpError,
    handleUndoCheckoutRoute,
    isCallerAuthorizedForHotel,
    isNotificationAuthorizedForCaller,
    isRateLimited,
    loadAllNotificationsFromDb,
    lookupAccountForPasswordReset,
    maskEmailAddress,
    mergeAuditLogsAppendOnly,
    normalizeRole,
    offloadDataUrisToMediaUrls,
    parseGrcSeqNumber,
    passwordResetOtpStore,
    pendingHotelCustomGuests,
    persistNotificationsBatch,
    persistSessionToMongo,
    posHandoffNonces,
    processedFinanceIdempotencyKeys,
    processedServiceAllocationRequestIds,
    processedServiceCreateRequestIds,
    redactOtaLogPayload,
    resolveAuthorizedHotelRequest,
    resolveCallerIdentity,
    resolveFinancialYearParts,
    resolveHotelAiosellConfig,
    revokedSessionTokens,
    sanitizeNotificationForClient,
    serverStartedAt,
    sortAuditLogsNewestFirst,
    sseClients,
    systemLogs,
    verifyAuthorizedHotelStaffForService,
    verifyFinanceAccess,
  };
  void parseAuditTimestampMs;
  void redactSensitiveData;

  // [v2] Routes moved to apps/api/src/modules/*/*.routes.ts — registered before the /api logging middleware,
  // exactly where they were before the split
  registerStateRoutes(app, legacyRouteCtx, "early");
  registerPublicRoutes(app, legacyRouteCtx, "early");
  registerPushRoutes(app, legacyRouteCtx, "early");


  // Request & Error Monitoring Middleware for /api routes.
  // Also reload a persisted login if pm2 just restarted and memory is still empty.
  app.use("/api", async (req, res, next) => {
    const token = extractSessionToken(req);
    if (token && !activeSessions.has(token)) {
      await hydrateSessionFromMongo(token);
    }
    // [v2] Name the hotel / role on every log line and metric of this request.
    const logCtx = currentContext();
    if (logCtx && token) {
      const who = resolveCallerIdentity(req);
      logCtx.hotelId = who.hotelId || undefined;
      logCtx.userRole = who.role || undefined;
    }
    const start = Date.now();
    res.on("finish", () => {
      const loggedPath = String(req.originalUrl || req.url || req.path || "").split("?")[0];
      if (loggedPath === "/api/notifications/stream") return;
      const durationMs = Date.now() - start;
      const caller = resolveCallerIdentity(req);
      const status = res.statusCode;
      const level: SystemLogEntry["level"] =
        status >= 500
          ? "SERVER_ERROR"
          : status >= 400
          ? "VALIDATION_ERROR"
          : "INFO";
      recordSystemLog({
        level,
        method: req.method,
        path: loggedPath,
        statusCode: status,
        durationMs,
        role: caller.role || "anonymous",
        hotelId: caller.hotelId || "none",
        message: `${req.method} ${loggedPath} -> HTTP ${status} (${durationMs}ms)`,
      });
    });
    next();
  });

  registerStateRoutes(app, legacyRouteCtx, "main");
  registerPublicRoutes(app, legacyRouteCtx, "main");
  registerGrcRoutes(app, legacyRouteCtx, "main");
  registerInvoicesRoutes(app, legacyRouteCtx, "main");
  registerHotelsRoutes(app, legacyRouteCtx, "main");
  registerAuditLogsRoutes(app, legacyRouteCtx, "main");
  registerCustomGuestsRoutes(app, legacyRouteCtx, "main");
  registerReservationImportRoutes(app, legacyRouteCtx);
  registerOcrRoutes(app, legacyRouteCtx);
  registerBillingRoutes(app, legacyRouteCtx, "main");
  registerPaymentsRoutes(app, legacyRouteCtx, "main");
  registerPosRoutes(app, legacyRouteCtx, "main");
  registerAuthRoutes(app, legacyRouteCtx, "main");
  registerSubscriptionsRoutes(app, legacyRouteCtx, "main");
  registerChannelManagerRoutes(app, legacyRouteCtx);
  registerSuperadminRoutes(app, legacyRouteCtx, "main");
  registerSystemRoutes(app, legacyRouteCtx, "main");
  registerTenantRoutes(app, legacyRouteCtx, "main");
  registerNotificationsRoutes(app, legacyRouteCtx, "main");
  registerBookingsRoutes(app, legacyRouteCtx, "main");
  registerEmailRoutes(app, legacyRouteCtx, "main");
  registerGuestServicesRoutes(app, legacyRouteCtx, "main");
  registerLinenLaundryRoutes(app, legacyRouteCtx);
  registerCouponRoutes(app, legacyRouteCtx);
  registerFinanceRoutes(app, legacyRouteCtx, "main");
  registerReportsRoutes(app, legacyRouteCtx, "main");
  registerCronRoutes(app, legacyRouteCtx, "main");
  registerPmsModulesRoutes(app, legacyRouteCtx, "main");
  registerOtaRoutes(app, legacyRouteCtx, "main");
  const aiosellAutoSync = startAiosellAutoSyncWatcher({
    getSnapshot: () => memStateDoc,
    resolveHotelAiosellConfig,
    computeHotelInventoryMatrix,
    recordSyncLog: async (_hotelId, logEntry) => {
      await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const freshDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const freshData = freshDoc?.data || {};
        const nowIso = new Date().toISOString();
        freshData.otaSyncLogs = [logEntry, ...(Array.isArray(freshData.otaSyncLogs) ? freshData.otaSyncLogs : [])].slice(
          0,
          300
        );
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: freshData, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, freshData, new Set(["otaSyncLogs"]));
      });
    },
  });
  // Audit logs are kept for AUDIT_LOG_RETENTION_DAYS (default 3 days); older ones are deleted every few hours.
  const auditLogRetention = startAuditLogRetentionJob({ getDb: () => getMongoDatabase() });
  registerAiRoutes(app, legacyRouteCtx, "main");
  registerPlatformRoutes(app, legacyRouteCtx, "main");
  registerWebsiteRoutes(app, legacyRouteCtx, "main");
  registerAccountDeletionRoutes(app, legacyRouteCtx, "main");
  registerPushRoutes(app, legacyRouteCtx, "main");
  registerSeoRoutes(app, legacyRouteCtx);



  await registerServerWebAndCrons(app, {
    getEmailProviderConfig,
    isReservedSafeTestEmail,
    dispatchEmailNotification,
    buildStayOpsDeps,
  });

  // [v2] Errors (thrown, async, invalid JSON, too-large bodies) answer JSON in the caller's format instead of the
  // Express HTML page with a stack trace.
  app.use(errorHandler);

  const httpServer = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
  // Keep Node HTTP keepAliveTimeout strictly above Apache/Nginx reverse-proxy idle timeout (default Node 5s causes 502 races)
  listeningServer = httpServer;
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
  httpServer.requestTimeout = 120_000;

  // [v2] Graceful shutdown (PM2 reload / restart / deploy): stop taking requests, let running ones finish, end the
  // live streams, WAIT for state that was acknowledged but not yet written to MongoDB, then close the connection.
  // v1 was killed after PM2's default 1.6 s, which could drop the last background state write.
  onShutdown({
    name: "end-live-streams",
    phase: "beforeDrain",
    run: () => {
      for (const client of sseClients.values()) {
        try {
          client.res.write("retry: 3000\n\n");
          client.res.end();
        } catch {}
      }
      sseClients.clear();
      aiosellAutoSync.stop();
      auditLogRetention.stop();
      v2.events.closeAll();
    },
  });
  onShutdown({ name: "flush-pending-state", run: () => waitForPendingStateFlush(15_000), timeoutMs: 16_000 });
  onShutdown({ name: "close-mongodb", run: () => mongoClient?.close() });
  onShutdown({ name: "close-mysql", run: () => closeMySql() });
  installProcessHandlers(() => httpServer, platformEnv().shutdownDrainMs);
}

startServer();
