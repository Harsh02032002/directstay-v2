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

## 4. What is NOT covered yet

- Tests that write to a database (8 v1 scripts) and tests against a running API (3): run them on a local test database
  (MANUAL_TESTING_GUIDE.md §1). The container has no MongoDB.
- UI smoke uses an empty data set (mocked API), so screens are opened but flows (check-in → POS → checkout → invoice) are
  not clicked through: covered by the manual guide until a seeded E2E data set exists.
- 3 sidebar entries are not clickable by label in the smoke script (same in v1): Room Status, Checked In Guest,
  Payment Voucher.

## How to re-run

```bash
npm ci
npm run typecheck                 # no new type errors
npm test                          # route manifest + unit tests + v1 regression tests (no DB)
npm run build
PORT=3000 node apps/api/dist/server.cjs --prod &
npx tsx tests/e2e/ui-smoke.ts http://localhost:3000 smoke.json
node tests/e2e/compare-smoke.mjs tests/e2e/ui-smoke-baseline.v1.json smoke.json --ci
npm run verify:migration -- ../direct_stay_vps   # needs a v1 checkout next to it
```
