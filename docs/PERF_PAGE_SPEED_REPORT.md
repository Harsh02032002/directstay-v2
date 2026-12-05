# Page speed and check-in upload

Compared `ffcc6bb` in a clean worktree with the performance changes using separate disposable MySQL 8.4.13 databases, both initialized with `tests/fixtures/seed-test-mysql.ts`. Both servers ran the production bundle with `STATE_DIFF_VERIFY=1` and sandbox-mode outbound restrictions. Chromium used a 1440 × 900 viewport and HTTP/1.1 over loopback. The throttled profile requested 150 ms latency and 10 Mbps in both directions.

[The Playwright runner](../tests/perf/page-speed.ts) opens each screen in a new browser context and repeats the navigation in the same context with the browser cache intact. PMS contexts sign in with the seeded test admin before navigation. Each row is a single observation. The runner records for at least four seconds after load and waits for the screen heading to render. The after run resumed at throttled front desk because that screen took longer than the initial four-second window. Third-party resources were outside the measurement.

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
| Homepage | first | 35 → 33 | 5,881,820 → 537,107 | 171 → 114 | 171 → 114 | 716 → 716 | 1 → 1 | 47 → 56 | 0 → 0 | 0 → 1 |
| Homepage | repeat | 35 → 33 | 5,566,163 → 7,040 | 40 → 23 | 43 → 25 | 420 → 212 | 1 → 1 | 6 → 2 | 0 → 0 | 1 → 0 |
| Login | first | 21 → 26 | 291,117 → 272,219 | 129 → 130 | 129 → 130 | 416 → 480 | 1 → 1 | 35 → 59 | 0 → 0 | 1 → 2 |
| Login | repeat | 21 → 26 | 6,988 → 6,988 | 41 → 24 | 41 → 26 | 188 → 132 | 1 → 1 | 4 → 2 | 0 → 0 | 0 → 0 |
| Dashboard | first | 159 → 192 | 1,695,722 → 1,748,567 | 132 → 120 | 132 → 120 | 836 → 828 | 7 → 7 | 293 → 266 | 0 → 0 | 2 → 0 |
| Dashboard | repeat | 159 → 192 | 15,106 → 15,106 | 42 → 53 | 42 → 53 | 272 → 412 | 7 → 7 | 115 → 101 | 0 → 0 | 0 → 0 |
| Front desk | first | 91 → 125 | 775,818 → 827,210 | 129 → 117 | 129 → 117 | 796 → 732 | 4 → 5 | 321 → 147 | 0 → 1 | 2 → 1 |
| Front desk | repeat | 91 → 124 | 11,886 → 11,886 | 52 → 21 | 52 → 23 | 308 → 180 | 4 → 4 | 45 → 20 | 0 → 0 | 0 → 0 |
| Bookings | first | 91 → 124 | 775,818 → 824,465 | 136 → 133 | 136 → 133 | 704 → 832 | 4 → 4 | 153 → 141 | 0 → 0 | 2 → 1 |
| Bookings | repeat | 91 → 124 | 11,886 → 11,886 | 44 → 45 | 45 → 46 | 300 → 324 | 4 → 4 | 36 → 30 | 0 → 0 | 0 → 0 |
| Check-in | first | 92 → 125 | 776,868 → 825,515 | 110 → 111 | 110 → 111 | 792 → 812 | 5 → 5 | 116 → 127 | 0 → 0 | 2 → 1 |
| Check-in | repeat | 92 → 125 | 12,936 → 12,936 | 25 → 37 | 26 → 37 | 320 → 324 | 5 → 5 | 27 → 33 | 0 → 0 | 1 → 0 |
| POS | first | 157 → 190 | 1,693,303 → 1,746,148 | 132 → 149 | 132 → 149 | 872 → 932 | 5 → 5 | 24 → 204 | 0 → 0 | 3 → 3 |
| POS | repeat | 157 → 190 | 12,824 → 12,824 | 34 → 44 | 34 → 44 | 240 → 504 | 5 → 5 | 59 → 44 | 0 → 0 | 0 → 0 |
| Finance | first | 161 → 194 | 1,698,833 → 1,751,678 | 124 → 124 | 124 → 124 | 640 → 888 | 9 → 9 | 109 → 285 | 0 → 0 | 2 → 1 |
| Finance | repeat | 161 → 194 | 17,938 → 17,938 | 32 → 42 | 32 → 42 | 220 → 300 | 9 → 9 | 100 → 122 | 0 → 0 | 0 → 0 |
| Reports | first | 158 → 191 | 1,694,379 → 1,747,224 | 117 → 92 | 117 → 92 | 828 → 620 | 6 → 6 | 31 → 114 | 0 → 0 | 3 → 0 |
| Reports | repeat | 158 → 191 | 13,762 → 13,762 | 39 → 48 | 39 → 54 | 304 → 584 | 6 → 6 | 38 → 54 | 0 → 0 | 0 → 0 |
| Guests | first | 21 → 53 | 287,476 → 333,735 | 114 → 129 | 114 → 129 | 504 → 752 | 5 → 5 | 24 → 177 | 0 → 0 | 2 → 2 |
| Guests | repeat | 21 → 53 | 12,936 → 12,936 | 24 → 47 | 26 → 52 | 172 → 276 | 5 → 5 | 26 → 51 | 0 → 0 | 0 → 0 |

