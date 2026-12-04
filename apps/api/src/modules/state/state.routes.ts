// HTTP routes of the "state" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import zlib from "zlib";
import { MongoClient } from "mongodb";
import { deduplicateInvoicesByBooking } from "@directstay/shared/billing/invoiceConditions";
import { validateBookingOrCheckinRecord } from "@directstay/shared/validation/idValidation";
import { InvoiceNumberSeries, normalizeInvoiceNumberingSettings, resolveDynamicFinancialYear, classifyExistingInvoiceSeries } from "@directstay/shared/billing/invoiceNumbering";
import { getStateRevision } from "../../db/statePersistence";
import { queryAuditLogs } from "../audit-logs/auditLogs.repository";
import { TENANT_SCOPED_STATE_KEYS, stateStorageMode, activeMongoUri, cachedExistingColNames, extractDbName, getMongoDatabase, maskMongoUri, memStateDoc, memStateLoadPromise, mongoClient, mongoDb, preserveGatewaySecretsFromPrev, sanitizeHotelForResponse, sanitizeOtaChannelForResponse, sanitizeStaffForResponse, sanitizeSystemWebsiteForResponse, scheduleDomainCollectionSync, setActiveMongoUri, setCachedExistingColNames, setMemStateDoc, setMemStateLoadPromise, setMongoClient, setMongoDb, withStateWriteLock, wrapDbWithStateCache } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerStateRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "early") {
    const { isNotificationAuthorizedForCaller, normalizeRole, offloadDataUrisToMediaUrls, resolveCallerIdentity, sortAuditLogsNewestFirst } = legacyCtx;
    // ---- moved from legacy/server.ts line 1757
  // Get current MongoDB configuration & status (credentials redacted)
  app.get("/api/db/status", async (req, res) => {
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
  });
    // ---- moved from legacy/server.ts line 1783
  // Test & optionally update MongoDB Atlas connection URI
  app.post("/api/db/test", async (req, res) => {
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
  });
    // ---- moved from legacy/server.ts line 2558
  // Fetch all PMS state from MongoDB Atlas (requires verified server-side session, enforces strict hotel isolation & strips credentials)
  app.get("/api/db/state", async (req, res) => {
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
    const isSuperCaller = Boolean(
      caller.role === "SuperAdmin" ||
        (caller.isSuperAdmin &&
          (!caller.hotelId ||
            caller.hotelId === "SUPERADMIN" ||
            normalizeRole(String(req.headers["x-user-role"] || req.query.role || "")) ===
              "SuperAdmin"))
    );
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
      const db = await getMongoDatabase();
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
          for (const key of TENANT_SCOPED_STATE_KEYS) {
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
        } else {
          // SuperAdmin caller: optionally filter by requestedHotelId, and ALWAYS strip credentials from response
          const allLogs: any[] = Array.isArray(rawData.auditLogs) ? rawData.auditLogs : [];
          responseData.auditLogs = requestedHotelId
            ? sortAuditLogsNewestFirst(
                allLogs.filter((l: any) => l && l.hotelId === requestedHotelId)
              )
            : sortAuditLogsNewestFirst(allLogs);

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
            ? requestedHotelId || undefined
            : caller.hotelId && caller.hotelId !== "SUPERADMIN"
            ? caller.hotelId
            : requestedHotelId || rawData.hotels?.[0]?.id || "hotel-1";
          const { logs: recentAuditLogs } = await queryAuditLogs(db, { hotelId: logsHotelId, limit: 250 });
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
  });
  }
  if (slot === "main") {
    const { allocateAtomicGrcFromDb, allocateAtomicInvoiceNumberFromDb, broadcastSseEventToAuthorized, ensureGrcRegistryIndex, ensureInvoiceRegistryIndex, isNotificationAuthorizedForCaller, mergeAuditLogsAppendOnly, parseGrcSeqNumber, resolveCallerIdentity, resolveFinancialYearParts, sanitizeNotificationForClient } = legacyCtx;
    // ---- moved from legacy/server.ts line 4288
  // Sync all PMS state & domain collections to MongoDB Atlas
  app.post("/api/db/sync", async (req, res) => {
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

        // Guard against unhydrated client tabs accidentally sending empty hotels[] when hotels exist in DB
        if (
          Array.isArray(data.hotels) &&
          data.hotels.length === 0 &&
          Array.isArray(prevData.hotels) &&
          prevData.hotels.length > 0 &&
          req.headers["x-allow-empty-hotels"] !== "true"
        ) {
          data.hotels = prevData.hotels;
          changedKeys.delete("hotels");
        }

        // Backend ID-Type & Corporate GSTIN Validation on newly added / modified bookings & checkins
        // (Untouched historical records already in MongoDB are preserved without blocking sync.)
        if (Array.isArray(data.bookings)) {
          const prevBookingMap = new Map<string, any>();
          if (Array.isArray(prevData.bookings)) {
            for (const pb of prevData.bookings) {
              if (pb && pb.id) prevBookingMap.set(String(pb.id), pb);
            }
          }
          for (const incomingBkg of data.bookings) {
            if (!incomingBkg || typeof incomingBkg !== "object") continue;
            const prevMatch = incomingBkg.id ? prevBookingMap.get(String(incomingBkg.id)) : null;
            const idCheck = validateBookingOrCheckinRecord(incomingBkg, prevMatch || null);
            if (!idCheck.valid) {
              return { status: 400, body: { success: false, error: idCheck.error } };
            }
          }
        }
        if (Array.isArray(data.checkins)) {
          const prevCheckinMap = new Map<string, any>();
          if (Array.isArray(prevData.checkins)) {
            for (const pc of prevData.checkins) {
              if (pc && pc.id) prevCheckinMap.set(String(pc.id), pc);
            }
          }
          for (const incomingChk of data.checkins) {
            if (!incomingChk || typeof incomingChk !== "object") continue;
            const prevMatch = incomingChk.id ? prevCheckinMap.get(String(incomingChk.id)) : null;
            const idCheck = validateBookingOrCheckinRecord(incomingChk, prevMatch || null);
            if (!idCheck.valid) {
              return { status: 400, body: { success: false, error: idCheck.error } };
            }
          }
        }

        // Enforce non-SuperAdmin privilege & tenant boundaries on state sync
        const isSuperAdminCaller =
          callerRole === "SuperAdmin" ||
          caller.isSuperAdmin === true ||
          String(req.headers["x-user-role"] || "").toLowerCase() === "superadmin" ||
          String(req.headers["x-hotel-id"] || "").toUpperCase() === "SUPERADMIN";

        // Enforce append-only immutability, tenant isolation & authoritative attribution on auditLogs
        if ("auditLogs" in data) {
          const auditMerge = mergeAuditLogsAppendOnly({
            existingLogs: Array.isArray(prevData.auditLogs) ? prevData.auditLogs : [],
            incomingLogs: Array.isArray(data.auditLogs) ? data.auditLogs : [],
            caller: {
              ...caller,
              role: callerRole,
              hotelId: callerHotelId,
            },
            isSuperAdminCaller,
          });

          if (auditMerge.crossHotelViolation) {
            return { status: 403, body: { success: false, error: auditMerge.crossHotelViolation } };
          }
          if (
            auditMerge.immutabilityViolation &&
            req.headers["x-strict-audit-immutability"] === "true"
          ) {
            return {
              status: 403,
              body: { success: false, error: auditMerge.immutabilityViolation },
            };
          }

          data.auditLogs = auditMerge.mergedLogs;
          if (auditMerge.newlyAdded.length === 0) {
            changedKeys.delete("auditLogs");
          }
        } else if (Array.isArray(prevData.auditLogs)) {
          data.auditLogs = prevData.auditLogs;
        }

        if (!isSuperAdminCaller) {
          if (
            req.headers["x-strict-rbac"] === "true" &&
            (data.packages || data.customPages)
          ) {
            return {
              status: 403,
              body: {
                success: false,
                error: "Forbidden: Only SuperAdmin can modify global SaaS packages or CMS pages.",
              },
            };
          }
          if (prevData.packages) data.packages = prevData.packages;
          if (prevData.customPages) data.customPages = prevData.customPages;
          if (prevData.systemWebsite) data.systemWebsite = prevData.systemWebsite;

          if (callerHotelId && Array.isArray(data.hotels) && Array.isArray(prevData.hotels)) {
            const prevOwnHotel = prevData.hotels.find((h: any) => h && h.id === callerHotelId);
            const nextOwnHotel = data.hotels.find((h: any) => h && h.id === callerHotelId);
            if (
              prevOwnHotel &&
              nextOwnHotel &&
              prevOwnHotel.status !== "Approved" &&
              nextOwnHotel.status === "Approved"
            ) {
              return {
                status: 403,
                body: {
                  success: false,
                  error:
                    "Forbidden: Only SuperAdmin can approve a Pending, Suspended, or Rejected hotel.",
                },
              };
            }
            // Preserve all other hotels untouched and restore stripped credentials unless explicitly updated
            data.hotels = prevData.hotels.map((ph: any) => {
              if (!ph || ph.id !== callerHotelId || !nextOwnHotel) return ph;
              const mergedHotel = {
                ...ph,
                ...nextOwnHotel,
                dailySalesReportSchedule: ph.dailySalesReportSchedule,
                status:
                  prevOwnHotel?.status === "Approved"
                    ? "Approved"
                    : prevOwnHotel?.status || nextOwnHotel.status,
                password:
                  nextOwnHotel.password && nextOwnHotel.password !== "[REDACTED]"
                    ? nextOwnHotel.password
                    : ph.password,
                ownerPassword:
                  nextOwnHotel.ownerPassword && nextOwnHotel.ownerPassword !== "[REDACTED]"
                    ? nextOwnHotel.ownerPassword
                    : ph.ownerPassword,
              };
              if (ph.emailSettings?.pass && (!nextOwnHotel.emailSettings?.pass || nextOwnHotel.emailSettings.pass === "[REDACTED]")) {
                mergedHotel.emailSettings = {
                  ...(nextOwnHotel.emailSettings || ph.emailSettings),
                  pass: ph.emailSettings.pass,
                };
              }
              if (Array.isArray(ph.paymentModes) && Array.isArray(nextOwnHotel.paymentModes)) {
                mergedHotel.paymentModes = preserveGatewaySecretsFromPrev(ph.paymentModes, nextOwnHotel.paymentModes);
              }
              if (ph.paymentGateway && nextOwnHotel.paymentGateway) {
                mergedHotel.paymentGateway = preserveGatewaySecretsFromPrev(ph.paymentGateway, nextOwnHotel.paymentGateway);
              }
              if (ph.gatewaySettings && nextOwnHotel.gatewaySettings) {
                mergedHotel.gatewaySettings = preserveGatewaySecretsFromPrev(ph.gatewaySettings, nextOwnHotel.gatewaySettings);
              }
              return preserveGatewaySecretsFromPrev(ph, mergedHotel);
            });
          } else if (Array.isArray(prevData.hotels)) {
            data.hotels = prevData.hotels;
          }

          if (callerHotelId) {
            const prevStaffMap = new Map<string, any>();
            if (Array.isArray(prevData.staff)) {
              for (const ps of prevData.staff) {
                if (ps && ps.id) prevStaffMap.set(String(ps.id), ps);
              }
            }

            for (const key of TENANT_SCOPED_STATE_KEYS) {
              if (Array.isArray(data[key])) {
                const hasCrossTenantWrite = data[key].some(
                  (item: any) => item && item.hotelId && item.hotelId !== callerHotelId
                );
                if (hasCrossTenantWrite) {
                  return {
                    status: 403,
                    body: {
                      success: false,
                      error: `Forbidden: Cross-hotel write attempt detected in collection "${key}" by tenant "${callerHotelId}".`,
                    },
                  };
                }
                const prevArr: any[] = Array.isArray(prevData[key]) ? prevData[key] : [];
                const otherHotelItems = prevArr.filter(
                  (item: any) => item && item.hotelId !== callerHotelId
                );
                const ownHotelItems = data[key]
                  .filter((item: any) => item && (!item.hotelId || item.hotelId === callerHotelId))
                  .map((item: any) => {
                    const tagged = { ...item, hotelId: callerHotelId };
                    if (key === "staff" && tagged.id) {
                      const prevS = prevStaffMap.get(String(tagged.id));
                      if (prevS && (!tagged.password || tagged.password === "[REDACTED]")) {
                        tagged.password = prevS.password;
                      }
                      if (prevS && !tagged.plainPassword && prevS.plainPassword) {
                        tagged.plainPassword = prevS.plainPassword;
                      }
                    }
                    return tagged;
                  });
                data[key] = [...otherHotelItems, ...ownHotelItems];
              } else if (Array.isArray(prevData[key])) {
                data[key] = prevData[key];
              }
            }
          }
        } else {
          // SuperAdmin caller: restore stripped passwords on hotels and staff if omitted or redacted
          if (Array.isArray(data.hotels) && Array.isArray(prevData.hotels)) {
            const prevHotelMap = new Map<string, any>();
            for (const ph of prevData.hotels) {
              if (ph && ph.id) prevHotelMap.set(String(ph.id), ph);
            }
            data.hotels = data.hotels.map((nh: any) => {
              if (!nh || !nh.id) return nh;
              const ph = prevHotelMap.get(String(nh.id));
              if (!ph) return nh;
              const merged = {
                ...ph,
                ...nh,
                dailySalesReportSchedule: ph.dailySalesReportSchedule,
                password:
                  nh.password && nh.password !== "[REDACTED]" ? nh.password : ph.password,
                ownerPassword:
                  nh.ownerPassword && nh.ownerPassword !== "[REDACTED]"
                    ? nh.ownerPassword
                    : ph.ownerPassword,
              };
              if (ph.emailSettings?.pass && (!nh.emailSettings?.pass || nh.emailSettings.pass === "[REDACTED]")) {
                merged.emailSettings = {
                  ...(nh.emailSettings || ph.emailSettings),
                  pass: ph.emailSettings.pass,
                };
              }
              if (Array.isArray(ph.paymentModes) && Array.isArray(nh.paymentModes)) {
                merged.paymentModes = preserveGatewaySecretsFromPrev(ph.paymentModes, nh.paymentModes);
              }
              if (ph.paymentGateway && nh.paymentGateway) {
                merged.paymentGateway = preserveGatewaySecretsFromPrev(ph.paymentGateway, nh.paymentGateway);
              }
              if (ph.gatewaySettings && nh.gatewaySettings) {
                merged.gatewaySettings = preserveGatewaySecretsFromPrev(ph.gatewaySettings, nh.gatewaySettings);
              }
              return preserveGatewaySecretsFromPrev(ph, merged);
            });
          }
          if (Array.isArray(data.staff) && Array.isArray(prevData.staff)) {
            const prevStaffMap = new Map<string, any>();
            for (const ps of prevData.staff) {
              if (ps && ps.id) prevStaffMap.set(String(ps.id), ps);
            }
            data.staff = data.staff.map((ns: any) => {
              if (!ns || !ns.id) return ns;
              const ps = prevStaffMap.get(String(ns.id));
              if (!ps) return ns;
              return {
                ...ps,
                ...ns,
                password:
                  ns.password && ns.password !== "[REDACTED]" ? ns.password : ps.password,
                plainPassword:
                  ns.plainPassword && ns.plainPassword !== "[REDACTED]" ? ns.plainPassword : ps.plainPassword,
              };
            });
          }
        }

        // Protect rooms: ensure room sync is additive and non-destructive so client tabs with partial rooms never wipe existing rooms
        if (Array.isArray(data.rooms) && Array.isArray(prevData.rooms)) {
          const roomMap = new Map<string, any>();
          for (const r of prevData.rooms) {
            if (r) {
              const hId = r.hotelId || "";
              const num = String(r.number || r.id || "").trim();
              if (num) roomMap.set(`${hId}:${num}`, r);
            }
          }
          for (const r of data.rooms) {
            if (r) {
              const hId = r.hotelId || callerHotelId || "";
              const num = String(r.number || r.id || "").trim();
              if (num) {
                const key = `${hId}:${num}`;
                const prev = roomMap.get(key);
                roomMap.set(key, { ...prev, ...r, hotelId: hId });
              }
            }
          }
          data.rooms = Array.from(roomMap.values());
        }

        // Backend RBAC & Last-Admin Protection for sensitive HRM/Role mutations
        const callerRoleLower = String(caller.rawRole || callerRole || "").trim().toLowerCase();
        const isPrivilegedAdmin =
          isSuperAdminCaller ||
          callerRoleLower === "admin" ||
          callerRoleLower === "owner" ||
          callerRoleLower === "hoteladmin" ||
          callerRoleLower === "superadmin";

        if (!isPrivilegedAdmin && callerHotelId) {
          const hotelRoles: any[] = Array.isArray(prevData.rolePermissions)
            ? prevData.rolePermissions.filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === callerHotelId))
            : [];
          const matchedRolePerm = hotelRoles.find(
            (rp: any) => String(rp.roleName || "").trim().toLowerCase() === callerRoleLower
          );
          const canManageStaffOrRoles = Boolean(
            matchedRolePerm?.canManageStaff ||
            matchedRolePerm?.modulePermissions?.staff?.manage ||
            matchedRolePerm?.modulePermissions?.staff?.edit ||
            matchedRolePerm?.modulePermissions?.roles?.manage ||
            callerRoleLower === "manager"
          );

          if (Array.isArray(data.rolePermissions)) {
            const prevOwnRoles = hotelRoles;
            const nextOwnRoles = data.rolePermissions.filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === callerHotelId));
            if (JSON.stringify(prevOwnRoles) !== JSON.stringify(nextOwnRoles) && !canManageStaffOrRoles) {
              return {
                status: 403,
                body: { success: false, error: `Forbidden: Role "${caller.rawRole || callerRole}" does not have permission to modify Staff Roles & Permissions.` },
              };
            }
          }

          if (Array.isArray(data.staff)) {
            const prevOwnStaff = (Array.isArray(prevData.staff) ? prevData.staff : []).filter((s: any) => s && (!s.hotelId || s.hotelId === callerHotelId));
            const nextOwnStaff = data.staff.filter((s: any) => s && (!s.hotelId || s.hotelId === callerHotelId));
            if (prevOwnStaff.length !== nextOwnStaff.length && !canManageStaffOrRoles) {
              return {
                status: 403,
                body: { success: false, error: `Forbidden: Role "${caller.rawRole || callerRole}" does not have permission to add or remove staff accounts.` },
              };
            }
          }

          if (Array.isArray(data.leaveRequests)) {
            const prevOwnLeaves = (Array.isArray(prevData.leaveRequests) ? prevData.leaveRequests : []).filter((l: any) => l && (!l.hotelId || l.hotelId === callerHotelId));
            const prevLeaveMap = new Map(prevOwnLeaves.map((l: any) => [String(l.id), l]));
            const nextOwnLeaves = data.leaveRequests.filter((l: any) => l && (!l.hotelId || l.hotelId === callerHotelId));
            const attemptedApproval = nextOwnLeaves.some((nl: any) => {
              const pl: any = prevLeaveMap.get(String(nl.id));
              const nextStatus = String(nl.status || "");
              const prevStatus = String(pl?.status || "Pending");
              return nextStatus !== prevStatus && (nextStatus === "Approved" || nextStatus === "Rejected");
            });
            const canApproveLeaves = Boolean(
              canManageStaffOrRoles ||
              matchedRolePerm?.modulePermissions?.leaves?.approve ||
              matchedRolePerm?.modulePermissions?.staff?.approve
            );
            if (attemptedApproval && !canApproveLeaves) {
              return {
                status: 403,
                body: { success: false, error: `Forbidden: Role "${caller.rawRole || callerRole}" is not authorized to approve or reject staff leave requests.` },
              };
            }
          }
        }

        // Last-Admin & In-Use Role Protection on rolePermissions sync
        if (Array.isArray(data.rolePermissions) && callerHotelId) {
          const prevOwnRoles = (Array.isArray(prevData.rolePermissions) ? prevData.rolePermissions : [])
            .filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === callerHotelId));
          const nextOwnRoles = data.rolePermissions.filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === callerHotelId));
          const hadAdminRole = prevOwnRoles.some((rp: any) => String(rp.roleName || "").trim().toLowerCase() === "admin");
          const hasAdminRole = nextOwnRoles.some((rp: any) => String(rp.roleName || "").trim().toLowerCase() === "admin");
          if (hadAdminRole && !hasAdminRole) {
            return {
              status: 400,
              body: { success: false, error: "Protected System Role: The Admin role cannot be deleted." },
            };
          }
        }

        // Super Admin credentials & transient cascade-delete directives can never be persisted in pms_app_state
        delete (data as any).superAdminPass;
        delete (data as any).superAdminEmail;
        const rawExplicitDelInvIds: string[] = Array.isArray((data as any).explicitDeletedInvoiceIds)
          ? (data as any).explicitDeletedInvoiceIds.map((x: any) => String(x || "").trim()).filter(Boolean)
          : [];
        const rawExplicitDelBkgIds: string[] = Array.isArray((data as any).explicitDeletedBookingIds)
          ? (data as any).explicitDeletedBookingIds.map((x: any) => String(x || "").trim()).filter(Boolean)
          : [];
        delete (data as any).explicitDeletedInvoiceIds;
        delete (data as any).explicitDeletedBookingIds;
        changedKeys.delete("explicitDeletedInvoiceIds");
        changedKeys.delete("explicitDeletedBookingIds");
        const explicitDeletedInvSet = new Set<string>(isPrivilegedAdmin ? rawExplicitDelInvIds : []);
        const explicitDeletedBkgSet = new Set<string>(isPrivilegedAdmin ? rawExplicitDelBkgIds : []);

        if (data.systemWebsite && typeof data.systemWebsite === "object" && prevData.systemWebsite) {
          data.systemWebsite = preserveGatewaySecretsFromPrev(prevData.systemWebsite, data.systemWebsite);
        }

        const mergedStateData: Record<string, any> = {
          ...prevData,
          ...data,
        };

        // Server-side GRC Number Uniqueness Guard (atomic, backed by MongoDB grc_counters + unique grc_registry)
        if (Array.isArray(data.checkins) && Array.isArray(mergedStateData.checkins)) {
          const prevCheckinIds = new Set(
            (Array.isArray(prevData.checkins) ? prevData.checkins : []).map((c: any) => String(c?.id || ""))
          );
          const usedGrcByHotel = new Map<string, Set<string>>();
          const maxSeqByHotel = new Map<string, number>();

          for (const rec of [
            ...(Array.isArray(prevData.checkins) ? prevData.checkins : []),
            ...(Array.isArray(prevData.bookings) ? prevData.bookings : []),
          ]) {
            if (!rec) continue;
            const hId = String(rec.hotelId || "hotel-1");
            const grc = String(rec.grcNumber || "").trim();
            if (!usedGrcByHotel.has(hId)) usedGrcByHotel.set(hId, new Set());
            if (grc) {
              usedGrcByHotel.get(hId)!.add(grc.toUpperCase());
              const seq = parseGrcSeqNumber(grc);
              if (seq > (maxSeqByHotel.get(hId) || 0)) maxSeqByHotel.set(hId, seq);
            }
          }

          const hotelsArr: any[] = Array.isArray(mergedStateData.hotels) ? mergedStateData.hotels : [];
          const normalizedCheckins: any[] = [];
          for (const c of mergedStateData.checkins) {
            if (!c || prevCheckinIds.has(String(c.id || ""))) {
              normalizedCheckins.push(c);
              continue;
            }
            const hId = String(c.hotelId || callerHotelId || "hotel-1");
            const usedSet = usedGrcByHotel.get(hId) || new Set<string>();
            usedGrcByHotel.set(hId, usedSet);
            const rawGrc = String(c.grcNumber || "").trim();
            const hotelObj = hotelsArr.find((h: any) => h && h.id === hId);
            const prefix = String(hotelObj?.grcPrefix || "GRC").replace(/[-/\s]+$/, "") || "GRC";
            const fyParts = resolveFinancialYearParts(new Date());
            const yr2 = fyParts.fyShortYear;

            if (!rawGrc || usedSet.has(rawGrc.toUpperCase())) {
              const allocated = await allocateAtomicGrcFromDb(db, {
                hotelId: hId,
                prefix,
                financialYear: fyParts.fyLabel,
                yr2,
                existingMaxSeq: maxSeqByHotel.get(hId) || 0,
                minSeq: Number(hotelObj?.nextGrcSequence || 1),
                checkinId: String(c.id || "") || null,
                bookingId: String(c.bookingId || c.id || "") || null,
                existingUsedSet: usedSet,
              });
              usedSet.add(allocated.grcNumber.toUpperCase());
              if (allocated.sequence > (maxSeqByHotel.get(hId) || 0)) {
                maxSeqByHotel.set(hId, allocated.sequence);
              }
              normalizedCheckins.push({ ...c, grcNumber: allocated.grcNumber });
            } else {
              // Valid non-colliding GRC (e.g. pre-allocated via /api/grc/allocate) — ensure counter & registry track it
              const upper = rawGrc.toUpperCase();
              usedSet.add(upper);
              const seq = parseGrcSeqNumber(rawGrc);
              if (seq > (maxSeqByHotel.get(hId) || 0)) maxSeqByHotel.set(hId, seq);
              try {
                await ensureGrcRegistryIndex(db);
                await db.collection("grc_registry").updateOne(
                  { hotelId: hId, grcNumberUpper: upper },
                  {
                    $setOnInsert: {
                      hotelId: hId,
                      grcNumber: rawGrc,
                      grcNumberUpper: upper,
                      financialYear: fyParts.fyLabel,
                      sequence: seq,
                      checkinId: String(c.id || "") || null,
                      bookingId: String(c.bookingId || c.id || "") || null,
                      createdAt: new Date().toISOString(),
                    },
                  },
                  { upsert: true }
                );
                if (seq > 0) {
                  const counterId = `${hId}:GRC:${fyParts.fyLabel}`;
                  await db.collection("grc_counters").updateOne(
                    { _id: counterId as any },
                    { $max: { seq } },
                    { upsert: true }
                  );
                }
              } catch {
                // Non-fatal registry sync fallback
              }
              normalizedCheckins.push(c);
            }
          }
          mergedStateData.checkins = normalizedCheckins;
        }

        // Enforce authoritative service catalog pricing, complimentary ₹0 rule, and stable sourceId deduplication on checkins
        if (Array.isArray(mergedStateData.checkins)) {
          const allWaterAndServices: any[] = Array.isArray(mergedStateData.waterBottles)
            ? mergedStateData.waterBottles
            : [];
          const catalogPriceMap = new Map<
            string,
            { name: string; amount: number; hotelId: string }
          >();
          for (const item of allWaterAndServices) {
            if (item && item.recordType === "service_catalog" && item.id) {
              const amt = Number(item.configuredAmount ?? item.chargeAmount ?? 0);
              if (Number.isFinite(amt) && amt >= 0) {
                catalogPriceMap.set(String(item.id), {
                  name: String(item.serviceName || "Room Service"),
                  amount: amt,
                  hotelId: String(item.hotelId || "hotel-1"),
                });
              }
            }
          }

          mergedStateData.checkins = mergedStateData.checkins.map((c: any) => {
            if (!c) return c;
            const seenReqIds = new Set<string>();
            const seenAllocIds = new Set<string>();
            const sanitizedAllocations: any[] = [];
            const complimentaryIds = new Set<string>();
            const chargeableMap = new Map<
              string,
              { amount: number; description: string; dateTime: string }
            >();

            if (Array.isArray(c.allocatedServices)) {
              for (const srv of c.allocatedServices) {
                if (!srv || !srv.id) continue;
                const allocId = String(srv.id);
                const reqId = srv.requestId ? String(srv.requestId) : allocId;
                if (seenAllocIds.has(allocId) || seenReqIds.has(reqId)) continue;
                seenAllocIds.add(allocId);
                seenReqIds.add(reqId);

                const catalogEntry = catalogPriceMap.get(String(srv.serviceId || ""));
                const authoritativeAmt = catalogEntry
                  ? catalogEntry.amount
                  : Math.max(0, Number(srv.configuredAmount) || 0);
                const authoritativeName = catalogEntry
                  ? catalogEntry.name
                  : String(srv.serviceName || "Service");
                const isChargeable = Boolean(srv.isChargeable);
                const chargedAmount = isChargeable ? authoritativeAmt : 0;

                sanitizedAllocations.push({
                  ...srv,
                  serviceName: authoritativeName,
                  configuredAmount: authoritativeAmt,
                  chargedAmount,
                  isChargeable,
                });

                if (isChargeable) {
                  chargeableMap.set(allocId, {
                    amount: authoritativeAmt,
                    description: authoritativeName,
                    dateTime: srv.dateTime || new Date().toISOString(),
                  });
                } else {
                  complimentaryIds.add(allocId);
                }
              }
            }

            const rawExtras: any[] = Array.isArray(c.extraCharges) ? c.extraCharges : [];
            const seenExtraIds = new Set<string>();
            const seenSourceKeys = new Set<string>();
            const sanitizedExtras: any[] = [];

            for (const ec of rawExtras) {
              if (!ec || !ec.id) continue;
              const ecId = String(ec.id);
              if (complimentaryIds.has(ecId)) continue; // Never allow a complimentary service into extraCharges
              if (seenExtraIds.has(ecId)) continue; // Prevent duplicate extra charges by id
              if (ec.sourceType && ec.sourceId) {
                const sourceKey = `${ec.sourceType}:${ec.sourceId}`;
                if (seenSourceKeys.has(sourceKey)) continue; // Prevent duplicate extra charges by (sourceType, sourceId)
                seenSourceKeys.add(sourceKey);
              }
              seenExtraIds.add(ecId);
              if (chargeableMap.has(ecId)) {
                const auth = chargeableMap.get(ecId)!;
                sanitizedExtras.push({
                  ...ec,
                  amount: auth.amount,
                  description: ec.description || auth.description,
                });
              } else {
                sanitizedExtras.push(ec);
              }
            }

            return {
              ...c,
              allocatedServices: Array.isArray(c.allocatedServices)
                ? sanitizedAllocations
                : c.allocatedServices,
              extraCharges: sanitizedExtras,
            };
          });
        }

        // Enforce STRICT finalized invoice immutability + GST immutability on existing invoices + preserve separate invoices
        if (Array.isArray(mergedStateData.invoices)) {
          const isFinalizedInvRecord = (i: any): boolean =>
            Boolean(i && (i.isFinalInvoice === true || i.invoiceStatus === "Finalized"));

          const prevInvoicesById = new Map<string, any>();
          if (Array.isArray(prevData.invoices)) {
            for (const pInv of prevData.invoices) {
              if (pInv && pInv.id) {
                prevInvoicesById.set(String(pInv.id), pInv);
              }
            }
          }

          const dedupedInvs = deduplicateInvoicesByBooking(mergedStateData.invoices).map((inv: any) => {
            if (!inv) return inv;
            const prevInv = inv.id ? prevInvoicesById.get(String(inv.id)) : undefined;

            // HARD IMMUTABILITY GUARD (BUG-P2-06):
            // Once an invoice is Finalized (isFinalInvoice === true or invoiceStatus === 'Finalized'),
            // its amounts, GST, discount, charges, and paymentHistory MUST NEVER be silently modified.
            // Only an explicit superseding audit link (preserving ALL original financial fields) is permitted.
            if (prevInv && isFinalizedInvRecord(prevInv)) {
              if (
                inv.isSuperseded === true &&
                inv.supersededByInvoiceId &&
                inv.supersededByInvoiceNumber &&
                !prevInv.isSuperseded
              ) {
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

            // Auditable Credit Note / Reversal records (e.g. Undo Check-Out of a Finalized invoice):
            // Persist as immutable finalized Credit Note without applying positive GST billing formulas.
            const isCreditNoteRec =
              inv.isCreditNote === true ||
              String(inv.invoiceType || "").toLowerCase().trim() === "credit note";
            if (isCreditNoteRec) {
              const cnFinal = Number(inv.finalAmount ?? inv.totalAmount ?? 0);
              const cnTax = Number(inv.taxAmount ?? inv.gst ?? 0);
              const cnCgst = Number(inv.cgst ?? parseFloat((cnTax / 2).toFixed(2)));
              const cnSgst = Number(inv.sgst ?? parseFloat((cnTax - cnCgst).toFixed(2)));
              return {
                ...inv,
                isCreditNote: true,
                invoiceType: "Credit Note",
                isSeparateInvoice: true,
                isFinalInvoice: true,
                invoiceStatus: "Finalized",
                gst: cnTax,
                taxAmount: cnTax,
                cgst: cnCgst,
                sgst: cnSgst,
                finalAmount: cnFinal,
                totalAmount: cnFinal,
                advancePaid: 0,
                paidAmount: 0,
                amountPaid: 0,
                pendingAmount: 0,
                outstandingAmount: 0,
                isPaid: true,
                paymentStatus: inv.paymentStatus || "Refunded",
              };
            }

            const isV2 = inv.billEngine === "v2";
            const rawOther = Math.max(0, Number(inv.otherCharges || 0));
            const rawFine = Math.max(0, Number(inv.fineCharges || 0));
            // In billEngine === 'v2' (stayBilling.ts), otherCharges already includes fineCharges — NEVER double-count.
            const nonDuplicateOtherAndFine = isV2 ? rawOther : rawOther + rawFine;

            const sub = Math.max(
              0,
              Number(
                inv.subtotal !== undefined && Number.isFinite(Number(inv.subtotal))
                  ? Number(inv.subtotal)
                  : Number(inv.roomCharges || 0) +
                    Number(inv.extraBedCharges || 0) +
                    Number(inv.extraPersonCharges || 0) +
                    Number(inv.earlyCheckInCharges || 0) +
                    Number(inv.lateCheckOutCharges || 0) +
                    Number(inv.foodCharges || 0) +
                    Number(inv.waterCharges || 0) +
                    Number(inv.laundryCharges || 0) +
                    Number(inv.serviceCharges || 0) +
                    nonDuplicateOtherAndFine +
                    Number(inv.extraChargesTotal || 0)
              )
            );
            const disc = Math.max(0, Number(inv.discount || 0));
            const netPreTax = Math.max(0, parseFloat((sub - disc).toFixed(2)));

            // Extract authoritative taxable slabs from taxRows whenever available (excludes GST-exempt Damage Fines & GST-exempt items)
            const validTaxRows = Array.isArray(inv.taxRows)
              ? inv.taxRows.filter(
                  (tr: any) =>
                    tr &&
                    Number.isFinite(Number(tr.rate)) &&
                    Number(tr.rate) > 0 &&
                    Number.isFinite(Number(tr.taxable)) &&
                    Number(tr.taxable) >= 0
                )
              : [];
            const hasAuthoritativeTaxRows = validTaxRows.length > 0;
            const taxRowsTaxableSum = hasAuthoritativeTaxRows
              ? parseFloat(
                  validTaxRows.reduce((acc: number, tr: any) => acc + Number(tr.taxable || 0), 0).toFixed(2)
                )
              : null;
            const taxRowsCgstSum = hasAuthoritativeTaxRows
              ? parseFloat(
                  validTaxRows.reduce((acc: number, tr: any) => acc + Number(tr.cgst || 0), 0).toFixed(2)
                )
              : null;
            const taxRowsSgstSum = hasAuthoritativeTaxRows
              ? parseFloat(
                  validTaxRows.reduce((acc: number, tr: any) => acc + Number(tr.sgst || 0), 0).toFixed(2)
                )
              : null;
            const taxRowsTaxSum = hasAuthoritativeTaxRows
              ? parseFloat(
                  validTaxRows.reduce((acc: number, tr: any) => acc + Number(tr.tax || 0), 0).toFixed(2)
                )
              : null;

            // GST-exempt Damage Fine is NEVER taxed. Use taxRows sum when available, else netPreTax - rawFine.
            const gstTaxableBase =
              taxRowsTaxableSum !== null
                ? taxRowsTaxableSum
                : Math.max(0, parseFloat((netPreTax - rawFine).toFixed(2)));

            // If this non-finalized invoice ID already existed on the server, lock its original GST / No-GST mode
            // without corrupting v2 / Including-GST / GST-exempt-fine exact billCalculator tax totals.
            let effectiveNoGst: boolean;
            let effectiveGstRate: number;
            let gstAmt: number;

            if (prevInv) {
              const prevWasNoGst =
                prevInv.isWithoutGst === true ||
                (prevInv.gstRate !== undefined && Number(prevInv.gstRate) <= 0) ||
                (prevInv.gstRate === undefined && Number(prevInv.gst || 0) <= 0);
              effectiveNoGst = prevWasNoGst;
              effectiveGstRate = prevWasNoGst
                ? 0
                : Number(prevInv.gstRate) > 0
                ? Number(prevInv.gstRate)
                : 5;
              gstAmt = effectiveNoGst
                ? 0
                : hasAuthoritativeTaxRows && taxRowsTaxSum !== null
                ? Math.max(0, taxRowsTaxSum)
                : isV2 && inv.gst !== undefined && Number.isFinite(Number(inv.gst))
                ? Math.max(0, Number(inv.gst))
                : gstTaxableBase > 0
                ? parseFloat(((gstTaxableBase * effectiveGstRate) / 100).toFixed(2))
                : Math.max(0, Number(prevInv.gst || 0));
            } else {
              effectiveNoGst =
                inv.isWithoutGst === true ||
                (inv.gstRate !== undefined && Number(inv.gstRate) <= 0) ||
                (inv.gstRate === undefined && Number(inv.gst || 0) <= 0);
              effectiveGstRate = effectiveNoGst
                ? 0
                : Number(inv.gstRate) > 0
                ? Number(inv.gstRate)
                : 5;
              gstAmt = effectiveNoGst
                ? 0
                : hasAuthoritativeTaxRows && taxRowsTaxSum !== null
                ? Math.max(0, taxRowsTaxSum)
                : inv.gst !== undefined && Number.isFinite(Number(inv.gst))
                ? Math.max(0, Number(inv.gst))
                : gstTaxableBase > 0
                ? parseFloat(((gstTaxableBase * effectiveGstRate) / 100).toFixed(2))
                : 0;
            }

            const cgst = effectiveNoGst
              ? 0
              : hasAuthoritativeTaxRows && taxRowsCgstSum !== null
              ? taxRowsCgstSum
              : isV2 && inv.cgst !== undefined && Number.isFinite(Number(inv.cgst))
              ? Number(inv.cgst)
              : parseFloat((gstAmt / 2).toFixed(2));
            const sgst = effectiveNoGst
              ? 0
              : hasAuthoritativeTaxRows && taxRowsSgstSum !== null
              ? taxRowsSgstSum
              : isV2 && inv.sgst !== undefined && Number.isFinite(Number(inv.sgst))
              ? Number(inv.sgst)
              : parseFloat((gstAmt - cgst).toFixed(2));

            // Authoritative taxableAmount: reflects GST-taxable base when GST is enabled, or netPreTax for Non-GST.
            const resolvedTaxableAmount = effectiveNoGst ? netPreTax : gstTaxableBase;

            // Grand total ALWAYS equals net pre-tax charges (including GST-exempt Damage Fines) + GST.
            const finalAmt =
              isV2 && Number(inv.finalAmount) > 0 && !effectiveNoGst && !hasAuthoritativeTaxRows
                ? Number(inv.finalAmount)
                : parseFloat((netPreTax + gstAmt).toFixed(2));

            const paidAmt = Math.max(0, Number(inv.paidAmount ?? inv.advancePaid ?? inv.amountPaid ?? 0));
            const pendingAmt = Math.max(0, parseFloat((finalAmt - paidAmt).toFixed(2)));
            const isTrulyPaid =
              inv.paymentStatus === "Refunded" || inv.paymentStatus === "Cancelled"
                ? false
                : finalAmt > 0
                ? pendingAmt <= 0 && paidAmt >= finalAmt
                : Boolean(inv.isPaid);
            const paymentStatus =
              inv.paymentStatus === "Refunded" || inv.paymentStatus === "Cancelled"
                ? inv.paymentStatus
                : isTrulyPaid
                ? "Paid"
                : paidAmt > 0
                ? "Partially Paid"
                : "Unpaid";
            const invoiceStatus =
              inv.invoiceStatus ||
              (inv.isFinalInvoice === true ||
              inv.invoiceType === "Tax Invoice" ||
              inv.invoiceType === "Stay Checkout Invoice"
                ? "Finalized"
                : "Generated");
            const resolvedIsFinal =
              inv.isFinalInvoice === true || invoiceStatus === "Finalized";
            return {
              ...inv,
              isFinalInvoice: resolvedIsFinal,
              isWithoutGst: effectiveNoGst,
              subtotal: sub,
              discount: disc,
              taxableAmount: resolvedTaxableAmount,
              gstRate: effectiveGstRate,
              gst: gstAmt,
              taxAmount: gstAmt,
              cgst,
              sgst,
              finalAmount: finalAmt,
              totalAmount: finalAmt,
              advancePaid: paidAmt,
              paidAmount: paidAmt,
              amountPaid: paidAmt,
              pendingAmount: pendingAmt,
              outstandingAmount: pendingAmt,
              isPaid: isTrulyPaid,
              paymentStatus,
              invoiceStatus,
            };
          });

          // Preserve any historical finalized invoices that a client payload omitted —
          // UNLESS explicitly cascade-deleted by an authorized Admin/Owner/SuperAdmin for their own hotel.
          const presentInvIds = new Set(dedupedInvs.map((i: any) => String(i?.id || "")).filter(Boolean));
          for (const [prevId, prevInv] of prevInvoicesById.entries()) {
            if (isFinalizedInvRecord(prevInv) && !presentInvIds.has(prevId)) {
              const belongsToCaller =
                isSuperAdminCaller || !callerHotelId || !prevInv?.hotelId || prevInv.hotelId === callerHotelId;
              const isExplicitlyDeleted =
                belongsToCaller &&
                (explicitDeletedInvSet.has(prevId) ||
                  (prevInv?.bookingId && explicitDeletedBkgSet.has(String(prevInv.bookingId))) ||
                  (prevInv?.checkInId && explicitDeletedBkgSet.has(String(prevInv.checkInId))) ||
                  (prevInv?.checkinId && explicitDeletedBkgSet.has(String(prevInv.checkinId))));
              if (!isExplicitlyDeleted) {
                dedupedInvs.push(prevInv);
              }
            }
          }
          mergedStateData.invoices = dedupedInvs;

          // Server-side Dynamic Invoice Number Registry & Duplicate/Cancellation Guard:
          // - Registers every newly finalized invoice into invoice_registry (never modifying historical invoices)
          // - Resolves concurrent client-side number collisions atomically via allocateAtomicInvoiceNumberFromDb
          // - Marks Cancelled / Superseded invoices in invoice_registry WITHOUT deleting them so numbers are NEVER reused
          try {
            await ensureInvoiceRegistryIndex(db);
            const hotelsForInvNum: any[] = Array.isArray(mergedStateData.hotels) ? mergedStateData.hotels : [];
            const seenFinalNumbersByHotel = new Map<string, string>(); // `${hotelId}::${upper}` -> invId
            for (const existingInv of dedupedInvs) {
              if (!existingInv || !existingInv.id || !existingInv.invoiceNumber) continue;
              const prevMatch = prevInvoicesById.get(String(existingInv.id));
              if (prevMatch && isFinalizedInvRecord(prevMatch)) {
                const hId = String(existingInv.hotelId || callerHotelId || "hotel-1");
                const numU = String(existingInv.invoiceNumber).trim().toUpperCase();
                seenFinalNumbersByHotel.set(`${hId}::${numU}`, String(existingInv.id));
                if (existingInv.invoiceStatus === "Cancelled" || existingInv.invoiceStatus === "Superseded" || existingInv.isSuperseded) {
                  await db.collection("invoice_registry").updateOne(
                    { hotelId: hId, invoiceNumberUpper: numU },
                    {
                      $set: {
                        status: existingInv.invoiceStatus === "Cancelled" ? "Cancelled" : "Superseded",
                        updatedAt: new Date().toISOString(),
                      },
                    }
                  );
                }
              }
            }

            for (let idx = 0; idx < dedupedInvs.length; idx++) {
              const inv = dedupedInvs[idx];
              if (!inv || !inv.id) continue;
              const prevInv = prevInvoicesById.get(String(inv.id));
              if (prevInv && isFinalizedInvRecord(prevInv)) continue; // Already finalized historical invoice — NEVER renumber!
              if (!isFinalizedInvRecord(inv)) continue; // Drafts / active folios never consume invoice numbers
              if (inv.isCreditNote === true || String(inv.invoiceType || "").toLowerCase().trim() === "credit note") continue;
              const invIdStr = String(inv.id);
              if (invIdStr.startsWith("FOLIO-")) continue;

              const hId = String(inv.hotelId || callerHotelId || "hotel-1");
              const hotelObjForInv = hotelsForInvNum.find((h: any) => h && h.id === hId);
              const numSettings = normalizeInvoiceNumberingSettings(hotelObjForInv);
              const invSeries: InvoiceNumberSeries = classifyExistingInvoiceSeries(inv) || (inv.isWithoutGst ? "NON_GST" : "GST");
              const rawNum = String(inv.invoiceNumber || "").trim();
              const numU = rawNum.toUpperCase();
              const collisionKey = `${hId}::${numU}`;
              const existingRegDoc = rawNum
                ? await db.collection("invoice_registry").findOne({ hotelId: hId, invoiceNumberUpper: numU })
                : null;
              const collidesWithOther =
                !rawNum ||
                numU.startsWith("FOLIO/") ||
                (seenFinalNumbersByHotel.has(collisionKey) && seenFinalNumbersByHotel.get(collisionKey) !== invIdStr) ||
                (existingRegDoc && existingRegDoc.invoiceId && String(existingRegDoc.invoiceId) !== invIdStr);

              if (collidesWithOther) {
                const isFoodSplitSuffix =
                  String(inv.invoiceScope || "").toLowerCase() === "food_only" || numU.endsWith("-F");
                const allocated = await allocateAtomicInvoiceNumberFromDb(db, {
                  hotelId: hId,
                  series: invSeries,
                  settings: numSettings,
                  existingInvoices: dedupedInvs,
                  invoiceId: invIdStr,
                  bookingId: inv.bookingId || null,
                  suffix: isFoodSplitSuffix ? "-F" : undefined,
                  exemptionReason: inv.exemptionReason,
                  allocatedBy: caller.username || caller.role || "System",
                });
                dedupedInvs[idx] = {
                  ...inv,
                  invoiceNumber: allocated.invoiceNumber,
                  invoiceSeries: allocated.series,
                  financialYear: allocated.financialYear,
                };
                seenFinalNumbersByHotel.set(`${hId}::${allocated.invoiceNumber.toUpperCase()}`, invIdStr);
              } else {
                const fy = resolveDynamicFinancialYear(
                  new Date(),
                  numSettings.financialYearStartMonth,
                  numSettings.financialYearLabel
                );
                const seriesPrefix = invSeries === "GST" ? numSettings.gstPrefix : numSettings.nonGstPrefix;
                await db.collection("invoice_registry").updateOne(
                  { hotelId: hId, invoiceNumberUpper: numU },
                  {
                    $setOnInsert: {
                      hotelId: hId,
                      invoiceNumber: rawNum,
                      invoiceNumberUpper: numU,
                      series: invSeries,
                      prefix: seriesPrefix,
                      financialYear: inv.financialYear || fy.fyLabel,
                      invoiceId: invIdStr,
                      bookingId: inv.bookingId || null,
                      status: "Finalized",
                      exemptionReason: inv.exemptionReason || null,
                      allocatedBy: caller.username || caller.role || "System",
                      createdAt: new Date().toISOString(),
                    },
                  },
                  { upsert: true }
                ).catch(() => {});
                seenFinalNumbersByHotel.set(collisionKey, invIdStr);
              }
            }
          } catch (regErr) {
            console.warn("[DB Sync] Invoice registry guard warning:", regErr);
          }
        }

        // Clean up GRC registry entries for explicitly cascade-deleted bookings/checkins
        if (explicitDeletedBkgSet.size > 0) {
          try {
            const delArr = Array.from(explicitDeletedBkgSet);
            const grcDelFilter: any = {
              $or: [{ bookingId: { $in: delArr } }, { checkinId: { $in: delArr } }],
            };
            if (!isSuperAdminCaller && callerHotelId) {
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
  });
    // ---- moved from legacy/server.ts line 8738
  // Cheap revision probe used by browsers as a fallback when the event stream is down or buffered
  app.get("/api/db/revision", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    return res.json({ success: true, revision: getStateRevision(memStateDoc?.data) });
  });
  }
}
