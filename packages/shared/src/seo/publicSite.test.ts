import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicSiteData,
  buildPublicPlans,
  resolvePublicRoute,
  injectPublicSeo,
  buildPublicJsonLd,
  buildRobotsTxt,
  buildLlmsTxt,
  buildSitemapEntries,
  isMissingBlogPostPath,
  resolveRouteMeta,
  blogContentToHtml,
  isPublishedCmsItem,
  describePlan,
  routeFaqs,
  pricingCardDisplay,
  NAMED_CRAWLERS,
} from './publicSite';
import { LANDING_PAGES } from './landingPages';

const TEMPLATE =
  '<!doctype html><html><head><title>Old</title><meta name="description" content="old" />' +
  '<meta name="keywords" content="old" /><!-- DIRECTSTAY_SEO_START --><link rel="canonical" href="x" /><!-- DIRECTSTAY_SEO_END -->\n</head>' +
  '<body><div id="root"></div><script type="module" src="/assets/index-abc.js"></script></body></html>';

const sampleWebsite = {
  businessName: 'DirectStay',
  supportPhone: '7978563771',
  supportEmail: 'support@example.com',
  contactAddress: 'Puri, Odisha',
  pricingCards: [
    { id: 't', planKey: 'Trial', title: '7-Day Free Trial', priceText: '₹0', periodText: '/ 7 Days', gstText: '0', features: ['All modules'] },
    { id: 'm', planKey: 'Monthly', title: 'Monthly Pack', priceText: '₹1,899', periodText: '/ Month', gstText: '18%', features: [] },
    { id: 'y', planKey: 'Yearly', title: 'Yearly Pack', priceText: '₹14,000', periodText: '/ Year', gstText: '+ 18% GST (Total ₹1)', features: [] },
  ],
  blogs: [
    { id: 'b1', slug: 'good-post', title: 'Good <Post>', summary: 'S', content: '## Intro\nHello **world**\n- a\n- b', status: 'published', published: true, publishedAt: '2026-12-01' },
    { id: 'b2', slug: 'draft-post', title: 'Draft', content: 'x', status: 'draft', published: false },
    { id: 'b3', slug: 'hidden-post', title: 'Hidden', content: 'x', status: 'published', seo: { robotsIndex: 'noindex' } },
  ],
  seoSettings: {
    googleSiteVerification: 'abc123"><script>',
    bingSiteVerification: 'BING99',
    googleAnalyticsId: 'G-ABCD1234',
    pageSeoOverrides: { pricing: { seoTitle: 'Custom pricing title', robotsIndex: 'index' }, gallery: { robotsIndex: 'noindex' } },
  },
};

test('plans come from SuperAdmin pricing cards and GST totals are calculated, not copied', () => {
  const plans = buildPublicPlans(sampleWebsite, []);
  assert.equal(plans.length, 3);
  assert.equal(plans[1].price, 1899);
  assert.equal(plans[1].gstRate, 18);
  assert.equal(plans[1].total, 2240.82);
  assert.equal(plans[2].total, 16520);
  assert.equal(plans[0].gstRate, 0);
  assert.match(describePlan(plans[1]), /Monthly Pack: ₹1,899 per month \+ 18% GST \(₹2,240\.82 including GST\)/);
  assert.doesNotMatch(describePlan(plans[2]), /Total ₹1\b/);
});

test('every landing page resolves, has unique title/description and an H1 in the HTML', () => {
  const data = buildPublicSiteData({ systemWebsite: sampleWebsite });
  const titles = new Set<string>();
  const descs = new Set<string>();
  for (const lp of LANDING_PAGES) {
    const route = resolvePublicRoute(`/${lp.slug}/`, data);
    assert.ok(route, lp.slug);
    assert.equal(route!.kind, 'landing');
    titles.add(route!.title);
    descs.add(route!.description);
    const html = injectPublicSeo(TEMPLATE, route!, data);
    assert.equal((html.match(/<h1>/g) || []).length, 1, `${lp.slug} has one h1`);
    assert.ok(html.includes(`<link rel="canonical" id="directstay-canonical-link" href="https://directstay.online/${lp.slug}/" />`));
    assert.ok(!html.includes('href="x"'), 'old SEO block removed');
    assert.ok(html.includes('<div id="root"><div id="ds-ssr">'));
    assert.ok(html.includes('/assets/index-abc.js'), 'app bundle kept');
    assert.ok(lp.sections.length >= 2 && lp.faqs.length >= 3, lp.slug);
  }
  assert.equal(titles.size, LANDING_PAGES.length);
  assert.equal(descs.size, LANDING_PAGES.length);
  assert.equal(LANDING_PAGES.length, 10);
});

