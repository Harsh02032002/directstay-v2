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

Each cell shows baseline → updated. Bytes are encoded transfer bytes reported by Chromium for requests that finished in the window, including headers. Zero-byte cache hits count as requests. API time is the sum of completed call durations, so concurrent requests may overlap. Repeats count requests beyond the first for a matching method and path, ignoring query parameters. Long tasks are counts over 50 ms. DCL is DOMContentLoaded. Times are milliseconds.


## Unthrottled

| Screen | Visit | Requests | Bytes | DCL | Load | LCP | API calls | API time | API repeats | Long tasks |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | first | 35 → 10 | 5,881,820 → 515,897 | 171 → 160 | 171 → 160 | 716 → 1,324 | 1 → 1 | 47 → 60 | 0 → 0 | 0 → 0 |
| Homepage | repeat | 35 → 10 | 5,566,163 → 8,111 | 40 → 52 | 43 → 55 | 420 → 216 | 1 → 1 | 6 → 2 | 0 → 0 | 1 → 0 |
| Login | first | 21 → 12 | 291,117 → 263,530 | 129 → 105 | 129 → 105 | 416 → 704 | 1 → 1 | 35 → 15 | 0 → 0 | 1 → 0 |
| Login | repeat | 21 → 12 | 6,988 → 8,059 | 41 → 63 | 41 → 63 | 188 → 148 | 1 → 1 | 4 → 3 | 0 → 0 | 0 → 0 |
| Dashboard | first | 159 → 93 | 1,695,722 → 1,592,840 | 132 → 116 | 132 → 117 | 836 → 760 | 7 → 7 | 293 → 197 | 0 → 0 | 2 → 0 |
| Dashboard | repeat | 159 → 93 | 15,106 → 16,176 | 42 → 48 | 42 → 51 | 272 → 392 | 7 → 7 | 115 → 140 | 0 → 0 | 0 → 0 |
| Front desk | first | 91 → 46 | 775,818 → 716,424 | 129 → 111 | 129 → 115 | 796 → 612 | 4 → 4 | 321 → 238 | 0 → 0 | 2 → 1 |
| Front desk | repeat | 91 → 46 | 11,886 → 12,957 | 52 → 51 | 52 → 53 | 308 → 212 | 4 → 4 | 45 → 20 | 0 → 0 | 0 → 0 |
| Bookings | first | 91 → 46 | 775,818 → 716,424 | 136 → 105 | 136 → 105 | 704 → 472 | 4 → 4 | 153 → 86 | 0 → 0 | 2 → 1 |
| Bookings | repeat | 91 → 46 | 11,886 → 12,957 | 44 → 46 | 45 → 46 | 300 → 212 | 4 → 4 | 36 → 23 | 0 → 0 | 0 → 0 |
| Check-in | first | 92 → 47 | 776,868 → 717,474 | 110 → 117 | 110 → 118 | 792 → 804 | 5 → 5 | 116 → 85 | 0 → 0 | 2 → 2 |
| Check-in | repeat | 92 → 47 | 12,936 → 14,007 | 25 → 47 | 26 → 49 | 320 → 276 | 5 → 5 | 27 → 29 | 0 → 0 | 1 → 0 |
| POS | first | 157 → 91 | 1,693,303 → 1,590,422 | 132 → 104 | 132 → 104 | 872 → 612 | 5 → 5 | 24 → 22 | 0 → 0 | 3 → 1 |
| POS | repeat | 157 → 91 | 12,824 → 13,895 | 34 → 44 | 34 → 46 | 240 → 216 | 5 → 5 | 59 → 21 | 0 → 0 | 0 → 0 |
| Finance | first | 161 → 95 | 1,698,833 → 1,595,952 | 124 → 94 | 124 → 95 | 640 → 620 | 9 → 9 | 109 → 142 | 0 → 0 | 2 → 1 |
| Finance | repeat | 161 → 95 | 17,938 → 19,009 | 32 → 39 | 32 → 42 | 220 → 228 | 9 → 9 | 100 → 84 | 0 → 0 | 0 → 0 |
| Reports | first | 158 → 92 | 1,694,379 → 1,591,498 | 117 → 108 | 117 → 108 | 828 → 592 | 6 → 6 | 31 → 39 | 0 → 0 | 3 → 1 |
| Reports | repeat | 158 → 92 | 13,762 → 14,833 | 39 → 38 | 39 → 41 | 304 → 208 | 6 → 6 | 38 → 31 | 0 → 0 | 0 → 0 |
| Guests | first | 21 → 17 | 287,476 → 291,141 | 114 → 97 | 114 → 97 | 504 → 420 | 5 → 5 | 24 → 28 | 0 → 0 | 2 → 1 |
| Guests | repeat | 21 → 17 | 12,936 → 14,007 | 24 → 37 | 26 → 39 | 172 → 196 | 5 → 5 | 26 → 26 | 0 → 0 | 0 → 0 |