## 150 ms and 10 Mbps

| Screen | Visit | Requests | Bytes | DCL | Load | LCP | API calls | API time | API repeats | Long tasks |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | first | 35 → 33 | 2,827,262 → 537,107 | 624 → 627 | 624 → 627 | 3,360 → 2,156 | 1 → 1 | 672 → 818 | 0 → 0 | 1 → 0 |
| Homepage | repeat | 35 → 33 | 2,818,243 → 7,040 | 193 → 208 | 193 → 209 | 2,332 → 512 | 1 → 1 | 2 → 4 | 0 → 0 | 0 → 0 |
| Login | first | 21 → 26 | 291,117 → 272,219 | 588 → 602 | 588 → 602 | 1,252 → 1,476 | 1 → 1 | 490 → 647 | 0 → 0 | 0 → 1 |
| Login | repeat | 21 → 26 | 6,988 → 6,988 | 207 → 223 | 207 → 223 | 324 → 384 | 1 → 1 | 2 → 4 | 0 → 0 | 0 → 0 |
| Dashboard | first | 82 → 92 | 606,510 → 503,617 | 616 → 614 | 616 → 614 | 2,420 → 3,484 | 7 → 7 | 3,008 → 3,299 | 0 → 0 | 1 → 0 |
| Dashboard | repeat | 117 → 135 | 408,290 → 302,234 | 200 → 198 | 200 → 198 | 524 → 492 | 7 → 7 | 1,026 → 1,038 | 0 → 0 | 0 → 0 |
| Front desk | first | 91 → 124 | 775,818 → 824,465 | 596 → 648 | 596 → 648 | 3,352 → 5,044 | 4 → 4 | 5,069 → 2,119 | 0 → 0 | 1 → 2 |
| Front desk | repeat | 91 → 124 | 11,886 → 11,886 | 201 → 204 | 201 → 204 | 360 → 568 | 4 → 4 | 519 → 532 | 0 → 0 | 0 → 1 |
| Bookings | first | 91 → 124 | 775,818 → 824,465 | 611 → 600 | 611 → 600 | 3,332 → 4,892 | 4 → 4 | 5,126 → 2,108 | 0 → 0 | 1 → 0 |
| Bookings | repeat | 91 → 124 | 11,886 → 11,886 | 197 → 203 | 197 → 203 | 352 → 500 | 4 → 4 | 524 → 539 | 0 → 0 | 0 → 0 |
| Check-in | first | 92 → 125 | 776,868 → 825,515 | 620 → 607 | 620 → 607 | 3,492 → 5,160 | 5 → 5 | 5,157 → 2,334 | 0 → 0 | 2 → 4 |
| Check-in | repeat | 92 → 125 | 12,936 → 12,936 | 203 → 194 | 204 → 194 | 412 → 584 | 5 → 5 | 674 → 719 | 0 → 0 | 0 → 1 |
| POS | first | 80 → 90 | 671,376 → 569,937 | 617 → 630 | 617 → 630 | 2,292 → 3,596 | 5 → 5 | 2,357 → 2,607 | 0 → 0 | 1 → 1 |
| POS | repeat | 116 → 134 | 408,296 → 301,485 | 207 → 194 | 208 → 194 | 568 → 540 | 5 → 5 | 686 → 704 | 0 → 0 | 0 → 0 |
| Finance | first | 81 → 90 | 618,705 → 515,792 | 647 → 588 | 647 → 588 | 2,304 → 3,512 | 9 → 9 | 3,414 → 3,544 | 0 → 0 | 3 → 0 |
| Finance | repeat | 117 → 136 | 405,836 → 308,023 | 219 → 212 | 219 → 213 | 572 → 540 | 9 → 9 | 1,462 → 1,454 | 0 → 0 | 0 → 0 |
| Reports | first | 84 → 92 | 628,977 → 532,126 | 628 → 588 | 628 → 588 | 2,508 → 3,840 | 6 → 6 | 3,281 → 3,513 | 0 → 0 | 2 → 1 |
| Reports | repeat | 115 → 136 | 387,583 → 292,211 | 199 → 209 | 199 → 209 | 508 → 556 | 6 → 6 | 833 → 872 | 0 → 0 | 0 → 0 |
| Guests | first | 21 → 53 | 287,476 → 333,735 | 608 → 616 | 608 → 616 | 1,288 → 2,428 | 5 → 5 | 1,031 → 2,364 | 0 → 0 | 1 → 1 |
| Guests | repeat | 21 → 53 | 12,936 → 12,936 | 196 → 202 | 196 → 206 | 472 → 592 | 5 → 5 | 701 → 713 | 0 → 0 | 0 → 0 |

