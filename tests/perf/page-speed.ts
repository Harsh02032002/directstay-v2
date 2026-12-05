/**
 * Run against the --prod bundle on a fresh, seeded local MySQL test database.
 *   npx tsx tests/perf/page-speed.ts http://127.0.0.1:3395 .perf-before.json
 */
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext } from 'playwright';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:3395');
const output = process.argv[3];
if (!output || origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1' || origin.href !== origin.origin + '/') {
  throw new Error('Provide a loopback HTTP origin and an output file');
}

const screens = {
  homepage: '/',
  login: '/login',
  dashboard: '/admin/dashboard',
  frontDesk: '/admin/frontdesk',
  bookings: '/admin/bookings',
  checkIn: '/admin/check-in',
  pos: '/admin/pos',
  finance: '/admin/finance',
  reports: '/admin/reports',
  guests: '/admin/guests',
};
const hotelId = 'hotel-ci-admin';
const username = 'Harsh';

async function signIn(context: BrowserContext) {
  const response = await context.request.post(new URL('/api/auth/login', origin).href, {
    maxRedirects: 0,
    data: {
      username,
      hotelId,
      role: 'Admin',
      password: process.env.TEST_HOTEL_ADMIN_PASSWORD || '123456',
      recordAuditLog: false,
    },
  });
  if (!response.ok()) throw new Error(`Seeded login returned ${response.status()}`);
  const login = await response.json();
  const token = login.sessionToken || login.token;
  if (!token) throw new Error('Seeded login did not return a token');
  await context.addInitScript(({ token, username, hotelId }) => {
    for (const storage of [localStorage, sessionStorage]) {
      storage.setItem('pms_authenticated', 'true');
      storage.setItem('pms_session_token', token);
      storage.setItem('pms_role', 'Admin');
      storage.setItem('pms_hotel_id', hotelId);
      storage.setItem('pms_user', username);
    }
  }, { token, username, hotelId });
  return String(token);
}

async function measureScreen(browser: Browser, screen: string, path: string, throttled: boolean) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  try {
    if (path.startsWith('/admin/')) await signIn(context);
    const page = await context.newPage();
    await page.addInitScript(() => {
      const samples = { lcp: 0, longTasks: [] as number[] };
      Object.assign(window, { pageSpeedSamples: samples });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) samples.lcp = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) samples.longTasks.push(entry.duration);
      }).observe({ type: 'longtask', buffered: true });
    });

    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    if (throttled) {
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 150,
        downloadThroughput: 1_250_000,
        uploadThroughput: 1_250_000,
      });
    }
    type Sample = {
      method: string;
      path: string;
      started: number;
      bytes: number;
      status?: number;
      ttfbMs?: number;
      queueAndConnectMs?: number;
      serverWaitMs?: number;
      durationMs?: number;
    };
    const requests = new Map<string, Sample>();
    cdp.on('Network.requestWillBeSent', ({ request, requestId, timestamp }) => {
      const url = new URL(request.url);
      if (url.origin !== origin.origin) return;
      requests.set(requestId, {
        method: request.method, path: url.pathname, started: timestamp, bytes: 0,
      });
    });
    cdp.on('Network.responseReceived', ({ requestId, response, timestamp }) => {
      const request = requests.get(requestId);
      if (!request) return;
      request.status = response.status;
      request.ttfbMs = (timestamp - request.started) * 1000;
      const timing = response.timing;
      if (timing && timing.sendEnd >= 0 && timing.receiveHeadersStart >= 0) {
        request.queueAndConnectMs = (timing.requestTime - request.started) * 1000 + timing.sendStart;
        request.serverWaitMs = timing.receiveHeadersStart - timing.sendEnd;
      }
    });
    cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength, timestamp }) => {
      const request = requests.get(requestId);
      if (!request) return;
      request.bytes = encodedDataLength;
      request.durationMs = (timestamp - request.started) * 1000;
    });

    const samples = [];
    for (const visit of ['first', 'repeat']) {
      if (visit === 'repeat') await page.goto('about:blank');
      requests.clear();
      await page.goto(new URL(path, origin).href, { waitUntil: 'load' });
      // Observe at least four seconds after load and include screens whose lazy modules are
      // still loading at that point. Keep the viewport fixed throughout the observation.
      await Promise.all([
        page.waitForTimeout(4000),
        page.locator('h1, h2').first().waitFor({ state: 'visible', timeout: 25_000 }),
      ]);
      const navigation = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
        return {
          domContentLoadedMs: nav.domContentLoadedEventEnd,
          loadMs: nav.loadEventEnd,
          headings: [...document.querySelectorAll('h1,h2')].slice(0, 5).map((h) => h.textContent),
          ...(window as unknown as { pageSpeedSamples: { lcp: number; longTasks: number[] } }).pageSpeedSamples,
        };
      });
      if (!navigation.headings.some(Boolean)) throw new Error(`${screen} did not render headings on its ${visit} visit`);
      const all = [...requests.values()].map(({ started: _started, ...request }) => request);
      const api = all.filter((request) => request.path.startsWith('/api/'));
      const calls = api.map((request) => `${request.method} ${request.path}`);
      const duplicates = [...new Set(calls)].flatMap((call) => {
        const count = calls.filter((value) => value === call).length;
        return count > 1 ? [{ call, count }] : [];
      });
      samples.push({
        screen, path, throttled, visit, ...navigation,
        requests: all.length,
        bytes: all.reduce((total, request) => total + request.bytes, 0),
        api, duplicates, resources: all,
      });
    }
    return samples;
  } finally {
    await context.close();
  }
}

