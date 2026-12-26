// Search-engine and AI-crawler output of the DirectStay public website (directstay.online).
//
// The API puts this into the HTML of every public page, so the page can be read without JavaScript:
// <head> meta (title, description, canonical, Open Graph, verification codes, GA4), JSON-LD structured data,
// and a readable copy of the page in <div id="root"> that the web app replaces when it starts.
// The same module builds /llms.txt, the default /robots.txt and the sitemap entries.
//
// Everything editable comes from SuperAdmin (systemWebsite, pricing cards, blogs). Nothing here reads hotel data.
import { escapeHtml, sanitizeRichText } from '../website/model';
import { LANDING_PAGES, findLandingPage, type LandingFaq, type LandingPage } from './landingPages';
import { resolveHomeVideo, type HomeVideo } from './homeVideo';

export const DEFAULT_SITE_URL = 'https://directstay.online';
/** Date the built-in page copy last changed (sitemap lastmod for static pages). */
export const PUBLIC_CONTENT_UPDATED = '2026-12-25';

// ---------------------------------------------------------------------------------------------------------
// Data from SuperAdmin
// ---------------------------------------------------------------------------------------------------------

export interface PublicPlan {
  key: string;
  name: string;
  price: number;
  /** e.g. "per month", "for 7 days" */
  period: string;
  /** GST % added on top; null when the card does not say. */
  gstRate: number | null;
  /** price + GST, rounded to paise; null when the GST rate is unknown. */
  total: number | null;
  regularPrice: number | null;
  /** Yearly renewal price when the card says "renewal ₹…" (first-year offer plans). */
  renewalPrice: number | null;
  description: string;
  features: string[];
  badge: string;
}

export interface PublicVideo {
  title: string;
  description: string;
  url: string;
  embedUrl: string;
  thumbnailUrl: string;
  uploadDate: string;
  duration: string;
}

export interface PublicBlog {
  slug: string;
  title: string;
  summary: string;
  content: string;
  author: string;
  publishedAt: string;
  updatedAt: string;
  imageUrl: string;
  imageAlt: string;
  category: string;
  tags: string[];
  seo: Record<string, any>;
}

export interface PublicSiteData {
  siteUrl: string;
  businessName: string;
  supportPhone: string;
  supportEmail: string;
  whatsappNumber: string;
  address: string;
  logoUrl: string;
  defaultOgImage: string;
  plans: PublicPlan[];
  homeFaqs: LandingFaq[];
  featureCards: Array<{ title: string; description: string; bullets: string[] }>;
  /** Real client reviews entered in SuperAdmin (Website CMS -> Client Testimonials). rating 0 = no rating given. */
  testimonials: Array<{ authorName: string; hotelName: string; content: string; rating: number }>;
  testimonialsHeading: string;
  testimonialsSubtitle: string;
  blogs: PublicBlog[];
  seo: {
    googleSiteVerification: string;
    bingSiteVerification: string;
    googleAnalyticsId: string;
    indexNowKey: string;
    robotsTxt: string;
    llmsTxt: string;
    sitemapEnabled: boolean;
    sameAs: string[];
    videos: PublicVideo[];
    pageSeoOverrides: Record<string, any>;
  };
  /** Product video shown on the home page (null when switched off). */
  homeVideo: HomeVideo | null;
}

export interface PublicSiteInput {
  systemWebsite?: any;
  packages?: any[];
}

const str = (v: unknown, max = 2000): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Is a blog post / custom page live? The SuperAdmin list's Publish switch used to change only the `published`
 * flag and leave `status` as it was, and the website shows posts by that flag. So the flag decides when it is
 * set; `status` decides only when the flag is missing. A scheduled post goes live at its time unless it was
 * published by hand earlier.
 */
export function isPublishedCmsItem(item: any, nowMs: number = Date.now()): boolean {
  if (!item || typeof item !== 'object') return false;
  const status = String(item.status || '');
  if (status === 'scheduled' && item.published !== true) {
    const ts = item.scheduledAt ? new Date(item.scheduledAt).getTime() : NaN;
    return !Number.isNaN(ts) && ts <= nowMs;
  }
  if (item.published === true) return true;
  if (item.published === false) return false;
  return status === 'published';
}

