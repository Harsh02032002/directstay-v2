// HTTP routes of the "notifications" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { SseClient, getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerNotificationsRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { dispatchEmailNotification, handleMarkAllRead, handleMarkOneRead, isNotificationAuthorizedForCaller, loadAllNotificationsFromDb, persistNotificationsBatch, resolveCallerIdentity, sanitizeNotificationForClient, sseClients } = legacyCtx;
    // ---- moved from legacy/server.ts line 8673
  // =========================================================================
  // REAL-TIME NOTIFICATIONS STREAM (SERVER-SENT EVENTS)
  // =========================================================================
  app.get("/api/notifications/stream", (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Valid session required for real-time notification stream.",
      });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    // Tell reverse proxies (nginx/Apache with mod_proxy) not to buffer the event stream
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const clientId = `sse-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const client: SseClient = {
      id: clientId,
      role: caller.role,
      hotelId: caller.hotelId,
      username: caller.username,
      res,
    };
    sseClients.set(clientId, client);

    res.write(
      `event: connected\ndata: ${JSON.stringify({
        clientId,
        role: caller.role,
        hotelId: caller.hotelId,
        timestamp: new Date().toISOString(),
      })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(clientId);
      }
    }, 25_000);

    req.on("close", () => {
      clearInterval(heartbeat);
      sseClients.delete(clientId);
    });
  });
    // ---- moved from legacy/server.ts line 8782
  // 1. Fetch Paginated & Scoped Notifications for Authenticated Caller
  app.get("/api/notifications", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication is required to fetch notifications.",
      });
    }

    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(20, Math.max(1, parseInt(String(req.query.limit || "15"), 10) || 15));
    const unreadOnly = String(req.query.unreadOnly || "false").toLowerCase() === "true";
    const typeFilter = String(req.query.type || "").trim();

    try {
      const db = await getMongoDatabase();
      const allNotifs = await loadAllNotificationsFromDb(db);

      const authorized = allNotifs
        .filter((n: any) => isNotificationAuthorizedForCaller(n, caller.role, caller.hotelId))
        .map(sanitizeNotificationForClient);

      const unreadCount = authorized.filter((n: any) => !n.isRead).length;

      let filtered = authorized;
      if (unreadOnly) {
        filtered = filtered.filter((n: any) => !n.isRead);
      }
      if (typeFilter) {
        filtered = filtered.filter((n: any) => n.type === typeFilter);
      }

      const totalCount = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalCount / limit));
      const startIndex = (page - 1) * limit;
      const paginated = filtered.slice(startIndex, startIndex + limit);

      return res.json({
        success: true,
        role: caller.role,
        hotelId: caller.hotelId,
        unreadCount,
        totalCount,
        page,
        limit,
        totalPages,
        notifications: paginated,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to fetch notifications",
      });
    }
  });
    // ---- moved from legacy/server.ts line 8839
  // 2. Fetch Unread Notification Count for Authenticated Caller
  app.get("/api/notifications/unread-count", async (req, res) => {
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
      const unreadCount = allNotifs.filter(
        (n: any) =>
          isNotificationAuthorizedForCaller(n, caller.role, caller.hotelId) && !n.isRead
      ).length;

      return res.json({
        success: true,
        unreadCount,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to fetch unread notification count",
      });
    }
  });
    // ---- moved from legacy/server.ts line 8869
  // 3. Create & Persist a Verified Notification Event
  app.post("/api/notifications", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication is required to create notifications.",
      });
    }

    const {
      id,
      hotelId,
      recipientRole = "All",
      title,
      message,
      type = "system",
      severity = "info",
      linkPath,
      entityId,
      dedupeKey,
      sendEmail,
      emailRecipient,
    } = req.body || {};

    if (!title || !String(title).trim() || !message || !String(message).trim()) {
      return res.status(400).json({
        success: false,
        error: "Notification title and message are required.",
      });
    }

    const targetHotelId = String(hotelId || caller.hotelId || "");
    if (!targetHotelId) {
      return res.status(400).json({
        success: false,
        error: "Target hotelId is required.",
      });
    }

    // Tenant authorization: non-SuperAdmin callers can only emit notifications for their own hotel
    // (or platform registration/escalation alerts directed to SUPERADMIN regarding their own hotel)
    if (
      caller.role !== "SuperAdmin" &&
      targetHotelId !== caller.hotelId &&
      targetHotelId !== "SUPERADMIN"
    ) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Role "${caller.role}" (${caller.hotelId}) cannot create notifications for hotel "${targetHotelId}".`,
      });
    }

    try {
      const db = await getMongoDatabase();
      const persisted = await persistNotificationsBatch(db, [
        {
          id,
          hotelId: targetHotelId,
          recipientRole,
          title: String(title).trim(),
          message: String(message).trim(),
          type,
          severity,
          isRead: false,
          createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
          linkPath,
          entityId,
          dedupeKey,
        },
      ]);

      let emailNotification = undefined;
      if (sendEmail && emailRecipient && persisted.length > 0) {
        emailNotification = await dispatchEmailNotification({
          eventType: String(type || "notification"),
          recipientEmail: String(emailRecipient),
          subject: String(title).trim(),
          textBody: String(message).trim(),
          dedupeKey: dedupeKey ? `email:${dedupeKey}` : undefined,
        });
      }

      return res.status(201).json({
        success: true,
        createdCount: persisted.length,
        deduplicated: persisted.length === 0,
        notification: persisted[0] ? sanitizeNotificationForClient(persisted[0]) : null,
        emailNotification,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to persist notification",
      });
    }
  });
    // ---- moved from legacy/server.ts line 9731
  app.patch("/api/notifications/read-all", handleMarkAllRead);
    // ---- moved from legacy/server.ts line 9732
  app.post("/api/notifications/read-all", handleMarkAllRead);
    // ---- moved from legacy/server.ts line 9824
  app.patch("/api/notifications/:id/read", handleMarkOneRead);
    // ---- moved from legacy/server.ts line 9825
  app.post("/api/notifications/:id/read", handleMarkOneRead);
  }
}
