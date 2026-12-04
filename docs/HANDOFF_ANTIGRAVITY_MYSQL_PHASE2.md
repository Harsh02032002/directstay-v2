# Handoff to Antigravity — MySQL Phase 2

Repo: `Harsh02032002/directstay-v2` (private). Start from branch **`feature/mysql-migration`** (Phase 1, CI green on
all 4 jobs, commit `ede0ee2`). Work on a new branch **`antigravity/mysql-phase2`**. Read first:
`docs/MYSQL_MIGRATION.md` (design + runbook) and `docs/MYSQL_MIGRATION_REPORT.md` (results + Phase 2 list).

## Hard rules (from the owner — never break)

- Do **not** touch v1 (`direct_stay_vps`), the live VPS, the production MongoDB or any production MySQL.
- Do **not** deploy, merge to `main` or open a PR without the owner's approval.
- No real payments, emails or OTA calls. Only throw-away test databases (names containing test / ci / local / dev …).
- Never commit secrets. Never skip, disable or weaken a test to get green. Report failures honestly.
- Do not change the frontend design, features, business logic or API responses (web + mobile must keep working).
- Small commits; after each step all 4 CI jobs must stay green (`check`, `db-tests (document)`,
  `db-tests (collections)`, `db-tests (mysql)`).

## Where Phase 1 left things

- `STATE_STORAGE=mysql` → `apps/api/src/legacy/core.ts` `connectMySqlDatabase()`.
- State: 55 entity tables `pms_<entity>` (row = one record as JSON in `data`, `hotel_id` FK → `tenants`, indexed
  lookup columns `f_<field>` from the entity definitions in `apps/api/src/db/stateCodec.ts`), `pms_state_meta`
  (revision), `pms_state_kv`. Code: `apps/api/src/db/mysql/schema.ts`, `mysqlStateStore.ts`.
- Side collections (audit_logs, counters, idempotency_keys, ledgers, mirrors …): `doc_<name>` tables via the
  MongoDB-compatible adapter `apps/api/src/db/mysql/docCollection.ts` + `mongoQuery.ts`.
- Migration command: `npm run migrate:mysql` (`apps/api/src/db/mysql/cli.ts`, `migrateFromMongo.ts`).
- The server still keeps the **whole state in memory** (`memStateDoc`) and serialises every write with **one global
  lock** (`withStateWriteLock` in `core.ts`, which calls `syncCollectionMemStateBeforeWrite` → `syncIfBehind`).
  Writes go through `commitAuthoritativeStateMutation` (`apps/api/src/db/statePersistence.ts`) → one InnoDB
  transaction with a revision check.

## Phase 2 tasks (in this order, one PR-sized step each)

1. **Typed columns + indexes (no write-path change).** On the main entity tables add STORED generated columns from
   `data` with real types: dates as `DATE`/`DATETIME`, money as `DECIMAL(12,2)`, status/ids as `VARCHAR`
   (bookings, checkins, invoices, payments/ledger, pos_orders, expenses at least). Add the indexes the list/report
   queries need (e.g. `(hotel_id, check_in_date)`, `(hotel_id, invoice_date)`, `(hotel_id, status)`). Keep
   `docs/mysql/schema.sql` regenerated. Existing databases must upgrade in place (`ensureStateSchema`, idempotent
   `ALTER TABLE … ADD COLUMN` guarded by information_schema).
2. **Relational integrity check, then FKs.** Write a read-only check (SQL + CLI subcommand, e.g.
   `npm run migrate:mysql -- check-relations`) that lists orphans: invoice → booking/checkin, payment → booking,
   pos_order → booking, checkin → booking. Run it on the CI seed and report counts. Add real FOREIGN KEYs only where
   the data is clean **and** the save order guarantees parents first; otherwise keep the check + report and explain
   why (v1 data may legally keep invoices of deleted bookings — do not delete or change data to satisfy an FK).
