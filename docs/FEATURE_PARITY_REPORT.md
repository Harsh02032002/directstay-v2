# Feature Parity Report (v1 `direct_stay_vps` → v2 `directstay-v2`)

**Source compared:** `direct_stay_vps` branch `claude/repo-mei-kaam-hai-0t1pzi` @ `0a5a7e8`. This is the latest `main`
(`ccbb219`, live on the VPS) **plus** the unmerged fixes 8e16aa7 (POS room target), d1b6b8f (live drawer / checkout
booking), dee5658 (guest ID upload), 23574e2 and 2da1625 (backup scripts).

## How parity is proven

| Check | Result | How to re-run |
|---|---|---|
| Every v1 source file migrated, logic untouched | **212 / 216 files byte-identical** apart from import paths. The other 4 have deliberate, listed edits (web-root path and `/api/v2` mount in the server, React Query provider, build output location, regenerated `index.html`) | `npm run verify:migration -- <path-to-v1>` |
| Unresolved imports after the move | **0** (697 rewritten) | `scripts/migrate-from-v1/last-run.json` |
| API routes after the server split | **138 / 138** registrations; 126 handlers byte-identical, 12 differ only by `setMemStateDoc(x)` instead of `memStateDoc = x`; same order inside each area; same routes before each middleware | `scripts/split-legacy-server/split.cjs` (see REGRESSION_TEST_RESULTS.md §3) |
| HTTP behaviour after the split | **258 / 260** requests identical (the 2 others differ only by a random e-mail log id) | REGRESSION_TEST_RESULTS.md §3 |
| v1 regression tests | Identical to v1: **17 pass**, the same **9 fail in v1 too** (same messages) | `npm run test:legacy` |
| UI (every sidebar entry + public pages + portals) | **92 / 92 screens** identical to v1 (headings, buttons, inputs, tables, text length), **0 page errors** | `npm run test:smoke` + `tests/e2e/compare-smoke.mjs` |
| Route manifest | 135 routes in `docs/api-routes.json`; `npm test` fails if one disappears | `node scripts/api-routes.mjs` |

## Fixes that must survive (all verified present in v2)

"Same code" means the file is byte-identical to v1 apart from import paths (verify-identical.mjs). Where a test
needs a database it is marked **DB**: it runs only against a test database (`TEST_MONGODB_URI`), see
MANUAL_TESTING_GUIDE.md.

