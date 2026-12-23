import type { Request, Response } from "express";
import zlib from "zlib";
import { MongoClient } from "mongodb";
import { getStateRevision } from "../../db/statePersistence";
import { queryAuditLogs } from "../audit-logs/auditLogs.repository";
import {
  TENANT_PRIVATE_EXTRA_STATE_KEYS,
  TENANT_SCOPED_STATE_KEYS,
  activeMongoUri,
  extractDbName,
  getMongoDatabase,
  maskMongoUri,
  memStateDoc,
  mongoClient,
  stateStorageMode,
  sanitizeHotelForResponse,
  sanitizeOtaChannelForResponse,
  sanitizeStaffForResponse,
  sanitizeSystemWebsiteForResponse,
  setActiveMongoUri,
  setCachedExistingColNames,
  setMemStateDoc,
  setMemStateLoadPromise,
  setMongoClient,
  setMongoDb,
  wrapDbWithStateCache,
} from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function createStateController(
  legacyCtx: LegacyRouteContext,
  deps?: { getDb?: () => Promise<any> }
) {
  const resolveDb = deps?.getDb || getMongoDatabase;
  const {
    isNotificationAuthorizedForCaller,
    normalizeRole,
    offloadDataUrisToMediaUrls,
    resolveCallerIdentity,
    sortAuditLogsNewestFirst,
  } = legacyCtx;

  const getDbStatus = async (req: Request, res: Response) => {
    try {
      const db = await getMongoDatabase();
      await db.command({ ping: 1 });
      const collections = await db.listCollections().toArray();
      res.json({
        success: true,
        connected: true,
        uri: maskMongoUri(activeMongoUri),
        dbName: db.databaseName,
        collections: collections.map((c) => c.name),
        message:
          stateStorageMode() === "mysql"
            ? `Connected to MySQL (${db.databaseName}) successfully!`
            : `Connected to MongoDB Atlas (${db.databaseName}) successfully!`,
      });
    } catch (err: any) {
      res.json({
        success: false,
        connected: false,
        uri: maskMongoUri(activeMongoUri),
        dbName: extractDbName(activeMongoUri),
        collections: [],
        message: `MongoDB connection error: ${err?.message || "Unable to connect"}`,
      });
    }
  };

  const testDbConnection = async (req: Request, res: Response) => {
    const { uri, save } = req.body || {};
    // [v2] With MySQL storage the server does not use MongoDB: a MongoDB URI can be tested but never activated.
    if (save && stateStorageMode() === "mysql") {
      return res.status(409).json({
        success: false,
        message: "This server stores its data in MySQL (STATE_STORAGE=mysql); the MongoDB connection cannot be switched here.",
      });
    }
    if (save) {
      const caller = resolveCallerIdentity(req);
      if (!caller.authenticated || caller.role !== "SuperAdmin") {
        return res.status(403).json({
          success: false,
          message: "Forbidden: Only SuperAdmin can modify the active database connection URI.",
        });
      }
    }
    const cleanReqUri = uri && !String(uri).includes("***") ? String(uri).trim() : "";
    const testUri = (cleanReqUri || activeMongoUri || "").trim();

    if (!testUri) {
      return res.json({
        success: false,
        message: "MongoDB Atlas Connection URI is missing.",
      });
    }

    try {
      const tempClient = new MongoClient(testUri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
      });
      await tempClient.connect();
      const dbName = extractDbName(testUri);
      const db = tempClient.db(dbName);
      await db.command({ ping: 1 });
      const collections = await db.listCollections().toArray();

      if (save) {
        if (mongoClient) {
          try {
            await mongoClient.close();
          } catch {}
        }
        setMemStateDoc(null);
        setMemStateLoadPromise(null);
        setCachedExistingColNames(null);
        setMongoClient(tempClient);
        setMongoDb(wrapDbWithStateCache(db));
        setActiveMongoUri(testUri);
      } else {
        await tempClient.close();
      }

      return res.json({
        success: true,
        dbName,
        collections: collections.map((c) => c.name),
        message: `MongoDB Atlas connected successfully to database "${dbName}"! Ready for data synchronization.`,
      });
    } catch (err: any) {
      return res.json({
        success: false,
        message: `MongoDB Atlas connection failed: ${err?.message || "Invalid URI or IP whitelist issue"}`,
      });
    }
  };

  const getDbState = async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    const caller = resolveCallerIdentity(req);

    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Valid authentication session required to read PMS state.",
      });
    }

    const requestedHotelId = String(
      req.query.hotelId || req.headers["x-target-hotel-id"] || ""
    ).trim();
    const headerHotelId = String(req.headers["x-hotel-id"] || "").trim();
    const isSuperCaller = Boolean(
      caller.role === "SuperAdmin" ||
        (caller.isSuperAdmin &&
          (!caller.hotelId ||
            caller.hotelId === "SUPERADMIN" ||
            normalizeRole(String(req.headers["x-user-role"] || req.query.role || "")) ===
              "SuperAdmin"))
    );
    const scopedSuperHotelId = isSuperCaller
      ? requestedHotelId && requestedHotelId.toUpperCase() !== "SUPERADMIN"
        ? requestedHotelId
        : headerHotelId && headerHotelId.toUpperCase() !== "SUPERADMIN"
        ? headerHotelId
        : ""
      : "";
    if (
      !isSuperCaller &&
      requestedHotelId &&
      caller.hotelId &&
      caller.hotelId !== "SUPERADMIN" &&
      requestedHotelId !== caller.hotelId
    ) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Tenant "${caller.hotelId}" cannot read state or audit logs of "${requestedHotelId}".`,
      });
    }

    try {
      const db = await resolveDb();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });

      if (doc && doc.data) {
        const rawData = doc.data;
        const responseData: Record<string, any> = { ...rawData };
        // Never expose Super Admin credential hash to any client
        delete responseData.superAdminPass;

        if (!isSuperCaller) {
          const ownHotelId =
            caller.hotelId && caller.hotelId !== "SUPERADMIN"
              ? caller.hotelId
              : requestedHotelId || rawData.hotels?.[0]?.id || "hotel-1";
          if (!ownHotelId || ownHotelId === "SUPERADMIN") {
            return res.status(403).json({
              success: false,
              error: "Forbidden: Valid hotel context required for tenant session.",
            });
          }

          // Strictly filter all tenant-scoped collections to ONLY the authenticated caller's hotelId
          for (const key of [...TENANT_SCOPED_STATE_KEYS, ...TENANT_PRIVATE_EXTRA_STATE_KEYS]) {
            if (Array.isArray(rawData[key])) {
              responseData[key] = rawData[key].filter(
                (item: any) => item && item.hotelId === ownHotelId
              );
            }
          }

          // Strictly filter auditLogs to only the authenticated user's hotelId
          const allLogs: any[] = Array.isArray(rawData.auditLogs) ? rawData.auditLogs : [];
          responseData.auditLogs = sortAuditLogsNewestFirst(
            allLogs.filter((l: any) => l && l.hotelId === ownHotelId)
          );

          // Filter hotels to only the caller's hotel and strip credentials
          if (Array.isArray(rawData.hotels)) {
            responseData.hotels = rawData.hotels
              .filter((h: any) => h && h.id === ownHotelId)
              .map(sanitizeHotelForResponse);
          }

          // Sanitize staff records (strip password hashes)
          if (Array.isArray(responseData.staff)) {
            responseData.staff = responseData.staff.map(sanitizeStaffForResponse);
          }
          if (Array.isArray(responseData.otaChannels)) {
            responseData.otaChannels = responseData.otaChannels.map(sanitizeOtaChannelForResponse);
          }

          // Filter notifications to only those authorized for this caller
          if (Array.isArray(rawData.notifications)) {
            responseData.notifications = rawData.notifications.filter((n: any) =>
              isNotificationAuthorizedForCaller(n, caller.role, ownHotelId)
            );
          }
        } else if (scopedSuperHotelId) {
          // SuperAdmin View mode: filter every tenant-scoped collection, hotels, notifications, and auditLogs
          // strictly to the viewed hotel (matching /api/db/sync per-hotel merge so View tabs stay single-hotel sized).
          for (const key of [...TENANT_SCOPED_STATE_KEYS, ...TENANT_PRIVATE_EXTRA_STATE_KEYS]) {
            if (Array.isArray(rawData[key])) {
              responseData[key] = rawData[key].filter(
                (item: any) => item && item.hotelId === scopedSuperHotelId
              );
            }
          }

          const allLogs: any[] = Array.isArray(rawData.auditLogs) ? rawData.auditLogs : [];
          responseData.auditLogs = sortAuditLogsNewestFirst(
            allLogs.filter((l: any) => l && l.hotelId === scopedSuperHotelId)
          );

          if (Array.isArray(rawData.hotels)) {
            responseData.hotels = rawData.hotels
              .filter((h: any) => h && h.id === scopedSuperHotelId)
              .map(sanitizeHotelForResponse);
          }
          if (Array.isArray(responseData.staff)) {
            responseData.staff = responseData.staff.map(sanitizeStaffForResponse);
          }
          if (Array.isArray(responseData.otaChannels)) {
            responseData.otaChannels = responseData.otaChannels.map(sanitizeOtaChannelForResponse);
          }
          if (Array.isArray(rawData.notifications)) {
            responseData.notifications = rawData.notifications.filter(
              (n: any) => n && n.hotelId === scopedSuperHotelId
            );
          }
        } else {
          // SuperAdmin portal caller: full multi-hotel state, ALWAYS stripping credentials from response
          const allLogs: any[] = Array.isArray(rawData.auditLogs) ? rawData.auditLogs : [];
          responseData.auditLogs = sortAuditLogsNewestFirst(allLogs);

          if (Array.isArray(rawData.hotels)) {
            responseData.hotels = rawData.hotels.map(sanitizeHotelForResponse);
          }
          if (Array.isArray(rawData.staff)) {
            responseData.staff = rawData.staff.map(sanitizeStaffForResponse);
          }
          if (Array.isArray(rawData.otaChannels)) {
            responseData.otaChannels = rawData.otaChannels.map(sanitizeOtaChannelForResponse);
          }
        }

        if (responseData.systemWebsite && typeof responseData.systemWebsite === "object") {
          responseData.systemWebsite = sanitizeSystemWebsiteForResponse(responseData.systemWebsite);
        }
        // Audit logs now live in the audit_logs collection; include the latest 250 for screens that read them
        // from state (anything still parked in state is merged in so nothing disappears).
        try {
          const logsHotelId = isSuperCaller
            ? scopedSuperHotelId || undefined
            : caller.hotelId && caller.hotelId !== "SUPERADMIN"
            ? caller.hotelId
            : requestedHotelId || rawData.hotels?.[0]?.id || "hotel-1";
          const { logs: recentAuditLogs } = await queryAuditLogs(db, { hotelId: logsHotelId, limit: 250 }, { withTotal: false });
          const seenAuditIds = new Set(recentAuditLogs.map((l: any) => String(l.id)));
          const stateOnly = (Array.isArray(responseData.auditLogs) ? responseData.auditLogs : []).filter(
            (l: any) => l && !seenAuditIds.has(String(l.id))
          );
          responseData.auditLogs = sortAuditLogsNewestFirst([...stateOnly, ...recentAuditLogs]);
        } catch (auditErr: any) {
          console.warn("[AuditLogs] state read fallback:", auditErr?.message || auditErr);
        }

        if (Array.isArray(responseData.auditLogs) && responseData.auditLogs.length > 250) {
          responseData.auditLogs = responseData.auditLogs.slice(0, 250);
        }
        const slimResponseData = offloadDataUrisToMediaUrls(responseData);
        const payloadJson = JSON.stringify({
          success: true,
          data: slimResponseData,
          updatedAt: doc.updatedAt,
        });
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        if (
          payloadJson.length > 8192 &&
          String(req.headers["accept-encoding"] || "").includes("gzip")
        ) {
          return zlib.gzip(Buffer.from(payloadJson, "utf8"), { level: 5 }, (gzErr, gzBuf) => {
            if (gzErr || !gzBuf) {
              return res.send(payloadJson);
            }
            res.setHeader("Content-Encoding", "gzip");
            res.setHeader("Vary", "Accept-Encoding");
            return res.send(gzBuf);
          });
        }
        return res.send(payloadJson);
      }

      return res.json({
        success: true,
        data: null,
      });
    } catch (err: any) {
      console.error("Failed to fetch state from MongoDB Atlas:", err.message);
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to load from MongoDB Atlas",
      });
    }
  };

  const getDbRevision = (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    return res.json({ success: true, revision: getStateRevision(memStateDoc?.data) });
  };

  return { getDbStatus, testDbConnection, getDbState, getDbRevision };
}
