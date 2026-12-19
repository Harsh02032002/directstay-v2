// Renders a hotel website to plain HTML (server side for visitors and search engines, and in the builder's
// preview iframe). No framework on the public page: inline CSS, one small script for booking / enquiry forms,
// lazy images, so pages stay fast on mobile data.
//
// Security: every value printed here was normalised by model.ts AND is escaped again here. Rich text fields
// were reduced to an allow-list. Data for the script travels in an escaped data- attribute, never inside <script>.
import {
  type BlogPost,
  type WebsiteContent,
  type WebsitePage,
  type WebsiteSection,
  escapeHtml as esc,
  slugify,
} from './model';

export type RoomCategoryInfo = {
  name: string;
  slug: string;
  fromRate: number; // lowest configured nightly rate (display only; the server quotes the real total)
  maxOccupancy: number;
  roomCount: number;
  images: string[];
  amenities: string[];
  bedType: string;
  description: string;
};

export type RenderContext = {
  mode: 'public' | 'preview';
  /** '' on the hotel's own host, '/site/<slug>' on directstay.online. */
  basePath: string;
  /** Absolute canonical origin incl. basePath, e.g. https://hotel.com or https://directstay.online/site/abc */
  canonicalBase: string;
  /** Path inside the site, always starting with '/'. */
  path: string;
  siteSlug: string;
  rooms: RoomCategoryInfo[];
  /** Public API base for availability / booking / enquiry. */
  apiBase: string;
  todayIso: string;
  /** Booking confirmation page data (path /booking/<id>). */
  bookingView?: {
    id: string;
    guestName: string;
    roomCategory: string;
    checkInDate: string;
    checkOutDate: string;
    nights: number;
    total: number;
    status: string;
    canCancel: boolean;
    token: string;
  } | null;
  suspendedMessage?: string;
};

export type RenderResult = { status: number; html?: string; location?: string; contentType?: string };

const CURRENCY: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'AED ' };

const fmtMoney = (n: number, cur: string) => {
  const v = Math.round(Number(n) || 0);
  return `${CURRENCY[cur] || '₹'}${v.toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US')}`;
};

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function readableOn(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return l > 0.6 ? '#111827' : '#FFFFFF';
}

