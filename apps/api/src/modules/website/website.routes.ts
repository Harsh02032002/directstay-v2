// Hotel website builder routes: admin builder API, SuperAdmin controls, public site serving and direct booking.
import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import { getMongoDatabase } from '../../legacy/core';
import type { LegacyRouteContext } from '../../legacy/routeContext';
import { offloadAndPersist } from '../media/media.repository';
import {
  collectImageUrls,
  escapeHtml,
  normalizeWebsiteContent,
  TEMPLATE_IDS,
  validateCustomDomain,
  validateSiteSlug,
  type TemplateId,
  type WebsiteContent,
} from '@directstay/shared/website/model';
import { applyTemplateTheme, buildTemplateContent, WEBSITE_TEMPLATES } from '@directstay/shared/website/templates';
import { renderRobots, renderSitemap, renderWebsitePath, type RenderContext } from '@directstay/shared/website/render';
import {
  addRevision,
  bookingViewFor,
  builderAllowed,
  cancelWebsiteBooking,
  dnsTargets,
  executeWebsiteBooking,
  findHotel,
  getPlatform,
  getRevision,
  getSite,
  hotelBasics,
  hotelIdForSlug,
  invalidateHostMap,
  isKnownSiteHost,
  customDomainsEnabled,
  listRevisions,
  liveStatus,
  nowIso,
  PLATFORM,
  publicOrigin,
  quoteAvailability,
  readState,
  rootDomain,
  roomCategoriesFor,
  saveSite,
  siteForHost,
  SITES,
  storageLimitBytes,
  storageUsedBytes,
  todayIst,
  validateBookingInput,
  verifyDomainDns,
  type SiteDoc,
  type SiteDomain,
} from './website.service';

const EDITOR_ROLES = new Set(['Admin', 'Owner']);
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const MAX_DOMAINS = 5;

const SUSPEND_TEXT: Record<string, string> = {
  suspended: 'This website is temporarily unavailable. Please contact the hotel directly.',
  package: 'This website is currently unavailable. Please contact the hotel directly.',
  subscription: 'This website is temporarily unavailable. Please contact the hotel directly.',
};

// ------------------------------------------------------------------ tiny in-memory rate limiter (per IP + bucket)
const hits = new Map<string, number[]>();
function rateLimited(req: Request, bucket: string, max: number, windowMs: number): boolean {
  const ip = String(req.ip || req.socket.remoteAddress || 'x');
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 20_000) hits.clear();
  return arr.length > max;
}

function isMainHost(host: string): boolean {
  const h = host.toLowerCase().replace(/:\d+$/, '');
  const root = rootDomain();
  let appHost = '';
  try {
    appHost = new URL(publicOrigin()).hostname.toLowerCase();
  } catch {
    appHost = root;
  }
  return !h || h === root || h === `www.${root}` || h === appHost || h === 'localhost' || /^[\d.]+$/.test(h) || h.startsWith('[') || h.endsWith('.local');
}

const subdomainsOn = () => String(process.env.WEBSITE_SUBDOMAINS || '').trim() === '1';

/** The one URL search engines should index for this site (avoids duplicates across subdomain / custom domain). */
function canonicalBaseFor(site: SiteDoc): string {
  const primary = customDomainsEnabled() ? (site.domains || []).find((d) => d.status === 'verified' && d.isPrimary) : null;
  if (primary) return `https://${primary.host}`;
  if (subdomainsOn()) return `https://${site.slug}.${rootDomain()}`;
  return `${publicOrigin()}/site/${site.slug}`;
}

function newDomainToken() {
  return `ds-verify-${crypto.randomBytes(12).toString('hex')}`;
}

