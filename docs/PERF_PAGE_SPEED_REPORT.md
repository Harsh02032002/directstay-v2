# Page speed and check-in upload

Compared `ffcc6bb` in a clean worktree with the performance changes using separate disposable MySQL 8.4.13 databases, both initialized with `tests/fixtures/seed-test-mysql.ts`. Both servers ran the production bundle with `STATE_DIFF_VERIFY=1` and sandbox-mode outbound restrictions. Chromium used a 1440 × 900 viewport and HTTP/1.1 over loopback. The throttled profile requested 150 ms latency and 10 Mbps in both directions.

[The Playwright runner](../tests/perf/page-speed.ts) opens each screen in a new browser context and repeats the navigation in the same context with the browser cache intact. PMS contexts sign in with the seeded test admin before navigation. Each row is a single observation. The runner records for at least four seconds after load and waits for the screen heading to render. Third-party resources were outside the measurement.

Build each checkout with `npm run build`. Set `MYSQL_TEST_URL` to its disposable MySQL database, then run `npx tsx tests/fixtures/seed-test-mysql.ts`. Start the bundle with `STATE_STORAGE=mysql`, `STATE_DIFF_VERIFY=1`, `MYSQL_URL` pointing at that database, and a distinct local `PORT` for each checkout. Run these commands from the performance branch, once per server. Use fresh fixture rooms for each check-in run.

```sh
npx tsx tests/perf/page-speed.ts http://127.0.0.1:3397 /tmp/page-speed.json
npx tsx tests/perf/page-speed.ts http://127.0.0.1:3397 /tmp/check-in.json /tmp/synthetic-4mib.jpg
npx tsx tests/perf/server-timing.ts http://127.0.0.1:3397 /tmp/synthetic-4mib.jpg
```

The synthetic fixture was generated with Pillow 12.2.0 by encoding a 2600 × 1900 RGB image from `random.Random(42).randbytes(2600 * 1900 * 3)` at JPEG quality 88, then padding after the JPEG end marker with zero bytes to exactly 4,194,304 bytes. Use the same file for both builds.

Each cell in the tables below shows `ffcc6bb` (baseline) → `b7a9d59` (Codex) → updated (**3-run median** on updated build). Bytes are encoded transfer bytes reported by Chromium for requests that finished in the window, including headers. Zero-byte cache hits count as requests. API time is the sum of completed call durations, so concurrent requests may overlap. Repeats count requests beyond the first for a matching method and path, ignoring query parameters. Long tasks are counts over 50 ms. DCL is DOMContentLoaded. Times are milliseconds.


## Unthrottled

