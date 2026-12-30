/**
 * Production Aiosell 2-Way Channel Manager engine:
 *  - Dynamic room/rate-plan mapping resolution (Aiosell config + Tab 2 mappings + PMS rooms)
 *  - Real date-wise ARI payload builder (Inventory, Rates, Restrictions) with contiguous date merging
 *  - Hardened Basic Auth + multi-tenant hotelCode resolution for inbound reservation webhooks
 *  - Date-overlap-safe room allocation & idempotent book/modify/cancel handling
 */

import crypto from "node:crypto";
import { calendarRateOn, planForRatePlanCode, ratePlansOf } from "@directstay/shared/ota/rateCalendar";

export interface AiosellRatePlanMapping {
  rateplanCode: string;
  label?: string;
  mealPlan?: string;
  baseRate?: number;
}

export interface AiosellRoomMapping {
  pmsCategory: string;
  roomCode: string;
  ratePlans: AiosellRatePlanMapping[];
}

export interface AiosellHotelConfig {
  enabled: boolean;
  autoSyncInventory: boolean;
  baseUrl: string;
  pmsSlug: string;
  hotelCode: string;
  username: string;
  password: string;
  webhookUsername?: string;
  webhookPassword?: string;
  connectedChannels?: string[];
  roomMappings: AiosellRoomMapping[];
}