async function measureCheckIn(browser: Browser, jpeg: string) {
  const inputBytes = statSync(jpeg).size;
  if (inputBytes !== 4 * 1024 * 1024) throw new Error('Provide a fixed 4 MiB JPEG for check-in');
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const token = await signIn(context);
    const roomNumber = process.env.PERF_ROOM || '101';
    const headers = { Authorization: `Bearer ${token}`, 'x-hotel-id': hotelId };
    const stateResponse = await context.request.get(new URL('/api/db/state', origin).href, {
      headers, maxRedirects: 0,
    });
    if (!stateResponse.ok()) throw new Error(`Seeded state returned ${stateResponse.status()}`);
    const { data: state } = await stateResponse.json();
    const seeded = state.rooms?.find((room: { id: string }) => room.id === `room-ci-${roomNumber}`);
    if (!seeded || state.hotels?.[0]?.name !== 'CI Test Hotel' || seeded.status !== 'Available') {
      throw new Error('Check-in benchmark requires a previously unused CI fixture room');
    }
    // The regression-test seed uses API-only roomNumber/price aliases. The UI uses number/rate.
    const fixtureSyncStarted = performance.now();
    const fixtureSync = await context.request.post(new URL('/api/db/sync', origin).href, {
      headers,
      maxRedirects: 0,
      data: { data: {
        _stateRevision: state._stateRevision,
        rooms: state.rooms.map((room: { id: string }) => room.id === seeded.id
          ? { ...seeded, number: roomNumber, rate: 3000, cleaningStatus: 'Clean' }
          : room),
      } },
    });
    const fixtureSyncMs = performance.now() - fixtureSyncStarted;
    if (!fixtureSync.ok()) throw new Error(`Fixture sync returned ${fixtureSync.status()}`);
    const page = await context.newPage();
    const endpoints = ['/api/custom-guests', '/api/billing/stays/checkin', '/api/db/sync', '/api/audit-logs'];
    const requests: Array<Promise<object>> = [];
    let measure = false;
    page.on('response', (response) => {
      const request = response.request();
      const url = new URL(request.url());
      if (!measure || url.origin !== origin.origin || request.method() !== 'POST' || !endpoints.includes(url.pathname)) return;
      requests.push((async () => {
        await response.finished();
        const timing = request.timing();
        return {
          endpoint: url.pathname,
          status: response.status(),
          contentLength: await request.headerValue('content-length'),
          bodyBytes: request.postDataBuffer()?.length ?? 0,
          headersWaitMs: timing.responseStart - timing.requestStart,
          totalMs: timing.responseEnd,
        };
      })());
    });
    await page.goto(new URL('/admin/check-in', origin).href);
    page.setDefaultTimeout(12_000);
    await page.getByPlaceholder('e.g. Rajesh Sharma').fill('Performance Test Guest');
    await page.getByPlaceholder('+91 98XXXXXXXX').fill('9876500001');
    const room = page.locator('select').filter({ has: page.locator('option', { hasText: 'Choose Available Room' }) });
    await room.selectOption(roomNumber);
    await page.getByPlaceholder('Select room', { exact: true }).fill('3000');
    await page.getByPlaceholder('Enter adults').fill('1');
    await page.locator('#guest-id-photo-front').setInputFiles(jpeg);
    await page.locator('img[alt="Aadhaar Front (Photo side)"]').waitFor();

    const submit = page.getByRole('button', { name: /Reserve & Check-In Now|Complete Check-In Now/ }).first();
    await submit.evaluate((button) => {
      button.addEventListener('click', () => {
        const start = performance.now();
        const observer = new MutationObserver(() => {
          if (document.body.textContent?.includes('Guest Checked In — #')) {
            Object.assign(window, { checkInConfirmationMs: performance.now() - start });
            observer.disconnect();
          }
        });
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      }, { once: true });
    });
    measure = true;
    await submit.click();
    const confirmationMs = await page.waitForFunction(() =>
      (window as unknown as { checkInConfirmationMs?: number }).checkInConfirmationMs,
    ).then((handle) => handle.jsonValue()).catch(async (error) => {
      const messages = await page.locator('div.pointer-events-auto').filter({
        has: page.getByRole('button', { name: 'Close notification' }),
      }).allTextContents();
      throw new Error(`Check-in confirmation was not visible. Notifications: ${messages.join(' | ')}`, { cause: error });
    });
    // Includes deferred profile/audit work and debounced sync.
    await page.waitForTimeout(6000);
    return { inputBytes, confirmationMs, fixtureSyncMs, requests: await Promise.all(requests) };
  } finally {
    await context.close();
  }
}

