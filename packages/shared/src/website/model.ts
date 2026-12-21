// Hotel Website Builder: data model, limits and the server-side normaliser.
//
// Everything a hotel types into the builder passes through `normalizeWebsiteContent` before it is saved
// (and again before it is rendered), so a hand-crafted request cannot store script, unknown fields,
// off-list fonts / colours or unsafe links. Rich text is reduced to a small tag allow-list by `sanitizeRichText`.

export const SECTION_TYPES = [
  'hero',
  'booking',
  'about',
  'rooms',
  'amenities',
  'gallery',
  'offers',
  'restaurant',
  'attractions',
  'map',
  'reviews',
  'contact',
  'text',
  'cta',
  'blogList',
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const SECTION_LABELS: Record<SectionType, string> = {
  hero: 'Hero banner',
  booking: 'Booking search',
  about: 'About the hotel',
  rooms: 'Rooms & categories',
  amenities: 'Facilities & amenities',
  gallery: 'Photo gallery',
  offers: 'Packages & offers',
  restaurant: 'Restaurant',
  attractions: 'Local attractions',
  map: 'Google Maps location',
  reviews: 'Reviews & testimonials',
  contact: 'Contact & enquiry form',
  text: 'Text block',
  cta: 'Call to action',
  blogList: 'Latest blog posts',
};

export const PAGE_KINDS = [
  'home',
  'about',
  'rooms',
  'facilities',
  'gallery',
  'offers',
  'contact',
  'privacy',
  'cancellation',
  'terms',
  'custom',
] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

export const FONT_CHOICES = [
  'Inter',
  'Poppins',
  'Lato',
  'Montserrat',
  'Nunito',
  'Playfair Display',
  'Cormorant Garamond',
  'Merriweather',
  'Lora',
  'DM Serif Display',
  'Plus Jakarta Sans',
] as const;

export const TEMPLATE_IDS = ['heritage', 'luxury', 'boutique', 'budget', 'resort', 'homestay', 'guesthouse', 'apartment'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const LIMITS = {
  sectionsPerPage: 30,
  pages: 40,
  posts: 200,
  listItems: 40,
  galleryImages: 60,
  richTextChars: 20_000,
  postBodyChars: 60_000,
  shortText: 160,
  mediumText: 600,
  longText: 3000,
  redirects: 100,
  defaultStorageMb: 25,
} as const;

export type SectionStyle = {
  background: 'default' | 'muted' | 'primary' | 'dark';
  paddingY: 'sm' | 'md' | 'lg';
  align: 'left' | 'center';
  hideOnMobile: boolean;
};

export type WebsiteSection = {
  id: string;
  type: SectionType;
  hidden: boolean;
  style: SectionStyle;
  props: Record<string, any>;
};

export type PageSeo = { title: string; description: string; keyword: string; ogImage: string; noindex: boolean };

export type WebsitePage = {
  id: string;
  kind: PageKind;
  slug: string; // '' for home
  title: string;
  navLabel: string;
  showInNav: boolean;
  showInFooter: boolean;
  /** Id of a top-menu page this page sits under as a dropdown item ('' = top level). */
  navParentId: string;
  status: 'draft' | 'published';
  sections: WebsiteSection[];
  seo: PageSeo;
};

export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string;
  coverAlt: string;
  body: string; // sanitized rich text
  author: string;
  status: 'draft' | 'published';
  publishedAt: string;
  seo: PageSeo;
};

export type WebsiteTheme = {
  primary: string;
  accent: string;
  background: string;
  text: string;
  headingFont: string;
  bodyFont: string;
  radius: number;
  buttonStyle: 'solid' | 'outline' | 'pill';
  spacing: 'compact' | 'normal' | 'airy';
};

export type WebsiteSettings = {
  hotelName: string;
  tagline: string;
  logo: string;
  favicon: string;
  phone: string;
  email: string;
  whatsapp: string;
  address: string;
  mapQuery: string;
  social: { facebook: string; instagram: string; youtube: string; twitter: string; tripadvisor: string };
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: string;
  language: 'en' | 'hi';
  currency: 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';
  payment: { payAtHotel: boolean; showUpi: boolean; upiId: string; note: string };
  cookieNotice: { enabled: boolean; text: string };
  whatsappButton: { enabled: boolean; message: string };
  footerText: string;
  /** Extra links (any page path or outside URL) after the page links. */
  navLinks: SiteLink[];
  footerColumns: FooterColumn[];
  announcement: { enabled: boolean; text: string; linkLabel: string; url: string; style: 'primary' | 'accent' | 'dark' };
};

export type SiteLink = { label: string; url: string; newTab: boolean; children?: SiteLink[] };
export type FooterColumn = { heading: string; links: SiteLink[] };

/** Links a hotel types itself. A link with sub-links may have no address of its own (it only opens the dropdown). */
export function normalizeLinks(input: unknown, max: number, withChildren = false): SiteLink[] {
  return list(input, max)
    .map((l: any) => {
      const label = cleanText(l?.label, 30);
      const url = cleanLink(l?.url);
      const children = withChildren ? normalizeLinks(l?.children, 6) : [];
      if (!label || (!url && !children.length)) return null;
      const out: SiteLink = { label, url, newTab: url ? bool(l?.newTab, /^https?:/i.test(url)) : false };
      if (children.length) out.children = children;
      return out;
    })
    .filter(Boolean) as SiteLink[];
}

export function normalizeFooterColumns(input: unknown): FooterColumn[] {
  return list(input, 3)
    .map((col: any) => ({ heading: cleanText(col?.heading, 30), links: normalizeLinks(col?.links, 8) }))
    .filter((col) => col.links.length > 0);
}

export type WebsiteSeoSettings = {
  titleSuffix: string;
  defaultDescription: string;
  defaultOgImage: string;
  googleAnalyticsId: string;
  searchConsoleToken: string;
  noindexSite: boolean;
  redirects: Array<{ from: string; to: string }>;
};

export type WebsiteContent = {
  templateId: TemplateId;
  theme: WebsiteTheme;
  settings: WebsiteSettings;
  seo: WebsiteSeoSettings;
  pages: WebsitePage[];
  posts: BlogPost[];
};

// ---------------------------------------------------------------------------------------------------------
// Primitive helpers
// ---------------------------------------------------------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Plain single-line text: strips control characters and angle brackets' meaning is kept for escaping at render. */
export function cleanText(value: unknown, max: number = LIMITS.shortText): string {
  return String(value ?? '')
    // eslint-disable-next-line no-control-regex -- strips control characters on purpose
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Multi-line plain text (keeps line breaks). */
export function cleanMultiline(value: unknown, max: number = LIMITS.longText): string {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex -- strips control characters on purpose
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

export function slugify(value: unknown, max = 60): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
}

const RESERVED_PAGE_SLUGS = new Set(['blog', 'rooms', 'booking', 'api', 'sitemap.xml', 'robots.txt', 'site', 'admin', 'media']);

export function isReservedPageSlug(slug: string): boolean {
  return RESERVED_PAGE_SLUGS.has(slug);
}

/** Media our server hosts (uploaded through the builder) or an https URL. Never javascript:, data:, svg tricks. */
export function cleanImageUrl(value: unknown): string {
  const v = String(value ?? '').trim();
  if (!v) return '';
  if (/^\/api\/media\/[a-f0-9]{40}$/i.test(v)) return v;
  if (/^https:\/\/[^\s"'<>\\]{3,500}$/i.test(v) && !/^https:\/\/[^/]*@/i.test(v)) return v;
  return '';
}

/**
 * Links: http(s), mailto:, tel:, WhatsApp, or a site-relative path (/rooms, /blog/x, #booking).
 * Anything else (javascript:, data:, vbscript:, protocol-relative //evil) becomes ''.
 */
export function cleanLink(value: unknown): string {
  const v = String(value ?? '').trim();
  if (!v) return '';
  if (/^#[a-z0-9-]{1,40}$/i.test(v)) return v;
  if (/^\/(?!\/)[a-z0-9\-._~/?=&%#]{0,300}$/i.test(v)) return v;
  if (/^https?:\/\/[^\s"'<>\\]{3,500}$/i.test(v)) return v;
  if (/^mailto:[^\s"'<>\\]{3,200}$/i.test(v)) return v;
  if (/^tel:\+?[0-9 ()-]{4,20}$/i.test(v)) return v;
  return '';
}

const pickEnum = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly string[]).includes(String(value)) ? (String(value) as T) : fallback;

const clampNum = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};

const bool = (value: unknown, fallback = false) => (value === undefined || value === null ? fallback : Boolean(value));

let idCounter = 0;
export function newWebsiteId(prefix: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  return `${prefix}-${Date.now().toString(36)}${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const cleanId = (value: unknown, prefix: string) => {
  const v = String(value ?? '').trim();
  return /^[a-z0-9-]{3,60}$/i.test(v) ? v : newWebsiteId(prefix);
};

// ---------------------------------------------------------------------------------------------------------
// Rich text sanitizer (allow-list). Output is safe to put straight into HTML.
// ---------------------------------------------------------------------------------------------------------

const RICH_TAGS = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'hr']);
const VOID_TAGS = new Set(['br', 'img', 'hr']);

export function sanitizeRichText(input: unknown, max: number = LIMITS.richTextChars): string {
  const src = String(input ?? '').slice(0, max * 2);
  let out = '';
  const open: string[] = [];
  const tagRe = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([^<>]*)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  // Drop whole dangerous blocks (content included) before tokenising.
  const cleaned = src
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\s*(script|style|iframe|object|embed|template|noscript|svg|math|textarea|select|xmp)[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|iframe|object|embed|template|noscript|svg|math)\b[^>]*>/gi, '');
  while ((m = tagRe.exec(cleaned))) {
    out += escapeHtml(decodeBasicEntities(cleaned.slice(last, m.index)));
    last = tagRe.lastIndex;
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const attrs = m[3] || '';
    if (!RICH_TAGS.has(tag)) continue;
    if (closing) {
      if (VOID_TAGS.has(tag)) continue;
      const idx = open.lastIndexOf(tag);
      if (idx === -1) continue;
      while (open.length > idx) out += `</${open.pop()}>`;
      continue;
    }
    if (tag === 'a') {
      const href = cleanLink(readAttr(attrs, 'href'));
      if (!href) {
        open.push('span');
        out += '<span>';
        continue;
      }
      const external = /^https?:/i.test(href);
      out += `<a href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener noreferrer nofollow"' : ''}>`;
      open.push('a');
      continue;
    }
    if (tag === 'img') {
      const s = cleanImageUrl(readAttr(attrs, 'src'));
      if (!s) continue;
      out += `<img src="${escapeHtml(s)}" alt="${escapeHtml(cleanText(readAttr(attrs, 'alt'), 160))}" loading="lazy">`;
      continue;
    }
    if (VOID_TAGS.has(tag)) {
      out += `<${tag}>`;
      continue;
    }
    if (open.length >= 20) continue;
    out += `<${tag}>`;
    open.push(tag);
  }
  out += escapeHtml(decodeBasicEntities(cleaned.slice(last)));
  while (open.length) out += `</${open.pop()}>`;
  return out.slice(0, max * 2);
}

function decodeBasicEntities(s: string): string {
  // Text between tags may already contain entities typed by the editor; decode the basic ones so escapeHtml
  // does not double-encode them. Numeric entities are decoded too and then re-escaped (no raw `<` survives).
  return s
    .replace(/&nbsp;/g, '\u00a0')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d{1,6});/g, (_m, d) => safeCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]{1,6});/gi, (_m, h) => safeCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&');
}

function safeCodePoint(cp: number): string {
  if (!Number.isFinite(cp) || cp < 32 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return '';
  return String.fromCodePoint(cp);
}

function readAttr(attrs: string, name: string): string {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`, 'i');
  const m = attrs.match(re);
  if (!m) return '';
  return decodeBasicEntities(m[1] ?? m[2] ?? m[3] ?? '');
}

// ---------------------------------------------------------------------------------------------------------
// Normalisers
// ---------------------------------------------------------------------------------------------------------

export const DEFAULT_THEME: WebsiteTheme = {
  primary: '#1F3A5F',
  accent: '#C9A24A',
  background: '#FFFFFF',
  text: '#1E2430',
  headingFont: 'Playfair Display',
  bodyFont: 'Inter',
  radius: 10,
  buttonStyle: 'solid',
  spacing: 'normal',
};

export function normalizeTheme(input: any, fallback: WebsiteTheme = DEFAULT_THEME): WebsiteTheme {
  const t = input || {};
  const hex = (v: unknown, fb: string) => (HEX.test(String(v || '')) ? String(v).toUpperCase() : fb);
  return {
    primary: hex(t.primary, fallback.primary),
    accent: hex(t.accent, fallback.accent),
    background: hex(t.background, fallback.background),
    text: hex(t.text, fallback.text),
    headingFont: pickEnum(t.headingFont, FONT_CHOICES, fallback.headingFont as any),
    bodyFont: pickEnum(t.bodyFont, FONT_CHOICES, fallback.bodyFont as any),
    radius: clampNum(t.radius, 0, 28, fallback.radius),
    buttonStyle: pickEnum(t.buttonStyle, ['solid', 'outline', 'pill'] as const, fallback.buttonStyle),
    spacing: pickEnum(t.spacing, ['compact', 'normal', 'airy'] as const, fallback.spacing),
  };
}

function normalizeStyle(input: any): SectionStyle {
  const s = input || {};
  return {
    background: pickEnum(s.background, ['default', 'muted', 'primary', 'dark'] as const, 'default'),
    paddingY: pickEnum(s.paddingY, ['sm', 'md', 'lg'] as const, 'md'),
    align: pickEnum(s.align, ['left', 'center'] as const, 'left'),
    hideOnMobile: bool(s.hideOnMobile),
  };
}

const list = (value: unknown, max: number = LIMITS.listItems): any[] => (Array.isArray(value) ? value.slice(0, max) : []);

function normalizeSectionProps(type: SectionType, p: any): Record<string, any> {
  p = p || {};
  const heading = cleanText(p.heading, 140);
  switch (type) {
    case 'hero':
      return {
        heading,
        subheading: cleanText(p.subheading, 300),
        image: cleanImageUrl(p.image),
        imageAlt: cleanText(p.imageAlt, 160),
        ctaLabel: cleanText(p.ctaLabel, 40),
        ctaHref: cleanLink(p.ctaHref),
        overlay: clampNum(p.overlay, 0, 85, 45),
        height: pickEnum(p.height, ['md', 'lg', 'full'] as const, 'lg'),
        showBookingBar: bool(p.showBookingBar, true),
      };
    case 'booking':
      return { heading, note: cleanText(p.note, 300) };
    case 'about':
    case 'restaurant':
      return {
        heading,
        body: sanitizeRichText(p.body, 8000),
        image: cleanImageUrl(p.image),
        imageAlt: cleanText(p.imageAlt, 160),
        imagePosition: pickEnum(p.imagePosition, ['left', 'right'] as const, 'right'),
        timings: type === 'restaurant' ? cleanText(p.timings, 160) : undefined,
        menuLink: type === 'restaurant' ? cleanLink(p.menuLink) : undefined,
      };
    case 'rooms':
      return { heading, intro: cleanText(p.intro, 400), showRates: bool(p.showRates, true), layout: pickEnum(p.layout, ['grid', 'list'] as const, 'grid') };
    case 'amenities':
      return {
        heading,
        intro: cleanText(p.intro, 300),
        items: list(p.items).map((it) => ({ icon: cleanText(it?.icon, 8), label: cleanText(it?.label, 60) })).filter((it) => it.label),
      };
    case 'gallery':
      return {
        heading,
        columns: clampNum(p.columns, 2, 4, 3),
        images: list(p.images, LIMITS.galleryImages)
          .map((it) => ({ src: cleanImageUrl(it?.src), alt: cleanText(it?.alt, 160) }))
          .filter((it) => it.src),
      };
    case 'offers':
      return {
        heading,
        items: list(p.items)
          .map((it) => ({
            title: cleanText(it?.title, 80),
            description: cleanText(it?.description, 400),
            price: cleanText(it?.price, 40),
            validTill: cleanText(it?.validTill, 40),
            image: cleanImageUrl(it?.image),
            ctaLabel: cleanText(it?.ctaLabel, 30),
          }))
          .filter((it) => it.title),
      };
    case 'attractions':
      return {
        heading,
        items: list(p.items)
          .map((it) => ({
            name: cleanText(it?.name, 80),
            distance: cleanText(it?.distance, 40),
            description: cleanText(it?.description, 300),
            image: cleanImageUrl(it?.image),
          }))
          .filter((it) => it.name),
      };
    case 'map':
      return { heading, address: cleanText(p.address, 300), query: cleanText(p.query, 200), height: clampNum(p.height, 220, 600, 360) };
    case 'reviews':
      return {
        heading,
        items: list(p.items)
          .map((it) => ({
            name: cleanText(it?.name, 60),
            rating: clampNum(it?.rating, 1, 5, 5),
            text: cleanText(it?.text, 600),
            source: cleanText(it?.source, 40),
          }))
          .filter((it) => it.name && it.text),
      };
    case 'contact':
      return { heading, intro: cleanText(p.intro, 300), showForm: bool(p.showForm, true), showDetails: bool(p.showDetails, true) };
    case 'text':
      return { heading, body: sanitizeRichText(p.body) };
    case 'cta':
      return { heading, text: cleanText(p.text, 300), ctaLabel: cleanText(p.ctaLabel, 40), ctaHref: cleanLink(p.ctaHref) };
    case 'blogList':
      return { heading, count: clampNum(p.count, 1, 12, 3) };
  }
}

export function normalizeSection(input: any): WebsiteSection | null {
  const type = String(input?.type || '') as SectionType;
  if (!SECTION_TYPES.includes(type)) return null;
  const props = normalizeSectionProps(type, input?.props);
  // Small label shown above the heading (e.g. "BOOK DIRECT PRIVILEGES"), any section.
  props.eyebrow = cleanText(input?.props?.eyebrow, 60) || undefined;
  for (const k of Object.keys(props)) if (props[k] === undefined) delete props[k];
  return { id: cleanId(input?.id, 'sec'), type, hidden: bool(input?.hidden), style: normalizeStyle(input?.style), props };
}

export function normalizeSeo(input: any): PageSeo {
  const s = input || {};
  return {
    title: cleanText(s.title, 70),
    description: cleanText(s.description, 170),
    keyword: cleanText(s.keyword, 60),
    ogImage: cleanImageUrl(s.ogImage),
    noindex: bool(s.noindex),
  };
}

export function normalizePage(input: any): WebsitePage {
  const kind = pickEnum(input?.kind, PAGE_KINDS, 'custom');
  const title = cleanText(input?.title, 80) || 'Untitled page';
  let slug = kind === 'home' ? '' : slugify(input?.slug || title) || slugify(title) || 'page';
  if (kind !== 'home' && isReservedPageSlug(slug)) slug = `${slug}-page`;
  const sections = list(input?.sections, LIMITS.sectionsPerPage)
    .map(normalizeSection)
    .filter(Boolean) as WebsiteSection[];
  return {
    id: cleanId(input?.id, 'pg'),
    kind,
    slug,
    title,
    navLabel: cleanText(input?.navLabel, 30) || title,
    showInNav: bool(input?.showInNav, true),
    showInFooter: bool(input?.showInFooter, true),
    navParentId: kind === 'home' ? '' : String(input?.navParentId || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40),
    status: pickEnum(input?.status, ['draft', 'published'] as const, 'published'),
    sections,
    seo: normalizeSeo(input?.seo),
  };
}

export function normalizePost(input: any): BlogPost {
  const title = cleanText(input?.title, 120) || 'Untitled post';
  const publishedAt = /^\d{4}-\d{2}-\d{2}/.test(String(input?.publishedAt || '')) ? String(input.publishedAt).slice(0, 10) : '';
  return {
    id: cleanId(input?.id, 'post'),
    slug: slugify(input?.slug || title) || 'post',
    title,
    excerpt: cleanText(input?.excerpt, 300),
    coverImage: cleanImageUrl(input?.coverImage),
    coverAlt: cleanText(input?.coverAlt, 160),
    body: sanitizeRichText(input?.body, LIMITS.postBodyChars),
    author: cleanText(input?.author, 60),
    status: pickEnum(input?.status, ['draft', 'published'] as const, 'draft'),
    publishedAt,
    seo: normalizeSeo(input?.seo),
  };
}

const cleanPhone = (v: unknown) => cleanText(v, 20).replace(/[^0-9+ ()-]/g, '');
const cleanEmail = (v: unknown) => {
  const e = cleanText(v, 120);
  return /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(e) ? e : '';
};
const cleanTime = (v: unknown, fb: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : fb);

export function normalizeSettings(input: any): WebsiteSettings {
  const s = input || {};
  const social = s.social || {};
  const socialUrl = (v: unknown) => {
    const l = cleanLink(v);
    return /^https:\/\//i.test(l) ? l : '';
  };
  return {
    hotelName: cleanText(s.hotelName, 100),
    tagline: cleanText(s.tagline, 160),
    logo: cleanImageUrl(s.logo),
    favicon: cleanImageUrl(s.favicon),
    phone: cleanPhone(s.phone),
    email: cleanEmail(s.email),
    whatsapp: cleanPhone(s.whatsapp),
    address: cleanText(s.address, 300),
    mapQuery: cleanText(s.mapQuery, 200),
    social: {
      facebook: socialUrl(social.facebook),
      instagram: socialUrl(social.instagram),
      youtube: socialUrl(social.youtube),
      twitter: socialUrl(social.twitter),
      tripadvisor: socialUrl(social.tripadvisor),
    },
    checkInTime: cleanTime(s.checkInTime, '12:00'),
    checkOutTime: cleanTime(s.checkOutTime, '11:00'),
    cancellationPolicy: cleanMultiline(s.cancellationPolicy, 2000),
    language: pickEnum(s.language, ['en', 'hi'] as const, 'en'),
    currency: pickEnum(s.currency, ['INR', 'USD', 'EUR', 'GBP', 'AED'] as const, 'INR'),
    payment: {
      payAtHotel: bool(s.payment?.payAtHotel, true),
      showUpi: bool(s.payment?.showUpi),
      upiId: /^[a-z0-9._-]{2,60}@[a-z0-9.-]{2,40}$/i.test(String(s.payment?.upiId || '').trim()) ? String(s.payment.upiId).trim() : '',
      note: cleanText(s.payment?.note, 300),
    },
    cookieNotice: { enabled: bool(s.cookieNotice?.enabled), text: cleanText(s.cookieNotice?.text, 300) },
    whatsappButton: { enabled: bool(s.whatsappButton?.enabled, true), message: cleanText(s.whatsappButton?.message, 200) },
    footerText: cleanText(s.footerText, 300),
    navLinks: normalizeLinks(s.navLinks, 4, true),
    footerColumns: normalizeFooterColumns(s.footerColumns),
    announcement: {
      enabled: bool(s.announcement?.enabled),
      text: cleanText(s.announcement?.text, 140),
      linkLabel: cleanText(s.announcement?.linkLabel, 30),
      url: cleanLink(s.announcement?.url),
      style: pickEnum(s.announcement?.style, ['primary', 'accent', 'dark'] as const, 'primary'),
    },
  };
}

export function normalizeSeoSettings(input: any): WebsiteSeoSettings {
  const s = input || {};
  const seen = new Set<string>();
  const redirects = list(s.redirects, LIMITS.redirects)
    .map((r) => {
      const from = String(r?.from || '').trim();
      const to = cleanLink(r?.to);
      if (!/^\/[a-z0-9\-._~/]{1,200}$/i.test(from) || !to || from === to) return null;
      if (seen.has(from.toLowerCase())) return null;
      seen.add(from.toLowerCase());
      return { from, to };
    })
    .filter(Boolean) as Array<{ from: string; to: string }>;
  return {
    titleSuffix: cleanText(s.titleSuffix, 60),
    defaultDescription: cleanText(s.defaultDescription, 170),
    defaultOgImage: cleanImageUrl(s.defaultOgImage),
    googleAnalyticsId: /^G-[A-Z0-9]{4,15}$/.test(String(s.googleAnalyticsId || '').trim()) ? String(s.googleAnalyticsId).trim() : '',
    searchConsoleToken: /^[A-Za-z0-9_-]{10,100}$/.test(String(s.searchConsoleToken || '').trim()) ? String(s.searchConsoleToken).trim() : '',
    noindexSite: bool(s.noindexSite),
    redirects,
  };
}

/**
 * Full normalisation of a website. Guarantees: exactly one home page (first), unique page slugs, unique post
 * slugs, size limits, every value from an allow-list or escaped at render.
 */
export function normalizeWebsiteContent(input: any): WebsiteContent {
  const c = input || {};
  const templateId = pickEnum(c.templateId, TEMPLATE_IDS, 'boutique');
  let pages = list(c.pages, LIMITS.pages).map(normalizePage);
  const homeIdx = pages.findIndex((p) => p.kind === 'home');
  if (homeIdx === -1) {
    pages.unshift(normalizePage({ kind: 'home', title: 'Home', sections: [] }));
  } else {
    const [home] = pages.splice(homeIdx, 1);
    home.status = 'published';
    pages = [home, ...pages.filter((p) => p.kind !== 'home')];
  }
  const usedSlugs = new Set<string>(['']);
  for (const p of pages.slice(1)) {
    let s = p.slug || 'page';
    let n = 2;
    while (usedSlugs.has(s)) s = `${p.slug}-${n++}`;
    p.slug = s;
    usedSlugs.add(s);
  }
  const usedIds = new Set<string>();
  for (const p of pages) {
    if (usedIds.has(p.id)) p.id = newWebsiteId('pg');
    usedIds.add(p.id);
  }
  // Dropdown parents: one level only, the parent must be another top-level page.
  const byId = new Map(pages.map((p) => [p.id, p]));
  for (const p of pages) {
    const parent = p.navParentId ? byId.get(p.navParentId) : undefined;
    if (!parent || parent === p || parent.navParentId) p.navParentId = '';
  }
  for (const p of pages) {
    if (p.navParentId && pages.some((x) => x.navParentId === p.id)) p.navParentId = '';
  }
  const posts = list(c.posts, LIMITS.posts).map(normalizePost);
  const usedPostSlugs = new Set<string>();
  for (const p of posts) {
    let s = p.slug;
    let n = 2;
    while (usedPostSlugs.has(s)) s = `${p.slug}-${n++}`;
    p.slug = s;
    usedPostSlugs.add(s);
  }
  return {
    templateId,
    theme: normalizeTheme(c.theme),
    settings: normalizeSettings(c.settings),
    seo: normalizeSeoSettings(c.seo),
    pages,
    posts,
  };
}

/** Every image URL used by a website (for storage accounting and media ownership checks). */
export function collectImageUrls(content: WebsiteContent): string[] {
  const out = new Set<string>();
  const add = (v: unknown) => {
    if (typeof v === 'string' && v) out.add(v);
  };
  add(content.settings.logo);
  add(content.settings.favicon);
  add(content.seo.defaultOgImage);
  const walk = (v: any, depth = 0) => {
    if (depth > 6 || v == null) return;
    if (typeof v === 'string') {
      if (/^\/api\/media\/|^https:\/\//.test(v) && /\.(png|jpe?g|webp|gif)$|\/api\/media\//i.test(v)) out.add(v);
      const imgRe = /<img src="([^"]+)"/g;
      let m: RegExpExecArray | null;
      while ((m = imgRe.exec(v))) out.add(m[1]);
      return;
    }
    if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
    else if (typeof v === 'object') Object.values(v).forEach((x) => walk(x, depth + 1));
  };
  walk(content.pages);
  walk(content.posts);
  return Array.from(out);
}

/** Subdomain label rules for <slug>.directstay.online. */
export const RESERVED_SUBDOMAINS = new Set([
  'www', 'api', 'app', 'admin', 'superadmin', 'mail', 'smtp', 'ftp', 'sites', 'site', 'static', 'cdn', 'media',
  'status', 'help', 'support', 'docs', 'blog', 'dev', 'staging', 'test', 'demo', 'directstay', 'book', 'booking',
]);

export function validateSiteSlug(value: unknown): { slug?: string; error?: string } {
  const s = String(value ?? '').trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(s)) {
    return { error: 'Use 3–40 small letters, numbers or hyphens (no hyphen at the start or end).' };
  }
  if (s.includes('--')) return { error: 'Do not use two hyphens together.' };
  if (RESERVED_SUBDOMAINS.has(s)) return { error: 'This name is reserved. Please choose another.' };
  return { slug: s };
}

/** Custom domain (hotelname.com, www.hotelname.com, book.hotelname.in). */
export function validateCustomDomain(value: unknown): { host?: string; error?: string } {
  const h = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '');
  if (!h) return { error: 'Enter a domain like hotelname.com' };
  if (h.length > 200 || !/^(?=.{4,200}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(h)) {
    return { error: 'That does not look like a domain. Example: hotelname.com or www.hotelname.com' };
  }
  if (h === 'directstay.online' || h.endsWith('.directstay.online')) {
    return { error: 'DirectStay addresses are given automatically. Enter your own domain here.' };
  }
  if (/^(localhost|.*\.local|.*\.internal|.*\.test|.*\.example)$/.test(h)) return { error: 'This domain cannot be used.' };
  return { host: h };
}