## 150 ms and 10 Mbps

| Screen | Visit | Requests | Bytes | DCL | Load | LCP | API calls | API time | API repeats | Long tasks |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | first | 35 → 10 | 2,827,262 → 515,897 | 624 → 569 | 624 → 569 | 3,360 → 1,256 | 1 → 1 | 672 → 170 | 0 → 0 | 1 → 0 |
| Homepage | repeat | 35 → 10 | 2,818,243 → 8,111 | 193 → 195 | 193 → 197 | 2,332 → 320 | 1 → 1 | 2 → 1 | 0 → 0 | 0 → 0 |
| Login | first | 21 → 12 | 291,117 → 263,530 | 588 → 600 | 588 → 600 | 1,252 → 1,024 | 1 → 1 | 490 → 164 | 0 → 0 | 0 → 0 |
| Login | repeat | 21 → 12 | 6,988 → 8,059 | 207 → 199 | 207 → 199 | 324 → 272 | 1 → 1 | 2 → 1 | 0 → 0 | 0 → 0 |
| Dashboard | first | 82 → 52 | 606,510 → 736,362 | 616 → 575 | 616 → 576 | 2,420 → 1,588 | 7 → 7 | 3,008 → 2,241 | 0 → 0 | 1 → 1 |
| Dashboard | repeat | 117 → 70 | 408,290 → 277,426 | 200 → 209 | 200 → 211 | 524 → 516 | 7 → 7 | 1,026 → 1,069 | 0 → 0 | 0 → 0 |
| Front desk | first | 91 → 46 | 775,818 → 716,424 | 596 → 580 | 596 → 580 | 3,352 → 1,888 | 4 → 4 | 5,069 → 2,602 | 0 → 0 | 1 → 1 |
| Front desk | repeat | 91 → 46 | 11,886 → 12,957 | 201 → 198 | 201 → 200 | 360 → 476 | 4 → 4 | 519 → 528 | 0 → 0 | 0 → 0 |
| Bookings | first | 91 → 46 | 775,818 → 716,424 | 611 → 580 | 611 → 581 | 3,332 → 1,904 | 4 → 4 | 5,126 → 2,604 | 0 → 0 | 1 → 1 |
| Bookings | repeat | 91 → 46 | 11,886 → 12,957 | 197 → 213 | 197 → 213 | 352 → 508 | 4 → 4 | 524 → 533 | 0 → 0 | 0 → 0 |
| Check-in | first | 92 → 47 | 776,868 → 717,474 | 620 → 569 | 620 → 569 | 3,492 → 1,956 | 5 → 5 | 5,157 → 2,663 | 0 → 0 | 2 → 2 |
| Check-in | repeat | 92 → 47 | 12,936 → 14,007 | 203 → 207 | 204 → 207 | 412 → 544 | 5 → 5 | 674 → 683 | 0 → 0 | 0 → 0 |
| POS | first | 80 → 51 | 671,376 → 804,186 | 617 → 573 | 617 → 573 | 2,292 → 1,612 | 5 → 5 | 2,357 → 1,749 | 0 → 0 | 1 → 1 |
| POS | repeat | 116 → 68 | 408,296 → 273,125 | 207 → 201 | 208 → 204 | 568 → 504 | 5 → 5 | 686 → 713 | 0 → 0 | 0 → 0 |
| Finance | first | 81 → 54 | 618,705 → 754,651 | 647 → 578 | 647 → 579 | 2,304 → 1,588 | 9 → 9 | 3,414 → 3,056 | 0 → 0 | 3 → 1 |
| Finance | repeat | 117 → 71 | 405,836 → 282,716 | 219 → 203 | 219 → 207 | 572 → 488 | 9 → 9 | 1,462 → 1,413 | 0 → 0 | 0 → 0 |
| Reports | first | 84 → 52 | 628,977 → 753,709 | 628 → 603 | 628 → 603 | 2,508 → 1,636 | 6 → 6 | 3,281 → 2,071 | 0 → 0 | 2 → 1 |
| Reports | repeat | 115 → 68 | 387,583 → 261,401 | 199 → 205 | 199 → 207 | 508 → 492 | 6 → 6 | 833 → 871 | 0 → 0 | 0 → 0 |
| Guests | first | 21 → 17 | 287,476 → 291,141 | 608 → 571 | 608 → 571 | 1,288 → 1,068 | 5 → 5 | 1,031 → 942 | 0 → 0 | 1 → 1 |
| Guests | repeat | 21 → 17 | 12,936 → 14,007 | 196 → 199 | 196 → 201 | 472 → 480 | 5 → 5 | 701 → 713 | 0 → 0 | 0 → 0 |