3. **SQL read paths with pagination (read-only endpoints first).** For list/report endpoints (bookings, guests,
   invoices, payments, audit logs, finance/report ranges) add repository functions that query MySQL directly with
   `WHERE hotel_id = ?`, typed-column filters and `LIMIT/OFFSET` or keyset pagination, used only when
   `stateStorageMode() === 'mysql'`. Add parity tests: same response as the in-memory path on the seeded data.
   Move audit-log filters (action, user, date range) fully into SQL.
4. **Per-hotel state and per-hotel write lock.** Replace the single in-memory state + global lock with a per-hotel
   cache (records with `hotel_id = X` + platform rows with `hotel_id IS NULL`), loaded lazily, a per-hotel revision
   (new table, e.g. `hotel_revisions`) and a per-hotel lock, so two hotels never wait for each other. Platform-wide
   keys (packages, systemWebsite, superadmin settings) keep a global revision. SuperAdmin endpoints that need all
   hotels must still work. `/api/db/sync` and the web app's live sync must keep their exact contract. **If a step
   needs an API or frontend contract change, stop and report instead of changing it.**
5. **Stop the duplicate mirror writes in MySQL mode** (`syncAllDomainCollections` / `syncCollectionDocs` into
   `doc_bookings`, `doc_invoices` …) once `grep` shows no read path in MySQL mode uses them; keep them in the
   MongoDB modes.
6. **Benchmark (local only).** Script that generates a large test dataset (e.g. 50 hotels × 5,000 bookings with
   invoices/payments) in a throw-away DB and measures p50/p95 for login, booking list, check-in, payment, checkout,
   finance hub — document mode vs MySQL before/after steps 3–4. Put numbers in the report. The staging rehearsal on a
   production copy is for the owner (do not run it).

## How to test locally

```
# MySQL 8.4 (or 8.0) on 127.0.0.1, throw-away databases only
mysql -e "CREATE DATABASE directstay_ci_mysql_test; CREATE DATABASE directstay_unit_test"
export MYSQL_TEST_URL="mysql://<user>:<pw>@127.0.0.1:3306/directstay_ci_mysql_test?allowPublicKeyRetrieval=true"
MYSQL_TEST_URL=$MYSQL_TEST_URL npx tsx tests/fixtures/seed-test-mysql.ts      # empty DB → seeded
npm run build:legacy -w @directstay/api        # the server bundle is dist/server.cjs (plain `build` of the api is not it)
STATE_STORAGE=mysql MYSQL_URL=$MYSQL_TEST_URL MONGODB_URI= PORT=3000 node apps/api/dist/server.cjs --prod &
STATE_STORAGE=mysql MYSQL_URL=$MYSQL_TEST_URL MONGODB_URI= PORT=3031 node apps/api/dist/server.cjs --prod &
TEST_STORAGE=mysql node tests/run-legacy.mjs --db --server     # must stay 37/37
TEST_STORAGE=mysql npm run test:integration                      # 8/8
MYSQL_TEST_URL=mysql://…/directstay_unit_test?allowPublicKeyRetrieval=true npm run test:mysql   # 5/5 + your new tests
npm run typecheck && npm run lint && npm test && npm run build   # no new errors
```

Gotchas: rate limits must be raised for the legacy suites (see the CI job env); the two servers share one DB, so
every write path must re-check the stored revision; MySQL 8.4 logins need `?allowPublicKeyRetrieval=true` (local)
or TLS (`?ssl=…`); tables use `utf8mb4_0900_bin` (case-sensitive ids).

## Done means

- Steps 1–6 committed on `antigravity/mysql-phase2`, pushed, all 4 CI jobs green.
- `docs/MYSQL_PHASE2_REPORT.md`: what changed per step, test results, orphan counts, benchmark table, anything not
  done and why. Update `docs/MYSQL_MIGRATION.md` if the runbook changes.
- No deploy, no merge, no production access. The owner reviews and decides.