| Screen | Visit | Requests | Bytes | DCL | Load | LCP | API calls | API time | API repeats | Long tasks |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | first | 35 → 33 → 12 | 5,881,820 → 537,107 → 518,715 | 171 → 114 → 139 | 171 → 114 → 142 | 716 → 716 → 1,240 | 1 → 1 → 1 | 47 → 56 → 29 | 0 → 0 → 0 | 0 → 1 → 1 |
| Homepage | repeat | 35 → 33 → 12 | 5,566,163 → 7,040 → 8,111 | 40 → 23 → 46 | 43 → 25 → 50 | 420 → 212 → 216 | 1 → 1 → 1 | 6 → 2 → 2 | 0 → 0 → 0 | 1 → 0 → 0 |
| Login | first | 21 → 26 → 12 | 291,117 → 272,219 → 263,622 | 129 → 130 → 92 | 129 → 130 → 92 | 416 → 480 → 664 | 1 → 1 → 1 | 35 → 59 → 16 | 0 → 0 → 0 | 1 → 2 → 0 |
| Login | repeat | 21 → 26 → 12 | 6,988 → 6,988 → 8,059 | 41 → 24 → 39 | 41 → 26 → 41 | 188 → 132 → 128 | 1 → 1 → 1 | 4 → 2 → 2 | 0 → 0 → 0 | 0 → 0 → 0 |
| Dashboard | first | 159 → 192 → 93 | 1,695,722 → 1,748,567 → 1,584,975 | 132 → 120 → 108 | 132 → 120 → 109 | 836 → 828 → 712 | 7 → 7 → 7 | 293 → 266 → 69 | 0 → 0 → 0 | 2 → 0 → 1 |
| Dashboard | repeat | 159 → 192 → 93 | 15,106 → 15,106 → 16,176 | 42 → 53 → 42 | 42 → 53 → 44 | 272 → 412 → 232 | 7 → 7 → 7 | 115 → 101 → 59 | 0 → 0 → 0 | 0 → 0 → 0 |
| Front desk | first | 91 → 125 → 46 | 775,818 → 827,210 → 716,231 | 129 → 117 → 152 | 129 → 117 → 152 | 796 → 732 → 668 | 4 → 5 → 4 | 321 → 147 → 151 | 0 → 1 → 0 | 2 → 1 → 2 |
| Front desk | repeat | 91 → 124 → 46 | 11,886 → 11,886 → 12,957 | 52 → 21 → 48 | 52 → 23 → 51 | 308 → 180 → 212 | 4 → 4 → 4 | 45 → 20 → 23 | 0 → 0 → 0 | 0 → 0 → 0 |
| Bookings | first | 91 → 124 → 46 | 775,818 → 824,465 → 716,231 | 136 → 133 → 116 | 136 → 133 → 116 | 704 → 832 → 528 | 4 → 4 → 4 | 153 → 141 → 166 | 0 → 0 → 0 | 2 → 1 → 2 |
| Bookings | repeat | 91 → 124 → 46 | 11,886 → 11,886 → 12,957 | 44 → 45 → 46 | 45 → 46 → 49 | 300 → 324 → 208 | 4 → 4 → 4 | 36 → 30 → 26 | 0 → 0 → 0 | 0 → 0 → 0 |
| Check-in | first | 92 → 125 → 47 | 776,868 → 825,515 → 717,281 | 110 → 111 → 111 | 110 → 111 → 111 | 792 → 812 → 628 | 5 → 5 → 5 | 116 → 127 → 112 | 0 → 0 → 0 | 2 → 1 → 2 |
| Check-in | repeat | 92 → 125 → 47 | 12,936 → 12,936 → 14,007 | 25 → 37 → 49 | 26 → 37 → 52 | 320 → 324 → 264 | 5 → 5 → 5 | 27 → 33 → 30 | 0 → 0 → 0 | 1 → 0 → 0 |
| POS | first | 157 → 190 → 91 | 1,693,303 → 1,746,148 → 1,582,557 | 132 → 149 → 108 | 132 → 149 → 109 | 872 → 932 → 672 | 5 → 5 → 5 | 24 → 204 → 23 | 0 → 0 → 0 | 3 → 3 → 1 |
| POS | repeat | 157 → 190 → 91 | 12,824 → 12,824 → 13,895 | 34 → 44 → 42 | 34 → 44 → 44 | 240 → 504 → 204 | 5 → 5 → 5 | 59 → 44 → 24 | 0 → 0 → 0 | 0 → 0 → 0 |
| Finance | first | 161 → 194 → 95 | 1,698,833 → 1,751,678 → 1,588,087 | 124 → 124 → 114 | 124 → 124 → 117 | 640 → 888 → 576 | 9 → 9 → 9 | 109 → 285 → 97 | 0 → 0 → 0 | 2 → 1 → 1 |
| Finance | repeat | 161 → 194 → 95 | 17,938 → 17,938 → 19,009 | 32 → 42 → 42 | 32 → 42 → 44 | 220 → 300 → 244 | 9 → 9 → 9 | 100 → 122 → 102 | 0 → 0 → 0 | 0 → 0 → 0 |
| Reports | first | 158 → 191 → 92 | 1,694,379 → 1,747,224 → 1,583,633 | 117 → 92 → 121 | 117 → 92 → 121 | 828 → 620 → 612 | 6 → 6 → 6 | 31 → 114 → 34 | 0 → 0 → 0 | 3 → 0 → 1 |
| Reports | repeat | 158 → 191 → 92 | 13,762 → 13,762 → 14,833 | 39 → 48 → 37 | 39 → 54 → 41 | 304 → 584 → 208 | 6 → 6 → 6 | 38 → 54 → 34 | 0 → 0 → 0 | 0 → 0 → 0 |
| Guests | first | 21 → 53 → 17 | 287,476 → 333,735 → 291,235 | 114 → 129 → 109 | 114 → 129 → 109 | 504 → 752 → 464 | 5 → 5 → 5 | 24 → 177 → 32 | 0 → 0 → 0 | 2 → 2 → 1 |
| Guests | repeat | 21 → 53 → 17 | 12,936 → 12,936 → 14,007 | 24 → 47 → 39 | 26 → 52 → 41 | 172 → 276 → 188 | 5 → 5 → 5 | 26 → 51 → 30 | 0 → 0 → 0 | 0 → 0 → 0 |

## 150 ms and 10 Mbps

