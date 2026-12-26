// Search engines and AI crawlers on the DirectStay public website (directstay.online):
//  - public pages get their SEO head and a readable copy of the page in the HTML (no JavaScript needed),
//  - /llms.txt, the IndexNow key file, and IndexNow submissions (manual from SuperAdmin + automatic).
// Only SuperAdmin website settings are read; hotel data is never part of these responses.
import type { Express, NextFunction, Request, Response } from "express";
import {
  buildLlmsTxt,
  buildPublicSiteData,
  buildSitemapEntries,
  injectPublicSeo,
  isCanonicalHost,
  isMissingBlogPostPath,
  plansSummaryText,
  resolvePublicRoute,
  resolveRouteMeta,
  type PublicSiteData,
} from "@directstay/shared/seo/publicSite";
import { getTodayIst } from "@directstay/shared/dates/reportingDates";
import { getMongoDatabase, memStateDoc } from "../../legacy/core";
import { isProductionMode } from "../../legacy/sandbox";
import type { LegacyRouteContext } from "../../legacy/routeContext";

const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

/** Website settings from the in-memory state (never waits on the database). */
export function currentPublicSiteData(): PublicSiteData {
  const data: any = memStateDoc?.data || {};
  return buildPublicSiteData({ systemWebsite: data.systemWebsite, packages: data.packages });
}

export async function loadPublicSiteData(): Promise<PublicSiteData> {
  if (memStateDoc?.data) return currentPublicSiteData();
  const db = await getMongoDatabase();
  const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
  const raw: any = doc?.data || {};
  return buildPublicSiteData({ systemWebsite: raw.systemWebsite, packages: raw.packages });
}

/**
 * Serves public pages (/, /pricing/, landing pages, blog posts…) with SEO head tags and readable content.
 * Any other path, or any error, falls through to the normal static/SPA handling.
 */
export function createPublicSeoHtmlMiddleware(readTemplate: () => string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const p = req.path || "/";
    if (p.startsWith("/api/") || p.startsWith("/assets/") || /\.[a-z0-9]{1,8}$/i.test(p)) return next();
    try {
      const data = currentPublicSiteData();
      const route = resolvePublicRoute(p, data);
      if (!route) {
        // A blog post that does not exist (deleted, renamed or mistyped): answer 404 so search engines drop it,
        // instead of a copy of the home page. The app shell still loads for visitors.
        if (!memStateDoc?.data || !isMissingBlogPostPath(p, (memStateDoc.data as any).systemWebsite?.blogs)) return next();
        const shell = readTemplate();
        if (!shell || !shell.includes('<div id="root"></div>')) return next();
        res.status(404);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
        res.setHeader("X-Robots-Tag", "noindex");
        return res.send(shell.replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex, follow" />'));
      }
      const template = readTemplate();
      if (!template || !template.includes('<div id="root"></div>')) return next();
      let html = injectPublicSeo(template, route, data);
      if (!isCanonicalHost(String(req.headers.host || ""), data.siteUrl)) {
        html = html.replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex, follow" />');
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      return res.send(html);
    } catch (err: any) {
      console.warn(`[seo] public page render failed, serving the app shell: ${err?.message || err}`);
      return next();
    }
  };
}

// ---------------------------------------------------------------------------------------------------------
// IndexNow
// ---------------------------------------------------------------------------------------------------------

export interface IndexNowResult {
  submitted: boolean;
  status?: number;
  count: number;
  reason?: string;
}

export async function submitIndexNow(data: PublicSiteData, urls: string[]): Promise<IndexNowResult> {
  const key = data.seo.indexNowKey;
  if (!key) return { submitted: false, count: 0, reason: "IndexNow key is not set in SuperAdmin SEO settings." };
  if (!isProductionMode) return { submitted: false, count: urls.length, reason: "Not sent: the server is not in production mode." };
  const host = new URL(data.siteUrl).host;
  const list = urls.filter((u) => {
    try {
      return new URL(u).host === host;
    } catch {
      return false;
    }
  });
  if (list.length === 0) return { submitted: false, count: 0, reason: "No URLs to submit." };
  const response = await fetch(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, keyLocation: `${data.siteUrl}/${key}.txt`, urlList: list.slice(0, 10_000) }),
    signal: AbortSignal.timeout(15_000),
  });
  return { submitted: response.status === 200 || response.status === 202, status: response.status, count: list.length };
}

