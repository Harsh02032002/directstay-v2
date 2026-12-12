// Account & data deletion requests (required by Google Play / App Store for apps with a login).
//
//   POST /api/public/account-deletion-request   — public web form (/delete-account) and the app.
//        If the caller is logged in, the hotel and username come from the session instead of the form.
//   GET  /api/superadmin/account-deletion-requests — SuperAdmin list.
//
// A request never deletes anything by itself: SuperAdmin verifies it with the registered phone or
// e-mail and then removes the hotel or staff login. Every request raises a SuperAdmin bell + push.
import type { Express, Request, Response } from "express";
import { randomBytes } from "node:crypto";
import { getMongoDatabase, memStateDoc } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

const COLLECTION = "account_deletion_requests";
const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

// Small per-IP limit so the public form cannot be used to flood SuperAdmin.
const hits = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60 * 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 5;
}

export function registerAccountDeletionRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot !== "main") return;
  const { resolveCallerIdentity, persistNotificationsBatch } = legacyCtx as any;

  app.post("/api/public/account-deletion-request", async (req: Request, res: Response) => {
    const ip = String(req.ip || req.socket?.remoteAddress || "unknown");
    if (tooMany(ip)) return res.status(429).json({ success: false, error: "Too many requests. Please try again in an hour or e-mail contact@directstay.online." });

    const caller = resolveCallerIdentity?.(req) || {};
    const loggedIn = Boolean(caller.authenticated && caller.hotelId && caller.hotelId !== "SUPERADMIN");
    const hotels: any[] = Array.isArray((memStateDoc as any)?.data?.hotels) ? (memStateDoc as any).data.hotels : [];
    const hotel = loggedIn ? hotels.find((h) => String(h?.id) === String(caller.hotelId)) : null;

    const scope = req.body?.scope === "staff" ? "staff" : "hotel";
    const hotelName = loggedIn ? str(hotel?.name || caller.hotelId, 120) : str(req.body?.hotelName, 120);
    const username = loggedIn ? str(caller.username, 80) : str(req.body?.username, 80);
    const phone = str(req.body?.phone, 20).replace(/[^\d+]/g, "");
    const email = str(req.body?.email, 120).toLowerCase();
    const reason = str(req.body?.reason, 600);

    if (!hotelName) return res.status(400).json({ success: false, error: "Please enter your hotel name." });
    if (!username) return res.status(400).json({ success: false, error: "Please enter your login username." });
    if (!loggedIn && phone.replace(/\D/g, "").length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return res.status(400).json({ success: false, error: "Please enter your registered mobile number or e-mail so we can verify the request." });
    }

    const id = `DEL-${Date.now()}-${randomBytes(3).toString("hex")}`;
    const at = new Date().toISOString();
    const doc = {
      _id: id,
      id,
      scope,
      hotelId: loggedIn ? String(caller.hotelId) : "",
      hotelName,
      username,
      role: loggedIn ? String(caller.role || "") : "",
      phone,
      email,
      reason,
      source: loggedIn ? "app-or-admin (logged in)" : "web form",
      status: "Pending",
      createdAt: at,
    };
    try {
      const db = await getMongoDatabase();
      await db.collection(COLLECTION).insertOne(doc as any);
      const contact = [phone, email].filter(Boolean).join(" · ");
      persistNotificationsBatch?.(db, [
        {
          id: `NTF-DEL-${id}`,
          hotelId: "SUPERADMIN",
          recipientRole: "SuperAdmin",
          title: `Account deletion request: ${hotelName}`,
          message: `${scope === "staff" ? "Staff login" : "Hotel account"} · user ${username}${contact ? ` · ${contact}` : ""}${reason ? ` · "${reason.slice(0, 100)}"` : ""}. Verify and delete within 30 days.`,
          type: "system",
          severity: "warning",
          linkPath: "/superadmin/hotels",
          entityId: id,
          dedupeKey: `SUPERADMIN:account-deletion:${id}`,
        },
      ])?.catch?.(() => {});
      return res.status(201).json({ success: true, requestId: id });
    } catch {
      return res.status(500).json({ success: false, error: "Could not save the request. Please e-mail contact@directstay.online." });
    }
  });

  app.get("/api/superadmin/account-deletion-requests", async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity?.(req) || {};
    if (!caller.authenticated || caller.role !== "SuperAdmin") return res.status(403).json({ success: false, error: "SuperAdmin only." });
    try {
      const db = await getMongoDatabase();
      const list: any[] = await db.collection(COLLECTION).find({}).toArray();
      list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return res.json({ success: true, requests: list.slice(0, 200) });
    } catch {
      return res.status(500).json({ success: false, error: "Could not load requests." });
    }
  });
}
