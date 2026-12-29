// DirectStay subscription coupons: SuperAdmin creates / edits / turns off codes; the public registration form asks
// for a price quote with a code. Coupons live in the state key `platformCoupons`, which only the server writes
// (a /api/db/sync never changes it) and which hotel logins never receive.
import type { Express } from "express";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { commitAuthoritativeStateMutation } from "../../db/statePersistence";
import { getTodayIst } from "@directstay/shared/dates/reportingDates";
import {
  normalizeCouponCode,
  quotePlanWithCoupon,
  sanitizePlatformCouponInput,
  type PlatformCoupon,
} from "@directstay/shared/billing/platformCoupons";

export const PLATFORM_COUPONS_KEY = "platformCoupons";

export async function readPlatformCoupons(): Promise<PlatformCoupon[]> {
  const db = await getMongoDatabase();
  const doc: any = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
  const list = doc?.data?.[PLATFORM_COUPONS_KEY];
  return Array.isArray(list) ? list.filter((c: any) => c && c.id && c.code) : [];
}

type Mutator = (list: PlatformCoupon[], nowIso: string) => { list: PlatformCoupon[]; result: any; error?: string; status?: number };

export async function mutatePlatformCoupons(legacyCtx: LegacyRouteContext, fn: Mutator) {
  const db = await getMongoDatabase();
  const deps = legacyCtx.buildStayOpsDeps(db);
  const out = await commitAuthoritativeStateMutation<{ status: number; body: any }>({
    db: deps.db,
    rawDb: deps.rawDb,
    mongoClient: deps.mongoClient,
    isSandbox: deps.isSandbox,
    withLock: deps.withLock,
    changedKeys: new Set([PLATFORM_COUPONS_KEY]),
    syncMemState: deps.syncMemState,
    syncDomains: deps.syncDomains,
    mutate: async (state, ctx) => {
      const before: PlatformCoupon[] = Array.isArray(state[PLATFORM_COUPONS_KEY]) ? state[PLATFORM_COUPONS_KEY] : [];
      const r = fn(before.slice(), ctx.nowIso);
      if (r.error) return { abortPersist: true, result: { status: r.status || 400, body: { success: false, error: r.error } } };
      state[PLATFORM_COUPONS_KEY] = r.list;
      return { nextState: state, result: { status: 200, body: { success: true, ...r.result } } };
    },
  });
  return out.result;
}

export function registerCouponRoutes(app: Express, legacyCtx: LegacyRouteContext): void {
  const { resolveCallerIdentity } = legacyCtx;

  const requireSuperAdmin = (req: any, res: any) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      res.status(401).json({ success: false, error: "Unauthorized: Authentication required." });
      return null;
    }
    if (caller.role !== "SuperAdmin") {
      res.status(403).json({ success: false, error: "Only SuperAdmin can manage coupons." });
      return null;
    }
    return caller;
  };

  app.get("/api/superadmin/coupons", async (req, res) => {
    if (!requireSuperAdmin(req, res)) return;
    try {
      return res.json({ success: true, coupons: await readPlatformCoupons() });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: "Could not load coupons." });
    }
  });

  // Create (no id) or update (with id).
  app.post("/api/superadmin/coupons", async (req, res) => {
    const caller = requireSuperAdmin(req, res);
    if (!caller) return;
    const body = req.body || {};
    const editingId = typeof body.id === "string" && body.id ? body.id : undefined;
    try {
      const out = await mutatePlatformCoupons(legacyCtx, (list, nowIso) => {
        const clean = sanitizePlatformCouponInput(body, list, editingId);
        if (clean.ok === false) return { list, result: {}, error: clean.error };
        if (editingId) {
          const i = list.findIndex((c) => c.id === editingId);
          if (i < 0) return { list, result: {}, error: "Coupon not found.", status: 404 };
          const next = { ...list[i], ...clean.coupon, updatedAt: nowIso };
          list[i] = next;
          return { list, result: { coupon: next } };
        }
        const coupon: PlatformCoupon = {
          id: `CPN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          ...clean.coupon,
          usedCount: 0,
          createdAt: nowIso,
          createdBy: String(caller.username || "SuperAdmin"),
        };
        return { list: [coupon, ...list], result: { coupon } };
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: "Could not save the coupon." });
    }
  });

  app.delete("/api/superadmin/coupons/:id", async (req, res) => {
    if (!requireSuperAdmin(req, res)) return;
    const id = String(req.params.id || "");
    try {
      const out = await mutatePlatformCoupons(legacyCtx, (list) => {
        if (!list.some((c) => c.id === id)) return { list, result: {}, error: "Coupon not found.", status: 404 };
        return { list: list.filter((c) => c.id !== id), result: { deletedId: id } };
      });
      return res.status(out.status).json(out.body);
    } catch {
      return res.status(500).json({ success: false, error: "Could not delete the coupon." });
    }
  });

  // Public: price of a plan with a coupon code (registration form). Shows nothing about other coupons.
  app.post("/api/public/coupons/quote", async (req, res) => {
    const { code, plan, baseAmount } = req.body || {};
    const base = Number(baseAmount);
    if (!normalizeCouponCode(code)) return res.status(400).json({ success: false, error: "Enter a coupon code." });
    if (!Number.isFinite(base) || base <= 0 || base > 10_00_000) {
      return res.status(400).json({ success: false, error: "Coupons work on paid plans only." });
    }
    try {
      const quote = quotePlanWithCoupon({
        coupons: await readPlatformCoupons(),
        code,
        plan: String(plan || ""),
        baseAmount: base,
        todayYmd: getTodayIst(),
      });
      if (!quote.ok) return res.status(400).json({ success: false, error: quote.error });
      return res.json({ success: true, quote });
    } catch {
      return res.status(500).json({ success: false, error: "Could not check the coupon right now." });
    }
  });
}
