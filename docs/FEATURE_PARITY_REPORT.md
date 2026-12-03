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
| `GET/POST /api/v2/guests`, `/api/v2/events` | First routes → service → repository module | New endpoints only |

## Pre-existing v1 test failures (not caused by the migration)

The same 9 tests fail in v1 at `0a5a7e8` with the same messages: `calendar-booking` (hard-coded date 2026-11-25 is
now in the past), `dashboard-sidebar`, `inhouse-checkout-date-filter`, `pos-billing` #38, `reports-catalog`,
`test-hrm-administration-suite`, `test_folio_and_templates`, `test_reconciliation_and_audit_fixes` (A4 height),
`test_security_billing_inventory_ota` (reads the removed PHP API). Listed in `tests/legacy-known-failures.json`; any
other failure fails CI.