export function registerWebsiteRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: 'main') {
  if (slot !== 'main') return;
  const { resolveCallerIdentity, buildStayOpsDeps, dispatchEmailNotification, persistNotificationsBatch } = legacyCtx as any;

  const auth = (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller?.authenticated) {
      res.status(401).json({ success: false, error: 'Please sign in again.' });
      return null;
    }
    return caller;
  };
  const editor = (req: Request, res: Response) => {
    const caller = auth(req, res);
    if (!caller) return null;
    if (caller.role === 'SuperAdmin' || !caller.hotelId || caller.hotelId === 'SUPERADMIN') {
      res.status(400).json({ success: false, error: 'Open the website builder from a hotel login.' });
      return null;
    }
    if (!EDITOR_ROLES.has(String(caller.role))) {
      res.status(403).json({ success: false, error: 'Only the hotel Admin / Owner can edit the website.' });
      return null;
    }
    return caller;
  };
  const superAdmin = (req: Request, res: Response) => {
    const caller = auth(req, res);
    if (!caller) return null;
    if (caller.role !== 'SuperAdmin') {
      res.status(403).json({ success: false, error: 'Only SuperAdmin can do this.' });
      return null;
    }
    return caller;
  };
  const fail = (res: Response, err: any, msg = 'Something went wrong. Please try again.') => {
    console.warn('[website]', err?.message || err);
    return res.status(500).json({ success: false, error: msg });
  };

  /** Loads the caller's site and checks the builder is allowed for the hotel. */
  async function loadEditable(req: Request, res: Response, opts: { requireSite?: boolean } = {}) {
    const caller = editor(req, res);
    if (!caller) return null;
    const db = await getMongoDatabase();
    const hotelId = String(caller.hotelId);
    const state = await readState(db, 0);
    const hotel = findHotel(state, hotelId);
    const site = await getSite(db, hotelId);
    if (!builderAllowed(site, state, hotel)) {
      res.status(403).json({ success: false, error: 'Website builder is not included in your package. Please contact DirectStay to upgrade.' });
      return null;
    }
    if (opts.requireSite && !site) {
      res.status(404).json({ success: false, error: 'Create your website first.' });
      return null;
    }
    return { caller, db, hotelId, state, hotel, site: site as SiteDoc };
  }

  function siteUrls(site: SiteDoc) {
    return {
      path: `${publicOrigin()}/site/${site.slug}`,
      subdomain: `https://${site.slug}.${rootDomain()}`,
      subdomainEnabled: subdomainsOn(),
      canonical: canonicalBaseFor(site),
    };
  }

  function siteForClient(site: SiteDoc, state: any, hotel: any, platformDefaultMb: number) {
    const st = liveStatus(site, state, hotel);
    return {
      hotelId: site.hotelId,
      slug: site.slug,
      templateId: site.templateId,
      draft: site.draft,
      version: site.version,
      published: Boolean(site.published),
      publishedAt: site.publishedAt,
      publishedVersion: site.publishedVersion,
      hasUnpublishedChanges: site.published ? site.publishedVersion !== site.version : true,
      status: site.status,
      suspendedReason: site.suspendedReason,
      live: st.live,
      liveReason: st.reason,
      media: site.media || [],
      storageUsedBytes: storageUsedBytes(site),
      storageLimitBytes: (Number(site.storageLimitMb) > 0 ? Number(site.storageLimitMb) : platformDefaultMb) * 1024 * 1024,
      domains: (site.domains || []).map((d) => ({ ...d })),
      urls: siteUrls(site),
      updatedAt: site.updatedAt,
    };
  }

  // ================================================================== ADMIN BUILDER API

  app.get('/api/website', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res);
      if (!ctx) return;
      const platform = await getPlatform(ctx.db);
      const templates = WEBSITE_TEMPLATES.filter((t) => !platform.disabledTemplates.includes(t.id)).map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        bestFor: (t as any).bestFor || '',
        heroImage: t.heroImage,
        theme: t.theme,
      }));
      return res.json({
        success: true,
        site: ctx.site ? siteForClient(ctx.site, ctx.state, ctx.hotel, platform.defaultStorageMb) : null,
        templates,
        rooms: roomCategoriesFor(ctx.state, ctx.hotelId),
        hotel: hotelBasics(ctx.hotel),
        suggestedSlug: validateSiteSlug(String(ctx.hotel?.name || '')).slug || '',
        dns: { ...dnsTargets(), rootDomain: rootDomain(), customDomainsEnabled: customDomainsEnabled() },
        today: todayIst(),
      });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.get('/api/website/slug-available', async (req, res) => {
    try {
      const caller = editor(req, res);
      if (!caller) return;
      const v = validateSiteSlug(req.query.slug);
      if (v.error) return res.json({ success: true, available: false, error: v.error });
      const db = await getMongoDatabase();
      const owner = await hotelIdForSlug(db, v.slug!);
      return res.json({ success: true, slug: v.slug, available: !owner || owner === String(caller.hotelId) });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/website/create', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res);
      if (!ctx) return;
      if (ctx.site) return res.status(409).json({ success: false, error: 'Your website already exists.' });
      const templateId = String(req.body?.templateId || '') as TemplateId;
      if (!(TEMPLATE_IDS as readonly string[]).includes(templateId)) return res.status(400).json({ success: false, error: 'Please choose a template.' });
      const platform = await getPlatform(ctx.db);
      if (platform.disabledTemplates.includes(templateId)) return res.status(400).json({ success: false, error: 'This template is not available.' });
      const v = validateSiteSlug(req.body?.slug || ctx.hotel?.name || '');
      if (v.error) return res.status(400).json({ success: false, error: v.error });
      invalidateHostMap();
      const owner = await hotelIdForSlug(ctx.db, v.slug!);
      if (owner && owner !== ctx.hotelId) return res.status(409).json({ success: false, error: 'This web address is already taken. Please try another.' });
      const at = nowIso();
      const site: SiteDoc = {
        _id: ctx.hotelId,
        hotelId: ctx.hotelId,
        slug: v.slug!,
        templateId,
        draft: buildTemplateContent(templateId, hotelBasics(ctx.hotel)),
        published: null,
        publishedAt: '',
        publishedVersion: 0,
        version: 1,
        status: 'active',
        suspendedReason: '',
        builderEnabled: null,
        storageLimitMb: null,
        media: [],
        domains: [],
        createdAt: at,
        updatedAt: at,
      };
      await saveSite(ctx.db, site);
      await addRevision(ctx.db, site, 'save', String(ctx.caller.username || 'Admin'));
      return res.json({ success: true, site: siteForClient(site, ctx.state, ctx.hotel, platform.defaultStorageMb) });
    } catch (err) {
      return fail(res, err);
    }
  });

  /** Keeps only image URLs the hotel owns (its uploads, room photos, template stock https images). */
  function checkImages(content: WebsiteContent, site: SiteDoc): string | null {
    const owned = new Set((site.media || []).map((m) => m.url));
    for (const url of collectImageUrls(content)) {
      if (url.startsWith('/api/media/') && !owned.has(url)) {
        // room photos uploaded in the PMS are also /api/media URLs; allow any well-formed media hash
        if (!/^\/api\/media\/[a-f0-9]{40}$/i.test(url)) return 'An image link is not valid. Please re-upload it.';
      }
    }
    return null;
  }

  app.put('/api/website/draft', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const site = ctx.site;
      const expected = Number(req.body?.version);
      if (Number.isFinite(expected) && expected > 0 && expected !== site.version) {
        return res.status(409).json({ success: false, error: 'This website was changed in another window. Reload to get the latest version.', version: site.version });
      }
      const raw = req.body?.content;
      if (!raw || typeof raw !== 'object') return res.status(400).json({ success: false, error: 'Nothing to save.' });
      if (JSON.stringify(raw).length > 4_000_000) return res.status(413).json({ success: false, error: 'The website is too large. Remove some pages, posts or images.' });
      const content = normalizeWebsiteContent(raw);
      const imgErr = checkImages(content, site);
      if (imgErr) return res.status(400).json({ success: false, error: imgErr });
      site.draft = content;
      site.version += 1;
      await saveSite(ctx.db, site);
      if (req.body?.checkpoint) await addRevision(ctx.db, site, 'save', String(ctx.caller.username || 'Admin'));
      return res.json({ success: true, version: site.version, draft: site.draft, updatedAt: site.updatedAt });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/website/publish', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const site = ctx.site;
      if (site.status === 'suspended') return res.status(403).json({ success: false, error: 'Your website is suspended by DirectStay. Please contact support.' });
      site.published = normalizeWebsiteContent(site.draft);
      site.publishedAt = nowIso();
      site.publishedVersion = site.version;
      await saveSite(ctx.db, site);
      await addRevision(ctx.db, site, 'publish', String(ctx.caller.username || 'Admin'));
      const platform = await getPlatform(ctx.db);
      return res.json({ success: true, site: siteForClient(site, ctx.state, ctx.hotel, platform.defaultStorageMb) });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/website/unpublish', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      ctx.site.published = null;
      ctx.site.publishedVersion = 0;
      await saveSite(ctx.db, ctx.site);
      const platform = await getPlatform(ctx.db);
      return res.json({ success: true, site: siteForClient(ctx.site, ctx.state, ctx.hotel, platform.defaultStorageMb) });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/website/template', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const templateId = String(req.body?.templateId || '') as TemplateId;
      if (!(TEMPLATE_IDS as readonly string[]).includes(templateId)) return res.status(400).json({ success: false, error: 'Please choose a template.' });
      const mode = req.body?.mode === 'replace' ? 'replace' : 'theme';
      await addRevision(ctx.db, ctx.site, 'save', String(ctx.caller.username || 'Admin'));
      ctx.site.draft = mode === 'replace' ? buildTemplateContent(templateId, hotelBasics(ctx.hotel)) : applyTemplateTheme(ctx.site.draft, templateId);
      ctx.site.templateId = templateId;
      ctx.site.version += 1;
      await saveSite(ctx.db, ctx.site);
      return res.json({ success: true, version: ctx.site.version, draft: ctx.site.draft, templateId });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.get('/api/website/revisions', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      return res.json({ success: true, revisions: await listRevisions(ctx.db, ctx.hotelId) });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/website/revisions/:id/restore', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const rev = await getRevision(ctx.db, ctx.hotelId, String(req.params.id));
      if (!rev) return res.status(404).json({ success: false, error: 'Version not found.' });
      await addRevision(ctx.db, ctx.site, 'save', String(ctx.caller.username || 'Admin'));
      ctx.site.draft = normalizeWebsiteContent(rev.content);
      ctx.site.version += 1;
      await saveSite(ctx.db, ctx.site);
      await addRevision(ctx.db, ctx.site, 'restore', String(ctx.caller.username || 'Admin'));
      return res.json({ success: true, version: ctx.site.version, draft: ctx.site.draft });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/website/media', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const dataUrl = String(req.body?.dataUrl || '');
      const m = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
      if (!m) return res.status(400).json({ success: false, error: 'Please upload a PNG, JPG, WEBP or GIF image.' });
      const size = Math.floor((m[2].length * 3) / 4);
      if (size > MAX_UPLOAD_BYTES) return res.status(413).json({ success: false, error: 'Image is too large. Maximum 3 MB per image.' });
      const buf = Buffer.from(m[2], 'base64');
      const magicOk =
        (buf[0] === 0x89 && buf[1] === 0x50) || // png
        (buf[0] === 0xff && buf[1] === 0xd8) || // jpeg
        (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') ||
        buf.slice(0, 3).toString() === 'GIF';
      if (!magicOk) return res.status(400).json({ success: false, error: 'This file is not a valid image.' });
      const platform = await getPlatform(ctx.db);
      if (storageUsedBytes(ctx.site) + size > storageLimitBytes(ctx.site, platform)) {
        return res.status(413).json({ success: false, error: 'Website storage is full. Delete some images or ask DirectStay for more space.' });
      }
      const out = await offloadAndPersist(ctx.db, { img: dataUrl });
      const url = String((out.value as any).img || '');
      if (!/^\/api\/media\/[a-f0-9]{40}$/i.test(url)) return res.status(500).json({ success: false, error: 'Upload failed. Please try again.' });
      if (!ctx.site.media.some((x) => x.url === url)) {
        ctx.site.media.push({ url, size, name: String(req.body?.name || 'image').replace(/[^\w .-]/g, '').slice(0, 80), at: nowIso() });
        await saveSite(ctx.db, ctx.site);
      }
      return res.json({ success: true, url, storageUsedBytes: storageUsedBytes(ctx.site), storageLimitBytes: storageLimitBytes(ctx.site, platform) });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.delete('/api/website/media', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const url = String(req.body?.url || req.query.url || '');
      const inUse = new Set([...collectImageUrls(ctx.site.draft), ...(ctx.site.published ? collectImageUrls(ctx.site.published) : [])]);
      if (inUse.has(url)) return res.status(409).json({ success: false, error: 'This image is used on your website. Remove it from the page first.' });
      ctx.site.media = ctx.site.media.filter((x) => x.url !== url);
      await saveSite(ctx.db, ctx.site);
      return res.json({ success: true, media: ctx.site.media, storageUsedBytes: storageUsedBytes(ctx.site) });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.put('/api/website/slug', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const v = validateSiteSlug(req.body?.slug);
      if (v.error) return res.status(400).json({ success: false, error: v.error });
      invalidateHostMap();
      const owner = await hotelIdForSlug(ctx.db, v.slug!);
      if (owner && owner !== ctx.hotelId) return res.status(409).json({ success: false, error: 'This web address is already taken.' });
      ctx.site.slug = v.slug!;
      await saveSite(ctx.db, ctx.site);
      return res.json({ success: true, slug: ctx.site.slug, urls: siteUrls(ctx.site) });
    } catch (err) {
      return fail(res, err);
    }
  });

  // ---------------- custom domains
  app.post('/api/website/domains', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      if (!customDomainsEnabled()) return res.status(503).json({ success: false, error: 'Custom domains are being set up by DirectStay. Please try again later or contact support.' });
      const v = validateCustomDomain(req.body?.host);
      if (v.error) return res.status(400).json({ success: false, error: v.error });
      const host = v.host!;
      if (host === rootDomain() || host.endsWith(`.${rootDomain()}`)) return res.status(400).json({ success: false, error: `Use your own domain here. Your free address is ${ctx.site.slug}.${rootDomain()}.` });
      if ((ctx.site.domains || []).length >= MAX_DOMAINS) return res.status(400).json({ success: false, error: `You can connect up to ${MAX_DOMAINS} domains.` });
      if (ctx.site.domains.some((d) => d.host === host)) return res.status(409).json({ success: false, error: 'This domain is already added.' });
      const others: any[] = await ctx.db.collection(SITES).find({} as any).toArray();
      if (others.some((s) => String(s._id) !== ctx.hotelId && (s.domains || []).some((d: SiteDomain) => d.host === host))) {
        return res.status(409).json({ success: false, error: 'This domain is connected to another DirectStay website.' });
      }
      const d: SiteDomain = { host, status: 'pending', token: newDomainToken(), isPrimary: false, addedAt: nowIso(), lastCheckedAt: '', verifiedAt: '', error: '' };
      ctx.site.domains.push(d);
      await saveSite(ctx.db, ctx.site);
      return res.json({ success: true, domains: ctx.site.domains, dns: dnsTargets() });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/website/domains/verify', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const host = String(req.body?.host || '').toLowerCase();
      const d = ctx.site.domains.find((x) => x.host === host);
      if (!d) return res.status(404).json({ success: false, error: 'Domain not found.' });
      if (rateLimited(req, `dns:${ctx.hotelId}`, 20, 10 * 60_000)) return res.status(429).json({ success: false, error: 'Too many checks. Please wait a few minutes.' });
      const result = await verifyDomainDns(d);
      d.lastCheckedAt = nowIso();
      if (result.ok) {
        d.status = 'verified';
        d.error = '';
        d.verifiedAt = d.verifiedAt || d.lastCheckedAt;
        if (!ctx.site.domains.some((x) => x.isPrimary && x.status === 'verified')) d.isPrimary = true;
      } else {
        // a domain that was live keeps serving until it is removed, so a DNS blip does not take the site down
        if (d.status !== 'verified') d.status = 'error';
        d.error = result.error;
      }
      await saveSite(ctx.db, ctx.site);
      return res.json({ success: true, verified: result.ok, error: result.error, domains: ctx.site.domains });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.put('/api/website/domains/primary', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const host = String(req.body?.host || '').toLowerCase();
      if (host) {
        const d = ctx.site.domains.find((x) => x.host === host);
        if (!d || d.status !== 'verified') return res.status(400).json({ success: false, error: 'Only a verified domain can be primary.' });
      }
      for (const d of ctx.site.domains) d.isPrimary = Boolean(host) && d.host === host;
      await saveSite(ctx.db, ctx.site);
      return res.json({ success: true, domains: ctx.site.domains, urls: siteUrls(ctx.site) });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.delete('/api/website/domains', async (req, res) => {
    try {
      const ctx = await loadEditable(req, res, { requireSite: true });
      if (!ctx) return;
      const host = String(req.body?.host || req.query.host || '').toLowerCase();
      const before = ctx.site.domains.length;
      const wasPrimary = ctx.site.domains.find((d) => d.host === host)?.isPrimary;
      ctx.site.domains = ctx.site.domains.filter((d) => d.host !== host);
      if (ctx.site.domains.length === before) return res.status(404).json({ success: false, error: 'Domain not found.' });
      if (wasPrimary) {
        const next = ctx.site.domains.find((d) => d.status === 'verified');
        if (next) next.isPrimary = true;
      }
      await saveSite(ctx.db, ctx.site);
      return res.json({ success: true, domains: ctx.site.domains, urls: siteUrls(ctx.site) });
    } catch (err) {
      return fail(res, err);
    }
  });

  // ================================================================== SUPERADMIN

  app.get('/api/superadmin/websites', async (req, res) => {
    try {
      if (!superAdmin(req, res)) return;
      const db = await getMongoDatabase();
      const state = await readState(db, 0);
      const platform = await getPlatform(db);
      const sites: SiteDoc[] = (await db.collection(SITES).find({} as any).toArray()) as any;
      const hotels: any[] = Array.isArray(state.hotels) ? state.hotels : [];
      const rows = hotels
        .filter((h) => h && h.id && h.id !== 'SUPERADMIN')
        .map((h) => {
          const site = sites.find((s) => s.hotelId === String(h.id)) || null;
          const st = liveStatus(site, state, h);
          return {
            hotelId: String(h.id),
            hotelName: String(h.name || ''),
            city: String(h.city || ''),
            hasSite: Boolean(site),
            slug: site?.slug || '',
            templateId: site?.templateId || '',
            published: Boolean(site?.published),
            publishedAt: site?.publishedAt || '',
            status: site?.status || '',
            suspendedReason: site?.suspendedReason || '',
            live: st.live,
            liveReason: st.reason,
            builderEnabled: site ? site.builderEnabled : null,
            builderAllowed: builderAllowed(site, state, h),
            storageUsedBytes: site ? storageUsedBytes(site) : 0,
            storageLimitBytes: site ? storageLimitBytes(site, platform) : platform.defaultStorageMb * 1024 * 1024,
            storageLimitMb: site?.storageLimitMb ?? null,
            domains: (site?.domains || []).map((d) => ({ host: d.host, status: d.status, isPrimary: d.isPrimary, error: d.error, lastCheckedAt: d.lastCheckedAt })),
            url: site ? canonicalBaseFor(site) : '',
            previewUrl: site ? `${publicOrigin()}/site/${site.slug}` : '',
          };
        });
      return res.json({
        success: true,
        rows,
        platform,
        templates: WEBSITE_TEMPLATES.map((t) => ({ id: t.id, name: t.name, description: t.description, heroImage: t.heroImage, enabled: !platform.disabledTemplates.includes(t.id) })),
      });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.put('/api/superadmin/websites/:hotelId', async (req, res) => {
    try {
      const caller = superAdmin(req, res);
      if (!caller) return;
      const db = await getMongoDatabase();
      const hotelId = String(req.params.hotelId);
      const state = await readState(db, 0);
      if (!findHotel(state, hotelId)) return res.status(404).json({ success: false, error: 'Hotel not found.' });
      const site = await getSite(db, hotelId);
      const b = req.body || {};
      if (!site) {
        return res.status(404).json({ success: false, error: 'This hotel has not created a website yet.' });
      }
      if (b.action === 'suspend') {
        site.status = 'suspended';
        site.suspendedReason = String(b.reason || 'Suspended by DirectStay').slice(0, 200);
      } else if (b.action === 'restore') {
        site.status = 'active';
        site.suspendedReason = '';
      }
      if (b.builderEnabled === true || b.builderEnabled === false || b.builderEnabled === null) site.builderEnabled = b.builderEnabled;
      if (b.storageLimitMb !== undefined) {
        const mb = b.storageLimitMb === null || b.storageLimitMb === '' ? null : Math.max(5, Math.min(2000, Math.floor(Number(b.storageLimitMb) || 0)));
        site.storageLimitMb = mb;
      }
      if (b.removeDomain) site.domains = site.domains.filter((d) => d.host !== String(b.removeDomain).toLowerCase());
      await saveSite(db, site);
      if (b.action === 'suspend' || b.action === 'restore') {
        await persistNotificationsBatch?.(db, [
          {
            id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            hotelId,
            recipientRole: 'Admin',
            title: b.action === 'suspend' ? 'Your website was suspended' : 'Your website is live again',
            message: b.action === 'suspend' ? `Reason: ${site.suspendedReason}. Please contact DirectStay support.` : 'DirectStay restored your hotel website.',
            type: 'system',
            severity: b.action === 'suspend' ? 'critical' : 'info',
            linkPath: '/admin/website',
            entityId: hotelId,
            dedupeKey: `${hotelId}:website:${b.action}:${Date.now()}`,
          },
        ]).catch?.(() => null);
      }
      return res.json({ success: true });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.put('/api/superadmin/website-platform', async (req, res) => {
    try {
      if (!superAdmin(req, res)) return;
      const db = await getMongoDatabase();
      const b = req.body || {};
      const current = await getPlatform(db);
      const disabledTemplates = Array.isArray(b.disabledTemplates)
        ? b.disabledTemplates.map(String).filter((t: string) => (TEMPLATE_IDS as readonly string[]).includes(t))
        : current.disabledTemplates;
      if (disabledTemplates.length >= TEMPLATE_IDS.length) return res.status(400).json({ success: false, error: 'Keep at least one template enabled.' });
      const defaultStorageMb = b.defaultStorageMb !== undefined ? Math.max(5, Math.min(2000, Math.floor(Number(b.defaultStorageMb) || current.defaultStorageMb))) : current.defaultStorageMb;
      await db.collection(PLATFORM).replaceOne({ _id: 'settings' as any }, { _id: 'settings', disabledTemplates, defaultStorageMb } as any, { upsert: true });
      return res.json({ success: true, platform: await getPlatform(db) });
    } catch (err) {
      return fail(res, err);
    }
  });

  // ================================================================== PUBLIC API (used by the hotel website)

  async function publicSite(slug: string) {
    const db = await getMongoDatabase();
    const hotelId = await hotelIdForSlug(db, slug);
    if (!hotelId) return null;
    const site = await getSite(db, hotelId);
    const state = await readState(db);
    const hotel = findHotel(state, hotelId);
    return { db, hotelId, site, state, hotel, status: liveStatus(site, state, hotel) };
  }

  app.get('/api/public/site/:slug/availability', async (req, res) => {
    try {
      if (rateLimited(req, 'avail', 60, 60_000)) return res.status(429).json({ success: false, error: 'Too many searches. Please wait a minute.' });
      const p = await publicSite(String(req.params.slug || '').toLowerCase());
      if (!p || !p.status.live) return res.status(404).json({ success: false, error: 'Website not available.' });
      const out = quoteAvailability(p.state, p.hotelId, {
        checkIn: String(req.query.checkIn || '').slice(0, 10),
        checkOut: String(req.query.checkOut || '').slice(0, 10),
        adults: Math.max(1, Math.min(20, Number(req.query.adults) || 1)),
        children: Math.max(0, Math.min(20, Number(req.query.children) || 0)),
      });
      if (out.error) return res.status(400).json({ success: false, error: out.error });
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ success: true, categories: out.categories });
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/public/site/:slug/book', async (req, res) => {
    try {
      if (rateLimited(req, 'book', 15, 10 * 60_000)) return res.status(429).json({ success: false, error: 'Too many booking attempts. Please wait a few minutes or call the hotel.' });
      if (String(req.body?.website || '').trim()) return res.json({ success: true, bookingId: 'X', token: 'x' }); // honeypot
      const p = await publicSite(String(req.params.slug || '').toLowerCase());
      if (!p || !p.status.live || !p.site) return res.status(404).json({ success: false, error: 'Website not available.' });
      const settings = (p.site.published || p.site.draft).settings;
      if (settings.payment && settings.payment.payAtHotel === false && !settings.payment.showUpi) {
        return res.status(400).json({ success: false, error: 'Online booking is not available. Please contact the hotel.' });
      }
      const v = validateBookingInput(req.body || {});
      if (v.error) return res.status(400).json({ success: false, error: v.error });
      const result = await executeWebsiteBooking(buildStayOpsDeps(p.db), {
        hotelId: p.hotelId,
        siteSlug: p.site.slug,
        input: v.input!,
        idempotencyKey: String(req.body?.idempotencyKey || req.headers['x-idempotency-key'] || '').slice(0, 80) || undefined,
      });
      if (result.status === 200 && result.body?.success && v.input!.email && dispatchEmailNotification) {
        const b = result.body;
        const link = `${canonicalBaseFor(p.site)}/booking/${encodeURIComponent(b.bookingId)}?t=${encodeURIComponent(b.token)}`;
        const subject = `Booking received: ${b.hotelName} (${v.input!.checkIn} to ${v.input!.checkOut})`;
        const text = `Dear ${v.input!.guestName},\n\nThank you for booking ${b.category} at ${b.hotelName}.\nCheck-in: ${v.input!.checkIn}\nCheck-out: ${v.input!.checkOut}\nNights: ${b.nights}\nTotal: Rs ${b.total} (pay at hotel)\nBooking ID: ${b.bookingId}\n\nView or cancel your booking: ${link}\n`;
        const html = `<p>Dear ${escapeHtml(v.input!.guestName)},</p><p>Thank you for booking <b>${escapeHtml(b.category)}</b> at <b>${escapeHtml(b.hotelName)}</b>.</p><p>Check-in: ${escapeHtml(v.input!.checkIn)}<br>Check-out: ${escapeHtml(v.input!.checkOut)}<br>Nights: ${b.nights}<br>Total: ₹${b.total} (pay at hotel)<br>Booking ID: ${escapeHtml(b.bookingId)}</p><p><a href="${escapeHtml(link)}">View or cancel your booking</a></p>`;
        Promise.resolve(
          dispatchEmailNotification({ hotelId: p.hotelId, bookingId: b.bookingId, guestName: v.input!.guestName, eventType: 'website_booking', recipientEmail: v.input!.email, subject, textBody: text, htmlBody: html, dedupeKey: `email:website-booking:${b.bookingId}` })
        ).catch(() => null);
      }
      const { email: _e, ...body } = result.body || {};
      return res.status(result.status).json(body);
    } catch (err: any) {
      if (err?.name === 'IdempotencyConflictError') return res.status(409).json({ success: false, error: 'This booking is already being processed. Please wait.' });
      return fail(res, err, 'Could not complete the booking. Please try again or call the hotel.');
    }
  });

  app.post('/api/public/site/:slug/booking/:id/cancel', async (req, res) => {
    try {
      if (rateLimited(req, 'cancel', 10, 10 * 60_000)) return res.status(429).json({ success: false, error: 'Too many attempts. Please wait.' });
      const p = await publicSite(String(req.params.slug || '').toLowerCase());
      if (!p || !p.site) return res.status(404).json({ success: false, error: 'Website not available.' });
      const result = await cancelWebsiteBooking(buildStayOpsDeps(p.db), { hotelId: p.hotelId, bookingId: String(req.params.id), token: String(req.body?.token || '') });
      return res.status(result.status).json(result.body);
    } catch (err) {
      return fail(res, err);
    }
  });

  app.post('/api/public/site/:slug/enquiry', async (req, res) => {
    try {
      if (rateLimited(req, 'enquiry', 5, 10 * 60_000)) return res.status(429).json({ success: false, error: 'Too many messages. Please wait a few minutes.' });
      if (String(req.body?.website || '').trim()) return res.json({ success: true });
      const p = await publicSite(String(req.params.slug || '').toLowerCase());
      if (!p || !p.status.live) return res.status(404).json({ success: false, error: 'Website not available.' });
      // eslint-disable-next-line no-control-regex -- strips control characters on purpose
      const clean = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
      const name = clean(req.body?.name, 80);
      const mobile = String(req.body?.mobile || '').replace(/\D/g, '').slice(-10);
      const email = clean(req.body?.email, 120);
      const message = clean(req.body?.message, 1000);
      if (name.length < 2 || !message) return res.status(400).json({ success: false, error: 'Please enter your name and message.' });
      if (!/^[6-9]\d{9}$/.test(mobile) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ success: false, error: 'Please enter a mobile number or email so the hotel can reply.' });
      await persistNotificationsBatch(p.db, [
        {
          id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          hotelId: p.hotelId,
          recipientRole: 'All',
          title: `Website enquiry: ${name}`,
          message: `${name}${mobile ? ` (${mobile})` : ''}${email ? ` <${email}>` : ''}: ${message}`,
          type: 'enquiry',
          severity: 'info',
          linkPath: '/admin/website',
          entityId: `ENQ-${Date.now()}`,
          dedupeKey: `${p.hotelId}:website-enquiry:${crypto.createHash('sha1').update(name + mobile + email + message).digest('hex')}`,
        },
      ]);
      return res.json({ success: true });
    } catch (err) {
      return fail(res, err);
    }
  });

  // Caddy "on_demand_tls { ask ... }": 200 only for hosts that belong to a DirectStay website.
  app.get('/api/website/tls-ask', async (req, res) => {
    try {
      const host = String(req.query.domain || '').toLowerCase();
      const db = await getMongoDatabase();
      return (await isKnownSiteHost(db, host)) ? res.status(200).send('ok') : res.status(404).send('unknown');
    } catch {
      return res.status(500).send('error');
    }
  });

  // ================================================================== PUBLIC PAGES

  async function serveSite(req: Request, res: Response, hotelId: string, basePath: string, path: string) {
    const db = await getMongoDatabase();
    const site = await getSite(db, hotelId);
    const state = await readState(db);
    const hotel = findHotel(state, hotelId);
    const st = liveStatus(site, state, hotel);
    if (!site || (!st.live && st.reason === 'not_published')) {
      res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>Not found</title><p style="font:16px system-ui;padding:24px">This website is not published yet.</p>');
      return;
    }
    const content = (site.published || site.draft) as WebsiteContent;
    const canonicalBase = canonicalBaseFor(site);
    const ctx: RenderContext = {
      mode: 'public',
      basePath,
      canonicalBase,
      path,
      siteSlug: site.slug,
      rooms: roomCategoriesFor(state, hotelId),
      apiBase: `/api/public/site/${site.slug}`,
      todayIso: todayIst(),
      bookingView: null,
      suspendedMessage: st.live ? undefined : SUSPEND_TEXT[st.reason] || SUSPEND_TEXT.suspended,
    };
    if (path === '/robots.txt') {
      res.type('text/plain').send(renderRobots(content, ctx, st.live));
      return;
    }
    if (path === '/sitemap.xml') {
      if (!st.live) return void res.status(404).send('');
      res.type('application/xml').send(renderSitemap(content, ctx, site.publishedAt || site.updatedAt));
      return;
    }
    const bm = /^\/booking\/([A-Za-z0-9_-]{4,40})\/?$/.exec(path);
    if (bm) ctx.bookingView = bookingViewFor(state, hotelId, bm[1], String(req.query.t || ''));
    const out = renderWebsitePath(content, ctx);
    if (out.location) return void res.redirect(out.status || 301, out.location);
    res.setHeader('Cache-Control', bm ? 'no-store' : 'public, max-age=60');
    if (bm) res.setHeader('Referrer-Policy', 'no-referrer');
    res.status(out.status).type(out.contentType || 'html').send(out.html || '');
  }

  // Requests on a hotel's own host: <slug>.directstay.online or a verified custom domain.
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    try {
      const host = String(req.headers.host || '');
      if (isMainHost(host)) return next();
      if (req.path.startsWith('/api/') || req.path.startsWith('/.well-known/')) return next();
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const db = await getMongoDatabase();
      const hit = await siteForHost(db, host);
      if (!hit) return next();
      const reqHost = host.toLowerCase().replace(/:\d+$/, '');
      // One indexable address per site: send visitors to the primary domain.
      if (hit.primary && reqHost !== hit.primary) return res.redirect(301, `https://${hit.primary}${req.originalUrl}`);
      return await serveSite(req, res, hit.hotelId, '', req.path || '/');
    } catch (err) {
      return next(err);
    }
  });

  app.get(['/site/:slug', '/site/:slug/*'], async (req, res) => {
    try {
      const slug = String(req.params.slug || '').toLowerCase();
      const db = await getMongoDatabase();
      const hotelId = await hotelIdForSlug(db, slug);
      if (!hotelId) return res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>Not found</title><p style="font:16px system-ui;padding:24px">Website not found.</p>');
      const site = await getSite(db, hotelId);
      const rest = req.path.slice(`/site/${req.params.slug}`.length) || '/';
      // When the hotel has its own domain, the directstay.online copy forwards there (no duplicate pages in Google).
      const primary = customDomainsEnabled() ? site?.domains?.find((d) => d.status === 'verified' && d.isPrimary) : null;
      if (primary && site?.published) {
        const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
        return res.redirect(301, `https://${primary.host}${rest}${qs}`);
      }
      return await serveSite(req, res, hotelId, `/site/${slug}`, rest);
    } catch (err) {
      return fail(res, err);
    }
  });
}
