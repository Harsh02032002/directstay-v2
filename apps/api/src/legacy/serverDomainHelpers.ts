import type express from "express";
import { executeAuthoritativeDailyClosing } from "../modules/finance/finance.service";
import { saveHotelDailySalesSchedule } from "../jobs/dailySalesEmail.job";
import {
  TENANT_SCOPED_STATE_KEYS,
  generateServerAuditId,
  getMongoDatabase,
  sanitizeAuditText,
} from "./core";

export function createServerDomainHelpers(deps: {
  resolveCallerIdentity: (req: express.Request) => any;
  buildStayOpsDeps: (db: any) => any;
  handleStayOpsHttpError: (res: any, err: any, fallbackMsg: string) => any;
}) {
  const { resolveCallerIdentity, buildStayOpsDeps, handleStayOpsHttpError } = deps;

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
    // More channels Aiosell connects to (same Aiosell link; the hotel switches them on in its Aiosell account).
    { idSuffix: "ota-exp", name: "Expedia", logoBadge: "EXP", commissionPercent: 18, markupPercent: 18, authType: "Via Aiosell" },
    { idSuffix: "ota-abb", name: "Airbnb", logoBadge: "ABB", commissionPercent: 15, markupPercent: 15, authType: "Via Aiosell" },
    { idSuffix: "ota-trp", name: "Trip.com", logoBadge: "TRP", commissionPercent: 15, markupPercent: 15, authType: "Via Aiosell" },
    { idSuffix: "ota-hwd", name: "Hostelworld", logoBadge: "HWD", commissionPercent: 15, markupPercent: 15, authType: "Via Aiosell" },
    { idSuffix: "ota-ggl", name: "Google Hotels", logoBadge: "GGL", commissionPercent: 0, markupPercent: 0, authType: "Via Aiosell" },
    { idSuffix: "ota-tra", name: "Tripadvisor", logoBadge: "TRA", commissionPercent: 15, markupPercent: 15, authType: "Via Aiosell" },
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
    ...Object.fromEntries(
      ([
        ["EXP", "Expedia"],
        ["ABB", "Airbnb"],
        ["TRP", "Trip.com"],
        ["HWD", "Hostelworld"],
        ["GGL", "Google Hotels"],
        ["TRA", "Tripadvisor"],
      ] as const).map(([badge, label]) => [
        badge,
        [
          { code: `${badge}-STD`, name: `${label} Standard Room`, defaultOccupancy: 2, maxOccupancy: 3 },
          { code: `${badge}-DLX`, name: `${label} Deluxe Room`, defaultOccupancy: 2, maxOccupancy: 3 },
          { code: `${badge}-STE`, name: `${label} Suite`, defaultOccupancy: 2, maxOccupancy: 4 },
        ],
      ])
    ),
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
    const cleanStart =
      startDateStr && /^\d{4}-\d{2}-\d{2}$/.test(startDateStr)
        ? startDateStr
        : new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const baseDate = new Date(`${cleanStart}T00:00:00Z`);
    const dates: string[] = [];
    for (let i = 0; i < daysCount; i++) {
      const d = new Date(baseDate.getTime() + i * 86_400_000);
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
    enabled: false,
    autoSyncInventory: false,
    baseUrl: "https://live.aiosell.com/api/v2/cm",
    pmsSlug: "sample-pms",
    hotelCode: "sandbox-pms",
    username: process.env.AIOSELL_USERNAME || "",
    password: process.env.AIOSELL_PASSWORD || "",
    webhookUsername: process.env.AIOSELL_WEBHOOK_USER || "",
    webhookPassword: process.env.AIOSELL_PASSWORD || "",
    connectedChannels: ["gommt", "agoda", "booking.com"] as string[],
    roomMappings: [
      { pmsCategory: "Executive", roomCode: "executive", ratePlans: ["executive-s-ep", "executive-d-ep"] },
      { pmsCategory: "Suite", roomCode: "suite", ratePlans: ["suite-s-cp", "suite-d-cp"] },
    ],
  };

  const resolveHotelAiosellConfig = (prevData: any, hotelId: string, overrides?: any) => {
    const h = (prevData.hotels || []).find((x: any) => x && x.id === hotelId) || {};
    const saved = h.aiosellConfig || {};
    const overridePassword =
      overrides?.password !== undefined && overrides.password !== "" && overrides.password !== "••••••••"
        ? String(overrides.password)
        : undefined;
    const overrideWebhookPassword =
      overrides?.webhookPassword !== undefined &&
      overrides.webhookPassword !== "" &&
      overrides.webhookPassword !== "••••••••"
        ? String(overrides.webhookPassword)
        : undefined;
    return {
      enabled:
        overrides?.enabled !== undefined
          ? Boolean(overrides.enabled)
          : saved.enabled !== undefined
          ? Boolean(saved.enabled)
          : DEFAULT_AIOSELL_CONFIG.enabled,
      autoSyncInventory:
        overrides?.autoSyncInventory !== undefined
          ? Boolean(overrides.autoSyncInventory)
          : saved.autoSyncInventory !== undefined
          ? Boolean(saved.autoSyncInventory)
          : DEFAULT_AIOSELL_CONFIG.autoSyncInventory,
      baseUrl: String(overrides?.baseUrl || saved.baseUrl || DEFAULT_AIOSELL_CONFIG.baseUrl).replace(/\/+$/, ""),
      pmsSlug: String(overrides?.pmsSlug || saved.pmsSlug || DEFAULT_AIOSELL_CONFIG.pmsSlug).trim(),
      hotelCode: String(overrides?.hotelCode || saved.hotelCode || DEFAULT_AIOSELL_CONFIG.hotelCode).trim(),
      username:
        overrides?.username !== undefined
          ? String(overrides.username).trim()
          : String(saved.username || DEFAULT_AIOSELL_CONFIG.username).trim(),
      password: overridePassword ?? String(saved.password || DEFAULT_AIOSELL_CONFIG.password),
      webhookUsername:
        overrides?.webhookUsername !== undefined
          ? String(overrides.webhookUsername).trim()
          : String(saved.webhookUsername || DEFAULT_AIOSELL_CONFIG.webhookUsername).trim(),
      webhookPassword:
        overrideWebhookPassword ?? String(saved.webhookPassword || DEFAULT_AIOSELL_CONFIG.webhookPassword),
      connectedChannels: Array.isArray(overrides?.connectedChannels)
        ? overrides.connectedChannels.map((c: any) => String(c).trim()).filter(Boolean)
        : Array.isArray(saved.connectedChannels) && saved.connectedChannels.length > 0
        ? saved.connectedChannels
        : DEFAULT_AIOSELL_CONFIG.connectedChannels,
      roomMappings: Array.isArray(overrides?.roomMappings)
        ? overrides.roomMappings
        : Array.isArray(saved.roomMappings) && saved.roomMappings.length > 0
        ? saved.roomMappings
        : DEFAULT_AIOSELL_CONFIG.roomMappings,
    };
  };

  return {
    processedServiceAllocationRequestIds,
    processedServiceCreateRequestIds,
    verifyAuthorizedHotelStaffForService,
    processedFinanceIdempotencyKeys,
    normalizeFinanceRole,
    verifyFinanceAccess,
    appendFinancialAuditLog,
    handleClosingRoute,
    SALES_EMAIL_ADMIN_ROLES,
    handleSaveDailySalesSchedule,
    ALLOWED_MODULE_COLLECTIONS,
    OTA_ROOM_TYPE_CATALOG,
    redactOtaLogPayload,
    ensureHotelOtaChannels,
    computeHotelInventoryMatrix,
    resolveHotelAiosellConfig,
  };
}