### Repeated API request paths

- Baseline — none.
- Updated — `GET /api/db/state` (1).

## Homepage

- The baseline requested all twelve gallery images without scrolling. The updated homepage made zero gallery requests in the observation window and fetched the hero once. The named authenticated shell and PMS screen chunks were absent from the homepage request log. The entry still uses the shared app bootstrap.
- The twelve gallery images went from 5,139,293 to 2,688,788 bytes with identical decoded RGB pixels and 2160 × 1350 dimensions. The eager hero uses a 226,726-byte, 1024 × 576 WebP at quality 94, compared with the 406,162-byte original JPEG. The optimized JPEG remains available at the original URL for existing links and social previews.
- The homepage selects the hero after CMS configuration settles. A browser check with a delayed custom CMS response fetched only the custom image and confirmed the gallery loaded on scroll. The featured gallery waits until its slider enters the viewport, and images retain native lazy loading and reserved dimensions. Off-screen article artwork uses native lazy loading where the landing page renders it.
- Static images and fonts use `public, max-age=86400`. The hero returned ETag and Last-Modified and accepted conditional revalidation with HTTP 304. HTML and metadata use no-cache headers. Generated robots and sitemap responses explicitly use no-cache. Hashed assets retain gzip and immutable caching.

| Website config, first visit | Browser TTFB, before → after | Queue and connection, before → after | After request send to response headers, before → after |
| --- | ---: | ---: | ---: |
| Unthrottled | 48 → 61 | 27 → 41 | 19 → 13 |
| 150 ms and 10 Mbps | 968 → 821 | 502 → 656 | 2 → 13 |

The API implementation is unchanged. The local throttled trace placed most time before the request was sent or in the browser's timing emulation. The updated page had no gallery requests competing for connections. The reported live 6.2-second delay did not reproduce locally, and these samples cannot allocate that live delay to a specific queue. The per-call timing fields are Chromium observations rather than direct server instrumentation.

## Single-photo check-in

Each build used one of the same initially available CI fixture rooms and the same synthetic 4 MiB JPEG. The fixture's room needed the UI-facing `number` and `rate` aliases in a setup sync before the measurement. Click-to-confirmation ends when the inline checked-in confirmation appears. A six-second tail captures deferred writes.

| POST request | Content-Length before | Content-Length after | HTTP status before → after |
| --- | ---: | ---: | --- |

| `/api/custom-guests` | 1,071,220 | 476 | 201 → 201 |
| `/api/billing/stays/checkin` | 1,074,220 | 1,074,220 | 200 → 200 |
| `/api/db/sync` | No request | No request | — → — |
| `/api/audit-logs` | No request | No request | — → — |

Click-to-confirmation was **933 ms → 787 ms**. These are single local samples. The authoritative check-in records its audit entry on the server. The main form already compressed the photo in the baseline.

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

## Verification and limits

- `npm ci`, `npm run typecheck`, `npm run lint`, `STATE_DIFF_VERIFY=1 npm test` and `npm run build` passed locally. The Windows launcher needed a local shim to invoke the existing TypeScript test commands. The legacy run had 26 passes and 11 DB/server-dependent cases gated by the existing runner.
- UI smoke used the repository's committed comparison mode. **92 screens compared, 0 differences, 0 screens with errors.**
- The 4 MiB image was synthetic. Measurements use seeded local data and one observation per condition. No production database, VPS or external service was used.
- The benchmark excludes incomplete request bytes; on the baseline's throttled homepage some of the gallery transfers were still active at the observation cutoff. API and long-task counts therefore describe a fixed observation window rather than an idle-session total.
- The profile media fallback can still upload inline data for tiny proofs or when the backend cannot serve the verified URL. Unrelated repeated API requests and the measured server write costs were left in place.
