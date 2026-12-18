// Hotel website builder: storage, publishing rules, public availability and direct booking.
// Rooms, rates and reservations always come from the PMS state; the website keeps only its own content.
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import type { Db } from 'mongodb';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { normalizeWebsiteContent, type WebsiteContent } from '@directstay/shared/website/model';
import { buildRoomCategories, type RoomCategoryInfo } from '@directstay/shared/website/render';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import { computeAuthoritativeBookingPricing } from '../billing/billing.booking.service';
import { withIdempotency, type StayOperationDeps } from '../stays/stays.repository';
import { categoryOf, freeRoomsOfCategory, hotelRooms, nightsBetween, validateStayDates } from './website.availability';

type AnyRec = Record<string, any>;

export const SITES = 'hotel_websites';
export const REVISIONS = 'hotel_website_revisions';
export const PLATFORM = 'website_platform';
export const MAX_REVISIONS = 30;
export const DEFAULT_STORAGE_MB = 50;

export type SiteDomain = {
  host: string;
  status: 'pending' | 'verified' | 'error';
  token: string;
  isPrimary: boolean;
  addedAt: string;
  lastCheckedAt: string;
  verifiedAt: string;
  error: string;
};

export type SiteMedia = { url: string; size: number; name: string; at: string };

export type SiteDoc = {
  _id: string;
  hotelId: string;
  slug: string;
  templateId: string;
  draft: WebsiteContent;
  published: WebsiteContent | null;
  publishedAt: string;
  publishedVersion: number;
  version: number;
  status: 'active' | 'suspended';
  suspendedReason: string;
  builderEnabled: boolean | null;
  storageLimitMb: number | null;
  media: SiteMedia[];
  domains: SiteDomain[];
  createdAt: string;
  updatedAt: string;
};

export type PlatformSettings = {
  _id: 'settings';
  disabledTemplates: string[];
  defaultStorageMb: number;
  rootDomain: string;
  dnsTarget: string;
};

export const nowIso = () => new Date().toISOString();
export const todayIst = () => getTodayIst();

export function rootDomain(): string {
  return String(process.env.WEBSITE_ROOT_DOMAIN || 'directstay.online').trim().toLowerCase();
}

export function publicOrigin(): string {
  return String(process.env.PUBLIC_APP_URL || `https://${rootDomain()}`).replace(/\/+$/, '');
}

/** Custom domains need Caddy (on-demand TLS) on the server; until it is set up they stay off. */
export function customDomainsEnabled(): boolean {
  return String(process.env.WEBSITE_CUSTOM_DOMAINS || '').trim() === '1';
}

/** Where custom domains must point: a CNAME host (default) and/or the server's IPv4 address. */
export function dnsTargets(): { cname: string; ips: string[] } {
  const cname = String(process.env.WEBSITE_DNS_CNAME || `sites.${rootDomain()}`).trim().toLowerCase();
  const ips = String(process.env.WEBSITE_DNS_IP || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s));
  return { cname, ips };
}

// ---------------------------------------------------------------- PMS state (read-only, short cache)

let stateCache: { at: number; data: AnyRec } | null = null;

export async function readState(db: Db, maxAgeMs = 2500): Promise<AnyRec> {
  if (stateCache && Date.now() - stateCache.at < maxAgeMs) return stateCache.data;
  const doc: any = await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' as any });
  const data = doc && doc.data && typeof doc.data === 'object' ? doc.data : {};
  stateCache = { at: Date.now(), data };
  return data;
}

export function invalidateStateCache() {
  stateCache = null;
}

export function findHotel(state: AnyRec, hotelId: string): AnyRec | null {
  return (Array.isArray(state.hotels) ? state.hotels : []).find((h: AnyRec) => h && String(h.id) === hotelId) || null;
}

export function hotelBasics(hotel: AnyRec | null) {
  const h = hotel || {};
  return {
    name: String(h.name || ''),
    address: String(h.address || ''),
    city: String(h.city || ''),
    phoneNumber: String(h.phoneNumber || ''),
    whatsappNumber: String(h.whatsappNumber || h.phoneNumber || ''),
    emailAddress: String(h.emailAddress || ''),
    logoUrl: String(h.logoUrl || ''),
    checkInTime: String(h.checkInTime || ''),
    checkOutTime: String(h.checkOutTime || ''),
    upiId: String(h.upiId || h.paymentUpiId || ''),
  };
}

export function roomCategoriesFor(state: AnyRec, hotelId: string): RoomCategoryInfo[] {
  return buildRoomCategories(hotelRooms(state, hotelId));
}

