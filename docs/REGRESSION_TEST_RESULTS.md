# Regression Test Results

Run on 2026-12-03 in an isolated container: **no MongoDB, no network to production, sandbox mode on** (e-mail and
outbound HTTP disabled). v1 = `direct_stay_vps` @ `0a5a7e8`, exported to a scratch folder and built there (the v1
checkout itself was not modified).

## 1. After Batch 1 (lift-and-shift of every file)

| Suite | v1 | v2 | Verdict |
|---|---|---|---|
| `verify-identical.mjs` (v1 file vs v2 file, import paths blanked) | — | 212 / 216 identical, 4 intended edits | ✅ |
| Type check | 14 errors (no React types installed in v1) | shared 0, api 0, web 92 (same code, now type-checked with React types; baseline in `scripts/typecheck-baseline.json`, CI fails on new ones) | ✅ no new errors |
| Workspace unit tests (`npm test -w …`) | — | shared 5/5, api 10/10 (guests module 5, sandbox 4, async errors 1) | ✅ |
| v1 regression tests, no DB (26) | 17 pass / 9 fail | 17 pass / 9 fail, same tests, same failure messages | ✅ identical |
| v1 regression tests needing a DB (8) or a running API (3) | not run | not run (need `TEST_MONGODB_URI` / `--server`, see MANUAL_TESTING_GUIDE.md) | ⏭ |
| Web build | ✅ | ✅ 1,858 modules, SEO route pages generated | ✅ |
| API builds (`dist/server.cjs`, `dist/index.cjs`) | ✅ | ✅ | ✅ |
| Server boot without DB, `/api/health`, `/`, `/features/`, `/admin`, static files | ✅ | ✅ | ✅ |
| Dev mode (Vite middleware, `packages/shared` served through `/@fs`) | ✅ | ✅ | ✅ |
| Sandbox: `MONGODB_URI=…/hotel` | starts (no guard) | refuses to start | ✅ intended |
| UI smoke: 69 sidebar entries + 22 public pages / portals + initial screen | 92 screens, 0 errors | 92 screens, 0 errors, **0 differences** | ✅ |