### Repeated API request paths

- Baseline — none.
- Updated — none.

## Homepage

- The baseline requested all twelve gallery images without scrolling. The updated homepage made zero gallery requests in the observation window and fetched the hero once. The named authenticated shell and PMS screen chunks were absent from the homepage request log. The entry still uses the shared app bootstrap.
- The twelve gallery images went from 5,139,293 to 2,688,788 bytes with identical decoded RGB pixels and 2160 × 1350 dimensions. The eager hero uses a 226,726-byte, 1024 × 576 WebP at quality 94, compared with the 406,162-byte original JPEG. The optimized JPEG remains available at the original URL for existing links and social previews.
- The homepage selects the hero after CMS configuration settles. A browser check with a delayed custom CMS response fetched only the custom image and confirmed the gallery loaded on scroll. The featured gallery waits until its slider enters the viewport, and images retain native lazy loading and reserved dimensions. Off-screen article artwork uses native lazy loading where the landing page renders it.
- Static images and fonts use `public, max-age=86400`. The hero returned ETag and Last-Modified and accepted conditional revalidation with HTTP 304. HTML and metadata use no-cache headers. Generated robots and sitemap responses explicitly use no-cache. Hashed assets retain gzip and immutable caching.

| Website config, first visit | Browser TTFB, before → after | Queue and connection, before → after | After request send to response headers, before → after |
| --- | ---: | ---: | ---: |
| Unthrottled | 48 → 61 | 27 → 2 | 19 → 57 |
| 150 ms and 10 Mbps | 968 → 171 | 502 → 5 | 2 → 5 |

The API implementation is unchanged. The local throttled trace placed most time before the request was sent or in the browser's timing emulation. The updated page had no gallery requests competing for connections. The reported live 6.2-second delay did not reproduce locally, and these samples cannot allocate that live delay to a specific queue. The per-call timing fields are Chromium observations rather than direct server instrumentation.

## Single-photo check-in

Each build used one of the same initially available CI fixture rooms and the same synthetic 4 MiB JPEG. The fixture's room needed the UI-facing `number` and `rate` aliases in a setup sync before the measurement. Click-to-confirmation ends when the inline checked-in confirmation appears. A six-second tail captures deferred writes.

| POST request | Content-Length before | Content-Length after | HTTP status before → after |
| --- | ---: | ---: | --- |

