import type express from "express";
import { appendAuditLogDocs, findRecentAuditLogsForDedupe } from "../modules/audit-logs/auditLogs.repository";
import {
  generateServerAuditId,
  getMongoDatabase,
  isGenericActorLabel,
  normalizeAuditTimestampIso,
  pendingStateAuditLogs,
  requeueAuditLogsIntoState,
  sanitizeAuditText,
} from "./core";

export interface SystemLogEntry {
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

export function createServerAuthAndAudit() {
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

  return {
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
  };
}
