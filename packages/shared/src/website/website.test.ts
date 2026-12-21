import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeRichText,
  normalizeWebsiteContent,
  cleanLink,
  cleanImageUrl,
  validateCustomDomain,
  validateSiteSlug,
  TEMPLATE_IDS,
} from './model';
import { buildTemplateContent } from './templates';
import { renderWebsitePath, renderSitemap, renderRobots, buildRoomCategories, type RenderContext } from './render';

const ctx = (over: Partial<RenderContext> = {}): RenderContext => ({
  mode: 'public',
  basePath: '/site/demo',
  canonicalBase: 'https://directstay.online/site/demo',
  path: '/',
  siteSlug: 'demo',
  rooms: buildRoomCategories([
    { number: '101', category: 'Deluxe', rate: 2500, maxOccupancy: 3, amenities: ['AC'], images: ['javascript:alert(1)', '/api/media/' + 'a'.repeat(40)] },
    { number: '102', category: 'Deluxe', rate: 2200 },
    { number: '201', category: 'Family Room', rate: 4000, maxOccupancy: 5 },
  ]),
  apiBase: '/api/public/site/demo',
  todayIso: '2026-12-18',
  ...over,
});

test('rich text keeps safe tags and removes scripts, handlers and bad links', () => {
  const out = sanitizeRichText(
    '<p onclick="x()">Hi <b>there</b><script>alert(1)</script></p><img src=x onerror=alert(1)><a href="javascript:alert(1)">bad</a><a href="https://ok.com">ok</a><iframe src="https://evil"></iframe><svg onload=alert(1)></svg>'
  );
  assert.equal(out.includes('<script'), false);
  assert.equal(out.includes('onclick'), false);
  assert.equal(out.includes('onerror'), false);
  assert.equal(out.includes('javascript:'), false);
  assert.equal(out.includes('<iframe'), false);
  assert.equal(out.includes('<svg'), false);
  assert.ok(out.includes('<p>Hi <b>there</b></p>'));
  assert.ok(out.includes('<a href="https://ok.com" target="_blank" rel="noopener noreferrer nofollow">ok</a>'));
});

test('rich text escapes stray angle brackets and entities cannot smuggle tags', () => {
  const out = sanitizeRichText('5 < 6 and &lt;script&gt;alert(1)&lt;/script&gt; &#60;img src=x onerror=1&#62;');
  assert.equal(/<script|<img/i.test(out), false);
  assert.ok(out.includes('5 &lt; 6'));
});

test('links and images only allow safe schemes', () => {
  assert.equal(cleanLink('javascript:alert(1)'), '');
  assert.equal(cleanLink('//evil.com'), '');
  assert.equal(cleanLink('data:text/html,hi'), '');
  assert.equal(cleanLink('/about'), '/about');
  assert.equal(cleanLink('#booking'), '#booking');
  assert.equal(cleanLink('tel:+91 98765 43210'), 'tel:+91 98765 43210');
  assert.equal(cleanImageUrl('data:image/svg+xml;base64,AAAA'), '');
  assert.equal(cleanImageUrl('http://x.com/a.jpg'), '');
  assert.equal(cleanImageUrl('https://x.com/a.jpg'), 'https://x.com/a.jpg');
});

test('normalize: one home page first, unique slugs, unknown sections dropped, bad theme values replaced', () => {
  const c = normalizeWebsiteContent({
    templateId: 'nope',
    theme: { primary: 'red;}</style><script>', headingFont: 'Comic Sans' },
    pages: [
      { kind: 'about', title: 'About', slug: 'about', sections: [{ type: 'evil', props: {} }, { type: 'text', props: { body: '<b>x</b>' } }] },
      { kind: 'custom', title: 'About', slug: 'about' },
      { kind: 'custom', title: 'Blog', slug: 'blog' },
    ],
  });
  assert.equal(c.pages[0].kind, 'home');
  assert.deepEqual(c.pages.map((p) => p.slug), ['', 'about', 'about-2', 'blog-page']);
  assert.equal(c.pages[1].sections.length, 1);
  assert.equal(c.theme.primary, '#1F3A5F');
  assert.equal(c.theme.headingFont, 'Playfair Display');
  assert.equal(c.templateId, 'boutique');
});