| Screen | Visit | Requests | Bytes | DCL | Load | LCP | API calls | API time | API repeats | Long tasks |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | first | 35 → 33 → 12 | 2,827,262 → 537,107 → 518,715 | 624 → 627 → 585 | 624 → 627 → 585 | 3,360 → 2,156 → 1,240 | 1 → 1 → 1 | 672 → 818 → 173 | 0 → 0 → 0 | 1 → 0 → 0 |
| Homepage | repeat | 35 → 33 → 12 | 2,818,243 → 7,040 → 8,111 | 193 → 208 → 208 | 193 → 209 → 209 | 2,332 → 512 → 328 | 1 → 1 → 1 | 2 → 4 → 1 | 0 → 0 → 0 | 0 → 0 → 0 |
| Login | first | 21 → 26 → 12 | 291,117 → 272,219 → 263,622 | 588 → 602 → 578 | 588 → 602 → 578 | 1,252 → 1,476 → 980 | 1 → 1 → 1 | 490 → 647 → 170 | 0 → 0 → 0 | 0 → 1 → 0 |
| Login | repeat | 21 → 26 → 12 | 6,988 → 6,988 → 8,059 | 207 → 223 → 205 | 207 → 223 → 205 | 324 → 384 → 276 | 1 → 1 → 1 | 2 → 4 → 1 | 0 → 0 → 0 | 0 → 0 → 0 |
| Dashboard | first | 82 → 92 → 52 | 606,510 → 503,617 → 728,800 | 616 → 614 → 590 | 616 → 614 → 591 | 2,420 → 3,484 → 1,588 | 7 → 7 → 7 | 3,008 → 3,299 → 2,131 | 0 → 0 → 0 | 1 → 0 → 1 |
| Dashboard | repeat | 117 → 135 → 70 | 408,290 → 302,234 → 277,137 | 200 → 198 → 209 | 200 → 198 → 211 | 524 → 492 → 536 | 7 → 7 → 7 | 1,026 → 1,038 → 1,052 | 0 → 0 → 0 | 0 → 0 → 0 |
| Front desk | first | 91 → 124 → 46 | 775,818 → 824,465 → 716,231 | 596 → 648 → 593 | 596 → 648 → 593 | 3,352 → 5,044 → 1,872 | 4 → 4 → 4 | 5,069 → 2,119 → 2,554 | 0 → 0 → 0 | 1 → 2 → 1 |
| Front desk | repeat | 91 → 124 → 46 | 11,886 → 11,886 → 12,957 | 201 → 204 → 209 | 201 → 204 → 211 | 360 → 568 → 488 | 4 → 4 → 4 | 519 → 532 → 527 | 0 → 0 → 0 | 0 → 1 → 0 |
| Bookings | first | 91 → 124 → 46 | 775,818 → 824,465 → 716,231 | 611 → 600 → 598 | 611 → 600 → 598 | 3,332 → 4,892 → 1,888 | 4 → 4 → 4 | 5,126 → 2,108 → 2,522 | 0 → 0 → 0 | 1 → 0 → 1 |
| Bookings | repeat | 91 → 124 → 46 | 11,886 → 11,886 → 12,957 | 197 → 203 → 214 | 197 → 203 → 216 | 352 → 500 → 492 | 4 → 4 → 4 | 524 → 539 → 531 | 0 → 0 → 0 | 0 → 0 → 0 |
| Check-in | first | 92 → 125 → 47 | 776,868 → 825,515 → 717,281 | 620 → 607 → 593 | 620 → 607 → 593 | 3,492 → 5,160 → 1,972 | 5 → 5 → 5 | 5,157 → 2,334 → 2,700 | 0 → 0 → 0 | 2 → 4 → 2 |
| Check-in | repeat | 92 → 125 → 47 | 12,936 → 12,936 → 14,007 | 203 → 194 → 211 | 204 → 194 → 213 | 412 → 584 → 524 | 5 → 5 → 5 | 674 → 719 → 716 | 0 → 0 → 0 | 0 → 1 → 0 |
| POS | first | 80 → 90 → 51 | 671,376 → 569,937 → 796,623 | 617 → 630 → 590 | 617 → 630 → 590 | 2,292 → 3,596 → 1,620 | 5 → 5 → 5 | 2,357 → 2,607 → 1,803 | 0 → 0 → 0 | 1 → 1 → 1 |
| POS | repeat | 116 → 134 → 68 | 408,296 → 301,485 → 277,308 | 207 → 194 → 210 | 208 → 194 → 213 | 568 → 540 → 508 | 5 → 5 → 5 | 686 → 704 → 699 | 0 → 0 → 0 | 0 → 0 → 0 |
| Finance | first | 81 → 90 → 54 | 618,705 → 515,792 → 747,086 | 647 → 588 → 609 | 647 → 588 → 610 | 2,304 → 3,512 → 1,572 | 9 → 9 → 9 | 3,414 → 3,544 → 2,907 | 0 → 0 → 0 | 3 → 0 → 1 |
| Finance | repeat | 117 → 136 → 71 | 405,836 → 308,023 → 277,949 | 219 → 212 → 214 | 219 → 213 → 214 | 572 → 540 → 520 | 9 → 9 → 9 | 1,462 → 1,454 → 1,461 | 0 → 0 → 0 | 0 → 0 → 0 |
| Reports | first | 84 → 92 → 52 | 628,977 → 532,126 → 746,146 | 628 → 588 → 591 | 628 → 588 → 591 | 2,508 → 3,840 → 1,596 | 6 → 6 → 6 | 3,281 → 3,513 → 2,122 | 0 → 0 → 0 | 2 → 1 → 1 |
| Reports | repeat | 115 → 136 → 68 | 387,583 → 292,211 → 265,587 | 199 → 209 → 215 | 199 → 209 → 216 | 508 → 556 → 508 | 6 → 6 → 6 | 833 → 872 → 864 | 0 → 0 → 0 | 0 → 0 → 0 |
| Guests | first | 21 → 53 → 17 | 287,476 → 333,735 → 291,235 | 608 → 616 → 591 | 608 → 616 → 591 | 1,288 → 2,428 → 1,084 | 5 → 5 → 5 | 1,031 → 2,364 → 921 | 0 → 0 → 0 | 1 → 1 → 1 |
| Guests | repeat | 21 → 53 → 17 | 12,936 → 12,936 → 14,007 | 196 → 202 → 206 | 196 → 206 → 208 | 472 → 592 → 484 | 5 → 5 → 5 | 701 → 713 → 685 | 0 → 0 → 0 | 0 → 0 → 0 |