function mix(hex: string, withHex: string, amount: number): string {
  const a = hexToRgb(hex);
  const b = hexToRgb(withHex);
  const c = a.map((v, i) => Math.round(v * (1 - amount) + b[i] * amount));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const digits = (s: string) => String(s || '').replace(/[^0-9]/g, '');
const waNumber = (s: string) => {
  const d = digits(s);
  if (d.length === 10) return `91${d}`;
  return d;
};

export function pageHref(ctx: RenderContext, slug: string): string {
  return `${ctx.basePath}/${slug}`.replace(/\/+$/, '') || '/';
}

function homeHref(ctx: RenderContext) {
  return ctx.basePath ? `${ctx.basePath}/` : '/';
}

/** Rewrites site-relative links (/about, /blog/x) to the current base path. External and # links untouched. */
function link(ctx: RenderContext, href: string): string {
  if (!href) return '';
  if (href.startsWith('#')) return href;
  if (href.startsWith('/') && !href.startsWith('/api/')) return `${ctx.basePath}${href}`;
  return href;
}

function img(src: string, alt: string, cls = '', eager = false, sizes = '') {
  if (!src) return '';
  return `<img src="${esc(src)}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''}${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"${sizes ? ` sizes="${sizes}"` : ''}>`;
}

function visiblePages(content: WebsiteContent, ctx: RenderContext) {
  return content.pages.filter((p) => p.status === 'published' || ctx.mode === 'preview');
}

function visiblePosts(content: WebsiteContent, ctx: RenderContext) {
  return content.posts
    .filter((p) => p.status === 'published' || ctx.mode === 'preview')
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
}

// ---------------------------------------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------------------------------------

function sectionHeading(h: string, level = 2, eyebrow = '') {
  const eb = eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : '';
  return h ? `${eb}<h${level} class="sec-title">${esc(h)}</h${level}>` : eb;
}

function bookingForm(ctx: RenderContext, content: WebsiteContent, compact = false, preselect = '') {
  const tomorrow = addDays(ctx.todayIso, 1);
  return `<form class="ds-book${compact ? ' compact' : ''}" data-ds-book data-category="${esc(preselect)}" novalidate>
  <label><span>Check-in</span><input type="date" name="checkIn" required min="${esc(ctx.todayIso)}" value="${esc(ctx.todayIso)}"></label>
  <label><span>Check-out</span><input type="date" name="checkOut" required min="${esc(tomorrow)}" value="${esc(tomorrow)}"></label>
  <label><span>Adults</span><select name="adults">${[1, 2, 3, 4, 5, 6].map((n) => `<option${n === 2 ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
  <label><span>Children</span><select name="children">${[0, 1, 2, 3, 4].map((n) => `<option>${n}</option>`).join('')}</select></label>
  <button type="submit" class="btn btn-primary">Check availability</button>
</form>
<div class="ds-results" data-ds-results aria-live="polite"></div>`;
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function roomCard(ctx: RenderContext, content: WebsiteContent, r: RoomCategoryInfo, showRates: boolean, layout: string) {
  const cur = content.settings.currency;
  const href = `${ctx.basePath}/rooms/${r.slug}`;
  if (content.templateId === 'heritage') {
    return `<article class="room-card hr-card">
  <a class="room-img" href="${esc(href)}">${r.images[0] ? img(r.images[0], r.name) : '<span class="img-ph">🛏️</span>'}${showRates && r.fromRate > 0 ? `<span class="hr-price">${esc(fmtMoney(r.fromRate, cur))} / night + GST</span>` : ''}</a>
  <div class="room-body">
    <h3><a href="${esc(href)}">${esc(r.name)}</a></h3>
    ${r.bedType ? `<p class="hr-spec">${esc(r.bedType)}</p>` : ''}
    ${r.maxOccupancy ? `<p class="hr-spec">Up to ${esc(String(r.maxOccupancy))} guests</p>` : ''}
    ${r.amenities.length ? `<p class="muted">${r.amenities.slice(0, 5).map(esc).join(' · ')}</p>` : ''}
    <div class="hr-btns"><a class="btn btn-ghost" href="${esc(href)}">Details</a><a class="btn btn-accent" href="${esc(href)}#booking">Book now</a></div>
  </div>
</article>`;
  }
  return `<article class="room-card ${layout === 'list' ? 'room-list' : ''}">
  <a class="room-img" href="${esc(href)}">${r.images[0] ? img(r.images[0], r.name) : '<span class="img-ph">🛏️</span>'}</a>
  <div class="room-body">
    <h3><a href="${esc(href)}">${esc(r.name)}</a></h3>
    <p class="muted">${[r.bedType, r.maxOccupancy ? `Up to ${r.maxOccupancy} guests` : ''].filter(Boolean).map(esc).join(' · ')}</p>
    ${r.amenities.length ? `<ul class="chips">${r.amenities.slice(0, 5).map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    <div class="room-foot">
      ${showRates && r.fromRate > 0 ? `<p class="price"><small>from</small> <strong>${esc(fmtMoney(r.fromRate, cur))}</strong><small>/night</small></p>` : '<span></span>'}
      <a class="btn btn-primary" href="${esc(href)}#booking">Book now</a>
    </div>
  </div>
</article>`;
}

function renderSection(s: WebsiteSection, content: WebsiteContent, ctx: RenderContext, isFirst: boolean): string {
  if (s.hidden) return '';
  const p = s.props;
  const cls = `sec bg-${s.style.background} pad-${s.style.paddingY} al-${s.style.align}${s.style.hideOnMobile ? ' hide-m' : ''}`;
  const wrap = (inner: string, extraCls = '', id = '') =>
    `<section class="${cls} sec-${s.type}${extraCls}" data-sec="${esc(s.id)}"${id ? ` id="${id}"` : ''}><div class="wrap">${inner}</div></section>`;

  switch (s.type) {
    case 'hero': {
      if (content.templateId === 'heritage') {
        const rates = ctx.rooms.map((r) => r.fromRate).filter((n) => n > 0);
        const from = rates.length ? `From ${fmtMoney(Math.min(...rates), content.settings.currency)} + GST per night` : '';
        const roomsPage = content.pages.find((pg) => pg.kind === 'rooms' && (pg.status === 'published' || ctx.mode === 'preview'));
        const roomsPageHref = roomsPage ? `${ctx.basePath}/${roomsPage.slug}` : '#rooms';
        return `<section class="hero-split${s.style.hideOnMobile ? ' hide-m' : ''}" data-sec="${esc(s.id)}"><div class="wrap">
  <div class="hs-card">
    <div class="hs-text">
      ${p.eyebrow ? `<p class="eyebrow">${esc(p.eyebrow)}</p>` : ''}
      ${p.heading ? `<h1>${esc(p.heading)}</h1>` : ''}
      ${p.subheading ? `<p class="lead">${esc(p.subheading)}</p>` : ''}
      ${from ? `<p class="hs-from">${esc(from)}</p>` : ''}
      <div class="hs-ctas">${p.ctaLabel ? `<a class="btn btn-primary" href="${esc(link(ctx, p.ctaHref || '#booking'))}">${esc(p.ctaLabel)}</a>` : ''}${roomsPageHref ? `<a class="link-u" href="${esc(roomsPageHref)}">Explore rooms</a>` : ''}</div>
    </div>
    <div class="hs-img">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.imageAlt)}"${isFirst ? ' fetchpriority="high"' : ' loading="lazy"'}>` : ''}</div>
  </div>
  ${p.showBookingBar ? `<div class="hs-book" id="booking">${bookingForm(ctx, content, true)}</div>` : ''}
</div></section>`;
      }
      const bg = p.image ? `style="--hero-img:url('${esc(p.image)}');--ov:${Number(p.overlay) / 100}"` : `style="--ov:0"`;
      return `<section class="hero h-${esc(p.height)} al-${s.style.align}${s.style.hideOnMobile ? ' hide-m' : ''}${p.image ? ' has-img' : ''}" data-sec="${esc(s.id)}" ${bg}>
  ${p.image ? `<img class="hero-bg" src="${esc(p.image)}" alt="${esc(p.imageAlt)}"${isFirst ? ' fetchpriority="high"' : ' loading="lazy"'}>` : ''}
  <div class="wrap hero-in">
    ${p.heading ? `<h1>${esc(p.heading)}</h1>` : ''}
    ${p.subheading ? `<p class="lead">${esc(p.subheading)}</p>` : ''}
    ${p.ctaLabel ? `<a class="btn btn-accent btn-lg" href="${esc(link(ctx, p.ctaHref || '#booking'))}">${esc(p.ctaLabel)}</a>` : ''}
    ${p.showBookingBar ? `<div class="hero-book" id="booking">${bookingForm(ctx, content, true)}</div>` : ''}
  </div>
</section>`;
    }
    case 'booking':
      return wrap(`${sectionHeading(p.heading, 2, p.eyebrow)}${p.note ? `<p class="muted">${esc(p.note)}</p>` : ''}${bookingForm(ctx, content)}`, '', 'booking');
    case 'about':
    case 'restaurant': {
      const media = p.image ? `<div class="split-img">${img(p.image, p.imageAlt || p.heading)}</div>` : '';
      const extra =
        s.type === 'restaurant'
          ? `${p.timings ? `<p class="muted">🕒 ${esc(p.timings)}</p>` : ''}${p.menuLink ? `<p><a class="btn btn-outline" href="${esc(link(ctx, p.menuLink))}">View menu</a></p>` : ''}`
          : '';
      const text = `<div class="split-text">${sectionHeading(p.heading, 2, p.eyebrow)}<div class="rich">${p.body || ''}</div>${extra}</div>`;
      return wrap(`<div class="split ${p.imagePosition === 'left' ? 'img-left' : ''}${media ? '' : ' no-img'}">${p.imagePosition === 'left' ? media + text : text + media}</div>`);
    }
    case 'rooms': {
      const cards = ctx.rooms.length
        ? `<div class="${p.layout === 'list' ? 'room-col' : 'grid g3'}">${ctx.rooms.map((r) => roomCard(ctx, content, r, p.showRates !== false, p.layout)).join('')}</div>`
        : '<p class="muted">Rooms will appear here once they are added in the PMS.</p>';
      return wrap(`${sectionHeading(p.heading, 2, p.eyebrow)}${p.intro ? `<p class="muted intro">${esc(p.intro)}</p>` : ''}${cards}`);
    }
    case 'amenities':
      return wrap(
        `${sectionHeading(p.heading, 2, p.eyebrow)}${p.intro ? `<p class="muted intro">${esc(p.intro)}</p>` : ''}<ul class="amen">${(p.items || [])
          .map((it: any) => `<li><span class="ico" aria-hidden="true">${esc(it.icon || '✓')}</span><span>${esc(it.label)}</span></li>`)
          .join('')}</ul>`
      );
    case 'gallery':
      return wrap(
        `${sectionHeading(p.heading, 2, p.eyebrow)}<div class="gal c${Number(p.columns) || 3}">${(p.images || [])
          .map((it: any) => `<figure>${img(it.src, it.alt || p.heading)}</figure>`)
          .join('')}</div>`
      );
    case 'offers':
      if (content.templateId === 'heritage') {
        const its = p.items || [];
        const numbered = its.every((it: any) => !it.image && !it.price);
        return wrap(
          `${sectionHeading(p.heading, 2, p.eyebrow)}<div class="grid ${numbered ? 'g4 hr-why' : 'g2 hr-pkg'}">${its
            .map((it: any, i: number) =>
              numbered
                ? `<article class="hr-num"><span class="n">${String(i + 1).padStart(2, '0')}</span><h3>${esc(it.title)}</h3>${it.description ? `<p class="muted">${esc(it.description)}</p>` : ''}</article>`
                : `<article class="card hr-offer">${it.image ? img(it.image, it.title, 'card-img') : ''}<div class="card-body"><h3>${esc(it.title)}</h3>${it.description ? `<p>${esc(it.description)}</p>` : ''}${it.validTill ? `<p class="small hr-gold">Valid till ${esc(it.validTill)}</p>` : ''}<div class="hr-foot">${it.price ? `<span class="muted">${esc(it.price)}</span>` : '<span></span>'}<a class="btn btn-accent" href="#booking">${esc(it.ctaLabel || 'Book now')}</a></div></div></article>`
            )
            .join('')}</div>`
        );
      }
      return wrap(
        `${sectionHeading(p.heading, 2, p.eyebrow)}<div class="grid g3">${(p.items || [])
          .map(
            (it: any) => `<article class="card offer">${it.image ? img(it.image, it.title, 'card-img') : ''}<div class="card-body"><h3>${esc(it.title)}</h3>${it.description ? `<p>${esc(it.description)}</p>` : ''}${it.price ? `<p class="price"><strong>${esc(it.price)}</strong></p>` : ''}${it.validTill ? `<p class="muted small">Valid till ${esc(it.validTill)}</p>` : ''}<a class="btn btn-outline" href="#booking">${esc(it.ctaLabel || 'Book now')}</a></div></article>`
          )
          .join('')}</div>`
      );
    case 'attractions':
      return wrap(
        `${sectionHeading(p.heading, 2, p.eyebrow)}<div class="grid g3">${(p.items || [])
          .map(
            (it: any) => `<article class="card">${it.image ? img(it.image, it.name, 'card-img') : ''}<div class="card-body"><h3>${esc(it.name)}</h3>${it.distance ? `<p class="muted small">📍 ${esc(it.distance)}</p>` : ''}${it.description ? `<p>${esc(it.description)}</p>` : ''}</div></article>`
          )
          .join('')}</div>`
      );
    case 'map': {
      const q = p.query || content.settings.mapQuery || content.settings.address;
      const frame = q
        ? `<div class="map" style="height:${Number(p.height) || 360}px"><iframe title="Map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${encodeURIComponent(q)}&amp;output=embed"></iframe></div>`
        : '<p class="muted">Add the hotel address to show the map.</p>';
      return wrap(
        `${sectionHeading(p.heading, 2, p.eyebrow)}${p.address ? `<p class="muted">📍 ${esc(p.address)}</p>` : ''}${frame}${q ? `<p><a class="btn btn-outline" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(q)}">Open in Google Maps</a></p>` : ''}`
      );
    }
    case 'reviews':
      return wrap(
        `${sectionHeading(p.heading, 2, p.eyebrow)}<div class="grid g3">${(p.items || [])
          .map(
            (it: any) => `<figure class="card review"><div class="stars" aria-label="${Number(it.rating)} out of 5">${'★'.repeat(Number(it.rating) || 5)}${'☆'.repeat(5 - (Number(it.rating) || 5))}</div><blockquote>${esc(it.text)}</blockquote><figcaption>— ${esc(it.name)}${it.source ? ` <span class="muted">(${esc(it.source)})</span>` : ''}</figcaption></figure>`
          )
          .join('')}</div>`
      );
    case 'contact': {
      const st = content.settings;
      const details = p.showDetails
        ? `<ul class="contact-list">${st.address ? `<li>📍 ${esc(st.address)}</li>` : ''}${st.phone ? `<li>📞 <a href="tel:${esc(digits(st.phone))}">${esc(st.phone)}</a></li>` : ''}${st.whatsapp ? `<li>💬 <a href="https://wa.me/${esc(waNumber(st.whatsapp))}" target="_blank" rel="noopener">WhatsApp ${esc(st.whatsapp)}</a></li>` : ''}${st.email ? `<li>✉️ <a href="mailto:${esc(st.email)}">${esc(st.email)}</a></li>` : ''}<li>🕒 Check-in ${esc(st.checkInTime)} · Check-out ${esc(st.checkOutTime)}</li></ul>`
        : '';
      const form = p.showForm
        ? `<form class="ds-enquiry card" data-ds-enquiry novalidate>
  <label><span>Your name</span><input name="name" required maxlength="80" autocomplete="name"></label>
  <label><span>Mobile</span><input name="mobile" required inputmode="tel" maxlength="15" autocomplete="tel"></label>
  <label><span>Email (optional)</span><input name="email" type="email" maxlength="120" autocomplete="email"></label>
  <label><span>Message</span><textarea name="message" rows="4" maxlength="1500" required></textarea></label>
  <input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
  <button class="btn btn-primary" type="submit">Send enquiry</button>
  <p class="form-msg" data-msg role="status"></p>
</form>`
        : '';
      return wrap(`${sectionHeading(p.heading, 2, p.eyebrow)}${p.intro ? `<p class="muted intro">${esc(p.intro)}</p>` : ''}<div class="split no-img contact">${details ? `<div>${details}</div>` : ''}${form ? `<div>${form}</div>` : ''}</div>`, '', 'contact');
    }
    case 'text':
      return wrap(`${sectionHeading(p.heading, 2, p.eyebrow)}<div class="rich">${p.body || ''}</div>`);
    case 'cta':
      return wrap(`<div class="cta">${sectionHeading(p.heading, 2, p.eyebrow)}${p.text ? `<p class="lead">${esc(p.text)}</p>` : ''}${p.ctaLabel ? `<a class="btn btn-accent btn-lg" href="${esc(link(ctx, p.ctaHref || '#booking'))}">${esc(p.ctaLabel)}</a>` : ''}</div>`);
    case 'blogList': {
      const posts = visiblePosts(content, ctx).slice(0, Number(p.count) || 3);
      if (!posts.length) return ctx.mode === 'preview' ? wrap(`${sectionHeading(p.heading, 2, p.eyebrow)}<p class="muted">Blog posts will appear here.</p>`) : '';
      return wrap(`${sectionHeading(p.heading, 2, p.eyebrow)}<div class="grid g3">${posts.map((po) => postCard(ctx, po)).join('')}</div><p><a class="btn btn-outline" href="${esc(`${ctx.basePath}/blog`)}">All articles</a></p>`);
    }
  }
  return '';
}

function postCard(ctx: RenderContext, po: BlogPost) {
  const href = `${ctx.basePath}/blog/${po.slug}`;
  return `<article class="card post"><a href="${esc(href)}">${po.coverImage ? img(po.coverImage, po.coverAlt || po.title, 'card-img') : ''}</a><div class="card-body">${po.publishedAt ? `<p class="muted small">${esc(fmtDate(po.publishedAt))}</p>` : ''}<h3><a href="${esc(href)}">${esc(po.title)}</a></h3>${po.excerpt ? `<p>${esc(po.excerpt)}</p>` : ''}</div></article>`;
}

function fmtDate(iso: string) {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

// ---------------------------------------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------------------------------------

function themeCss(content: WebsiteContent): string {
  const t = content.theme;
  const space = t.spacing === 'compact' ? 0.8 : t.spacing === 'airy' ? 1.3 : 1;
  const btnRadius = t.buttonStyle === 'pill' ? '999px' : `${t.radius}px`;
  return `:root{--p:${t.primary};--p-on:${readableOn(t.primary)};--a:${t.accent};--a-on:${readableOn(t.accent)};--bg:${t.background};--tx:${t.text};--muted-bg:${mix(t.background, t.primary, 0.05)};--line:${mix(t.background, t.text, 0.12)};--sub:${mix(t.text, t.background, 0.38)};--r:${t.radius}px;--br:${btnRadius};--sp:${space};--hf:'${t.headingFont}',Georgia,serif;--bf:'${t.bodyFont}',system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.btn-primary{background:var(--p);color:var(--p-on);border-color:var(--p)}.btn-accent{background:var(--a);color:var(--a-on);border-color:var(--a)}
${t.buttonStyle === 'outline' ? '.btn-primary,.btn-accent{background:transparent;color:var(--p)}.btn-accent{color:var(--a)}.hero .btn-accent,.bg-primary .btn-accent,.bg-dark .btn-accent{color:#fff;border-color:#fff}.nav a.btn{background:transparent;color:var(--p);border-color:var(--p)}' : ''}`;
}

const HERITAGE_CSS = `
.eyebrow{font:700 11.5px/1.4 var(--bf);letter-spacing:.22em;text-transform:uppercase;color:#9B7A3B;margin:0 0 .9em}
.tpl-heritage h1,.tpl-heritage h2,.tpl-heritage h3{font-weight:600;letter-spacing:-.005em}
.tpl-heritage .sec-title{font-size:clamp(1.9rem,3.6vw,2.75rem)}
.tpl-heritage .al-center .eyebrow{text-align:center}
.tpl-heritage .top{background:#F9F7F3;border-bottom:1px solid rgba(23,26,25,.1)}
.tpl-heritage .brand span{font-family:var(--hf);font-size:1.55rem;font-weight:600}
.tpl-heritage .nav a:not(.btn){font:600 12px/1 var(--bf);letter-spacing:.08em;text-transform:uppercase;color:#242827}
.tpl-heritage .nav a[aria-current]{color:var(--p)}
.tpl-heritage .btn{border-radius:3px;font:700 12px/1 var(--bf);letter-spacing:.14em;text-transform:uppercase;min-height:44px}
.tpl-heritage .btn-accent{background:#C9A86A;color:#171A19;border-color:#C9A86A}
.tpl-heritage .btn-ghost{background:transparent;color:#171A19;border:1px solid #171A19}
.link-u{font:700 12px/1 var(--bf);letter-spacing:.14em;text-transform:uppercase;color:#171A19;text-decoration:none;border-bottom:1px solid #171A19;padding-bottom:6px}
.hero-split{padding:18px 0 28px;background:#F9F7F3}
.hs-card{display:grid;grid-template-columns:42% 58%;border-radius:10px;overflow:hidden;background:#F5F0E6;min-height:500px}
.hs-text{padding:56px 44px;display:flex;flex-direction:column;justify-content:center}
.hs-text h1{font-size:clamp(2.4rem,4.4vw,3.7rem);line-height:1.05;margin-bottom:.45em}
.hs-text .lead{font-size:1.05rem;color:#5F6360;max-width:30ch}
.hs-from{font-weight:700;font-size:1.15rem;margin:.4em 0 1.4em}
.hs-ctas{display:flex;flex-wrap:wrap;align-items:center;gap:26px}
.hs-img img{width:100%;height:100%;object-fit:cover}
.hs-book{margin-top:22px;background:#fff;border:1px solid rgba(23,26,25,.1);border-radius:8px;padding:20px 24px}
.hs-book .ds-book{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) auto;gap:14px;align-items:end;background:none;box-shadow:none;padding:0}
.hs-book .ds-book label{min-width:0}.hs-book .ds-book input,.hs-book .ds-book select{width:100%;min-width:0}.tpl-heritage .nav a[aria-current]{background:none}
.hs-book .ds-book span{font:700 10.5px/1 var(--bf);letter-spacing:.16em;text-transform:uppercase;color:#171A19}
.tpl-heritage .bg-muted{background:#FAF8F4}
.tpl-heritage .bg-dark{background:#0B0B0C;color:#F5F2EB}
.tpl-heritage .bg-dark .eyebrow{color:#C9A86A}
.hr-card{background:#fff;border:1px solid rgba(23,26,25,.1);border-radius:2px;overflow:hidden}
.hr-card .room-img{position:relative;display:block;aspect-ratio:16/10;overflow:hidden}
.hr-card .room-img img{width:100%;height:100%;object-fit:cover}
.hr-price{position:absolute;right:14px;bottom:14px;background:rgba(11,11,12,.86);color:#E8D3A6;font-weight:600;font-size:.9rem;padding:7px 12px}
.hr-card .room-body{padding:22px 24px}
.hr-card h3{font-size:1.65rem}.hr-card h3 a{color:inherit;text-decoration:none}
.hr-spec{font-size:12.5px;letter-spacing:.08em;text-transform:uppercase;color:#5F6360;margin:0 0 .5em}
.hr-btns{display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid rgba(23,26,25,.1);padding-top:14px;margin-top:14px}
.grid.g4{grid-template-columns:repeat(4,1fr)}.grid.g2{grid-template-columns:repeat(2,1fr)}
.hr-num{border-top:1px solid rgba(201,168,106,.5);padding-top:18px;text-align:left}
.hr-num .n{font:600 2.2rem/1 var(--hf);color:#C9A86A;display:block;margin-bottom:.4em}
.hr-num h3{font-size:1.35rem}
.bg-dark .hr-offer{background:#161619;border:1px solid rgba(201,168,106,.35);border-radius:0;color:#F5F2EB}
.hr-offer h3{font-size:1.6rem}.hr-gold{color:#C9A86A}
.hr-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;border-top:1px solid rgba(201,168,106,.25);padding-top:16px;margin-top:10px}
.tpl-heritage .foot{background:#0B0B0C;color:#C7C1B7}.tpl-heritage .foot a{color:#E8D3A6}.tpl-heritage .foot h4{font-family:var(--hf);color:#fff;font-size:1.3rem}
@media (max-width:900px){.hs-card{grid-template-columns:1fr}.hs-img{order:-1;aspect-ratio:16/10}.hs-text{padding:30px 22px}.hs-book .ds-book{grid-template-columns:repeat(2,minmax(0,1fr))}.hs-book{padding:16px}.hs-book .ds-book button{grid-column:1/-1}.grid.g4,.grid.g2{grid-template-columns:1fr 1fr}}
@media (max-width:560px){.grid.g4,.grid.g2{grid-template-columns:1fr}}
`;

const BASE_CSS = `*,*::before,*::after{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.65 var(--bf)}img{max-width:100%;display:block}a{color:var(--p)}h1,h2,h3,h4{font-family:var(--hf);line-height:1.2;margin:0 0 .5em;color:inherit}h1{font-size:clamp(2rem,5vw,3.4rem)}h2{font-size:clamp(1.6rem,3.4vw,2.4rem)}h3{font-size:1.2rem}p{margin:0 0 1em}.wrap{width:100%;max-width:1160px;margin:0 auto;padding:0 20px}.muted{color:var(--sub)}.small{font-size:.875rem}.intro{max-width:720px;margin-bottom:1.6em}.al-center .intro{margin-left:auto;margin-right:auto}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:10px 22px;border-radius:var(--br);border:2px solid transparent;font:600 15px/1.2 var(--bf);text-decoration:none;cursor:pointer;transition:filter .15s,transform .15s}.btn:hover{filter:brightness(1.07)}.btn:active{transform:translateY(1px)}.btn-outline{background:transparent;color:var(--p);border-color:currentColor}.btn-lg{min-height:52px;padding:12px 30px;font-size:16px}.btn[disabled]{opacity:.6;cursor:wait}
.top{position:sticky;top:0;z-index:40;background:var(--bg);border-bottom:1px solid var(--line)}.top .wrap{display:flex;align-items:center;gap:16px;min-height:68px}.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--tx);font:700 1.2rem/1.1 var(--hf);margin-right:auto}.brand img{height:44px;width:auto}.nav{display:flex;gap:4px;align-items:center}.nav a{padding:8px 12px;border-radius:8px;color:var(--tx);text-decoration:none;font-weight:600;font-size:.95rem}.nav a:hover,.nav a[aria-current=page]{background:var(--muted-bg);color:var(--p)}.nav a.btn{color:var(--p-on);background:var(--p)}.nav a.btn:hover{filter:brightness(1.1)}.menu-btn{display:none;background:none;border:1px solid var(--line);border-radius:8px;width:44px;height:44px;font-size:22px;color:var(--tx)}
.sec{padding:calc(64px*var(--sp)) 0}.pad-sm{padding:calc(36px*var(--sp)) 0}.pad-lg{padding:calc(96px*var(--sp)) 0}.bg-muted{background:var(--muted-bg)}.bg-primary{background:var(--p);color:var(--p-on)}.bg-primary .muted{color:inherit;opacity:.85}.bg-dark{background:#11151C;color:#F3F4F6}.bg-dark .muted{color:#C3C8D0}.bg-primary a:not(.btn),.bg-dark a:not(.btn){color:inherit}.al-center{text-align:center}.al-center .grid,.al-center .amen{text-align:left}.sec-title{margin-bottom:.6em}
.hero{position:relative;display:flex;align-items:center;color:#fff;background:var(--p);overflow:hidden;min-height:58vh;padding:72px 0}.hero.h-md{min-height:44vh}.hero.h-full{min-height:88vh}.hero-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hero.has-img::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,var(--ov))}.hero-in{position:relative;z-index:1}.hero .lead{font-size:clamp(1.05rem,2vw,1.3rem);max-width:680px;opacity:.95}.hero.al-center .lead{margin-left:auto;margin-right:auto}.hero.al-center{text-align:center}.hero-book{margin-top:28px;background:rgba(255,255,255,.97);color:var(--tx);border-radius:var(--r);padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.25);text-align:left}
.ds-book{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) auto;gap:12px;align-items:end}.ds-book label,.ds-enquiry label{display:flex;flex-direction:column;gap:4px;font-size:.8rem;font-weight:700;text-transform:uppercase;letter-spacing:.03em;color:var(--sub)}input,select,textarea{font:16px var(--bf);color:var(--tx);background:#fff;border:1px solid var(--line);border-radius:calc(var(--r)*.6);padding:11px 12px;min-height:46px;width:100%}textarea{min-height:110px}input:focus,select:focus,textarea:focus{outline:2px solid var(--a);outline-offset:1px}.bg-primary input,.bg-dark input,.bg-primary select,.bg-dark select{color:#111}
.ds-results{margin-top:16px}.ds-res{display:grid;gap:12px}.res-row{display:grid;grid-template-columns:120px 1fr auto;gap:14px;align-items:center;background:#fff;color:var(--tx);border:1px solid var(--line);border-radius:var(--r);padding:12px}.res-row img{width:120px;height:84px;object-fit:cover;border-radius:calc(var(--r)*.6)}.res-row .price{margin:0;text-align:right}.res-none{padding:14px;border-radius:var(--r);background:#FEF3C7;color:#78350F}
.grid{display:grid;gap:22px}.g3{grid-template-columns:repeat(3,minmax(0,1fr))}.card{background:var(--bg);color:var(--tx);border:1px solid var(--line);border-radius:var(--r);overflow:hidden;display:flex;flex-direction:column}.card-img{width:100%;aspect-ratio:16/10;object-fit:cover}.card-body{padding:18px;display:flex;flex-direction:column;gap:6px;flex:1}.card-body .btn{margin-top:auto;align-self:flex-start}.card h3 a{text-decoration:none;color:inherit}
.room-card{background:var(--bg);color:var(--tx);border:1px solid var(--line);border-radius:var(--r);overflow:hidden;display:flex;flex-direction:column}.room-img{display:block;aspect-ratio:4/3;background:var(--muted-bg)}.room-img img{width:100%;height:100%;object-fit:cover}.img-ph{display:flex;height:100%;align-items:center;justify-content:center;font-size:42px}.room-body{padding:18px;display:flex;flex-direction:column;gap:6px;flex:1}.room-body h3 a{color:inherit;text-decoration:none}.room-foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:8px}.price{margin:0}.price strong{font-size:1.35rem;color:var(--p)}.price small{color:var(--sub)}.room-col{display:grid;gap:18px}.room-list{flex-direction:row}.room-list .room-img{width:40%;flex:none}
.chips{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:2px 0 0;padding:0}.chips li{font-size:.78rem;background:var(--muted-bg);color:var(--tx);padding:3px 9px;border-radius:999px}
.split{display:grid;grid-template-columns:1.05fr .95fr;gap:44px;align-items:center}.split.no-img{grid-template-columns:1fr 1fr;align-items:start}.split-img img{width:100%;border-radius:var(--r);aspect-ratio:4/3;object-fit:cover}.rich h2,.rich h3{margin-top:1em}.rich img{border-radius:var(--r);margin:1em 0}.rich blockquote{margin:1em 0;padding-left:16px;border-left:4px solid var(--a)}
.amen{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}.amen li{display:flex;gap:12px;align-items:center;padding:14px 16px;border:1px solid var(--line);border-radius:var(--r);background:var(--bg);color:var(--tx);font-weight:600}.amen .ico{font-size:22px}
.gal{display:grid;gap:12px;grid-template-columns:repeat(3,1fr)}.gal.c2{grid-template-columns:repeat(2,1fr)}.gal.c4{grid-template-columns:repeat(4,1fr)}.gal figure{margin:0}.gal img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:var(--r)}
.review blockquote{margin:0 0 10px;padding:18px 18px 0}.review figcaption{padding:0 18px 18px;font-weight:700}.stars{color:#F5A524;padding:18px 18px 0;letter-spacing:2px}
.map{border-radius:var(--r);overflow:hidden;border:1px solid var(--line);margin-bottom:14px}.map iframe{width:100%;height:100%;border:0}.contact-list{list-style:none;padding:0;margin:0;display:grid;gap:12px;font-size:1.05rem}.ds-enquiry{padding:20px;gap:12px;display:grid}.hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}.form-msg{margin:0;font-weight:600}.form-msg.ok{color:#047857}.form-msg.err{color:#B91C1C}
.cta{max-width:760px;margin:0 auto}.al-left .cta{margin:0}
.foot{background:#0F141B;color:#C9CED6;padding:48px 0 24px;font-size:.95rem}.foot a{color:#fff;text-decoration:none}.foot-grid{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:28px}.foot-grid-4{grid-template-columns:1.4fr 1fr 1fr 1fr}.foot-grid-5{grid-template-columns:1.4fr repeat(4,1fr)}.foot-grid-6{grid-template-columns:1.4fr repeat(5,1fr)}
.top.compact .menu-btn{display:inline-flex;align-items:center;justify-content:center}.top.compact .nav{display:none;position:absolute;left:0;right:0;top:100%;background:var(--bg);flex-direction:column;align-items:stretch;padding:10px 16px 16px;border-bottom:1px solid var(--line);box-shadow:0 10px 24px rgba(0,0,0,.08);max-height:80vh;overflow:auto}.top.compact .nav.open{display:flex}.top.compact .nav a,.top.compact .nav .dd-l{padding:12px}.top.compact .dd{flex-wrap:wrap}.top.compact .dd>a,.top.compact .dd>.dd-l{flex:1}.top.compact .dd-m{position:static;width:100%;box-shadow:none;border:0;padding:0 0 0 14px}.top.compact .dd:hover .dd-m,.top.compact .dd:focus-within .dd-m{display:none}.top.compact .dd.open .dd-m{display:flex}
.ann{font-size:.9rem;padding:8px 0;text-align:center}.ann .wrap{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}.ann a{font-weight:700;text-decoration:underline;color:inherit}.ann-primary{background:var(--p);color:#fff}.ann-accent{background:var(--a);color:#111}.ann-dark{background:#111;color:#fff}
.dd{position:relative;display:inline-flex;align-items:center}.dd-t{border:0;background:none;color:inherit;cursor:pointer;padding:4px;font-size:.8rem}.nav .dd-l{padding:8px 12px;cursor:default;color:var(--tx);font-weight:600;font-size:.95rem}.tpl-heritage .nav .dd-l{font:600 12px/1 var(--bf);letter-spacing:.08em;text-transform:uppercase;color:#242827}.dd-m{display:none;position:absolute;top:100%;left:0;min-width:210px;background:var(--bg);border:1px solid var(--line);border-radius:8px;box-shadow:0 12px 28px rgba(0,0,0,.12);padding:6px;flex-direction:column;z-index:60}.dd-m a{display:block;white-space:nowrap}.dd:hover .dd-m,.dd:focus-within .dd-m,.dd.open .dd-m{display:flex}.foot h4{color:#fff;font-size:1rem;margin-bottom:10px}.foot ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}.foot-bottom{border-top:1px solid #263040;margin-top:30px;padding-top:18px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:.85rem}
.wa-btn{position:fixed;right:18px;bottom:18px;z-index:50;width:58px;height:58px;border-radius:50%;background:#25D366;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.25)}.wa-btn svg{width:30px;height:30px}
.cookie{position:fixed;left:16px;right:16px;bottom:16px;z-index:60;max-width:560px;margin:0 auto;background:#111827;color:#fff;border-radius:12px;padding:14px 16px;display:flex;gap:12px;align-items:center;font-size:.9rem}.cookie .btn{min-height:38px;padding:6px 16px;background:#fff;color:#111}
.modal{position:fixed;inset:0;z-index:80;background:rgba(15,20,27,.6);display:flex;align-items:flex-end;justify-content:center;padding:0}.modal[hidden]{display:none}.modal-box{background:var(--bg);color:var(--tx);width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:22px}.modal-box form{display:grid;gap:12px}.modal-box label{display:flex;flex-direction:column;gap:4px;font-size:.8rem;font-weight:700;color:var(--sub);text-transform:uppercase}.sum{background:var(--muted-bg);border-radius:var(--r);padding:12px 14px;font-size:.95rem}.sum b{color:var(--p)}.x{float:right;background:none;border:0;font-size:26px;line-height:1;cursor:pointer;color:var(--tx)}
.post-body{max-width:760px;margin:0 auto}.post-cover{border-radius:var(--r);margin:10px 0 24px;width:100%;aspect-ratio:16/8;object-fit:cover}.crumbs{font-size:.85rem;margin-bottom:14px}.crumbs a{color:var(--sub)}
.room-detail{display:grid;grid-template-columns:1.3fr .9fr;gap:36px;align-items:start}.rd-gal{display:grid;gap:10px;grid-template-columns:repeat(3,1fr)}.rd-gal img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:calc(var(--r)*.7)}.rd-gal img:first-child{grid-column:1/-1;aspect-ratio:16/9}.rd-side{position:sticky;top:90px;border:1px solid var(--line);border-radius:var(--r);padding:18px}.rd-side .ds-book{grid-template-columns:1fr 1fr}.rd-side .ds-book .btn{grid-column:1/-1}
.preview-bar{background:#FEF3C7;color:#78350F;text-align:center;font:600 13px/1.4 system-ui;padding:6px}.suspended{min-height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px}
@media (min-width:640px){.modal{align-items:center;padding:20px}.modal-box{border-radius:16px}}
@media (max-width:960px){.g3{grid-template-columns:repeat(2,minmax(0,1fr))}.ds-book{grid-template-columns:repeat(2,minmax(0,1fr))}.ds-book .btn{grid-column:1/-1}.split,.split.no-img,.room-detail{grid-template-columns:1fr;gap:26px}.split.img-left .split-img{order:-1}.split-img{order:-1}.foot-grid{grid-template-columns:1fr 1fr}.rd-side{position:static}.gal.c4{grid-template-columns:repeat(3,1fr)}}
@media (max-width:720px){.dd{flex-wrap:wrap}.dd>a,.dd>.dd-l{flex:1}.dd-m{position:static;width:100%;box-shadow:none;border:0;padding:0 0 0 14px}.dd:hover .dd-m,.dd:focus-within .dd-m{display:none}.dd.open .dd-m{display:flex}.menu-btn{display:inline-flex;align-items:center;justify-content:center}.nav{display:none;position:absolute;left:0;right:0;top:68px;background:var(--bg);flex-direction:column;align-items:stretch;padding:10px 16px 16px;border-bottom:1px solid var(--line);box-shadow:0 10px 24px rgba(0,0,0,.08)}.nav.open{display:flex}.nav a{padding:12px}.g3{grid-template-columns:1fr}.gal,.gal.c3,.gal.c4{grid-template-columns:repeat(2,1fr)}.foot-grid{grid-template-columns:1fr}.hide-m{display:none!important}.room-list{flex-direction:column}.room-list .room-img{width:100%}.res-row{grid-template-columns:84px 1fr}.res-row img{width:84px;height:64px}.res-row .res-act{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center}.res-row .price{text-align:left}.hero{min-height:auto;padding:56px 0}.hero-book{padding:12px}.sec{padding:calc(44px*var(--sp)) 0}.wrap{padding:0 16px}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.btn{transition:none}}`;

const WA_SVG = '<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.5.7 4.8 2 6.8L3 29l6.8-2.2c1.9 1.1 4 1.6 6.2 1.6 7 0 12.7-5.6 12.7-12.6S23 3 16 3zm0 23c-2 0-3.9-.5-5.5-1.5l-.4-.2-4 1.3 1.3-3.9-.3-.4c-1.1-1.7-1.7-3.6-1.7-5.7C5.4 9.9 10.2 5.2 16 5.2s10.6 4.7 10.6 10.4S21.8 26 16 26zm5.8-7.8c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1c-.3-.2-1.3-.5-2.5-1.5-.9-.8-1.5-1.8-1.7-2.1s0-.5.1-.6l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4s-1.2 1.1-1.2 2.8 1.2 3.2 1.4 3.5c.2.2 2.4 3.7 5.8 5.1 2.9 1.1 3.4.9 4 .8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z"/></svg>';

function header(content: WebsiteContent, ctx: RenderContext, currentSlug: string | null) {
  const st = content.settings;
  const pages = visiblePages(content, ctx).filter((p) => p.showInNav);
  const shownIds = new Set(pages.map((p) => p.id));
  const hasBlog = visiblePosts(content, ctx).length > 0;
  const pageLink = (p: WebsitePage) => {
    const href = p.kind === 'home' ? homeHref(ctx) : pageHref(ctx, p.slug);
    return `<a href="${esc(href)}"${currentSlug === p.slug ? ' aria-current="page"' : ''}>${esc(p.navLabel)}</a>`;
  };
  const items: string[] = [];
  for (const p of pages) {
    if (p.navParentId && shownIds.has(p.navParentId)) continue;
    const kids = pages.filter((k) => k.navParentId === p.id);
    items.push(kids.length ? dropdown(pageLink(p), p.navLabel, kids.map(pageLink)) : pageLink(p));
  }
  if (hasBlog) items.push(`<a href="${esc(`${ctx.basePath}/blog`)}"${currentSlug === '__blog' ? ' aria-current="page"' : ''}>Blog</a>`);
  for (const l of st.navLinks || []) {
    const top = l.url ? siteLink(ctx, l) : `<span class="dd-l">${esc(l.label)}</span>`;
    items.push(l.children?.length ? dropdown(top, l.label, l.children.map((c) => siteLink(ctx, c))) : top);
  }
  const a = st.announcement;
  const bar = a?.enabled && a.text
    ? `<div class="ann ann-${esc(a.style)}" role="note"><div class="wrap"><span>${esc(a.text)}</span>${a.linkLabel && a.url ? ` ${siteLink(ctx, { label: a.linkLabel, url: a.url, newTab: /^https?:/i.test(a.url) })}` : ''}</div></div>\n`
    : '';
  return `${bar}<header class="top"><div class="wrap">
  <a class="brand" href="${esc(homeHref(ctx))}">${st.logo ? `<img src="${esc(st.logo)}" alt="${esc(st.hotelName)} logo" width="120" height="44">` : ''}<span>${esc(st.hotelName)}</span></a>
  <button class="menu-btn" type="button" aria-label="Menu" aria-expanded="false" data-menu>☰</button>
  <nav class="nav" data-nav>${items.join('')}<a class="btn btn-primary" href="${esc(currentSlug === '' ? '#booking' : `${homeHref(ctx)}#booking`)}" style="margin-left:6px">Book now</a></nav>
</div></header>`;
}

function dropdown(top: string, label: string, kids: string[]) {
  return `<div class="dd">${top}<button class="dd-t" type="button" aria-label="${esc(`${label} menu`)}" aria-expanded="false" data-dd>▾</button><div class="dd-m">${kids.join('')}</div></div>`;
}

/** A hotel-defined link: site paths stay inside this website, outside URLs can open in a new tab. */
function siteLink(ctx: RenderContext, l: { label: string; url: string; newTab: boolean }) {
  const href = l.url.startsWith('/') ? `${ctx.basePath}${l.url === '/' ? '/' : l.url}` : l.url;
  return `<a href="${esc(href)}"${l.newTab ? ' target="_blank" rel="noopener"' : ''}>${esc(l.label)}</a>`;
}

function footer(content: WebsiteContent, ctx: RenderContext) {
  const st = content.settings;
  const pages = visiblePages(content, ctx);
  const policyPages = pages.filter((p) => ['privacy', 'cancellation', 'terms'].includes(p.kind));
  const policyShown = policyPages.filter((p) => p.showInFooter !== false);
  const otherPages = pages.filter((p) => p.kind !== 'home' && p.showInFooter !== false && !['privacy', 'cancellation', 'terms'].includes(p.kind)).slice(0, 10);
  const cols = st.footerColumns || [];
  const social = Object.entries(st.social).filter(([, v]) => v);
  return `<footer class="foot"><div class="wrap">
  <div class="foot-grid${cols.length ? ` foot-grid-${Math.min(cols.length + 3, 6)}` : ''}">
    <div><h4>${esc(st.hotelName)}</h4>${st.tagline ? `<p>${esc(st.tagline)}</p>` : ''}${st.address ? `<p>📍 ${esc(st.address)}</p>` : ''}${st.phone ? `<p>📞 <a href="tel:${esc(digits(st.phone))}">${esc(st.phone)}</a></p>` : ''}${st.email ? `<p>✉️ <a href="mailto:${esc(st.email)}">${esc(st.email)}</a></p>` : ''}</div>
    <div><h4>Explore</h4><ul>${otherPages.map((p) => `<li><a href="${esc(pageHref(ctx, p.slug))}">${esc(p.navLabel)}</a></li>`).join('')}${visiblePosts(content, ctx).length ? `<li><a href="${esc(`${ctx.basePath}/blog`)}">Blog</a></li>` : ''}</ul></div>
    <div><h4>Policies</h4><ul>${policyShown.map((p) => `<li><a href="${esc(pageHref(ctx, p.slug))}">${esc(p.title)}</a></li>`).join('')}<li>Check-in ${esc(st.checkInTime)} · Check-out ${esc(st.checkOutTime)}</li></ul>${social.length ? `<h4 style="margin-top:18px">Follow us</h4><ul>${social.map(([k, v]) => `<li><a href="${esc(v)}" target="_blank" rel="noopener">${esc(k.charAt(0).toUpperCase() + k.slice(1))}</a></li>`).join('')}</ul>` : ''}</div>
    ${cols.map((col) => `<div><h4>${esc(col.heading || 'Quick links')}</h4><ul>${col.links.map((l) => `<li>${siteLink(ctx, l)}</li>`).join('')}</ul></div>`).join('')}
  </div>
  <div class="foot-bottom"><span>© ${new Date().getUTCFullYear()} ${esc(st.hotelName)}${st.footerText ? ` · ${esc(st.footerText)}` : ''}</span><span>Booking engine by <a href="https://directstay.online" target="_blank" rel="noopener">DirectStay</a></span></div>
</div></footer>`;
}

/** The one script on the page: menu, booking search + request, enquiry form, cookie bar. */
function siteScript(): string {
  return `(function(){
var cfg=JSON.parse(document.body.getAttribute('data-ds')||'{}');
function q(s,r){return (r||document).querySelector(s)}function qa(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function el(t,c,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e}
function money(n){var s={INR:'₹',USD:'$',EUR:'€',GBP:'£',AED:'AED '}[cfg.currency]||'₹';return s+Math.round(n).toLocaleString(cfg.currency==='INR'?'en-IN':'en-US')}
qa('[data-dd]').forEach(function(b){b.addEventListener('click',function(e){e.preventDefault();var d=b.parentNode,o=d.classList.toggle('open');b.setAttribute('aria-expanded',o?'true':'false')})});
var mb=q('[data-menu]'),nav=q('[data-nav]');
var topBar=q('.top'),brand=q('.top .brand');function fitMenu(){if(!topBar||!nav)return;topBar.classList.remove('compact');var w=q('.top .wrap');if(window.innerWidth>720&&(w.scrollWidth>w.clientWidth+1||(brand&&brand.offsetHeight>46)))topBar.classList.add('compact')}fitMenu();window.addEventListener('resize',fitMenu);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitMenu);
if(mb&&nav)mb.addEventListener('click',function(){var o=nav.classList.toggle('open');mb.setAttribute('aria-expanded',o?'true':'false')});
if(cfg.preview){document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'';if(h.charAt(0)==='#')return;e.preventDefault();if(h.indexOf(cfg.base)===0||h.charAt(0)==='/'){window.parent&&window.parent.postMessage({type:'ds-site-nav',path:h.slice(cfg.base.length)||'/'},'*')}},true)}
function key(){return 'web-'+Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
var modal,lastSearch;
function closeModal(){if(modal){modal.hidden=true}}
function openBooking(r,s){
 if(!modal){modal=el('div','modal');modal.hidden=true;modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');document.body.appendChild(modal);modal.addEventListener('click',function(e){if(e.target===modal)closeModal()})}
 modal.innerHTML='';var box=el('div','modal-box');modal.appendChild(box);
 var x=el('button','x','×');x.type='button';x.setAttribute('aria-label','Close');x.onclick=closeModal;box.appendChild(x);
 box.appendChild(el('h3',null,'Book '+r.category));
 var sum=el('div','sum');sum.textContent=s.checkIn+' → '+s.checkOut+' · '+r.nights+' night'+(r.nights>1?'s':'')+' · '+s.adults+' adult'+(s.adults>1?'s':'')+(s.children>0?' · '+s.children+' child':'');
 var tot=el('div');tot.style.marginTop='6px';tot.appendChild(document.createTextNode('Total: '));var b=el('b',null,money(r.total));tot.appendChild(b);if(r.tax>0){tot.appendChild(document.createTextNode(' (incl. taxes '+money(r.tax)+')'))}sum.appendChild(tot);box.appendChild(sum);
 var f=el('form');box.appendChild(f);
 function fld(lbl,name,type,req,extra){var l=el('label');l.appendChild(el('span',null,lbl));var i=el(type==='textarea'?'textarea':'input');i.name=name;if(type!=='textarea')i.type=type;if(req)i.required=true;for(var k in (extra||{}))i.setAttribute(k,extra[k]);l.appendChild(i);f.appendChild(l);return i}
 fld('Full name','guestName','text',true,{maxlength:'80',autocomplete:'name'});fld('Mobile number','mobile','tel',true,{maxlength:'15',inputmode:'tel',autocomplete:'tel'});fld('Email (for confirmation)','email','email',false,{maxlength:'120',autocomplete:'email'});fld('Special requests (optional)','note','textarea',false,{maxlength:'500',rows:'3'});
 var hp=el('input','hp');hp.name='website';hp.tabIndex=-1;hp.setAttribute('autocomplete','off');f.appendChild(hp);
 if(cfg.payNote){f.appendChild(el('p','muted small',cfg.payNote))}
 var msg=el('p','form-msg');var btn=el('button','btn btn-primary btn-lg','Confirm booking');btn.type='submit';f.appendChild(btn);f.appendChild(msg);
 var idem=key();
 f.addEventListener('submit',function(e){e.preventDefault();if(cfg.preview){msg.className='form-msg err';msg.textContent='Preview only. Publish the site to take bookings.';return}
  var d={category:r.category,checkIn:s.checkIn,checkOut:s.checkOut,adults:s.adults,children:s.children,guestName:f.guestName.value.trim(),mobile:f.mobile.value.trim(),email:f.email.value.trim(),note:f.note.value.trim(),website:hp.value,idempotencyKey:idem};
  if(d.guestName.length<2){msg.className='form-msg err';msg.textContent='Please enter your full name.';return}
  if(!/^[6-9][0-9]{9}$/.test(d.mobile.replace(/^(\\+?91)/,'').replace(/[^0-9]/g,''))){msg.className='form-msg err';msg.textContent='Please enter a valid 10-digit mobile number.';return}
  btn.disabled=true;msg.className='form-msg';msg.textContent='Booking your room…';
  fetch(cfg.api+'/book',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(res){return res.json().then(function(j){return{ok:res.ok,j:j}})}).then(function(o){
   if(o.ok&&o.j&&o.j.success){window.location.href=cfg.base+'/booking/'+encodeURIComponent(o.j.bookingId)+'?t='+encodeURIComponent(o.j.token);return}
   btn.disabled=false;msg.className='form-msg err';msg.textContent=(o.j&&o.j.error)||'Could not book. Please try again or call the hotel.'}).catch(function(){btn.disabled=false;msg.className='form-msg err';msg.textContent='Network problem. Please try again.'})});
 modal.hidden=false;setTimeout(function(){f.guestName.focus()},50)}
qa('[data-ds-book]').forEach(function(form){
 var out=form.nextElementSibling;var pre=form.getAttribute('data-category')||'';
 var ci=form.checkIn,co=form.checkOut;ci.addEventListener('change',function(){if(co.value<=ci.value){var d=new Date(ci.value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);co.value=d.toISOString().slice(0,10)}co.min=co.value&&ci.value?(function(){var d=new Date(ci.value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)})():co.min});
 form.addEventListener('submit',function(e){e.preventDefault();
  var s={checkIn:ci.value,checkOut:co.value,adults:Number(form.adults.value)||1,children:Number(form.children.value)||0};
  out.innerHTML='';if(!s.checkIn||!s.checkOut||s.checkOut<=s.checkIn){out.appendChild(el('div','res-none','Please choose a check-out date after the check-in date.'));return}
  var btn=q('button[type=submit]',form);btn.disabled=true;out.appendChild(el('p','muted','Checking live availability…'));
  fetch(cfg.api+'/availability?checkIn='+s.checkIn+'&checkOut='+s.checkOut+'&adults='+s.adults+'&children='+s.children).then(function(r){return r.json()}).then(function(j){
   btn.disabled=false;out.innerHTML='';
   if(!j||!j.success){out.appendChild(el('div','res-none',(j&&j.error)||'Could not check availability.'));return}
   var list=(j.categories||[]).filter(function(c){return !pre||c.category===pre});
   if(!list.length){out.appendChild(el('div','res-none','No rooms are free for these dates. Please try other dates or call us.'));return}
   var wrap=el('div','ds-res');out.appendChild(wrap);
   list.forEach(function(c){var row=el('div','res-row');
    if(c.image){var im=el('img');im.src=c.image;im.alt=c.category;im.loading='lazy';row.appendChild(im)}else{row.appendChild(el('div','img-ph','🛏️'))}
    var mid=el('div');mid.appendChild(el('h3',null,c.category));mid.appendChild(el('p','muted small',(c.available>0?c.available+' room'+(c.available>1?'s':'')+' left':'')+(c.maxOccupancy?' · up to '+c.maxOccupancy+' guests':'')));row.appendChild(mid);
    var act=el('div','res-act');
    if(c.available>0&&c.fits!==false){var pr=el('p','price');pr.appendChild(el('strong',null,money(c.total)));pr.appendChild(el('small',null,' for '+c.nights+' night'+(c.nights>1?'s':'')));act.appendChild(pr);var bb=el('button','btn btn-primary','Book');bb.type='button';bb.onclick=function(){openBooking(c,s)};act.appendChild(bb)}
    else{act.appendChild(el('p','muted small',c.available>0?'Too many guests for this room':'Sold out'))}
    row.appendChild(act);wrap.appendChild(row)})
  }).catch(function(){btn.disabled=false;out.innerHTML='';out.appendChild(el('div','res-none','Network problem. Please try again.'))})})});
qa('[data-ds-enquiry]').forEach(function(f){var m=q('[data-msg]',f);f.addEventListener('submit',function(e){e.preventDefault();
 if(cfg.preview){m.className='form-msg err';m.textContent='Preview only.';return}
 var d={name:f.name.value.trim(),mobile:f.mobile.value.trim(),email:f.email.value.trim(),message:f.message.value.trim(),website:f.website.value};
 if(!d.name||!d.mobile||!d.message){m.className='form-msg err';m.textContent='Please fill name, mobile and message.';return}
 var b=q('button',f);b.disabled=true;fetch(cfg.api+'/enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json()}).then(function(j){b.disabled=false;if(j&&j.success){f.reset();m.className='form-msg ok';m.textContent='Thank you! We will contact you shortly.'}else{m.className='form-msg err';m.textContent=(j&&j.error)||'Could not send. Please call us.'}}).catch(function(){b.disabled=false;m.className='form-msg err';m.textContent='Network problem. Please try again.'})})});
var cb=q('[data-cookie]');if(cb){var ok=false;try{ok=localStorage.getItem('ds-cookie-ok')==='1'}catch(e){}if(!ok)cb.hidden=false;q('button',cb).onclick=function(){cb.hidden=true;try{localStorage.setItem('ds-cookie-ok','1')}catch(e){}}}
qa('[data-cancel]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();if(!confirm('Cancel this booking?'))return;var b=q('button',f),m=q('[data-msg]',f);b.disabled=true;fetch(cfg.api+'/booking/'+encodeURIComponent(f.getAttribute('data-id'))+'/cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:f.getAttribute('data-token')})}).then(function(r){return r.json()}).then(function(j){if(j&&j.success){location.reload()}else{b.disabled=false;m.className='form-msg err';m.textContent=(j&&j.error)||'Could not cancel. Please call the hotel.'}}).catch(function(){b.disabled=false})})});
})();`;
}

type DocMeta = {
  title: string;
  description: string;
  canonicalPath: string;
  ogImage: string;
  noindex: boolean;
  jsonLd: any[];
  ogType?: string;
};

function documentHtml(content: WebsiteContent, ctx: RenderContext, meta: DocMeta, body: string, currentSlug: string | null) {
  const st = content.settings;
  const t = content.theme;
  const fonts = Array.from(new Set([t.headingFont, t.bodyFont]))
    .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;600;700`)
    .join('&');
  const canonical = `${ctx.canonicalBase}${meta.canonicalPath === '/' ? '/' : meta.canonicalPath}`;
  const ogImage = meta.ogImage ? (meta.ogImage.startsWith('/') ? `${originOf(ctx.canonicalBase)}${meta.ogImage}` : meta.ogImage) : '';
  const noindex = meta.noindex || content.seo.noindexSite || ctx.mode === 'preview';
  const ga = content.seo.googleAnalyticsId && ctx.mode === 'public' ? content.seo.googleAnalyticsId : '';
  const cfg = {
    api: ctx.apiBase,
    base: ctx.basePath,
    currency: st.currency,
    preview: ctx.mode === 'preview',
    payNote: [st.payment.payAtHotel && !/pay at the hotel/i.test(st.payment.note) ? 'Pay at the hotel.' : '', st.payment.showUpi && st.payment.upiId ? `UPI: ${st.payment.upiId}.` : '', st.payment.note].filter(Boolean).join(' '),
  };
  const jsonLd = meta.jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('');
  const wa = st.whatsappButton.enabled && st.whatsapp
    ? `<a class="wa-btn" href="https://wa.me/${esc(waNumber(st.whatsapp))}${st.whatsappButton.message ? `?text=${encodeURIComponent(st.whatsappButton.message)}` : ''}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${WA_SVG}</a>`
    : '';
  const cookie = st.cookieNotice.enabled
    ? `<div class="cookie" data-cookie hidden><span>${esc(st.cookieNotice.text || 'We use cookies to improve your experience.')}</span><button class="btn" type="button">OK</button></div>`
    : '';
  return `<!doctype html>
<html lang="${st.language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<link rel="canonical" href="${esc(canonical)}">
${noindex ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<meta property="og:type" content="${meta.ogType || 'website'}">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(st.hotelName)}">
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}"><meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<meta name="theme-color" content="${esc(t.primary)}">
${content.seo.searchConsoleToken && ctx.mode === 'public' ? `<meta name="google-site-verification" content="${esc(content.seo.searchConsoleToken)}">` : ''}
${st.favicon ? `<link rel="icon" href="${esc(st.favicon)}">` : st.logo ? `<link rel="icon" href="${esc(st.logo)}">` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}&display=swap">
<style>${BASE_CSS}${themeCss(content)}${content.templateId === 'heritage' ? HERITAGE_CSS : ''}</style>
${jsonLd}
${ga ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(ga)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${esc(ga)}');</script>` : ''}
</head>
<body class="tpl-${esc(content.templateId)}" data-ds="${esc(JSON.stringify(cfg))}">
${ctx.mode === 'preview' ? '<div class="preview-bar">Preview — this is how your website will look. Bookings are switched off in preview.</div>' : ''}
${header(content, ctx, currentSlug)}
<main id="main">${body}</main>
${footer(content, ctx)}
${wa}${cookie}
<script>${siteScript()}</script>
</body>
</html>`;
}

function originOf(url: string) {
  const m = url.match(/^(https?:\/\/[^/]+)/i);
  return m ? m[1] : '';
}

function titleFor(content: WebsiteContent, title: string) {
  const suffix = content.seo.titleSuffix || content.settings.hotelName;
  if (!suffix || title.toLowerCase().includes(suffix.toLowerCase())) return title;
  return `${title} | ${suffix}`;
}

function hotelJsonLd(content: WebsiteContent, ctx: RenderContext) {
  const st = content.settings;
  const ld: any = {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: st.hotelName,
    url: `${ctx.canonicalBase}/`,
    checkinTime: st.checkInTime,
    checkoutTime: st.checkOutTime,
  };
  if (st.phone) ld.telephone = st.phone;
  if (st.email) ld.email = st.email;
  if (st.address) ld.address = { '@type': 'PostalAddress', streetAddress: st.address };
  if (st.logo) ld.logo = st.logo.startsWith('/') ? `${originOf(ctx.canonicalBase)}${st.logo}` : st.logo;
  const amen = content.pages.flatMap((p) => p.sections.filter((s) => s.type === 'amenities')).flatMap((s) => s.props.items || []);
  if (amen.length) ld.amenityFeature = amen.slice(0, 20).map((a: any) => ({ '@type': 'LocationFeatureSpecification', name: a.label, value: true }));
  const prices = ctx.rooms.map((r) => r.fromRate).filter((n) => n > 0);
  if (prices.length) ld.priceRange = `${fmtMoney(Math.min(...prices), st.currency)} - ${fmtMoney(Math.max(...prices), st.currency)}`;
  const sameAs = Object.values(st.social).filter(Boolean);
  if (sameAs.length) ld.sameAs = sameAs;
  return ld;
}

// ---------------------------------------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------------------------------------

export function renderWebsitePath(content: WebsiteContent, ctx: RenderContext): RenderResult {
  const raw = ctx.path.split('?')[0].replace(/\/{2,}/g, '/');
  const path = raw.length > 1 ? raw.replace(/\/+$/, '') : '/';
  if (ctx.suspendedMessage) {
    return {
      status: 503,
      html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(content.settings.hotelName || 'Website')}</title><style>body{font:16px/1.6 system-ui;margin:0;color:#1f2937}.suspended{min-height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px}</style></head><body><div class="suspended"><div><h1>${esc(content.settings.hotelName || 'This website')}</h1><p>${esc(ctx.suspendedMessage)}</p>${content.settings.phone ? `<p>Call: <a href="tel:${esc(digits(content.settings.phone))}">${esc(content.settings.phone)}</a></p>` : ''}</div></div></body></html>`,
    };
  }

  // Redirects configured by the hotel (only for public visitors).
  if (ctx.mode === 'public') {
    const r = content.seo.redirects.find((x) => x.from.replace(/\/+$/, '').toLowerCase() === path.toLowerCase());
    if (r) return { status: 301, location: link(ctx, r.to) };
  }

  const pages = visiblePages(content, ctx);
  const descFallback = content.seo.defaultDescription || content.settings.tagline || content.settings.hotelName;

  // Page
  const pageSlug = path === '/' ? '' : path.slice(1);
  const page = pages.find((p) => p.slug === pageSlug && !pageSlug.includes('/'));
  if (page) return renderPage(content, ctx, page, descFallback);

  // Room details: /rooms/<category-slug>
  const roomMatch = path.match(/^\/rooms\/([a-z0-9-]{1,80})$/);
  if (roomMatch) {
    const room = ctx.rooms.find((r) => r.slug === roomMatch[1]);
    if (room) return renderRoom(content, ctx, room, descFallback);
  }

  // Blog
  if (path === '/blog') return renderBlogIndex(content, ctx, descFallback);
  const postMatch = path.match(/^\/blog\/([a-z0-9-]{1,80})$/);
  if (postMatch) {
    const post = visiblePosts(content, ctx).find((p) => p.slug === postMatch[1]);
    if (post) return renderPost(content, ctx, post, descFallback);
  }

  // Booking confirmation
  if (/^\/booking\/[A-Za-z0-9_-]{3,80}$/.test(path) && ctx.bookingView) return renderBookingView(content, ctx, descFallback);

  return {
    status: 404,
    html: documentHtml(
      content,
      ctx,
      { title: titleFor(content, 'Page not found'), description: descFallback, canonicalPath: path, ogImage: '', noindex: true, jsonLd: [] },
      `<section class="sec"><div class="wrap al-center" style="text-align:center"><h1>Page not found</h1><p class="muted">The page you are looking for is not here.</p><a class="btn btn-primary" href="${esc(homeHref(ctx))}">Go to home page</a></div></section>`,
      null
    ),
  };
}

function renderPage(content: WebsiteContent, ctx: RenderContext, page: WebsitePage, descFallback: string): RenderResult {
  const sections = page.sections.map((s, i) => renderSection(s, content, ctx, i === 0)).join('\n');
  const hasBooking = page.sections.some((s) => !s.hidden && (s.type === 'booking' || (s.type === 'hero' && s.props.showBookingBar)));
  const bookingFallback = page.kind === 'home' && !hasBooking
    ? `<section class="sec bg-muted" id="booking"><div class="wrap"><h2 class="sec-title">Check availability</h2>${bookingForm(ctx, content)}</div></section>`
    : '';
  const firstImg = page.sections.find((s) => s.props?.image)?.props.image || '';
  const title = page.seo.title || (page.kind === 'home' ? content.settings.hotelName : page.title);
  const jsonLd: any[] = page.kind === 'home' ? [hotelJsonLd(content, ctx)] : [];
  return {
    status: 200,
    html: documentHtml(
      content,
      ctx,
      {
        title: page.kind === 'home' && !page.seo.title ? [content.settings.hotelName, content.settings.tagline].filter(Boolean).join(' – ') : titleFor(content, title),
        description: page.seo.description || descFallback,
        canonicalPath: page.kind === 'home' ? '/' : `/${page.slug}`,
        ogImage: page.seo.ogImage || content.seo.defaultOgImage || firstImg,
        noindex: page.seo.noindex,
        jsonLd,
      },
      sections + bookingFallback,
      page.slug
    ),
  };
}

function renderRoom(content: WebsiteContent, ctx: RenderContext, room: RoomCategoryInfo, descFallback: string): RenderResult {
  const cur = content.settings.currency;
  const gal = room.images.length
    ? `<div class="rd-gal">${room.images.slice(0, 7).map((s, i) => img(s, `${room.name} photo ${i + 1}`, '', i === 0)).join('')}</div>`
    : '<div class="room-img" style="border-radius:var(--r)"><span class="img-ph">🛏️</span></div>';
  const body = `<section class="sec"><div class="wrap">
  <p class="crumbs"><a href="${esc(homeHref(ctx))}">Home</a> › <span>${esc(room.name)}</span></p>
  <div class="room-detail">
    <div>${gal}<h1 style="margin-top:22px">${esc(room.name)}</h1>
      <p class="muted">${[room.bedType, room.maxOccupancy ? `Up to ${room.maxOccupancy} guests` : '', room.roomCount ? `${room.roomCount} room${room.roomCount > 1 ? 's' : ''} of this type` : ''].filter(Boolean).map(esc).join(' · ')}</p>
      ${room.description ? `<p>${esc(room.description)}</p>` : ''}
      ${room.amenities.length ? `<h3>In this room</h3><ul class="amen">${room.amenities.map((a) => `<li><span class="ico">✓</span><span>${esc(a)}</span></li>`).join('')}</ul>` : ''}
    </div>
    <aside class="rd-side" id="booking">${room.fromRate > 0 ? `<p class="price"><small>from</small> <strong>${esc(fmtMoney(room.fromRate, cur))}</strong><small>/night</small></p>` : ''}<h3>Check availability</h3>${bookingForm(ctx, content, true, room.name)}</aside>
  </div>
</div></section>`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'HotelRoom',
    name: room.name,
    occupancy: room.maxOccupancy ? { '@type': 'QuantitativeValue', maxValue: room.maxOccupancy } : undefined,
    bed: room.bedType || undefined,
    image: room.images.slice(0, 3).map((s) => (s.startsWith('/') ? `${originOf(ctx.canonicalBase)}${s}` : s)),
  };
  return {
    status: 200,
    html: documentHtml(
      content,
      ctx,
      {
        title: titleFor(content, room.name),
        description: `${room.name} at ${content.settings.hotelName}. ${room.bedType ? `${room.bedType}. ` : ''}${room.maxOccupancy ? `Up to ${room.maxOccupancy} guests. ` : ''}Book direct for the best rate.`.slice(0, 170) || descFallback,
        canonicalPath: `/rooms/${room.slug}`,
        ogImage: room.images[0] || content.seo.defaultOgImage,
        noindex: false,
        jsonLd: [ld],
      },
      body,
      null
    ),
  };
}

function renderBlogIndex(content: WebsiteContent, ctx: RenderContext, descFallback: string): RenderResult {
  const posts = visiblePosts(content, ctx);
  const body = `<section class="sec"><div class="wrap"><h1>Blog</h1><p class="muted intro">Travel tips, local guides and news from ${esc(content.settings.hotelName)}.</p>${
    posts.length ? `<div class="grid g3">${posts.map((p) => postCard(ctx, p)).join('')}</div>` : '<p class="muted">No articles yet.</p>'
  }</div></section>`;
  return {
    status: 200,
    html: documentHtml(content, ctx, { title: titleFor(content, 'Blog'), description: descFallback, canonicalPath: '/blog', ogImage: content.seo.defaultOgImage, noindex: false, jsonLd: [] }, body, '__blog'),
  };
}

function renderPost(content: WebsiteContent, ctx: RenderContext, post: BlogPost, descFallback: string): RenderResult {
  const body = `<article class="sec"><div class="wrap post-body">
  <p class="crumbs"><a href="${esc(homeHref(ctx))}">Home</a> › <a href="${esc(`${ctx.basePath}/blog`)}">Blog</a></p>
  <h1>${esc(post.title)}</h1>
  <p class="muted small">${[post.author ? `By ${post.author}` : '', post.publishedAt ? fmtDate(post.publishedAt) : '', post.status === 'draft' ? 'DRAFT' : ''].filter(Boolean).map(esc).join(' · ')}</p>
  ${post.coverImage ? img(post.coverImage, post.coverAlt || post.title, 'post-cover', true) : ''}
  <div class="rich">${post.body}</div>
  <p style="margin-top:30px"><a class="btn btn-primary" href="${esc(`${homeHref(ctx)}#booking`)}">Book your stay</a></p>
</div></article>`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    datePublished: post.publishedAt || undefined,
    author: post.author ? { '@type': 'Person', name: post.author } : { '@type': 'Organization', name: content.settings.hotelName },
    publisher: { '@type': 'Organization', name: content.settings.hotelName },
    mainEntityOfPage: `${ctx.canonicalBase}/blog/${post.slug}`,
    image: post.coverImage ? (post.coverImage.startsWith('/') ? `${originOf(ctx.canonicalBase)}${post.coverImage}` : post.coverImage) : undefined,
  };
  return {
    status: 200,
    html: documentHtml(
      content,
      ctx,
      {
        title: titleFor(content, post.seo.title || post.title),
        description: post.seo.description || post.excerpt || descFallback,
        canonicalPath: `/blog/${post.slug}`,
        ogImage: post.seo.ogImage || post.coverImage || content.seo.defaultOgImage,
        noindex: post.seo.noindex,
        jsonLd: [ld],
        ogType: 'article',
      },
      body,
      '__blog'
    ),
  };
}

function renderBookingView(content: WebsiteContent, ctx: RenderContext, descFallback: string): RenderResult {
  const b = ctx.bookingView!;
  const st = content.settings;
  const cancelled = b.status.toLowerCase() === 'cancelled';
  const statusLabel = cancelled ? 'Cancelled' : b.status === 'Pending' ? 'Request received' : b.status;
  const upi = st.payment.showUpi && st.payment.upiId ? `upi://pay?pa=${encodeURIComponent(st.payment.upiId)}&pn=${encodeURIComponent(st.hotelName)}&am=${Math.round(b.total)}&cu=INR&tn=${encodeURIComponent(`Booking ${b.id}`)}` : '';
  const body = `<section class="sec"><div class="wrap" style="max-width:720px">
  <div class="card"><div class="card-body" style="padding:26px">
    <p style="font-size:44px;margin:0">${cancelled ? '❌' : '✅'}</p>
    <h1 style="font-size:1.8rem">${cancelled ? 'Booking cancelled' : `Thank you, ${esc(b.guestName)}!`}</h1>
    <p class="muted">${cancelled ? 'This booking has been cancelled.' : 'Your booking request has reached the hotel. You will get a call or message to confirm.'}</p>
    <div class="sum" style="display:grid;gap:6px">
      <div>Booking ID: <b>${esc(b.id)}</b></div>
      <div>Status: <b>${esc(statusLabel)}</b></div>
      <div>Room: <b>${esc(b.roomCategory)}</b></div>
      <div>Stay: <b>${esc(b.checkInDate)} → ${esc(b.checkOutDate)}</b> (${b.nights} night${b.nights > 1 ? 's' : ''})</div>
      <div>Total: <b>${esc(fmtMoney(b.total, st.currency))}</b></div>
    </div>
    ${!cancelled && st.payment.payAtHotel && !/pay at the hotel/i.test(st.payment.note) ? '<p style="margin-top:14px">No advance needed. Pay at the hotel.</p>' : ''}
    ${!cancelled && upi ? `<p><a class="btn btn-outline" href="${esc(upi)}">Pay by UPI (${esc(st.payment.upiId)})</a></p>` : ''}
    ${st.payment.note && !cancelled ? `<p class="muted small">${esc(st.payment.note)}</p>` : ''}
    <p>Questions? ${st.phone ? `Call <a href="tel:${esc(digits(st.phone))}">${esc(st.phone)}</a>` : ''}${st.whatsapp ? ` or <a href="https://wa.me/${esc(waNumber(st.whatsapp))}" target="_blank" rel="noopener">WhatsApp us</a>` : ''}.</p>
    ${st.cancellationPolicy ? `<p class="muted small">Cancellation policy: ${esc(st.cancellationPolicy)}</p>` : ''}
    ${b.canCancel ? `<form data-cancel data-id="${esc(b.id)}" data-token="${esc(b.token)}" style="margin-top:16px"><button class="btn btn-outline" type="submit">Cancel booking</button><p class="form-msg" data-msg></p></form>` : ''}
    <p style="margin-top:16px"><a href="${esc(homeHref(ctx))}">← Back to website</a></p>
  </div></div>
</div></section>`;
  return {
    status: 200,
    html: documentHtml(content, ctx, { title: titleFor(content, 'Your booking'), description: descFallback, canonicalPath: '/booking', ogImage: '', noindex: true, jsonLd: [] }, body, null),
  };
}

// ---------------------------------------------------------------------------------------------------------
// sitemap.xml / robots.txt
// ---------------------------------------------------------------------------------------------------------

export function renderSitemap(content: WebsiteContent, ctx: RenderContext, lastmod: string): string {
  const urls: Array<{ loc: string; pri: string }> = [];
  for (const p of content.pages) {
    if (p.status !== 'published' || p.seo.noindex) continue;
    urls.push({ loc: p.kind === 'home' ? `${ctx.canonicalBase}/` : `${ctx.canonicalBase}/${p.slug}`, pri: p.kind === 'home' ? '1.0' : '0.7' });
  }
  for (const r of ctx.rooms) urls.push({ loc: `${ctx.canonicalBase}/rooms/${r.slug}`, pri: '0.8' });
  const posts = content.posts.filter((p) => p.status === 'published' && !p.seo.noindex);
  if (posts.length) urls.push({ loc: `${ctx.canonicalBase}/blog`, pri: '0.6' });
  for (const p of posts) urls.push({ loc: `${ctx.canonicalBase}/blog/${p.slug}`, pri: '0.5' });
  const lm = lastmod.slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${esc(lm)}</lastmod><priority>${u.pri}</priority></url>`)
    .join('\n')}\n</urlset>\n`;
}

export function renderRobots(content: WebsiteContent, ctx: RenderContext, indexable: boolean): string {
  if (!indexable || content.seo.noindexSite) return 'User-agent: *\nDisallow: /\n';
  return `User-agent: *\nAllow: /\nDisallow: /booking/\nDisallow: /api/\n\nSitemap: ${ctx.canonicalBase}/sitemap.xml\n`;
}

/** Turns PMS rooms into public room categories (no room numbers, no guest data). */
export function buildRoomCategories(rooms: any[]): RoomCategoryInfo[] {
  const map = new Map<string, RoomCategoryInfo & { _amen: Set<string>; _img: Set<string> }>();
  for (const r of Array.isArray(rooms) ? rooms : []) {
    if (!r || r.isDeleted || r.deletedAt) continue;
    const name = String(r.category || r.type || 'Standard').trim().slice(0, 80) || 'Standard';
    const key = name.toLowerCase();
    let c = map.get(key);
    if (!c) {
      c = { name, slug: slugify(name) || 'room', fromRate: 0, maxOccupancy: 0, roomCount: 0, images: [], amenities: [], bedType: '', description: '', _amen: new Set(), _img: new Set() };
      map.set(key, c);
    }
    c.roomCount += 1;
    const rate = Number(r.rate ?? r.price ?? 0);
    if (rate > 0 && (c.fromRate === 0 || rate < c.fromRate)) c.fromRate = rate;
    c.maxOccupancy = Math.max(c.maxOccupancy, Number(r.maxOccupancy) || 0);
    if (!c.bedType && r.bedType) c.bedType = String(r.bedType).slice(0, 60);
    if (!c.description && r.description) c.description = String(r.description).slice(0, 600);
    for (const a of Array.isArray(r.amenities) ? r.amenities : []) if (a && c._amen.size < 16) c._amen.add(String(a).slice(0, 40));
    for (const im of Array.isArray(r.images) ? r.images : []) {
      const s = String(im || '');
      if ((/^\/api\/media\/[a-f0-9]{40}$/i.test(s) || /^https:\/\/[^\s"'<>]+$/i.test(s)) && c._img.size < 8) c._img.add(s);
    }
  }
  const used = new Set<string>();
  return Array.from(map.values()).map(({ _amen, _img, ...c }) => {
    let slug = c.slug;
    let n = 2;
    while (used.has(slug)) slug = `${c.slug}-${n++}`;
    used.add(slug);
    return { ...c, slug, amenities: Array.from(_amen), images: Array.from(_img) };
  });
}
