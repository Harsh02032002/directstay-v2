// HTTP routes of the "pms-modules" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { validateBookingOrCheckinRecord } from "@directstay/shared/validation/idValidation";
import { getStateRevision, awaitPendingStateFlush } from "../../db/statePersistence";
import { mysqlPoolFromDb, queryModuleCollectionSql } from "../../db/mysql/mysqlReadRepositories";
import { getMongoDatabase, memStateDoc, sanitizeOtaChannelForResponse, setMemStateDoc, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerPmsModulesRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { ALLOWED_MODULE_COLLECTIONS, isCallerAuthorizedForHotel, resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 12068
  app.get("/api/pms/modules/:collection", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const colKey = String(req.params.collection || "").trim();
    if (!ALLOWED_MODULE_COLLECTIONS.has(colKey)) {
      return res.status(400).json({ success: false, error: `Unsupported module collection: ${colKey}` });
    }
    const targetHotelId = String(req.query.hotelId || req.headers["x-target-hotel-id"] || caller.hotelId || "hotel-1").trim();
    if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cannot read module "${colKey}" for hotel "${targetHotelId}".`,
      });
    }
    try {
      const db = await getMongoDatabase();
      const pageParam = req.query.page ? parseInt(String(req.query.page), 10) : null;
      const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : null;
      const pool = mysqlPoolFromDb(db);
      if (pool) {
        await awaitPendingStateFlush();
        const sqlOut = await queryModuleCollectionSql(
          pool,
          colKey,
          targetHotelId,
          pageParam && limitParam ? { page: pageParam, limit: limitParam } : {}
        );
        if (sqlOut) {
          const items =
            colKey === "otaChannels"
              ? sqlOut.items.map(sanitizeOtaChannelForResponse)
              : sqlOut.items;
          if (pageParam && limitParam) {
            const page = Math.max(1, pageParam);
            const limit = Math.min(100, Math.max(1, limitParam));
            const total = sqlOut.total;
            const totalPages = Math.max(1, Math.ceil(total / limit));
            return res.json({
              success: true,
              collection: colKey,
              hotelId: targetHotelId,
              items,
              pagination: {
                page,
                limit,
                total,
                totalPages,
                hasPrevPage: page > 1,
                hasNextPage: page < totalPages,
              },
            });
          }
          return res.json({ success: true, collection: colKey, hotelId: targetHotelId, items });
        }
      }
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const rawArr: any[] = Array.isArray(doc?.data?.[colKey]) ? doc.data[colKey] : [];
      const filtered = rawArr.filter((item) => item && (!item.hotelId || item.hotelId === targetHotelId));
      const items =
        colKey === "otaChannels"
          ? filtered.map(sanitizeOtaChannelForResponse)
          : filtered;

      if (pageParam && limitParam) {
        const page = Math.max(1, pageParam);
        const limit = Math.min(100, Math.max(1, limitParam));
        const total = items.length;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const skip = (page - 1) * limit;
        const paged = items.slice(skip, skip + limit);
        return res.json({
          success: true,
          collection: colKey,
          hotelId: targetHotelId,
          items: paged,
          pagination: {
            page,
            limit,
            total,
            totalPages,
            hasPrevPage: page > 1,
            hasNextPage: page < totalPages,
          },
        });
      }

      return res.json({ success: true, collection: colKey, hotelId: targetHotelId, items });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch module data" });
    }
  });
    // ---- moved from legacy/server.ts line 12126
  app.post("/api/pms/modules/:collection", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const colKey = String(req.params.collection || "").trim();
    if (!ALLOWED_MODULE_COLLECTIONS.has(colKey)) {
      return res.status(400).json({ success: false, error: `Unsupported module collection: ${colKey}` });
    }
    const targetHotelId = String(req.body?.hotelId || req.headers["x-target-hotel-id"] || caller.hotelId || "hotel-1").trim();
    if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cannot modify module "${colKey}" for hotel "${targetHotelId}".`,
      });
    }
    const incomingItems = Array.isArray(req.body?.items)
      ? req.body.items
      : req.body?.item
      ? [req.body.item]
      : null;

    if (!incomingItems) {
      return res.status(400).json({ success: false, error: "Payload must include items[] or item{}" });
    }

    // Backend RBAC guard for sensitive collections on /api/pms/modules/:collection
    const modCallerRoleLower = String(caller.rawRole || caller.role || "").trim().toLowerCase();
    const isModPrivilegedAdmin =
      caller.role === "SuperAdmin" ||
      caller.isSuperAdmin === true ||
      modCallerRoleLower === "admin" ||
      modCallerRoleLower === "owner" ||
      modCallerRoleLower === "hoteladmin" ||
      modCallerRoleLower === "superadmin";

    if (!isModPrivilegedAdmin && (colKey === "rbacMatrix" || colKey === "rolePermissions" || colKey === "staff")) {
      try {
        const dbCheck = await getMongoDatabase();
        const stateDoc = await dbCheck.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const rolePerms: any[] = Array.isArray(stateDoc?.data?.rolePermissions) ? stateDoc.data.rolePermissions : [];
        const matched = rolePerms.find(
          (rp: any) =>
            rp &&
            (!rp.hotelId || rp.hotelId === targetHotelId) &&
            String(rp.roleName || "").trim().toLowerCase() === modCallerRoleLower
        );
        const allowed = Boolean(
          matched?.canManageStaff ||
          matched?.modulePermissions?.staff?.manage ||
          matched?.modulePermissions?.roles?.manage ||
          modCallerRoleLower === "manager"
        );
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: `Forbidden: Role "${caller.rawRole || caller.role}" cannot modify "${colKey}".`,
          });
        }
      } catch {
        return res.status(403).json({ success: false, error: `Forbidden: Cannot verify permission for "${colKey}".` });
      }
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc && prevDoc.data ? prevDoc.data : {};
        const currentRev = getStateRevision(prevData);
        const requestedExpectedRev = req.body?.expectedRevision;
        if (
          requestedExpectedRev !== undefined &&
          requestedExpectedRev !== null &&
          Number.isFinite(Number(requestedExpectedRev)) &&
          Number(requestedExpectedRev) >= 0 &&
          req.headers["x-force-overwrite"] !== "true" &&
          currentRev > Number(requestedExpectedRev)
        ) {
          return {
            status: 409,
            body: {
              success: false,
              conflict: true,
              latestRevision: currentRev,
              error: `Stale state revision (${requestedExpectedRev} < ${currentRev}). Refresh before saving module "${colKey}".`,
            },
          };
        }

        const prevArr: any[] = Array.isArray(prevData[colKey]) ? prevData[colKey] : [];

        if (colKey === "bookings" || colKey === "checkins") {
          const prevById = new Map<string, any>();
          for (const pi of prevArr) {
            if (pi && pi.id) prevById.set(String(pi.id), pi);
          }
          for (const item of incomingItems) {
            if (!item || typeof item !== "object") continue;
            const prevMatch = item.id ? prevById.get(String(item.id)) : null;
            const chk = validateBookingOrCheckinRecord(item, prevMatch || null);
            if (!chk.valid) {
              return { status: 400, body: { success: false, error: chk.error || "Invalid Guest ID proof or Corporate GSTIN." } };
            }
          }
        }

        let updatedHotelItems: any[];
        if (Array.isArray(req.body?.items)) {
          // Full hotel-scoped replacement for this collection
          const otherHotelItems = prevArr.filter((i: any) => i && i.hotelId && i.hotelId !== targetHotelId);
          let ownItems = incomingItems.map((i: any) => ({ ...i, hotelId: targetHotelId }));

          // Enforce finalized invoice immutability on /api/pms/modules/invoices too
          if (colKey === "invoices") {
            const isFinalInv = (i: any) => Boolean(i && (i.isFinalInvoice === true || i.invoiceStatus === "Finalized"));
            const prevOwnFinals = new Map<string, any>();
            for (const pInv of prevArr) {
              if (pInv && pInv.id && (!pInv.hotelId || pInv.hotelId === targetHotelId) && isFinalInv(pInv)) {
                prevOwnFinals.set(String(pInv.id), pInv);
              }
            }
            const explicitDelSet = new Set<string>(
              isModPrivilegedAdmin && Array.isArray(req.body?.explicitDeletedInvoiceIds)
                ? req.body.explicitDeletedInvoiceIds.map((x: any) => String(x || "").trim()).filter(Boolean)
                : []
            );
            ownItems = ownItems.map((inv: any) => {
              const prevInv = inv?.id ? prevOwnFinals.get(String(inv.id)) : undefined;
              if (prevInv) {
                if (inv.isSuperseded === true && inv.supersededByInvoiceId && inv.supersededByInvoiceNumber && !prevInv.isSuperseded) {
                  return {
                    ...prevInv,
                    isSuperseded: true,
                    invoiceStatus: "Superseded",
                    supersededByInvoiceId: inv.supersededByInvoiceId,
                    supersededByInvoiceNumber: inv.supersededByInvoiceNumber,
                    supersededAt: inv.supersededAt || new Date().toISOString(),
                  };
                }
                return prevInv;
              }
              return inv;
            });
            const presentIds = new Set(ownItems.map((i: any) => String(i?.id || "")).filter(Boolean));
            for (const [prevId, prevInv] of prevOwnFinals.entries()) {
              if (!presentIds.has(prevId) && !explicitDelSet.has(prevId)) {
                ownItems.push(prevInv);
              }
            }
          }

          updatedHotelItems = ownItems;
          prevData[colKey] = [...otherHotelItems, ...ownItems];
        } else {
          // Upsert single item (force targetHotelId to prevent cross-tenant spoofing)
          const existingForeign = prevArr.find((i: any) => i && i.id === req.body.item?.id && i.hotelId && i.hotelId !== targetHotelId);
          if (existingForeign) {
            return { status: 403, body: { success: false, error: "Forbidden: Item ID belongs to another property." } };
          }
          const prevMatch = prevArr.find((i: any) => i && i.id === req.body.item?.id);
          if (
            colKey === "invoices" &&
            prevMatch &&
            (prevMatch.isFinalInvoice === true || prevMatch.invoiceStatus === "Finalized") &&
            !(req.body.item?.isSuperseded === true && req.body.item?.supersededByInvoiceId && !prevMatch.isSuperseded)
          ) {
            return {
              status: 409,
              body: {
                success: false,
                error: `Finalized invoice ${prevMatch.invoiceNumber || prevMatch.id} is immutable. Use Reissue or Post-Checkout Revision.`,
              },
            };
          }
          const item = { ...req.body.item, hotelId: targetHotelId };
          const exists = prevArr.some((i: any) => i && i.id === item.id);
          prevData[colKey] = exists
            ? prevArr.map((i: any) => (i && i.id === item.id ? item : i))
            : [item, ...prevArr];
          updatedHotelItems = prevData[colKey].filter((i: any) => i && i.hotelId === targetHotelId);
        }

        const updatedAtIso = new Date().toISOString();
        const nextRev = currentRev + 1;
        prevData._stateRevision = nextRev;
        prevData._stateUpdatedAt = updatedAtIso;
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        setMemStateDoc({
          _id: "FULL_PMS_BACKUP",
          data: { ...prevData },
          updatedAt: updatedAtIso,
        });
        await syncAllDomainCollections(db, prevData, new Set([colKey]));
        return {
          status: 200,
          body: {
            success: true,
            collection: colKey,
            hotelId: targetHotelId,
            items: updatedHotelItems,
            updatedAt: updatedAtIso,
            stateRevision: nextRev,
          },
        };
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || "Failed to persist module data" });
    }
  });
  }
}
