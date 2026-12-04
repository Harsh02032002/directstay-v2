/**
 * UI smoke test: opens the admin panel with a mocked API and clicks every sidebar entry (all modules and sub-menus),
 * recording page errors, error screens and a text fingerprint of each screen.
 *
 *   npx tsx tests/e2e/ui-smoke.ts http://localhost:3999 out.json
 *
 * Run against the v1 build and the v2 build and compare the two JSON files (tests/e2e/compare-smoke.mjs).
 * The default mode mocks API calls. With SMOKE_LIVE_API=1, pass a loopback API origin
 * connected to a disposable seeded database. The smoke signs in with the test admin.
 */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { DIRECTSTAY_PMS_SIDEBAR_TREE, type SidebarMenuNode } from '../../apps/web/src/app/sidebarNavigation';

const base = process.argv[2] || 'http://localhost:3999';
const out = process.argv[3] || 'ui-smoke.json';
const live = process.env.SMOKE_LIVE_API === '1';
const role = process.env.SMOKE_ROLE || 'Admin';

const leaves: { path: string[]; node: SidebarMenuNode }[] = [];
const walk = (nodes: SidebarMenuNode[], trail: string[]) => {
  for (const n of nodes) {
    if (n.children?.length) walk(n.children, [...trail, n.label]);
    else leaves.push({ path: [...trail, n.label], node: n });
  }
};
walk(DIRECTSTAY_PMS_SIDEBAR_TREE, []);