// ---------------------------------------------------------------- site documents

export async function getSite(db: Db, hotelId: string): Promise<SiteDoc | null> {
  return ((await db.collection(SITES).findOne({ _id: hotelId as any })) as any) || null;
}

export async function saveSite(db: Db, site: SiteDoc): Promise<void> {
  site.updatedAt = nowIso();
  await db.collection(SITES).replaceOne({ _id: site._id as any }, site as any, { upsert: true });
  invalidateHostMap();
}

export async function getPlatform(db: Db): Promise<PlatformSettings> {
  const doc: any = await db.collection(PLATFORM).findOne({ _id: 'settings' as any });
  return {
    _id: 'settings',
    disabledTemplates: Array.isArray(doc?.disabledTemplates) ? doc.disabledTemplates.map(String) : [],
    defaultStorageMb: Number(doc?.defaultStorageMb) > 0 ? Number(doc.defaultStorageMb) : DEFAULT_STORAGE_MB,
    rootDomain: rootDomain(),
    dnsTarget: dnsTargets().cname,
  };
}

export async function addRevision(db: Db, site: SiteDoc, kind: 'publish' | 'save' | 'restore', by: string): Promise<void> {
  const rev = {
    _id: `REV-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
    hotelId: site.hotelId,
    kind,
    by,
    at: nowIso(),
    version: site.version,
    content: site.draft,
  };
  await db.collection(REVISIONS).insertOne(rev as any);
  const all: any[] = await db.collection(REVISIONS).find({ hotelId: site.hotelId } as any).toArray();
  all.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  for (const old of all.slice(MAX_REVISIONS)) await db.collection(REVISIONS).deleteOne({ _id: old._id });
}

export async function listRevisions(db: Db, hotelId: string) {
  const all: any[] = await db.collection(REVISIONS).find({ hotelId } as any).toArray();
  all.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return all.slice(0, MAX_REVISIONS).map((r) => ({ id: r._id, kind: r.kind, by: r.by, at: r.at, version: r.version }));
}

export async function getRevision(db: Db, hotelId: string, id: string) {
  const r: any = await db.collection(REVISIONS).findOne({ _id: id as any });
  return r && r.hotelId === hotelId ? r : null;
}

export function storageUsedBytes(site: SiteDoc): number {
  return (site.media || []).reduce((s, m) => s + (Number(m.size) || 0), 0);
}

export function storageLimitBytes(site: SiteDoc, platform: PlatformSettings): number {
  const mb = Number(site.storageLimitMb) > 0 ? Number(site.storageLimitMb) : platform.defaultStorageMb;
  return mb * 1024 * 1024;
}

// ---------------------------------------------------------------- access rules

export function packageAllowsWebsite(state: AnyRec, hotel: AnyRec | null): boolean {
  if (!hotel) return false;
  const pkgs: AnyRec[] = Array.isArray(state.packages) ? state.packages : Array.isArray(state.saasPackages) ? state.saasPackages : [];
  const pkg = hotel.packageId ? pkgs.find((p) => p && String(p.id) === String(hotel.packageId)) : null;
  if (pkg && pkg.modules && pkg.modules.website === false) return false;
  return true;
}

/** Whether the hotel may use the builder: an explicit SuperAdmin switch wins, otherwise the package decides. */
export function builderAllowed(site: SiteDoc | null, state: AnyRec, hotel: AnyRec | null): boolean {
  if (site && site.builderEnabled === false) return false;
  if (site && site.builderEnabled === true) return true;
  return packageAllowsWebsite(state, hotel);
}

export function subscriptionActive(hotel: AnyRec | null, today = todayIst()): boolean {
  if (!hotel) return false;
  const st = String(hotel.status || 'Approved').toLowerCase();
  if (st === 'rejected' || st === 'suspended' || st === 'deleted') return false;
  if (String(hotel.subscriptionStatus || '').toLowerCase() === 'expired') return false;
  const end = String(hotel.subscriptionEndDate || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(end) && end < today) return false;
  return true;
}

export function liveStatus(site: SiteDoc | null, state: AnyRec, hotel: AnyRec | null): { live: boolean; reason: string } {
  if (!site || !site.published) return { live: false, reason: 'not_published' };
  if (site.status === 'suspended') return { live: false, reason: 'suspended' };
  if (!builderAllowed(site, state, hotel)) return { live: false, reason: 'package' };
  if (!subscriptionActive(hotel)) return { live: false, reason: 'subscription' };
  return { live: true, reason: '' };
}

// ---------------------------------------------------------------- slug / host lookup

let hostMap: { at: number; bySlug: Map<string, string>; byHost: Map<string, { hotelId: string; slug: string; primary: string }> } | null = null;

export function invalidateHostMap() {
  hostMap = null;
}

async function loadHostMap(db: Db) {
  if (hostMap && Date.now() - hostMap.at < 30_000) return hostMap;
  const all: any[] = await db.collection(SITES).find({} as any).toArray();
  const bySlug = new Map<string, string>();
  const byHost = new Map<string, { hotelId: string; slug: string; primary: string }>();
  for (const s of all) {
    if (!s?.slug) continue;
    bySlug.set(String(s.slug), String(s._id));
    const verified: SiteDomain[] = customDomainsEnabled() ? (Array.isArray(s.domains) ? s.domains : []).filter((d: SiteDomain) => d.status === 'verified') : [];
    const primary = verified.find((d) => d.isPrimary)?.host || '';
    for (const d of verified) byHost.set(d.host, { hotelId: String(s._id), slug: String(s.slug), primary });
  }
  hostMap = { at: Date.now(), bySlug, byHost };
  return hostMap;
}

export async function hotelIdForSlug(db: Db, slug: string): Promise<string | null> {
  const m = await loadHostMap(db);
  return m.bySlug.get(String(slug || '').toLowerCase()) || null;
}

/** Resolves a request Host header to a site: `<slug>.<root>` or a verified custom domain. */
export async function siteForHost(db: Db, rawHost: string): Promise<{ hotelId: string; slug: string; primary: string; viaSubdomain: boolean } | null> {
  const host = String(rawHost || '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  if (!host) return null;
  const root = rootDomain();
  const m = await loadHostMap(db);
  if (host.endsWith(`.${root}`)) {
    const sub = host.slice(0, -(root.length + 1));
    if (!sub || sub.includes('.') || sub === 'www') return null;
    const hotelId = m.bySlug.get(sub);
    if (!hotelId) return null;
    const primary = [...m.byHost.values()].find((v) => v.hotelId === hotelId)?.primary || '';
    return { hotelId, slug: sub, primary, viaSubdomain: true };
  }
  const hit = m.byHost.get(host);
  return hit ? { ...hit, viaSubdomain: false } : null;
}

/** Caddy on-demand TLS check: only hosts that belong to a site get a certificate. */
export async function isKnownSiteHost(db: Db, host: string): Promise<boolean> {
  return Boolean(await siteForHost(db, host));
}

// ---------------------------------------------------------------- custom domain DNS check

export async function verifyDomainDns(domain: SiteDomain): Promise<{ ok: boolean; error: string }> {
  const host = domain.host;
  const { cname, ips } = dnsTargets();
  let txt: string[] = [];
  try {
    txt = (await dns.resolveTxt(`_directstay.${host}`)).map((parts) => parts.join(''));
  } catch {
    txt = [];
  }
  if (!txt.some((t) => t.trim() === domain.token)) {
    return { ok: false, error: `TXT record not found. Add TXT _directstay.${host} = ${domain.token}` };
  }
  let pointed = false;
  try {
    const c = await dns.resolveCname(host);
    pointed = c.some((x) => x.toLowerCase().replace(/\.$/, '') === cname);
  } catch {
    /* no CNAME (apex domain) */
  }
  if (!pointed) {
    try {
      const a = await dns.resolve4(host);
      const targetIps = ips.length ? ips : await dns.resolve4(cname).catch(() => [] as string[]);
      pointed = a.length > 0 && a.every((ip) => targetIps.includes(ip));
    } catch {
      pointed = false;
    }
  }
  if (!pointed) {
    return { ok: false, error: `Domain does not point to DirectStay yet. Add CNAME ${host} → ${cname}${ips.length ? ` (or A record → ${ips.join(', ')})` : ''}.` };
  }
  return { ok: true, error: '' };
}

// ---------------------------------------------------------------- availability + booking

const gstModeOf = (hotel: AnyRec) =>
  hotel?.roomRateIncludesGst ? 'including_gst' : hotel?.isGstEnabled === false ? 'non_gst' : 'gst_extra';

export type CategoryQuote = {
  category: string;
  image: string;
  available: number;
  maxOccupancy: number;
  fits: boolean;
  nights: number;
  total: number;
  tax: number;
};

export function quoteAvailability(
  state: AnyRec,
  hotelId: string,
  q: { checkIn: string; checkOut: string; adults: number; children: number },
  today = todayIst()
): { error?: string; categories?: CategoryQuote[] } {
  const err = validateStayDates(q.checkIn, q.checkOut, today);
  if (err) return { error: err };
  const hotel = findHotel(state, hotelId);
  const guests = Math.max(1, q.adults) + Math.max(0, q.children);
  const out: CategoryQuote[] = [];
  for (const cat of roomCategoriesFor(state, hotelId)) {
    const free = freeRoomsOfCategory(state, hotelId, cat.name, q.checkIn, q.checkOut, today);
    const fitting = free.filter((r) => !(Number(r.maxOccupancy) > 0) || Number(r.maxOccupancy) >= guests);
    const pick = fitting[0] || free[0];
    let total = 0;
    let tax = 0;
    let nights = nightsBetween(q.checkIn, q.checkOut);
    if (pick) {
      const quote = computeAuthoritativeBookingPricing({
        stateData: state,
        hotelId,
        allowExplicitZeroOrOverride: false,
        payload: {
          roomNumber: String(pick.number || pick.roomNumber),
          roomRate: Number(pick.rate ?? pick.price) || 0, // used only when the room has no catalog `number`
          checkInDate: q.checkIn,
          checkOutDate: q.checkOut,
          adults: q.adults,
          children: q.children,
          advanceAmount: 0,
          gstMode: gstModeOf(hotel || {}),
        },
      });
      total = Number(quote.bill.grandTotal) || 0;
      tax = Number(quote.bill.totalTax) || 0;
      nights = quote.nights;
    }
    out.push({
      category: cat.name,
      image: cat.images[0] || '',
      available: free.length,
      maxOccupancy: cat.maxOccupancy,
      fits: fitting.length > 0,
      nights,
      total,
      tax,
    });
  }
  return { categories: out };
}

// eslint-disable-next-line no-control-regex -- strips control characters on purpose
const cleanStr = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export type WebsiteBookingInput = {
  category: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  guestName: string;
  mobile: string;
  email: string;
  note: string;
};

export function validateBookingInput(body: AnyRec): { input?: WebsiteBookingInput; error?: string } {
  const guestName = cleanStr(body?.guestName, 80);
  const mobile = String(body?.mobile || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  const email = cleanStr(body?.email, 120).toLowerCase();
  const adults = Math.min(20, Math.max(1, Math.floor(Number(body?.adults) || 1)));
  const children = Math.min(20, Math.max(0, Math.floor(Number(body?.children) || 0)));
  if (guestName.length < 2) return { error: 'Please enter your name.' };
  if (!/^[6-9]\d{9}$/.test(mobile)) return { error: 'Please enter a valid 10-digit mobile number.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: 'Please enter a valid email address.' };
  const category = cleanStr(body?.category, 80);
  if (!category) return { error: 'Please choose a room.' };
  return {
    input: {
      category,
      checkIn: String(body?.checkIn || '').slice(0, 10),
      checkOut: String(body?.checkOut || '').slice(0, 10),
      adults,
      children,
      guestName,
      mobile,
      email,
      note: cleanStr(body?.note, 500),
    },
  };
}

export const hashToken = (t: string) => crypto.createHash('sha256').update(String(t)).digest('hex');

export type BookingOutcome = { status: number; body: AnyRec };

/**
 * Books one room of a category for the website. The room is picked and priced inside the state lock, so two guests
 * racing for the last room can never both get it.
 */
export async function executeWebsiteBooking(
  deps: StayOperationDeps,
  params: { hotelId: string; siteSlug: string; input: WebsiteBookingInput; idempotencyKey?: string; today?: string }
): Promise<BookingOutcome> {
  const { hotelId, input } = params;
  const today = params.today || todayIst();
  const dateErr = validateStayDates(input.checkIn, input.checkOut, today);
  if (dateErr) return { status: 400, body: { success: false, error: dateErr } };
  const key = params.idempotencyKey ? `${hotelId}:${String(params.idempotencyKey).slice(0, 80)}` : undefined;

  const exec = await withIdempotency(deps, hotelId, 'website_booking', key, async () => {
    const token = crypto.randomBytes(18).toString('base64url');
    const committed = await commitAuthoritativeStateMutation<BookingOutcome>({
      db: deps.db,
      rawDb: deps.rawDb,
      mongoClient: deps.mongoClient,
      isSandbox: deps.isSandbox,
      withLock: deps.withLock,
      changedKeys: new Set(['bookings', 'notifications', 'auditLogs']),
      syncMemState: deps.syncMemState,
      syncDomains: deps.syncDomains,
      mutate: async (stateData, ctx) => {
        const hotel = findHotel(stateData, hotelId);
        if (!hotel) return { abortPersist: true, result: { status: 404, body: { success: false, error: 'Hotel not found.' } } };
        const guests = input.adults + input.children;
        const free = freeRoomsOfCategory(stateData, hotelId, input.category, input.checkIn, input.checkOut, today);
        const fitting = free.filter((r) => !(Number(r.maxOccupancy) > 0) || Number(r.maxOccupancy) >= guests);
        if (!free.length) {
          return {
            abortPersist: true,
            result: { status: 409, body: { success: false, error: `Sorry, ${input.category} is sold out for these dates. Please try other dates or rooms.` } },
          };
        }
        if (!fitting.length) {
          return {
            abortPersist: true,
            result: { status: 409, body: { success: false, error: `${input.category} fits up to ${Math.max(...free.map((r) => Number(r.maxOccupancy) || 0))} guests. Please choose another room or contact the hotel.` } },
          };
        }
        const room = fitting[0];
        const roomNumber = String(room.number || room.roomNumber).trim();
        const category = categoryOf(room);
        const quote = computeAuthoritativeBookingPricing({
          stateData,
          hotelId,
          allowExplicitZeroOrOverride: false,
          payload: {
            roomNumber,
            roomRate: Number(room.rate ?? room.price) || 0,
            checkInDate: input.checkIn,
            checkOutDate: input.checkOut,
            adults: input.adults,
            children: input.children,
            advanceAmount: 0,
            gstMode: gstModeOf(hotel),
          },
        });
        const id = `WEB-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const total = Number(quote.bill.grandTotal) || 0;
        const booking = stampEntityVersion(
          {
            id,
            hotelId,
            guestName: input.guestName,
            mobile: input.mobile,
            email: input.email,
            adults: input.adults,
            children: input.children,
            roomNumber,
            roomType: category,
            bookedRooms: [{ roomNumber, roomType: category, rate: Number(room.rate) || 0 }],
            checkInDate: input.checkIn,
            checkOutDate: input.checkOut,
            nights: quote.nights,
            roomSubtotal: quote.baseRoomTariff,
            bookingAmount: quote.bill.netSubtotal,
            totalPayable: total,
            totalAmount: total,
            gstRate: quote.isWithoutGst ? 0 : quote.resolvedSettings.roomGstRate,
            gstAmount: quote.bill.totalTax,
            isWithoutGst: quote.isWithoutGst,
            gstInvoice: !quote.isWithoutGst,
            roomRateIncludesGst: quote.gstMode === 'including_gst',
            extraPersonChargeApplied: quote.extraPersonTotal,
            advanceAmount: 0,
            amountPaid: 0,
            dueAmount: total,
            bookingSource: 'Website',
            source: 'Website',
            status: 'Pending',
            isCheckedIn: false,
            paymentStatus: 'Unpaid',
            paymentMode: 'Pay at Hotel',
            specialRequests: input.note,
            bookingDate: today,
            websiteSlug: params.siteSlug,
            webCancelTokenHash: hashToken(token),
          },
          null,
          ctx.nowIso,
          `${input.guestName} (Website)`
        );
        const notif = {
          id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          hotelId,
          recipientRole: 'All',
          title: `New website booking: ${input.guestName}`,
          message: `${input.guestName} (${input.mobile}) booked ${category} (room ${roomNumber}) for ${input.checkIn} → ${input.checkOut}. Total ₹${total}. Pay at hotel.`,
          type: 'booking',
          severity: 'warning',
          isRead: false,
          createdAt: ctx.nowIso.replace('T', ' ').slice(0, 16),
          linkPath: '/admin/frontDesk/reservations',
          entityId: id,
          dedupeKey: `${hotelId}:website-booking:${id}`,
        };
        const audit = {
          id: deps.generateAuditId('AUD'),
          hotelId,
          timestamp: ctx.nowIso,
          action: 'Website Booking Received',
          performedBy: `${input.guestName} (Hotel Website)`,
          actorRole: 'Guest',
          details: `Website booking #${id}: ${category} room ${roomNumber}, ${input.checkIn} → ${input.checkOut}, ${input.adults}A/${input.children}C, total ₹${total}.`,
        };
        stateData.bookings = [...(Array.isArray(stateData.bookings) ? stateData.bookings : []), booking];
        stateData.notifications = [notif, ...(Array.isArray(stateData.notifications) ? stateData.notifications : [])];
        stateData.auditLogs = [audit, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];
        return {
          result: {
            status: 200,
            body: { success: true, bookingId: id, token, total, nights: quote.nights, category, hotelName: String(hotel.name || ''), email: input.email },
          },
        };
      },
    });
    return committed.result;
  });
  invalidateStateCache();
  return exec.payload;
}

