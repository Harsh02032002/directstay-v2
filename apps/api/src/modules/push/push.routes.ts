// Push notifications (Firebase Cloud Messaging) for /admin, /superadmin and the mobile app.
//
// Every bell notification also goes out as a push to the devices of the people allowed to see it,
// whichever code path created it:
//   * persistNotificationsBatch hands new notifications straight to deliver() (instant), and
//   * a light watcher picks up notifications written straight into the state (OTA, website
//     bookings, check-in), so nothing is missed.
// Without Firebase keys everything works as before and pushes are simply skipped.
import type { Express, NextFunction, Request, Response } from "express";
import { createHash } from "node:crypto";
import { getMongoDatabase, memStateDoc } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { pushStatus, sendPush, webPushConfig } from "./fcm";
import { setNotificationPushHook } from "./pushHook";

const DEVICES = "push_devices";
const PUBLIC_BASE = String(process.env.PUBLIC_APP_URL || "https://directstay.online").replace(/\/+$/, "");
const WATCH_MS = 10_000;
const MAX_AGE_MS = 30 * 60_000;

const deviceId = (token: string) => createHash("sha256").update(token).digest("hex").slice(0, 40);
const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const money = (n: unknown) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

/** "YYYY-MM-DD HH:MM" (UTC, as written by the app) or ISO → epoch ms; NaN when unknown. */
function createdAtMs(n: any): number {
  const raw = String(n?.createdAt || "");
  if (!raw) return NaN;
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw) ? `${raw.replace(" ", "T")}Z` : raw;
  return Date.parse(iso);
}

const stats = { sent: 0, failed: 0, removed: 0, lastError: "", lastSentAt: "" };

