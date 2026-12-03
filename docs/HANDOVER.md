# Handover — DirectStay v2

_Last updated: 2026-12-03, after Batch 2 (`ac3c690`)._

## Where things stand

- **The whole v1 app now runs from this repo.** That covers every screen, tab, dialog, print format and all 135 API
  routes. The code was moved with scripts, not rewritten. Its behaviour matches v1: identical tests, a 92-screen UI
  comparison, and a route-by-route check.
- **Backend** (`apps/api`):
  - Routes live in 25 area modules (`src/modules/<area>/<area>.routes.ts`).
  - Shared state and DB code live in `src/legacy/core.ts`.
  - Bootstrap and middleware live in `src/legacy/server.ts` (3.5k lines, was 15.8k).
  - The first fully layered module (routes → service → repository) is `/api/v2/guests`.
- **Frontend** (`apps/web`):
  - The v1 UI, moved into `src/app` (shell), `src/data` (API / sync) and 24 `src/features/<area>` folders.
  - React Query is installed and provided. Screens still use the v1 props flow until each module is refactored.
- **Shared** (`packages/shared`): types, billing / GST / folio / invoice numbering / payments / undo-checkout /
  finance / daily collection / POS billing, ID validation, dates, print templates. The browser and the server use the
  same copy.
- **Safety**:
  - Sandbox mode is on unless `DIRECTSTAY_MODE=production`: test databases only, no real e-mail, no outbound HTTP.
  - Async route errors no longer crash the server.
- **CI**:
  - Type check (fails on new errors only), route manifest, unit tests and v1 regression tests.
  - Build, then UI smoke over every sidebar entry and public page.

Nothing was deployed. Nothing was written to any database. v1 (`direct_stay_vps`) was not modified.

## Read next

| Doc | What it tells you |
|---|---|
| `MIGRATION_PROGRESS.md` | Batches, and per-module status, old/new files, API module, tests, parity, notes |
| `MODULE_INVENTORY.md` | Every menu entry, report, screen/dialog, API route and print format (generated) |
| `FEATURE_PARITY_REPORT.md` | How parity was proven; where each of the 18 fixes lives; deliberate differences |
| `OLD_TO_NEW_FILE_MAPPING.md` | Every v1 file → its v2 location (or why not migrated); server.ts → route modules |
| `REGRESSION_TEST_RESULTS.md` | Numbers from every test run |
| `MANUAL_TESTING_GUIDE.md` | How to run v2 on your PC against `hotel_local` and click through every module |
| `ARCHITECTURE.md` | Target design and rules |

## Commands

```bash
npm ci
npm run dev                  # whole app (API + Vite) on PORT from .env
npm run typecheck            # no new type errors (baseline: scripts/typecheck-baseline.json)
npm test                     # route manifest + unit tests + v1 regression tests (no DB)
npm run build && npm start   # production-style build, still in sandbox mode
npm run test:smoke -- http://localhost:3000 smoke.json
npm run verify:migration -- ../direct_stay_vps
```

## Open items (in priority order)

1. **v1 production crash.** `POST /api/ai/analysis` with an empty body crashes the live v1 server. No login is
   needed. Fixed in v2 only. Port the fix to v1: add a guard in that route, plus the wrapper from
   `apps/api/src/legacy/asyncErrors.ts`.
2. **Run DB tests and the manual checklist on `hotel_local`** (`MANUAL_TESTING_GUIDE.md` §2–3). The container used
   for the migration has no MongoDB.
3. **Per-module refactor** (`MIGRATION_PROGRESS.md` §3), in this order: Front Desk → POS → Billing & Payments →
   Finance & Reports → other operations → panels. For each module:
   - add `service` + `repository` files;
   - add React Query hooks in `apps/web/src/data/queries`;
   - split the big screens into one file per tab;
   - unify duplicate screens;
   - re-run `npm test` and the UI smoke.
4. **Per-collection storage** instead of the single `FULL_PMS_BACKUP` document: snapshot → copy → verify, on a test DB
   first.
5. **App.tsx render performance.** Tenant arrays are rebuilt on every render, so the Hub's heavy effect re-runs.
   Fix it during the data-layer refactor.
6. **Clean up v1 tests.**
   - Fix or retire the 9 tests that already fail in v1 (`tests/legacy-known-failures.json`).
   - `tests/legacy/verify-ota-complete.mjs` contains test login passwords. Rotate them if they are real accounts.
7. **Before any production cut-over:**
   - run a fresh backup;
   - deploy side by side on a different port;
   - switch Apache only after the manual checklist passes;
   - keep v1 ready to switch back.
   This needs the owner's go-ahead.

## Notes for whoever continues

- **Do not edit moved code and refactor in the same commit.** "Move" commits must stay verifiable with
  `verify-identical.mjs` and the route check.
- **`scripts/migrate-from-v1/*` and `scripts/split-legacy-server/split.cjs` were one-time scripts.** They are kept to
  document the migration. Do not run them again on the current tree: the split script refuses if the output files
  exist.
- **Module state changes go through the setters in `legacy/core.ts`** (`setMemStateDoc` …). Never assign the imported
  variables.
- **New helpers for route modules:** add them to `legacyRouteCtx` in `legacy/server.ts`, or better, move them into the
  module's service.
- **Secrets:** never commit `.env`. v1's `scripts/deploy-to-vps.py` holds a plaintext password and was deliberately
  not migrated.