export function bookingViewFor(state: AnyRec, hotelId: string, bookingId: string, token: string, today = todayIst()) {
  const b = (Array.isArray(state.bookings) ? state.bookings : []).find(
    (x: AnyRec) => x && String(x.id) === bookingId && String(x.hotelId) === hotelId && x.webCancelTokenHash
  );
  if (!b || !token || hashToken(token) !== b.webCancelTokenHash) return null;
  const st = String(b.status || '');
  const canCancel = !b.isCheckedIn && !b.isCompleted && !/cancel|no-show|checked/i.test(st) && String(b.checkInDate).slice(0, 10) >= today;
  return {
    id: String(b.id),
    guestName: String(b.guestName || ''),
    roomCategory: String(b.roomType || ''),
    checkInDate: String(b.checkInDate || '').slice(0, 10),
    checkOutDate: String(b.checkOutDate || '').slice(0, 10),
    nights: Number(b.nights) || nightsBetween(String(b.checkInDate).slice(0, 10), String(b.checkOutDate).slice(0, 10)),
    total: Number(b.totalPayable ?? b.totalAmount) || 0,
    status: st || 'Pending',
    canCancel,
    token,
  };
}

export async function cancelWebsiteBooking(
  deps: StayOperationDeps,
  params: { hotelId: string; bookingId: string; token: string; today?: string }
): Promise<BookingOutcome> {
  const today = params.today || todayIst();
  const committed = await commitAuthoritativeStateMutation<BookingOutcome>({
    db: deps.db,
    rawDb: deps.rawDb,
    mongoClient: deps.mongoClient,
    isSandbox: deps.isSandbox,
    withLock: deps.withLock,
    changedKeys: new Set(['bookings', 'notifications', 'auditLogs']),
    syncMemState: deps.syncMemState,
    syncDomains: deps.syncDomains,
    mutate: async (stateData, ctx) => {
      const view = bookingViewFor(stateData, params.hotelId, params.bookingId, params.token, today);
      if (!view) return { abortPersist: true, result: { status: 404, body: { success: false, error: 'Booking not found.' } } };
      if (!view.canCancel) {
        return { abortPersist: true, result: { status: 409, body: { success: false, error: 'This booking can no longer be cancelled online. Please contact the hotel.' } } };
      }
      const list: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
      stateData.bookings = list.map((b) =>
        b && String(b.id) === params.bookingId && String(b.hotelId) === params.hotelId
          ? stampEntityVersion({ ...b, status: 'Cancelled', cancelledAt: ctx.nowIso, cancellationReason: 'Cancelled by guest on hotel website' }, b, ctx.nowIso, `${view.guestName} (Website)`)
          : b
      );
      stateData.notifications = [
        {
          id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          hotelId: params.hotelId,
          recipientRole: 'All',
          title: `Website booking cancelled: ${view.guestName}`,
          message: `${view.guestName} cancelled booking ${view.id} (${view.checkInDate} → ${view.checkOutDate}) from the hotel website.`,
          type: 'booking',
          severity: 'info',
          isRead: false,
          createdAt: ctx.nowIso.replace('T', ' ').slice(0, 16),
          linkPath: '/admin/frontDesk/reservations',
          entityId: view.id,
          dedupeKey: `${params.hotelId}:website-cancel:${view.id}`,
        },
        ...(Array.isArray(stateData.notifications) ? stateData.notifications : []),
      ];
      stateData.auditLogs = [
        {
          id: deps.generateAuditId('AUD'),
          hotelId: params.hotelId,
          timestamp: ctx.nowIso,
          action: 'Website Booking Cancelled by Guest',
          performedBy: `${view.guestName} (Hotel Website)`,
          actorRole: 'Guest',
          details: `Booking ${view.id} cancelled by the guest from the website.`,
        },
        ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : []),
      ];
      return { result: { status: 200, body: { success: true } } };
    },
  });
  invalidateStateCache();
  return committed.result;
}

export function contentOrEmpty(content: unknown): WebsiteContent {
  return normalizeWebsiteContent(content || {});
}