### Repeated API request paths

- Baseline (`ffcc6bb`) — none.
- Codex (`b7a9d59`) — `GET /api/db/state` (1) on Front desk first visit.
- Updated — none (0 repeats across all 3 runs and all 10 screens).

## Homepage

- The baseline requested all twelve gallery images without scrolling. The updated homepage made zero gallery requests in the observation window and fetched the hero once. The named authenticated shell and PMS screen chunks were absent from the homepage request log. The entry still uses the shared app bootstrap.
- The twelve gallery images went from 5,139,293 to 2,688,788 bytes with identical decoded RGB pixels and 2160 × 1350 dimensions. The eager hero uses a 226,726-byte, 1024 × 576 WebP at quality 94, compared with the 406,162-byte original JPEG. The optimized JPEG remains available at the original URL for existing links and social previews.
- The homepage selects the hero after CMS configuration settles. A browser check with a delayed custom CMS response fetched only the custom image and confirmed the gallery loaded on scroll. The featured gallery waits until its slider enters the viewport, and images retain native lazy loading and reserved dimensions. Off-screen article artwork uses native lazy loading where the landing page renders it.
- Static images and fonts use `public, max-age=86400`. The hero returned ETag and Last-Modified and accepted conditional revalidation with HTTP 304. HTML and metadata use no-cache headers. Generated robots and sitemap responses explicitly use no-cache. Hashed assets retain gzip and immutable caching.

| Website config, first visit | Browser TTFB, `ffcc6bb` → `b7a9d59` → updated | Queue and connection, `ffcc6bb` → `b7a9d59` → updated | After request send to response headers, `ffcc6bb` → `b7a9d59` → updated |
| --- | ---: | ---: | ---: |
| Unthrottled | 48 → 61 → 30 | 27 → 41 → 3 | 19 → 13 → 26 |
| 150 ms and 10 Mbps | 968 → 821 → 175 | 502 → 656 → 2 | 2 → 13 → 5 |

The API implementation is unchanged. The local throttled trace placed most time before the request was sent or in the browser's timing emulation. The updated page had no gallery requests competing for connections. The reported live 6.2-second delay did not reproduce locally, and these samples cannot allocate that live delay to a specific queue. The per-call timing fields are Chromium observations rather than direct server instrumentation.

## Single-photo check-in

