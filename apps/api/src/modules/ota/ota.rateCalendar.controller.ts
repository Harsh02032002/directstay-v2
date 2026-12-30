// Channel Manager rate calendar: rates by category, meal plan and date, and Stop Sell, for the OTAs.
// Writes only state.otaInventoryAllocations (the per-date OTA rows) and an audit entry; no new storage.
import type { Request, Response } from "express";
import crypto from "crypto";
import { getMongoDatabase, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import {
  RATE_PLANS_ROW_KIND,
  applyRateCalendarUpdate,
  calendarDates,
  isRatePlansRow,
  isYmd,
  normalisePlanCode,
  ratePlansOf,
  type RateCell,
} from "@directstay/shared/ota/rateCalendar";

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const newId = (prefix: string) => `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;

export function createOtaRateCalendarController(legacyCtx: LegacyRouteContext) {
  const { computeHotelInventoryMatrix, isCallerAuthorizedForHotel, resolveCallerIdentity } = legacyCtx;

  const resolveHotel = (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      res.status(401).json({ success: false, error: "Unauthorized session" });
      return null;
    }
    const hotelId = String(req.body?.hotelId || caller.hotelId || "").trim();
    if (!hotelId || hotelId === "SUPERADMIN" || !isCallerAuthorizedForHotel(caller, hotelId)) {
      res.status(403).json({ success: false, error: "You cannot change OTA rates for this hotel." });
      return null;
    }
    return { caller, hotelId };
  };

  const auditEntry = (hotelId: string, caller: any, action: string, details: string, nowIso: string) => ({
    id: newId("AUD-OTA"),
    hotelId,
    timestamp: nowIso,
    dateTime: nowIso,
    action,
    module: "Channel Manager",
    performedBy: caller.username || caller.role || "Staff",
    actorRole: caller.role || "Staff",
    details,
  });

  // Read-only: base rate per category and meal plan set on the rate calendar for one date.
  // Used by the check-in form to pre-fill the room tariff (staff can still change it).
  const getCalendarRatesForDate = async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) return res.status(401).json({ success: false, error: "Unauthorized session" });
    const hotelId = String(req.query.hotelId || req.headers["x-target-hotel-id"] || caller.hotelId || "").trim();
    const date = String(req.query.date || "").trim();
    if (!hotelId || hotelId === "SUPERADMIN" || !isCallerAuthorizedForHotel(caller, hotelId)) {
      return res.status(403).json({ success: false, error: "You cannot read rates for this hotel." });
    }
    if (!isYmd(date)) return res.status(400).json({ success: false, error: "Enter a valid date." });
    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const allocs: any[] = Array.isArray(doc?.data?.otaInventoryAllocations) ? doc!.data.otaInventoryAllocations : [];
      const rates: Record<string, Record<string, number>> = {};
      for (const a of allocs) {
        if (!a || isRatePlansRow(a) || a.hotelId !== hotelId || a.date !== date) continue;
        if ((a.channelId || "ALL") !== "ALL") continue;
        const cat = String(a.pmsCategoryName || "").trim();
        if (!cat) continue;
        for (const [plan, cell] of Object.entries(a.rates || {})) {
          const v = Number((cell as any)?.base);
          if (Number.isFinite(v) && v > 0) (rates[cat] ||= {})[plan] = v;
        }
      }
      return res.json({ success: true, date, rates });
    } catch {
      return res.status(500).json({ success: false, error: "Could not read the rate calendar." });
    }
  };

  const saveRateCalendar = async (req: Request, res: Response) => {
    const who = resolveHotel(req, res);
    if (!who) return;
    const { caller, hotelId } = who;
    const body = req.body || {};

    const categories: string[] = (Array.isArray(body.categories) ? body.categories : [body.category])
      .map((c: unknown) => String(c ?? "").trim())
      .filter(Boolean);
    const from = String(body.startDate || "");
    const to = String(body.endDate || body.startDate || "");
    if (!categories.length) return res.status(400).json({ success: false, error: "Choose a room category." });
    if (!isYmd(from) || !isYmd(to) || to < from) {
      return res.status(400).json({ success: false, error: "Enter a valid From and To date." });
    }
    const weekdays: number[] = Array.isArray(body.weekdays) ? body.weekdays.map((w: unknown) => Number(w)) : [];
    const dates = calendarDates(from, to, weekdays);
    if (!dates.length) return res.status(400).json({ success: false, error: "No date in this range falls on the chosen days." });

    const values: RateCell = {};
    for (const f of ["base", "extraAdult", "extraChild"] as const) {
      const raw = body.values?.[f];
      if (raw === undefined || raw === null || raw === "") continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0 || n > 10_000_000) {
        return res.status(400).json({ success: false, error: "Rates must be numbers of ₹0 or more." });
      }
      values[f] = n;
    }
    if (values.base !== undefined && values.base <= 0) {
      return res.status(400).json({ success: false, error: "Base rate must be above ₹0." });
    }
    const stopSell = typeof body.stopSell === "boolean" ? body.stopSell : undefined;
    const planCode = normalisePlanCode(body.planCode);
    const hasRate = Object.keys(values).length > 0;
    if (!hasRate && stopSell === undefined) {
      return res.status(400).json({ success: false, error: "Tick at least one thing to change." });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const rooms = (Array.isArray(prevData.rooms) ? prevData.rooms : []).filter((r: any) => r && r.hotelId === hotelId);
        const knownCats = new Map<string, string>();
        for (const r of rooms) {
          const c = String(r?.category || "Standard").trim();
          if (c) knownCats.set(c.toLowerCase(), c);
        }
        const cats = categories.map((c) => knownCats.get(c.toLowerCase()));
        if (cats.some((c) => !c)) return { status: 400, body: { success: false, error: "Unknown room category." } };

        const allocs: any[] = Array.isArray(prevData.otaInventoryAllocations) ? prevData.otaInventoryAllocations : [];
        if (hasRate) {
          const plans = ratePlansOf(allocs.filter((a) => a && a.hotelId === hotelId), hotelId);
          if (!planCode || !plans.some((p) => p.code === planCode)) {
            return { status: 400, body: { success: false, error: "Choose a meal plan (EP, CP, MAP, AP …)." } };
          }
        }

        const nowIso = new Date().toISOString();
        const applied = applyRateCalendarUpdate(allocs, {
          hotelId,
          categories: cats as string[],
          dates,
          planCode: hasRate ? planCode : undefined,
          values,
          stopSell,
          nowIso,
          makeId: () => newId("INVALLOC"),
        });
        prevData.otaInventoryAllocations = applied.allocations;

        const parts: string[] = [
          `${(cats as string[]).join(", ")}: ${dates[0] === dates[dates.length - 1] ? dates[0] : `${dates[0]} to ${dates[dates.length - 1]}`} (${dates.length} day${dates.length === 1 ? "" : "s"})`,
        ];
        if (weekdays.length && weekdays.length < 7) parts.push(`only ${weekdays.map((w) => WEEKDAY_NAMES[w]).filter(Boolean).join("/")}`);
        if (hasRate) {
          const v: string[] = [];
          if (values.base !== undefined) v.push(`base ${rupees(values.base)}`);
          if (values.extraAdult !== undefined) v.push(`extra adult ${rupees(values.extraAdult)}`);
          if (values.extraChild !== undefined) v.push(`extra child ${rupees(values.extraChild)}`);
          parts.push(`${planCode} ${v.join(", ")}`);
        }
        if (stopSell !== undefined) parts.push(stopSell ? "Stop Sell on" : "open for sale");
        prevData.auditLogs = [
          auditEntry(hotelId, caller, "OTA Rate Calendar Updated", parts.join(". "), nowIso),
          ...(Array.isArray(prevData.auditLogs) ? prevData.auditLogs : []),
        ];

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaInventoryAllocations", "auditLogs"]));

        const hotelAllocs = applied.allocations.filter((a: any) => a && a.hotelId === hotelId);
        return {
          status: 200,
          body: {
            success: true,
            changedDays: dates.length,
            changedCells: applied.changedCells,
            inventoryAllocations: hotelAllocs,
            inventoryMatrix: computeHotelInventoryMatrix(
              rooms,
              (Array.isArray(prevData.bookings) ? prevData.bookings : []).filter((b: any) => b && b.hotelId === hotelId),
              (Array.isArray(prevData.roomBlocks) ? prevData.roomBlocks : []).filter((b: any) => b && b.hotelId === hotelId),
              hotelAllocs,
              dates[0],
              Math.min(31, dates.length)
            ),
          },
        };
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Could not save the rate calendar." });
    }
  };

  /** Saves the hotel's own plans (the four built-in plans always stay). */
  const saveRatePlans = async (req: Request, res: Response) => {
    const who = resolveHotel(req, res);
    if (!who) return;
    const { caller, hotelId } = who;
    const incoming = Array.isArray(req.body?.plans) ? req.body.plans : null;
    if (!incoming) return res.status(400).json({ success: false, error: "Send the plan list." });
    const builtIn = new Set(["EP", "CP", "MAP", "AP"]);
    const plans: Array<{ code: string; name: string }> = [];
    for (const p of incoming) {
      const code = normalisePlanCode(p?.code);
      const name = String(p?.name || "").trim().slice(0, 60);
      if (!code) return res.status(400).json({ success: false, error: "Every plan needs a short code (like AC)." });
      if (builtIn.has(code) || plans.some((x) => x.code === code)) continue;
      plans.push({ code, name: name || code });
    }
    if (plans.length > 20) return res.status(400).json({ success: false, error: "At most 20 extra plans." });

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const nowIso = new Date().toISOString();
        const allocs: any[] = Array.isArray(prevData.otaInventoryAllocations) ? [...prevData.otaInventoryAllocations] : [];
        const at = allocs.findIndex((a) => isRatePlansRow(a) && a.hotelId === hotelId);
        const before = at >= 0 && Array.isArray(allocs[at].plans) ? allocs[at].plans.map((p: any) => p.code).join(", ") : "";
        const row = {
          ...(at >= 0 ? allocs[at] : { id: `RATEPLANS-${hotelId}`, hotelId, kind: RATE_PLANS_ROW_KIND, channelId: "PLANS" }),
          pmsCategoryName: "",
          date: "",
          allocatedRooms: 0,
          stopSell: false,
          plans,
          updatedAt: nowIso,
        };
        if (at >= 0) allocs[at] = row;
        else allocs.push(row);
        prevData.otaInventoryAllocations = allocs;
        prevData.auditLogs = [
          auditEntry(
            hotelId,
            caller,
            "OTA Rate Plans Updated",
            `Extra plans: ${plans.map((p) => `${p.code} (${p.name})`).join(", ") || "none"}${before ? `. Before: ${before}` : ""}`,
            nowIso
          ),
          ...(Array.isArray(prevData.auditLogs) ? prevData.auditLogs : []),
        ];
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaInventoryAllocations", "auditLogs"]));
        return { success: true, ratePlans: ratePlansOf(allocs.filter((a) => a && a.hotelId === hotelId), hotelId) };
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Could not save the plans." });
    }
  };

  return { saveRateCalendar, saveRatePlans, getCalendarRatesForDate };
}