Failing in v1 and v2 alike (pre-existing): `calendar-booking`, `dashboard-sidebar`, `inhouse-checkout-date-filter`,
`pos-billing` (#38), `reports-catalog`, `test-hrm-administration-suite`, `test_folio_and_templates`,
`test_reconciliation_and_audit_fixes`, `test_security_billing_inventory_ota`.

## 2. After Batch 2 (server routes split into 25 API modules)

| Suite | Result |
|---|---|
| API type check | 0 errors |
| v1 regression tests (no DB) | 17 pass / same 9 known failures |
| The 16 source checks in `test_security_billing_inventory_ota` (route strings, `pms_sessions`, …) | all 16 still found (now across the split files) |
| UI smoke vs v1 (run at the same time) | 92 / 92 identical, 0 errors |
| Route manifest | 135 routes, unchanged |

## 3. Route-level verification of the split

A preload hook recorded every Express registration (method, paths, handler source) of the server built **before**
and **after** the split. Both servers were then started and every route was called with and without a session.

| Check | Result |
|---|---|
| Registrations | 138 before, 138 after, same (method, paths) multiset |
| Handler source (whitespace and bundler import aliases normalised) | 126 identical; 12 differ only by `setMemStateDoc(…)` replacing `memStateDoc = …` |
| Order inside each area | identical for every area |
| Routes registered before each of the 8 middlewares | identical for all 8 |
| HTTP responses (260 requests) | 258 identical; 2 differ only by a random e-mail log id (`/api/email/test`) |

Found during this check: `POST /api/ai/analysis` with body `{}` (no login needed) crashes the server process, in v1 and
in v2 before the fix. Fixed in v2 by `legacy/asyncErrors.ts` (commit "Fix: an error in any async route no longer stops
the whole server"). After the fix: that request returns 500 and `/api/health` stays 200 after calling all 135 routes.
**v1 production still has this bug.**

## 4. Batch 3 — safety net (`fb1743c` … `9c35f5e`)

### 4.1 The 9 tests that already failed in v1

Each was investigated against the current code and v1 behaviour. All were outdated expectations; no code bug.

| Test | Why it failed | Fix in the test |
|---|---|---|
| `calendar-booking` | Hard-coded date 2026-11-25 is now in the past | Dates relative to today (`shiftDays`) |
| `dashboard-sidebar` | Sidebar gained **HRM Module**; Administration children changed (User Roles moved into HRM); leaf count 69 | Expect the current menu tree |
| `inhouse-checkout-date-filter` | Default checkout-date preset is now `all` (was `today`) | Expect `all` |
| `pos-billing` #38 | Room posting now carries `[amount, qty, 'Food Bill — Order #POS-…']` | Expect the current posting |
| `reports-catalog` | Cashier role can now open `daily_collection_sheet` | Expect it in the Cashier list |
| `test-hrm-administration-suite` | `adm-user-roles` removed; roles live under `hrm-staff-roles` → `staff/roles` | Expect the new location |
| `test_folio_and_templates` | Invoice numbering moved to `invoiceNumbering` settings (`MMPR/2526/1014`) | Use the new settings; pin legacy-only fields → `GST-0001` (finding F-1) |
| `test_reconciliation_and_audit_fixes` | A4 template redesigned (`.mm-outer`, max-width 190 mm, amount-in-words footer) | Assert the new layout; no signatory line (finding F-2) |
| `test_security_billing_inventory_ota` | Read `public/api/index.php`, which no longer exists | PHP checks pass when the PHP API is absent |

### 4.2 Database and server tests in CI (job `db-tests`)

A throw-away MongoDB 7 replica set inside the CI runner, seeded by `tests/fixtures/seed-test-db.mjs` (refuses any
non-local / non-test database). Two v2 servers (ports 3000 and 3031) run against it.

| Run | Result | What was fixed |
|---|---|---|
| `52be5c4` | 16 failures | Test DB-name guards hard-coded `hotel_local`; fake session tokens; `.env`-only config; credential-less URI assumptions → tests read env, log in for real, accept any test DB |
| `fb1743c` | 35 / 37 | Login answered before the session was stored (real bug, fixed: login waits ≤ 1.5 s); historical invoices only existed in a developer's local DB → seeded |
| `a5e2c11` | 36 / 37 | Seeded food invoice lacked `isSeparateInvoice`, so the one-invoice-per-booking rule merged it → realistic seed shapes |
| `9c35f5e` | **37 / 37 v1 DB + server tests pass**; security tests 2 pass, 1 skipped (the unlinked-staff case is skipped when the sync does not store that staff record) | — |

Covered for the first time on v2 with a real database: check-in, GRC numbering, payments, checkout, undo checkout,
invoice lifecycle and numbering (20 simultaneous allocations, no duplicates), finance hub and tariff, the
20-scenario acceptance suite, OTA end-to-end (sandboxed), session persistence.

### 4.3 Static gates added

| Gate | Baseline | Rule |
|---|---|---|
| ESLint (typescript-eslint, react-hooks) | 898 known problems in 86 files (`scripts/lint-baseline.json`) | CI fails on any new problem per file and rule; `rules-of-hooks` is an error |
| Import cycles (esbuild metafile + Tarjan) | 1 known cycle (`billingApi ↔ dummyData ↔ supabaseClient`) | CI fails on any new cycle |
| Type check | 92 web errors (`scripts/typecheck-baseline.json`) | CI fails on any new error |

The lint run found a real crash: `CheckoutClearanceModal` called hooks after an early `return null`, so the popup
crashed when its booking disappeared (`e757f34`).

## 5. Batch 4 — API platform

| Suite | Result |
|---|---|
| `apps/api` unit tests | 37 pass: guests module 11 (paging, search, sort, refused parameters, unknown fields dropped, idempotent create / replay / mismatch / release, request id, OpenAPI), platform 21 (rate limits, timeouts, CORS, headers, injection, errors, compression, request ids, metrics, log redaction, MongoDB monitor, pagination / search helpers, config, graceful shutdown order, readiness, context isolation), sandbox 4, async errors 1 |
| `packages/shared` | 5 pass |
| v1 regression tests (no DB) | 26 pass, 11 skipped (need DB / server: run in CI) |
| Route manifest | 143 routes: the 135 v1 routes + 8 v2 (`/api/v2/guests` ×5, `/api/v2/openapi.json`, `/api/v2/system/metrics`, `/api/v2/events`) |
| Built server, no DB | `/api/health` unchanged, `/api/health/live` 200, `/api/ready` 503 (no DB), `X-Request-Id` echoed, v1 headers + cookie present, v2 401 envelope, `?id[$ne]=` and `{"username":{"$gt":""}}` → 400, invalid JSON → JSON 400 (was HTML), SPA 200, SIGTERM → `process.shutdown_complete`, exit 0 |
| New integration suite `tests/integration/platform.test.ts` (CI, real DB) | readiness with a live DB, v1 `/api/health` unchanged, tenant scoping on `/api/v2`, Idempotency-Key stored as `completed` in MongoDB before the answer, logout immediately effective on `/api/v2`, metrics SuperAdmin-only, injection refused |
| CI shutdown step | SIGTERM to the 3031 server → must exit within 30 s and log `process.shutdown_complete` |

## 6. What is NOT covered yet

- Full-workflow E2E with a seeded data set (reservation → check-in → POS → checkout → payment → invoice → undo →
  credit note): the UI smoke still uses a mocked, empty API. Planned with the frontend data layer (Batch 7).
- Load / concurrency tests and performance baselines (PERFORMANCE_BASELINE.md): not run yet; no capacity claims are made.
- Migration tests (per-collection storage): Batch 5.
- 3 sidebar entries are not clickable by label in the smoke script (same in v1): Room Status, Checked In Guest,
  Payment Voucher.

## How to re-run

```bash
npm ci
npm run typecheck                 # no new type errors
npm run lint                      # no new lint problems / import cycles; API docs up to date
npm test                          # route manifest + unit tests + v1 regression tests (no DB)
# with a throw-away MongoDB (see .github/workflows/ci.yml job db-tests):
#   node tests/fixtures/seed-test-db.mjs && node tests/run-legacy.mjs --db --server && npm run test:integration
npm run build
PORT=3000 node apps/api/dist/server.cjs --prod &
npx tsx tests/e2e/ui-smoke.ts http://localhost:3000 smoke.json
node tests/e2e/compare-smoke.mjs tests/e2e/ui-smoke-baseline.v1.json smoke.json --ci
npm run verify:migration -- ../direct_stay_vps   # needs a v1 checkout next to it
```
