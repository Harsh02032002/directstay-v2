# Handoff — MySQL Phase 2, next tasks (Antigravity + Codex)

Repo: `Harsh02032002/directstay-v2` (private). Start from branch **`feature/mysql-phase2`** (steps 1–6 combined, CI
green on all 4 jobs, commit `890d8f4` or later). Read first: `docs/MYSQL_MIGRATION.md`,
`docs/MYSQL_PHASE2_REPORT.md` (steps 1–3), `docs/MYSQL_PHASE2_LOCK_BENCH_REPORT.md` (steps 4–6).

## Hard rules (from the owner — never break)

- Do **not** touch v1 (`direct_stay_vps`), the live VPS, the production MongoDB or any production MySQL.
- Do **not** deploy, merge to `main` / `feature/mysql-phase2` or open a PR without the owner's approval. Work only on
  your own branch (names below).
- No real payments, emails, SMS/WhatsApp or OTA calls. Only throw-away local/CI databases (names containing test / ci
  / bench / local).
- Never commit secrets. Never skip, delete, disable or weaken a test to get green. Report failures honestly.
- Do not change the frontend design, features, business logic or API responses (web + mobile must keep working). If
  a change would need an API/contract change, stop and report instead.
- Keep `STATE_DIFF_VERIFY=1` in CI. All 4 CI jobs must be green after every commit (`check`, `db-tests (document)`,
  `db-tests (collections)`, `db-tests (mysql)`).

---

## Task A — Antigravity (branch `antigravity/mysql-mirrors-off`)

Goal: stop the duplicate mirror writes in MySQL mode (Phase 2 step 5). Today every save also copies changed
records into mirror tables (`syncAllDomainCollections` / `syncCollectionDocs` in `apps/api/src/legacy/core.ts` →
`doc_bookings`, `doc_invoices`, `doc_rooms` …). That costs ~19 ms per check-in.

1. These readers still use the mirror tables in MySQL mode — move each one to the authoritative data (the state
   object, or your SQL read repositories `apps/api/src/db/mysql/mysqlReadRepositories.ts`) **only when
   `stateStorageMode() === 'mysql'`**, same response shape and order:
   - `apps/api/src/modules/tenant/tenant.routes.ts` (rooms, bookings, invoices, expenses, staff)
   - `apps/api/src/modules/hotels/hotels.routes.ts`, `superadmin/superadmin.routes.ts`, `invoices/invoices.routes.ts`
     (hotels, packages)
   - `apps/api/src/legacy/serverNotifications.ts` (notifications)
   - `apps/api/src/legacy/server.ts` (~line 259, invoices)
   - `grep` again for any other `collection("<mirror name>")` read (names in `DATA_KEY_TO_COLLECTION`, core.ts) and
     for the users mirror written by `syncAllDomainCollections`.
   Add parity tests: same response from the old (mirror) path and the new path on the seeded data.
2. Then skip the mirror copy in MySQL mode only (`document` / `collections` modes unchanged).
   `audit_logs` and any table that is the **only** copy of its data (not a mirror of a state key) must keep being
   written — check before skipping.
3. `tests/legacy/test-phase7…` asserts the check-in appears in the `checkins` mirror. Do not delete that assertion:
   in MySQL mode make it check the authoritative table (`pms_checkins` via the test helper), and say so in the report.
4. Re-run the benchmark (`scripts/bench/mysql-bench.ts`, 50 hotels × 300, see the report §7) before/after and add the
   numbers.
5. Report: `docs/MYSQL_PHASE2_MIRRORS_REPORT.md` (what moved, parity results, test results, benchmark).

Optional, **design only, no code**: a short plan for per-hotel state + per-hotel write lock
(`docs/MYSQL_PER_HOTEL_STATE_PLAN.md`) — what must change, risks, how to test. Why it is not safe today:
`docs/MYSQL_PHASE2_LOCK_BENCH_REPORT.md` §3.

---

## Task B — Codex (branch `codex/mysql-regression-and-migration-speed`)

Goal: prove nothing broke for users on the combined branch, and make the one-time data copy faster.

1. **Full regression on MySQL** (local, throw-away DB):
   - UI smoke (`tests/e2e/ui-smoke.ts`, real browser) with the API on MySQL — Phase 1 result was 92 screens, 0 with
     errors. Compare and list any new error.
   - Check the endpoints the web app and the mobile app call (login, dashboard, bookings list, check-in, payment,
     checkout, invoice, POS order, finance hub, reports, guests, audit logs): same status code and response shape on
     MySQL as in `document` mode for the same seeded data. Write it as a repeatable script under `tests/`; if no
     MongoDB is available locally, make it run in CI (the db-tests jobs start MongoDB) instead of skipping.
2. **Migration / first-write speed.** Writing 45,000 records into an empty database went from 5.9 s to 32.5 s after
   the typed generated columns (`docs/MYSQL_PHASE2_LOCK_BENCH_REPORT.md` §8; `seedStoreMs` in
   `scripts/bench/mysql-bench.ts`). Make the copy faster **without changing the final schema or data**: e.g. larger
   multi-row INSERT batches, fewer transactions, or creating secondary indexes after the bulk load (only for the
   migration into an empty database). `npm run migrate:mysql` must still verify every record (0 problems) and
   `docs/mysql/schema.sql` must stay identical (`SHOW CREATE TABLE` after migration = fresh install). Report the
   before/after times.
3. Report: `docs/MYSQL_REGRESSION_AND_MIGRATION_SPEED_REPORT.md`.

Do not edit the files Task A changes (the routes listed above, `core.ts` mirror sync) to avoid conflicts.

---

## How to test locally

```
# MySQL 8.4 (or 8.0) on 127.0.0.1, throw-away databases only
mysql -e "CREATE DATABASE directstay_ci_mysql_test; CREATE DATABASE directstay_unit_test"
export MYSQL_TEST_URL="mysql://<user>:<pw>@127.0.0.1:3306/directstay_ci_mysql_test?allowPublicKeyRetrieval=true"
npx tsx tests/fixtures/seed-test-mysql.ts                 # empty DB → seeded
npm run build:legacy -w @directstay/api                   # the server bundle is apps/api/dist/server.cjs
export STATE_DIFF_VERIFY=1 RATE_LIMIT_AUTH_PER_15MIN=5000 RATE_LIMIT_API_PER_MIN=100000 RATE_LIMIT_PUBLIC_PER_MIN=100000
STATE_STORAGE=mysql MYSQL_URL=$MYSQL_TEST_URL MONGODB_URI= PORT=3000 node apps/api/dist/server.cjs --prod &
STATE_STORAGE=mysql MYSQL_URL=$MYSQL_TEST_URL MONGODB_URI= PORT=3031 node apps/api/dist/server.cjs --prod &
TEST_STORAGE=mysql node tests/run-legacy.mjs --db --server        # 37/37
TEST_STORAGE=mysql npm run test:integration                         # 8/8
MYSQL_TEST_URL=mysql://…/directstay_unit_test?allowPublicKeyRetrieval=true npm run test:mysql   # 8/8 + new
npm run typecheck && npm run lint && npm run test --workspaces && npm run build   # no new errors
```

## Done means

- Committed on your branch, pushed, all 4 CI jobs green, report written with real numbers.
- No deploy, no merge, no production access. The owner reviews and decides.