test('every template builds and renders home, rooms, room detail, policies and 404', () => {
  for (const id of TEMPLATE_IDS) {
    const content = buildTemplateContent(id, { name: 'Hotel <Raj>', city: 'Raipur', phoneNumber: '9876543210', address: 'Station Road' });
    assert.ok(content.pages.length >= 10, id);
    const home = renderWebsitePath(content, ctx());
    assert.equal(home.status, 200, id);
    assert.ok(home.html!.includes('Hotel &lt;Raj&gt;'), `${id} escapes hotel name`);
    assert.equal(home.html!.includes('Hotel <Raj>'), false);
    assert.ok(home.html!.includes('data-ds-book'), `${id} has booking form`);
    assert.ok(home.html!.includes('"@type":"Hotel"'), `${id} has schema`);
    assert.equal(renderWebsitePath(content, ctx({ path: '/rooms/deluxe' })).status, 200);
    assert.equal(renderWebsitePath(content, ctx({ path: '/privacy-policy' })).status, 200);
    assert.equal(renderWebsitePath(content, ctx({ path: '/nope' })).status, 404);
  }
});

test('room categories hide room numbers, keep the lowest rate and drop unsafe images', () => {
  const rooms = ctx().rooms;
  assert.deepEqual(rooms.map((r) => [r.name, r.slug, r.fromRate, r.roomCount]), [
    ['Deluxe', 'deluxe', 2200, 2],
    ['Family Room', 'family-room', 4000, 1],
  ]);
  assert.deepEqual(rooms[0].images, ['/api/media/' + 'a'.repeat(40)]);
  assert.equal(JSON.stringify(rooms).includes('101'), false);
});

test('draft pages and posts are hidden from visitors but visible in preview', () => {
  const content = buildTemplateContent('budget', { name: 'Demo' });
  content.pages[1].status = 'draft';
  content.posts.push({ ...normalizeWebsiteContent({ posts: [{ title: 'Secret', status: 'draft' }] }).posts[0] });
  const slug = content.pages[1].slug;
  assert.equal(renderWebsitePath(content, ctx({ path: `/${slug}` })).status, 404);
  assert.equal(renderWebsitePath(content, ctx({ path: `/${slug}`, mode: 'preview' })).status, 200);
  assert.equal(renderWebsitePath(content, ctx({ path: '/blog/secret' })).status, 404);
  const sm = renderSitemap(content, ctx(), '2026-12-18');
  assert.equal(sm.includes(`/${slug}<`), false);
  assert.ok(sm.includes('/rooms/deluxe'));
  assert.ok(renderRobots(content, ctx(), true).includes('Sitemap: https://directstay.online/site/demo/sitemap.xml'));
  assert.equal(renderRobots(content, ctx(), false), 'User-agent: *\nDisallow: /\n');
});

test('redirects and preview noindex', () => {
  const content = normalizeWebsiteContent({ seo: { redirects: [{ from: '/old-page', to: '/about' }, { from: 'bad', to: '/x' }] } });
  assert.equal(content.seo.redirects.length, 1);
  const r = renderWebsitePath(content, ctx({ path: '/old-page' }));
  assert.equal(r.status, 301);
  assert.equal(r.location, '/site/demo/about');
  const p = renderWebsitePath(content, ctx({ mode: 'preview' }));
  assert.ok(p.html!.includes('noindex'));
});

test('domain and slug validation', () => {
  assert.equal(validateCustomDomain('https://WWW.Hotel-Raj.com/').host, 'www.hotel-raj.com');
  assert.ok(validateCustomDomain('foo.directstay.online').error);
  assert.ok(validateCustomDomain('localhost').error);
  assert.ok(validateCustomDomain('not a domain').error);
  assert.equal(validateSiteSlug('hotel-raj').slug, 'hotel-raj');
  assert.ok(validateSiteSlug('www').error);
  assert.ok(validateSiteSlug('-bad').error);
  assert.ok(validateSiteSlug('a').error);
});

