// HTTP routes of the "audit-logs" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { appendAuditLogDocs, queryAuditLogs, findRecentAuditLogsForDedupe } from "./auditLogs.repository";
import { generateServerAuditId, getMongoDatabase, pendingStateAuditLogs, requeueAuditLogsIntoState, sanitizeAuditText } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerAuditLogsRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { ALLOWED_AUDIT_READ_ROLES, mergeAuditLogsAppendOnly, resolveCallerIdentity, sortAuditLogsNewestFirst } = legacyCtx;
    // ---- moved from legacy/server.ts line 5540
  app.get("/api/audit-logs", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Active authenticated session required to read audit logs.",
      });
    }

    const rawRoleLower = String(caller.rawRole || caller.role || "")
      .trim()
      .toLowerCase();
    if (!ALLOWED_AUDIT_READ_ROLES.has(rawRoleLower)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Role "${caller.rawRole || caller.role}" is not authorized to view Owner Audit Logs.`,
      });
    }

    const requestedHotelId = String(
      req.query.hotelId || req.headers["x-target-hotel-id"] || ""
    ).trim();

    if (
      caller.role !== "SuperAdmin" &&
      requestedHotelId &&
      caller.hotelId &&
      requestedHotelId !== caller.hotelId
    ) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cross-hotel audit log access denied. User of "${caller.hotelId}" cannot view audit logs of "${requestedHotelId}".`,
      });
    }

    const effectiveHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || ""
        : caller.hotelId || requestedHotelId || "hotel-1";

    try {
      const db = await getMongoDatabase();
      const limit = Math.max(1, Math.min(500, parseInt(String(req.query.limit || "100"), 10) || 100));
      const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
      const skipParam = req.query.skip !== undefined ? parseInt(String(req.query.skip), 10) : NaN;
      const skip = Number.isFinite(skipParam) && skipParam >= 0 ? skipParam : (page - 1) * limit;
      const query = {
        hotelId: effectiveHotelId || undefined,
        limit,
        skip,
        before: req.query.before ? String(req.query.before) : undefined,
        from: req.query.from ? String(req.query.from) : undefined,
        to: req.query.to ? String(req.query.to) : undefined,
        search: String(req.query.search || ""),
        action: String(req.query.action || ""),
        performedBy: String(req.query.performedBy || ""),
      };
      const { logs, total } = await queryAuditLogs(db, query);

      // Entries still waiting to be written to the collection (rare retry case) are shown on the first page
      let merged = logs;
      let pendingCount = 0;
      if (skip === 0 && !query.before) {
        const seen = new Set(logs.map((l: any) => String(l.id)));
        const pending = pendingStateAuditLogs(effectiveHotelId || undefined).filter((l) => !seen.has(String(l.id)));
        pendingCount = pending.length;
        if (pendingCount > 0) merged = sortAuditLogsNewestFirst([...pending, ...logs]).slice(0, limit);
      }

      return res.status(200).json({
        success: true,
        hotelId: effectiveHotelId || "ALL",
        total: total + pendingCount,
        page,
        skip,
        limit,
        totalPages: Math.max(1, Math.ceil((total + pendingCount) / limit)),
        logs: merged,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to retrieve audit logs",
      });
    }
  });
    // ---- moved from legacy/server.ts line 5627
  app.post("/api/audit-logs", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Active authenticated session required to write audit logs.",
      });
    }

    const { id, hotelId, action, details, entityType, entityId, outcome, requestId } =
      req.body || {};

    const cleanAction = sanitizeAuditText(String(action || "").trim());
    const cleanDetails = sanitizeAuditText(String(details || "").trim());
    if (!cleanAction || !cleanDetails) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Audit log action and details are required.",
      });
    }

    const requestedHotelId = String(
      hotelId || req.headers["x-target-hotel-id"] || ""
    ).trim();

    if (
      caller.role !== "SuperAdmin" &&
      requestedHotelId &&
      caller.hotelId &&
      requestedHotelId !== caller.hotelId
    ) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cross-hotel audit log write denied. User of "${caller.hotelId}" cannot write audit logs for "${requestedHotelId}".`,
      });
    }

    const effectiveHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || caller.hotelId || "SUPERADMIN"
        : caller.hotelId || requestedHotelId || "hotel-1";

    try {
      const db = await getMongoDatabase();
      const result = await (async () => {
        if (id) {
          const cleanId = String(id).trim();
          const exists =
            pendingStateAuditLogs().some((l) => String(l.id) === cleanId) ||
            Boolean(await db.collection("audit_logs").findOne({ _id: cleanId as any }, { projection: { _id: 1 } }));
          if (exists) {
            return {
              status: 403,
              body: {
                success: false,
                error: `Forbidden: Audit log "${id}" already exists. Audit logs are strictly append-only and immutable.`,
              },
            };
          }
        }

        const candidate = {
          id: id ? String(id).trim() : generateServerAuditId("AUD"),
          hotelId: effectiveHotelId,
          action: cleanAction,
          details: cleanDetails,
          entityType: entityType ? String(entityType).trim() : undefined,
          entityId: entityId ? String(entityId).trim() : undefined,
          outcome: outcome === "failure" ? "failure" : "success",
          requestId: requestId ? String(requestId).trim() : undefined,
          dateTime: new Date().toISOString(),
        };

        let existingLogs: any[] = pendingStateAuditLogs(effectiveHotelId);
        try {
          existingLogs = [
            ...existingLogs,
            ...(await findRecentAuditLogsForDedupe(db, {
              hotelId: effectiveHotelId,
              requestIds: requestId ? [String(requestId).trim()] : [],
              sinceIso: new Date(Date.now() - 10_000).toISOString(),
            })),
          ];
        } catch {}

        const { newlyAdded } = mergeAuditLogsAppendOnly({
          existingLogs,
          incomingLogs: [candidate],
          caller,
          isSuperAdminCaller: caller.role === "SuperAdmin",
        });

        const persistedEntry =
          newlyAdded[0] ||
          existingLogs.find(
            (l) =>
              l &&
              (l.hotelId || "hotel-1") === effectiveHotelId &&
              ((requestId && l.requestId === String(requestId).trim()) ||
                (l.action === cleanAction && l.details === cleanDetails))
          ) ||
          candidate;

        if (newlyAdded.length > 0) {
          try {
            await appendAuditLogDocs(db, newlyAdded);
          } catch (appendErr: any) {
            console.warn("[AuditLogs] append failed; parked in state for retry:", appendErr?.message || appendErr);
            requeueAuditLogsIntoState(newlyAdded);
          }
        }

        return {
          status: 201,
          body: {
            success: true,
            deduplicated: newlyAdded.length === 0,
            auditLog: persistedEntry,
          },
        };
      })();

      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to append audit log",
      });
    }
  });
    // ---- moved from legacy/server.ts line 5759
  // Explicitly block any modification or deletion of audit logs via HTTP PUT/PATCH/DELETE
  app.all(["/api/audit-logs", "/api/audit-logs/:id"], (req, res, next) => {
    if (["PUT", "PATCH", "DELETE"].includes(req.method.toUpperCase())) {
      return res.status(403).json({
        success: false,
        error:
          "Forbidden: Audit logs are strictly append-only and immutable. Editing, replacing, or deleting audit records is prohibited.",
      });
    }
    return next();
  });
  }
}
