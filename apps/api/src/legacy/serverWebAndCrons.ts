import express from "express";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { WEB_ROOT, REPO_ROOT } from "./webRoot";
import { areScheduledEmailsAllowed } from "./sandbox";
import { getTrialExpiryWarningEmail, getSubscriptionExpiredEmail } from "../modules/email/email.service";
import { runScheduledDailySalesEmailTick } from "../jobs/dailySalesEmail.job";
import {
  getMongoDatabase,
  memStateDoc,
  migrateAuditLogsOutOfState,
  migrateCustomGuestsOutOfState,
  migrateMediaOutOfState,
  stateStorageMode,
  warmStateReadPath,
} from "./core";
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export async function registerServerWebAndCrons(
  app: express.Express,
  deps: {
    getEmailProviderConfig: () => any;
    isReservedSafeTestEmail: (email: string) => boolean;
    dispatchEmailNotification: any;
    buildStayOpsDeps: (db: any) => any;
  }
) {
  const { getEmailProviderConfig, isReservedSafeTestEmail, dispatchEmailNotification, buildStayOpsDeps } = deps;

  // =========================================================================
  // DYNAMIC SEO ENDPOINTS: /robots.txt, /sitemap.xml & 301/302 REDIRECTS
  // =========================================================================
  app.get("/robots.txt", async (_req, res) => {
    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const seoSettings = doc?.data?.systemWebsite?.seoSettings;
      const siteUrl = String(seoSettings?.siteUrl || "https://directstay.online").replace(/\/+$/, "");
      const customRobots = String(seoSettings?.robotsTxt || "").trim();
      const body =
        customRobots ||
        [
          "User-agent: *",
          "Allow: /",
          "Allow: /features/",
          "Allow: /pricing/",
          "Allow: /free-trial/",
          "Allow: /blog/",
          "Allow: /about/",
          "Allow: /contact/",
          "Disallow: /api/",
          "Disallow: /superadmin",
          "Disallow: /admin",
          "Disallow: /hotelowner",
          "",
          `Sitemap: ${siteUrl}/sitemap.xml`,
        ].join("\n");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      return res.send(body);
    } catch {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.send("User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://directstay.online/sitemap.xml\n");
    }
  });

  app.get("/sitemap.xml", async (_req, res) => {
    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const rawData = doc?.data || {};
      const seoSettings = rawData?.systemWebsite?.seoSettings || {};
      const siteUrl = String(seoSettings?.siteUrl || "https://directstay.online").replace(/\/+$/, "");
      const today = getTodayIst();
      const nowMs = Date.now();

      const escapeXml = (s: string) =>
        String(s || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&apos;");

      const overrides: Record<string, any> = seoSettings?.pageSeoOverrides || {};
      const builtInRoutes: Array<{ key: string; path: string; changefreq: string; priority: string }> = [
        { key: "home", path: "/", changefreq: "daily", priority: "1.0" },
        { key: "features", path: "/features/", changefreq: "weekly", priority: "0.9" },
        { key: "gallery", path: "/gallery/", changefreq: "weekly", priority: "0.85" },
        { key: "pricing", path: "/pricing/", changefreq: "weekly", priority: "0.95" },
        { key: "free-trial", path: "/free-trial/", changefreq: "weekly", priority: "0.9" },
        { key: "hotel-reservation-software", path: "/hotel-reservation-software/", changefreq: "weekly", priority: "0.85" },
        { key: "hotel-billing-software", path: "/hotel-billing-software/", changefreq: "weekly", priority: "0.85" },
        { key: "blog", path: "/blog/", changefreq: "weekly", priority: "0.85" },
        { key: "about", path: "/about/", changefreq: "monthly", priority: "0.7" },
        { key: "contact", path: "/contact/", changefreq: "monthly", priority: "0.7" },
        { key: "privacy-policy", path: "/privacy-policy/", changefreq: "yearly", priority: "0.5" },
        { key: "terms-and-conditions", path: "/terms-and-conditions/", changefreq: "yearly", priority: "0.5" },
        { key: "refund-policy", path: "/refund-policy/", changefreq: "yearly", priority: "0.5" },
        { key: "data-security", path: "/data-security/", changefreq: "monthly", priority: "0.6" },
      ];

      const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [];
      for (const route of builtInRoutes) {
        const ov = overrides[route.key];
        if (ov?.robotsIndex === "noindex") continue;
        const customLoc = ov?.canonicalUrl?.trim()
          ? ov.canonicalUrl.trim()
          : ov?.customSlug?.trim()
          ? `${siteUrl}/${String(ov.customSlug).replace(/^\/+|\/+$/g, "")}/`
          : `${siteUrl}${route.path}`;
        urls.push({ loc: customLoc, lastmod: today, changefreq: route.changefreq, priority: route.priority });
      }

      const customPages: any[] = Array.isArray(rawData.customPages) ? rawData.customPages : [];
      customPages.forEach((p) => {
        if (!p || !p.slug) return;
        const status = p.status || (p.published ? "published" : "draft");
        const isScheduledLive =
          status === "scheduled" && p.scheduledAt && !Number.isNaN(new Date(p.scheduledAt).getTime()) && new Date(p.scheduledAt).getTime() <= nowMs;
        if (!(status === "published" || isScheduledLive)) return;
        if (p.seo?.robotsIndex === "noindex") return;
        const cleanSlug = String(p.slug).replace(/^\/+|\/+$/g, "");
        if (!cleanSlug) return;
        urls.push({
          loc: `${siteUrl}/page/${cleanSlug}`,
          lastmod: String(p.updatedAt || p.createdAt || today).slice(0, 10),
          changefreq: "weekly",
          priority: "0.8",
        });
      });

      const blogs: any[] = Array.isArray(rawData?.systemWebsite?.blogs) ? rawData.systemWebsite.blogs : [];
      blogs.forEach((b) => {
        if (!b || !b.title) return;
        const status = b.status || (b.published ? "published" : "draft");
        const isScheduledLive =
          status === "scheduled" && b.scheduledAt && !Number.isNaN(new Date(b.scheduledAt).getTime()) && new Date(b.scheduledAt).getTime() <= nowMs;
        if (!(status === "published" || isScheduledLive)) return;
        if (b.seo?.robotsIndex === "noindex") return;
        const slug = String(b.slug || b.id).replace(/^\/+|\/+$/g, "");
        if (!slug) return;
        urls.push({
          loc: `${siteUrl}/blog/${slug}/`,
          lastmod: String(b.updatedAt || b.publishedAt || today).slice(0, 10),
          changefreq: "monthly",
          priority: "0.75",
        });
      });

      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map(
          (u) =>
            `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
        ),
        "</urlset>",
      ].join("\n");

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      return res.send(xml);
    } catch {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      return res.send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
    }
  });

  // SEO redirects must not wait on Mongo. A full state read here held every page,
  // including /admin, until the backup downloaded, which left a blank Loading tab.
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    const p = req.path || "/";
    if (
      p.startsWith("/api/") ||
      p.startsWith("/assets/") ||
      p.startsWith("/src/") ||
      p.startsWith("/@") ||
      p === "/robots.txt" ||
      p === "/sitemap.xml" ||
      /\.(js|css|png|jpg|jpeg|svg|ico|webp|woff2?|map)$/i.test(p)
    ) {
      return next();
    }
    const redirects: any[] = Array.isArray(memStateDoc?.data?.systemWebsite?.seoSettings?.redirects)
      ? memStateDoc.data.systemWebsite.seoSettings.redirects
      : [];
    if (redirects.length === 0) return next();
    const normPath = p.toLowerCase().replace(/\/+$/, "") || "/";
    const match = redirects.find((r) => {
      if (!r || r.isActive === false || !r.fromPath || !r.toPath) return false;
      const fromNorm = String(r.fromPath).trim().toLowerCase().replace(/\/+$/, "") || "/";
      return fromNorm === normPath;
    });
    if (match && String(match.toPath).trim() !== p) {
      const code = Number(match.statusCode) === 302 ? 302 : 301;
      return res.redirect(code, String(match.toPath).trim());
    }
    return next();
  });

  // Mount Vite middleware in dev / dist static serving in production
  const isProd =
    process.env.NODE_ENV === "production" ||
    process.argv.includes("--prod") ||
    process.argv.some((a) => a.endsWith("server.cjs") || a.endsWith("app.js"));

  if (!isProd) {
    const realRoot = fs.realpathSync(WEB_ROOT); // [v2] apps/web (v1: process.cwd())
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      root: realRoot,
      server: {
        middlewareMode: true,
        fs: { allow: [realRoot, REPO_ROOT] }, // [v2] packages/shared lives outside apps/web
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(WEB_ROOT, "dist");
    const assetsPath = path.join(distPath, "assets");
    const _cacheClearedOnce = false;

    const gzipAssetCache = new Map<string, { mime: string; gz: Buffer }>();
    function sendCompressedAsset(req: express.Request, res: express.Response, fullPath: string, cacheHeader: string) {
      res.setHeader("Cache-Control", cacheHeader);
      const mime = fullPath.endsWith(".js")
        ? "application/javascript; charset=utf-8"
        : fullPath.endsWith(".css")
        ? "text/css; charset=utf-8"
        : "";
      if (mime && String(req.headers["accept-encoding"] || "").includes("gzip")) {
        let cached = gzipAssetCache.get(fullPath);
        if (!cached) {
          const raw = fs.readFileSync(fullPath);
          cached = { mime, gz: zlib.gzipSync(raw, { level: 6 }) };
          gzipAssetCache.set(fullPath, cached);
        }
        res.setHeader("Content-Type", cached.mime);
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        return res.send(cached.gz);
      }
      if (mime) res.setHeader("Content-Type", mime);
      return res.sendFile(fullPath);
    }

    // Serve content-hashed Vite JS/CSS bundles fast with gzip + immutable caching.
    // Only fallback for main index-*.js / index-*.css; return 404 for stale lazy chunks so
    // the browser's chunk-error recovery cleanly reloads the fresh bundle instead of hanging in Suspense.
    app.get("/assets/:filename", (req, res) => {
      const requestedFile = path.join(assetsPath, req.params.filename);
      if (fs.existsSync(requestedFile)) {
        return sendCompressedAsset(req, res, requestedFile, "public, max-age=31536000, immutable");
      }
      try {
        const files = fs.existsSync(assetsPath) ? fs.readdirSync(assetsPath) : [];
        if (req.params.filename.startsWith("index-") && req.params.filename.endsWith(".js")) {
          const currentJs = files.find((f) => f.startsWith("index-") && f.endsWith(".js"));
          if (currentJs) {
            return sendCompressedAsset(req, res, path.join(assetsPath, currentJs), "no-store, no-cache, must-revalidate");
          }
        }
        if (req.params.filename.startsWith("index-") && req.params.filename.endsWith(".css")) {
          const currentCss = files.find((f) => f.startsWith("index-") && f.endsWith(".css"));
          if (currentCss) {
            return sendCompressedAsset(req, res, path.join(assetsPath, currentCss), "no-store, no-cache, must-revalidate");
          }
        }
      } catch {}
      res.setHeader("Cache-Control", "no-store");
      return res.status(404).type("text/plain").send("Asset not found (stale build chunk)");
    });

    app.use(
      express.static(distPath, {
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          if (/\.(png|jpe?g|webp|gif|svg|ico|woff2?|avif)$/i.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=86400");
          } else {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
          }
        },
      })
    );
    let cachedDistIndexHtml = "";
    const readSpaIndexHtml = (): string => {
      const candidates = [
        path.join(distPath, "index.html"),
        path.join(WEB_ROOT, "index.html"),
      ];
      for (const candidate of candidates) {
        try {
          if (fs.existsSync(candidate)) {
            const content = fs.readFileSync(candidate, "utf8");
            if (content && content.includes("id=\"root\"")) {
              if (candidate.startsWith(distPath)) cachedDistIndexHtml = content;
              return content;
            }
          }
        } catch {}
      }
      return cachedDistIndexHtml;
    };
    // Warm cached SPA HTML at boot so live `npm run build` wipes of dist/ never cause ENOENT
    readSpaIndexHtml();

    app.get("*", (req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      const html = readSpaIndexHtml();
      if (html) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.send(html);
      }
      res.status(503).setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(
        '<!doctype html><html><head><meta http-equiv="refresh" content="3"><title>Updating DirectStay…</title></head><body style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F7F1E6;color:#6E5011;font-family:sans-serif;">Updating DirectStay… Refreshing shortly.</body></html>'
      );
    });
  }

  // Pre-warm MongoDB Atlas connection & in-memory state cache at boot so first login/load is 0ms DB wait
  getMongoDatabase()
    .then((db) => db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any }))
    .then(() => console.log(`Pre-warmed in-memory PMS state cache from ${stateStorageMode() === "mysql" ? "MySQL" : "MongoDB Atlas"}.`))
    .then(() => {
      // Runs beside the one-time migrations below (which stop at their first error)
      warmStateReadPath().catch((err) => console.warn("State read warm-up skipped:", err?.message || err));
    })
    .then(() => migrateAuditLogsOutOfState())
    .then(() => migrateMediaOutOfState())
    .then(() => migrateCustomGuestsOutOfState())
    .catch((err) => console.warn("Initial pre-warm / migration warning:", err?.message || err));

  // Automated Daily Trial Expiry Warning (#4) & Subscription Expired (#5) Email Checker (Strictly Read-Only, Production Only)
  const runScheduledSubscriptionEmailAlerts = async () => {
    if (!areScheduledEmailsAllowed) return; // test / sandbox server: never mail real hotels automatically
    if (process.env.PMS_LOCAL_READONLY_SANDBOX === "true") return;
    if (process.env.NODE_ENV !== "production" && process.env.ENABLE_AUTO_SUBSCRIPTION_EMAILS !== "true") return;
    if (!getEmailProviderConfig().configured) return;
    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const hotelsList: any[] = Array.isArray(doc?.data?.hotels) ? doc!.data.hotels : [];
      const todayIso = getTodayIst();
      const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();

      for (const h of hotelsList) {
        if (!h || !h.id) continue;
        const email = String(h.emailAddress || h.email || "").trim();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || isReservedSafeTestEmail(email)) continue;
        const endStr = String(h.subscriptionEndDate || "").slice(0, 10);
        if (!endStr) continue;
        const endMs = new Date(`${endStr}T00:00:00Z`).getTime();
        if (!Number.isFinite(endMs)) continue;
        const daysLeft = Math.ceil((endMs - todayMs) / 86_400_000);
        const plan = String(h.subscriptionPlan || "Trial");
        const status = String(h.subscriptionStatus || "Active");

        if (plan === "Trial" && daysLeft >= 0 && daysLeft <= 3) {
          const payload = getTrialExpiryWarningEmail({
            name: String(h.name || "DirectStay Hotel"),
            ownerName: String(h.ownerName || "Hotel Owner"),
            daysRemaining: daysLeft,
            renewalUrl: "https://directstay.online/hotelowner/subscription",
          });
          await dispatchEmailNotification({
            hotelId: h.id,
            eventType: "trial_warning_auto",
            recipientEmail: email,
            subject: payload.subject,
            textBody: payload.text,
            htmlBody: payload.html,
            dedupeKey: `auto-trial-warn:${h.id}:${todayIso}`,
          });
        } else if (daysLeft < 0 || status === "Expired") {
          const payload = getSubscriptionExpiredEmail({
            name: String(h.name || "DirectStay Hotel"),
            ownerName: String(h.ownerName || "Hotel Owner"),
            renewalUrl: "https://directstay.online/hotelowner/subscription",
          });
          await dispatchEmailNotification({
            hotelId: h.id,
            eventType: "subscription_expired_auto",
            recipientEmail: email,
            subject: payload.subject,
            textBody: payload.text,
            htmlBody: payload.html,
            dedupeKey: `auto-sub-expired:${h.id}:${todayIso}`,
          });
        }
      }
    } catch (err: any) {
      console.warn("[Auto Subscription Emails] Check warning:", err?.message || err);
    }
  };
  setTimeout(() => void runScheduledSubscriptionEmailAlerts(), 45_000);
  setInterval(() => void runScheduledSubscriptionEmailAlerts(), 6 * 60 * 60 * 1000);

  // Automatic 1-minute cron scheduler for per-hotel Dynamic Daily Sales Report emails (IST)
  const runScheduledDailySalesReports = async () => {
    if (!areScheduledEmailsAllowed) return; // test / sandbox server: never mail real hotels automatically
    try {
      const db = await getMongoDatabase();
      const stats = await runScheduledDailySalesEmailTick({
        deps: buildStayOpsDeps(db),
        dispatchEmail: dispatchEmailNotification,
      });
      if (stats.sent > 0 || stats.errors > 0) {
        console.log(
          `[Daily Sales Email Cron] checked=${stats.checked} due=${stats.due} sent=${stats.sent} errors=${stats.errors}`
        );
      }
    } catch (err: any) {
      console.warn("[Daily Sales Email Cron] Tick warning:", err?.message || err);
    }
  };
  setTimeout(() => void runScheduledDailySalesReports(), 20_000);
  setInterval(() => void runScheduledDailySalesReports(), 60 * 1000);

}
