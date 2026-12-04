# MySQL migration — testing report

Date: 2026-12-04 · Branch: `feature/mysql-migration` (includes `main` up to `d12176e`) · Not deployed.

## 1. Summary

The storage layer of DirectStay v2 runs on **MySQL (InnoDB, mysql2 pool)** with `STATE_STORAGE=mysql`.
Frontend, routes, business logic and API contracts are unchanged. FULL_PMS_BACKUP is no longer stored. Every
existing DB regression suite, the security/integration tests and the UI smoke test pass on MySQL with two API
servers sharing one database.

| Check | Result on MySQL |
| --- | --- |
| v1 regression suites that need a database / running API (`run-legacy.mjs --db --server`, servers on 3000 + 3031) | **37 / 37 PASS** |
| Security + integration tests (`npm run test:integration`, `TEST_STORAGE=mysql`) | **8 / 8 PASS**, 0 skipped |
| MySQL storage tests (`npm run test:mysql`: adapter, unique keys, 40 concurrent counter upserts, state tables, tenant FK, write size, conflict refusal, Mongo→MySQL copy + verify) | **5 / 5 PASS** |
| Unit tests (`npm run test --workspaces`) | shared 12/12, api 55/55 PASS |
| UI smoke (`tests/e2e/ui-smoke.ts`, real browser, server on MySQL) | 92 screens, **0 with errors** (3 sidebar labels not clickable by the script — same in v1) |
| Graceful shutdown (SIGTERM) | exits cleanly, pool closed |
| Empty / unmigrated MySQL database | server refuses to start (exit 1, clear message) |
| Migration command on a non-test database name | refused |
| Typecheck / lint / import cycles / API docs | no new errors, no new problems, no new cycles, docs up to date |
| Build (`npm run build`) | OK |

Local runs used MySQL 8.0.46 (the only server available in the sandbox). CI job **`db-tests (mysql)`** runs the same
checks on **MySQL 8.4 LTS** and, in addition, copies a seeded **real MongoDB 7** database with `npm run migrate:mysql`,
re-verifies it, and checks that a second copy into the same database is refused.

## 2. Database produced (CI test data after all suites)

- 91 InnoDB tables: 55 entity tables (`pms_*`), 33 side-collection tables (`doc_*`), `tenants`, `pms_state_meta`,
  `pms_state_kv`
- 55 foreign keys (every entity table → `tenants.hotel_id`), 350 indexes
- No `FULL_PMS_BACKUP` row or table exists

## 3. Data accuracy

The migration command compares, after copying:

- every top-level state key and every record (`JSON` of source vs. MySQL, exact key order and number formats; dates
  and binary values preserved),
- per-hotel record counts,
- every document of every side collection, and their indexes (unique and TTL indexes are recreated).

The database is only marked as migrated when nothing differs; otherwise the server refuses to start on it.
Tested with an in-memory MongoDB source in `mysqlStorage.test.ts` and with a real MongoDB 7 in CI.

## 4. Errors found and fixed

1. **Two servers, stale memory**: a server whose in-memory state was older than the database had its writes
   refused (409) or its background save dropped. Fixed: before every locked write the server reads the revision row
   and reloads when another process wrote a newer revision (same mechanism `main` added for collections mode;
   `MySqlStateStore.syncIfBehind`).
2. **Test helper**: direct database writes from the test suites kept the same revision, so running servers did not
   reload them. Fixed: an outside write counts as a new revision.
3. **State key order** changed after a reload (`_stateRevision` position). Fixed: key order is stored with the state.
4. `test-phase6-finance-and-tariff` used fixed dates and failed from 2026-12-04 in every storage mode; fixed on `main`
   (dates relative to today) and merged.
5. Startup / status messages said "MongoDB Atlas" in MySQL mode. Fixed.
6. Test DB name parsing did not understand `mysql://` URLs. Fixed.

## 5. Not done yet — Phase 2 (honest list)

1. **Global in-memory state and global write lock remain.** The server still keeps the full state object in memory
   and serialises writes with one lock (needed because routes read/modify that object). Per-hotel locking and
   removing the in-memory state means rewriting each module's queries to read MySQL directly — module by module.
2. **Relational columns**: records are stored as JSON rows with indexed lookup columns (`hotel_id`, `record_id`,
   status/date fields). Booking → payment → invoice foreign keys and typed `DECIMAL` money columns are not added yet.
3. **Mirror collections** (`bookings`, `invoices`, … `doc_*` tables) are still written next to the entity tables, as
   in v1 (some read paths use them).
4. Audit-log queries filter by hotel in SQL, the rest of the filter in Node.js.
5. A real **performance benchmark on production-size data** has not been run (needs the staging rehearsal in
   `docs/MYSQL_MIGRATION.md` §3). Write size per save is already much smaller (only changed rows).
6. The `mongodb` package stays: the migration command reads MongoDB, and `document` / `collections` modes still work.

## 6. How to reproduce

```
# MySQL test database (local, throw-away)
mysql -e "CREATE DATABASE directstay_ci_mysql_test; CREATE DATABASE directstay_unit_test"
MYSQL_TEST_URL=mysql://root@127.0.0.1:3306/directstay_ci_mysql_test npx tsx tests/fixtures/seed-test-mysql.ts
npm run build
STATE_STORAGE=mysql MYSQL_URL=$MYSQL_TEST_URL PORT=3000 node apps/api/dist/server.cjs --prod &
STATE_STORAGE=mysql MYSQL_URL=$MYSQL_TEST_URL PORT=3031 node apps/api/dist/server.cjs --prod &
TEST_STORAGE=mysql MYSQL_TEST_URL=$MYSQL_TEST_URL node tests/run-legacy.mjs --db --server
TEST_STORAGE=mysql MYSQL_TEST_URL=$MYSQL_TEST_URL npm run test:integration
MYSQL_TEST_URL=mysql://root@127.0.0.1:3306/directstay_unit_test npm run test:mysql
```