/** What a page says, so an unchanged page is not submitted again. */
function pageFingerprints(data: PublicSiteData): Map<string, string> {
  const out = new Map<string, string>();
  const plans = plansSummaryText(data.plans, data.siteUrl);
  for (const entry of buildSitemapEntries(data, getTodayIst())) {
    const route = resolvePublicRoute(new URL(entry.loc).pathname, data);
    const meta = route ? resolveRouteMeta(route, data) : null;
    const dynamic = route && (route.key === "home" || route.key === "pricing" || route.key === "affordable-hotel-management-software") ? plans : "";
    const blog = route?.blog ? `${route.blog.updatedAt}|${route.blog.content.length}` : "";
    out.set(entry.loc, [meta?.title, meta?.description, dynamic, blog].join("|"));
  }
  return out;
}

let lastSubmitted: Map<string, string> | null = null;
let autoTimer: NodeJS.Timeout | null = null;

/** Submits new or changed public pages to IndexNow (production only, when a key is configured). */
export async function runIndexNowAutoSubmit(): Promise<IndexNowResult | null> {
  const data = currentPublicSiteData();
  if (!data.seo.indexNowKey || !isProductionMode || !memStateDoc?.data) return null;
  const now = pageFingerprints(data);
  const changed = [...now.entries()].filter(([loc, fp]) => lastSubmitted?.get(loc) !== fp).map(([loc]) => loc);
  if (changed.length === 0) return { submitted: false, count: 0, reason: "No changes." };
  const result = await submitIndexNow(data, changed);
  if (result.submitted) lastSubmitted = now;
  console.log(`[seo] IndexNow: ${result.submitted ? "submitted" : "not submitted"} ${result.count} URL(s)${result.status ? ` (HTTP ${result.status})` : ""}`);
  return result;
}

export function startIndexNowAutoSubmit(): void {
  if (autoTimer || !isProductionMode) return;
  const tick = () => {
    runIndexNowAutoSubmit().catch((err) => console.warn(`[seo] IndexNow submit failed: ${err?.message || err}`));
  };
  setTimeout(tick, 10 * 60_000).unref?.();
  autoTimer = setInterval(tick, 6 * 60 * 60_000);
  autoTimer.unref?.();
}

// ---------------------------------------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------------------------------------

export function registerSeoRoutes(app: Express, legacyCtx: LegacyRouteContext): void {
  const { resolveCallerIdentity } = legacyCtx;

  app.get("/llms.txt", async (_req, res) => {
    try {
      const body = buildLlmsTxt(await loadPublicSiteData());
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(body);
    } catch {
      return res.status(503).type("text/plain").send("Temporarily unavailable\n");
    }
  });

  // IndexNow key file: https://directstay.online/<key>.txt must contain the key.
  app.get(/^\/([A-Za-z0-9-]{8,128})\.txt$/, async (req, res, next) => {
    try {
      const key = (await loadPublicSiteData()).seo.indexNowKey;
      const requested = String((req.params as any)[0] || "");
      if (!key || requested !== key) return next();
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.send(key);
    } catch {
      return next();
    }
  });

  app.post("/api/superadmin/seo/indexnow", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || caller.role !== "SuperAdmin") {
      return res.status(403).json({ success: false, error: "Only SuperAdmin can submit pages to IndexNow." });
    }
    try {
      const data = await loadPublicSiteData();
      const urls = buildSitemapEntries(data, getTodayIst()).map((e) => e.loc);
      const result = await submitIndexNow(data, urls);
      if (result.submitted) lastSubmitted = pageFingerprints(data);
      return res.json({ success: true, ...result, urls: result.submitted ? undefined : urls.slice(0, 200) });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: `IndexNow request failed: ${err?.message || "network error"}` });
    }
  });

  startIndexNowAutoSubmit();
}
