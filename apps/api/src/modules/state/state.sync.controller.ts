import type { Request, Response } from "express";
import { getStateRevision } from "../../db/statePersistence";
import {
  getMongoDatabase,
  scheduleDomainCollectionSync,
  setMemStateDoc,
  withStateWriteLock,
} from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { findStoredAuditLogIds } from "../audit-logs/auditLogs.repository";
import { auditLogIdsToLookUp, enforceSyncTenantAndValidation } from "./state.sync.tenant.service";
import { normalizeSyncedCheckinsAndInvoices } from "./state.sync.invoices.service";
import { stripSyncRoomConflicts } from "../stays/roomConflicts";
import { protectServerLinenOnSync } from "../laundry/linenSyncGuard";
import { getTodayIst } from "@directstay/shared/dates/reportingDates";

export function createStateSyncController(legacyCtx: LegacyRouteContext) {
  const {
    broadcastSseEventToAuthorized,
    isNotificationAuthorizedForCaller,
    resolveCallerIdentity,
    sanitizeNotificationForClient,
  } = legacyCtx;

  const syncDbState = async (req: Request, res: Response) => {
    const { data } = req.body || {};
    if (!data || typeof data !== "object") {
      return res.status(400).json({
        success: false,
        error: "Invalid PMS data payload",
      });
    }

    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Valid authentication session required to synchronize state.",
      });
    }

    // Derive role and hotelId strictly from the verified server-side session
    const callerRole = caller.role;
    const callerHotelId = caller.hotelId;
    const targetHotelId = String(req.headers["x-target-hotel-id"] || "").trim();

    if (
      targetHotelId &&
      callerRole !== "SuperAdmin" &&
      callerHotelId &&
      callerHotelId !== targetHotelId
    ) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Tenant isolation violation. Role "${caller.rawRole || callerRole}" (${callerHotelId}) cannot modify records of "${targetHotelId}".`,
      });
    }

    try {
      const syncResult = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();

        // Inspect previous state to detect server-confirmed domain events & enforce tenant boundaries
        const prevDoc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc && prevDoc.data ? prevDoc.data : {};
        const currentRevision = getStateRevision(prevData);
        const requestedExpectedRev =
          req.body?.expectedRevision !== undefined
            ? req.body.expectedRevision
            : (data as any)?._stateRevision;
        if (
          requestedExpectedRev !== undefined &&
          requestedExpectedRev !== null &&
          Number.isFinite(Number(requestedExpectedRev)) &&
          Number(requestedExpectedRev) >= 0 &&
          req.headers["x-force-overwrite"] !== "true" &&
          currentRevision > Number(requestedExpectedRev)
        ) {
          return {
            status: 409,
            body: {
              success: false,
              conflict: true,
              latestRevision: currentRevision,
              error: `Stale state revision (${requestedExpectedRev} < ${currentRevision}). Refresh before saving.`,
            },
          };
        }

        const changedKeys = new Set<string>(Object.keys(data));

        const auditIdsToLookUp = auditLogIdsToLookUp(data, prevData);
        const storedAuditLogIds =
          auditIdsToLookUp.length > 0 ? await findStoredAuditLogIds(db, auditIdsToLookUp) : null;

        const tenantOut = enforceSyncTenantAndValidation({
          req,
          data,
          prevData,
          changedKeys,
          caller,
          callerRole,
          callerHotelId,
          legacyCtx,
          storedAuditLogIds,
        });
        if (tenantOut.errorResponse) {
          return tenantOut.errorResponse;
        }
        const explicitDeletedInvSet = tenantOut.explicitDeletedInvSet!;
        const explicitDeletedBkgSet = tenantOut.explicitDeletedBkgSet!;
        const isSuperAdminCaller = Boolean(tenantOut.isSuperAdminCaller);
        const scopedSuperAdminHotelId = tenantOut.scopedSuperAdminHotelId || "";
        const effectiveSyncHotelId = scopedSuperAdminHotelId || callerHotelId;

        // One room, one stay: a new or moved reservation/check-in may not take a room someone else holds.
        // Only the clashing rows are dropped; everything else in this save still goes through.
        const roomConflicts = stripSyncRoomConflicts({ incoming: data, prev: prevData, todayIso: getTodayIst() });
        // Linen counts, linen laundry batches and their movements belong to the server (Laundry module).
        const linenGuard = protectServerLinenOnSync(data, prevData, changedKeys);
        // Subscription coupons are written only by /api/superadmin/coupons; a browser save never changes them.
        if (Object.prototype.hasOwnProperty.call(data, "platformCoupons")) {
          delete data.platformCoupons;
          changedKeys.delete("platformCoupons");
        }

        const mergedStateData: Record<string, any> = {
          ...prevData,
          ...data,
        };

        await normalizeSyncedCheckinsAndInvoices({
          db,
          data,
          prevData,
          mergedStateData,
          caller,
          callerHotelId: effectiveSyncHotelId,
          explicitDeletedInvSet,
          explicitDeletedBkgSet,
          isSuperAdminCaller: isSuperAdminCaller && !scopedSuperAdminHotelId,
          legacyCtx,
        });

        // Clean up GRC registry entries for explicitly cascade-deleted bookings/checkins
        if (explicitDeletedBkgSet.size > 0) {
          try {
            const delArr = Array.from(explicitDeletedBkgSet);
            const grcDelFilter: any = {
              $or: [{ bookingId: { $in: delArr } }, { checkinId: { $in: delArr } }],
            };
            if (scopedSuperAdminHotelId) {
              grcDelFilter.hotelId = scopedSuperAdminHotelId;
            } else if (!isSuperAdminCaller && callerHotelId) {
              grcDelFilter.hotelId = callerHotelId;
            }
            await db.collection("grc_registry").deleteMany(grcDelFilter);
          } catch {
            // Non-fatal GRC registry cleanup
          }
        }

        const prevNotifIds = new Set(
          (Array.isArray(prevData.notifications) ? prevData.notifications : []).map(
            (n: any) => n?.id
          )
        );

        // Check for subscription expiry approaching (<= 7 days) or expired on active hotels
        const incomingHotels: any[] = Array.isArray(mergedStateData.hotels)
          ? mergedStateData.hotels
          : [];
        const incomingNotifs: any[] = Array.isArray(mergedStateData.notifications)
          ? [...mergedStateData.notifications]
          : [];
        const existingDedupeKeys = new Set(
          incomingNotifs.map(
            (n: any) => n?.dedupeKey || `${n?.hotelId}:${n?.type}:${n?.entityId}:${n?.title}`
          )
        );

        let addedExpiryNotif = false;
        const todayMs = Date.now();
        for (const h of incomingHotels) {
          if (!h || !h.id || !h.subscriptionEndDate) continue;
          const endMs = new Date(h.subscriptionEndDate).getTime();
          if (isNaN(endMs)) continue;
          const daysLeft = Math.ceil((endMs - todayMs) / (1000 * 60 * 60 * 24));

          if (daysLeft < 0 && h.subscriptionStatus !== "Expired") {
            const expKey = `${h.id}:subscription:expired:${h.subscriptionEndDate}`;
            if (!existingDedupeKeys.has(expKey)) {
              existingDedupeKeys.add(expKey);
              addedExpiryNotif = true;
              incomingNotifs.unshift(
                {
                  id: `NTF-EXP-${h.id}-${Date.now()}`,
                  hotelId: h.id,
                  recipientRole: "All",
                  title: `Subscription Expired: ${h.name}`,
                  message: `Your ${h.subscriptionPlan || "SaaS"} subscription expired on ${h.subscriptionEndDate}. Please renew to maintain uninterrupted access.`,
                  type: "subscription",
                  severity: "error",
                  isRead: false,
                  createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
                  linkPath: "/hotelowner/subscription",
                  entityId: h.id,
                  dedupeKey: expKey,
                },
                {
                  id: `NTF-SA-EXP-${h.id}-${Date.now()}`,
                  hotelId: "SUPERADMIN",
                  recipientRole: "SuperAdmin",
                  title: `Tenant Subscription Expired: ${h.name}`,
                  message: `${h.name} (${h.subscriptionPlan || "Plan"}) subscription expired on ${h.subscriptionEndDate}.`,
                  type: "subscription",
                  severity: "warning",
                  isRead: false,
                  createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
                  linkPath: "/superadmin/subscriptions",
                  entityId: h.id,
                  dedupeKey: `SUPERADMIN:${expKey}`,
                }
              );
            }
          } else if (daysLeft >= 0 && daysLeft <= 7) {
            const warnKey = `${h.id}:subscription:expiring:${h.subscriptionEndDate}`;
            if (!existingDedupeKeys.has(warnKey)) {
              existingDedupeKeys.add(warnKey);
              addedExpiryNotif = true;
              incomingNotifs.unshift({
                id: `NTF-WARN-${h.id}-${Date.now()}`,
                hotelId: h.id,
                recipientRole: "All",
                title: `Subscription Expiring Soon (${daysLeft}d left)`,
                message: `Your ${h.subscriptionPlan || "SaaS"} plan for ${h.name} expires on ${h.subscriptionEndDate}.`,
                type: "subscription",
                severity: "warning",
                isRead: false,
                createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
                linkPath: "/hotelowner/subscription",
                entityId: h.id,
                dedupeKey: warnKey,
              });
            }
          }
        }

        mergedStateData.notifications = incomingNotifs;
        if (addedExpiryNotif) {
          changedKeys.add("notifications");
        }

        // 1. Upsert full state backup document in pms_app_state collection
        const updatedAtIso = new Date().toISOString();
        mergedStateData._stateRevision = getStateRevision(prevData) + 1;
        mergedStateData._stateUpdatedAt = updatedAtIso;
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          {
            _id: "FULL_PMS_BACKUP" as any,
            data: mergedStateData,
            updatedAt: updatedAtIso,
          },
          { upsert: true }
        );
        setMemStateDoc({
          _id: "FULL_PMS_BACKUP",
          data: { ...mergedStateData },
          updatedAt: updatedAtIso,
        });

        // 2. Coalesce & sync ONLY touched domain documents in MongoDB Atlas asynchronously (<5ms HTTP response)
        scheduleDomainCollectionSync(db, mergedStateData, changedKeys, prevData);

        // 3. Broadcast any newly added notifications over SSE to authorized clients
        const newlySyncedNotifs = incomingNotifs.filter(
          (n: any) => n && n.id && !prevNotifIds.has(n.id)
        );
        for (const notif of newlySyncedNotifs) {
          const clean = sanitizeNotificationForClient(notif);
          broadcastSseEventToAuthorized("notification", clean, (client) =>
            isNotificationAuthorizedForCaller(clean, client.role, client.hotelId)
          );
        }

        return {
          status: 200,
          body: {
            success: true,
            dbName: db.databaseName,
            updatedAt: updatedAtIso,
            stateRevision: mergedStateData._stateRevision,
            ...(roomConflicts.length ? { roomConflicts } : {}),
            ...(linenGuard.rejected.length ? { linenRejected: linenGuard.rejected } : {}),
          },
        };
      });

      return res.status(syncResult.status).json(syncResult.body);
    } catch (err: any) {
      console.error("MongoDB Atlas sync error:", err.message);
      return res.status(500).json({
        success: false,
        error: "Failed to synchronize state with cloud database.",
      });
    }
  };

  return { syncDbState };
}