test('verification codes and GA4 are escaped and only valid ids are used', () => {
  const data = buildPublicSiteData({ systemWebsite: sampleWebsite });
  const html = injectPublicSeo(TEMPLATE, resolvePublicRoute('/', data)!, data);
  assert.ok(html.includes('<meta name="google-site-verification" content="abc123script" />'));
  assert.ok(html.includes('<meta name="msvalidate.01" content="BING99" />'));
  assert.ok(html.includes('googletagmanager.com/gtag/js?id=G-ABCD1234'));
  const bad = buildPublicSiteData({ systemWebsite: { seoSettings: { googleAnalyticsId: "G-1');alert(1)//" } } });
  assert.equal(bad.seo.googleAnalyticsId, '');
});

test('SuperAdmin overrides reach the page HTML; noindex pages leave the sitemap', () => {
  const data = buildPublicSiteData({ systemWebsite: sampleWebsite });
  const html = injectPublicSeo(TEMPLATE, resolvePublicRoute('/pricing', data)!, data);
  assert.ok(html.includes('<title>Custom pricing title</title>'));
  const gallery = injectPublicSeo(TEMPLATE, resolvePublicRoute('/gallery/', data)!, data);
  assert.ok(gallery.includes('<meta name="robots" content="noindex, follow" />'));
  const locs = buildSitemapEntries(data, '2026-12-25').map((e) => e.loc);
  assert.ok(!locs.includes('https://directstay.online/gallery/'));
  assert.ok(locs.includes('https://directstay.online/hotel-channel-manager/'));
  assert.ok(locs.includes('https://directstay.online/blog/good-post/'));
  assert.ok(!locs.some((l) => l.includes('draft-post') || l.includes('hidden-post')));
  assert.equal(new Set(locs).size, locs.length, 'no duplicates');
});

test('JSON-LD has the required types and FAQ answers match the visible page', () => {
  const data = buildPublicSiteData({ systemWebsite: sampleWebsite });
  const home = buildPublicJsonLd(resolvePublicRoute('/', data)!, data);
  const types = home['@graph'].map((n: any) => n['@type']).flat();
  for (const t of ['Organization', 'WebSite', 'SoftwareApplication', 'Product', 'FAQPage', 'WebPage']) assert.ok(types.includes(t), t);
  const route = resolvePublicRoute('/affordable-hotel-management-software/', data)!;
  const ld = buildPublicJsonLd(route, data);
  const faq = ld['@graph'].find((n: any) => n['@type'] === 'FAQPage');
  const html = injectPublicSeo(TEMPLATE, route, data);
  for (const q of faq.mainEntity) assert.ok(html.includes(q.acceptedAnswer.text.replace(/&/g, '&amp;')), q.name);
  assert.ok(!JSON.stringify(ld).includes('{PLANS}'));
  assert.ok(ld['@graph'].some((n: any) => n['@type'] === 'BreadcrumbList'));
  const post = buildPublicJsonLd(resolvePublicRoute('/blog/good-post/', data)!, data);
  assert.ok(post['@graph'].some((n: any) => n['@type'] === 'BlogPosting' && n.datePublished === '2026-12-01'));
  assert.equal(resolvePublicRoute('/blog/draft-post/', data), null);
  for (const r of LANDING_PAGES) assert.ok(routeFaqs(resolvePublicRoute(`/${r.slug}`, data)!, data).every((f) => !f.a.includes('{PLANS}')));
});

test('a script-closing string in CMS text cannot break out of the JSON-LD script', () => {
  const data = buildPublicSiteData({
    systemWebsite: { ...sampleWebsite, seoSettings: { faqSchemaItems: [{ q: 'Q</script><script>alert(1)</script>', a: 'A' }] } },
  });
  const html = injectPublicSeo(TEMPLATE, resolvePublicRoute('/', data)!, data);
  const ld = /<script id="directstay-jsonld-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1];
  assert.ok(!ld.includes('</script'));
  assert.equal(JSON.parse(ld)['@context'], 'https://schema.org');
  assert.ok(!html.includes('<script>alert(1)'));
});

