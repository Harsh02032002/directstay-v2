// HTTP routes of the "guest-services" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { claimIdempotencyKey, completeIdempotencyKey, releaseIdempotencyKey, IdempotencyConflictError } from "../../db/statePersistence";
import { IS_LOCAL_READONLY_SANDBOX, generateServerAuditId, getMongoDatabase, memStateDoc, rawMongoDb, setMemStateDoc, syncAuditLogsAppendOnly, syncCollectionDocs, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerGuestServicesRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { formatAuthoritativeActor, processedServiceAllocationRequestIds, processedServiceCreateRequestIds, verifyAuthorizedHotelStaffForService } = legacyCtx;
    // ---- moved from legacy/server.ts line 9905
  // 1. List Saved Guest Services & Allocations for the Current Hotel
  app.get("/api/guest-services", async (req, res) => {
    const auth = verifyAuthorizedHotelStaffForService(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    try {
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const currentState = doc && doc.data ? doc.data : {};
      const allRecords: any[] = Array.isArray(currentState.waterBottles)
        ? currentState.waterBottles
        : [];

      const hotelRecords = allRecords.filter(
        (r) => r && (r.hotelId || "hotel-1") === auth.effectiveHotelId
      );
      const services = hotelRecords
        .filter((r) => r.recordType === "service_catalog")
        .map((r) => ({
          id: r.id,
          hotelId: r.hotelId || auth.effectiveHotelId,
          name: r.serviceName || "Service",
          amount: Number(r.configuredAmount ?? r.chargeAmount ?? 0),
          createdAt: r.dateTime || r.date,
          createdBy: r.deliveredBy,
        }));
      const allocations = hotelRecords.filter((r) => r.recordType === "service_allocation");

      return res.json({
        success: true,
        hotelId: auth.effectiveHotelId,
        services,
        allocations,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to load guest services",
      });
    }
  });
    // ---- moved from legacy/server.ts line 9951
  // 2. Add / Save a New Guest Service (Service Name + Validated Amount)
  app.post("/api/guest-services", async (req, res) => {
    const auth = verifyAuthorizedHotelStaffForService(req);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const { serviceName, name, amount, requestId } = req.body || {};
    const trimmedName = String(serviceName ?? name ?? "").trim();

    if (!trimmedName || trimmedName.length > 120) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: A valid Service Name (1-120 characters) is required.",
      });
    }

    if (amount === undefined || amount === null || String(amount).trim() === "") {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Service Amount (₹) is required.",
      });
    }

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0 || parsedAmount > 1_000_000) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Service Amount (₹) must be a valid non-negative number (0 to 1,000,000).",
      });
    }

    const roundedAmount = parseFloat(parsedAmount.toFixed(2));
    const cleanReqId = requestId ? String(requestId).trim() : "";
    const reqKey = cleanReqId ? `${auth.effectiveHotelId}:${cleanReqId}` : "";
    let idemRecordId: string | null = null;

    try {
      const db = await getMongoDatabase();
      if (cleanReqId) {
        const claim = await claimIdempotencyKey({
          db,
          rawDb: rawMongoDb,
          hotelId: auth.effectiveHotelId,
          scope: "guest_service_create",
          key: cleanReqId,
          isSandbox: IS_LOCAL_READONLY_SANDBOX,
        });
        if (claim?.action === "replay") {
          return res.status(409).json({
            success: false,
            duplicate: true,
            error: "Duplicate request: This service creation request has already been processed.",
          });
        }
        idemRecordId = claim?.recordId || null;
      }

      const routeRes = await withStateWriteLock(async () => {
        const doc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? { ...doc.data } : {};
        const existingRecords: any[] = Array.isArray(currentState.waterBottles)
          ? currentState.waterBottles
          : [];

        if (
          cleanReqId &&
          existingRecords.some(
            (r) =>
              r &&
              r.recordType === "service_catalog" &&
              (r.hotelId || "hotel-1") === auth.effectiveHotelId &&
              r.requestId === cleanReqId
          )
        ) {
          return {
            status: 409,
            body: {
              success: false,
              duplicate: true,
              error: "Duplicate request: This service has already been saved.",
            },
          };
        }

        const nowIso = new Date().toISOString();
        const todayStr = nowIso.split("T")[0];
        const nowDisplay = nowIso.replace("T", " ").substring(0, 16);
        const serviceId = `SRV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

        const catalogRecord = {
          id: serviceId,
          serviceId,
          requestId: cleanReqId || serviceId,
          hotelId: auth.effectiveHotelId,
          recordType: "service_catalog" as const,
          serviceName: trimmedName,
          configuredAmount: roundedAmount,
          chargeAmount: roundedAmount,
          isChargeable: true,
          roomNumber: "CATALOG",
          quantity: 0,
          date: todayStr,
          dateTime: nowDisplay,
          deliveredBy: auth.caller.username || "Front Desk Staff",
        };

        const updatedWaterBottles = [catalogRecord, ...existingRecords];
        currentState.waterBottles = updatedWaterBottles;

        const srvAuditActor = formatAuthoritativeActor({
          authenticated: true,
          fromSession: true,
          username: auth.caller.username || auth.caller.role,
          role: auth.caller.role,
          rawRole: auth.caller.role,
        });
        const srvAuditEntry = {
          id: generateServerAuditId("AUD-SRV"),
          hotelId: auth.effectiveHotelId,
          action: "Guest Service Added",
          performedBy: srvAuditActor.performedBy,
          actorId: srvAuditActor.actorId,
          actorUsername: srvAuditActor.actorUsername,
          actorRole: srvAuditActor.actorRole,
          entityType: "service_catalog",
          entityId: serviceId,
          outcome: "success" as const,
          requestId: catalogRecord.requestId,
          dateTime: nowIso,
          persistedAt: nowIso,
          details: `Added saved guest service "${trimmedName}" with amount ₹${roundedAmount}`,
        };
        const existingAuditLogsForSrv: any[] = Array.isArray(currentState.auditLogs)
          ? currentState.auditLogs
          : [];
        currentState.auditLogs = [srvAuditEntry, ...existingAuditLogsForSrv];
        currentState._stateRevision = Number(currentState._stateRevision || 0) + 1;

        if (!IS_LOCAL_READONLY_SANDBOX && rawMongoDb) {
          await rawMongoDb.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
            { upsert: true }
          );
          setMemStateDoc({ _id: "FULL_PMS_BACKUP", data: currentState, updatedAt: nowIso });
        } else {
          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
            { upsert: true }
          );
        }
        await Promise.all([
          syncCollectionDocs(db, "water_bottles", updatedWaterBottles),
          syncAuditLogsAppendOnly(db, [srvAuditEntry]),
        ]);

        return {
          status: 201,
          body: {
            success: true,
            stateRevision: currentState._stateRevision,
            service: {
              id: serviceId,
              hotelId: auth.effectiveHotelId,
              name: trimmedName,
              amount: roundedAmount,
              createdAt: nowDisplay,
              createdBy: catalogRecord.deliveredBy,
            },
            catalogRecord,
            auditLog: srvAuditEntry,
          },
        };
      });

      if (idemRecordId) {
        await completeIdempotencyKey({ db, rawDb: rawMongoDb, recordId: idemRecordId, response: routeRes.body, isSandbox: IS_LOCAL_READONLY_SANDBOX });
      }
      return res.status(routeRes.status).json(routeRes.body);
    } catch (err: any) {
      if (reqKey) processedServiceCreateRequestIds.delete(reqKey);
      if (idemRecordId) {
        const db = await getMongoDatabase().catch(() => null);
        if (db) await releaseIdempotencyKey({ db, rawDb: rawMongoDb, recordId: idemRecordId, isSandbox: IS_LOCAL_READONLY_SANDBOX });
      }
      return res.status(err instanceof IdempotencyConflictError ? 409 : 500).json({
        success: false,
        error: err?.message || "Failed to save guest service",
      });
    }
  });
    // ---- moved from legacy/server.ts line 10147
  // 3. Allocate a Saved Guest Service to an Occupied Room (Complimentary vs Chargeable)
  app.post("/api/guest-services/allocate", async (req, res) => {
    const auth = verifyAuthorizedHotelStaffForService(req);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const { roomNumber, serviceId, isChargeable, requestId } = req.body || {};
    const targetRoomNo = String(roomNumber ?? "").trim();
    const targetServiceId = String(serviceId ?? "").trim();
    const cleanRequestId = String(requestId ?? "").trim();

    if (!targetRoomNo) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Occupied room selection is required.",
      });
    }

    if (!targetServiceId) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Please select a valid service to allocate.",
      });
    }

    // Idempotency / duplicate-click guard
    const dedupeKey = cleanRequestId
      ? `${auth.effectiveHotelId}:${cleanRequestId}`
      : "";
    let allocIdemRecordId: string | null = null;

    try {
      const db = await getMongoDatabase();
      if (cleanRequestId) {
        const claim = await claimIdempotencyKey({
          db,
          rawDb: rawMongoDb,
          hotelId: auth.effectiveHotelId,
          scope: "guest_service_allocate",
          key: cleanRequestId,
          isSandbox: IS_LOCAL_READONLY_SANDBOX,
        });
        if (claim?.action === "replay") {
          return res.status(409).json({
            success: false,
            duplicate: true,
            error: "Duplicate click prevented: This service allocation has already been processed.",
          });
        }
        allocIdemRecordId = claim?.recordId || null;
      }

      const routeRes = await withStateWriteLock(async () => {
        const doc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? { ...doc.data } : {};

      const existingRooms: any[] = Array.isArray(currentState.rooms)
        ? currentState.rooms
        : [];
      const existingCheckins: any[] = Array.isArray(currentState.checkins)
        ? currentState.checkins
        : [];
      const existingWaterBottles: any[] = Array.isArray(currentState.waterBottles)
        ? currentState.waterBottles
        : [];

      // Check persisted records for duplicate requestId
      if (cleanRequestId) {
        const alreadyInLogs = existingWaterBottles.some(
          (w) =>
            w &&
            w.recordType === "service_allocation" &&
            (w.hotelId || "hotel-1") === auth.effectiveHotelId &&
            w.requestId === cleanRequestId
        );
        const alreadyInCheckins = existingCheckins.some(
          (c) =>
            c &&
            (c.hotelId || "hotel-1") === auth.effectiveHotelId &&
            Array.isArray(c.allocatedServices) &&
            c.allocatedServices.some((s: any) => s && s.requestId === cleanRequestId)
        );
        if (alreadyInLogs || alreadyInCheckins) {
          return res.status(409).json({
            success: false,
            duplicate: true,
            error: "Duplicate click prevented: This service allocation was already saved.",
          });
        }
      }

      // 1. Verify that the room belongs to the current hotel
      const hotelRoom = existingRooms.find(
        (r) =>
          r &&
          (r.hotelId || "hotel-1") === auth.effectiveHotelId &&
          String(r.number).trim() === targetRoomNo
      );
      if (!hotelRoom) {
        if (dedupeKey) processedServiceAllocationRequestIds.delete(dedupeKey);
        return res.status(404).json({
          success: false,
          error: `Validation Error: Room ${targetRoomNo} does not belong to the current hotel (${auth.effectiveHotelId}).`,
        });
      }

      // 2. Verify that the room has an active guest stay
      const activeStay = existingCheckins.find(
        (c) =>
          c &&
          (c.hotelId || "hotel-1") === auth.effectiveHotelId &&
          !c.checkedOutDateTime &&
          (String(c.roomNumber).trim() === targetRoomNo ||
            (Array.isArray(c.bookedRooms) &&
              c.bookedRooms.some((br: any) => String(br?.roomNumber).trim() === targetRoomNo)))
      );

      if (!activeStay) {
        if (dedupeKey) processedServiceAllocationRequestIds.delete(dedupeKey);
        return res.status(400).json({
          success: false,
          error: `Validation Error: Room ${targetRoomNo} does not have an active in-house guest stay.`,
        });
      }

      // 3. Look up authoritative saved service definition on the backend (do NOT trust frontend amount)
      const catalogService = existingWaterBottles.find(
        (w) =>
          w &&
          w.recordType === "service_catalog" &&
          (w.hotelId || "hotel-1") === auth.effectiveHotelId &&
          (String(w.id) === targetServiceId || String(w.serviceId) === targetServiceId)
      );

      if (!catalogService) {
        if (dedupeKey) processedServiceAllocationRequestIds.delete(dedupeKey);
        return res.status(404).json({
          success: false,
          error: "Validation Error: Selected service was not found in this hotel's saved services.",
        });
      }

      const authoritativeAmount = parseFloat(
        Number(catalogService.configuredAmount ?? catalogService.chargeAmount ?? 0).toFixed(2)
      );
      if (!Number.isFinite(authoritativeAmount) || authoritativeAmount < 0) {
        if (dedupeKey) processedServiceAllocationRequestIds.delete(dedupeKey);
        return res.status(400).json({
          success: false,
          error: "Validation Error: Configured service amount is invalid.",
        });
      }

      const authoritativeServiceName = String(catalogService.serviceName || "Room Service").trim();
      const shouldChargeGuest = Boolean(isChargeable);
      const chargedAmount = shouldChargeGuest ? authoritativeAmount : 0;

      const nowIso = new Date().toISOString();
      const todayStr = nowIso.split("T")[0];
      const nowDisplay = nowIso.replace("T", " ").substring(0, 16);
      const allocationId = `SALLOC-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const allocationRecord = {
        id: allocationId,
        requestId: cleanRequestId || allocationId,
        hotelId: auth.effectiveHotelId,
        serviceId: String(catalogService.id),
        serviceName: authoritativeServiceName,
        configuredAmount: authoritativeAmount,
        chargedAmount,
        isChargeable: shouldChargeGuest,
        roomNumber: targetRoomNo,
        checkInId: String(activeStay.id),
        guestName: String(activeStay.guestName),
        allocatedBy: auth.caller.username || "Front Desk Staff",
        dateTime: nowDisplay,
      };

      const extraChargeEntry = shouldChargeGuest
        ? {
            id: allocationId,
            category: "Other" as const,
            description: `${authoritativeServiceName} (Room ${targetRoomNo})`,
            amount: authoritativeAmount,
            dateTime: nowIso,
          }
        : null;

      let updatedStayRecord: any = null;
      const updatedCheckins = existingCheckins.map((c) => {
        if (c && c.id === activeStay.id && (c.hotelId || "hotel-1") === auth.effectiveHotelId) {
          const prevAllocated = Array.isArray(c.allocatedServices) ? c.allocatedServices : [];
          const prevExtras = Array.isArray(c.extraCharges) ? c.extraCharges : [];

          // Ensure charge is added ONLY ONCE if chargeable, and NEVER added if complimentary
          const nextExtras =
            shouldChargeGuest && extraChargeEntry && !prevExtras.some((e: any) => e && e.id === allocationId)
              ? [...prevExtras, extraChargeEntry]
              : prevExtras;

          const nextPending = shouldChargeGuest
            ? parseFloat((Number(c.pendingAmount || 0) + authoritativeAmount).toFixed(2))
            : Number(c.pendingAmount || 0);

          updatedStayRecord = {
            ...c,
            allocatedServices: [...prevAllocated, allocationRecord],
            extraCharges: nextExtras,
            pendingAmount: nextPending,
          };
          return updatedStayRecord;
        }
        return c;
      });

      const logRecord = {
        id: allocationId,
        requestId: cleanRequestId || allocationId,
        hotelId: auth.effectiveHotelId,
        recordType: "service_allocation" as const,
        serviceId: String(catalogService.id),
        serviceName: authoritativeServiceName,
        configuredAmount: authoritativeAmount,
        chargeAmount: chargedAmount,
        isChargeable: shouldChargeGuest,
        roomNumber: targetRoomNo,
        checkInId: String(activeStay.id),
        guestName: String(activeStay.guestName),
        quantity: 0,
        date: todayStr,
        dateTime: nowDisplay,
        deliveredBy: auth.caller.username || "Front Desk Staff",
      };

      const updatedWaterBottles = [logRecord, ...existingWaterBottles];

      const allocAuditActor = formatAuthoritativeActor({
        authenticated: true,
        fromSession: true,
        username: auth.caller.username || auth.caller.role,
        role: auth.caller.role,
        rawRole: auth.caller.role,
      });
      const allocAuditEntry = {
        id: generateServerAuditId("AUD-SALLOC"),
        hotelId: auth.effectiveHotelId,
        action: "Room Service Allocated",
        performedBy: allocAuditActor.performedBy,
        actorId: allocAuditActor.actorId,
        actorUsername: allocAuditActor.actorUsername,
        actorRole: allocAuditActor.actorRole,
        entityType: "service_allocation",
        entityId: allocationId,
        outcome: "success" as const,
        requestId: allocationRecord.requestId,
        dateTime: nowIso,
        persistedAt: nowIso,
        details: `Allocated "${authoritativeServiceName}" to Room ${targetRoomNo} (${
          activeStay.guestName
        }) as ${
          shouldChargeGuest
            ? `Chargeable (₹${chargedAmount})`
            : "Complimentary (₹0 charged)"
        }`,
      };
      const existingAuditLogsForAlloc: any[] = Array.isArray(currentState.auditLogs)
        ? currentState.auditLogs
        : [];
      currentState.auditLogs = [allocAuditEntry, ...existingAuditLogsForAlloc];

      currentState.checkins = updatedCheckins;
      currentState.waterBottles = updatedWaterBottles;
      currentState._stateRevision = Number(currentState._stateRevision || 0) + 1;

      if (!IS_LOCAL_READONLY_SANDBOX && rawMongoDb) {
        await rawMongoDb.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        setMemStateDoc({ _id: "FULL_PMS_BACKUP", data: currentState, updatedAt: nowIso });
      } else {
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
      }
      await Promise.all([
        syncCollectionDocs(db, "checkins", updatedCheckins),
        syncCollectionDocs(db, "water_bottles", updatedWaterBottles),
        syncAuditLogsAppendOnly(db, [allocAuditEntry]),
      ]);

      return {
        status: 200,
        body: {
          success: true,
          stateRevision: currentState._stateRevision,
          allocation: allocationRecord,
          extraCharge: extraChargeEntry,
          updatedCheckIn: updatedStayRecord,
          logRecord,
          auditLog: allocAuditEntry,
        },
      };
      });

      if (allocIdemRecordId) {
        await completeIdempotencyKey({ db, rawDb: rawMongoDb, recordId: allocIdemRecordId, response: (routeRes as any).body ?? routeRes, isSandbox: IS_LOCAL_READONLY_SANDBOX });
      }
      if ("status" in (routeRes as any) && "body" in (routeRes as any)) {
        return res.status((routeRes as any).status).json((routeRes as any).body);
      }
      return routeRes;
    } catch (err: any) {
      if (dedupeKey) processedServiceAllocationRequestIds.delete(dedupeKey);
      if (allocIdemRecordId) {
        const db = await getMongoDatabase().catch(() => null);
        if (db) await releaseIdempotencyKey({ db, rawDb: rawMongoDb, recordId: allocIdemRecordId, isSandbox: IS_LOCAL_READONLY_SANDBOX });
      }
      return res.status(err instanceof IdempotencyConflictError ? 409 : 500).json({
        success: false,
        error: err?.message || "Failed to allocate guest service to room",
      });
    }
  });
  }
}