| # | Fix | Where it lives in v2 | Same code as v1 | Automated evidence |
|---|---|---|---|---|
| 1 | Canonical payment ledger | `packages/shared/src/billing/canonicalPayments.ts`, `apps/api/src/modules/payments/payments.service.ts` (`payment_ledger`, bulkWrite with last-wins de-dupe) | ✅ | `test-financial-reconciliation` ✅, `test-dashboard-and-finance-hub-reconciliation` ✅, `test-phase5-payments-undo-sync` (DB) |
| 2 | Atomic GRC numbering | `apps/api/src/modules/grc/grc.routes.ts` (`POST /api/grc/allocate`), `allocateAtomicGrcFromDb` in `legacy/server.ts`, `CheckInFormView.tsx` (server-side GRC when signed in) | ✅ | `checkin-grc-hk-services` ✅, `test-invoice-numbering` (DB) |
| 3 | Separate GST / non-GST invoice numbering | `packages/shared/src/billing/invoiceNumbering.ts`, `modules/invoices/invoices.routes.ts`, `modules/hotels/hotels.routes.ts` (invoice-numbering-settings) | ✅ | `invoice-gst-and-rooms-view` ✅, `test-invoice-numbering` (DB), `test-phase4-invoice-lifecycle` (DB) |
| 4 | GST corrections | `packages/shared/src/billing/billCalculator.ts` (tax rows, taxable base), `apps/api/src/modules/billing/billing.service.ts` | ✅ | `test_bill_calculator` ✅ (fixture results identical to v1), `test-phase2-backend-billing` (server), `test-phase6-finance-and-tariff` (DB) |
| 5 | Damage fine GST exemption | `billCalculator.ts` (`gstExempt`, "Damage fines are never taxed"), `folioCollector.ts` (fine classification) | ✅ | `test_bill_calculator` ✅ |
| 6 | Room / food bill separation | `packages/shared/src/billing/stayBilling.ts`, `folioCollector.ts`, `apps/api/src/modules/finance/financeHubBilling.ts` | ✅ | `pos-billing` (37/38 pass, #38 fails in v1 too), `test_folio_and_templates` (fails in v1 too) |
| 7 | Split billing | `apps/api/src/modules/stays/stays.service.ts`, `features/billing/EditInvoiceModal.tsx`, `HybridSplitPaymentBox.tsx`, `features/pos/legacy-pos-view/PosSplitBillModal.tsx` | ✅ | UI smoke ✅ |
| 8 | Advance reconciliation | `canonicalPayments.ts`, `stayBilling.ts`, `financeEngine.ts`, `stays.service.ts`, `payments.service.ts` | ✅ | `test_reconciliation_and_audit_fixes` (A4 height check fails in v1 too), `test-dashboard-and-finance-hub-reconciliation` ✅ |
| 9 | Extra person charges | `apps/web/src/features/front-desk/checkInExtraCharges.ts`, `billCalculator.ts` | ✅ | `checkin-extra-charges` ✅, `extra-pax-auto-calc` ✅ |
| 10 | Undo Checkout | `packages/shared/src/billing/undoCheckoutLifecycle.ts`, `POST /api/billing/checkout/:stayId/undo` (`modules/billing/billing.routes.ts`) | ✅ | `test-phase5-payments-undo-sync` (DB) |
| 11 | Credit notes | `stayBilling.ts`, `invoiceNumbering.ts`, `invoiceConditions.ts`, `financeEngine.ts` | ✅ | `test-phase4-invoice-lifecycle` (DB) |
| 12 | Superseded invoice protection | `stayBilling.ts`, `undoCheckoutLifecycle.ts`, `canonicalPayments.ts`, `dailyCollectionEngine.ts` | ✅ | `test-phase4-invoice-lifecycle` (DB) |
| 13 | Finance Hub sync | `apps/api/src/modules/finance/financeHubBilling.ts`, `finance.service.ts`, `finance.routes.ts`, `features/finance/FinanceModule.tsx` | ✅ | `test-dashboard-and-finance-hub-reconciliation` ✅, `test-phase6-finance-and-tariff` (DB) |
| 14 | Daily Collection Report (incl. blank-page fix: default totals merged with server totals) | `packages/shared/src/billing/dailyCollectionEngine.ts`, `features/reports/DailyCollectionSheet.tsx` (`emptyTotals`) | ✅ | `test_additional_sheet_features` ✅, UI smoke (Guest Status › Collection Report) ✅ |
| 15 | Tariff editing persistence | `stays.service.ts`, `CheckInFormView.tsx`, `DashboardModule.tsx` | ✅ | `test-phase6-finance-and-tariff` (DB) |
| 16 | POS menu variant pricing (Half / Full) | `packages/shared/src/billing/posBilling.ts`, `billing.service.ts`, `features/pos/PosModule.tsx` | ✅ | `pos-billing` 37/38 (#38 "(Half)" label check fails in v1 too) |
| 17 | Food bill live sync (no logout needed) | Server: `apps/api/src/realtime/liveStateEvents.ts` (SSE `state_changed`), `/api/db/revision` (`modules/state/state.routes.ts`). Client: `apps/web/src/data/liveStateSync.ts`; `app/IntegratedAdminPmsHub.tsx` (`liveDrawerBooking`, `liveCheckoutClearanceBooking`, upsert patch for `booking` / `checkin` / `invoice`) | ✅ | UI smoke ✅; manual check in MANUAL_TESTING_GUIDE.md §4 |
| 18 | Correct room mapping for POS orders | `app/IntegratedAdminPmsHub.tsx` (`posRoomServiceTarget {bookingId, roomNumber, nonce}`), `features/pos/PosModule.tsx` (`roomServiceTarget`, `activeRoomNumber` used in 6 places) | ✅ | Manual check in MANUAL_TESTING_GUIDE.md §3 |

Also carried over unchanged: guest ID upload (Aadhaar / PAN / custom, front + back, saved to the guest profile:
`features/front-desk/CheckInFormView.tsx`, `features/guests/guestIdProfile.ts`), `custom_guests` / `media_blobs` /
`audit_logs` collections with their startup migrations (`legacy/core.ts`, `modules/*/…repository.ts`), the backup and
restore scripts (`scripts/backup-state.ts`, `scripts/restore-state.ts`), and the boot watchdog in `apps/web/index.html`.

## Known differences from v1 (deliberate)

| Change | Why | Effect for users |
|---|---|---|
| **Sandbox mode** outside production (`legacy/sandbox.ts`) | Requirement: never touch the production DB or send real e-mails / payments / OTA calls while testing | Without `DIRECTSTAY_MODE=production`: non-test database names are refused, outbound HTTP (except localhost) is blocked, e-mails are only logged |
| **Async route errors return HTTP 500** (`legacy/asyncErrors.ts`) | In v1, `POST /api/ai/analysis` with an empty body (no login needed) crashes the whole server | That request fails alone; the server stays up |
| Build output stays in `apps/web/dist` | v1 also copied the build into the project root for the old shared-hosting setup (`SYNC_ROOT_COPY=1` restores it) | None (the server serves `dist/`) |
| `/api/v2/guests` (list is paged: 25 per page, `?q=` search, ID photos only on `GET /api/v2/guests/:id`), `/api/v2/events`, `/api/v2/openapi.json`, `/api/v2/system/metrics` | First routes → service → repository module; platform endpoints | New endpoints only; no screen used the old unpaged list |
| **A session can no longer switch itself to another hotel** (`legacy/server.ts` `resolveCallerIdentity`) | v1 re-bound a session whose hotel was empty or `hotel-1` to whatever hotel the browser sent (`x-hotel-id`, body, query) and saved it: such a session could open any hotel's data | A user only ever sees the hotel they signed in to. A staff login not linked to a hotel (and with more than one hotel in the system) is refused with a clear message instead of landing in `hotel-1` |
| **Login waits (max 1.5 s) until the session is stored** (`auth.routes.ts`) | v1 answered before writing the session to `pms_sessions`; a PM2 restart right after login lost it | Login can take up to 1.5 s longer when MongoDB is slow; sessions survive restarts |
| **Rate limits** (`middleware/rateLimit.middleware.ts`) | Brute-force and abuse protection | 429 + `Retry-After` after 30 **failed** sign-ins / 15 min from one IP (successful logins never count), 1200 calls / min per session, 300 public calls / min per IP. Normal use is far below these |
| **Request timeouts** (`middleware/timeout.middleware.ts`) | No screen may spin forever | A read that takes over 30 s, or a write / report / state sync over 120 s, answers 503 `request_timeout` ("check whether it was saved before trying again" for writes) |
| **Errors are JSON** (`middleware/error.middleware.ts`) | v1 answered invalid JSON / too-large bodies / thrown errors with Express's HTML page (with a stack trace outside production) | `{ success:false, error:"…", code, requestId }` on v1 routes (screens read `error` as text, as before) |
| **MongoDB operators refused** (`middleware/security.middleware.ts`) | NoSQL injection (`{"username":{"$gt":""}}`, `?id[$ne]=x`) | 400 `invalid_input`; `$` inside normal text values is unaffected |
| **CORS allowlist when `CORS_ORIGINS` is set** | v1 reflected any origin | Unset: v1 behaviour. Set: other sites cannot call the logged-in API from a browser; `/api/public/*` stays open for hotel websites |
| **Graceful shutdown** (`platform/lifecycle.ts`, `ecosystem.config.cjs`) | v1 was killed by PM2 after 1.6 s, possibly in the middle of the background state write that the browser had already been told was saved | On restart the server stops taking requests, lets running ones finish (20 s), ends live streams (browsers reconnect after 3 s), waits up to 15 s for pending state writes, then exits |
| **Unhandled promise rejections are logged, not fatal** | Node 22 would stop the whole server for one forgotten `.catch` | Logged with the request id; uncaught exceptions still restart the process (gracefully) |
| **New response headers** | Tracing and hardening | `X-Request-Id` on every answer (also in logs), `Permissions-Policy` (camera allowed for ID photos), `Strict-Transport-Security` over HTTPS, gzip for JSON above 1 KB |
| Standalone v2 API (`src/index.ts`): `GET /api/events` → `GET /api/v2/events` | Same path as inside the main server | Not used by production or by any screen |

## Pre-existing v1 test failures — resolved in Batch 3

The 9 tests that already failed in v1 at `0a5a7e8` were investigated one by one (REGRESSION_TEST_RESULTS.md §4).
All 9 were stale expectations (the app had changed, the tests had not); none was a code bug. Each test was updated to
the current, intended behaviour with a comment explaining why. `tests/legacy-known-failures.json` is now empty, so any
failure fails CI.

## Findings for the owner (behaviour kept as in v1, not changed without a decision)

| # | Where | Finding | Risk | Suggested decision |
|---|---|---|---|---|
| F-1 | `packages/shared/src/billing/invoiceNumbering.ts` (allocator) vs Settings screen | A hotel that only has the old numbering fields (`invoicePrefix`, `nextInvoiceSequence`) gets numbers from the new default series (`GST-0001`), not from its old prefix. The Settings screen shows the old prefix, so screen and printed invoice can disagree. Pinned by `test_folio_and_templates.ts` | Wrong invoice series for hotels that never saved the new numbering settings | Migrate the old fields into `invoiceNumbering` once (Batch 5 migration 004) after confirming with the owner which series continues |
| F-2 | Tax invoice A4 template (`packages/shared/src/print/*`, ledger-box layout) | No authorised-signatory line; the layout ends with "Invoice Amount In Words" and a thank-you footer. It was already missing before the redesign | A GST tax invoice normally carries a signature / "Authorised Signatory" | Add a signatory block if the owner wants it (print-format change, needs sign-off) |
| F-3 | `packages/shared/src/billing/dailyCollectionEngine.ts` (payment fallback, ~line 550) | `Number(c?.advanceAmount \|\| 0) ?? Number(b?.advanceAmount \|\| 0)`: `Number(...)` is never null, so the booking's advance is never used as a fallback when the check-in has none | Daily Collection Report can show 0 paid for a stay whose advance was recorded only on the booking | Confirm the intended rule, then fix with a regression test (Batch 8, finance) |
| S-1 | `checkPass` (auth) | Passwords are stored as unsalted SHA-256, and a client may send the hash itself ("pass-the-hash") | A leaked database lets anyone log in without cracking anything | Move to salted scrypt / argon2 with re-hash on next login (security batch); needs a migration plan for existing users |
| S-2 | v1 production (`direct_stay_vps`) | Still has the session re-binding hole (above), the `/api/ai/analysis` crash, CORS reflecting any origin, and the `/api/db/sync` acknowledgement before the durable write | Cross-hotel data access; server crash by an unauthenticated request; possible loss of the last write on restart | Fixed in v2 (except the sync acknowledgement, which Batch 5 replaces). v1 is not modified by this project: port the fixes to v1 only on the owner's instruction |