export interface AiosellClientConfig {
  enabled: boolean;
  autoSyncInventory: boolean;
  baseUrl: string;
  pmsSlug: string;
  hotelCode: string;
  username: string;
  hasPassword: boolean;
  passwordMasked: string;
  webhookUsername: string;
  hasWebhookPassword: boolean;
  webhookPasswordMasked: string;
  connectedChannels: string[];
  roomMappings: AiosellRoomMapping[];
  isSandbox: boolean;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) {
    // Perform a dummy equal-length comparison to keep timing constant even on length mismatch
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Parses Aiosell GET /property_details/{hotelCode}?partnerId={pms} response into DirectStay room mappings & channel keys.
 */
export function parseAiosellPropertyDetails(raw: any): {
  hotelId: string;
  hotelName: string;
  currency: string;
  roomMappings: AiosellRoomMapping[];
  connectedChannels: string[];
} {
  const roomsArr: any[] = Array.isArray(raw?.rooms) ? raw.rooms : [];
  const roomMappings: AiosellRoomMapping[] = roomsArr
    .filter((r) => r && r.active !== false && (r.room_id || r.roomCode))
    .map((r) => {
      const roomCode = String(r.room_id || r.roomCode).trim();
      const pmsCategory = String(r.room_name || roomCode).trim();
      const rawPlans: any[] = Array.isArray(r.rateplans) ? r.rateplans : [];
      const ratePlans: AiosellRatePlanMapping[] =
        rawPlans.length > 0
          ? rawPlans
              .filter((rp) => rp && (rp.rateplan_id || rp.rateplanCode))
              .map((rp) => ({
                rateplanCode: String(rp.rateplan_id || rp.rateplanCode).trim(),
                ...(rp.rateplan_name ? { label: String(rp.rateplan_name).trim() } : {}),
                ...(Number(rp.no_of_meals) > 0 ? { mealPlan: "CP" } : { mealPlan: "EP" }),
              }))
          : [{ rateplanCode: `${roomCode}-ep`, label: "Room Only", mealPlan: "EP" }];
      return { pmsCategory, roomCode, ratePlans };
    });

  const channelSet = new Set<string>();
  for (const ch of Array.isArray(raw?.connected_channels) ? raw.connected_channels : []) {
    const pid = String(ch?.partner_id || "").trim();
    if (pid) channelSet.add(pid);
  }

  return {
    hotelId: String(raw?.hotel_id || "").trim(),
    hotelName: String(raw?.hotel_name || "").trim(),
    currency: String(raw?.currency || "INR").trim(),
    roomMappings,
    connectedChannels: Array.from(channelSet),
  };
}

/**
 * PCI-DSS safety: strip encrypted/plaintext creditCard details before logging or previewing webhook payloads.
 */
export function sanitizeAiosellWebhookForLog(item: any): Record<string, any> {
  if (!item || typeof item !== "object") return {};
  const clone: Record<string, any> = { ...item };
  if ("creditCard" in clone) {
    clone.creditCard = "[REDACTED_PCI]";
  }
  if (clone.reservation && typeof clone.reservation === "object" && "creditCard" in clone.reservation) {
    clone.reservation = { ...clone.reservation, creditCard: "[REDACTED_PCI]" };
  }
  return clone;
}

const DEFAULT_SANDBOX_ROOM_CODES = new Set(["executive", "suite"]);

export function slugifyAiosellCode(input: string, fallback = "standard"): string {
  const slug = String(input || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

export function normalizeAiosellRatePlans(raw: unknown, roomCode: string, fallbackBaseRate?: number): AiosellRatePlanMapping[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [
      {
        rateplanCode: `${roomCode}-ep`,
        label: "EP (Room Only)",
        mealPlan: "EP",
        ...(Number.isFinite(fallbackBaseRate) && (fallbackBaseRate as number) > 0 ? { baseRate: Number(fallbackBaseRate) } : {}),
      },
    ];
  }
  const seen = new Set<string>();
  const out: AiosellRatePlanMapping[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      const code = item.trim();
      if (!code || seen.has(code.toLowerCase())) continue;
      seen.add(code.toLowerCase());
      out.push({
        rateplanCode: code,
        ...(Number.isFinite(fallbackBaseRate) && (fallbackBaseRate as number) > 0 ? { baseRate: Number(fallbackBaseRate) } : {}),
      });
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, any>;
      const code = String(obj.rateplanCode || obj.code || "").trim();
      if (!code || seen.has(code.toLowerCase())) continue;
      seen.add(code.toLowerCase());
      const parsedRate = obj.baseRate !== undefined && obj.baseRate !== null && obj.baseRate !== "" ? Number(obj.baseRate) : undefined;
      out.push({
        rateplanCode: code,
        ...(obj.label ? { label: String(obj.label).trim() } : {}),
        ...(obj.mealPlan ? { mealPlan: String(obj.mealPlan).trim() } : {}),
        ...(parsedRate !== undefined && Number.isFinite(parsedRate) && parsedRate >= 0
          ? { baseRate: parsedRate }
          : Number.isFinite(fallbackBaseRate) && (fallbackBaseRate as number) > 0
          ? { baseRate: Number(fallbackBaseRate) }
          : {}),
      });
    }
  }
  return out.length > 0
    ? out
    : [
        {
          rateplanCode: `${roomCode}-ep`,
          label: "EP (Room Only)",
          mealPlan: "EP",
          ...(Number.isFinite(fallbackBaseRate) && (fallbackBaseRate as number) > 0 ? { baseRate: Number(fallbackBaseRate) } : {}),
        },
      ];
}

function isOnlyDefaultSandboxMappings(raw: any[]): boolean {
  if (!Array.isArray(raw) || raw.length === 0) return true;
  if (raw.length !== 2) return false;
  // Untouched defaults = sandbox room code mapped to its own name (Executive -> executive). A real PMS category
  // deliberately mapped to a sandbox room (Deluxe -> executive, for a demo) is a user choice and must be kept.
  return raw.every((m) => {
    if (!m) return false;
    const code = String(m.roomCode || "").toLowerCase();
    const cat = slugifyAiosellCode(String(m.pmsCategory || m.pmsCategoryName || code));
    return DEFAULT_SANDBOX_ROOM_CODES.has(code) && cat === code;
  });
}

/**
 * Resolves effective Aiosell room mappings for a hotel:
 *  1. Explicit hotel.aiosellConfig.roomMappings (unless only untouched sandbox defaults when hotel has real rooms)
 *  2. Merged with active Tab 2 `otaRoomMappings` (pmsCategoryName -> otaRoomTypeCode + ratePlanCode)
 *  3. Auto-derived from hotel's real PMS room categories when no custom mapping exists yet
 */
export function resolveEffectiveAiosellMappings(params: {
  savedMappings?: any[];
  tab2Mappings?: any[];
  hotelRooms?: any[];
}): AiosellRoomMapping[] {
  const { savedMappings = [], tab2Mappings = [], hotelRooms = [] } = params;

  const pmsCategories = new Map<string, { name: string; basePrice: number }>();
  for (const rm of hotelRooms) {
    if (!rm) continue;
    const cat = String(rm.category || rm.roomType || "Standard").trim();
    if (!cat) continue;
    const key = cat.toLowerCase();
    const rate = Number(rm.rate ?? rm.price ?? 0);
    if (!pmsCategories.has(key)) {
      pmsCategories.set(key, { name: cat, basePrice: Number.isFinite(rate) && rate > 0 ? rate : 2000 });
    }
  }

  const byCategory = new Map<string, AiosellRoomMapping>();

  const hasRealRoomsOutsideSandbox =
    pmsCategories.size > 0 &&
    Array.from(pmsCategories.values()).some((c) => !DEFAULT_SANDBOX_ROOM_CODES.has(slugifyAiosellCode(c.name)));

  const shouldUseSaved =
    Array.isArray(savedMappings) &&
    savedMappings.length > 0 &&
    !(isOnlyDefaultSandboxMappings(savedMappings) && hasRealRoomsOutsideSandbox);

  if (shouldUseSaved) {
    for (const raw of savedMappings) {
      if (!raw) continue;
      const pmsCategory = String(raw.pmsCategory || raw.pmsCategoryName || "").trim();
      const roomCode = String(raw.roomCode || raw.otaRoomTypeCode || slugifyAiosellCode(pmsCategory)).trim();
      if (!pmsCategory && !roomCode) continue;
      const catInfo = pmsCategories.get((pmsCategory || roomCode).toLowerCase());
      const resolvedCat = pmsCategory || catInfo?.name || roomCode;
      byCategory.set(resolvedCat.toLowerCase(), {
        pmsCategory: resolvedCat,
        roomCode,
        ratePlans: normalizeAiosellRatePlans(raw.ratePlans, roomCode, catInfo?.basePrice),
      });
    }
  }

  // Merge Tab 2 room mappings (adds missing categories or appends extra ratePlanCode)
  for (const m of tab2Mappings) {
    if (!m || String(m.status || "Active").toLowerCase() === "inactive") continue;
    const pmsCategory = String(m.pmsCategoryName || "").trim();
    const roomCode = String(m.otaRoomTypeCode || "").trim();
    if (!pmsCategory || !roomCode) continue;
    const catKey = pmsCategory.toLowerCase();
    const catInfo = pmsCategories.get(catKey);
    const rpCode = String(m.ratePlanCode || `${roomCode}-ep`).trim();
    const existing = byCategory.get(catKey);
    if (!existing) {
      byCategory.set(catKey, {
        pmsCategory,
        roomCode,
        ratePlans: [
          {
            rateplanCode: rpCode,
            mealPlan: String(m.mealPlan || "EP").trim(),
            ...(catInfo?.basePrice ? { baseRate: catInfo.basePrice } : {}),
          },
        ],
      });
    } else if (rpCode && !existing.ratePlans.some((rp) => rp.rateplanCode.toLowerCase() === rpCode.toLowerCase())) {
      existing.ratePlans.push({
        rateplanCode: rpCode,
        mealPlan: String(m.mealPlan || "EP").trim(),
        ...(catInfo?.basePrice ? { baseRate: catInfo.basePrice } : {}),
      });
    }
  }

  // Auto-derive from PMS categories when no explicit mappings exist
  if (byCategory.size === 0 && pmsCategories.size > 0) {
    for (const { name, basePrice } of pmsCategories.values()) {
      const code = slugifyAiosellCode(name);
      byCategory.set(name.toLowerCase(), {
        pmsCategory: name,
        roomCode: code,
        ratePlans: [
          {
            rateplanCode: `${code}-ep`,
            label: "EP (Room Only)",
            mealPlan: "EP",
            baseRate: basePrice,
          },
        ],
      });
    }
  }

  // Fallback to sandbox mappings only if hotel literally has 0 rooms and 0 mappings
  if (byCategory.size === 0) {
    return [
      {
        pmsCategory: "Executive",
        roomCode: "executive",
        ratePlans: [
          { rateplanCode: "executive-s-ep", label: "Single EP", mealPlan: "EP", baseRate: 1300 },
          { rateplanCode: "executive-d-ep", label: "Double EP", mealPlan: "EP", baseRate: 1300 },
        ],
      },
      {
        pmsCategory: "Suite",
        roomCode: "suite",
        ratePlans: [
          { rateplanCode: "suite-s-cp", label: "Single CP", mealPlan: "CP", baseRate: 2499.9 },
          { rateplanCode: "suite-d-cp", label: "Double CP", mealPlan: "CP", baseRate: 2499.9 },
        ],
      },
    ];
  }

  return Array.from(byCategory.values());
}

export function sanitizeAiosellConfigForClient(
  cfg: AiosellHotelConfig,
  effectiveMappings?: AiosellRoomMapping[]
): AiosellClientConfig {
  const isSandbox =
    String(cfg.hotelCode || "").toLowerCase() === "sandbox-pms" ||
    String(cfg.pmsSlug || "").toLowerCase() === "sample-pms";
  return {
    enabled: Boolean(cfg.enabled),
    autoSyncInventory: Boolean(cfg.autoSyncInventory),
    baseUrl: cfg.baseUrl,
    pmsSlug: cfg.pmsSlug,
    hotelCode: cfg.hotelCode,
    username: cfg.username,
    hasPassword: Boolean(cfg.password),
    passwordMasked: cfg.password ? "••••••••" : "",
    webhookUsername: cfg.webhookUsername || "",
    hasWebhookPassword: Boolean(cfg.webhookPassword),
    webhookPasswordMasked: cfg.webhookPassword ? "••••••••" : "",
    connectedChannels: Array.isArray(cfg.connectedChannels) ? cfg.connectedChannels : [],
    roomMappings: effectiveMappings || cfg.roomMappings || [],
    isSandbox,
  };
}

export function isIsoDate(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function computeInclusiveDays(startDate: string, endDate: string, maxDays = 31): number {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) return 1;
  const s = new Date(`${startDate}T00:00:00Z`).getTime();
  const e = new Date(`${endDate}T00:00:00Z`).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 1;
  return Math.min(maxDays, Math.max(1, Math.floor((e - s) / 86_400_000) + 1));
}

function isWeekendIsoDate(dateStr: string): boolean {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = d.getUTCDay();
  return day === 5 || day === 6 || day === 0; // Fri, Sat, Sun
}

/**
 * Coalesces consecutive daily payloads with identical content into compact Aiosell date-range objects.
 */
export function mergeContiguousDateUpdates<T>(
  dailyEntries: Array<{ date: string; payload: T }>
): Array<{ startDate: string; endDate: string; payload: T }> {
  const merged: Array<{ startDate: string; endDate: string; payload: T; sig: string }> = [];
  for (const entry of dailyEntries) {
    const sig = JSON.stringify(entry.payload);
    const prev = merged[merged.length - 1];
    if (prev && prev.sig === sig) {
      prev.endDate = entry.date;
    } else {
      merged.push({ startDate: entry.date, endDate: entry.date, payload: entry.payload, sig });
    }
  }
  return merged.map(({ startDate, endDate, payload }) => ({ startDate, endDate, payload }));
}

export interface AiosellBuiltPayloads {
  startDate: string;
  endDate: string;
  mappings: AiosellRoomMapping[];
  inventoryUpdates: Array<{ startDate: string; endDate: string; rooms: Array<{ roomCode: string; available: number }> }>;
  rateUpdates: Array<{ startDate: string; endDate: string; rates: Array<{ roomCode: string; rateplanCode: string; rate: number }> }>;
  /** Only the rates set on the Channel Manager rate calendar (the auto-sync sends these without a manual push). */
  calendarRateUpdates: Array<{ startDate: string; endDate: string; rates: Array<{ roomCode: string; rateplanCode: string; rate: number }> }>;
  restrictionUpdates: Array<{
    startDate: string;
    endDate: string;
    rooms: Array<{
      roomCode: string;
      restrictions: {
        stopSell: boolean;
        minimumStay: number;
        maximumStay: number | null;
        closeOnArrival: boolean;
        closeOnDeparture: boolean;
        minimumStayArrival: null;
        maximumStayArrival: null;
        exactStayArrival: null;
        minimumAdvanceReservation: null;
        maximumAdvanceReservation: null;
      };
    }>;
  }>;
  fingerprint: string;
}

export function buildAiosellAriPayloads(params: {
  hotelId: string;
  prevData: Record<string, any>;
  cfg: AiosellHotelConfig;
  computeHotelInventoryMatrix: (
    rooms: any[],
    bookings: any[],
    roomBlocks: any[],
    allocations: any[],
    startDateStr?: string,
    days?: number
  ) => any;
  startDate: string;
  endDate: string;
  manualRooms?: Array<{ roomCode: string; available: number }>;
  manualRates?: Array<{ roomCode: string; rateplanCode: string; rate: number }>;
  restrictions?: {
    stopSell?: boolean;
    minimumStay?: number;
    maximumStay?: number | null;
    closeOnArrival?: boolean;
    closeOnDeparture?: boolean;
  };
  restrictionRooms?: string[];
}): AiosellBuiltPayloads {
  const {
    hotelId,
    prevData,
    cfg,
    computeHotelInventoryMatrix,
    startDate,
    endDate,
    manualRooms,
    manualRates,
    restrictions,
    restrictionRooms,
  } = params;

  const hotelRooms = (Array.isArray(prevData.rooms) ? prevData.rooms : []).filter((r: any) => r && r.hotelId === hotelId);
  const hotelBookings = (Array.isArray(prevData.bookings) ? prevData.bookings : []).filter(
    (b: any) => b && b.hotelId === hotelId
  );
  const hotelBlocks = (Array.isArray(prevData.roomBlocks) ? prevData.roomBlocks : []).filter(
    (b: any) => b && b.hotelId === hotelId
  );
  const hotelAllocs = (Array.isArray(prevData.otaInventoryAllocations) ? prevData.otaInventoryAllocations : []).filter(
    (a: any) => a && a.hotelId === hotelId
  );
  const hotelTab2Mappings = (Array.isArray(prevData.otaRoomMappings) ? prevData.otaRoomMappings : []).filter(
    (m: any) => m && m.hotelId === hotelId
  );
  const hotelRateRules = (Array.isArray(prevData.otaRateRules) ? prevData.otaRateRules : []).filter(
    (r: any) => r && r.hotelId === hotelId
  );

  const mappings = resolveEffectiveAiosellMappings({
    savedMappings: cfg.roomMappings,
    tab2Mappings: hotelTab2Mappings,
    hotelRooms,
  });

  const dayCount = computeInclusiveDays(startDate, endDate, 90);
  const matrix = computeHotelInventoryMatrix(hotelRooms, hotelBookings, hotelBlocks, hotelAllocs, startDate, dayCount);
  const dates: string[] = Array.isArray(matrix?.dates) && matrix.dates.length > 0 ? matrix.dates : [startDate];
  const byCat = new Map<string, any>();
  for (const cat of matrix?.dateWiseByCategory || []) {
    byCat.set(String(cat.categoryName || "").toLowerCase(), cat);
  }

  const calendarPlans = ratePlansOf(hotelAllocs, hotelId);

  const findRuleForCategory = (catName: string) =>
    hotelRateRules.find((r: any) => String(r.pmsCategoryName || "").toLowerCase() === catName.toLowerCase());

  // 1. Inventory updates
  let inventoryUpdates: AiosellBuiltPayloads["inventoryUpdates"];
  if (Array.isArray(manualRooms) && manualRooms.length > 0) {
    inventoryUpdates = [
      {
        startDate,
        endDate: endDate >= startDate ? endDate : startDate,
        rooms: manualRooms.map((rm) => ({
          roomCode: String(rm.roomCode).trim(),
          available: Math.max(0, Number(rm.available ?? 0)),
        })),
      },
    ];
  } else {
    const dailyInv = dates.map((dt) => {
      const roomsForDay = mappings.map((m) => {
        const cat = byCat.get(m.pmsCategory.toLowerCase());
        const dayCell = cat?.daily?.find((d: any) => d.date === dt);
        const available = dayCell ? Math.max(0, Number(dayCell.availableRooms ?? 0)) : 0;
        return { roomCode: m.roomCode, available };
      });
      return { date: dt, payload: roomsForDay };
    });
    inventoryUpdates = mergeContiguousDateUpdates(dailyInv).map((u) => ({
      startDate: u.startDate,
      endDate: u.endDate,
      rooms: u.payload,
    }));
  }

  // 2. Rate updates
  let rateUpdates: AiosellBuiltPayloads["rateUpdates"];
  const calendarDaily: Array<{ date: string; payload: Array<{ roomCode: string; rateplanCode: string; rate: number }> }> = [];
  if (Array.isArray(manualRates) && manualRates.length > 0) {
    rateUpdates = [
      {
        startDate,
        endDate: endDate >= startDate ? endDate : startDate,
        rates: manualRates.map((rt) => ({
          roomCode: String(rt.roomCode).trim(),
          rateplanCode: String(rt.rateplanCode).trim(),
          rate: Math.max(0, Number(rt.rate ?? 0)),
        })),
      },
    ];
  } else {
    const dailyRates = dates.map((dt) => {
      const weekend = isWeekendIsoDate(dt);
      const ratesForDay: Array<{ roomCode: string; rateplanCode: string; rate: number }> = [];
      const calendarForDay: Array<{ roomCode: string; rateplanCode: string; rate: number }> = [];
      for (const m of mappings) {
        const cat = byCat.get(m.pmsCategory.toLowerCase());
        const rule = findRuleForCategory(m.pmsCategory);
        const seasonal = Array.isArray(rule?.seasonalOverrides)
          ? rule.seasonalOverrides.find((ov: any) => ov && ov.startDate <= dt && ov.endDate >= dt)
          : null;
        const ruleRate = seasonal?.price
          ? Number(seasonal.price)
          : rule
          ? Number(weekend ? rule.weekendRate || rule.otaBasePrice : rule.weekdayRate || rule.otaBasePrice)
          : 0;
        const catBase = Number(cat?.basePrice || 0);

        for (const rp of m.ratePlans) {
          // A rate set on the Channel Manager rate calendar for this plan and date comes first.
          const calPlan = planForRatePlanCode(rp.rateplanCode, calendarPlans);
          const calRate = calPlan ? calendarRateOn(hotelAllocs, hotelId, m.pmsCategory, dt, calPlan) : undefined;
          const resolvedRate =
            calRate !== undefined
              ? calRate
              : ruleRate > 0
              ? ruleRate
              : rp.baseRate !== undefined && rp.baseRate > 0
              ? Number(rp.baseRate)
              : catBase > 0
              ? catBase
              : 0;
          // No rate anywhere for this plan: send nothing rather than a made-up price.
          if (!(resolvedRate > 0)) continue;
          const entry = {
            roomCode: m.roomCode,
            rateplanCode: rp.rateplanCode,
            rate: Math.round(resolvedRate * 100) / 100,
          };
          ratesForDay.push(entry);
          if (calRate !== undefined) calendarForDay.push(entry);
        }
      }
      if (calendarForDay.length) calendarDaily.push({ date: dt, payload: calendarForDay });
      return { date: dt, payload: ratesForDay };
    });
    rateUpdates = mergeContiguousDateUpdates(dailyRates).map((u) => ({
      startDate: u.startDate,
      endDate: u.endDate,
      rates: u.payload,
    }));
  }

  // 3. Restriction updates (dynamic mapped roomCodes + per-day stopSell + Tab 3 min/max stay)
  const targetCodes =
    Array.isArray(restrictionRooms) && restrictionRooms.length > 0
      ? restrictionRooms.map((c) => String(c).trim()).filter(Boolean)
      : mappings.map((m) => m.roomCode);

  const dailyRestr = dates.map((dt) => {
    const roomsRestr = targetCodes.map((rc) => {
      const mapping = mappings.find((m) => m.roomCode.toLowerCase() === rc.toLowerCase());
      const cat = mapping ? byCat.get(mapping.pmsCategory.toLowerCase()) : null;
      const dayCell = cat?.daily?.find((d: any) => d.date === dt);
      const rule = mapping ? findRuleForCategory(mapping.pmsCategory) : null;

      const effectiveStopSell =
        restrictions?.stopSell !== undefined ? Boolean(restrictions.stopSell) : Boolean(dayCell?.stopSell || rule?.stopSell);
      const effectiveMinStay = Math.max(
        1,
        Number(restrictions?.minimumStay ?? rule?.minStayNights ?? 1)
      );
      const rawMax = restrictions?.maximumStay !== undefined ? restrictions.maximumStay : rule?.maxStayNights ?? 14;
      const effectiveMaxStay = rawMax !== null && rawMax !== undefined ? Math.max(effectiveMinStay, Number(rawMax)) : null;

      return {
        roomCode: rc,
        restrictions: {
          stopSell: effectiveStopSell,
          minimumStay: effectiveMinStay,
          maximumStay: effectiveMaxStay,
          closeOnArrival: Boolean(restrictions?.closeOnArrival ?? rule?.closedToArrival ?? false),
          closeOnDeparture: Boolean(restrictions?.closeOnDeparture ?? rule?.closedToDeparture ?? false),
          minimumStayArrival: null,
          maximumStayArrival: null,
          exactStayArrival: null,
          minimumAdvanceReservation: null,
          maximumAdvanceReservation: null,
        },
      };
    });
    return { date: dt, payload: roomsRestr };
  });

  const restrictionUpdates = mergeContiguousDateUpdates(dailyRestr).map((u) => ({
    startDate: u.startDate,
    endDate: u.endDate,
    rooms: u.payload,
  }));

  const calendarRateUpdates = mergeContiguousDateUpdates(calendarDaily).map((u) => ({
    startDate: u.startDate,
    endDate: u.endDate,
    rates: u.payload,
  }));
  const fingerprint = JSON.stringify({ inv: inventoryUpdates, restr: restrictionUpdates, cal: calendarRateUpdates });

  return {
    startDate: dates[0] || startDate,
    endDate: dates[dates.length - 1] || endDate,
    mappings,
    inventoryUpdates,
    rateUpdates,
    calendarRateUpdates,
    restrictionUpdates,
    fingerprint,
  };
}

export function resolveAiosellWebhookHotel(params: {
  hotelsList: any[];
  hotelCode: string;
  reqHotelId?: string;
  caller?: { authenticated: boolean; role?: string; hotelId?: string };
  isCallerAuthorizedForHotel?: (caller: any, hotelId: string) => boolean;
}): any | null {
  const { hotelsList, hotelCode, reqHotelId, caller, isCallerAuthorizedForHotel } = params;
  const cleanReqHotelId = String(reqHotelId || "").trim();

  // Explicit hotelId query/body param is honoured ONLY for authenticated PMS admins (e.g. UI Webhook Self-Test)
  if (cleanReqHotelId && caller?.authenticated && isCallerAuthorizedForHotel?.(caller, cleanReqHotelId)) {
    const byId = hotelsList.find((h) => h && h.id === cleanReqHotelId);
    if (byId) return byId;
  }

  const cleanCode = String(hotelCode || "").trim().toLowerCase();
  if (!cleanCode) return null;

  return (
    hotelsList.find(
      (h) =>
        h &&
        (String(h.aiosellConfig?.hotelCode || "").trim().toLowerCase() === cleanCode ||
          String(h.aiosellHotelCode || "").trim().toLowerCase() === cleanCode ||
          String(h.id || "").trim().toLowerCase() === cleanCode)
    ) || null
  );
}

export function verifyAiosellWebhookAuth(params: {
  authHeader: string;
  caller?: { authenticated: boolean; role?: string; hotelId?: string };
  targetHotel?: any | null;
  isCallerAuthorizedForHotel?: (caller: any, hotelId: string) => boolean;
  isProductionMode: boolean;
  envUser?: string;
  envPassword?: string;
}): { ok: boolean; reason?: string } {
  const { authHeader, caller, targetHotel, isCallerAuthorizedForHotel, isProductionMode, envUser, envPassword } = params;

  // 1. Authenticated PMS Admin/Owner running UI self-test for their authorized hotel
  if (caller?.authenticated && targetHotel?.id && isCallerAuthorizedForHotel?.(caller, targetHotel.id)) {
    return { ok: true };
  }

  // 2. Standard HTTP Basic Authentication from Aiosell servers
  const raw = String(authHeader || "").trim();
  if (!raw.toLowerCase().startsWith("basic ")) {
    return { ok: false, reason: "Missing Basic Authentication header" };
  }

  let decoded = "";
  try {
    decoded = Buffer.from(raw.slice(6).trim(), "base64").toString("utf8");
  } catch {
    return { ok: false, reason: "Malformed Basic Authentication header" };
  }

  const colonIdx = decoded.indexOf(":");
  if (colonIdx <= 0) {
    return { ok: false, reason: "Invalid Basic Authentication format" };
  }
  const u = decoded.slice(0, colonIdx);
  const p = decoded.slice(colonIdx + 1);

  const allowedPairs: Array<[string, string]> = [];

  // Per-hotel inbound webhook credentials (highest priority)
  const hCfg = targetHotel?.aiosellConfig;
  if (hCfg?.webhookUsername && hCfg?.webhookPassword) {
    allowedPairs.push([String(hCfg.webhookUsername), String(hCfg.webhookPassword)]);
  }
  if (hCfg?.username && hCfg?.password) {
    allowedPairs.push([String(hCfg.username), String(hCfg.password)]);
  }

  // Global partner credentials from server environment
  if (envPassword) {
    allowedPairs.push([envUser || "aiosell", envPassword]);
  }

  // Non-production sandbox defaults ONLY when not in production mode
  if (!isProductionMode) {
    allowedPairs.push(["sandboxpms", "sandboxpms"]);
  }

  // Constant-time comparison per Aiosell webhook authentication spec
  let matched = false;
  for (const [eu, ep] of allowedPairs) {
    const uOk = constantTimeEqual(u, eu);
    const pOk = constantTimeEqual(p, ep);
    if (uOk && pOk) matched = true;
  }
  if (matched) {
    return { ok: true };
  }
  return { ok: false, reason: "Invalid Basic Authentication credentials" };
}

export function normalizeAiosellChannelSource(rawChannel: string): string {
  const cl = String(rawChannel || "").trim().toLowerCase();
  if (cl === "gommt") return "MakeMyTrip / Goibibo";
  if (cl.includes("makemytrip") || cl === "mmt") return "MakeMyTrip";
  if (cl.includes("goibibo") || cl === "goi") return "Goibibo";
  if (cl.includes("booking")) return "Booking.com";
  if (cl.includes("agoda") || cl === "agd") return "Agoda";
  if (cl.includes("expedia")) return "Expedia";
  if (cl.includes("airbnb")) return "Airbnb";
  if (cl.includes("vrbo")) return "Vrbo";
  if (cl.includes("google")) return "Google Hotels";
  if (cl.includes("hotels.com")) return "Hotels.com";
  if (cl.includes("easemytrip")) return "EaseMyTrip";
  if (cl.includes("akbartravels")) return "Akbar Travels";
  if (cl.includes("travelguru")) return "Travelguru";
  if (cl.includes("yatra")) return "Yatra";
  if (cl.includes("cleartrip")) return "Cleartrip";
  if (cl.includes("direct")) return "Direct";
  return rawChannel ? rawChannel.trim() : "OTA";
}

function bookingRoomNumbers(b: any): string[] {
  if (Array.isArray(b?.roomNumbers) && b.roomNumbers.length > 0) {
    return b.roomNumbers.map((n: any) => String(n).trim()).filter(Boolean);
  }
  return String(b?.roomNumber || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isRoomFreeForDates(params: {
  room: any;
  checkInDate: string;
  checkOutDate: string;
  existingBookings: any[];
  roomBlocks: any[];
  excludeBookingId?: string;
}): boolean {
  const { room, checkInDate, checkOutDate, existingBookings, roomBlocks, excludeBookingId } = params;
  if (!room) return false;
  if (room.status === "Maintenance" || room.status === "Blocked") return false;
  const rmNum = String(room.number || room.roomNumber || "").trim();
  if (!rmNum) return false;

  const hasBlock = roomBlocks.some(
    (blk) =>
      blk &&
      String(blk.roomNumber || "").trim() === rmNum &&
      String(blk.startDate || "") < checkOutDate &&
      String(blk.endDate || "") >= checkInDate
  );
  if (hasBlock) return false;

  const hasOverlap = existingBookings.some((b) => {
    if (!b) return false;
    if (excludeBookingId && (b.id === excludeBookingId || b.otaBookingId === excludeBookingId)) return false;
    if (b.status === "Cancelled" || b.status === "No-Show" || b.isCompleted) return false;
    const nums = bookingRoomNumbers(b);
    if (!nums.includes(rmNum)) return false;
    return String(b.checkInDate || "") < checkOutDate && String(b.checkOutDate || "") > checkInDate;
  });

  return !hasOverlap;
}

export function allocateRoomsForAiosellBooking(params: {
  hotelRooms: any[];
  existingBookings: any[];
  roomBlocks: any[];
  aiosellMappings: AiosellRoomMapping[];
  tab2Mappings: any[];
  requestedRooms: any[];
  checkInDate: string;
  checkOutDate: string;
  excludeBookingId?: string;
  existingRoomNumbers?: string[];
}): {
  roomNumbers: string[];
  roomNumberDisplay: string;
  primaryCategory: string;
  overbookingAlert: boolean;
  allocationNote?: string;
} {
  const {
    hotelRooms,
    existingBookings,
    roomBlocks,
    aiosellMappings,
    tab2Mappings,
    requestedRooms,
    checkInDate,
    checkOutDate,
    excludeBookingId,
    existingRoomNumbers = [],
  } = params;

  const reqList = Array.isArray(requestedRooms) && requestedRooms.length > 0 ? requestedRooms : [{}];

  const resolveTargetCategory = (reqRoom: any): string => {
    const code = String(reqRoom?.roomCode || reqRoom?.roomTypeCode || "").trim().toLowerCase();
    if (!code) return "";
    const byAiosell = aiosellMappings.find((m) => m.roomCode.toLowerCase() === code);
    if (byAiosell?.pmsCategory) return byAiosell.pmsCategory;
    const byTab2 = tab2Mappings.find((m) => String(m?.otaRoomTypeCode || "").trim().toLowerCase() === code);
    if (byTab2?.pmsCategoryName) return String(byTab2.pmsCategoryName).trim();
    const byDirectCat = hotelRooms.find(
      (r) =>
        r &&
        (String(r.category || "").toLowerCase() === code ||
          slugifyAiosellCode(String(r.category || "")) === code ||
          String(r.category || "").toLowerCase().includes(code))
    );
    return byDirectCat?.category ? String(byDirectCat.category) : "";
  };

  // On modify: preserve existing room(s) if they are still free for the new dates
  const preservedRooms: string[] = [];
  if (existingRoomNumbers.length > 0 && existingRoomNumbers.length >= reqList.length) {
    const allStillFree = existingRoomNumbers.every((rn) => {
      const rmObj = hotelRooms.find((r) => String(r?.number || r?.roomNumber || "").trim() === rn);
      return (
        rmObj &&
        isRoomFreeForDates({
          room: rmObj,
          checkInDate,
          checkOutDate,
          existingBookings,
          roomBlocks,
          excludeBookingId,
        })
      );
    });
    if (allStillFree) {
      preservedRooms.push(...existingRoomNumbers);
    }
  }

  if (preservedRooms.length > 0) {
    const firstRm = hotelRooms.find((r) => String(r?.number || r?.roomNumber || "").trim() === preservedRooms[0]);
    const targetCat = resolveTargetCategory(reqList[0]);
    return {
      roomNumbers: preservedRooms,
      roomNumberDisplay: preservedRooms.join(", "),
      primaryCategory: firstRm?.category || targetCat || "Standard",
      overbookingAlert: false,
    };
  }

  const picked = new Set<string>();
  const allocated: string[] = [];
  let primaryCategory = "";
  let overbookingAlert = false;
  const warnings: string[] = [];

  for (const reqRm of reqList) {
    const targetCategory = resolveTargetCategory(reqRm);
    if (!primaryCategory && targetCategory) primaryCategory = targetCategory;

    const candidates = hotelRooms.filter((r) => {
      const rn = String(r?.number || r?.roomNumber || "").trim();
      if (!rn || picked.has(rn)) return false;
      return isRoomFreeForDates({
        room: r,
        checkInDate,
        checkOutDate,
        existingBookings,
        roomBlocks,
        excludeBookingId,
      });
    });

    const exactCatRoom = targetCategory
      ? candidates.find((r) => String(r.category || "").toLowerCase() === targetCategory.toLowerCase())
      : candidates[0];

    if (exactCatRoom) {
      const rn = String(exactCatRoom.number || exactCatRoom.roomNumber).trim();
      picked.add(rn);
      allocated.push(rn);
      if (!primaryCategory) primaryCategory = String(exactCatRoom.category || "Standard");
    } else if (candidates.length > 0) {
      const fallbackRm = candidates[0];
      const rn = String(fallbackRm.number || fallbackRm.roomNumber).trim();
      picked.add(rn);
      allocated.push(rn);
      overbookingAlert = true;
      warnings.push(
        `Category "${targetCategory || reqRm?.roomCode || "requested"}" full — assigned fallback Room ${rn} (${fallbackRm.category || "Other"})`
      );
      if (!primaryCategory) primaryCategory = targetCategory || String(fallbackRm.category || "Standard");
    } else {
      overbookingAlert = true;
      warnings.push(
        `No free room available for ${checkInDate} → ${checkOutDate} (${targetCategory || reqRm?.roomCode || "any category"})`
      );
      if (!primaryCategory) primaryCategory = targetCategory || String(reqRm?.roomCode || "Standard");
    }
  }

  return {
    roomNumbers: allocated,
    roomNumberDisplay: allocated.length > 0 ? allocated.join(", ") : "UNASSIGNED",
    primaryCategory: primaryCategory || "Standard",
    overbookingAlert,
    ...(warnings.length > 0 ? { allocationNote: warnings.join("; ") } : {}),
  };
}