export function registerPushRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  const { resolveCallerIdentity, persistNotificationsBatch, loadAllNotificationsFromDb, isNotificationAuthorizedForCaller } = legacyCtx as any;

  // ------------------------------------------------------------------ early: event notifications
  // Adds bell + push notifications for money events after the authoritative billing routes succeed.
  if (slot === "early") {
    const watch: Array<[string, (req: Request, body: any) => any | null]> = [
      [
        "/api/billing/checkout/finalize",
        (req, body) => {
          const c = body?.checkin || body?.booking || {};
          const total = body?.invoice?.totalAmount ?? body?.bill?.grandTotal ?? body?.bill?.total;
          return {
            title: `Guest checked out: Room ${c.roomNumber || "-"}`,
            message: `${c.guestName || "Guest"} checked out${total != null ? ` · Bill ${money(total)}` : ""}. Room is now dirty for housekeeping.`,
            type: "checkout",
            severity: "info",
            linkPath: "/admin/invoice",
            entityId: c.id || req.body?.checkinId || req.body?.bookingId,
          };
        },
      ],
      [
        "/api/payments/record",
        (req, body) => {
          const entries = Array.isArray(req.body?.entries) && req.body.entries.length ? req.body.entries : [req.body || {}];
          const amount = entries.reduce((s: number, e: any) => s + (Number(e?.amount) || 0), 0);
          if (!(amount > 0)) return null;
          const modes = [...new Set(entries.map((e: any) => str(e?.method || e?.paymentMethod || "Cash", 20)))].join(" + ");
          const c = body?.checkin || body?.booking || {};
          return {
            title: `Payment received: ${money(amount)}`,
            message: `${money(amount)} by ${modes}${c.guestName ? ` from ${c.guestName}` : ""}${c.roomNumber ? ` (Room ${c.roomNumber})` : ""}.`,
            type: "payment",
            severity: "success",
            linkPath: "/admin/reports",
            entityId: c.id || req.body?.checkinId || req.body?.bookingId,
          };
        },
      ],
      [
        "/api/payments/refund",
        (req) => ({
          title: `Refund issued: ${money(req.body?.amount)}`,
          message: `A refund of ${money(req.body?.amount)} was recorded${req.body?.reason ? ` (${str(req.body.reason, 80)})` : ""}.`,
          type: "payment",
          severity: "warning",
          linkPath: "/admin/invoice",
        }),
      ],
    ];
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== "POST") return next();
      const hit = watch.find(([path]) => req.path === path);
      if (!hit) return next();
      const originalJson = res.json.bind(res);
      res.json = (body: any) => {
        try {
          if (res.statusCode < 300 && body?.success !== false) {
            const caller = resolveCallerIdentity(req);
            const hotelId = String(req.body?.hotelId || caller?.hotelId || "");
            const n = hotelId && hotelId !== "SUPERADMIN" ? hit[1](req, body) : null;
            if (n) {
              getMongoDatabase()
                .then((db) => persistNotificationsBatch(db, [{ ...n, hotelId, recipientRole: "All", dedupeKey: `${n.type}:${hotelId}:${n.entityId || ""}:${n.title}` }]))
                .catch(() => {});
            }
          }
        } catch {
          /* never break the real response */
        }
        return originalJson(body);
      };
      next();
    });
    return;
  }

  // ------------------------------------------------------------------ delivery
  const pushed = new Set<string>();
  const remember = (id: string) => {
    pushed.add(id);
    if (pushed.size > 5000) for (const old of [...pushed].slice(0, 1000)) pushed.delete(old);
  };

  const linkFor = (n: any, role: string) => {
    const path = String(n.linkPath || (role === "SuperAdmin" ? "/superadmin" : "/admin"));
    return /^https?:\/\//.test(path) ? path : `${PUBLIC_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
  };

  async function deliver(notifs: any[]): Promise<void> {
    const fresh = (notifs || []).filter((n) => n && n.id && !pushed.has(String(n.id)));
    if (!fresh.length) return;
    fresh.forEach((n) => remember(String(n.id)));
    const status = pushStatus();
    if (!status.serverReady || !status.sendingAllowed) return;
    const db = await getMongoDatabase();
    const devices: any[] = await db.collection(DEVICES).find({}).toArray();
    if (!devices.length) return;
    const jobs: Promise<void>[] = [];
    for (const n of fresh) {
      for (const d of devices) {
        if (!isNotificationAuthorizedForCaller(n, d.role, d.hotelId)) continue;
        jobs.push(
          sendPush(d.token, {
            title: String(n.title || "DirectStay"),
            body: String(n.message || ""),
            link: linkFor(n, d.role),
            data: { notificationId: String(n.id), type: String(n.type || "system"), linkPath: String(n.linkPath || ""), hotelId: String(n.hotelId || "") },
          }).then(async (r) => {
            if (r.ok) {
              stats.sent++;
              stats.lastSentAt = new Date().toISOString();
              return;
            }
            stats.failed++;
            stats.lastError = r.error;
            if (r.unregistered) {
              stats.removed++;
              await db.collection(DEVICES).deleteOne({ _id: d._id }).catch(() => {});
            }
          }),
        );
      }
    }
    await Promise.allSettled(jobs);
  }

  setNotificationPushHook((list) => {
    deliver(list).catch((err) => console.warn("[push] deliver failed:", err?.message || err));
  });

  // Watcher for notifications written straight into the state (not through persistNotificationsBatch).
  let seeded = false;
  const sweep = async () => {
    try {
      const db = await getMongoDatabase();
      const all: any[] = (await loadAllNotificationsFromDb(db)) || [];
      if (!seeded) {
        all.forEach((n) => n?.id && remember(String(n.id)));
        seeded = true;
        return;
      }
      const now = Date.now();
      const recent = all.filter((n) => {
        if (!n?.id || pushed.has(String(n.id))) return false;
        const t = createdAtMs(n);
        return Number.isNaN(t) || now - t < MAX_AGE_MS;
      });
      if (recent.length) await deliver(recent.slice(0, 50));
    } catch {
      /* try again next tick */
    }
  };
  if (process.env.NODE_ENV !== "test") {
    const timer = setInterval(sweep, WATCH_MS);
    timer.unref?.();
    setTimeout(sweep, 3_000).unref?.();
  }

  // ------------------------------------------------------------------ routes
  const auth = (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller?.authenticated || !caller.role) {
      res.status(401).json({ success: false, error: "Please sign in again." });
      return null;
    }
    return caller;
  };
  const superAdmin = (req: Request, res: Response) => {
    const caller = auth(req, res);
    if (!caller) return null;
    if (caller.role !== "SuperAdmin") {
      res.status(403).json({ success: false, error: "Only SuperAdmin can do this." });
      return null;
    }
    return caller;
  };

  // Public Firebase web settings (not secret) so the browser can ask for a push token.
  app.get("/api/push/config", (_req, res) => {
    const web = webPushConfig();
    res.json({ success: true, enabled: web.ready && pushStatus().serverReady, firebase: web.firebase, vapidKey: web.vapidKey });
  });

  app.post("/api/push/register", async (req, res) => {
    const caller = auth(req, res);
    if (!caller) return;
    const token = str(req.body?.token, 4096);
    const platform = ["web", "android", "ios"].includes(String(req.body?.platform)) ? String(req.body.platform) : "web";
    if (token.length < 20) return res.status(400).json({ success: false, error: "A valid push token is required." });
    try {
      const db = await getMongoDatabase();
      const _id = deviceId(token);
      const prev: any = await db.collection(DEVICES).findOne({ _id: _id as any });
      const at = new Date().toISOString();
      await db.collection(DEVICES).replaceOne(
        { _id: _id as any },
        {
          _id,
          token,
          platform,
          role: caller.role,
          hotelId: String(caller.hotelId || ""),
          username: str(caller.username, 80),
          userAgent: str(req.headers["user-agent"], 160),
          createdAt: prev?.createdAt || at,
          lastSeenAt: at,
        } as any,
        { upsert: true },
      );
      res.json({ success: true });
    } catch {
      res.status(500).json({ success: false, error: "Could not save this device." });
    }
  });

  app.post("/api/push/unregister", async (req, res) => {
    const token = str(req.body?.token, 4096);
    if (!token) return res.json({ success: true });
    try {
      const db = await getMongoDatabase();
      await db.collection(DEVICES).deleteOne({ _id: deviceId(token) as any });
    } catch {
      /* ignore */
    }
    res.json({ success: true });
  });

  app.get("/api/superadmin/push/status", async (req, res) => {
    if (!superAdmin(req, res)) return;
    try {
      const db = await getMongoDatabase();
      const devices: any[] = await db.collection(DEVICES).find({}).toArray();
      const byPlatform: Record<string, number> = { web: 0, android: 0, ios: 0 };
      const hotels = new Set<string>();
      for (const d of devices) {
        byPlatform[d.platform] = (byPlatform[d.platform] || 0) + 1;
        if (d.hotelId && d.hotelId !== "SUPERADMIN") hotels.add(d.hotelId);
      }
      res.json({ success: true, status: pushStatus(), devices: devices.length, byPlatform, hotelsWithDevices: hotels.size, stats });
    } catch {
      res.status(500).json({ success: false, error: "Could not read push status." });
    }
  });

  // Announcement from DirectStay to every hotel (or one hotel): bell + push.
  app.post("/api/superadmin/push/broadcast", async (req, res) => {
    const caller = superAdmin(req, res);
    if (!caller) return;
    const title = str(req.body?.title, 120);
    const message = str(req.body?.message, 400);
    if (!title || !message) return res.status(400).json({ success: false, error: "Title and message are required." });
    const target = str(req.body?.hotelId, 80) || "all";
    const linkPath = str(req.body?.linkPath, 200) || "/admin";
    try {
      const db = await getMongoDatabase();
      const hotelIds: string[] =
        target === "all"
          ? ((memStateDoc?.data?.hotels as any[]) || []).filter((h) => h?.id && String(h.status || "Approved") !== "Rejected").map((h) => String(h.id))
          : [target];
      const stamp = Date.now();
      const notifs = hotelIds.map((hotelId) => ({
        id: `NTF-ANN-${stamp}-${hotelId}`,
        hotelId,
        recipientRole: "All",
        title,
        message,
        type: "system",
        severity: str(req.body?.severity, 10) || "info",
        linkPath,
        dedupeKey: `announcement:${stamp}:${hotelId}`,
      }));
      const saved = notifs.length ? await persistNotificationsBatch(db, notifs) : [];
      res.json({ success: true, hotels: saved.length, pushReady: pushStatus().serverReady });
    } catch {
      res.status(500).json({ success: false, error: "Could not send the announcement." });
    }
  });

  // Sends a test push to the SuperAdmin's own registered devices.
  app.post("/api/superadmin/push/test", async (req, res) => {
    const caller = superAdmin(req, res);
    if (!caller) return;
    const status = pushStatus();
    if (!status.serverReady) return res.status(409).json({ success: false, error: "Firebase key is not added on the server yet (FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON)." });
    try {
      const db = await getMongoDatabase();
      const mine: any[] = (await db.collection(DEVICES).find({}).toArray()).filter((d: any) => d.role === "SuperAdmin");
      if (!mine.length) return res.status(409).json({ success: false, error: "No SuperAdmin device is registered yet. Allow notifications in this browser first." });
      const results = await Promise.all(mine.map((d) => sendPush(d.token, { title: "DirectStay test notification", body: "Push notifications are working.", link: `${PUBLIC_BASE}/superadmin` })));
      // Drop browsers/phones that Firebase says are no longer registered.
      let removed = 0;
      for (let i = 0; i < mine.length; i++) {
        if (results[i]?.unregistered) {
          removed++;
          await db.collection(DEVICES).deleteOne({ _id: mine[i]._id }).catch(() => {});
        }
      }
      const ok = results.filter((r) => r.ok).length;
      res.json({ success: ok > 0, sent: ok, failed: results.length - ok, removed, error: results.find((r) => !r.ok)?.error });
    } catch {
      res.status(500).json({ success: false, error: "Could not send the test." });
    }
  });
}