function parseRupees(text: unknown): number | null {
  const m = /(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i.exec(String(text ?? ''));
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function periodFromText(text: string, planKey: string): string {
  const t = text.replace(/^[\s/]+/, '').trim().toLowerCase();
  if (!t) {
    if (planKey === 'Monthly') return 'per month';
    if (planKey === 'Yearly') return 'per year';
    if (planKey === 'HalfYearly') return 'per 6 months';
    return '';
  }
  if (/^(month|mo)\b/.test(t)) return 'per month';
  if (/^(year|yr|annum)\b/.test(t)) return 'per year';
  if (/^6\s*months?/.test(t)) return 'per 6 months';
  return `for ${t}`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Plans as shown on the pricing page (SuperAdmin pricing cards), else the active SaaS packages. */
export function buildPublicPlans(systemWebsite: any, packages: any[]): PublicPlan[] {
  const cards: any[] = Array.isArray(systemWebsite?.pricingCards) ? systemWebsite.pricingCards : [];
  const plans: PublicPlan[] = [];
  for (const c of cards) {
    if (!c || !str(c.title)) continue;
    const price = parseRupees(c.priceText);
    if (price === null) continue;
    const gstText = str(c.gstText);
    const pct = /([0-9]+(?:\.[0-9]+)?)\s*%/.exec(gstText);
    let gstRate: number | null = pct ? Number(pct[1]) : null;
    if (gstRate === null && (price === 0 || /^0+$/.test(gstText))) gstRate = 0;
    const regular = /regular[^₹0-9]*₹?\s*([0-9][0-9,]*)/i.exec(gstText + ' ' + str(c.description));
    const renewal = /renewal[^₹0-9]*₹?\s*([0-9][0-9,]*)/i.exec(gstText + ' ' + str(c.description));
    plans.push({
      key: str(c.planKey || c.id, 40),
      name: str(c.title, 120),
      price,
      period: periodFromText(str(c.periodText, 40), str(c.planKey, 40)),
      gstRate,
      total: gstRate === null ? null : round2(price * (1 + gstRate / 100)),
      regularPrice: regular ? Number(regular[1].replace(/,/g, '')) : null,
      renewalPrice: renewal ? Number(renewal[1].replace(/,/g, '')) : null,
      description: str(c.description, 400),
      features: (Array.isArray(c.features) ? c.features : []).map((f: unknown) => str(f, 200)).filter(Boolean).slice(0, 20),
      badge: str(c.badgeText, 60),
    });
  }
  if (plans.length > 0) return plans;
  for (const p of Array.isArray(packages) ? packages : []) {
    if (!p || p.isActive === false || !str(p.name)) continue;
    const gstRate = Number.isFinite(Number(p.gstRate)) ? Number(p.gstRate) : 18;
    const yearly = p.billingCycle === 'Yearly' || (p.billingCycle !== 'Monthly' && Number(p.priceYearly) > 0 && !(Number(p.priceMonthly) > 0));
    const price = Number(yearly ? p.priceYearly : p.priceMonthly);
    if (!Number.isFinite(price)) continue;
    plans.push({
      key: str(p.code || p.id, 40),
      name: str(p.name, 120),
      price,
      period: yearly ? 'per year' : 'per month',
      gstRate,
      total: round2(price * (1 + gstRate / 100)),
      regularPrice: Number(p.regularPriceYearly) > 0 ? Number(p.regularPriceYearly) : null,
      renewalPrice: null,
      description: str(p.description || p.tagline, 400),
      features: (Array.isArray(p.features) ? p.features : []).map((f: unknown) => str(f, 200)).filter(Boolean).slice(0, 20),
      badge: str(p.badge, 60),
    });
  }
  return plans;
}

export function formatInr(n: number): string {
  const fixed = Math.abs(n % 1) > 0.0001;
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: fixed ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** One line per plan: "Monthly Pack: ₹1,899 per month + 18% GST (₹2,240.82 including GST)". */
export function describePlan(p: PublicPlan): string {
  let s = `${p.name}: ${formatInr(p.price)}${p.period ? ` ${p.period}` : ''}`;
  if (p.price > 0 && p.gstRate !== null && p.gstRate > 0 && p.total !== null) {
    s += ` + ${p.gstRate}% GST (${formatInr(p.total)} including GST)`;
  } else if (p.price > 0 && p.gstRate === null) {
    s += ' + GST';
  }
  if (p.price > 0 && p.regularPrice !== null && p.regularPrice > p.price) {
    s += ` for the first year (regular ${formatInr(p.regularPrice)}, save ${formatInr(p.regularPrice - p.price)})`;
  }
  if (p.price > 0 && p.renewalPrice !== null && p.renewalPrice > 0) {
    s += `, annual renewal ${formatInr(p.renewalPrice)}`;
  }
  return s;
}

/**
 * What a SuperAdmin pricing card should show next to its price. The "(Total ₹…)" in the typed GST text is
 * recalculated from the price and GST rate, and the discount badge comes from the regular price, so a typo in
 * the card text cannot show a wrong total or discount on the website.
 */
export function pricingCardDisplay(card: any): {
  gstLine: string;
  regularPrice: number | null;
  discountPercent: number | null;
  saveAmount: number | null;
} {
  const plan = buildPublicPlans({ pricingCards: [card] }, [])[0];
  const raw = str(card?.gstText, 300);
  if (!plan) return { gstLine: raw, regularPrice: null, discountPercent: null, saveAmount: null };
  let gstLine = raw;
  if (plan.total !== null && plan.price > 0 && plan.gstRate) {
    const totalText = `Total ${formatInr(plan.total)}`;
    gstLine = /total\s*[:=]?\s*₹?\s*[0-9][0-9,]*(?:\.[0-9]+)?/i.test(raw)
      ? raw.replace(/total\s*[:=]?\s*₹?\s*[0-9][0-9,]*(?:\.[0-9]+)?/i, totalText)
      : raw;
  }
  const regularPrice = plan.regularPrice && plan.regularPrice > plan.price ? plan.regularPrice : null;
  const discountPercent = regularPrice ? Math.round(((regularPrice - plan.price) / regularPrice) * 100) : null;
  // The card shows the regular price struck through next to the price, so it is not repeated in the GST line.
  if (regularPrice) gstLine = gstLine.replace(/regular\s*price\s*:?\s*₹?\s*[0-9][0-9,]*\s*(?:[•|,;-]\s*)?/i, '').trim();
  return { gstLine, regularPrice, discountPercent, saveAmount: regularPrice ? regularPrice - plan.price : null };
}

export function plansSummaryText(plans: PublicPlan[], siteUrl: string): string {
  const link = `${siteUrl}/pricing/`;
  if (plans.length === 0) return `Current plans and prices are listed on the pricing page: ${link}`;
  return `${plans.map(describePlan).join('; ')}. There is no commission on bookings. Current prices: ${link}`;
}

function cleanVideoUrl(v: unknown): string {
  const s = str(v, 500);
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
}

function youtubeEmbed(url: string): string {
  const m = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/.exec(url);
  return m ? `https://www.youtube.com/embed/${m[1]}` : '';
}

function absoluteUrl(siteUrl: string, v: unknown): string {
  const s = str(v, 800);
  if (!s || /^data:/i.test(s)) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('/')) return `${siteUrl}${s}`;
  return '';
}

export function buildPublicSiteData(input: PublicSiteInput, nowMs: number = Date.now()): PublicSiteData {
  const sw = input?.systemWebsite && typeof input.systemWebsite === 'object' ? input.systemWebsite : {};
  const seo = sw.seoSettings && typeof sw.seoSettings === 'object' ? sw.seoSettings : {};
  const siteUrl = (str(seo.siteUrl, 200) || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const faqItems: LandingFaq[] = (Array.isArray(seo.faqSchemaItems) ? seo.faqSchemaItems : [])
    .map((f: any) => ({ q: str(f?.q, 300), a: str(f?.a, 1500) }))
    .filter((f: LandingFaq) => f.q && f.a);
  const videos: PublicVideo[] = (Array.isArray(seo.videos) ? seo.videos : [])
    .map((v: any) => {
      const url = cleanVideoUrl(v?.url);
      return {
        title: str(v?.title, 200),
        description: str(v?.description, 800),
        url,
        embedUrl: cleanVideoUrl(v?.embedUrl) || youtubeEmbed(url),
        thumbnailUrl: absoluteUrl(siteUrl, v?.thumbnailUrl),
        uploadDate: /^\d{4}-\d{2}-\d{2}/.test(str(v?.uploadDate)) ? str(v?.uploadDate, 30) : '',
        duration: /^P(T?[0-9HMS.]+)$/i.test(str(v?.duration)) ? str(v?.duration, 20) : '',
      };
    })
    .filter((v: PublicVideo) => v.url && v.title && v.thumbnailUrl && v.uploadDate);
  const blogs: PublicBlog[] = (Array.isArray(sw.blogs) ? sw.blogs : [])
    .filter((b: any) => b && str(b.title) && isPublishedCmsItem(b, nowMs) && b.seo?.robotsIndex !== 'noindex')
    .map((b: any) => ({
      slug: str(b.slug || b.id, 200).replace(/^\/+|\/+$/g, ''),
      title: str(b.title, 300),
      summary: str(b.summary, 600),
      content: String(b.content ?? '').slice(0, 60_000),
      author: str(b.author, 120) || 'DirectStay Team',
      publishedAt: str(b.publishedAt, 40),
      updatedAt: str(b.updatedAt || b.publishedAt, 40),
      imageUrl: absoluteUrl(siteUrl, b.imageUrl),
      imageAlt: str(b.featuredImageAlt, 200) || str(b.title, 200),
      category: str(b.category, 80),
      tags: (Array.isArray(b.tags) ? b.tags : []).map((t: unknown) => str(t, 60)).filter(Boolean).slice(0, 12),
      seo: b.seo && typeof b.seo === 'object' ? b.seo : {},
    }))
    .filter((b: PublicBlog) => /^[a-z0-9][a-z0-9-]*$/i.test(b.slug));
  return {
    siteUrl,
    businessName: str(seo.organizationName, 120) || str(sw.businessName, 120) || 'DirectStay',
    supportPhone: str(seo.organizationPhone, 40) || str(sw.supportPhone, 40),
    supportEmail: str(seo.organizationEmail, 120) || str(sw.supportEmail, 120),
    whatsappNumber: str(sw.whatsappNumber, 40),
    address: str(sw.contactAddress, 300),
    logoUrl: absoluteUrl(siteUrl, seo.organizationLogo) || absoluteUrl(siteUrl, sw.logoUrl) || `${siteUrl}/favicon.svg`,
    defaultOgImage: absoluteUrl(siteUrl, seo.defaultOgImage) || `${siteUrl}/hero-resort.jpg`,
    plans: buildPublicPlans(sw, Array.isArray(input?.packages) ? input.packages : []),
    homeFaqs: faqItems,
    featureCards: (Array.isArray(sw.featureCards) ? sw.featureCards : [])
      .map((c: any) => ({
        title: str(c?.title, 120),
        description: str(c?.description, 600),
        bullets: (Array.isArray(c?.bullets) ? c.bullets : []).map((b: unknown) => str(b, 200)).filter(Boolean).slice(0, 8),
      }))
      .filter((c: { title: string }) => c.title),
    testimonials: (Array.isArray(sw.testimonials) ? sw.testimonials : [])
      .map((t: any) => ({
        authorName: str(t?.authorName, 120),
        hotelName: str(t?.hotelName, 160),
        content: str(t?.content, 1200),
        // 0 = the client gave no rating; never shown as stars.
        rating: Math.max(0, Math.min(5, Math.round(Number(t?.rating) || 0))),
      }))
      .filter((t: { authorName: string; content: string }) => t.authorName && t.content)
      .slice(0, 24),
    testimonialsHeading: str(sw.testimonialsHeading, 160),
    testimonialsSubtitle: str(sw.testimonialsSubtitle, 300),
    blogs,
    seo: {
      googleSiteVerification: str(seo.googleSiteVerification, 200).replace(/[^A-Za-z0-9_-]/g, ''),
      bingSiteVerification: str(seo.bingSiteVerification, 200).replace(/[^A-Za-z0-9_-]/g, ''),
      googleAnalyticsId: /^(G|GT|AW)-[A-Z0-9]{4,20}$/i.test(str(seo.googleAnalyticsId)) ? str(seo.googleAnalyticsId) : '',
      indexNowKey: /^[A-Za-z0-9-]{8,128}$/.test(str(seo.indexNowKey)) ? str(seo.indexNowKey) : '',
      robotsTxt: String(seo.robotsTxt ?? '').trim().slice(0, 20_000),
      llmsTxt: String(seo.llmsTxt ?? '').trim().slice(0, 60_000),
      sitemapEnabled: seo.sitemapEnabled !== false,
      sameAs: (Array.isArray(seo.sameAs) ? seo.sameAs : []).map(cleanVideoUrl).filter(Boolean).slice(0, 12),
      videos,
      pageSeoOverrides: seo.pageSeoOverrides && typeof seo.pageSeoOverrides === 'object' ? seo.pageSeoOverrides : {},
    },
    homeVideo: resolveHomeVideo(sw),
  };
}

/**
 * /blog/<slug> with no published post of that slug at all (a published post set to noindex still exists and is
 * served as before). `blogs` is the raw SuperAdmin blog list.
 */
export function isMissingBlogPostPath(pathname: string, blogs: unknown, nowMs: number = Date.now()): boolean {
  const m = /^\/blog\/([^/]+)\/?$/i.exec(String(pathname || ''));
  if (!m) return false;
  let slug = '';
  try {
    slug = decodeURIComponent(m[1]).toLowerCase();
  } catch {
    return true;
  }
  const list = Array.isArray(blogs) ? blogs : [];
  return !list.some(
    (b: any) =>
      b &&
      String(b.slug || b.id || '').replace(/^\/+|\/+$/g, '').toLowerCase() === slug &&
      isPublishedCmsItem(b, nowMs)
  );
}

/** Another host serving the same pages (for example the staging site) must not be indexed. */
export function isCanonicalHost(requestHost: string, siteUrl: string): boolean {
  const h = String(requestHost || '').toLowerCase().replace(/:\d+$/, '');
  if (!h || h === 'localhost' || /^[\d.]+$/.test(h) || h.startsWith('[') || h.endsWith('.local')) return true;
  let canonical = '';
  try {
    canonical = new URL(siteUrl).hostname.toLowerCase();
  } catch {
    return true;
  }
  return h === canonical || h === `www.${canonical}` || `www.${h}` === canonical;
}

// ---------------------------------------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------------------------------------

export interface CorePage {
  key: string;
  path: string;
  title: string;
  description: string;
  keywords: string;
  h1: string;
  breadcrumb: string;
  paragraphs: string[];
  changefreq: string;
  priority: string;
  /** Not one of the main product pages (legal pages): left out of llms.txt's main lists. */
  secondary?: boolean;
}

export const CORE_PAGES: CorePage[] = [
  {
    key: 'home',
    path: '/',
    title: 'Hotel Management Software & PMS for Hotels | DirectStay',
    description:
      'Manage hotel reservations, room inventory, check-ins, billing and reports with DirectStay PMS. Start your 7-day free trial today.',
    keywords:
      'Hotel Management Software, Hotel PMS Software, Property Management System for Hotels, Hotel Reservation Software, Hotel Billing Software',
    h1: 'Hotel Management Software to Simplify Your Hotel Operations',
    breadcrumb: 'Home',
    paragraphs: [
      'Manage reservations, front-desk operations, housekeeping, guest records, billing and hotel reporting from one platform with DirectStay PMS.',
    ],
    changefreq: 'daily',
    priority: '1.0',
  },
  {
    key: 'features',
    path: '/features/',
    title: 'Hotel PMS Features for Modern Hotels | DirectStay',
    description:
      'Explore DirectStay PMS features for hotel reservations, room management, check-ins, billing, invoicing and reports in one platform.',
    keywords: 'Hotel PMS Features, Hotel Management Software Features, Front Desk Software, Hotel Room Management Software',
    h1: 'Hotel Management Software Features',
    breadcrumb: 'Features',
    paragraphs: [
      'DirectStay brings the front desk, restaurant, housekeeping and accounts of a hotel into one cloud system that staff can use from a phone or a computer.',
    ],
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    key: 'pricing',
    path: '/pricing/',
    title: 'Hotel PMS Pricing Plans | DirectStay',
    description:
      'Explore DirectStay PMS pricing plans for hotels. Compare features, choose the right subscription and start your 7-day free trial.',
    keywords: 'Hotel Management Software Pricing, Hotel PMS Subscription Plans, Hotel Software Cost India',
    h1: 'Simple and Transparent Hotel PMS Pricing',
    breadcrumb: 'Pricing',
    paragraphs: ['Flat subscription plans in Indian Rupees, with no commission on bookings. GST is added as shown for each plan.'],
    changefreq: 'weekly',
    priority: '0.95',
  },
  {
    key: 'free-trial',
    path: '/free-trial/',
    title: 'Try Hotel Management Software Free for 7 Days | DirectStay',
    description:
      'Try DirectStay hotel management software free for 7 days. Explore hotel operations, reservations, billing and reporting before subscribing.',
    keywords: 'Free Hotel Management Software Trial, 7-Day Free Hotel PMS Trial, Try Hotel PMS Software Free',
    h1: 'Start Your 7-Day Free Trial of DirectStay PMS',
    breadcrumb: '7-Day Free Trial',
    paragraphs: [
      'Register your property in a few minutes, add your rooms and test reservations, check-in, billing and reports with your own team. No card is needed to start the trial.',
    ],
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    key: 'gallery',
    path: '/gallery/',
    title: 'Hotel PMS Admin Panel Screenshots & Product Demo Gallery | DirectStay',
    description:
      'Explore screenshots and product walkthroughs of the DirectStay PMS admin panel: room rack, front desk check-in, GST billing, restaurant POS and finance.',
    keywords: 'Hotel PMS Admin Panel Demo, Hotel Software Screenshots, DirectStay Gallery',
    h1: 'DirectStay PMS Screenshots and Demo',
    breadcrumb: 'Product Gallery & Demo',
    paragraphs: ['Screens from the DirectStay admin panel used by hotel front desks every day.'],
    changefreq: 'weekly',
    priority: '0.85',
  },
  {
    key: 'blog',
    path: '/blog/',
    title: 'Hospitality & Hotel Tech Blog | DirectStay Hotel PMS Guides',
    description:
      'Guides for hotel owners on GST billing, direct bookings, front-desk processes and hotel software from the DirectStay team.',
    keywords: 'Hotel Management Blog, Hotel PMS Guides, Hotel GST Invoicing Tips, Direct Hotel Booking Strategies',
    h1: 'DirectStay Hospitality & Hotel Management Blog',
    breadcrumb: 'Blog',
    paragraphs: ['Practical articles for hotel owners and managers.'],
    changefreq: 'weekly',
    priority: '0.85',
  },
  {
    key: 'about',
    path: '/about/',
    title: 'About DirectStay | Hotel Management Software',
    description:
      'DirectStay builds cloud hotel management software for hotels, lodges and homestays in India, with GST billing, guest registration and reports.',
    keywords: 'About DirectStay, Hotel Software Company India, DirectStay PMS',
    h1: 'About DirectStay PMS',
    breadcrumb: 'About Us',
    paragraphs: [
      'DirectStay is a hotel management software company from India. We build one system for the front desk, restaurant and accounts of independent hotels, lodges, resorts and homestays.',
    ],
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    key: 'contact',
    path: '/contact/',
    title: 'Contact DirectStay PMS | Hotel Software Demo and Support',
    description:
      'Contact DirectStay PMS for product demonstrations, subscription enquiries, onboarding and hotel management software support.',
    keywords: 'Contact DirectStay PMS, Book Hotel PMS Demo, Hotel Software Support India',
    h1: 'Contact DirectStay PMS',
    breadcrumb: 'Contact Us',
    paragraphs: ['Call, WhatsApp or email us for a free demo, onboarding help or support.'],
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    key: 'privacy-policy',
    path: '/privacy-policy/',
    title: 'Privacy Policy | DirectStay Hotel Management Software (PMS)',
    description: 'How DirectStay PMS protects hotel and guest data, including tenant data isolation and guest ID document privacy.',
    keywords: 'DirectStay Privacy Policy, Hotel Guest Data Privacy',
    h1: 'Privacy Policy — DirectStay PMS',
    breadcrumb: 'Privacy Policy',
    paragraphs: ['This page explains what data DirectStay stores for hotels and their guests, and how it is protected.'],
    changefreq: 'yearly',
    priority: '0.5',
    secondary: true,
  },
  {
    key: 'terms-and-conditions',
    path: '/terms-and-conditions/',
    title: 'Terms & Conditions | DirectStay Hotel Management Software (PMS)',
    description: 'Terms and conditions for DirectStay PMS subscriptions, free trial use, billing and hotel data ownership.',
    keywords: 'DirectStay Terms and Conditions, Hotel PMS SaaS Agreement',
    h1: 'Terms & Conditions (SaaS Agreement)',
    breadcrumb: 'Terms & Conditions',
    paragraphs: ['The terms that apply to DirectStay subscriptions and free trials.'],
    changefreq: 'yearly',
    priority: '0.5',
    secondary: true,
  },
  {
    key: 'refund-policy',
    path: '/refund-policy/',
    title: 'Refund & Cancellation Policy | DirectStay PMS',
    description: 'Refund and cancellation policy for DirectStay PMS free trials, monthly and annual subscriptions, and data export.',
    keywords: 'DirectStay Refund Policy, Hotel PMS Cancellation Policy',
    h1: 'Refund & Subscription Cancellation Policy',
    breadcrumb: 'Refund & Cancellation Policy',
    paragraphs: ['How cancellations and refunds work for DirectStay subscriptions.'],
    changefreq: 'yearly',
    priority: '0.5',
    secondary: true,
  },
  {
    key: 'data-security',
    path: '/data-security/',
    title: 'Data Security & Multi-Tenant Cloud Isolation | DirectStay PMS',
    description:
      'How DirectStay PMS protects hotel rooms, financial records and guest data with tenant isolation, role-based access and audit logs.',
    keywords: 'Hotel PMS Data Security, Multi-Tenant Hotel Cloud Security, Role-Based Access Control PMS',
    h1: 'Data Security & Multi-Tenant Cloud Isolation',
    breadcrumb: 'Data Security & Isolation',
    paragraphs: [
      'Each hotel\u2019s data is kept separate from every other hotel, staff see only what their role allows, and important actions are recorded in an audit log.',
    ],
    changefreq: 'monthly',
    priority: '0.6',
    secondary: true,
  },
];

/** Product modules, each linked to the landing page that explains it. */
const MODULES: Array<{ name: string; text: string; slug: string }> = [
  { name: 'Reservations and availability', text: 'Advance bookings, walk-ins, deposits and a date-wise availability view.', slug: 'hotel-reservation-software' },
  { name: 'Front desk and room rack', text: 'Check-in with guest ID photos, room status, room transfer, extend stay and check-out.', slug: 'hotel-management-software-india' },
  { name: 'GST billing and payments', text: 'GST tax invoices, separate food bills, advances, part payments and dues.', slug: 'hotel-billing-software' },
  { name: 'Restaurant POS', text: 'Dine-in, takeaway and room service orders, KOT printing and QR menu.', slug: 'hotel-pos-software' },
  { name: 'Channel manager', text: 'Availability and rates sent to OTAs, OTA bookings received in the PMS.', slug: 'hotel-channel-manager' },
  { name: 'Booking engine and website', text: 'Your own hotel website taking commission-free direct bookings.', slug: 'hotel-booking-engine' },
  { name: 'Mobile app', text: 'Run the front desk, POS and reports from a phone.', slug: 'hotel-management-mobile-app' },
  { name: 'Housekeeping, laundry and inventory', text: 'Room cleaning status, linen sent to laundry and stock of consumables.', slug: 'hotel-pms-for-small-hotels' },
  { name: 'Reports, expenses and staff', text: 'Daily sales, collections, occupancy, GST reports, expenses, attendance and salary.', slug: 'hotel-management-software-india' },
];

export type PublicRouteKind = 'core' | 'landing' | 'blog-post';

export interface PublicRoute {
  key: string;
  kind: PublicRouteKind;
  path: string;
  title: string;
  description: string;
  keywords: string;
  h1: string;
  breadcrumb: string;
  core?: CorePage;
  landing?: LandingPage;
  blog?: PublicBlog;
}

function routeFromCore(p: CorePage): PublicRoute {
  return { key: p.key, kind: 'core', path: p.path, title: p.title, description: p.description, keywords: p.keywords, h1: p.h1, breadcrumb: p.breadcrumb, core: p };
}

function routeFromLanding(p: LandingPage): PublicRoute {
  return {
    key: p.slug,
    kind: 'landing',
    path: `/${p.slug}/`,
    title: p.title,
    description: p.description,
    keywords: [p.primaryKeyword, ...p.keywords].join(', '),
    h1: p.h1,
    breadcrumb: p.breadcrumb,
    landing: p,
  };
}

/** The public page for a URL path, or null (then the request is served as before). */
export function resolvePublicRoute(pathname: string, data: PublicSiteData): PublicRoute | null {
  let clean = String(pathname || '/').split('?')[0].toLowerCase();
  if (!clean.startsWith('/')) clean = `/${clean}`;
  clean = clean.replace(/\/+$/, '') || '/';
  if (clean === '/') return routeFromCore(CORE_PAGES[0]);
  const segs = clean.split('/').filter(Boolean);
  if (segs.length === 1) {
    const landing = findLandingPage(segs[0]);
    if (landing) return routeFromLanding(landing);
    const core = CORE_PAGES.find((p) => p.key === segs[0] && p.key !== 'home');
    if (core) return routeFromCore(core);
    return null;
  }
  if (segs.length === 2 && segs[0] === 'blog') {
    const post = data.blogs.find((b) => b.slug.toLowerCase() === segs[1]);
    if (!post) return null;
    return {
      key: 'blog-article',
      kind: 'blog-post',
      path: `/blog/${post.slug}/`,
      title: str(post.seo?.seoTitle, 200) || `${post.title} | ${data.businessName} PMS`,
      description: str(post.seo?.metaDescription, 400) || post.summary || post.title,
      keywords: [str(post.seo?.focusKeyword, 120), ...post.tags].filter(Boolean).join(', '),
      h1: post.title,
      breadcrumb: post.title,
      blog: post,
    };
  }
  return null;
}

/** Every page the sitemap lists, in order. */
export function listPublicRoutes(data: PublicSiteData): PublicRoute[] {
  const routes: PublicRoute[] = CORE_PAGES.map(routeFromCore);
  for (const p of LANDING_PAGES) routes.push(routeFromLanding(p));
  for (const b of data.blogs) {
    const r = resolvePublicRoute(`/blog/${b.slug}/`, data);
    if (r) routes.push(r);
  }
  return routes;
}

// ---------------------------------------------------------------------------------------------------------
// Head: meta tags + JSON-LD
// ---------------------------------------------------------------------------------------------------------

interface ResolvedMeta {
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  robots: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  imageAlt: string;
  ogType: string;
}

/**
 * A canonical URL typed in SuperAdmin, made safe: another website is kept as typed; a page of this site is kept only
 * if that page exists (written the way the sitemap writes it). A link to a page that does not exist is ignored,
 * because Google would otherwise drop this page in favour of a page that is not there.
 */
export function usableCustomCanonical(raw: string, data: PublicSiteData): string {
  if (!raw) return '';
  let target: URL;
  let site: URL;
  try {
    target = new URL(raw);
    site = new URL(data.siteUrl);
  } catch {
    return '';
  }
  if (target.protocol !== 'https:') return '';
  if (target.hostname.replace(/^www\./, '') !== site.hostname.replace(/^www\./, '')) return raw;
  const resolved = resolvePublicRoute(target.pathname, data);
  return resolved ? `${data.siteUrl}${resolved.path}` : '';
}

export function resolveRouteMeta(route: PublicRoute, data: PublicSiteData): ResolvedMeta {
  const ov: any = route.kind === 'blog-post' ? route.blog?.seo || {} : data.seo.pageSeoOverrides[route.key] || {};
  const title = str(ov.seoTitle, 200) || route.title;
  const description = str(ov.metaDescription, 400) || route.description;
  const customSlug = str(ov.customSlug, 200).replace(/^\/+|\/+$/g, '');
  const canonical =
    usableCustomCanonical(str(ov.canonicalUrl, 500), data) ||
    (customSlug && route.kind !== 'blog-post' ? usableCustomCanonical(`${data.siteUrl}/${customSlug}/`, data) : '') ||
    `${data.siteUrl}${route.path}`;
  const index = ov.robotsIndex === 'noindex' ? 'noindex' : 'index';
  const follow = ov.robotsFollow === 'nofollow' ? 'nofollow' : 'follow';
  return {
    title,
    description,
    keywords: [str(ov.focusKeyword, 120), route.keywords].filter(Boolean).join(', '),
    canonical,
    robots: index === 'noindex' ? `${index}, ${follow}` : `${index}, ${follow}, max-image-preview:large, max-snippet:-1, max-video-preview:-1`,
    ogTitle: str(ov.ogTitle, 200) || title,
    ogDescription: str(ov.ogDescription, 400) || description,
    ogImage: absoluteUrl(data.siteUrl, ov.ogImage) || route.blog?.imageUrl || data.defaultOgImage,
    imageAlt: str(ov.imageAlt, 200) || route.blog?.imageAlt || title,
    ogType: route.kind === 'blog-post' ? 'article' : 'website',
  };
}

function fillPlans(text: string, data: PublicSiteData): string {
  return text.replace('{PLANS}', plansSummaryText(data.plans, data.siteUrl));
}

/** FAQs shown on a page (and only those go into FAQPage markup). */
export function routeFaqs(route: PublicRoute, data: PublicSiteData): LandingFaq[] {
  if (route.kind === 'landing') return (route.landing?.faqs || []).map((f) => ({ q: f.q, a: fillPlans(f.a, data) }));
  if (route.key === 'home') return homeFaqs(data);
  if (route.key === 'pricing') return pricingFaqs(data);
  return [];
}

/** Home page FAQs: SuperAdmin's list when set, otherwise the built-in list. */
export function homeFaqs(data: PublicSiteData): LandingFaq[] {
  if (data.homeFaqs.length > 0) return data.homeFaqs;
  return DEFAULT_HOME_FAQS.map((f) => ({ q: f.q, a: fillPlans(f.a, data) }));
}

export const DEFAULT_HOME_FAQS: LandingFaq[] = [
  {
    q: 'How does the 7-day free trial of DirectStay PMS work?',
    a: 'You get full access to DirectStay Hotel Management Software for 7 days at ₹0, with no credit card and no setup charges. You can configure your rooms, record reservations, test check-ins and generate GST invoices before choosing a paid plan.',
  },
  {
    q: 'How long does it take to set up DirectStay PMS for my hotel?',
    a: 'Registering your property takes a few minutes: enter your hotel name, GSTIN, contact details and room count in the onboarding form. Once approved, you can add room categories, occupancy rules and staff logins immediately.',
  },
  {
    q: 'What features are included in DirectStay Hotel Management Software?',
    a: 'DirectStay includes reservations, walk-in and express check-in with Aadhaar or ID photos (GRC), a room availability view, housekeeping and laundry tracking, a restaurant POS, inventory, GST billing and tax invoices, daily financial reports, and add-ons for a channel manager, a booking engine website and a mobile app.',
  },
  { q: 'What are the subscription pricing plans after the 7-day free trial?', a: '{PLANS}' },
  {
    q: 'Is my hotel and guest data secure and isolated?',
    a: 'Yes. DirectStay keeps each hotel\u2019s data isolated from other hotels, uses role-based access control (Owner, Admin, Manager, Reception, Accounts, Housekeeping) and keeps an append-only audit log of important changes.',
  },
  {
    q: 'Do you provide product demos, onboarding help and customer support?',
    a: 'Yes. You can book a free live demo or contact our support team by phone, WhatsApp or email for assisted setup, staff training and technical support.',
  },
];

function pricingFaqs(data: PublicSiteData): LandingFaq[] {
  return [
    { q: 'What are the DirectStay plans and prices?', a: plansSummaryText(data.plans, data.siteUrl) },
    { q: 'Is GST included in the price?', a: 'Prices are shown before GST. The GST rate and the total including GST are shown for each plan.' },
    { q: 'Is there a commission on bookings?', a: 'No. DirectStay is a flat subscription with no commission on bookings.' },
  ];
}

function offerNodes(data: PublicSiteData): any[] {
  return data.plans.map((p) => {
    const offer: any = {
      '@type': 'Offer',
      name: p.name,
      price: String(p.price),
      priceCurrency: 'INR',
      description: describePlan(p),
      url: `${data.siteUrl}/pricing/`,
      availability: 'https://schema.org/InStock',
      category: 'Subscription',
    };
    if (p.gstRate !== null) {
      offer.priceSpecification = {
        '@type': 'UnitPriceSpecification',
        price: String(p.price),
        priceCurrency: 'INR',
        valueAddedTaxIncluded: false,
      };
    }
    return offer;
  });
}

function blogPlainText(content: string, max: number): string {
  return content.replace(/<[^>]+>/g, ' ').replace(/[#*_>`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function buildPublicJsonLd(route: PublicRoute, data: PublicSiteData): Record<string, any> {
  const site = data.siteUrl;
  const meta = resolveRouteMeta(route, data);
  const orgId = `${site}/#organization`;
  const graph: any[] = [];
  const org: any = {
    '@type': 'Organization',
    '@id': orgId,
    name: data.businessName,
    url: `${site}/`,
    logo: { '@type': 'ImageObject', url: data.logoUrl },
  };
  if (data.supportEmail) org.email = data.supportEmail;
  if (data.supportPhone) org.telephone = data.supportPhone;
  if (data.address) org.address = { '@type': 'PostalAddress', streetAddress: data.address, addressCountry: 'IN' };
  if (data.supportPhone || data.supportEmail) {
    org.contactPoint = [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        ...(data.supportPhone ? { telephone: data.supportPhone } : {}),
        ...(data.supportEmail ? { email: data.supportEmail } : {}),
        areaServed: 'IN',
        availableLanguage: ['English', 'Hindi'],
      },
    ];
  }
  if (data.seo.sameAs.length) org.sameAs = data.seo.sameAs;
  graph.push(org);
  graph.push({
    '@type': 'WebSite',
    '@id': `${site}/#website`,
    url: `${site}/`,
    name: `${data.businessName} PMS`,
    inLanguage: 'en-IN',
    publisher: { '@id': orgId },
  });
  const offers = offerNodes(data);
  const software: any = {
    '@type': 'SoftwareApplication',
    '@id': `${site}/#software`,
    name: 'DirectStay PMS',
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Hotel Property Management System (PMS)',
    operatingSystem: 'Web browser, Android',
    url: `${site}/`,
    description:
      'Cloud hotel management software for Indian hotels: reservations, front desk, GST billing, restaurant POS, housekeeping, channel manager, booking engine and reports.',
    featureList: MODULES.map((m) => m.name),
    publisher: { '@id': orgId },
  };
  if (offers.length) software.offers = offers;
  graph.push(software);

  const webPage: any = {
    '@type': route.key === 'pricing' ? ['WebPage', 'CollectionPage'] : 'WebPage',
    '@id': `${meta.canonical}#webpage`,
    url: meta.canonical,
    name: meta.title,
    description: meta.description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': `${site}/#website` },
    about: { '@id': `${site}/#software` },
    primaryImageOfPage: { '@type': 'ImageObject', url: meta.ogImage },
  };
  if (route.key !== 'home') webPage.breadcrumb = { '@id': `${meta.canonical}#breadcrumb` };
  graph.push(webPage);

  if (route.key === 'home' || route.key === 'pricing' || route.key === 'affordable-hotel-management-software') {
    if (offers.length) {
      const prices = data.plans.map((p) => p.price);
      graph.push({
        '@type': 'Product',
        '@id': `${site}/#product`,
        name: 'DirectStay PMS',
        description: software.description,
        brand: { '@id': orgId },
        category: 'Hotel management software',
        image: data.defaultOgImage,
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'INR',
          lowPrice: String(Math.min(...prices)),
          highPrice: String(Math.max(...prices)),
          offerCount: String(offers.length),
          offers,
        },
      });
    }
  }

  if (route.key !== 'home') {
    const items: any[] = [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` }];
    if (route.kind === 'blog-post') items.push({ '@type': 'ListItem', position: 2, name: 'Blog', item: `${site}/blog/` });
    items.push({ '@type': 'ListItem', position: items.length + 1, name: route.breadcrumb, item: meta.canonical });
    graph.push({ '@type': 'BreadcrumbList', '@id': `${meta.canonical}#breadcrumb`, itemListElement: items });
  }

  const faqs = routeFaqs(route, data);
  if (faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${meta.canonical}#faq`,
      mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }

  if (route.kind === 'blog-post' && route.blog) {
    const b = route.blog;
    const article: any = {
      '@type': 'BlogPosting',
      '@id': `${meta.canonical}#article`,
      headline: b.title.slice(0, 110),
      description: meta.description,
      url: meta.canonical,
      mainEntityOfPage: { '@id': `${meta.canonical}#webpage` },
      author: { '@type': 'Person', name: b.author },
      publisher: { '@id': orgId },
      inLanguage: 'en-IN',
      image: b.imageUrl || data.defaultOgImage,
      articleBody: blogPlainText(b.content, 5000),
    };
    if (b.publishedAt) article.datePublished = b.publishedAt;
    if (b.updatedAt) article.dateModified = b.updatedAt;
    if (b.category) article.articleSection = b.category;
    if (b.tags.length) article.keywords = b.tags.join(', ');
    graph.push(article);
  }

  if ((route.key === 'home' || route.key === 'gallery') && data.seo.videos.length) {
    for (const [i, v] of data.seo.videos.entries()) {
      const node: any = {
        '@type': 'VideoObject',
        '@id': `${site}/#video-${i + 1}`,
        name: v.title,
        description: v.description || v.title,
        thumbnailUrl: v.thumbnailUrl,
        uploadDate: v.uploadDate,
        contentUrl: v.url,
        publisher: { '@id': orgId },
      };
      if (v.embedUrl) node.embedUrl = v.embedUrl;
      if (v.duration) node.duration = v.duration;
      graph.push(node);
    }
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

/** JSON for a <script> element: `<` is escaped so content can never close the script. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function renderPublicHead(route: PublicRoute, data: PublicSiteData): string {
  const m = resolveRouteMeta(route, data);
  const e = escapeHtml;
  const lines = [
    `<meta name="robots" content="${e(m.robots)}" />`,
    `<link rel="canonical" id="directstay-canonical-link" href="${e(m.canonical)}" />`,
    `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`,
    `<meta property="og:type" content="${m.ogType}" />`,
    `<meta property="og:site_name" content="${e(data.businessName)} PMS" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:title" content="${e(m.ogTitle)}" />`,
    `<meta property="og:description" content="${e(m.ogDescription)}" />`,
    `<meta property="og:url" content="${e(m.canonical)}" />`,
    `<meta property="og:image" content="${e(m.ogImage)}" />`,
    `<meta property="og:image:alt" content="${e(m.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${e(m.ogTitle)}" />`,
    `<meta name="twitter:description" content="${e(m.ogDescription)}" />`,
    `<meta name="twitter:image" content="${e(m.ogImage)}" />`,
  ];
  if (route.kind === 'blog-post' && route.blog?.publishedAt) {
    lines.push(`<meta property="article:published_time" content="${e(route.blog.publishedAt)}" />`);
  }
  if (data.seo.googleSiteVerification) lines.push(`<meta name="google-site-verification" content="${e(data.seo.googleSiteVerification)}" />`);
  if (data.seo.bingSiteVerification) lines.push(`<meta name="msvalidate.01" content="${e(data.seo.bingSiteVerification)}" />`);
  lines.push(`<script id="directstay-jsonld-schema" type="application/ld+json">${jsonForScript(buildPublicJsonLd(route, data))}</script>`);
  if (data.seo.googleAnalyticsId) {
    const id = data.seo.googleAnalyticsId;
    lines.push(`<script id="directstay-ga4-loader" async src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}"></script>`);
    lines.push(
      `<script id="directstay-ga4-init">window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${jsonForScript(id)});</script>`
    );
  }
  // A signed-in user opening a public URL is taken into the app: hide the readable copy for them.
  lines.push(
    `<script>(function(){try{var s=sessionStorage,l=localStorage;if((s.getItem('pms_authenticated')==='true'||l.getItem('pms_authenticated')==='true')&&(s.getItem('pms_session_token')||l.getItem('pms_session_token')||s.getItem('pms_auth_token')||l.getItem('pms_auth_token')))document.documentElement.className+=' ds-auth';}catch(e){}})();</script>`
  );
  lines.push(`<style>${SSR_CSS}</style>`);
  return lines.join('\n    ');
}

// ---------------------------------------------------------------------------------------------------------
// Body: readable copy of the page
// ---------------------------------------------------------------------------------------------------------

const SSR_CSS =
  '.ds-auth #ds-ssr{display:none}#ds-ssr{min-height:100vh;background:#0E0906;color:#E2D5C5;font:15px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
  '#ds-ssr a{color:#E5C687}#ds-ssr .w{max-width:1040px;margin:0 auto;padding:0 18px}' +
  '#ds-ssr header{border-bottom:1px solid #3a2a1a;padding:14px 0}#ds-ssr header .w{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center}' +
  '#ds-ssr .brand{font:700 20px Georgia,serif;color:#FAF6F0;text-decoration:none;margin-right:auto}#ds-ssr nav a{text-decoration:none;font-size:14px}' +
  '#ds-ssr main{padding:28px 0 40px}#ds-ssr h1{font:700 clamp(26px,4vw,42px)/1.2 Georgia,serif;color:#FAF6F0;margin:10px 0 12px}' +
  '#ds-ssr h2{font:700 22px/1.3 Georgia,serif;color:#E5C687;margin:30px 0 8px}#ds-ssr h3{font-size:16px;color:#FAF6F0;margin:16px 0 4px}' +
  '#ds-ssr .lead{font-size:17px;max-width:760px}#ds-ssr .cta{display:inline-block;background:#D2AC64;color:#140C07;font-weight:700;padding:10px 18px;border-radius:10px;text-decoration:none;margin:6px 10px 6px 0}' +
  '#ds-ssr .crumb{font-size:12px;color:#C8B9A6}#ds-ssr ul{padding-left:20px}#ds-ssr .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}' +
  '#ds-ssr .card{border:1px solid #3a2a1a;border-radius:14px;padding:14px;background:#18110B}#ds-ssr .price{font:700 24px Georgia,serif;color:#FAF6F0}' +
  '#ds-ssr img{max-width:100%;height:auto;border-radius:12px}#ds-ssr iframe{display:block;width:100%;max-width:960px;height:auto;aspect-ratio:16/9;border:0;border-radius:12px;background:#000}#ds-ssr footer{border-top:1px solid #3a2a1a;padding:24px 0;font-size:13px;color:#C8B9A6}' +
  '#ds-ssr footer .grid{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}#ds-ssr footer ul{list-style:none;padding:0;margin:6px 0}';

const NAV_LINKS: Array<[string, string]> = [
  ['/features/', 'Features'],
  ['/pricing/', 'Pricing'],
  ['/hotel-channel-manager/', 'Channel Manager'],
  ['/hotel-booking-engine/', 'Booking Engine'],
  ['/blog/', 'Blog'],
  ['/about/', 'About'],
  ['/contact/', 'Contact'],
];

function para(text: string): string {
  return `<p>${escapeHtml(text)}</p>`;
}

function faqHtml(faqs: LandingFaq[]): string {
  if (!faqs.length) return '';
  return (
    '<section><h2>Frequently asked questions</h2>' +
    faqs.map((f) => `<h3>${escapeHtml(f.q)}</h3>${para(f.a)}`).join('') +
    '</section>'
  );
}

function plansHtml(data: PublicSiteData): string {
  if (!data.plans.length) return `<p><a href="/pricing/">See current plans and prices</a></p>`;
  return (
    '<div class="grid">' +
    data.plans
      .map((p) => {
        const gst =
          p.price > 0 && p.gstRate !== null && p.gstRate > 0 && p.total !== null
            ? `<p>+ ${p.gstRate}% GST = ${escapeHtml(formatInr(p.total))} including GST</p>`
            : p.price > 0 && p.gstRate === null
              ? '<p>+ GST</p>'
              : '';
        return (
          `<div class="card"><h3>${escapeHtml(p.name)}</h3>` +
          (p.badge ? `<p>${escapeHtml(p.badge)}</p>` : '') +
          `<p class="price">${escapeHtml(formatInr(p.price))} <small>${escapeHtml(p.period)}</small></p>${gst}` +
          (p.description ? para(p.description) : '') +
          (p.features.length ? `<ul>${p.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>` : '') +
          '</div>'
        );
      })
      .join('') +
    '</div>'
  );
}

function modulesHtml(): string {
  return (
    '<div class="grid">' +
    MODULES.map((m) => `<div class="card"><h3><a href="/${m.slug}/">${escapeHtml(m.name)}</a></h3>${para(m.text)}</div>`).join('') +
    '</div>'
  );
}

function solutionsHtml(exclude?: string): string {
  return (
    '<ul>' +
    LANDING_PAGES.filter((p) => p.slug !== exclude)
      .map((p) => `<li><a href="/${p.slug}/">${escapeHtml(p.breadcrumb)}</a>: ${escapeHtml(p.description)}</li>`)
      .join('') +
    '</ul>'
  );
}

function blogListHtml(data: PublicSiteData, limit: number): string {
  const list = data.blogs.slice(0, limit);
  if (!list.length) return '';
  return (
    '<ul>' +
    list
      .map(
        (b) =>
          `<li><a href="/blog/${encodeURIComponent(b.slug)}/">${escapeHtml(b.title)}</a>` +
          (b.publishedAt ? ` <small>(${escapeHtml(b.publishedAt.slice(0, 10))})</small>` : '') +
          (b.summary ? ` – ${escapeHtml(b.summary)}` : '') +
          '</li>'
      )
      .join('') +
    '</ul>'
  );
}

function testimonialsHtml(data: PublicSiteData): string {
  if (!data.testimonials.length) return '';
  return (
    `<section id="reviews"><h2>${escapeHtml(data.testimonialsHeading || 'What hotel owners say about DirectStay')}</h2>` +
    (data.testimonialsSubtitle ? para(data.testimonialsSubtitle) : '') +
    '<div class="grid">' +
    data.testimonials
      .map(
        (t) =>
          `<figure class="card">${t.rating ? `<p>Rating: ${t.rating} out of 5</p>` : ''}<blockquote>${escapeHtml(t.content)}</blockquote>` +
          `<figcaption>${escapeHtml(t.authorName)}${t.hotelName ? `, ${escapeHtml(t.hotelName)}` : ''}</figcaption></figure>`
      )
      .join('') +
    '</div></section>'
  );
}

function homeVideoHtml(data: PublicSiteData): string {
  const v = data.homeVideo;
  if (!v) return '';
  return (
    '<section><h2>See DirectStay in action</h2>' +
    `<p>${escapeHtml(v.title)}</p>` +
    `<iframe src="${escapeHtml(v.embedUrl)}" title="${escapeHtml(v.title)}" width="960" height="540" loading="lazy" ` +
    'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
    'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
    `<p><a href="${escapeHtml(v.watchUrl)}" rel="noopener">Watch on YouTube</a></p></section>`
  );
}

function videosHtml(data: PublicSiteData): string {
  if (!data.seo.videos.length) return '';
  return (
    '<section><h2>Product videos</h2><ul>' +
    data.seo.videos.map((v) => `<li><a href="${escapeHtml(v.url)}" rel="noopener">${escapeHtml(v.title)}</a>${v.description ? ` – ${escapeHtml(v.description)}` : ''}</li>`).join('') +
    '</ul></section>'
  );
}

function contactHtml(data: PublicSiteData): string {
  const rows: string[] = [];
  if (data.supportPhone) rows.push(`<li>Phone: <a href="tel:${escapeHtml(data.supportPhone.replace(/[^0-9+]/g, ''))}">${escapeHtml(data.supportPhone)}</a></li>`);
  if (data.whatsappNumber) rows.push(`<li>WhatsApp: ${escapeHtml(data.whatsappNumber)}</li>`);
  if (data.supportEmail) rows.push(`<li>Email: <a href="mailto:${escapeHtml(data.supportEmail)}">${escapeHtml(data.supportEmail)}</a></li>`);
  if (data.address) rows.push(`<li>Address: ${escapeHtml(data.address)}</li>`);
  return rows.length ? `<ul>${rows.join('')}</ul>` : '';
}

/** Turns CMS blog text (HTML, Markdown-like lines or plain paragraphs) into safe HTML. */
export function blogContentToHtml(content: string): string {
  const out: string[] = [];
  let list: 'ul' | 'ol' | '' = '';
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = '';
  };
  const inline = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  for (const raw of String(content || '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) {
      closeList();
      continue;
    }
    let m: RegExpExecArray | null;
    if ((m = /^#{3,6}\s+(.*)$/.exec(line))) {
      closeList();
      out.push(`<h3>${inline(m[1])}</h3>`);
    } else if ((m = /^#{1,2}\s+(.*)$/.exec(line))) {
      closeList();
      out.push(`<h2>${inline(m[1])}</h2>`);
    } else if ((m = /^[-*•]\s+(.*)$/.exec(line))) {
      if (list !== 'ul') {
        closeList();
        out.push('<ul>');
        list = 'ul';
      }
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = /^\d+[.)]\s+(.*)$/.exec(line))) {
      if (list !== 'ol') {
        closeList();
        out.push('<ol>');
        list = 'ol';
      }
      out.push(`<li>${inline(m[1])}</li>`);
    } else if (/^<\s*\/?\s*(p|h[1-6]|ul|ol|li|div|blockquote|img|br|hr|table|figure)\b/i.test(line)) {
      closeList();
      out.push(line);
    } else {
      closeList();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return sanitizeRichText(out.join('\n').replace(/<\s*(\/?)\s*h1\b/gi, '<$1h2'), 60_000);
}

function routeMainHtml(route: PublicRoute, data: PublicSiteData): string {
  const parts: string[] = [];
  if (route.key !== 'home') {
    parts.push(
      `<nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / ` +
        (route.kind === 'blog-post' ? '<a href="/blog/">Blog</a> / ' : '') +
        `<span aria-current="page">${escapeHtml(route.breadcrumb)}</span></nav>`
    );
  }
  parts.push(`<h1>${escapeHtml(route.h1)}</h1>`);

  if (route.kind === 'landing' && route.landing) {
    const lp = route.landing;
    parts.push(`<p class="lead">${escapeHtml(lp.intro)}</p>`);
    parts.push('<p><a class="cta" href="/free-trial/">Start free trial</a><a href="/contact/">Book a free demo</a></p>');
    for (const s of lp.sections) {
      parts.push(`<section><h2>${escapeHtml(s.h2)}</h2>${s.paragraphs.map(para).join('')}`);
      if (s.bullets?.length) parts.push(`<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`);
      if (s.h3s?.length) parts.push(s.h3s.map((h) => `<h3>${escapeHtml(h.h3)}</h3>${para(h.text)}`).join(''));
      parts.push('</section>');
    }
    if (lp.slug === 'affordable-hotel-management-software') parts.push(`<section><h2>Plans and prices</h2>${plansHtml(data)}</section>`);
    parts.push(faqHtml(routeFaqs(route, data)));
    parts.push(
      '<section><h2>Related</h2><ul>' +
        lp.related
          .map((slug) => findLandingPage(slug))
          .filter(Boolean)
          .map((p) => `<li><a href="/${p!.slug}/">${escapeHtml(p!.breadcrumb)}</a></li>`)
          .join('') +
        '<li><a href="/pricing/">Pricing</a></li><li><a href="/features/">All features</a></li></ul></section>'
    );
    return parts.join('');
  }

  if (route.kind === 'blog-post' && route.blog) {
    const b = route.blog;
    parts.push(
      `<p class="crumb">By ${escapeHtml(b.author)}` +
        (b.publishedAt ? ` · <time datetime="${escapeHtml(b.publishedAt.slice(0, 10))}">${escapeHtml(b.publishedAt.slice(0, 10))}</time>` : '') +
        '</p>'
    );
    if (b.imageUrl) parts.push(`<img src="${escapeHtml(b.imageUrl)}" alt="${escapeHtml(b.imageAlt)}" loading="lazy" decoding="async" />`);
    if (b.summary) parts.push(`<p class="lead">${escapeHtml(b.summary)}</p>`);
    parts.push(`<article>${blogContentToHtml(b.content)}</article>`);
    parts.push(`<section><h2>Hotel software from DirectStay</h2>${solutionsHtml()}</section>`);
    return parts.join('');
  }

  const core = route.core!;
  parts.push(...core.paragraphs.map((p, i) => (i === 0 ? `<p class="lead">${escapeHtml(p)}</p>` : para(p))));
  if (route.key !== 'contact' && !core.secondary) {
    parts.push('<p><a class="cta" href="/free-trial/">Start free trial</a><a href="/contact/">Book a free demo</a></p>');
  }
  switch (route.key) {
    case 'home':
      parts.push(`<img src="/hero-resort.webp" alt="Hotel reception managed with DirectStay hotel management software" width="1280" height="720" fetchpriority="high" decoding="async" />`);
      parts.push(homeVideoHtml(data));
      parts.push(`<section><h2>Everything a hotel needs in one PMS</h2>${modulesHtml()}</section>`);
      if (data.featureCards.length) {
        parts.push(
          '<section><h2>Why hotels choose DirectStay</h2>' +
            data.featureCards
              .map((c) => `<h3>${escapeHtml(c.title)}</h3>${c.description ? para(c.description) : ''}${c.bullets.length ? `<ul>${c.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}`)
              .join('') +
            '</section>'
        );
      }
      parts.push(`<section><h2>Plans and pricing</h2>${plansHtml(data)}</section>`);
      parts.push(`<section><h2>Hotel software for every kind of property</h2>${solutionsHtml()}</section>`);
      parts.push(testimonialsHtml(data));
      parts.push(videosHtml(data));
      if (data.blogs.length) parts.push(`<section><h2>Latest articles</h2>${blogListHtml(data, 6)}</section>`);
      break;
    case 'features':
      parts.push(`<section><h2>Modules</h2>${modulesHtml()}</section>`);
      parts.push(`<section><h2>Solutions</h2>${solutionsHtml()}</section>`);
      break;
    case 'pricing':
      parts.push(`<section><h2>Plans</h2>${plansHtml(data)}</section>`);
      break;
    case 'free-trial':
      parts.push(`<section><h2>Plans after the trial</h2>${plansHtml(data)}</section>`);
      break;
    case 'gallery':
      parts.push(videosHtml(data));
      parts.push(`<section><h2>Modules shown</h2>${modulesHtml()}</section>`);
      break;
    case 'blog':
      parts.push(data.blogs.length ? `<section><h2>Articles</h2>${blogListHtml(data, 100)}</section>` : '');
      break;
    case 'about':
      parts.push(`<section><h2>What we build</h2>${modulesHtml()}</section>`);
      parts.push(`<section><h2>Contact</h2>${contactHtml(data)}</section>`);
      break;
    case 'contact':
      parts.push(contactHtml(data));
      parts.push('<p><a class="cta" href="/free-trial/">Start free trial</a></p>');
      break;
    default:
      break;
  }
  parts.push(faqHtml(routeFaqs(route, data)));
  return parts.join('');
}

export function renderPublicBody(route: PublicRoute, data: PublicSiteData): string {
  const year = new Date().getFullYear();
  const header =
    `<header><div class="w"><a class="brand" href="/">${escapeHtml(data.businessName)} PMS</a>` +
    `<nav aria-label="Main">${NAV_LINKS.map(([href, label]) => `<a href="${href}">${label}</a>`).join(' ')}</nav></div></header>`;
  const footer =
    '<footer><div class="w"><div class="grid">' +
    `<div><strong>Solutions</strong><ul>${LANDING_PAGES.map((p) => `<li><a href="/${p.slug}/">${escapeHtml(p.breadcrumb)}</a></li>`).join('')}</ul></div>` +
    `<div><strong>Company</strong><ul>${CORE_PAGES.filter((p) => p.key !== 'home')
      .map((p) => `<li><a href="${p.path}">${escapeHtml(p.breadcrumb)}</a></li>`)
      .join('')}</ul></div>` +
    `<div><strong>Contact</strong>${contactHtml(data)}</div>` +
    `</div><p>© ${year} ${escapeHtml(data.businessName)}. All rights reserved.</p></div></footer>`;
  return `<div id="ds-ssr">${header}<main class="w">${routeMainHtml(route, data)}</main>${footer}</div>`;
}

/** Puts the route's head tags and readable body into the compiled index.html of the web app. */
export function injectPublicSeo(templateHtml: string, route: PublicRoute, data: PublicSiteData): string {
  const m = resolveRouteMeta(route, data);
  let html = templateHtml.replace(/<!-- DIRECTSTAY_SEO_START -->[\s\S]*?<!-- DIRECTSTAY_SEO_END -->\s*/g, '');
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(m.title)}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*"\s*\/?>/, () => `<meta name="description" content="${escapeHtml(m.description)}" />`);
  html = html.replace(/<meta name="keywords" content="[^"]*"\s*\/?>/, () => `<meta name="keywords" content="${escapeHtml(m.keywords)}" />`);
  const head = `<!-- DIRECTSTAY_SEO_START -->\n    ${renderPublicHead(route, data)}\n    <!-- DIRECTSTAY_SEO_END -->`;
  html = html.replace('</head>', () => `    ${head}\n  </head>`);
  html = html.replace(/<div id="root"><\/div>/, () => `<div id="root">${renderPublicBody(route, data)}</div>`);
  return html;
}

// ---------------------------------------------------------------------------------------------------------
// robots.txt, llms.txt, sitemap
// ---------------------------------------------------------------------------------------------------------

/** Paths that are never for search engines (logins, APIs, hotel booking links with tokens). */
export const PRIVATE_PATHS = ['/api/', '/admin', '/superadmin', '/hotelowner', '/login', '/site/*/booking/'];

/** Search engines and AI search crawlers named in robots.txt (allowed on public pages). */
export const NAMED_CRAWLERS = [
  'Googlebot',
  'Bingbot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
];

export function buildRobotsTxt(data: PublicSiteData): string {
  if (data.seo.robotsTxt) return data.seo.robotsTxt.endsWith('\n') ? data.seo.robotsTxt : `${data.seo.robotsTxt}\n`;
  const rules = ['Allow: /', ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`)];
  const lines = [
    '# DirectStay public website. Hotel logins, APIs and guest data are not public.',
    'User-agent: *',
    ...rules,
    '',
    '# Search engines and AI search assistants: public pages are welcome.',
    ...NAMED_CRAWLERS.map((c) => `User-agent: ${c}`),
    ...rules,
    '',
    `Sitemap: ${data.siteUrl}/sitemap.xml`,
    '',
  ];
  return lines.join('\n');
}

export function buildLlmsTxt(data: PublicSiteData): string {
  if (data.seo.llmsTxt) return data.seo.llmsTxt.endsWith('\n') ? data.seo.llmsTxt : `${data.seo.llmsTxt}\n`;
  const u = data.siteUrl;
  const lines: string[] = [
    `# ${data.businessName} PMS`,
    '',
    '> Cloud hotel management software (PMS) for hotels, lodges, resorts and homestays in India: reservations, front desk, GST billing, restaurant POS, housekeeping, channel manager, booking engine, mobile app and reports.',
    '',
    `${data.businessName} is made for Indian hotels. It prints GST tax invoices (CGST/SGST or IGST, with the guest company GSTIN for B2B bills), keeps a Guest Registration Card with Aadhaar or passport photos, records cash, UPI, card and bank payments, and runs in any browser and on Android. Hotels pay a flat subscription with no commission on bookings.`,
    '',
    '## Product',
    ...MODULES.map((m) => `- [${m.name}](${u}/${m.slug}/): ${m.text}`),
    `- [All features](${u}/features/): ${CORE_PAGES[1].description}`,
    '',
    '## Solutions',
    ...LANDING_PAGES.map((p) => `- [${p.breadcrumb}](${u}/${p.slug}/): ${p.description}`),
    '',
    '## Pricing',
    ...(data.plans.length ? data.plans.map((p) => `- ${describePlan(p)}`) : ['- See the pricing page.']),
    `- [Pricing page](${u}/pricing/): plans, GST and what each plan includes`,
    `- [Free trial](${u}/free-trial/): ${CORE_PAGES[3].description}`,
    '',
    '## Company',
    `- [About](${u}/about/)`,
    `- [Contact](${u}/contact/)${data.supportPhone ? `: phone ${data.supportPhone}` : ''}${data.supportEmail ? `, email ${data.supportEmail}` : ''}`,
    ...(data.address ? [`- Address: ${data.address}`] : []),
  ];
  if (data.blogs.length) {
    lines.push('', '## Blog', ...data.blogs.slice(0, 30).map((b) => `- [${b.title}](${u}/blog/${b.slug}/)${b.summary ? `: ${b.summary}` : ''}`));
  }
  lines.push(
    '',
    '## Optional',
    ...CORE_PAGES.filter((p) => p.secondary).map((p) => `- [${p.breadcrumb}](${u}${p.path}): ${p.description}`),
    ''
  );
  return lines.join('\n');
}

export interface SitemapEntry {
  loc: string;
  lastmod: string;
  changefreq: string;
  priority: string;
}

/** Built-in pages, landing pages and published blog posts (pages set to noindex are left out). */
export function buildSitemapEntries(data: PublicSiteData, todayIso: string): SitemapEntry[] {
  const out: SitemapEntry[] = [];
  const seen = new Set<string>();
  for (const route of listPublicRoutes(data)) {
    const meta = resolveRouteMeta(route, data);
    if (meta.robots.startsWith('noindex')) continue;
    if (seen.has(meta.canonical)) continue;
    seen.add(meta.canonical);
    let lastmod = PUBLIC_CONTENT_UPDATED;
    let changefreq = 'monthly';
    let priority = '0.8';
    if (route.core) {
      changefreq = route.core.changefreq;
      priority = route.core.priority;
      if (route.key === 'home' || route.key === 'pricing' || route.key === 'blog') lastmod = todayIso;
    } else if (route.blog) {
      lastmod = (route.blog.updatedAt || route.blog.publishedAt || todayIso).slice(0, 10);
      priority = '0.75';
    } else {
      priority = '0.85';
    }
    out.push({ loc: meta.canonical, lastmod: /^\d{4}-\d{2}-\d{2}$/.test(lastmod) ? lastmod : todayIso, changefreq, priority });
  }
  return out;
}
