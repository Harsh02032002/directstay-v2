# Handover — DirectStay v2

_Last updated: 2026-12-03, after Batch 4 (API platform)._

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
- **Platform layer** (`apps/api/src/platform`, `middleware/*.middleware.ts`), installed first in the running server,
  so every v1 route gets it too: request ids, JSON logs with redaction, latency / DB metrics, slow API and slow query
  logs, rate limits, timeouts, security headers + CORS allowlist, NoSQL-injection guard, gzip, JSON errors,
  `/api/health/live` + `/api/ready`, graceful shutdown that waits for pending state writes, PM2 config.
- **v2 conventions** (`/api/v2`): `{ success, data, pagination }`, zod validation, `Idempotency-Key`, OpenAPI at
  `/api/v2/openapi.json`, docs generated into `docs/API_DOCUMENTATION.md`. Reference module: `/api/v2/guests`.
- **Safety**:
  - Sandbox mode is on unless `DIRECTSTAY_MODE=production`: test databases only, no real e-mail, no outbound HTTP.
  - Async route errors no longer crash the server.
  - A session can no longer switch itself to another hotel (v1 hole); staff without a hotel cannot log in.
- **CI**:
  - Job `check`: type check, ESLint + import cycles + API-docs freshness (all fail on new problems only), route
    manifest, unit tests, v1 regression tests, build, UI smoke over every sidebar entry and public page.
  - Job `db-tests`: throw-away MongoDB replica set, seeded test data, two servers; all 37 v1 DB / server tests,
    security and integration tests, and a SIGTERM graceful-shutdown check.

Nothing was deployed. Nothing was written to any database. v1 (`direct_stay_vps`) was not modified.

## Read next

| Doc | What it tells you |
|---|---|
| `MIGRATION_PROGRESS.md` | Batches, and per-module status, old/new files, API module, tests, parity, notes |
| `MODULE_INVENTORY.md` | Every menu entry, report, screen/dialog, API route and print format (generated) |
| `FEATURE_PARITY_REPORT.md` | How parity was proven; where each of the 18 fixes lives; deliberate differences |
| `OLD_TO_NEW_FILE_MAPPING.md` | Every v1 file → its v2 location (or why not migrated); server.ts → route modules |
| `REGRESSION_TEST_RESULTS.md` | Numbers from every test run |
| `API_DOCUMENTATION.md` | Generated: v2 conventions, error codes, endpoints; all v1 routes |
| `PAGINATION_STRATEGY.md` | Page sizes, offset vs cursor, what is not paged, search / sort rules |
| `SECURITY_ARCHITECTURE.md` | Every control, its status and its test |
| `DEPLOYMENT_GUIDE.md` | PM2, Apache (SSE), env, health checks, cut-over (not executed) |
| `MANUAL_TESTING_GUIDE.md` | How to run v2 on your PC against `hotel_local` and click through every module |
| `ARCHITECTURE.md` | Target design and rules |

## Commands

```bash
npm ci
npm run dev                  # whole app (API + Vite) on PORT from .env
npm run typecheck            # no new type errors (baseline: scripts/typecheck-baseline.json)
npm run lint                 # no new lint problems / import cycles; API docs up to date
npm test                     # route manifest + unit tests + v1 regression tests (no DB)
npm run docs:api             # regenerate docs/API_DOCUMENTATION.md after changing a v2 route
npm run build && npm start   # production-style build, still in sandbox mode
npm run test:smoke -- http://localhost:3000 smoke.json
npm run verify:migration -- ../direct_stay_vps
```

## Open items (in priority order)

1. **Batch 5 — per-collection storage** (next): collections + indexes, migrations 001–008 (test DB only, never at
   startup), tenant repositories, hotel-scoped state store behind `STATE_STORAGE`; CI in both modes.
2. **Owner decisions** (FEATURE_PARITY_REPORT.md "Findings"): F-1 legacy invoice prefix, F-2 signatory line,
   F-3 booking-advance fallback, S-1 password hashing.
3. **v1 production** still has: the `/api/ai/analysis` crash (no login needed), the session re-binding hole, CORS
   reflecting any origin. v1 is not modified by this project; port the fixes only on the owner's instruction.
4. **Before any production cut-over**: fresh backup, side-by-side deploy on another port (DEPLOYMENT_GUIDE.md §7),
   manual checklist, owner's go-ahead. Keep v1 ready to switch back.
5. `tests/legacy/verify-ota-complete.mjs` contains test login passwords: rotate them if they are real accounts.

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
- **A new v2 route** = `x.schema.ts` (zod) + `defineRoute(...)` in `x.routes.ts` (validation and OpenAPI come from the
  same schema) + service + repository (always filtered by `req.auth.hotelId`) + tests; mount it in
  `legacy/v2Bridge.ts` and `app.ts`; run `npm run docs:api`. Copy `modules/guests`.
- **Logging:** use `logger` from `utils/logger.ts` (never `console.log` in new code); call `addContextRefs({ bookingId })`
  so the request's log lines carry the business ids.
- **Secrets:** never commit `.env`. v1's `scripts/deploy-to-vps.py` holds a plaintext password and was deliberately
  not migrated.