test('menu and footer: links, dropdowns, footer columns and announcement bar', () => {
  const c = buildTemplateContent('heritage', { name: 'Demo Hotel', city: 'Raipur' } as any);
  const about = c.pages.find((p) => p.kind === 'about')!;
  const dining = c.pages.find((p) => p.slug === 'dining')!;
  const gallery = c.pages.find((p) => p.kind === 'gallery')!;
  const raw: any = {
    ...c,
    pages: c.pages.map((p) =>
      p.id === about.id ? { ...p, showInFooter: false, navParentId: dining.id }
        : p.id === gallery.id ? { ...p, navParentId: gallery.id } // self-parent is dropped
          : p),
    settings: {
      ...c.settings,
      navLinks: [
        { label: 'Map', url: 'https://maps.google.com/?q=demo' },
        { label: 'Bad', url: 'javascript:alert(1)' },
        { label: 'More', url: '', children: [{ label: 'Insta', url: 'https://instagram.com/demo' }, { label: 'x', url: 'javascript:1' }] },
      ],
      footerColumns: [
        { heading: 'Useful', links: [{ label: 'Dining', url: '/dining', newTab: false }, { label: '', url: '/x' }] },
        { heading: 'Empty', links: [] },
      ],
      announcement: { enabled: true, text: 'Winter offer 10% off', linkLabel: 'Book', url: '/offers', style: 'nope' },
    },
  };
  const n = normalizeWebsiteContent(raw);
  assert.deepEqual(n.settings.navLinks, [
    { label: 'Map', url: 'https://maps.google.com/?q=demo', newTab: true },
    { label: 'More', url: '', newTab: false, children: [{ label: 'Insta', url: 'https://instagram.com/demo', newTab: true }] },
  ]);
  assert.deepEqual(n.settings.footerColumns, [{ heading: 'Useful', links: [{ label: 'Dining', url: '/dining', newTab: false }] }]);
  assert.equal(n.settings.announcement.style, 'primary');
  assert.equal(n.pages.find((p) => p.id === about.id)!.navParentId, dining.id);
  assert.equal(n.pages.find((p) => p.id === gallery.id)!.navParentId, '');
  const html = renderWebsitePath(n, ctx()).html;
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /<div class="ann ann-primary" role="note"><div class="wrap"><span>Winter offer 10% off<\/span> <a href="\/site\/demo\/offers">Book<\/a>/);
  const nav = html.slice(html.indexOf('<nav'), html.indexOf('</nav>'));
  assert.match(nav, /href="https:\/\/maps\.google\.com\/\?q=demo" target="_blank" rel="noopener">Map</);
  // About sits inside the Dining dropdown, not at the top level.
  assert.match(nav, new RegExp(`<div class="dd"><a href="/site/demo/dining">Dining</a><button class="dd-t"[^>]*>▾</button><div class="dd-m"><a href="/site/demo/${about.slug}">About</a></div></div>`));
  assert.match(nav, /<div class="dd"><span class="dd-l">More<\/span>.*Insta<\/a><\/div><\/div>/);
  const foot = html.slice(html.indexOf('<footer'));
  assert.match(foot, /foot-grid foot-grid-4/);
  assert.match(foot, /<h4>Useful<\/h4><ul><li><a href="\/site\/demo\/dining">Dining<\/a>/);
  assert.doesNotMatch(foot, /Empty/);
  assert.doesNotMatch(foot, new RegExp(`href="/site/demo/${about.slug}"`));
});

test('heritage: the template name never becomes the hotel tagline', () => {
  const c = buildTemplateContent('heritage', { name: 'Raj Residency', city: 'Bhatapara' } as any);
  assert.equal(c.settings.tagline, 'Hotel in Bhatapara');
  const html = renderWebsitePath(c, ctx()).html;
  assert.doesNotMatch(html, /Heritage Classic/);
});
