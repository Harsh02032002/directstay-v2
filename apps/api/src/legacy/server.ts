// Legacy server bootstrap: middleware, shared helpers and route registration. Module state and persistence live in
// ./core.ts and the routes in apps/api/src/modules/*/*.routes.ts (split by scripts/split-legacy-server/split.cjs).
import express from "express";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import nodemailer from "nodemailer";
import { Db } from "mongodb";
import { WEB_ROOT, REPO_ROOT } from "./webRoot";
import { createV2Router } from "./v2Bridge";
import { installPlatform } from "../platform/install";
import { installProcessHandlers, onShutdown, shutdown } from "../platform/lifecycle";
import { currentContext } from "../platform/requestContext";
import { errorHandler } from "../middleware/error.middleware";
import type { SessionStore } from "../middleware/auth.middleware";
import { pingDb, mongoPoolStats } from "../db/mongo";
import { env as platformEnv } from "../config/env";
import { getTrialExpiryWarningEmail, getSubscriptionExpiredEmail } from "../modules/email/email.service";
import { sha256 } from "@directstay/shared/lib/crypto";
import { InvoiceNumberSeries, InvoiceNumberingSettings, formatDynamicInvoiceNumber, resolveDynamicFinancialYear, getMaxSequenceForSeries } from "@directstay/shared/billing/invoiceNumbering";
import { getStateRevision, StateConflictError, IdempotencyConflictError } from "../db/statePersistence";
import { appendAuditLogDocs, findRecentAuditLogsForDedupe } from "../modules/audit-logs/auditLogs.repository";
import { startStateChangeWatcher } from "../realtime/liveStateEvents";
import { offloadForResponse, rehydrateNonDurable, hasNonDurableBlobs, loadBlob, mediaBlobCount } from "../modules/media/media.repository";
import { executeAuthoritativeCheckoutRevise, executeAuthoritativeInvoiceReissue, StayOperationDeps } from "../modules/stays/stays.service";
import { executeAuthoritativeUndoCheckout } from "../modules/payments/payments.service";
import { executeAuthoritativeDailyClosing } from "../modules/finance/finance.service";
import { runScheduledDailySalesEmailTick, saveHotelDailySalesSchedule } from "../jobs/dailySalesEmail.job";
import { IS_LOCAL_READONLY_SANDBOX, closeMySql, collectionStore, stateStorageMode, PasswordResetOtpRecord, atlasFlushPending, atlasFlushRunning, waitForPendingStateFlush, SseClient, TENANT_SCOPED_STATE_KEYS, ensureExistingColNames, generateServerAuditId, getMongoDatabase, isGenericActorLabel, memStateDoc, migrateAuditLogsOutOfState, migrateCustomGuestsOutOfState, migrateMediaOutOfState, mongoClient, mongoDb, normalizeAuditTimestampIso, pendingStateAuditLogs, rawMongoDb, requeueAuditLogsIntoState, sanitizeAuditText, setMemStateDoc, syncAllDomainCollections, withStateWriteLock } from "./core";
import { registerStateRoutes } from "../modules/state/state.routes";
import { registerPublicRoutes } from "../modules/public/public.routes";
import { registerGrcRoutes } from "../modules/grc/grc.routes";
import { registerInvoicesRoutes } from "../modules/invoices/invoices.routes";
import { registerHotelsRoutes } from "../modules/hotels/hotels.routes";
import { registerAuditLogsRoutes } from "../modules/audit-logs/auditLogs.routes";
import { registerCustomGuestsRoutes } from "../modules/guests/customGuests.routes";
import { registerBillingRoutes } from "../modules/billing/billing.routes";
import { registerPaymentsRoutes } from "../modules/payments/payments.routes";
import { registerPosRoutes } from "../modules/pos/pos.routes";
import { registerAuthRoutes } from "../modules/auth/auth.routes";
import { registerSubscriptionsRoutes } from "../modules/subscriptions/subscriptions.routes";
import { registerSuperadminRoutes } from "../modules/superadmin/superadmin.routes";
import { registerSystemRoutes } from "../modules/system/system.routes";
import { registerTenantRoutes } from "../modules/tenant/tenant.routes";
import { registerNotificationsRoutes } from "../modules/notifications/notifications.routes";
import { registerBookingsRoutes } from "../modules/bookings/bookings.routes";
import { registerEmailRoutes } from "../modules/email/email.routes";
import { registerGuestServicesRoutes } from "../modules/guest-services/guestServices.routes";
import { registerFinanceRoutes } from "../modules/finance/finance.routes";
import { registerReportsRoutes } from "../modules/reports/reports.routes";
import { registerCronRoutes } from "../modules/cron/cron.routes";
import { registerPmsModulesRoutes } from "../modules/pms-modules/pmsModules.routes";
import { registerOtaRoutes } from "../modules/ota/ota.routes";
import { registerAiRoutes } from "../modules/ai/ai.routes";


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

  // Redirect direct VPS IP:3005 browser navigation to canonical HTTPS domain
  app.use((req, res, next) => {
    const rawHost = String(req.headers.host || "").split(":")[0].trim();
    if (rawHost === "169.58.108.201" && !req.path.startsWith("/api/")) {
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
    return res.json({ success: true, buildId });
  });

  app.use((req, _res, next) => {
    if (req.body && typeof req.body === "object" && hasNonDurableBlobs()) {
      req.body = rehydrateMediaUrlsToDataUris(req.body);
    }
    next();
  });

  // Server-side Active Session Registry for RBAC & Token Invalidation
  const activeSessions = new Map<
    string,
    {
      username: string;
      role: string;
      rawRole?: string;
      hotelId: string;
      isSuperAdmin?: boolean;
      issuedAt: number;
      expiresAt: number;
    }
  >();

  async function persistSessionToMongo(
    token: string,
    sess: {
      username: string;
      role: string;
      rawRole?: string;
      hotelId: string;
      isSuperAdmin?: boolean;
      issuedAt: number;
      expiresAt: number;
    }
  ) {
    try {
      const db = await getMongoDatabase();
      await db.collection("pms_sessions").replaceOne(
        { _id: token as any },
        { _id: token as any, token, ...sess, updatedAt: new Date().toISOString() },
        { upsert: true }
      );
    } catch {}
  }

  async function deleteSessionFromMongo(token: string) {
    try {
      const db = await getMongoDatabase();
      await db.collection("pms_sessions").deleteOne({ _id: token as any });
    } catch {}
  }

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
      try {
        await db
          .collection("invoices")
          .createIndex({ hotelId: 1, bookingId: 1 }, { background: true, name: "idx_hotel_booking_invoice" });
      } catch {}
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
      console.warn("⚠️ Initial MongoDB Atlas connection warning:", err.message);
    });

  // API health checks
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", database: mongoDb ? "connected" : "disconnected" });
  });

  function normalizeRole(rawRole: string): string {
    const r = String(rawRole || "").trim().toLowerCase();
    if (!r) return "";
    if (r === "superadmin" || r === "super_admin") return "SuperAdmin";
    if (r === "owner" || r === "hotel_owner" || r === "hotelowner") return "Owner";
    if (
      r === "admin" ||
      r === "hotel_admin" ||
      r === "hoteladmin" ||
      r === "manager" ||
      r === "reception" ||
      r === "receptionist" ||
      r === "accountant" ||
      r === "accounts" ||
      r === "housekeeping"
    ) {
      return "Admin";
    }
    return rawRole;
  }

  function extractSessionToken(req: express.Request): string {
    const headerTok = String(req.headers["x-session-token"] || "").trim();
    if (headerTok) return headerTok;
    const authHeader = String(req.headers["authorization"] || "").trim();
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      return authHeader.slice(7).trim();
    }
    const queryTok = String(req.query.token || "").trim();
    if (queryTok) return queryTok;
    return "";
  }

  const revokedSessionTokens = new Set<string>();

  async function hydrateSessionFromMongo(token: string): Promise<boolean> {
    if (!token || activeSessions.has(token) || revokedSessionTokens.has(token)) {
      return activeSessions.has(token);
    }
    try {
      const db = await getMongoDatabase();
      const s = await db.collection("pms_sessions").findOne({ _id: token as any });
      if (!s) return false;
      const expiresAt = Number(s.expiresAt || 0);
      if (!expiresAt || Date.now() > expiresAt) {
        deleteSessionFromMongo(token).catch(() => {});
        return false;
      }
      const restoredRole = String(s.role || "");
      const restoredUser = String(s.username || "");
      activeSessions.set(token, {
        username: restoredUser,
        role: restoredRole,
        rawRole: s.rawRole ? String(s.rawRole) : restoredRole,
        hotelId: String(s.hotelId || ""),
        isSuperAdmin: Boolean(
          s.isSuperAdmin || normalizeRole(restoredRole) === "SuperAdmin"
        ),
        issuedAt: Number(s.issuedAt || Date.now()),
        expiresAt,
      });
      return true;
    } catch {
      return false;
    }
  }

  // Strictly verify caller identity via server-side activeSessions (sessions are persisted in MongoDB and restored on server start)
  function resolveCallerIdentity(req: express.Request): {
    authenticated: boolean;
    fromSession: boolean;
    role: string;
    rawRole: string;
    hotelId: string;
    username: string;
    isSuperAdmin?: boolean;
  } {
    const token = extractSessionToken(req);
    if (token && activeSessions.has(token)) {
      const sess = activeSessions.get(token)!;
      if (Date.now() > sess.expiresAt) {
        activeSessions.delete(token);
        deleteSessionFromMongo(token).catch(() => {});
        return {
          authenticated: false,
          fromSession: false,
          role: "",
          rawRole: "",
          hotelId: "",
          username: "",
        };
      }
      const isSuper = Boolean(
        sess.isSuperAdmin ||
          normalizeRole(sess.role) === "SuperAdmin"
      );
      const clientRequestedRole = normalizeRole(
        String(req.headers["x-user-role"] || req.query.role || "")
      );
      if (isSuper && clientRequestedRole === "SuperAdmin") {
        return {
          authenticated: true,
          fromSession: true,
          role: "SuperAdmin",
          rawRole: "SuperAdmin",
          hotelId: "SUPERADMIN",
          username: sess.username,
          isSuperAdmin: true,
        };
      }
      // [v2] SECURITY: v1 re-bound a session whose hotelId was empty or "hotel-1" to whatever hotel the browser
      // sent in x-hotel-id / body / query (and saved it), so such a session could open ANY hotel's data. A session's
      // hotel now comes only from login; a session without one is not authorised for any hotel.
      return {
        authenticated: true,
        fromSession: true,
        role: normalizeRole(sess.role),
        rawRole: sess.rawRole || sess.role,
        hotelId: sess.hotelId,
        username: sess.username,
        isSuperAdmin: isSuper,
      };
    }

    return {
      authenticated: false,
      fromSession: false,
      role: "",
      rawRole: "",
      hotelId: "",
      username: "",
    };
  }

  function isCallerAuthorizedForHotel(
    caller: {
      authenticated: boolean;
      role: string;
      hotelId: string;
      isSuperAdmin?: boolean;
    },
    targetHotelId: string
  ): boolean {
    if (!caller.authenticated) return false;
    if (caller.isSuperAdmin || caller.role === "SuperAdmin") return true;
    const cleanTarget = String(targetHotelId || "").trim();
    const cleanCaller = String(caller.hotelId || "").trim();
    if (!cleanTarget || !cleanCaller) return false;
    return cleanCaller === cleanTarget;
  }

  function parseAuditTimestampMs(dt?: string): number {
    if (!dt || typeof dt !== "string") return 0;
    const trimmed = dt.trim();
    const direct = Date.parse(trimmed);
    if (!isNaN(direct)) return direct;
    if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed)) {
      const iso = trimmed.replace(/\s+/, "T") + (trimmed.length === 16 ? ":00Z" : "Z");
      const p = Date.parse(iso);
      if (!isNaN(p)) return p;
    }
    return 0;
  }

  function sortAuditLogsNewestFirst(logs: any[]): any[] {
    if (!Array.isArray(logs)) return [];
    return [...logs].sort((a, b) => {
      const tB = parseAuditTimestampMs(b?.dateTime || b?.persistedAt);
      const tA = parseAuditTimestampMs(a?.dateTime || a?.persistedAt);
      if (tB !== tA) return tB - tA;
      return String(b?.id || "").localeCompare(String(a?.id || ""));
    });
  }

  function formatAuthoritativeActor(
    caller: {
      authenticated: boolean;
      fromSession?: boolean;
      username: string;
      role: string;
      rawRole: string;
    },
    rawLog?: any
  ): { performedBy: string; actorId: string; actorUsername: string; actorRole: string } {
    if (caller.authenticated && caller.fromSession) {
      const actorRole = caller.rawRole || caller.role || "Staff";
      const actorUsername = caller.username || actorRole;
      const actorId = String(rawLog?.actorId || `${actorRole.toLowerCase()}:${actorUsername}`);
      return {
        performedBy: `${actorUsername} (${actorRole})`,
        actorId,
        actorUsername,
        actorRole,
      };
    }

    if (caller.authenticated) {
      const actorRole = caller.rawRole || caller.role || rawLog?.actorRole || "Staff";
      const hasSpecificCallerName =
        caller.username &&
        caller.username.toLowerCase() !== actorRole.toLowerCase() &&
        !isGenericActorLabel(caller.username);
      const fallbackUser =
        rawLog?.actorUsername && !isGenericActorLabel(rawLog.actorUsername)
          ? String(rawLog.actorUsername).trim()
          : rawLog?.performedBy && !isGenericActorLabel(rawLog.performedBy)
          ? String(rawLog.performedBy)
              .replace(/\s*\([^)]*\)\s*$/, "")
              .trim()
          : "";
      const actorUsername = hasSpecificCallerName
        ? caller.username
        : fallbackUser || caller.username || actorRole;
      const actorId = String(rawLog?.actorId || `${actorRole.toLowerCase()}:${actorUsername}`);
      return {
        performedBy: `${actorUsername} (${actorRole})`,
        actorId,
        actorUsername,
        actorRole,
      };
    }

    const fallbackRole = String(rawLog?.actorRole || "System").trim();
    const fallbackUsername =
      rawLog?.actorUsername && !isGenericActorLabel(rawLog.actorUsername)
        ? String(rawLog.actorUsername).trim()
        : rawLog?.performedBy && !isGenericActorLabel(rawLog.performedBy)
        ? String(rawLog.performedBy)
            .replace(/\s*\([^)]*\)\s*$/, "")
            .trim()
        : fallbackRole;
    return {
      performedBy: `${fallbackUsername} (${fallbackRole})`,
      actorId: String(rawLog?.actorId || `system:${fallbackUsername}`),
      actorUsername: fallbackUsername,
      actorRole: fallbackRole,
    };
  }

  function mergeAuditLogsAppendOnly(params: {
    existingLogs: any[];
    incomingLogs: any[];
    caller: {
      authenticated: boolean;
      fromSession?: boolean;
      username: string;
      role: string;
      rawRole: string;
      hotelId: string;
    };
    isSuperAdminCaller: boolean;
  }): {
    mergedLogs: any[];
    newlyAdded: any[];
    crossHotelViolation?: string;
    immutabilityViolation?: string;
  } {
    const existingList: any[] = Array.isArray(params.existingLogs)
      ? params.existingLogs.filter((l) => l && l.id)
      : [];
    const incomingList: any[] = Array.isArray(params.incomingLogs)
      ? params.incomingLogs.filter((l) => l && typeof l === "object")
      : [];

    // If incomingLogs is empty, NEVER erase existing logs!
    if (incomingList.length === 0) {
      return { mergedLogs: existingList, newlyAdded: [] };
    }

    const existingById = new Map<string, any>();
    for (const item of existingList) {
      existingById.set(String(item.id), item);
    }

    const callerHotelId = params.caller.hotelId || "hotel-1";
    const newlyAdded: any[] = [];
    const nowIso = new Date().toISOString();
    let immutabilityViolation: string | undefined;

    for (const inc of incomingList) {
      const incId = inc.id ? String(inc.id).trim() : "";

      // Existing record check: audit logs are strictly immutable once persisted
      if (incId && existingById.has(incId)) {
        const orig = existingById.get(incId)!;
        if (
          (inc.action && String(inc.action) !== String(orig.action)) ||
          (inc.details && String(inc.details) !== String(orig.details)) ||
          (inc.hotelId && String(inc.hotelId) !== String(orig.hotelId))
        ) {
          if (!immutabilityViolation) {
            immutabilityViolation = `Forbidden: Existing audit log "${incId}" is immutable and cannot be modified.`;
          }
        }
        // Always keep original untouched
        continue;
      }

      // New audit log entry
      const actionStr = sanitizeAuditText(String(inc.action || "").trim());
      const detailsStr = sanitizeAuditText(String(inc.details || "").trim());
      if (!actionStr && !detailsStr) continue;

      const requestedHotelId = inc.hotelId ? String(inc.hotelId).trim() : "";
      if (
        !params.isSuperAdminCaller &&
        requestedHotelId &&
        callerHotelId &&
        requestedHotelId !== callerHotelId
      ) {
        return {
          mergedLogs: existingList,
          newlyAdded: [],
          crossHotelViolation: `Forbidden: Cross-hotel audit log write attempt by "${callerHotelId}" targeting "${requestedHotelId}".`,
        };
      }

      const effectiveHotelId = params.isSuperAdminCaller
        ? requestedHotelId || callerHotelId || "SUPERADMIN"
        : callerHotelId || requestedHotelId || "hotel-1";

      const isoTime = normalizeAuditTimestampIso(inc.dateTime);
      const incTimeMs = parseAuditTimestampMs(isoTime) || Date.now();
      const reqId = inc.requestId ? String(inc.requestId).trim() : "";

      // Deduplicate against existing logs and already-accepted logs in this batch
      const allReferenceLogs = [...newlyAdded, ...existingList];
      const isDuplicate = allReferenceLogs.some((ref) => {
        if (!ref) return false;
        const refHotel = ref.hotelId || "hotel-1";
        if (refHotel !== effectiveHotelId) return false;
        if (reqId && ref.requestId && String(ref.requestId) === reqId) return true;
        if (reqId && ref.requestId && String(ref.requestId) !== reqId) return false;
        const sameAction =
          String(ref.action || "")
            .trim()
            .toLowerCase() === actionStr.toLowerCase();
        const sameDetails = String(ref.details || "").trim() === detailsStr;
        if (sameAction && sameDetails) {
          const refTimeMs = parseAuditTimestampMs(ref.dateTime || ref.persistedAt);
          if (refTimeMs > 0 && Math.abs(incTimeMs - refTimeMs) < 5_000) {
            return true;
          }
        }
        return false;
      });

      if (isDuplicate) continue;

      const actorMeta = formatAuthoritativeActor(params.caller, inc);
      const finalId = incId || generateServerAuditId("AUD");

      const normalizedEntry = {
        id: finalId,
        hotelId: effectiveHotelId,
        action: actionStr || "System Action",
        performedBy: actorMeta.performedBy,
        actorId: actorMeta.actorId,
        actorUsername: actorMeta.actorUsername,
        actorRole: actorMeta.actorRole,
        entityType: inc.entityType ? String(inc.entityType).trim() : undefined,
        entityId: inc.entityId ? String(inc.entityId).trim() : undefined,
        outcome: inc.outcome === "failure" ? "failure" : "success",
        requestId: reqId || undefined,
        dateTime: isoTime,
        persistedAt: nowIso,
        details: detailsStr,
      };

      newlyAdded.push(normalizedEntry);
      existingById.set(finalId, normalizedEntry);
    }

    const mergedLogs = sortAuditLogsNewestFirst([...newlyAdded, ...existingList]);
    return { mergedLogs, newlyAdded, immutabilityViolation };
  }

  async function appendServerAuditLog(params: {
    hotelId: string;
    action: string;
    details: string;
    caller: {
      authenticated: boolean;
      fromSession?: boolean;
      username: string;
      role: string;
      rawRole: string;
      hotelId: string;
    };
    entityType?: string;
    entityId?: string;
    outcome?: "success" | "failure";
    requestId?: string;
    idPrefix?: string;
  }): Promise<any> {
    const db = await getMongoDatabase();
    const candidate = {
      id: generateServerAuditId(params.idPrefix || "AUD"),
      hotelId: params.hotelId,
      action: params.action,
      details: params.details,
      entityType: params.entityType,
      entityId: params.entityId,
      outcome: params.outcome || "success",
      requestId: params.requestId,
      dateTime: new Date().toISOString(),
    };
    let recentLogs: any[] = [];
    try {
      recentLogs = await findRecentAuditLogsForDedupe(db, {
        hotelId: params.hotelId,
        requestIds: params.requestId ? [params.requestId] : [],
        sinceIso: new Date(Date.now() - 10_000).toISOString(),
      });
    } catch {}
    const { newlyAdded } = mergeAuditLogsAppendOnly({
      existingLogs: [...pendingStateAuditLogs(params.hotelId), ...recentLogs],
      incomingLogs: [candidate],
      caller: params.caller,
      isSuperAdminCaller: params.caller.role === "SuperAdmin",
    });
    const persistedEntry = newlyAdded[0] || recentLogs[0] || candidate;
    if (newlyAdded.length > 0) {
      try {
        await appendAuditLogDocs(db, newlyAdded);
      } catch (err: any) {
        console.warn("[AuditLogs] append failed; parked in state for retry:", err?.message || err);
        requeueAuditLogsIntoState(newlyAdded);
      }
    }
    return persistedEntry;
  }

  // =========================================================================
  // PHASE 4: SYSTEM MONITORING, SANITIZED LOGGING & EMAIL DISPATCH INFRASTRUCTURE
  // =========================================================================
  const serverStartedAt = Date.now();
  const SENSITIVE_KEYS = new Set([
    "password",
    "ownerpassword",
    "token",
    "sessiontoken",
    "aadhaarnumber",
    "passportnumber",
    "pass",
    "apikey",
    "secret",
  ]);

  function redactSensitiveData(input: any, depth = 0): any {
    if (depth > 4 || input === null || input === undefined) return input;
    if (Array.isArray(input)) {
      return input.slice(0, 10).map((item) => redactSensitiveData(item, depth + 1));
    }
    if (typeof input === "object") {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(input)) {
        if (SENSITIVE_KEYS.has(k.toLowerCase())) {
          out[k] = "[REDACTED]";
        } else {
          out[k] = redactSensitiveData(v, depth + 1);
        }
      }
      return out;
    }
    return input;
  }

  interface SystemLogEntry {
    id: string;
    timestamp: string;
    level: "INFO" | "WARN" | "VALIDATION_ERROR" | "SERVER_ERROR";
    method: string;
    path: string;
    statusCode: number;
    durationMs: number;
    role: string;
    hotelId: string;
    message: string;
  }

  const systemLogs: SystemLogEntry[] = [];
  function recordSystemLog(entry: Omit<SystemLogEntry, "id" | "timestamp">) {
    const record: SystemLogEntry = {
      id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    systemLogs.unshift(record);
    if (systemLogs.length > 200) systemLogs.pop();

    if (entry.level === "SERVER_ERROR") {
      console.error(
        `[${record.timestamp}] [SERVER_ERROR] ${entry.method} ${entry.path} (${entry.statusCode}) [${entry.role || "anon"}@${entry.hotelId || "none"}]: ${entry.message}`
      );
    } else if (entry.level === "VALIDATION_ERROR") {
      console.warn(
        `[${record.timestamp}] [VALIDATION_ERROR] ${entry.method} ${entry.path} (${entry.statusCode}) [${entry.role || "anon"}@${entry.hotelId || "none"}]: ${entry.message}`
      );
    }
  }

  // [v2] Helpers of this function that the route modules use (getters, so nothing is read before it exists)
  const legacyRouteCtx = {
    get ALLOWED_AUDIT_READ_ROLES() {
      return ALLOWED_AUDIT_READ_ROLES;
    },
    get ALLOWED_MODULE_COLLECTIONS() {
      return ALLOWED_MODULE_COLLECTIONS;
    },
    get OTA_ROOM_TYPE_CATALOG() {
      return OTA_ROOM_TYPE_CATALOG;
    },
    get PORT() {
      return PORT;
    },
    get SALES_EMAIL_ADMIN_ROLES() {
      return SALES_EMAIL_ADMIN_ROLES;
    },
    get TRUSTED_PLAN_PRICES() {
      return TRUSTED_PLAN_PRICES;
    },
    get activeSessions() {
      return activeSessions;
    },
    get allocateAtomicGrcFromDb() {
      return allocateAtomicGrcFromDb;
    },
    get allocateAtomicInvoiceNumberFromDb() {
      return allocateAtomicInvoiceNumberFromDb;
    },
    get appendFinancialAuditLog() {
      return appendFinancialAuditLog;
    },
    get appendServerAuditLog() {
      return appendServerAuditLog;
    },
    get broadcastSseEventToAuthorized() {
      return broadcastSseEventToAuthorized;
    },
    get buildStayOpsDeps() {
      return buildStayOpsDeps;
    },
    get computeHotelInventoryMatrix() {
      return computeHotelInventoryMatrix;
    },
    get deleteSessionFromMongo() {
      return deleteSessionFromMongo;
    },
    get dispatchEmailNotification() {
      return dispatchEmailNotification;
    },
    get emailDispatchHistory() {
      return emailDispatchHistory;
    },
    get ensureGrcRegistryIndex() {
      return ensureGrcRegistryIndex;
    },
    get ensureHotelOtaChannels() {
      return ensureHotelOtaChannels;
    },
    get ensureInvoiceRegistryIndex() {
      return ensureInvoiceRegistryIndex;
    },
    get extractSessionToken() {
      return extractSessionToken;
    },
    get formatAuthoritativeActor() {
      return formatAuthoritativeActor;
    },
    get getEmailProviderConfig() {
      return getEmailProviderConfig;
    },
    get getRegistryMaxSeqForSeries() {
      return getRegistryMaxSeqForSeries;
    },
    get handleCheckoutReviseRoute() {
      return handleCheckoutReviseRoute;
    },
    get handleClosingRoute() {
      return handleClosingRoute;
    },
    get handleInvoiceReissueRoute() {
      return handleInvoiceReissueRoute;
    },
    get handleMarkAllRead() {
      return handleMarkAllRead;
    },
    get handleMarkOneRead() {
      return handleMarkOneRead;
    },
    get handleSaveDailySalesSchedule() {
      return handleSaveDailySalesSchedule;
    },
    get handleStayOpsHttpError() {
      return handleStayOpsHttpError;
    },
    get handleUndoCheckoutRoute() {
      return handleUndoCheckoutRoute;
    },
    get isCallerAuthorizedForHotel() {
      return isCallerAuthorizedForHotel;
    },
    get isNotificationAuthorizedForCaller() {
      return isNotificationAuthorizedForCaller;
    },
    get isRateLimited() {
      return isRateLimited;
    },
    get loadAllNotificationsFromDb() {
      return loadAllNotificationsFromDb;
    },
    get lookupAccountForPasswordReset() {
      return lookupAccountForPasswordReset;
    },
    get maskEmailAddress() {
      return maskEmailAddress;
    },
    get mergeAuditLogsAppendOnly() {
      return mergeAuditLogsAppendOnly;
    },
    get normalizeRole() {
      return normalizeRole;
    },
    get offloadDataUrisToMediaUrls() {
      return offloadDataUrisToMediaUrls;
    },
    get parseGrcSeqNumber() {
      return parseGrcSeqNumber;
    },
    get passwordResetOtpStore() {
      return passwordResetOtpStore;
    },
    get pendingHotelCustomGuests() {
      return pendingHotelCustomGuests;
    },
    get persistNotificationsBatch() {
      return persistNotificationsBatch;
    },
    get persistSessionToMongo() {
      return persistSessionToMongo;
    },
    get posHandoffNonces() {
      return posHandoffNonces;
    },
    get processedFinanceIdempotencyKeys() {
      return processedFinanceIdempotencyKeys;
    },
    get processedServiceAllocationRequestIds() {
      return processedServiceAllocationRequestIds;
    },
    get processedServiceCreateRequestIds() {
      return processedServiceCreateRequestIds;
    },
    get redactOtaLogPayload() {
      return redactOtaLogPayload;
    },
    get resolveAuthorizedHotelRequest() {
      return resolveAuthorizedHotelRequest;
    },
    get resolveCallerIdentity() {
      return resolveCallerIdentity;
    },
    get resolveFinancialYearParts() {
      return resolveFinancialYearParts;
    },
    get resolveHotelAiosellConfig() {
      return resolveHotelAiosellConfig;
    },
    get revokedSessionTokens() {
      return revokedSessionTokens;
    },
    get sanitizeNotificationForClient() {
      return sanitizeNotificationForClient;
    },
    get serverStartedAt() {
      return serverStartedAt;
    },
    get sortAuditLogsNewestFirst() {
      return sortAuditLogsNewestFirst;
    },
    get sseClients() {
      return sseClients;
    },
    get systemLogs() {
      return systemLogs;
    },
    get verifyAuthorizedHotelStaffForService() {
      return verifyAuthorizedHotelStaffForService;
    },
    get verifyFinanceAccess() {
      return verifyFinanceAccess;
    },
  };

  // [v2] Routes moved to apps/api/src/modules/*/*.routes.ts — registered before the /api logging middleware,
  // exactly where they were before the split
  registerStateRoutes(app, legacyRouteCtx, "early");
  registerPublicRoutes(app, legacyRouteCtx, "early");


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

  // =========================================================================
  // EMAIL NOTIFICATION SERVICE (ENV-CONFIGURED, DEDUPLICATED, NON-BLOCKING)
  // =========================================================================
  const sentEmailDedupeKeys = new Set<string>();
  // Back-off after SMTP failures so per-minute schedulers do not hammer the provider.
  // A provider rate-limit (e.g. Hostinger 451 "ratelimit") pauses ALL SMTP sends for a while;
  // any other failure only pauses retries of that same email key.
  const SMTP_RATE_LIMIT_COOLDOWN_MS = 30 * 60 * 1000;
  const SMTP_FAILED_KEY_COOLDOWN_MS = 30 * 60 * 1000;
  let smtpRateLimitedUntil = 0;
  const failedEmailKeyRetryAt = new Map<string, number>();
  const emailDispatchHistory: Array<{
    id: string;
    hotelId?: string;
    bookingId?: string;
    guestName?: string;
    roomNumber?: string;
    checkInDate?: string;
    checkOutDate?: string;
    totalAmount?: number;
    eventType: string;
    recipientEmail: string;
    subject: string;
    bodyPreview?: string;
    delivered: boolean;
    dryRun?: boolean;
    status: "delivered" | "logged_dry_run" | "skipped_unconfigured" | "skipped_duplicate" | "failed";
    reason?: string;
    timestamp: string;
  }> = [];

  function isReservedSafeTestEmail(email: string): boolean {
    const lower = String(email || "").trim().toLowerCase();
    return (
      /@(example\.(com|org|net)|localhost|test\.local)$/.test(lower) ||
      /\.(test|invalid|example)$/.test(lower) ||
      lower.startsWith("qa-test")
    );
  }

  function getEmailProviderConfig() {
    const webhookUrl = String(process.env.EMAIL_WEBHOOK_URL || "").trim();
    const smtpHost = String(process.env.SMTP_HOST || "smtp.hostinger.com").trim();
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const rawSecure = String(process.env.SMTP_SECURE ?? "").trim().toLowerCase();
    // Auto-derive TLS mode from port when SMTP_SECURE isn't explicitly set (465 = SSL, 587 = STARTTLS)
    const smtpSecure =
      rawSecure === "true" || rawSecure === "1"
        ? true
        : rawSecure === "false" || rawSecure === "0"
        ? false
        : smtpPort === 465;
    const smtpUser = String(process.env.SMTP_USER || "mail@directstay.online").trim();
    const smtpPass = String(process.env.SMTP_PASS || "").trim();
    const smtpFrom = String(
      process.env.SMTP_FROM || `"DirectStay Cloud PMS" <${smtpUser}>`
    ).trim();
    const configured = Boolean(webhookUrl || (smtpHost && smtpUser && smtpPass));
    return {
      configured,
      provider: webhookUrl ? "webhook" : smtpHost ? "smtp" : "none",
      webhookUrl,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPass,
      smtpFrom,
    };
  }

  async function dispatchEmailNotification(params: {
    hotelId?: string;
    bookingId?: string;
    guestName?: string;
    roomNumber?: string;
    checkInDate?: string;
    checkOutDate?: string;
    totalAmount?: number;
    eventType: string;
    recipientEmail: string;
    subject: string;
    textBody: string;
    htmlBody?: string;
    dedupeKey?: string;
    dryRun?: boolean;
    forceResend?: boolean;
  }): Promise<{ delivered: boolean; dryRun?: boolean; status: string; reason?: string; entry?: any }> {
    const email = String(params.recipientEmail || "").trim();
    if (!email) {
      return { delivered: false, status: "skipped_unconfigured", reason: "No recipient email address" };
    }
    const key = params.dedupeKey || `${params.hotelId || "global"}:${params.eventType}:${email}:${params.bookingId || params.subject}`;
    if (!params.forceResend && sentEmailDedupeKeys.has(key)) {
      return { delivered: false, status: "skipped_duplicate", reason: "Duplicate email suppressed" };
    }

    const effectiveDryRun = Boolean(params.dryRun || isReservedSafeTestEmail(email));
    if (effectiveDryRun) {
      sentEmailDedupeKeys.add(key);
      const entry = {
        id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hotelId: params.hotelId,
        bookingId: params.bookingId,
        guestName: params.guestName,
        roomNumber: params.roomNumber,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        totalAmount: params.totalAmount,
        eventType: params.eventType,
        recipientEmail: email,
        subject: params.subject,
        bodyPreview: String(params.textBody || "").slice(0, 500),
        delivered: false,
        dryRun: true,
        status: "logged_dry_run" as const,
        reason: "Dry-run / non-production safe mode active — external customer email suppressed",
        timestamp: new Date().toISOString(),
      };
      emailDispatchHistory.unshift(entry);
      if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
      return { delivered: false, dryRun: true, status: entry.status, reason: entry.reason, entry };
    }

    const cfg = getEmailProviderConfig();
    if (!cfg.configured) {
      sentEmailDedupeKeys.add(key);
      const entry = {
        id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hotelId: params.hotelId,
        bookingId: params.bookingId,
        guestName: params.guestName,
        roomNumber: params.roomNumber,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        totalAmount: params.totalAmount,
        eventType: params.eventType,
        recipientEmail: email,
        subject: params.subject,
        bodyPreview: String(params.textBody || "").slice(0, 500),
        delivered: false,
        dryRun: false,
        status: "skipped_unconfigured" as const,
        reason: "SMTP_HOST/SMTP_USER/SMTP_PASS or EMAIL_WEBHOOK_URL env vars not configured",
        timestamp: new Date().toISOString(),
      };
      emailDispatchHistory.unshift(entry);
      if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
      return { delivered: false, status: entry.status, reason: entry.reason, entry };
    }

    try {
      if (cfg.webhookUrl) {
        const resp = await fetch(cfg.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: cfg.smtpFrom,
            to: email,
            subject: params.subject,
            text: params.textBody,
            html: params.htmlBody,
            eventType: params.eventType,
            bookingId: params.bookingId,
            hotelId: params.hotelId,
          }),
        });
        if (!resp.ok) {
          throw new Error(`Email webhook returned HTTP ${resp.status}`);
        }
        sentEmailDedupeKeys.add(key);
        const entry = {
          id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: params.hotelId,
          bookingId: params.bookingId,
          guestName: params.guestName,
          roomNumber: params.roomNumber,
          checkInDate: params.checkInDate,
          checkOutDate: params.checkOutDate,
          totalAmount: params.totalAmount,
          eventType: params.eventType,
          recipientEmail: email,
          subject: params.subject,
          bodyPreview: String(params.textBody || "").slice(0, 500),
          delivered: true,
          dryRun: false,
          status: "delivered" as const,
          timestamp: new Date().toISOString(),
        };
        emailDispatchHistory.unshift(entry);
        if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
        return { delivered: true, status: "delivered", entry };
      }

      if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
        const nowMs = Date.now();
        const keyRetryAt = failedEmailKeyRetryAt.get(key) || 0;
        if (nowMs < smtpRateLimitedUntil || (!params.forceResend && nowMs < keyRetryAt)) {
          const retryAt = Math.max(smtpRateLimitedUntil, params.forceResend ? 0 : keyRetryAt);
          return {
            delivered: false,
            status: "failed",
            reason: `SMTP sending paused after a recent failure; next attempt after ${new Date(retryAt).toISOString()}`,
          };
        }
        const sendViaSmtp = async (port: number, secure: boolean) => {
          const transporter = nodemailer.createTransport({
            host: cfg.smtpHost,
            port,
            secure,
            ...(secure ? {} : { requireTLS: true }),
            auth: {
              user: cfg.smtpUser,
              pass: cfg.smtpPass,
            },
            tls: {
              servername: cfg.smtpHost,
              rejectUnauthorized: false,
            },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
          });
          return transporter.sendMail({
            from: cfg.smtpFrom,
            to: email,
            subject: params.subject,
            text: params.textBody,
            html: params.htmlBody || undefined,
          });
        };

        try {
          const primaryPort = cfg.smtpPort || 465;
          let info: any;
          try {
            info = await sendViaSmtp(primaryPort, cfg.smtpSecure);
          } catch (firstErr: any) {
            const msg = String(firstErr?.message || "");
            const canRetryAltPort =
              (primaryPort === 465 || primaryPort === 587) &&
              /connection closed|econnreset|wrong version|greeting never received|etimedout|socket/i.test(msg);
            if (!canRetryAltPort) throw firstErr;
            const altPort = primaryPort === 465 ? 587 : 465;
            const altSecure = altPort === 465;
            info = await sendViaSmtp(altPort, altSecure);
          }

          sentEmailDedupeKeys.add(key);
          failedEmailKeyRetryAt.delete(key);
          const entry = {
            id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hotelId: params.hotelId,
            bookingId: params.bookingId,
            guestName: params.guestName,
            roomNumber: params.roomNumber,
            checkInDate: params.checkInDate,
            checkOutDate: params.checkOutDate,
            totalAmount: params.totalAmount,
            eventType: params.eventType,
            recipientEmail: email,
            subject: params.subject,
            bodyPreview: String(params.textBody || "").slice(0, 500),
            delivered: true,
            dryRun: false,
            status: "delivered" as const,
            messageId: info.messageId,
            timestamp: new Date().toISOString(),
          };
          emailDispatchHistory.unshift(entry);
          if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
          return { delivered: true, status: "delivered", entry };
        } catch (smtpErr: any) {
          const smtpErrMsg = String(smtpErr?.message || "");
          const isRateLimited = /ratelimit|rate limit|too many|\b451\b|\b421\b/i.test(smtpErrMsg);
          if (isRateLimited) {
            const wasPaused = Date.now() < smtpRateLimitedUntil;
            smtpRateLimitedUntil = Date.now() + SMTP_RATE_LIMIT_COOLDOWN_MS;
            if (!wasPaused) {
              console.warn(
                `[Hostinger SMTP] Provider rate limit hit; pausing all SMTP sends for ${SMTP_RATE_LIMIT_COOLDOWN_MS / 60000} min:`,
                smtpErrMsg
              );
            }
          } else {
            console.warn("[Hostinger SMTP] Email notification dispatch error:", smtpErrMsg);
          }
          failedEmailKeyRetryAt.set(key, Date.now() + SMTP_FAILED_KEY_COOLDOWN_MS);
          if (failedEmailKeyRetryAt.size > 2000) {
            const cutoff = Date.now();
            for (const [k, t] of failedEmailKeyRetryAt) if (t <= cutoff) failedEmailKeyRetryAt.delete(k);
          }
          const entry = {
            id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hotelId: params.hotelId,
            bookingId: params.bookingId,
            guestName: params.guestName,
            roomNumber: params.roomNumber,
            checkInDate: params.checkInDate,
            checkOutDate: params.checkOutDate,
            totalAmount: params.totalAmount,
            eventType: params.eventType,
            recipientEmail: email,
            subject: params.subject,
            bodyPreview: String(params.textBody || "").slice(0, 500),
            delivered: false,
            dryRun: false,
            status: "failed" as const,
            reason: `Hostinger SMTP dispatch error: ${smtpErr.message}`,
            timestamp: new Date().toISOString(),
          };
          emailDispatchHistory.unshift(entry);
          if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
          return { delivered: false, status: "failed", reason: entry.reason, entry };
        }
      }

      return {
        delivered: false,
        status: "skipped_unconfigured",
        reason: "No email transport provider configured",
      };
    } catch (err: any) {
      const entry = {
        id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hotelId: params.hotelId,
        bookingId: params.bookingId,
        guestName: params.guestName,
        roomNumber: params.roomNumber,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        totalAmount: params.totalAmount,
        eventType: params.eventType,
        recipientEmail: email,
        subject: params.subject,
        bodyPreview: String(params.textBody || "").slice(0, 500),
        delivered: false,
        dryRun: false,
        status: "failed" as const,
        reason: err?.message || "Email provider error",
        timestamp: new Date().toISOString(),
      };
      emailDispatchHistory.unshift(entry);
      if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
      return { delivered: false, status: "failed", reason: entry.reason, entry };
    }
  }

  const sseClients = new Map<string, SseClient>();
  const recentNotificationDedupeMap = new Map<string, number>();

  function isNotificationAuthorizedForCaller(
    notif: any,
    callerRole: string,
    callerHotelId: string
  ): boolean {
    if (!notif || !callerRole) return false;
    const role = normalizeRole(callerRole);

    if (role === "SuperAdmin") {
      return notif.hotelId === "SUPERADMIN" || notif.recipientRole === "SuperAdmin";
    }

    // Strict tenant isolation: hotel users can ONLY access notifications for their own hotelId
    if (!callerHotelId || notif.hotelId !== callerHotelId) {
      return false;
    }
    if (notif.recipientRole === "SuperAdmin") {
      return false;
    }
    if (role === "Owner") {
      return notif.recipientRole === "Owner" || notif.recipientRole === "All";
    }
    // Admin / Hotel operational staff
    return notif.recipientRole === "Admin" || notif.recipientRole === "All";
  }

  function sanitizeNotificationForClient(notif: any) {
    if (!notif || typeof notif !== "object") return notif;
    const { _id, password, ownerPassword, aadhaarNumber, passportNumber, ...safe } = notif;
    return safe;
  }

  function broadcastSseEventToAuthorized(
    eventName: string,
    notifOrPayload: any,
    targetCheck: (client: SseClient) => boolean
  ) {
    const payloadStr = JSON.stringify(notifOrPayload);
    for (const [clientId, client] of sseClients.entries()) {
      try {
        if (targetCheck(client)) {
          client.res.write(`event: ${eventName}\ndata: ${payloadStr}\n\n`);
        }
      } catch {
        sseClients.delete(clientId);
      }
    }
  }

  async function persistNotificationsBatch(
    db: Db,
    newNotifications: any[]
  ): Promise<any[]> {
    if (!Array.isArray(newNotifications) || newNotifications.length === 0) return [];

    const now = Date.now();
    const accepted: any[] = [];

    for (const raw of newNotifications) {
      if (!raw || !raw.title || !raw.message) continue;
      const dedupeKey =
        raw.dedupeKey ||
        `${raw.hotelId || "SUPERADMIN"}:${raw.recipientRole || "All"}:${raw.type || "system"}:${raw.entityId || ""}:${raw.title}`;
      const lastTime = recentNotificationDedupeMap.get(dedupeKey);
      if (lastTime && now - lastTime < 60_000) {
        continue; // Suppress duplicate within 60s window
      }
      recentNotificationDedupeMap.set(dedupeKey, now);

      const formattedNotif = {
        id: String(raw.id || `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
        hotelId: String(raw.hotelId || "SUPERADMIN"),
        recipientRole: raw.recipientRole || "All",
        title: String(raw.title).trim(),
        message: String(raw.message).trim(),
        type: raw.type || "system",
        severity: raw.severity || "info",
        isRead: Boolean(raw.isRead),
        createdAt:
          raw.createdAt || new Date().toISOString().replace("T", " ").slice(0, 16),
        linkPath: raw.linkPath || undefined,
        entityId: raw.entityId ? String(raw.entityId) : undefined,
        dedupeKey,
      };
      accepted.push(formattedNotif);
    }

    if (accepted.length === 0) return [];

    // 1. Update FULL_PMS_BACKUP.data.notifications first (instant write-through cache)
    const stateDoc = await db
      .collection("pms_app_state")
      .findOne({ _id: "FULL_PMS_BACKUP" as any });
    if (stateDoc && stateDoc.data) {
      const existingList: any[] = Array.isArray(stateDoc.data.notifications)
        ? stateDoc.data.notifications
        : [];
      const existingIds = new Set(existingList.map((item) => item?.id));
      const toPrepend = accepted.filter((item) => !existingIds.has(item.id));
      if (toPrepend.length > 0) {
        const mergedList = [...toPrepend, ...existingList].slice(0, 500);
        await db.collection("pms_app_state").updateOne(
          { _id: "FULL_PMS_BACKUP" as any },
          {
            $set: {
              "data.notifications": mergedList,
              updatedAt: new Date().toISOString(),
            },
          }
        );
      }
    }

    // 2. Async mirror to `notifications` collection if available
    ensureExistingColNames(db)
      .then((names) => {
        if (!names.has("notifications")) return;
        const col = db.collection("notifications");
        const ops = accepted.map((n) => ({
          replaceOne: {
            filter: { _id: n.id as any },
            replacement: { ...n, _id: n.id as any, updatedAt: new Date().toISOString() },
            upsert: true,
          },
        }));
        return col.bulkWrite(ops, { ordered: false });
      })
      .catch(() => {});

    // 3. Broadcast each persisted notification ONLY to authorized SSE recipients
    for (const notif of accepted) {
      const clean = sanitizeNotificationForClient(notif);
      broadcastSseEventToAuthorized("notification", clean, (client) =>
        isNotificationAuthorizedForCaller(clean, client.role, client.hotelId)
      );
    }

    return accepted;
  }

  // ---------------------------------------------------------------------------
  // Atomic Concurrency-Safe GRC Sequence Generation & DB-Level Unique Registry
  // ---------------------------------------------------------------------------
  let grcRegistryIndexPromise: Promise<void> | null = null;
  const ensureGrcRegistryIndex = async (db: any): Promise<void> => {
    if (!grcRegistryIndexPromise) {
      grcRegistryIndexPromise = db
        .collection("grc_registry")
        .createIndex(
          { hotelId: 1, grcNumberUpper: 1 },
          { unique: true, name: "uniq_hotel_grc_number" }
        )
        .then(() => {})
        .catch((err: any) => {
          grcRegistryIndexPromise = null;
          throw err;
        });
    }
    return grcRegistryIndexPromise;
  };

  const resolveFinancialYearParts = (
    date: Date = new Date(),
    explicitFy?: string | null
  ): { fyLabel: string; fyShortYear: string } => {
    const rawFy = String(explicitFy || "").trim();
    if (rawFy) {
      const m4 = rawFy.match(/^(\d{4})-(\d{2})$/);
      if (m4) return { fyLabel: rawFy, fyShortYear: m4[1].slice(-2) };
      const m2 = rawFy.match(/^(\d{2})$/);
      if (m2) {
        const y4 = 2000 + Number(m2[1]);
        return { fyLabel: `${y4}-${String((y4 + 1) % 100).padStart(2, "0")}`, fyShortYear: m2[1] };
      }
      return { fyLabel: rawFy, fyShortYear: rawFy };
    }
    const y = date.getFullYear();
    const startYear = date.getMonth() >= 3 ? y : y - 1;
    const fyShortYear = String(startYear % 100).padStart(2, "0");
    const nextShort = String((startYear + 1) % 100).padStart(2, "0");
    return { fyLabel: `${startYear}-${nextShort}`, fyShortYear };
  };

  const parseGrcSeqNumber = (grc: unknown): number => {
    const s = String(grc || "").trim();
    if (!s) return 0;
    const slash = s.match(/\/(\d+)\/\d{2,4}(?:-\d{2})?$/);
    const tail = s.match(/(\d+)$/);
    const v = slash ? Number(slash[1]) : tail ? Number(tail[1]) : 0;
    return Number.isFinite(v) && v < 100000000 ? v : 0;
  };

  // Counters only ever grow ($max/$inc), so once this process has floored a counter to N, flooring it again to
  // <= N is a no-op round trip we can skip. Uniqueness is still enforced by the unique registry inserts below.
  const counterFloorCache = new Map<string, number>();
  // Highest invoice_registry sequence seen per series (refreshed from MongoDB on any number collision)
  const invoiceRegistryMaxCache = new Map<string, number>();

  const allocateAtomicGrcFromDb = async (
    db: any,
    opts: {
      hotelId: string;
      prefix?: string;
      financialYear?: string;
      yr2?: string;
      existingMaxSeq?: number;
      minSeq?: number;
      checkinId?: string | null;
      bookingId?: string | null;
      existingUsedSet?: Set<string>;
    }
  ): Promise<{ grcNumber: string; sequence: number; financialYear: string }> => {
    await ensureGrcRegistryIndex(db);
    const cleanPrefix = String(opts.prefix || "GRC").replace(/[-/\s]+$/, "") || "GRC";
    const fyParts = resolveFinancialYearParts(new Date(), opts.financialYear || opts.yr2);
    const fyLabel = fyParts.fyLabel;
    const yr2 = opts.yr2 ? String(opts.yr2) : fyParts.fyShortYear;
    const counterId = `${opts.hotelId}:GRC:${fyLabel}`;
    const floorSeq = Math.max(0, Number(opts.minSeq || 1) - 1, Number(opts.existingMaxSeq || 0));

    // Atomically floor counter at >= floorSeq without ever decreasing an active counter (skipped when this
    // process already floored it at least that high)
    if (floorSeq > (counterFloorCache.get(counterId) ?? -1)) {
      try {
        await db.collection("grc_counters").updateOne(
          { _id: counterId as any },
          {
            $max: { seq: floorSeq },
            $setOnInsert: {
              hotelId: opts.hotelId,
              prefix: cleanPrefix,
              financialYear: fyLabel,
              yr2,
              createdAt: new Date().toISOString(),
            },
          },
          { upsert: true }
        );
      } catch (upsertErr: any) {
        if (upsertErr?.code === 11000) {
          await db.collection("grc_counters").updateOne(
            { _id: counterId as any },
            { $max: { seq: floorSeq } }
          );
        } else {
          throw upsertErr;
        }
      }
      counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, floorSeq));
    }
    let grcFloorRefreshed = false;

    for (let attempt = 0; attempt < 50; attempt++) {
      const updated = await db.collection("grc_counters").findOneAndUpdate(
        { _id: counterId as any },
        {
          $inc: { seq: 1 },
          $set: {
            hotelId: opts.hotelId,
            prefix: cleanPrefix,
            financialYear: fyLabel,
            yr2,
            updatedAt: new Date().toISOString(),
          },
        },
        { upsert: true, returnDocument: "after" }
      );
      const seqDoc = updated && typeof updated === "object" && "value" in updated ? (updated as any).value : updated;
      const seq = Number(seqDoc?.seq || floorSeq + 1);
      counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, seq));
      const candidate = `${cleanPrefix}/${seq}/${yr2}`;
      const upper = candidate.toUpperCase();

      // Server-side duplicate validation against historical records + active registry
      if (opts.existingUsedSet?.has(upper)) {
        continue;
      }

      try {
        await db.collection("grc_registry").insertOne({
          hotelId: opts.hotelId,
          grcNumber: candidate,
          grcNumberUpper: upper,
          financialYear: fyLabel,
          sequence: seq,
          checkinId: opts.checkinId || null,
          bookingId: opts.bookingId || null,
          createdAt: new Date().toISOString(),
        });
        opts.existingUsedSet?.add(upper);
        return { grcNumber: candidate, sequence: seq, financialYear: fyLabel };
      } catch (insErr: any) {
        if (insErr?.code === 11000) {
          // Another concurrent request or historical record claimed this exact GRC — advance atomically
          opts.existingUsedSet?.add(upper);
          if (!grcFloorRefreshed && floorSeq > seq) {
            // The counter is behind our floor (e.g. counter doc was reset): re-apply the floor once, as the
            // uncached code did on every call.
            grcFloorRefreshed = true;
            await db.collection("grc_counters").updateOne({ _id: counterId as any }, { $max: { seq: floorSeq } });
            counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, floorSeq));
          }
          continue;
        }
        throw insErr;
      }
    }
    throw new Error("Unable to allocate unique GRC number after 50 atomic attempts.");
  };

  // =========================================================================
  // DYNAMIC GST & NON-GST INVOICE NUMBERING (Atomic MongoDB Counters + Registry)
  // Independent per (hotelId, series: 'GST' | 'NON_GST', financialYear).
  // Concurrency-safe across simultaneous multi-staff billing; never reuses
  // cancelled/superseded numbers; never mutates historical invoices.
  // =========================================================================
  let invoiceRegistryIndexReady = false;
  const ensureInvoiceRegistryIndex = async (db: Db) => {
    if (invoiceRegistryIndexReady) return;
    try {
      await db
        .collection("invoice_registry")
        .createIndex({ hotelId: 1, invoiceNumberUpper: 1 }, { unique: true, name: "uniq_hotel_invoice_number" });
      await db
        .collection("invoice_registry")
        .createIndex({ hotelId: 1, series: 1, financialYear: 1 }, { name: "idx_hotel_series_fy" });
      invoiceRegistryIndexReady = true;
    } catch {
      // Ignore if index already exists with equivalent keys
      invoiceRegistryIndexReady = true;
    }
  };

  const getRegistryMaxSeqForSeries = async (
    db: Db,
    opts: {
      hotelId: string;
      series: InvoiceNumberSeries;
      prefix: string;
      financialYear: string;
      autoResetOnFinancialYear: boolean;
    }
  ): Promise<number> => {
    const filter: Record<string, any> = {
      hotelId: opts.hotelId,
      series: opts.series,
      prefix: opts.prefix,
    };
    if (opts.autoResetOnFinancialYear) {
      filter.financialYear = opts.financialYear;
    }
    const topDoc = await db
      .collection("invoice_registry")
      .find(filter)
      .sort({ sequence: -1 })
      .limit(1)
      .next();
    return Math.max(0, Number(topDoc?.sequence || 0));
  };

  const allocateAtomicInvoiceNumberFromDb = async (
    db: Db,
    opts: {
      hotelId: string;
      series: InvoiceNumberSeries;
      settings: InvoiceNumberingSettings;
      existingInvoices?: any[];
      invoiceId?: string | null;
      bookingId?: string | null;
      suffix?: string;
      exemptionReason?: string;
      allocatedBy?: string;
      date?: Date;
    }
  ): Promise<{ invoiceNumber: string; sequence: number; financialYear: string; series: InvoiceNumberSeries }> => {
    await ensureInvoiceRegistryIndex(db);
    const targetDate = opts.date && !Number.isNaN(opts.date.getTime()) ? opts.date : new Date();
    const fy = resolveDynamicFinancialYear(
      targetDate,
      opts.settings.financialYearStartMonth,
      opts.settings.financialYearLabel
    );
    const seriesPrefix = opts.series === "GST" ? opts.settings.gstPrefix : opts.settings.nonGstPrefix;
    const startNum = opts.series === "GST" ? opts.settings.gstStartingNumber : opts.settings.nonGstStartingNumber;
    const counterScope = opts.settings.autoResetOnFinancialYear ? fy.fyLabel : "CONTINUOUS";
    const counterId = `${opts.hotelId}:${opts.series}:${counterScope}`;

    const scanned = getMaxSequenceForSeries({
      existingInvoices: opts.existingInvoices || [],
      series: opts.series,
      settings: opts.settings,
      hotelId: opts.hotelId,
      date: targetDate,
    });
    const registryQuery = {
      hotelId: opts.hotelId,
      series: opts.series,
      prefix: seriesPrefix,
      financialYear: fy.fyLabel,
      autoResetOnFinancialYear: opts.settings.autoResetOnFinancialYear,
    };
    const registryCacheKey = `${opts.hotelId}|${opts.series}|${seriesPrefix}|${
      opts.settings.autoResetOnFinancialYear ? fy.fyLabel : "ALL"
    }`;
    let registryMaxSeq = invoiceRegistryMaxCache.get(registryCacheKey);
    if (registryMaxSeq === undefined) {
      registryMaxSeq = await getRegistryMaxSeqForSeries(db, registryQuery);
      invoiceRegistryMaxCache.set(registryCacheKey, registryMaxSeq);
    }

    const floorSeq = Math.max(0, startNum - 1, scanned.maxSequence, registryMaxSeq);
    const nowIso = new Date().toISOString();

    // Atomically floor counter at >= floorSeq without ever decreasing an active counter (skipped when this
    // process already floored it at least that high)
    if (floorSeq > (counterFloorCache.get(counterId) ?? -1)) {
      try {
        await db.collection("invoice_counters").updateOne(
          { _id: counterId as any },
          {
            $max: { seq: floorSeq },
            $setOnInsert: {
              hotelId: opts.hotelId,
              series: opts.series,
              financialYear: fy.fyLabel,
              counterScope,
              prefix: seriesPrefix,
              padding: opts.settings.numberPadding,
              createdAt: nowIso,
            },
          },
          { upsert: true }
        );
      } catch (upsertErr: any) {
        if (upsertErr?.code === 11000) {
          await db.collection("invoice_counters").updateOne(
            { _id: counterId as any },
            { $max: { seq: floorSeq } }
          );
        } else {
          throw upsertErr;
        }
      }
      counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, floorSeq));
    }
    let refreshedAfterCollision = false;

    for (let attempt = 0; attempt < 100; attempt++) {
      const updated = await db.collection("invoice_counters").findOneAndUpdate(
        { _id: counterId as any },
        {
          $inc: { seq: 1 },
          $set: {
            hotelId: opts.hotelId,
            series: opts.series,
            financialYear: fy.fyLabel,
            counterScope,
            prefix: seriesPrefix,
            padding: opts.settings.numberPadding,
            updatedAt: new Date().toISOString(),
          },
        },
        { upsert: true, returnDocument: "after" }
      );
      const seqDoc =
        updated && typeof updated === "object" && "value" in updated ? (updated as any).value : updated;
      const seq = Number(seqDoc?.seq || floorSeq + 1);
      counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, seq));
      const formatted = formatDynamicInvoiceNumber({
        series: opts.series,
        sequence: seq,
        settings: opts.settings,
        date: targetDate,
        suffix: opts.suffix,
      });
      const upper = formatted.invoiceNumber.toUpperCase();

      if (scanned.usedNumbers.has(upper)) {
        continue;
      }

      try {
        await db.collection("invoice_registry").insertOne({
          hotelId: opts.hotelId,
          invoiceNumber: formatted.invoiceNumber,
          invoiceNumberUpper: upper,
          series: opts.series,
          prefix: seriesPrefix,
          financialYear: fy.fyLabel,
          sequence: seq,
          invoiceId: opts.invoiceId || null,
          bookingId: opts.bookingId || null,
          status: "Finalized",
          exemptionReason: opts.exemptionReason || null,
          allocatedBy: opts.allocatedBy || "System",
          createdAt: new Date().toISOString(),
        });
        scanned.usedNumbers.add(upper);
        invoiceRegistryMaxCache.set(
          registryCacheKey,
          Math.max(invoiceRegistryMaxCache.get(registryCacheKey) ?? 0, seq)
        );
        return {
          invoiceNumber: formatted.invoiceNumber,
          sequence: seq,
          financialYear: fy.fyLabel,
          series: opts.series,
        };
      } catch (insErr: any) {
        if (insErr?.code === 11000) {
          // Concurrent staff request or cancelled historical number claimed this slot — advance atomically
          scanned.usedNumbers.add(upper);
          if (!refreshedAfterCollision) {
            // Our cached registry max may be stale (numbers registered by another path): re-read it once and
            // floor the counter past it, exactly like the uncached code did on every call.
            refreshedAfterCollision = true;
            const freshMax = await getRegistryMaxSeqForSeries(db, registryQuery);
            invoiceRegistryMaxCache.set(registryCacheKey, freshMax);
            if (freshMax > seq) {
              await db.collection("invoice_counters").updateOne(
                { _id: counterId as any },
                { $max: { seq: freshMax } }
              );
              counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, freshMax));
            }
          }
          continue;
        }
        throw insErr;
      }
    }
    throw new Error(`Unable to allocate unique ${opts.series} invoice number after 100 atomic attempts.`);
  };

  // =========================================================================
  // DEDICATED APPEND-ONLY AUDIT LOGS API (/api/audit-logs)
  // =========================================================================
  const ALLOWED_AUDIT_READ_ROLES = new Set([
    "superadmin",
    "super_admin",
    "owner",
    "hotel_owner",
    "hotelowner",
    "admin",
    "hotel_admin",
    "hoteladmin",
    "manager",
    "accounts",
    "accountant",
  ]);

  // =========================================================================
  // CUSTOM GUEST PROFILES API (/api/custom-guests) — stored in the custom_guests collection
  // =========================================================================
  /** Guests still sitting on the hotel record in RAM (not moved yet) — merged so nothing disappears. */
  const pendingHotelCustomGuests = (hotelId: string): any[] => {
    const hotel = (memStateDoc?.data?.hotels || []).find((h: any) => h && String(h.id) === hotelId);
    return Array.isArray(hotel?.customGuests) ? hotel.customGuests : [];
  };

  function buildStayOpsDeps(db: Db): StayOperationDeps {
    return {
      db,
      rawDb: rawMongoDb,
      mongoClient,
      isSandbox: IS_LOCAL_READONLY_SANDBOX,
      withLock: withStateWriteLock,
      syncMemState: (data, updatedAt) => {
        setMemStateDoc({
          _id: "FULL_PMS_BACKUP",
          data: { ...data },
          updatedAt,
        });
      },
      syncDomains: (data, keys, previous) => syncAllDomainCollections(db, data, keys, previous),
      allocateGrc: allocateAtomicGrcFromDb,
      allocateInvoiceNumber: allocateAtomicInvoiceNumberFromDb,
      generateAuditId: generateServerAuditId,
    };
  }

  function resolveAuthorizedHotelRequest(req: any, res: any): {
    caller: ReturnType<typeof resolveCallerIdentity>;
    effectiveHotelId: string;
  } | null {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      res.status(401).json({ success: false, error: "Unauthorized: Active authenticated session required." });
      return null;
    }
    const body = req.body || {};
    const requestedHotelId = String(body.hotelId || req.query?.hotelId || req.headers["x-target-hotel-id"] || "").trim();
    if (caller.role !== "SuperAdmin" && requestedHotelId && caller.hotelId && requestedHotelId !== caller.hotelId) {
      res.status(403).json({ success: false, error: "Forbidden: Cross-hotel operation denied." });
      return null;
    }
    const effectiveHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || caller.hotelId || "hotel-1"
        : caller.hotelId || requestedHotelId || "hotel-1";
    return { caller, effectiveHotelId };
  }

  const handleStayOpsHttpError = (res: any, err: any, fallbackMsg: string) => {
    if (err instanceof StateConflictError) {
      return res.status(409).json({
        success: false,
        conflict: true,
        latestRevision: err.latestRevision,
        error: err.message,
      });
    }
    if (err instanceof IdempotencyConflictError) {
      return res.status(409).json({ success: false, duplicate: true, error: err.message });
    }
    return res.status(500).json({ success: false, error: err?.message || fallbackMsg });
  };

  // Phase 4: Authoritative Post-Checkout Revision Endpoint (fixes Edit Checkout refresh reset)
  const handleCheckoutReviseRoute = async (req: any, res: any) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeCheckoutRevise(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        stayId: String(req.params?.stayId || req.body?.checkinId || req.body?.bookingId || ""),
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to revise checked-out invoice on server.");
    }
  };

  // Phase 4: Authoritative Invoice Edit / Split / Scoped Reissue Endpoint
  const handleInvoiceReissueRoute = async (req: any, res: any) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeInvoiceReissue(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        invoiceId: String(req.params?.id || req.body?.invoiceId || ""),
        stayId: String(req.body?.bookingId || req.body?.stayId || req.body?.checkinId || ""),
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to reissue invoice on server.");
    }
  };

  const handleUndoCheckoutRoute = async (req: any, res: any) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeUndoCheckout(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        stayId: String(req.params?.stayId || req.body?.checkinId || req.body?.bookingId || ""),
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to undo checkout on server.");
    }
  };

  // Sliding-window Rate Limiter for Authentication Endpoints
  const authRateLimitMap = new Map<string, number[]>();
  function isRateLimited(key: string, maxRequests = 40, windowMs = 60_000): boolean {
    const now = Date.now();
    const history = (authRateLimitMap.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      authRateLimitMap.set(key, history);
      return true;
    }
    history.push(now);
    authRateLimitMap.set(key, history);
    return false;
  }

  // Single-use POS New-Tab Session Handoff (allows opening /pos in a new tab or partitioned webview without re-login)
  const posHandoffNonces = new Map<
    string,
    { token: string; username: string; role: string; hotelId: string; expiresAt: number }
  >();
  const passwordResetOtpStore = new Map<string, PasswordResetOtpRecord>();

  function maskEmailAddress(raw: string): string {
    const clean = String(raw || "").trim();
    const at = clean.indexOf("@");
    if (at <= 1) return clean;
    const local = clean.slice(0, at);
    const domain = clean.slice(at);
    const vis = Math.min(2, local.length);
    return `${local.slice(0, vis)}***${domain}`;
  }

  function lookupAccountForPasswordReset(
    currentState: any,
    identifierRaw: string,
    portalMode?: string
  ):
    | { found: false; error: string }
    | {
        found: true;
        accountType: "superadmin" | "hotel" | "staff";
        targetId: string;
        hotelId?: string;
        email: string;
        displayName: string;
        username: string;
      } {
    const idLower = String(identifierRaw || "").trim().toLowerCase();
    const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
    const staffList: any[] = Array.isArray(currentState.staff) ? currentState.staff : [];
    const mode = String(portalMode || "").toLowerCase();

    // 1. SuperAdmin match (strictly by username "superadmin")
    const saEmail = String(
      currentState.superAdminEmail ||
        process.env.SUPERADMIN_ALERT_EMAIL ||
        getEmailProviderConfig().smtpUser ||
        "mail@directstay.online"
    ).trim();
    if (mode !== "admin" && mode !== "hotelowner" && mode !== "mobile" && idLower === "superadmin") {
      return {
        found: true,
        accountType: "superadmin",
        targetId: "superadmin",
        email: saEmail,
        displayName: "DirectStay Super Admin",
        username: "superadmin",
      };
    }

    // 2. Hotel Admin / Hotel Owner match (STRICTLY by registered Username — NEVER accept arbitrary email)
    const matchedHotel = hotelsList.find((h: any) => {
      if (!h) return false;
      const hUser = String(h.username || "").trim().toLowerCase();
      const hOwner = String(h.ownerUsername || (h.username ? `${h.username}_owner` : "")).trim().toLowerCase();
      return (hUser && idLower === hUser) || (hOwner && idLower === hOwner);
    });
    if (matchedHotel) {
      const hEmail = String(matchedHotel.emailAddress || matchedHotel.email || "").trim();
      if (!hEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(hEmail)) {
        return {
          found: false,
          error: `No valid registered email address is on file for hotel "${matchedHotel.name || matchedHotel.username}". Please contact DirectStay Support.`,
        };
      }
      return {
        found: true,
        accountType: "hotel",
        targetId: String(matchedHotel.id),
        hotelId: String(matchedHotel.id),
        email: hEmail,
        displayName: String(matchedHotel.ownerName || matchedHotel.name || "Hotel Admin"),
        username: String(matchedHotel.username || matchedHotel.ownerUsername || idLower),
      };
    }

    // 3. Staff Member match (STRICTLY by registered Staff Username)
    const matchedStaff = staffList.find((s: any) => {
      if (!s) return false;
      const sUser = String(s.username || "").trim().toLowerCase();
      return Boolean(sUser && idLower === sUser);
    });
    if (matchedStaff) {
      const sEmail = String(matchedStaff.email || "").trim();
      const parentHotel = hotelsList.find((h: any) => h && h.id === matchedStaff.hotelId);
      const fallbackEmail =
        sEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(sEmail)
          ? sEmail
          : String(parentHotel?.emailAddress || parentHotel?.email || "").trim();
      if (!fallbackEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fallbackEmail)) {
        return {
          found: false,
          error: "No registered email found for this staff account. Please ask your Hotel Admin to add your email in Staff Settings.",
        };
      }
      return {
        found: true,
        accountType: "staff",
        targetId: String(matchedStaff.id),
        hotelId: String(matchedStaff.hotelId || ""),
        email: fallbackEmail,
        displayName: String(matchedStaff.name || matchedStaff.username || "Staff Member"),
        username: String(matchedStaff.username || matchedStaff.name || fallbackEmail),
      };
    }

    return {
      found: false,
      error: "No account found with that Login Username. Please enter your exact registered Username.",
    };
  }

  // Unused legacy recovery handler removed (replaced by Email OTP flow above)
  if (false) app.post("/api/auth/recover-password-disabled", async (req, res) => {
    const rateKey = `recover_${String(req.ip || "global")}`;
    if (isRateLimited(rateKey, 10, 60_000)) {
      return res.status(429).json({
        success: false,
        error: "Too many password recovery attempts. Please wait a minute.",
      });
    }

    const { username, email, newPassword } = req.body || {};
    const cleanUser = String(username || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanNewPass = String(newPassword || "").trim();

    if (!cleanUser || !cleanNewPass) {
      return res.status(400).json({
        success: false,
        error: "Username/email and new password are required.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
        const hashedNew = sha256(cleanNewPass);
        const cleanUserLower = cleanUser.toLowerCase();

        if (cleanUserLower === "superadmin" || cleanUserLower === "contact@directstay.online" || cleanUserLower === "raghunathpanigrahi4@gmail.com") {
          const saEmail = String(currentState.superAdminEmail || "contact@directstay.online").toLowerCase();
          if (cleanEmail && cleanEmail !== saEmail && cleanEmail !== "contact@directstay.online" && cleanEmail !== "raghunathpanigrahi4@gmail.com" && cleanEmail !== cleanUserLower) {
            return { status: 400, body: { success: false, error: "Username and Email do not match our records." } };
          }
          currentState.superAdminPass = hashedNew;
          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: new Date().toISOString() },
            { upsert: true }
          );
          return { status: 200, body: { success: true, message: "SuperAdmin password updated." } };
        }

        const matchedHotelIndex = hotelsList.findIndex((h: any) => {
          if (!h) return false;
          const hUser = String(h.username || "").trim().toLowerCase();
          const hOwner = String(
            h.ownerUsername || (h.username ? `${h.username}_owner` : "")
          )
            .trim()
            .toLowerCase();
          const hEmail = String(h.email || h.emailAddress || "").trim().toLowerCase();
          const idMatches =
            cleanUserLower === hUser ||
            cleanUserLower === hOwner ||
            (hEmail !== "" && cleanUserLower === hEmail);
          const emailMatches =
            !cleanEmail ||
            !hEmail ||
            cleanEmail === hEmail ||
            cleanEmail === cleanUserLower;
          return idMatches && emailMatches;
        });

        if (matchedHotelIndex === -1) {
          return {
            status: 400,
            body: { success: false, error: "Username and Email do not match our records." },
          };
        }

        const targetHotel = { ...hotelsList[matchedHotelIndex] };
        targetHotel.password = hashedNew;
        targetHotel.ownerPassword = hashedNew;
        hotelsList[matchedHotelIndex] = targetHotel;
        currentState.hotels = hotelsList;

        if (Array.isArray(currentState.staff)) {
          currentState.staff = currentState.staff.map((s: any) => {
            if (
              s &&
              s.hotelId === targetHotel.id &&
              (s.department === "Admin" ||
                String(s.username || "").trim().toLowerCase() ===
                  String(targetHotel.username || "").trim().toLowerCase())
            ) {
              return { ...s, password: hashedNew };
            }
            return s;
          });
        }

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: new Date().toISOString() },
          { upsert: true }
        );
        await syncAllDomainCollections(db, currentState, new Set(["hotels", "staff"]));

        return { status: 200, body: { success: true, message: "Password updated successfully." } };
      });

      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to recover password.",
      });
    }
  });

  // =========================================================================
  // PHASE 5: SERVER-SIDE SUBSCRIPTION RENEWAL, GST & PAYMENT VERIFICATION
  // =========================================================================
  const TRUSTED_PLAN_PRICES: Record<string, { basePrice: number; days: number }> = {
    Monthly: { basePrice: 1899, days: 30 },
    HalfYearly: { basePrice: 7999, days: 180 },
    Yearly: { basePrice: 14000, days: 365 },
  };

  // Live multi-device sync: after ANY write to the in-memory PMS state, push a tiny `state_changed`
  // event to the open browsers of the affected hotel(s); they refetch /api/db/state.
  startStateChangeWatcher({
    getSnapshot: () => memStateDoc,
    getRevision: (data) => getStateRevision(data),
    emit: (evt) =>
      broadcastSseEventToAuthorized(
        "state_changed",
        evt,
        (client) =>
          client.role === "SuperAdmin" || !evt.hotelIds || evt.hotelIds.includes(String(client.hotelId || ""))
      ),
  });

  // Helper to load notifications from write-through FULL_PMS_BACKUP cache (with fallback to collection)
  async function loadAllNotificationsFromDb(db: Db): Promise<any[]> {
    const memNotes = memStateDoc?.data?.notifications;
    if (Array.isArray(memNotes)) return memNotes;

    const stateDoc = rawMongoDb && stateStorageMode() === "document"
      ? await rawMongoDb
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any }, { projection: { "data.notifications": 1 } })
      : await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any }, { projection: { "data.notifications": 1 } });
    if (stateDoc && stateDoc.data && Array.isArray(stateDoc.data.notifications) && stateDoc.data.notifications.length > 0) {
      return stateDoc.data.notifications;
    }

    try {
      const names = await ensureExistingColNames(db);
      if (names.has("notifications")) {
        const colDocs = await db
          .collection("notifications")
          .find({})
          .sort({ createdAt: -1 })
          .limit(500)
          .toArray();
        if (colDocs.length > 0) return colDocs;
      }
    } catch {}

    return stateDoc && stateDoc.data && Array.isArray(stateDoc.data.notifications)
      ? stateDoc.data.notifications
      : [];
  }

  // 4. Mark All Authorized Notifications as Read
  const handleMarkAllRead = async (req: express.Request, res: express.Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication is required.",
      });
    }

    try {
      const db = await getMongoDatabase();
      const allNotifs = await loadAllNotificationsFromDb(db);
      const targetIds: string[] = [];

      for (const n of allNotifs) {
        if (isNotificationAuthorizedForCaller(n, caller.role, caller.hotelId) && !n.isRead) {
          targetIds.push(String(n.id || n._id));
        }
      }

      if (targetIds.length > 0) {
        const stateDoc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        if (stateDoc && stateDoc.data && Array.isArray(stateDoc.data.notifications)) {
          const idSet = new Set(targetIds);
          const updatedList = stateDoc.data.notifications.map((n: any) =>
            idSet.has(String(n?.id)) ? { ...n, isRead: true } : n
          );
          await db.collection("pms_app_state").updateOne(
            { _id: "FULL_PMS_BACKUP" as any },
            {
              $set: {
                "data.notifications": updatedList,
                updatedAt: new Date().toISOString(),
              },
            }
          );
        }

        ensureExistingColNames(db)
          .then((names) => {
            if (!names.has("notifications")) return;
            return db
              .collection("notifications")
              .updateMany({ _id: { $in: targetIds as any } }, { $set: { isRead: true } });
          })
          .catch(() => {});

        broadcastSseEventToAuthorized(
          "notifications_read_all",
          { role: caller.role, hotelId: caller.hotelId, markedCount: targetIds.length },
          (client) =>
            client.role === caller.role &&
            (caller.role === "SuperAdmin" || client.hotelId === caller.hotelId)
        );
      }

      return res.json({
        success: true,
        markedCount: targetIds.length,
        unreadCount: 0,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to mark notifications as read",
      });
    }
  };

  // 5. Mark a Single Notification as Read (with Strict Tenant & Recipient Validation)
  const handleMarkOneRead = async (req: express.Request, res: express.Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication is required.",
      });
    }

    const notifId = String(req.params.id || "").trim();
    if (!notifId || notifId.length > 120) {
      return res.status(400).json({
        success: false,
        error: "Invalid notification ID.",
      });
    }

    try {
      const db = await getMongoDatabase();
      const allNotifs = await loadAllNotificationsFromDb(db);
      const target = allNotifs.find((n: any) => String(n.id || n._id) === notifId);

      if (!target) {
        return res.status(404).json({
          success: false,
          error: `Notification "${notifId}" not found.`,
        });
      }

      if (!isNotificationAuthorizedForCaller(target, caller.role, caller.hotelId)) {
        return res.status(403).json({
          success: false,
          error: "Forbidden: You are not authorized to access or modify this notification.",
        });
      }

      const stateDoc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      if (stateDoc && stateDoc.data && Array.isArray(stateDoc.data.notifications)) {
        const updatedList = stateDoc.data.notifications.map((n: any) =>
          String(n?.id) === notifId ? { ...n, isRead: true } : n
        );
        await db.collection("pms_app_state").updateOne(
          { _id: "FULL_PMS_BACKUP" as any },
          {
            $set: {
              "data.notifications": updatedList,
              updatedAt: new Date().toISOString(),
            },
          }
        );
      }

      ensureExistingColNames(db)
        .then((names) => {
          if (!names.has("notifications")) return;
          return db
            .collection("notifications")
            .updateOne({ _id: notifId as any }, { $set: { isRead: true } });
        })
        .catch(() => {});

      const updatedNotif = sanitizeNotificationForClient({ ...target, isRead: true });
      broadcastSseEventToAuthorized(
        "notification_read",
        { id: notifId, hotelId: target.hotelId },
        (client) => isNotificationAuthorizedForCaller(target, client.role, client.hotelId)
      );

      const remainingUnread = allNotifs.filter(
        (n: any) =>
          String(n.id || n._id) !== notifId &&
          isNotificationAuthorizedForCaller(n, caller.role, caller.hotelId) &&
          !n.isRead
      ).length;

      return res.json({
        success: true,
        notification: updatedNotif,
        unreadCount: remainingUnread,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to mark notification as read",
      });
    }
  };

  // =========================================================================
  // FRONT DESK GUEST SERVICES & ROOM SERVICE ALLOCATION ENDPOINTS
  // =========================================================================
  const processedServiceAllocationRequestIds = new Set<string>();
  const processedServiceCreateRequestIds = new Set<string>();

  function verifyAuthorizedHotelStaffForService(req: express.Request): {
    ok: boolean;
    status: number;
    error?: string;
    caller?: ReturnType<typeof resolveCallerIdentity>;
    effectiveHotelId?: string;
  } {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return {
        ok: false,
        status: 401,
        error: "Unauthorized: Valid hotel staff authentication is required.",
      };
    }

    const rawLower = String(caller.rawRole || caller.role || "").trim().toLowerCase();
    const allowedRoles = new Set([
      "admin",
      "hotel_admin",
      "hoteladmin",
      "owner",
      "hotel_owner",
      "hotelowner",
      "manager",
      "reception",
      "receptionist",
      "accounts",
      "accountant",
      "superadmin",
      "super_admin",
    ]);

    if (!allowedRoles.has(rawLower)) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: Role "${caller.rawRole || caller.role}" is not authorized to manage or allocate Front Desk guest services.`,
      };
    }

    const bodyHotelId = req.body && req.body.hotelId ? String(req.body.hotelId).trim() : "";
    const queryHotelId = req.query && req.query.hotelId ? String(req.query.hotelId).trim() : "";
    const requestedHotelId = bodyHotelId || queryHotelId;

    if (
      requestedHotelId &&
      caller.role !== "SuperAdmin" &&
      caller.hotelId &&
      requestedHotelId !== caller.hotelId
    ) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: Tenant isolation violation. Staff of "${caller.hotelId}" cannot access or allocate services for "${requestedHotelId}".`,
      };
    }

    const effectiveHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || caller.hotelId || "hotel-1"
        : caller.hotelId || requestedHotelId || "hotel-1";

    return {
      ok: true,
      status: 200,
      caller,
      effectiveHotelId,
    };
  }

  // =========================================================================
  // HOTEL-SCOPED FINANCE HUB APIs (Single Source of Truth, RBAC & Idempotency)
  // =========================================================================
  const processedFinanceIdempotencyKeys = new Set<string>();

  function normalizeFinanceRole(rawRole: string): string {
    const r = String(rawRole || "").trim().toLowerCase();
    if (!r) return "";
    if (r === "superadmin" || r === "super_admin") return "SuperAdmin";
    if (r === "owner" || r === "hotel_owner" || r === "hotelowner") return "Owner";
    if (r === "admin" || r === "hotel_admin" || r === "hoteladmin") return "Admin";
    if (r === "manager") return "Manager";
    if (r === "accounts" || r === "accountant") return "Accounts";
    if (r === "reception") return "Reception";
    if (r === "receptionist") return "Receptionist";
    if (r === "housekeeping") return "Housekeeping";
    return String(rawRole).trim();
  }

  function verifyFinanceAccess(
    req: express.Request,
    allowedRoles: string[] = [
      "SuperAdmin",
      "Owner",
      "Admin",
      "Manager",
      "Accounts",
      "Reception",
      "Receptionist",
    ]
  ): {
    ok: boolean;
    status: number;
    error?: string;
    caller?: { authenticated: boolean; username: string; role: string; hotelId: string };
    effectiveHotelId?: string;
  } {
    const baseCaller = resolveCallerIdentity(req);
    const financeRole = normalizeFinanceRole(baseCaller.rawRole || baseCaller.role);
    if (!baseCaller.authenticated || !financeRole) {
      return {
        ok: false,
        status: 401,
        error: "Unauthorized: Active authenticated session required for financial access.",
      };
    }

    const caller = {
      ...baseCaller,
      role: financeRole,
    };

    if (!allowedRoles.includes(financeRole)) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: Role "${financeRole}" is not permitted to perform this financial action.`,
      };
    }

    const requestedHotelId = String(
      req.body?.hotelId ||
        req.query?.hotelId ||
        req.headers["x-target-hotel-id"] ||
        req.headers["x-hotel-id"] ||
        req.headers["x-pms-hotel-id"] ||
        ""
    ).trim();

    if (
      financeRole !== "SuperAdmin" &&
      requestedHotelId &&
      caller.hotelId &&
      caller.hotelId !== "SUPERADMIN" &&
      requestedHotelId !== caller.hotelId
    ) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: Cross-hotel financial access blocked. User of "${caller.hotelId}" cannot access or modify financial records of "${requestedHotelId}".`,
      };
    }

    const effectiveHotelId =
      financeRole === "SuperAdmin"
        ? requestedHotelId || (caller.hotelId !== "SUPERADMIN" ? caller.hotelId : "hotel-1") || "hotel-1"
        : caller.hotelId || requestedHotelId || "hotel-1";

    return {
      ok: true,
      status: 200,
      caller,
      effectiveHotelId,
    };
  }

  function appendFinancialAuditLog(
    currentState: Record<string, any>,
    hotelId: string,
    action: string,
    performedBy: string,
    details: string
  ) {
    const existingLogs: any[] = Array.isArray(currentState.auditLogs) ? currentState.auditLogs : [];
    const nowIso = new Date().toISOString();
    const roleMatch = performedBy.match(/\(([^)]+)\)\s*$/);
    const actorRole = roleMatch ? roleMatch[1].trim() : "Admin";
    const actorUsername = performedBy.replace(/\s*\([^)]*\)\s*$/, "").trim() || actorRole;
    const newLog = {
      id: generateServerAuditId("AUD-FIN"),
      hotelId,
      action: sanitizeAuditText(action),
      performedBy,
      actorId: `${actorRole.toLowerCase()}:${actorUsername}`,
      actorUsername,
      actorRole,
      outcome: "success" as const,
      details: sanitizeAuditText(details),
      dateTime: nowIso,
      persistedAt: nowIso,
    };
    currentState.auditLogs = [newLog, ...existingLogs];
    return newLog;
  }

  const handleClosingRoute = (mode: "daily_closing" | "night_audit") => async (req: any, res: any) => {
    const auth = verifyFinanceAccess(req);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeDailyClosing(buildStayOpsDeps(db), {
        hotelId: auth.effectiveHotelId,
        caller: auth.caller as any,
        payload: req.body || {},
        mode,
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(
        res,
        err,
        mode === "night_audit" ? "Failed to record Night Audit closing." : "Failed to record Daily Cash Closing."
      );
    }
  };

  // Dynamic Per-Hotel Scheduled Daily Sales Report Email APIs + Cron Trigger
  const SALES_EMAIL_ADMIN_ROLES = ["SuperAdmin", "Owner", "Admin", "Manager"];

  const handleSaveDailySalesSchedule = async (req: express.Request, res: express.Response) => {
    const auth = verifyFinanceAccess(req, SALES_EMAIL_ADMIN_ROLES);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }
    try {
      const db = await getMongoDatabase();
      const out = await saveHotelDailySalesSchedule(buildStayOpsDeps(db), {
        hotelId: auth.effectiveHotelId,
        caller: auth.caller as any,
        payload: req.body || {},
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to save daily sales report email schedule.");
    }
  };

  const ALLOWED_MODULE_COLLECTIONS = new Set([
    ...TENANT_SCOPED_STATE_KEYS,
    "assetGroups",
    "roomBlocks",
    "priceHistory",
    "otaChannels",
    "vendorBills",
    "miscIncome",
    "otaSettlements",
    "rbacMatrix",
  ]);

  // =========================================================================
  // COMPLETE OTA CHANNEL MANAGER BACKEND ENGINE & WEBHOOK PROCESSOR
  // =========================================================================
  const DEFAULT_OTA_CHANNEL_TEMPLATES = [
    {
      idSuffix: "ota-mmt",
      name: "MakeMyTrip",
      logoBadge: "MMT",
      commissionPercent: 15,
      markupPercent: 15,
      authType: "API Key + Secret",
    },
    {
      idSuffix: "ota-goi",
      name: "Goibibo",
      logoBadge: "GOI",
      commissionPercent: 15,
      markupPercent: 15,
      authType: "API Key + Secret",
    },
    {
      idSuffix: "ota-bdc",
      name: "Booking.com",
      logoBadge: "BDC",
      commissionPercent: 18,
      markupPercent: 18,
      authType: "XML Channel Manager",
    },
    {
      idSuffix: "ota-agd",
      name: "Agoda",
      logoBadge: "AGD",
      commissionPercent: 16,
      markupPercent: 16,
      authType: "OAuth2 Bearer",
    },
  ];

  const OTA_ROOM_TYPE_CATALOG: Record<
    string,
    Array<{ code: string; name: string; defaultOccupancy: number; maxOccupancy: number }>
  > = {
    MMT: [
      { code: "MMT-DLX-AC", name: "MakeMyTrip Deluxe Room (AC)", defaultOccupancy: 2, maxOccupancy: 3 },
      { code: "MMT-STD-RM", name: "MakeMyTrip Standard Room", defaultOccupancy: 2, maxOccupancy: 3 },
      { code: "MMT-EXEC-ST", name: "MakeMyTrip Executive Suite", defaultOccupancy: 2, maxOccupancy: 4 },
      { code: "MMT-FAM-RM", name: "MakeMyTrip Family Room", defaultOccupancy: 3, maxOccupancy: 4 },
    ],
    GOI: [
      { code: "GOI-STD-NONAC", name: "Goibibo Standard Room", defaultOccupancy: 2, maxOccupancy: 3 },
      { code: "GOI-DLX-AC", name: "Goibibo Deluxe AC Room", defaultOccupancy: 2, maxOccupancy: 3 },
      { code: "GOI-SUP-RM", name: "Goibibo Superior Room", defaultOccupancy: 2, maxOccupancy: 4 },
    ],
    BDC: [
      { code: "BDC-DBL-DLX", name: "Booking.com Deluxe Double Room", defaultOccupancy: 2, maxOccupancy: 3 },
      { code: "BDC-STD-TWN", name: "Booking.com Standard Twin/Double", defaultOccupancy: 2, maxOccupancy: 3 },
      { code: "BDC-PRM-STE", name: "Booking.com Suite", defaultOccupancy: 2, maxOccupancy: 4 },
    ],
    AGD: [
      { code: "AGD-PR-DLX", name: "Agoda Premier Deluxe Room", defaultOccupancy: 2, maxOccupancy: 3 },
      { code: "AGD-STD-DBL", name: "Agoda Standard Double", defaultOccupancy: 2, maxOccupancy: 3 },
      { code: "AGD-ROY-STE", name: "Agoda Royal Suite", defaultOccupancy: 2, maxOccupancy: 4 },
    ],
  };

  function redactOtaLogPayload(input: any): string {
    try {
      const cloned = JSON.parse(JSON.stringify(input || {}));
      const scrub = (obj: any) => {
        if (!obj || typeof obj !== "object") return;
        for (const k of Object.keys(obj)) {
          const lower = k.toLowerCase();
          if (
            lower.includes("secret") ||
            lower.includes("password") ||
            lower.includes("token") ||
            lower === "apikey" ||
            lower === "encryptedapikey" ||
            lower === "encryptedapisecret"
          ) {
            obj[k] = "[REDACTED_SECRET]";
          } else if (lower === "mobile" || lower === "phone" || lower === "guestmobile") {
            const val = String(obj[k] || "");
            obj[k] = val.length > 4 ? `••••••${val.slice(-4)}` : "[REDACTED]";
          } else if (typeof obj[k] === "object") {
            scrub(obj[k]);
          }
        }
      };
      scrub(cloned);
      return JSON.stringify(cloned);
    } catch {
      return "{}";
    }
  }

  function ensureHotelOtaChannels(rawChannels: any[], hotelId: string): any[] {
    const existing = rawChannels.filter((c) => c && c.hotelId === hotelId);
    const result: any[] = [...existing];
    for (const tpl of DEFAULT_OTA_CHANNEL_TEMPLATES) {
      const found = result.find(
        (c) =>
          c.logoBadge === tpl.logoBadge ||
          String(c.name || "").toLowerCase() === tpl.name.toLowerCase()
      );
      if (!found) {
        result.push({
          id: `${hotelId}-${tpl.idSuffix}`,
          hotelId,
          name: tpl.name,
          logoBadge: tpl.logoBadge,
          connected: false,
          hotelCode: "",
          webhookUrl: `/api/webhooks/ota/${tpl.logoBadge.toLowerCase()}?hotelId=${encodeURIComponent(hotelId)}`,
          apiEndpointUrl: "",
          authType: tpl.authType,
          commissionPercent: tpl.commissionPercent,
          markupPercent: tpl.markupPercent,
          lastSync: "Never Synced",
          lastSyncError: "",
          bookingsCount: 0,
          revenueGenerated: 0,
          status: "Disconnected",
        });
      }
    }
    return result;
  }

  function computeHotelInventoryMatrix(
    rooms: any[],
    bookings: any[],
    roomBlocks: any[],
    allocations: any[],
    startDateStr?: string,
    daysCount = 7
  ) {
    const baseDate = startDateStr ? new Date(`${startDateStr}T00:00:00`) : new Date();
    if (isNaN(baseDate.getTime())) baseDate.setTime(Date.now());
    const dates: string[] = [];
    for (let i = 0; i < daysCount; i++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + i);
      dates.push(d.toISOString().slice(0, 10));
    }

    const activeBookings = bookings.filter(
      (b) => b && b.status !== "Cancelled" && b.status !== "No-Show" && !b.isCompleted
    );

    const totalRooms = rooms.length;
    const maintenanceRooms = rooms.filter((r) => r && r.status === "Maintenance").length;
    const blockedRoomsNow = rooms.filter((r) => r && r.status === "Blocked").length;
    const occupiedOrBookedRoomsNow = rooms.filter((r) => {
      if (!r || r.status === "Maintenance" || r.status === "Blocked") return false;
      if (r.status === "Occupied" || r.status === "Reserved") return true;
      const todayIso = dates[0];
      return activeBookings.some(
        (b) =>
          (b.roomNumber === r.number ||
            (Array.isArray(b.roomNumbers) && b.roomNumbers.includes(r.number))) &&
          b.checkInDate <= todayIso &&
          b.checkOutDate > todayIso
      );
    }).length;
    const availableRoomsNow = Math.max(
      0,
      totalRooms - maintenanceRooms - blockedRoomsNow - occupiedOrBookedRoomsNow
    );

    const categories = Array.from(
      new Set(rooms.map((r) => String(r?.category || "Standard")).filter(Boolean))
    );

    const dateWiseByCategory = categories.map((catName) => {
      const catRooms = rooms.filter((r) => r && (r.category || "Standard") === catName);
      const daily = dates.map((dt) => {
        let bookedCount = 0;
        let blockedCount = 0;
        let maintenanceCount = 0;
        for (const rm of catRooms) {
          if (rm.status === "Maintenance") {
            maintenanceCount++;
            continue;
          }
          const isBlockedOnDate =
            rm.status === "Blocked" ||
            roomBlocks.some(
              (blk) =>
                blk &&
                blk.roomNumber === rm.number &&
                blk.startDate <= dt &&
                blk.endDate >= dt
            );
          if (isBlockedOnDate) {
            blockedCount++;
            continue;
          }
          const isBookedOnDate = activeBookings.some((b) => {
            const matchesRoom =
              b.roomNumber === rm.number ||
              (Array.isArray(b.roomNumbers) && b.roomNumbers.includes(rm.number));
            if (!matchesRoom) return false;
            return b.checkInDate <= dt && b.checkOutDate > dt;
          });
          if (isBookedOnDate) {
            bookedCount++;
          }
        }
        const available = Math.max(
          0,
          catRooms.length - maintenanceCount - blockedCount - bookedCount
        );
        const catAllocations = allocations.filter(
          (a) => a && a.pmsCategoryName === catName && a.date === dt
        );
        const stopSell = catAllocations.some((a) => Boolean(a.stopSell));
        return {
          date: dt,
          totalRooms: catRooms.length,
          availableRooms: stopSell ? 0 : available,
          rawAvailableRooms: available,
          bookedRooms: bookedCount,
          blockedRooms: blockedCount,
          maintenanceRooms: maintenanceCount,
          stopSell,
        };
      });

      return {
        categoryName: catName,
        totalRooms: catRooms.length,
        basePrice: Number(catRooms[0]?.rate || 2000),
        extraPersonCharge: Number(catRooms[0]?.extraPersonCharge || 500),
        daily,
      };
    });

    return {
      summary: {
        totalRooms,
        availableRooms: availableRoomsNow,
        bookedRooms: occupiedOrBookedRoomsNow,
        blockedRooms: blockedRoomsNow,
        maintenanceRooms,
      },
      dates,
      dateWiseByCategory,
    };
  }

  // =========================================================================
  // 13. OFFICIAL AIOSELL CHANNEL MANAGER 2-WAY CONNECTOR & WEBHOOK
  // =========================================================================
  const DEFAULT_AIOSELL_CONFIG = {
    baseUrl: "https://live.aiosell.com/api/v2/cm",
    pmsSlug: "sample-pms",
    hotelCode: "sandbox-pms",
    username: "aiosell",
    password: process.env.AIOSELL_PASSWORD || "AIOsell@123",
    roomMappings: [
      { pmsCategory: "Executive", roomCode: "executive", ratePlans: ["executive-s-ep", "executive-d-ep"] },
      { pmsCategory: "Suite", roomCode: "suite", ratePlans: ["suite-s-cp", "suite-d-cp"] },
    ],
  };

  const resolveHotelAiosellConfig = (prevData: any, hotelId: string, overrides?: any) => {
    const h = (prevData.hotels || []).find((x: any) => x && x.id === hotelId) || {};
    const saved = h.aiosellConfig || {};
    return {
      baseUrl: String(overrides?.baseUrl || saved.baseUrl || DEFAULT_AIOSELL_CONFIG.baseUrl).replace(/\/+$/, ""),
      pmsSlug: String(overrides?.pmsSlug || saved.pmsSlug || DEFAULT_AIOSELL_CONFIG.pmsSlug).trim(),
      hotelCode: String(overrides?.hotelCode || saved.hotelCode || DEFAULT_AIOSELL_CONFIG.hotelCode).trim(),
      username: String(overrides?.username || saved.username || DEFAULT_AIOSELL_CONFIG.username).trim(),
      password: String(overrides?.password || saved.password || DEFAULT_AIOSELL_CONFIG.password),
      roomMappings: Array.isArray(overrides?.roomMappings)
        ? overrides.roomMappings
        : Array.isArray(saved.roomMappings) && saved.roomMappings.length > 0
        ? saved.roomMappings
        : DEFAULT_AIOSELL_CONFIG.roomMappings,
    };
  };

  // [v2] Routes moved to apps/api/src/modules/*/*.routes.ts (original order kept within each area)
  registerStateRoutes(app, legacyRouteCtx, "main");
  registerPublicRoutes(app, legacyRouteCtx, "main");
  registerGrcRoutes(app, legacyRouteCtx, "main");
  registerInvoicesRoutes(app, legacyRouteCtx, "main");
  registerHotelsRoutes(app, legacyRouteCtx, "main");
  registerAuditLogsRoutes(app, legacyRouteCtx, "main");
  registerCustomGuestsRoutes(app, legacyRouteCtx, "main");
  registerBillingRoutes(app, legacyRouteCtx, "main");
  registerPaymentsRoutes(app, legacyRouteCtx, "main");
  registerPosRoutes(app, legacyRouteCtx, "main");
  registerAuthRoutes(app, legacyRouteCtx, "main");
  registerSubscriptionsRoutes(app, legacyRouteCtx, "main");
  registerSuperadminRoutes(app, legacyRouteCtx, "main");
  registerSystemRoutes(app, legacyRouteCtx, "main");
  registerTenantRoutes(app, legacyRouteCtx, "main");
  registerNotificationsRoutes(app, legacyRouteCtx, "main");
  registerBookingsRoutes(app, legacyRouteCtx, "main");
  registerEmailRoutes(app, legacyRouteCtx, "main");
  registerGuestServicesRoutes(app, legacyRouteCtx, "main");
  registerFinanceRoutes(app, legacyRouteCtx, "main");
  registerReportsRoutes(app, legacyRouteCtx, "main");
  registerCronRoutes(app, legacyRouteCtx, "main");
  registerPmsModulesRoutes(app, legacyRouteCtx, "main");
  registerOtaRoutes(app, legacyRouteCtx, "main");
  registerAiRoutes(app, legacyRouteCtx, "main");


  // =========================================================================
  // DYNAMIC SEO ENDPOINTS: /robots.txt, /sitemap.xml & 301/302 REDIRECTS
  // =========================================================================
  app.get("/robots.txt", async (_req, res) => {
    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const seoSettings = doc?.data?.systemWebsite?.seoSettings;
      const siteUrl = String(seoSettings?.siteUrl || "https://directstay.online").replace(/\/+$/, "");
      const customRobots = String(seoSettings?.robotsTxt || "").trim();
      const body =
        customRobots ||
        [
          "User-agent: *",
          "Allow: /",
          "Allow: /features/",
          "Allow: /pricing/",
          "Allow: /free-trial/",
          "Allow: /blog/",
          "Allow: /about/",
          "Allow: /contact/",
          "Disallow: /api/",
          "Disallow: /superadmin",
          "Disallow: /admin",
          "Disallow: /hotelowner",
          "",
          `Sitemap: ${siteUrl}/sitemap.xml`,
        ].join("\n");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(body);
    } catch {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.send("User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://directstay.online/sitemap.xml\n");
    }
  });

  app.get("/sitemap.xml", async (_req, res) => {
    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const rawData = doc?.data || {};
      const seoSettings = rawData?.systemWebsite?.seoSettings || {};
      const siteUrl = String(seoSettings?.siteUrl || "https://directstay.online").replace(/\/+$/, "");
      const today = new Date().toISOString().split("T")[0];
      const nowMs = Date.now();

      const escapeXml = (s: string) =>
        String(s || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&apos;");

      const overrides: Record<string, any> = seoSettings?.pageSeoOverrides || {};
      const builtInRoutes: Array<{ key: string; path: string; changefreq: string; priority: string }> = [
        { key: "home", path: "/", changefreq: "daily", priority: "1.0" },
        { key: "features", path: "/features/", changefreq: "weekly", priority: "0.9" },
        { key: "gallery", path: "/gallery/", changefreq: "weekly", priority: "0.85" },
        { key: "pricing", path: "/pricing/", changefreq: "weekly", priority: "0.95" },
        { key: "free-trial", path: "/free-trial/", changefreq: "weekly", priority: "0.9" },
        { key: "hotel-reservation-software", path: "/hotel-reservation-software/", changefreq: "weekly", priority: "0.85" },
        { key: "hotel-billing-software", path: "/hotel-billing-software/", changefreq: "weekly", priority: "0.85" },
        { key: "blog", path: "/blog/", changefreq: "weekly", priority: "0.85" },
        { key: "about", path: "/about/", changefreq: "monthly", priority: "0.7" },
        { key: "contact", path: "/contact/", changefreq: "monthly", priority: "0.7" },
        { key: "privacy-policy", path: "/privacy-policy/", changefreq: "yearly", priority: "0.5" },
        { key: "terms-and-conditions", path: "/terms-and-conditions/", changefreq: "yearly", priority: "0.5" },
        { key: "refund-policy", path: "/refund-policy/", changefreq: "yearly", priority: "0.5" },
        { key: "data-security", path: "/data-security/", changefreq: "monthly", priority: "0.6" },
      ];

      const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [];
      for (const route of builtInRoutes) {
        const ov = overrides[route.key];
        if (ov?.robotsIndex === "noindex") continue;
        const customLoc = ov?.canonicalUrl?.trim()
          ? ov.canonicalUrl.trim()
          : ov?.customSlug?.trim()
          ? `${siteUrl}/${String(ov.customSlug).replace(/^\/+|\/+$/g, "")}/`
          : `${siteUrl}${route.path}`;
        urls.push({ loc: customLoc, lastmod: today, changefreq: route.changefreq, priority: route.priority });
      }

      const customPages: any[] = Array.isArray(rawData.customPages) ? rawData.customPages : [];
      customPages.forEach((p) => {
        if (!p || !p.slug) return;
        const status = p.status || (p.published ? "published" : "draft");
        const isScheduledLive =
          status === "scheduled" && p.scheduledAt && !Number.isNaN(new Date(p.scheduledAt).getTime()) && new Date(p.scheduledAt).getTime() <= nowMs;
        if (!(status === "published" || isScheduledLive)) return;
        if (p.seo?.robotsIndex === "noindex") return;
        const cleanSlug = String(p.slug).replace(/^\/+|\/+$/g, "");
        if (!cleanSlug) return;
        urls.push({
          loc: `${siteUrl}/page/${cleanSlug}`,
          lastmod: String(p.updatedAt || p.createdAt || today).slice(0, 10),
          changefreq: "weekly",
          priority: "0.8",
        });
      });

      const blogs: any[] = Array.isArray(rawData?.systemWebsite?.blogs) ? rawData.systemWebsite.blogs : [];
      blogs.forEach((b) => {
        if (!b || !b.title) return;
        const status = b.status || (b.published ? "published" : "draft");
        const isScheduledLive =
          status === "scheduled" && b.scheduledAt && !Number.isNaN(new Date(b.scheduledAt).getTime()) && new Date(b.scheduledAt).getTime() <= nowMs;
        if (!(status === "published" || isScheduledLive)) return;
        if (b.seo?.robotsIndex === "noindex") return;
        const slug = String(b.slug || b.id).replace(/^\/+|\/+$/g, "");
        if (!slug) return;
        urls.push({
          loc: `${siteUrl}/blog/${slug}/`,
          lastmod: String(b.updatedAt || b.publishedAt || today).slice(0, 10),
          changefreq: "monthly",
          priority: "0.75",
        });
      });

      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map(
          (u) =>
            `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
        ),
        "</urlset>",
      ].join("\n");

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(xml);
    } catch {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      return res.send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
    }
  });

  // SEO redirects must not wait on Mongo. A full state read here held every page,
  // including /admin, until the backup downloaded, which left a blank Loading tab.
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    const p = req.path || "/";
    if (
      p.startsWith("/api/") ||
      p.startsWith("/assets/") ||
      p.startsWith("/src/") ||
      p.startsWith("/@") ||
      p === "/robots.txt" ||
      p === "/sitemap.xml" ||
      /\.(js|css|png|jpg|jpeg|svg|ico|webp|woff2?|map)$/i.test(p)
    ) {
      return next();
    }
    const redirects: any[] = Array.isArray(memStateDoc?.data?.systemWebsite?.seoSettings?.redirects)
      ? memStateDoc.data.systemWebsite.seoSettings.redirects
      : [];
    if (redirects.length === 0) return next();
    const normPath = p.toLowerCase().replace(/\/+$/, "") || "/";
    const match = redirects.find((r) => {
      if (!r || r.isActive === false || !r.fromPath || !r.toPath) return false;
      const fromNorm = String(r.fromPath).trim().toLowerCase().replace(/\/+$/, "") || "/";
      return fromNorm === normPath;
    });
    if (match && String(match.toPath).trim() !== p) {
      const code = Number(match.statusCode) === 302 ? 302 : 301;
      return res.redirect(code, String(match.toPath).trim());
    }
    return next();
  });

  // Mount Vite middleware in dev / dist static serving in production
  const isProd =
    process.env.NODE_ENV === "production" ||
    process.argv.includes("--prod") ||
    process.argv.some((a) => a.endsWith("server.cjs") || a.endsWith("app.js"));

  if (!isProd) {
    const realRoot = fs.realpathSync(WEB_ROOT); // [v2] apps/web (v1: process.cwd())
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      root: realRoot,
      server: {
        middlewareMode: true,
        fs: { allow: [realRoot, REPO_ROOT] }, // [v2] packages/shared lives outside apps/web
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(WEB_ROOT, "dist");
    const assetsPath = path.join(distPath, "assets");
    let cacheClearedOnce = false;

    const gzipAssetCache = new Map<string, { mime: string; gz: Buffer }>();
    function sendCompressedAsset(req: express.Request, res: express.Response, fullPath: string, cacheHeader: string) {
      res.setHeader("Cache-Control", cacheHeader);
      const mime = fullPath.endsWith(".js")
        ? "application/javascript; charset=utf-8"
        : fullPath.endsWith(".css")
        ? "text/css; charset=utf-8"
        : "";
      if (mime && String(req.headers["accept-encoding"] || "").includes("gzip")) {
        let cached = gzipAssetCache.get(fullPath);
        if (!cached) {
          const raw = fs.readFileSync(fullPath);
          cached = { mime, gz: zlib.gzipSync(raw, { level: 6 }) };
          gzipAssetCache.set(fullPath, cached);
        }
        res.setHeader("Content-Type", cached.mime);
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        return res.send(cached.gz);
      }
      if (mime) res.setHeader("Content-Type", mime);
      return res.sendFile(fullPath);
    }

    // Serve content-hashed Vite JS/CSS bundles fast with gzip + immutable caching.
    // Only fallback for main index-*.js / index-*.css; return 404 for stale lazy chunks so
    // the browser's chunk-error recovery cleanly reloads the fresh bundle instead of hanging in Suspense.
    app.get("/assets/:filename", (req, res) => {
      const requestedFile = path.join(assetsPath, req.params.filename);
      if (fs.existsSync(requestedFile)) {
        return sendCompressedAsset(req, res, requestedFile, "public, max-age=31536000, immutable");
      }
      try {
        const files = fs.existsSync(assetsPath) ? fs.readdirSync(assetsPath) : [];
        if (req.params.filename.startsWith("index-") && req.params.filename.endsWith(".js")) {
          const currentJs = files.find((f) => f.startsWith("index-") && f.endsWith(".js"));
          if (currentJs) {
            return sendCompressedAsset(req, res, path.join(assetsPath, currentJs), "no-store, no-cache, must-revalidate");
          }
        }
        if (req.params.filename.startsWith("index-") && req.params.filename.endsWith(".css")) {
          const currentCss = files.find((f) => f.startsWith("index-") && f.endsWith(".css"));
          if (currentCss) {
            return sendCompressedAsset(req, res, path.join(assetsPath, currentCss), "no-store, no-cache, must-revalidate");
          }
        }
      } catch {}
      res.setHeader("Cache-Control", "no-store");
      return res.status(404).type("text/plain").send("Asset not found (stale build chunk)");
    });

    app.use(
      express.static(distPath, {
        etag: false,
        lastModified: false,
        setHeaders: (res) => {
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("Expires", "0");
        },
      })
    );
    let cachedDistIndexHtml = "";
    const readSpaIndexHtml = (): string => {
      const candidates = [
        path.join(distPath, "index.html"),
        path.join(WEB_ROOT, "index.html"),
      ];
      for (const candidate of candidates) {
        try {
          if (fs.existsSync(candidate)) {
            const content = fs.readFileSync(candidate, "utf8");
            if (content && content.includes("id=\"root\"")) {
              if (candidate.startsWith(distPath)) cachedDistIndexHtml = content;
              return content;
            }
          }
        } catch {}
      }
      return cachedDistIndexHtml;
    };
    // Warm cached SPA HTML at boot so live `npm run build` wipes of dist/ never cause ENOENT
    readSpaIndexHtml();

    app.get("*", (req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      const html = readSpaIndexHtml();
      if (html) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.send(html);
      }
      res.status(503).setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(
        '<!doctype html><html><head><meta http-equiv="refresh" content="3"><title>Updating DirectStay…</title></head><body style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F7F1E6;color:#6E5011;font-family:sans-serif;">Updating DirectStay… Refreshing shortly.</body></html>'
      );
    });
  }

  // Pre-warm MongoDB Atlas connection & in-memory state cache at boot so first login/load is 0ms DB wait
  getMongoDatabase()
    .then((db) => db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any }))
    .then(() => console.log("Pre-warmed in-memory PMS state cache from MongoDB Atlas."))
    .then(() => migrateAuditLogsOutOfState())
    .then(() => migrateMediaOutOfState())
    .then(() => migrateCustomGuestsOutOfState())
    .catch((err) => console.warn("Initial pre-warm / migration warning:", err?.message || err));

  // Automated Daily Trial Expiry Warning (#4) & Subscription Expired (#5) Email Checker (Strictly Read-Only, Production Only)
  const runScheduledSubscriptionEmailAlerts = async () => {
    if (process.env.PMS_LOCAL_READONLY_SANDBOX === "true") return;
    if (process.env.NODE_ENV !== "production" && process.env.ENABLE_AUTO_SUBSCRIPTION_EMAILS !== "true") return;
    if (!getEmailProviderConfig().configured) return;
    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const hotelsList: any[] = Array.isArray(doc?.data?.hotels) ? doc!.data.hotels : [];
      const todayIso = new Date().toISOString().slice(0, 10);
      const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();

      for (const h of hotelsList) {
        if (!h || !h.id) continue;
        const email = String(h.emailAddress || h.email || "").trim();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || isReservedSafeTestEmail(email)) continue;
        const endStr = String(h.subscriptionEndDate || "").slice(0, 10);
        if (!endStr) continue;
        const endMs = new Date(`${endStr}T00:00:00Z`).getTime();
        if (!Number.isFinite(endMs)) continue;
        const daysLeft = Math.ceil((endMs - todayMs) / 86_400_000);
        const plan = String(h.subscriptionPlan || "Trial");
        const status = String(h.subscriptionStatus || "Active");

        if (plan === "Trial" && daysLeft >= 0 && daysLeft <= 3) {
          const payload = getTrialExpiryWarningEmail({
            name: String(h.name || "DirectStay Hotel"),
            ownerName: String(h.ownerName || "Hotel Owner"),
            daysRemaining: daysLeft,
            renewalUrl: "https://directstay.online/hotelowner/subscription",
          });
          await dispatchEmailNotification({
            hotelId: h.id,
            eventType: "trial_warning_auto",
            recipientEmail: email,
            subject: payload.subject,
            textBody: payload.text,
            htmlBody: payload.html,
            dedupeKey: `auto-trial-warn:${h.id}:${todayIso}`,
          });
        } else if (daysLeft < 0 || status === "Expired") {
          const payload = getSubscriptionExpiredEmail({
            name: String(h.name || "DirectStay Hotel"),
            ownerName: String(h.ownerName || "Hotel Owner"),
            renewalUrl: "https://directstay.online/hotelowner/subscription",
          });
          await dispatchEmailNotification({
            hotelId: h.id,
            eventType: "subscription_expired_auto",
            recipientEmail: email,
            subject: payload.subject,
            textBody: payload.text,
            htmlBody: payload.html,
            dedupeKey: `auto-sub-expired:${h.id}:${todayIso}`,
          });
        }
      }
    } catch (err: any) {
      console.warn("[Auto Subscription Emails] Check warning:", err?.message || err);
    }
  };
  setTimeout(() => void runScheduledSubscriptionEmailAlerts(), 45_000);
  setInterval(() => void runScheduledSubscriptionEmailAlerts(), 6 * 60 * 60 * 1000);

  // Automatic 1-minute cron scheduler for per-hotel Dynamic Daily Sales Report emails (IST)
  const runScheduledDailySalesReports = async () => {
    try {
      const db = await getMongoDatabase();
      const stats = await runScheduledDailySalesEmailTick({
        deps: buildStayOpsDeps(db),
        dispatchEmail: dispatchEmailNotification,
      });
      if (stats.sent > 0 || stats.errors > 0) {
        console.log(
          `[Daily Sales Email Cron] checked=${stats.checked} due=${stats.due} sent=${stats.sent} errors=${stats.errors}`
        );
      }
    } catch (err: any) {
      console.warn("[Daily Sales Email Cron] Tick warning:", err?.message || err);
    }
  };
  setTimeout(() => void runScheduledDailySalesReports(), 20_000);
  setInterval(() => void runScheduledDailySalesReports(), 60 * 1000);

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
      v2.events.closeAll();
    },
  });
  onShutdown({ name: "flush-pending-state", run: () => waitForPendingStateFlush(15_000), timeoutMs: 16_000 });
  onShutdown({ name: "close-mongodb", run: () => mongoClient?.close() });
  onShutdown({ name: "close-mysql", run: () => closeMySql() });
  installProcessHandlers(() => httpServer, platformEnv().shutdownDrainMs);
}

startServer();