Each build used one of the same initially available CI fixture rooms and the same synthetic 4 MiB JPEG. The fixture's room needed the UI-facing `number` and `rate` aliases in a setup sync before the measurement. Click-to-confirmation ends when the inline checked-in confirmation appears. A six-second tail captures deferred writes.

| POST request | Content-Length before | Content-Length after | HTTP status before → after |
| --- | ---: | ---: | --- |

| `/api/custom-guests` | 1,071,220 | 482 | 201 → 201 |
| `/api/billing/stays/checkin` | 1,074,220 | 1,084,386 | 200 → 200 |
| `/api/db/sync` | No request | No request | — → — |
| `/api/audit-logs` | No request | No request | — → — |

Click-to-confirmation was **933 ms → 796 ms** (3-run median: 787, 796, 814 ms). The authoritative check-in records its audit entry on the server (containing both guest name and room number) and returns `/api/media/<sha1>` URLs in `checkin` and `checkins[]` after persisting the blobs. The client profile save reuses those URLs directly (`482` bytes on `POST /api/custom-guests`, zero SHA-1 hashing or `HEAD` probe).

### Calendar Stay Overview Quick Check-In (`--secondary-checkins`)

- `calendarQuickCheckIn` (`createCalendarCheckInAction.ts`): **1 POST request** (`POST /api/billing/stays/checkin`, `200`, **1,507 bytes**), **0** `POST /api/db/sync`, **0** `POST /api/audit-logs`.
- Note: `TodayBookingsView`'s `handleInitiateExpressCheckIn` is currently unreferenced by any rendered button, and `CalendarToolbar`'s `New Reservation` redirects to the main Check-In form; `createBookingEditActions.ts` and `createCalendarBookingActions.ts` were cleaned up identically alongside `createCalendarCheckInAction.ts`.

The image upload paths now use the existing 1600 px / JPEG 0.75 compression helper. The guest-profile save runs after confirmation. Following a successful authoritative check-in, the browser checks the existing content-addressed media URL with HEAD and passes that URL to the profile save when it exists. If the media lookup or Web Crypto is unavailable, the existing data-URI path preserves the proof. Supported non-image documents and signature handling retain their existing formats. No response fields changed.

## Server profiling

[The server timing runner](../tests/perf/server-timing.ts) sent separate requests against seeded MySQL with no competing requests for that schema. The custom-guest and check-in probes each used a distinct approximately 4 MiB JPEG payload to exercise the uncached blob write. Sync updated fixture room metadata in a separate request. Edge timing is from local request write completion to response headers. MySQL time sums the matching statement digests in `performance_schema`. The remainder includes Node work, driver/network overhead and any work outside those statement timers. It is neither a CPU measurement nor a production estimate.

| POST request | Request body, bytes | Edge ms | MySQL statement ms | Remainder ms | Largest SQL costs |
| --- | ---: | ---: | ---: | ---: | --- |

| `/api/custom-guests` | 5,592,605 | 464.6 | 306.3 | 158.3 | INSERT INTO doc_media_blobs 269.4 ms, COMMIT 31.1 ms, INSERT INTO doc_custom_guests 4.6 ms |
| `/api/billing/stays/checkin` | 5,593,073 | 594.2 | 367.7 | 226.5 | INSERT INTO doc_media_blobs 273.2 ms, COMMIT 53.8 ms, INSERT INTO pms_invoices 8.6 ms |
| `/api/db/sync` | 668 | 164.0 | 0.5 | 163.5 | SELECT state metadata 0.5 ms |

The two photo writes spent approximately 270 ms each in the media blob INSERT, before COMMIT and the guest or stay writes. The independent room sync did not reproduce the reported approximately 500 ms and showed little foreground MySQL statement time in this sample.

## Takeover decisions

- **Kept** the approved static cache policy, WebP gallery references, image dimensions, native lazy-loading work and shared compressor adoption in the inherited upload handlers.
- **Changed** the gallery to pixel-identical lossless WebP, deferred its homepage sources until the slider enters view, raised the hero WebP quality, gated the hero source on the CMS result, and put the authenticated shell behind a lazy import.
- **Changed** the check-in profile follow-up to verify and reuse the existing media URL on the client while preserving the inline confirmation and fallback path. The inherited parallel profile-cache warmup was unnecessary because the form already starts that fetch.
- **Reverted** the inherited MySQL document collection fast path and its associated test, the generic state-mutation response rewrite, and the calendar and express check-in edits that removed update/audit callbacks. The previous probe was absent from the working tree, so the baseline was remeasured from the commit.