function mockApi(url: URL): { status: number; body: any; type?: string } {
  const p = url.pathname;
  if (p.startsWith('/api/db/state')) return { status: 200, body: { success: true, data: { _stateRevision: 1 } } };
  if (p.startsWith('/api/db/revision')) return { status: 200, body: { success: true, revision: 1 } };
  if (p.includes('/stream') || p.includes('/events')) return { status: 204, body: '' };
  if (p.startsWith('/api/notifications/unread-count')) return { status: 200, body: { success: true, unreadCount: 0 } };
  if (p.startsWith('/api/notifications')) return { status: 200, body: { success: true, notifications: [], data: [] } };
  if (p.startsWith('/api/auth/session') || p.startsWith('/api/auth/me'))
    return { status: 200, body: { success: true, valid: true, role, hotelId: 'hotel-1', username: 'smoke' } };
  return { status: 200, body: { success: true, data: [], items: [], logs: [], total: 0 } };
}

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const username = live ? process.env.TEST_HOTEL_ADMIN_USER || 'Harsh' : 'smoke';
  const hotel = live ? 'hotel-ci-admin' : 'hotel-1';
  let token = 'smoke-token';
  if (live) {
    const origin = new URL(base);
    if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1' || origin.href !== origin.origin + '/') {
      throw new Error('Live smoke requires a loopback HTTP origin');
    }
    const login = await ctx.request.post(base + '/api/auth/login', {
      data: { username, hotelId: hotel, role, password: process.env.TEST_HOTEL_ADMIN_PASSWORD || '123456', recordAuditLog: false },
      maxRedirects: 0,
    });
    if (!login.ok()) throw new Error('Smoke login failed: ' + login.status());
    const data = await login.json();
    token = data.sessionToken || data.token;
    if (!token) throw new Error('Smoke login did not issue a session');
  }
  await ctx.addInitScript(({ r, token, hotel, username }) => {
    for (const s of [localStorage, sessionStorage]) {
      s.setItem('pms_authenticated', 'true');
      s.setItem('pms_session_token', token);
      s.setItem('pms_role', r);
      s.setItem('pms_hotel_id', hotel);
      s.setItem('pms_user', username);
    }
  }, { r: role, token, hotel, username });
  if (!live) await ctx.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/version')) return route.continue();
    const m = mockApi(url);
    await route.fulfill({
      status: m.status,
      contentType: 'application/json',
      body: typeof m.body === 'string' ? m.body : JSON.stringify(m.body),
    });
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e?.message || e).slice(0, 300)));
  await page.goto(`${base}/admin`, { waitUntil: live ? 'domcontentloaded' : 'networkidle' });
  await page.waitForTimeout(1500);

  const results: any[] = [];
  const fingerprint = async () =>
    page.evaluate(() => {
      const main = (document.querySelector('main') || document.body) as HTMLElement;
      const text = (main.innerText || '').replace(/\s+/g, ' ').trim();
      return {
        headings: Array.from(main.querySelectorAll('h1,h2,h3'))
          .map((h) => (h as HTMLElement).innerText.trim())
          .filter(Boolean)
          .slice(0, 8),
        buttons: main.querySelectorAll('button').length,
        inputs: main.querySelectorAll('input,select,textarea').length,
        tables: main.querySelectorAll('table').length,
        textLength: text.length,
        errorScreen: /something went wrong|unexpected application error|failed to load/i.test(text),
      };
    });

  results.push({ path: ['(initial /admin)'], errors: [...errors], ...(await fingerprint()) });
  for (const leaf of leaves) {
    errors.length = 0;
    let clicked = true;
    try {
      for (const label of leaf.path.slice(0, -1)) {
        const parent = page.locator('aside, nav').getByText(label, { exact: true }).first();
        if (await parent.isVisible().catch(() => false)) {
          const expanded = await page.locator('aside, nav').getByText(leaf.path[leaf.path.length - 1], { exact: true }).first().isVisible().catch(() => false);
          if (!expanded) await parent.click({ timeout: 3000 });
        }
      }
      await page.locator('aside, nav').getByText(leaf.node.label, { exact: true }).first().click({ timeout: 3000 });
    } catch {
      clicked = false;
    }
    await page.waitForTimeout(700);
    const popup = ctx.pages().length > 1;
    for (const extra of ctx.pages().slice(1)) await extra.close();
    results.push({ path: leaf.path, id: leaf.node.id, clicked, popup, errors: [...errors], ...(await fingerprint()) });
  }
  // Public pages and the other portals, without a session
  const anon = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  if (!live) await anon.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/version')) return route.continue();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: null }) });
  });
  const publicRoutes = [
    '/', '/features/', '/pricing/', '/free-trial/', '/hotel-reservation-software/', '/hotel-billing-software/',
    '/about/', '/contact/', '/blog/', '/privacy-policy/', '/terms-and-conditions/', '/refund-policy/', '/data-security/',
    '/login', '/admin', '/superadmin', '/hotelowner', '/pos', '/book/hotel-1', '/digital-menu/hotel-1', '/prototype',
    '/no-such-page',
  ];
  for (const r of publicRoutes) {
    const p = await anon.newPage();
    const errs: string[] = [];
    p.on('pageerror', (e) => errs.push(String(e?.message || e).slice(0, 300)));
    await p.goto(base + r.replace(/hotel-1$/, hotel), { waitUntil: live ? 'domcontentloaded' : 'networkidle' }).catch((e) => errs.push(String(e)));
    await p.waitForTimeout(800);
    const fp = await p.evaluate(() => {
      const text = (document.body.innerText || '').replace(/\s+/g, ' ').trim();
      return {
        title: document.title,
        headings: Array.from(document.querySelectorAll('h1,h2')).map((h) => (h as HTMLElement).innerText.trim()).filter(Boolean).slice(0, 6),
        buttons: document.querySelectorAll('button').length,
        inputs: document.querySelectorAll('input,select,textarea').length,
        tables: document.querySelectorAll('table').length,
        textLength: text.length,
        errorScreen: /something went wrong|unexpected application error/i.test(text),
      };
    });
    results.push({ path: ['public', r], errors: errs, ...fp });
    await p.close();
  }

  fs.writeFileSync(out, JSON.stringify(results, null, 1));
  const bad = results.filter((r) => r.errors.length || r.errorScreen);
  console.log(`${results.length} screens, ${results.filter((r) => r.clicked === false).length} not clickable, ${bad.length} with errors`);
  await browser.close();
  if (live && bad.length) process.exitCode = 1;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