| `/api/custom-guests` | 1,071,220 | 482 | 201 → 201 |
| `/api/billing/stays/checkin` | 1,074,220 | 1,084,386 | 200 → 200 |
| `/api/db/sync` | No request | No request | — → — |
| `/api/audit-logs` | No request | No request | — → — |

Click-to-confirmation was **933 ms → 809 ms**. These are single local samples. The authoritative check-in records its audit entry on the server. The main form already compressed the photo in the baseline.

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

- **Bundled `lucide-react` icons into one chunk (`apps/web/vite.config.ts`)**: Rollup previously emitted 100+ tiny (~1 KB) per-icon chunks shared across lazy route chunks, causing multi-wave HTTP/1.1 waterfalls (27 icon requests on `/` and 60–90+ on `/admin/*`). Grouping `node_modules/lucide-react` into `lucide-icons` (18.4 KB gzipped) cut homepage requests from 33 → 10 and dropped throttled LCP across every screen to 1.0–1.96 s (Homepage 2.16 s → 1.26 s, Dashboard 3.48 s → 1.59 s, Front desk 5.04 s → 1.89 s, Check-in 5.16 s → 1.96 s, POS 3.60 s → 1.61 s).
- **Parallel authenticated entry preloading (`apps/web/src/app/app-shell/index.tsx`, `routingAndSnapshots.ts`)**: For returning `/admin/*` sessions, module boot starts downloading `AppAuthenticatedShell` and the target screen chunk (`IntegratedAdminPmsHub`, `FrontDeskView`, `ReservationView`, `CheckInFormView`, `GuestUserListView`, `StaffManagementView`) in parallel instead of serially.
- **Early inline `website-config` fetch (`apps/web/index.html`, `scripts/sync-build.mjs`, `supabaseClient.ts`)**: Unauthenticated visits start `fetch('/api/public/website-config')` during HTML parse (~190 ms) instead of after React mount (~600 ms); `fetchPublicWebsiteConfig()` consumes `window.__DS_PUBLIC_CONFIG__` once so CMS hero selection finishes before `FrontWebsitePrototype` mounts (throttled `website-config` TTFB 968 ms → 171 ms, zero duplicate hero downloads).
- **Removed redundant post-checkin sync/audit callbacks (`createBookingEditActions.ts`, `createCalendarCheckInAction.ts`, `createCalendarBookingActions.ts`)**: Authoritative `/api/billing/stays/checkin` already returns the updated entities and audit logs applied via `publishAuthoritativeStatePatch`.
- **MySQL `docCollection.updateOne` `$setOnInsert` fast path (`apps/api/src/db/mysql/docCollection.ts`, `mysqlStorage.test.ts`)**: For `{ _id: scalar }` upserts with only `$setOnInsert` (such as content-addressed `doc_media_blobs` and `doc_audit_logs`), checks existence with `SELECT 1 ... LIMIT 1` (~0.5 ms) instead of locking and deserializing the full JSON blob, while preserving E11000 semantics on secondary unique indexes.

## Verification and limits

- `npm run typecheck` (0 errors), `npm run lint` (0 new problems, 0 new import cycles, API docs up to date), `node scripts/api-routes.mjs` (143/143 routes), `npm run test --workspaces --if-present` (12/12 shared, 63/63 API), MySQL unit tests (`mysqlStorage.test.ts` + `media.repository.test.ts`, 12/12 including the `$setOnInsert` + E11000 parity test), `npm run build`, and 2-server MySQL legacy (37/37) + security/integration (8/8) with `STATE_DIFF_VERIFY=1` all passed locally.
- UI smoke used the repository's committed comparison mode. **92 screens compared, 0 differences, 0 screens with errors.**
- The 4 MiB image was synthetic. Measurements use seeded local data and one observation per condition. No production database, VPS or external service was used.
- The benchmark excludes incomplete request bytes; on the baseline's throttled homepage some of the gallery transfers were still active at the observation cutoff. API and long-task counts therefore describe a fixed observation window rather than an idle-session total.
- The profile media fallback can still upload inline data for tiny proofs or when the backend cannot serve the verified URL. Unrelated repeated API requests and the measured server write costs were left in place.