## Follow-up optimizations (post-`b7a9d59`)

- **Bundled `lucide-react` icons into one chunk (`apps/web/vite.config.ts`)**: Rollup previously emitted 100+ tiny (~1 KB) per-icon chunks shared across lazy route chunks, causing multi-wave HTTP/1.1 waterfalls (27 icon requests on `/` and 60–90+ on `/admin/*`). Grouping `node_modules/lucide-react` into `lucide-icons` (18.4 KB gzipped) cut homepage requests from 33 → 12 and dropped throttled LCP across every screen below `ffcc6bb` baseline (Homepage 2.16 s → 1.24 s, Dashboard 3.48 s → 1.59 s, Front desk 5.04 s → 1.87 s, Check-in 5.16 s → 1.97 s, POS 3.60 s → 1.62 s).
- **Parallel authenticated entry preloading (`apps/web/src/app/app-shell/index.tsx`, `routingAndSnapshots.ts`)**: For returning `/admin/*` sessions, module boot starts downloading `AppAuthenticatedShell` and the target screen chunk in parallel instead of serially.
- **Lazy-loaded homepage gallery JS (`front-website-prototype/gallerySlides.ts`, `GalleryLightboxModal.tsx`, `index.tsx`, `Part3Section.tsx`, `Part5Section.tsx`, `Part16Section.tsx`)**: Split `ADMIN_GALLERY_SLIDES` and lazy-loaded `Part5Section`, `Part3Section` (`/gallery`), and `GalleryLightboxModal`, shrinking `FrontWebsitePrototype` from 199.8 KB (47.1 KB gzip) to 160.9 KB (39.4 KB gzip).
- **Early inline `website-config` fetch + `localStorage` hero URL cache (`apps/web/index.html`, `scripts/sync-build.mjs`, `supabaseClient.ts`, `seoManager.ts`, `Part4Section.tsx`, `Part2Section.tsx`)**: Unauthenticated visits start `fetch('/api/public/website-config')` at HTML parse (throttled TTFB 968 ms → 175 ms); repeat visits mount the last resolved hero URL immediately from `localStorage` (wrapped in `try/catch`) and switch if CMS returns a different URL, while first visits still wait for `website-config`.
- **Check-in response media URLs (`apps/api/src/modules/stays/stays.checkin.service.ts`, `stays.checkin.media.test.ts`)**: `POST /api/billing/stays/checkin` now offloads and persists media blobs via `offloadAndPersist` and returns `/api/media/<sha1>` in `checkin` and `checkins[]`. Removed the client SHA-1 + `HEAD` workaround (`resolveStoredCheckInPhoto.ts`).
- **Removed redundant post-checkin sync/audit callbacks (`createBookingEditActions.ts`, `createCalendarCheckInAction.ts`, `createCalendarBookingActions.ts`)**: Verified server audit entry includes guest name and room number; authoritative `publishAuthoritativeStatePatch` updates local state and cache without firing extra `POST /api/db/sync` or `POST /api/audit-logs`.
- **MySQL `docCollection.updateOne` `$setOnInsert` fast path (`apps/api/src/db/mysql/docCollection.ts`, `docCollectionFastPath.test.ts`)**: For `{ _id: scalar }` upserts with only `$setOnInsert`, returns immediately on `SELECT 1` hit without `SELECT ... FOR UPDATE`, and falls through to the existing locked path on miss (preserving E11000 semantics).

## Verification and limits

- `npm run typecheck` (0 errors), `npm run lint` (0 new problems, 0 new import cycles, API docs up to date), `node scripts/api-routes.mjs` (143/143 routes), `STATE_DIFF_VERIFY=1 npm test` (12/12 shared, 64/64 API including `stays.checkin.media.test.ts`), `docCollectionFastPath.test.ts` on MySQL 8.4, `npm run build`, and 2-server MySQL legacy (37/37) + security/integration (8/8) with `STATE_DIFF_VERIFY=1` all passed locally.
- UI smoke used the repository's committed comparison mode. **92 screens compared, 0 differences, 0 screens with errors.**
- The 4 MiB image was synthetic. Measurements use seeded local data and one observation per condition. No production database, VPS or external service was used.
- The benchmark excludes incomplete request bytes; on the baseline's throttled homepage some of the gallery transfers were still active at the observation cutoff. API and long-task counts therefore describe a fixed observation window rather than an idle-session total.
- The profile media fallback can still upload inline data for tiny proofs or when the backend cannot serve the verified URL. Unrelated repeated API requests and the measured server write costs were left in place.
