import type express from "express";
import type { Db } from "mongodb";
import { awaitPendingStateFlush, getStateRevision } from "../db/statePersistence";
import { mysqlPoolFromDb, queryAllNotificationsSql } from "../db/mysql/mysqlReadRepositories";
import { startStateChangeWatcher } from "../realtime/liveStateEvents";
import { notifyPushHook } from "../modules/push/pushHook";
import {
  SseClient,
  ensureExistingColNames,
  getMongoDatabase,
  memStateDoc,
  rawMongoDb,
  stateStorageMode,
} from "./core";

export function createServerNotifications(deps: {
  normalizeRole: (rawRole: string) => string;
  resolveCallerIdentity: (req: express.Request) => any;
}) {
  const { normalizeRole, resolveCallerIdentity } = deps;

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
    const { _id, password: _password, ownerPassword: _ownerPassword, aadhaarNumber: _aadhaarNumber, passportNumber: _passportNumber, ...safe } = notif;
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

    // 2. Async mirror to `notifications` collection if available (skipped in MySQL mode where pms_notifications is authoritative)
    if (stateStorageMode() !== "mysql") {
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
    }

    // 3. Phone / browser push (Firebase) for the same recipients; no-op until keys are configured
    notifyPushHook(accepted);

    // 4. Broadcast each persisted notification ONLY to authorized SSE recipients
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

    if (stateStorageMode() === "mysql") {
      const pool = mysqlPoolFromDb(db);
      if (pool) {
        await awaitPendingStateFlush();
        return queryAllNotificationsSql(pool);
      }
    }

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

        if (stateStorageMode() !== "mysql") {
          ensureExistingColNames(db)
            .then((names) => {
              if (!names.has("notifications")) return;
              return db
                .collection("notifications")
                .updateMany({ _id: { $in: targetIds as any } }, { $set: { isRead: true } });
            })
            .catch(() => {});
        }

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

      if (stateStorageMode() !== "mysql") {
        ensureExistingColNames(db)
          .then((names) => {
            if (!names.has("notifications")) return;
            return db
              .collection("notifications")
              .updateOne({ _id: notifId as any }, { $set: { isRead: true } });
          })
          .catch(() => {});
      }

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

  return {
    sseClients,
    isNotificationAuthorizedForCaller,
    sanitizeNotificationForClient,
    broadcastSseEventToAuthorized,
    persistNotificationsBatch,
    TRUSTED_PLAN_PRICES,
    loadAllNotificationsFromDb,
    handleMarkAllRead,
    handleMarkOneRead,
  };
}