async function measureSecondaryCheckIns(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const token = await signIn(context);
    const headers = { Authorization: `Bearer ${token}`, 'x-hotel-id': hotelId };
    const stateResponse = await context.request.get(new URL('/api/db/state', origin).href, {
      headers, maxRedirects: 0,
    });
    if (!stateResponse.ok()) throw new Error(`Seeded state returned ${stateResponse.status()}`);
    const { data: state } = await stateResponse.json();
    const todayIst = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    const tomorrowIst = new Date(Date.now() + 29.5 * 3600 * 1000).toISOString().slice(0, 10);

    const todayBooking = {
      id: 'PERF-TODAY-CI-1',
      hotelId,
      guestName: 'Perf Today Guest',
      mobile: '9876500102',
      aadhaarNumber: '482977319012',
      address: '123 Test Street',
      roomNumber: '102',
      roomType: 'Deluxe',
      checkInDate: todayIst,
      checkOutDate: tomorrowIst,
      nights: 1,
      adults: 1,
      children: 0,
      bookingAmount: 3000,
      roomSubtotal: 3000,
      advanceAmount: 0,
      paymentMethod: 'Cash',
      bookingSource: 'Walk-in',
      status: 'Confirmed',
      isCheckedIn: false,
    };
    const calBooking = {
      ...todayBooking,
      id: 'PERF-CAL-CI-1',
      guestName: 'Perf Calendar Guest',
      mobile: '9876500103',
      roomNumber: '101',
    };

    const syncRes = await context.request.post(new URL('/api/db/sync', origin).href, {
      headers,
      maxRedirects: 0,
      data: {
        data: {
          _stateRevision: state._stateRevision,
          rooms: (state.rooms || []).map((r: any) => ({
            ...r,
            number: r.number || r.roomNumber || String(r.id || '').replace(/^room-ci-/, ''),
            rate: r.rate || r.price || 3000,
            category: r.category || r.roomType || 'Deluxe',
            cleaningStatus: 'Clean',
          })),
          bookings: [calBooking, ...(state.bookings || [])],
        },
      },
    });
    if (!syncRes.ok()) throw new Error(`Secondary check-in fixture sync returned ${syncRes.status()}`);

    const endpoints = ['/api/custom-guests', '/api/billing/stays/checkin', '/api/db/sync', '/api/audit-logs'];
    const captureFlow = async (label: string, run: (page: any, startMeasure: () => void) => Promise<void>) => {
      const page = await context.newPage();
      page.setDefaultTimeout(15_000);
      const requests: Array<Promise<{ endpoint: string; status: number; bodyBytes: number }>> = [];
      let measure = false;
      page.on('response', (response) => {
        const request = response.request();
        const url = new URL(request.url());
        if (!measure || url.origin !== origin.origin || request.method() !== 'POST' || !endpoints.includes(url.pathname)) return;
        requests.push((async () => {
          await response.finished();
          return {
            endpoint: url.pathname,
            status: response.status(),
            bodyBytes: request.postDataBuffer()?.length ?? 0,
          };
        })());
      });
      try {
        await run(page, () => { measure = true; });
        await page.waitForTimeout(3000);
        const resolved = await Promise.all(requests);
        return {
          flow: label,
          requestCount: resolved.length,
          totalBodyBytes: resolved.reduce((s, r) => s + r.bodyBytes, 0),
          requests: resolved,
        };
      } finally {
        await page.close();
      }
    };

    const calendarQuickCheckIn = await captureFlow('calendarQuickCheckIn', async (page, startMeasure) => {
      await page.goto(new URL('/admin/bookings', origin).href);
      await page.getByRole('button', { name: /Stay Overview/i }).first().click();
      const bar = page.getByText('Perf Calendar Guest').first();
      await bar.waitFor();
      await bar.click();
      const quickBtn = page.getByRole('button', { name: /Quick Check In/i });
      await quickBtn.waitFor();
      startMeasure();
      await quickBtn.click();
      await quickBtn.waitFor({ state: 'detached' });
    });

    return { calendarQuickCheckIn };
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  try {
    if (process.argv[4] === '--secondary-checkins') {
      writeFileSync(output, JSON.stringify(await measureSecondaryCheckIns(browser), null, 2));
      return;
    }
    if (process.argv[4]) {
      writeFileSync(output, JSON.stringify(await measureCheckIn(browser, process.argv[4]), null, 2));
      return;
    }
    const all = process.env.PERF_RESUME === '1'
      ? JSON.parse(readFileSync(output, 'utf8')) as Array<{ screen: string; throttled: boolean }>
      : [];
    for (const throttled of [false, true]) {
      for (const [screen, path] of Object.entries(screens)) {
        if (all.filter((sample) => sample.screen === screen && sample.throttled === throttled).length === 2) continue;
        all.push(...await measureScreen(browser, screen, path, throttled));
        writeFileSync(output, JSON.stringify(all, null, 2));
        console.log(screen, throttled ? 'throttled' : 'unthrottled');
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
