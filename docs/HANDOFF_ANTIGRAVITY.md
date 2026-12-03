# Handoff: remaining restructuring work (Claude → Antigravity)

Read `AGENTS.md` first. All its rules still apply (no v1, VPS or production-DB changes; no real payments, e-mails or OTA
calls; no deploy; `STATE_STORAGE=document`; mechanical splits only; no new type/lint errors; never raise a baseline).

## Ownership change

Claude's folders now belong to Antigravity as well: `apps/api/**`, `packages/shared/**`, `apps/web/src/app/**`,
`apps/web/src/data/**`, `apps/web/src/shared/**`, CI, docs, and every web module not owned by Codex. Codex keeps
`features/front-desk/**` and `features/billing/**`.

## Done and pushed to `main`

- Batches 1–4: monorepo, API split into `apps/api/src/modules/*`, CI (typecheck / lint / tests / build / UI smoke /
  DB tests), API platform (validation, pagination, OpenAPI, health, shutdown).
- Batch 5: per-entity collection storage + migrations 001–010 in `apps/api/src/db` and `apps/api/src/migrations`.
  Finished but **switched off**. Leave it alone.
- Lazy loading: `apps/web/src/shared/lib/lazyScreen.tsx` (`lazyScreen`, `lazyNamed`, `preloadScreens`). App.tsx (31
  screens) and IntegratedAdminPmsHub.tsx (17 modules) load on demand. The first-load JS went from 5.67 MB to 669 KB.
  After the admin panel opens, the other modules download in the background.
- One `normalizeCategory` in `apps/web/src/shared/lib/roomCategory.ts` (rooms, housekeeping and dashboard use it).

## First: check CI on `main`

Check the GitHub Actions run of the latest `main` commit. The last 3 commits have not been seen green yet:

- `cc36e0b`: the new `db-tests` matrix job `storage: collections` and `npm run test:migration`.
- `15195ca`: AGENTS.md only.
- Lazy-loading commit: UI smoke test. Screens now show "Loading…" for a moment. If a smoke step fails only because
  the screen was still loading, wait for the content in `tests/e2e/ui-smoke.ts` (for example, wait until no
  `[role=status]` loader is visible). Do not remove any checks.

Fix real failures in the code, never by skipping a test.

## Remaining tasks, in order

1. **Backend splits** (scope item 4). Split mechanically into `<name>.routes.ts` (paths + middleware only),
   `<name>.controller.ts` (req/res), `<name>.service.ts` (logic, unchanged), `<name>.repository.ts` (state / DB
   access). Biggest files, in order:
   - `apps/api/src/modules/stays/stays.service.ts` (3962 lines)
   - `apps/api/src/legacy/server.ts` (3542)
   - `ota.routes` (2686)
   - `state.routes` (1533)
   - `payments.service` (1279)
   - `email.service` (1205)
   - `finance.routes` (1149)
   - `billing.service` (1148)

   `npm test` prints `API routes: 143 (manifest 143)`, and that count must stay 143. Same paths, same responses.
2. **Frontend splits** (scope items 3 and 5) for the files not owned by Codex. Use the folder layout from AGENTS.md
   and keep the old file paths re-exported. Biggest files:
   - `app/IntegratedAdminPmsHub.tsx` (7937 lines)
   - `app/App.tsx` (5763)
   - `features/public-site/FrontWebsitePrototype` (5326)
   - `FrontWebsite` (3939)
   - `rooms/RoomManagementView` (3729)
   - `ota/OtaManagerModule` (2664)
   - `housekeeping/HousekeepingModule` (2487)
   - `HousekeepingView` (2479)
   - `inventory/InventoryView` (2328)
   - `HotelOwnerView` (2190)
   - `GuestUserListView` (2049)

   Keep modals and drawers eagerly imported in the Hub, as they are now.
3. **Billing / GST / payment / finance helpers** (scope item 7). Move duplicated pure calculations into
   `packages/shared/src/billing` without changing any result. Add a unit test per moved function that compares old
   and new output on sample inputs. Known duplicate: `normalizeCategory` still has its own copy in
   `features/front-desk/TodayBookingsView.tsx` (Codex's folder; ask Codex or do it after merging).
4. **Server state / pagination** (scope item 8). TanStack Query is already set up (`apps/web/src/data/queryClient.ts`,
   provider in `main.tsx`). Use it for read-only lists where safe. The API already supports `?page=&limit=` on the
   list routes added in Batch 4. Do not change how the app writes state.
5. **Merge** `codex/split-front-desk-billing` and `antigravity/split-pos-finance-reports` into `main`, each only after
   its CI is green. Then run all checks again.

## Checks before every commit

```bash
npm ci
npm run typecheck   # "No new type errors" (baseline 92)
npm run lint        # "No new lint problems", "No new import cycles"
npm test            # API routes 143, unit tests pass, legacy 26 pass / 11 skipped (need DB → CI)
npm run build
```

UI smoke test, run locally without MongoDB:

```bash
PORT=3000 node apps/api/dist/server.cjs --prod &
npx tsx tests/e2e/ui-smoke.ts http://localhost:3000 ui-smoke.json
node tests/e2e/compare-smoke.mjs tests/e2e/ui-smoke-baseline.v1.json ui-smoke.json --ci
```

## Owner decisions still open (do not decide them in code)

F-1, F-2, F-3 and S-1 in `docs/FEATURE_PARITY_REPORT.md`. Known security issues in the live v1 are in that file and in
`docs/SECURITY_ARCHITECTURE.md`:
they are reported only and were not fixed in v1.