test('robots.txt names the AI crawlers and keeps private paths blocked; custom text wins', () => {
  const data = buildPublicSiteData({ systemWebsite: sampleWebsite });
  const robots = buildRobotsTxt(data);
  for (const bot of NAMED_CRAWLERS) assert.ok(robots.includes(`User-agent: ${bot}`), bot);
  assert.equal((robots.match(/Disallow: \/api\//g) || []).length, 2);
  assert.ok(robots.includes('Sitemap: https://directstay.online/sitemap.xml'));
  const custom = buildPublicSiteData({ systemWebsite: { seoSettings: { robotsTxt: 'User-agent: *\nDisallow: /' } } });
  assert.equal(buildRobotsTxt(custom), 'User-agent: *\nDisallow: /\n');
});

test('llms.txt lists product pages, solutions, plans and contact', () => {
  const data = buildPublicSiteData({ systemWebsite: sampleWebsite });
  const txt = buildLlmsTxt(data);
  assert.ok(txt.startsWith('# DirectStay PMS\n\n> '));
  for (const lp of LANDING_PAGES) assert.ok(txt.includes(`https://directstay.online/${lp.slug}/`), lp.slug);
  assert.ok(txt.includes('Monthly Pack: ₹1,899 per month + 18% GST'));
  assert.ok(txt.includes('7978563771'));
  assert.ok(txt.includes('/blog/good-post/'));
});

test('blog text in HTML, Markdown-like lines or plain paragraphs becomes safe HTML', () => {
  const html = blogContentToHtml('# Title\n## Intro\nHello **world**\n- a\n- b\n<script>alert(1)</script>\n<p onclick="x()">ok</p>');
  assert.ok(html.includes('<h2>Title</h2>'));
  assert.ok(html.includes('<strong>world</strong>'));
  assert.ok(html.includes('<ul>'));
  assert.ok(!/<script/i.test(html));
  assert.ok(!/onclick/i.test(html));
});

test('unknown paths are left to the app', () => {
  const data = buildPublicSiteData({});
  for (const p of ['/admin', '/superadmin', '/api/x', '/site/abc', '/blog/none/', '/hotel-channel-manager/extra']) {
    assert.equal(resolvePublicRoute(p, data), null, p);
  }
  assert.equal(resolvePublicRoute('/HOTEL-CHANNEL-MANAGER', data)?.key, 'hotel-channel-manager');
});

test('pricing cards: typed totals are recalculated and the discount comes from the regular price', () => {
  const annual = pricingCardDisplay({ title: 'Annual Pack', priceText: '₹6,999', periodText: '/ Year', gstText: 'Regular Price: ₹11,999 • + 18% GST (Total ₹6,299)' });
  assert.equal(annual.gstLine, '+ 18% GST (Total ₹8,258.82)');
  assert.equal(annual.regularPrice, 11999);
  assert.equal(annual.discountPercent, 42);
  const premium = pricingCardDisplay({ title: 'Premium', priceText: '₹17,000', periodText: '/ Year', gstText: '+ 5% GST • Total ₹13,649' });
  assert.equal(premium.gstLine, '+ 5% GST • Total ₹17,850');
  assert.equal(premium.discountPercent, null);
  const plain = pricingCardDisplay({ title: 'Monthly', priceText: '₹1,899', periodText: '/ Month', gstText: '18%' });
  assert.equal(plain.gstLine, '18%');
  const trial = pricingCardDisplay({ title: 'Trial', priceText: '₹0', gstText: '0' });
  assert.equal(trial.gstLine, '0');
});

test('client reviews: only real entries, no stars without a rating, text escaped, hidden when empty', () => {
  const empty = buildPublicSiteData({ systemWebsite: { testimonials: [] } });
  const homeEmpty = injectPublicSeo('<html><head><title>x</title></head><body><div id="root"></div></body></html>', resolvePublicRoute('/', empty)!, empty);
  assert.ok(!homeEmpty.includes('id="reviews"'));

  const data = buildPublicSiteData({
    systemWebsite: {
      testimonialsHeading: 'Hotel owners on DirectStay',
      testimonials: [
        { id: 'a', authorName: 'A. Client', hotelName: 'Hotel One, Raipur', content: 'Billing is fast <b>now</b>', rating: 5 },
        { id: 'b', authorName: 'B. Client', hotelName: '', content: 'Good support', rating: 0 },
        { id: 'c', authorName: '', hotelName: 'X', content: 'no name', rating: 5 },
        { id: 'd', authorName: 'D', hotelName: 'Y', content: '   ', rating: 4 },
      ],
    },
  });
  assert.equal(data.testimonials.length, 2);
  assert.equal(data.testimonials[1].rating, 0);
  const html = injectPublicSeo('<html><head><title>x</title></head><body><div id="root"></div></body></html>', resolvePublicRoute('/', data)!, data);
  assert.ok(html.includes('<h2>Hotel owners on DirectStay</h2>'));
  assert.ok(html.includes('Billing is fast &lt;b&gt;now&lt;/b&gt;'));
  assert.equal((html.match(/Rating: /g) || []).length, 1);
  assert.ok(html.includes('Rating: 5 out of 5'));
  assert.ok(!html.includes('no name'));
});

test('blog/page publish rule: the Publish switch decides, status only when the switch was never used', () => {
  const now = Date.parse('2026-12-25T10:00:00Z');
  // Saved as draft in the editor, then published from the SuperAdmin list (old switch left status as draft).
  assert.equal(isPublishedCmsItem({ status: 'draft', published: true }, now), true);
  // Published in the editor, then switched off in the list.
  assert.equal(isPublishedCmsItem({ status: 'published', published: false }, now), false);
  assert.equal(isPublishedCmsItem({ status: 'published', published: true }, now), true);
  assert.equal(isPublishedCmsItem({ status: 'draft', published: false }, now), false);
  // Old posts with only the flag, or only the status.
  assert.equal(isPublishedCmsItem({ published: true }, now), true);
  assert.equal(isPublishedCmsItem({ status: 'published' }, now), true);
  assert.equal(isPublishedCmsItem({ title: 'x' }, now), false);
  // Scheduled: live at its time, or earlier if published by hand.
  assert.equal(isPublishedCmsItem({ status: 'scheduled', published: false, scheduledAt: '2026-12-25T09:00:00Z' }, now), true);
  assert.equal(isPublishedCmsItem({ status: 'scheduled', published: false, scheduledAt: '2026-12-26T09:00:00Z' }, now), false);
  assert.equal(isPublishedCmsItem({ status: 'scheduled', published: true, scheduledAt: '2026-12-26T09:00:00Z' }, now), true);
  assert.equal(isPublishedCmsItem(null, now), false);

  // Such a post now gets its own server page and a sitemap entry.
  const data = buildPublicSiteData({
    systemWebsite: {
      blogs: [
        { id: 'b1', title: 'Prevent double bookings', slug: 'prevent-double-bookings', status: 'draft', published: true, content: 'Text' },
        { id: 'b2', title: 'Hidden post', slug: 'hidden-post', status: 'published', published: false, content: 'Text' },
      ],
    },
  });
  assert.deepEqual(data.blogs.map((b) => b.slug), ['prevent-double-bookings']);
  assert.ok(resolvePublicRoute('/blog/prevent-double-bookings/', data));
  assert.equal(resolvePublicRoute('/blog/hidden-post/', data), null);
  const locs = buildSitemapEntries(data, '2026-12-25').map((e) => e.loc);
  assert.ok(locs.some((l) => l.endsWith('/blog/prevent-double-bookings/')));
  assert.ok(!locs.some((l) => l.includes('hidden-post')));
});

test('2027 plans: first-year price, regular price, save amount, renewal and GST', async () => {
  const { DIRECTSTAY_PRICING_CARDS } = await import('./pricingCards');
  const plans = buildPublicPlans({ pricingCards: DIRECTSTAY_PRICING_CARDS }, []);
  assert.deepEqual(
    plans.map((p) => [p.name, p.price, p.period, p.gstRate, p.regularPrice, p.renewalPrice]),
    [
      ['7-Day Free Trial', 0, 'for 7 days', 0, null, null],
      ['Standard Plan – PMS', 5999, 'per year', 18, 6999, 6999],
      ['Professional Plan – PMS + Channel Manager', 13999, 'per year', 18, 17999, 17999],
      ['Advanced Plan – PMS + Channel Manager', 24000, 'per year', 18, null, 24000],
    ]
  );
  assert.equal(
    describePlan(plans[1]),
    'Standard Plan – PMS: ₹5,999 per year + 18% GST (₹7,078.82 including GST) for the first year (regular ₹6,999, save ₹1,000), annual renewal ₹6,999'
  );
  assert.equal(
    describePlan(plans[3]),
    'Advanced Plan – PMS + Channel Manager: ₹24,000 per year + 18% GST (₹28,320 including GST), annual renewal ₹24,000'
  );
  const std = pricingCardDisplay(DIRECTSTAY_PRICING_CARDS[1]);
  assert.deepEqual([std.regularPrice, std.saveAmount, std.gstLine], [6999, 1000, '+ 18% GST • Annual renewal – ₹6,999']);
  const pro = pricingCardDisplay(DIRECTSTAY_PRICING_CARDS[2]);
  assert.deepEqual([pro.regularPrice, pro.saveAmount], [17999, 4000]);
  const adv = pricingCardDisplay(DIRECTSTAY_PRICING_CARDS[3]);
  assert.deepEqual([adv.regularPrice, adv.saveAmount, adv.gstLine], [null, null, '+ 18% GST • Annual renewal – ₹24,000']);
});

test('a blog canonical link to a page that does not exist is ignored (page and sitemap use the real URL)', () => {
  const blogs = [
    {
      id: 'b1',
      slug: 'hotel-management-software-how-to-manage-your-hotel-smarter-in-2026',
      title: 'Hotel Management Software: How to Manage Your Hotel Smarter in 2026',
      content: 'Body text',
      status: 'published',
      seo: { canonicalUrl: 'https://directstay.online/blog/best-hotel-management-software-india-2026' },
    },
    { id: 'b2', slug: 'second-post', title: 'Second', content: 'x', status: 'published', seo: { canonicalUrl: 'https://directstay.online/pricing' } },
    { id: 'b3', slug: 'third-post', title: 'Third', content: 'x', status: 'published', seo: { canonicalUrl: 'https://partner.example.com/original-article' } },
  ];
  const data = buildPublicSiteData({ systemWebsite: { blogs } });
  const real = 'https://directstay.online/blog/hotel-management-software-how-to-manage-your-hotel-smarter-in-2026/';
  const r1 = resolvePublicRoute('/blog/hotel-management-software-how-to-manage-your-hotel-smarter-in-2026/', data)!;
  assert.equal(resolveRouteMeta(r1, data).canonical, real);
  // A link to an existing page of this site is kept, written like the sitemap writes it.
  assert.equal(resolveRouteMeta(resolvePublicRoute('/blog/second-post/', data)!, data).canonical, 'https://directstay.online/pricing/');
  // Another website is kept as typed.
  assert.equal(resolveRouteMeta(resolvePublicRoute('/blog/third-post/', data)!, data).canonical, 'https://partner.example.com/original-article');

  const locs = buildSitemapEntries(data, '2026-12-26').map((e) => e.loc);
  assert.ok(locs.includes(real));
  assert.ok(!locs.some((l) => l.includes('best-hotel-management-software-india-2026')));
  assert.equal(locs.filter((l) => l === 'https://directstay.online/pricing/').length, 1);
});

test('isMissingBlogPostPath: only /blog/<slug> with no published post', () => {
  const blogs = [
    { slug: 'live-post', status: 'published' },
    { slug: 'hidden-post', status: 'published', seo: { robotsIndex: 'noindex' } },
    { slug: 'draft-post', status: 'draft' },
  ];
  assert.equal(isMissingBlogPostPath('/blog/live-post/', blogs), false);
  assert.equal(isMissingBlogPostPath('/blog/LIVE-POST', blogs), false);
  assert.equal(isMissingBlogPostPath('/blog/hidden-post/', blogs), false);
  assert.equal(isMissingBlogPostPath('/blog/draft-post/', blogs), true);
  assert.equal(isMissingBlogPostPath('/blog/best-hotel-management-software-india-2026', blogs), true);
  assert.equal(isMissingBlogPostPath('/blog/', blogs), false);
  assert.equal(isMissingBlogPostPath('/admin/blog/x', blogs), false);
  assert.equal(isMissingBlogPostPath('/pricing/', blogs), false);
});
