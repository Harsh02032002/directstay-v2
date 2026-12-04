# DirectStay PMS v2 — MySQL Phase 2 Report (Steps 1–3)

- **Branch:** `antigravity/mysql-phase2` (branched from `origin/feature/mysql-migration` at `e3417e6`)
- **Scope Executed:** Steps 1–3 of [HANDOFF_ANTIGRAVITY_MYSQL_PHASE2.md](./HANDOFF_ANTIGRAVITY_MYSQL_PHASE2.md)
- **Safety Boundaries Preserved:** No changes to v1 (`direct_stay_vps`), live VPS, production MongoDB, production MySQL, `main`, frontend UI, business logic, API contracts (`143` documented API routes unchanged), or `core.ts` / `mysqlStateStore.ts` mirror-write / write-lock paths owned by Steps 4–6.

---

## 1. Changes Per Step (Commits)

| Step | Commit | Summary & Files Changed |
| --- | --- | --- |
| Prep | `3ab76da` | `chore: drop accidental C: scratch path so Windows git can checkout branch` — removed an unintended literal `C:\...` tracked file (`calm_email_preview.html`) so Windows `git checkout` works cleanly. |
| **Step 1** | `9904a66` | **Typed `STORED` generated columns, query indexes & idempotent upgrade**<br>- Added [apps/api/src/db/mysql/typedColumns.ts](../apps/api/src/db/mysql/typedColumns.ts): strict-mode-safe `STORED` generated column builders (Gregorian leap-year/calendar validation for `DATE` / `DATETIME(3)`, guarded `DECIMAL(12,2)`, `TINYINT(1)`, `VARCHAR`), `DOC_TABLE_TYPED_EXTENSIONS` (`payment_ledger`, `audit_logs`, `custom_guests`), and 2-query `upgradeTypedTablesInPlace`.<br>- Updated [apps/api/src/db/mysql/schema.ts](../apps/api/src/db/mysql/schema.ts): `PMS_TABLE_TYPED_EXTENSIONS` (`17` `pms_*` tables, `118` typed columns, `38` indexes) + `DOC_TABLE_TYPED_EXTENSIONS` (`3` `doc_*` tables, `24` typed columns, `10` indexes), upgraded in place inside `ensureStateSchema` via `information_schema` guards.<br>- Updated [apps/api/src/db/mysql/docCollection.ts](../apps/api/src/db/mysql/docCollection.ts) (`ensureTable`) and regenerated [docs/mysql/schema.sql](./mysql/schema.sql).<br>- Added test #6 in [apps/api/src/db/mysql/mysqlStorage.test.ts](../apps/api/src/db/mysql/mysqlStorage.test.ts). |
| **Step 2** | `0ed9db1` | **Read-only relational orphan check & FK policy**<br>- Added [apps/api/src/db/mysql/checkRelations.ts](../apps/api/src/db/mysql/checkRelations.ts) exporting `checkMySqlRelations(pool)` (`RelationsAuditReport`).<br>- Added `check-relations` CLI command (`npm run migrate:mysql -- check-relations --mysql ... [--report ...]`) in [apps/api/src/db/mysql/cli.ts](../apps/api/src/db/mysql/cli.ts).<br>- Added `check-relations` verification step to [.github/workflows/ci.yml](../.github/workflows/ci.yml) (`db-tests-mysql` job).<br>- Added test #7 in [apps/api/src/db/mysql/mysqlStorage.test.ts](../apps/api/src/db/mysql/mysqlStorage.test.ts). |
| **Step 3** | `9a9e6b3` | **Direct SQL reads, SQL pagination & finance/audit query pushdown**<br>- Added [apps/api/src/db/mysql/mysqlReadRepositories.ts](../apps/api/src/db/mysql/mysqlReadRepositories.ts) exporting `mysqlPoolFromDb`, `queryBookingsPageSql`, `queryAuditLogsSql`, `queryGuestsPageSql`, `listCustomGuestsSql`, `queryInvoicesSql`, `queryPaymentLedgerSql`, `queryModuleCollectionSql`, `queryExpensesRangeSql`, and `loadHotelFinanceDataSql` (all tenant-isolated with `WHERE hotel_id = ?`, using typed generated columns and `LIMIT/OFFSET` pagination where applicable).<br>- Added `readonly isMySqlDocDb = true` on `MySqlDocDb` in [apps/api/src/db/mysql/docCollection.ts](../apps/api/src/db/mysql/docCollection.ts) and `awaitPendingStateFlush()` in [apps/api/src/db/statePersistence.ts](../apps/api/src/db/statePersistence.ts) so SQL reads await any queued background flush before querying.<br>- Wired MySQL-only SQL read paths (preserving MongoDB/in-memory paths untouched) in:<br>  - [apps/api/src/modules/bookings/bookings.routes.ts](../apps/api/src/modules/bookings/bookings.routes.ts) (`GET /api/bookings`)<br>  - [apps/api/src/modules/pms-modules/pmsModules.routes.ts](../apps/api/src/modules/pms-modules/pmsModules.routes.ts) (`GET /api/pms/modules/:collection`)<br>  - [apps/api/src/modules/audit-logs/auditLogs.repository.ts](../apps/api/src/modules/audit-logs/auditLogs.repository.ts) (all audit-log filters pushed to SQL)<br>  - [apps/api/src/modules/guests/guests.repository.ts](../apps/api/src/modules/guests/guests.repository.ts)<br>  - [apps/api/src/modules/guests/customGuests.repository.ts](../apps/api/src/modules/guests/customGuests.repository.ts)<br>  - [apps/api/src/modules/finance/finance.service.ts](../apps/api/src/modules/finance/finance.service.ts) (`loadAuthoritativeHotelFinanceInputs` via `loadHotelFinanceDataSql`)<br>- Added multi-hotel SQL-vs-in-memory parity test #8 in [apps/api/src/db/mysql/mysqlStorage.test.ts](../apps/api/src/db/mysql/mysqlStorage.test.ts). |

---

## 2. Relational Orphan Audit & Foreign Key Policy (`check-relations`)

Output from running `check-relations` against the freshly seeded throw-away CI MySQL database (`directstay_ci_mysql_test` seeded from `tests/fixtures/seed-test-mysql.ts`):

| Relation | Table Present | Total Rows | Linked Rows | Orphan Count | Policy (`enforcedInSql`) |
| --- | --- | ---: | ---: | ---: | --- |
| `pms_* -> tenants(hotel_id)` | `true` | — | — | `0` | **Enforced (`true`)** — `ON DELETE RESTRICT ON UPDATE CASCADE` across all 55 entity tables; tenants are inserted first in `MySqlStateStore` transactions. |
| `pms_invoices -> pms_bookings / pms_checkins` (`invoiceToBookingOrCheckin`) | `true` | `4` | `4` | `4` | **Not enforced (`false`)** — v1/v2 retain historical tax invoices after booking deletion/archival (samples below) and support standalone/POS invoices without `bookingId`. |
| `doc_payment_ledger -> pms_bookings` (`paymentToBooking`) | `false` | `0` | `0` | `0` | **Not enforced (`false`)** — `doc_payment_ledger` is written via `docCollection` outside `MySqlStateStore`, walk-in stays may carry `checkin_id` only, and `pms_bookings.record_id` is non-unique across legacy duplicates. |
| `pms_pos_orders -> pms_bookings / pms_checkins` (`posOrderToBooking`) | `true` | `0` | `0` | `0` | **Not enforced (`false`)** — Walk-in/Dine-In/Takeaway orders have `NULL` booking/checkin IDs and `pms_bookings.record_id` is non-unique when legacy duplicates exist. |
| `pms_checkins -> pms_bookings` (`checkinToBooking`) | `true` | `0` | `0` | `0` | **Not enforced (`false`)** — `MySqlStateStore` deletes state tables in registry order (`bookings` before `checkins`), which would fail booking cascade/restrict checks without write-order refactoring. |
| **Total Orphans** | — | — | — | **`4`** | Same-hotel match rule: an invoice/order/checkin is counted as an orphan if it has a non-null `bookingId`/`checkinId` with no matching `(hotel_id, record_id)` in `pms_bookings`/`pms_checkins`. |

Seeded orphan samples reported by `check-relations`:
- `hotel-ci-admin`: `INV-STAY-CI-HIST-1 -> bk-ci-hist-1`, `INV-STAY-CI-HIST-2 -> bk-ci-hist-2`, `INV-SEP-CI-FOOD-2 -> bk-ci-hist-2`, `CN-CI-HIST-2 -> bk-ci-hist-2` (intentional legacy historical invoices whose parent booking records are absent in `seedState`).

---

## 3. Verification & Test Results

### 3.1 Local Verification on Commit `9a9e6b3` (MySQL 8.4.0 Throw-Away Test DBs)

| Suite / Command | Result | Scope & Notes |
| --- | --- | --- |
| `npm run test:mysql` (`directstay_unit_test`) | **8/8 passed** | 0 failed, 0 skipped (covers collections, atomic `$inc`, state round-trip, migration, Step 1 typed generated columns, Step 2 `check-relations`, Step 3 multi-hotel SQL parity). |
| `npm run typecheck` | **0 new errors** | Baseline 92, 68 fixed since baseline. |
| `npm run lint` | **Passed** | ESLint: 942 files, 0 new problems (409 known vs baseline 832); Import graph: 861 files, 0 new cycles (1 known); `docs/API_DOCUMENTATION.md` up to date (143 API routes). |
| `npm run test --workspaces --if-present` | **Passed** | `@directstay/shared`: **12/12** passed; `@directstay/api`: **63/63** passed across 56 top-level tests + 1 suite (0 failed, 0 skipped). |
| `npm run build` | **Passed** | Built `@directstay/web`, `@directstay/api` (`dist/index.cjs`), and `@directstay/api` legacy (`dist/server.cjs`). |
| Legacy DB/server tests (2 servers on `3000` & `3031`, `STATE_STORAGE=mysql`) | **37/37 passed** | Executed against freshly seeded `directstay_ci_mysql_test` before `test:integration` (CI order). *(Windows note: `.ts` specs were invoked via `node node_modules/tsx/dist/cli.mjs` because `run-legacy.mjs` spawns `npx` without a shell on Windows; Linux CI runs unmodified `node tests/run-legacy.mjs --db --server`.)* |
| `npm run test:integration` (2 servers on `3000` & `3031`, `STATE_STORAGE=mysql`) | **8/8 passed** | 0 failed, 0 skipped. |

*Test-order finding observed locally during Step 3 verification:* running `npm run test:integration` **before** `run-legacy` causes `qa-backend-db-audit.test.ts` to fail because `tests/security/tenant-isolation.test.ts` inserts an unlinked staff fixture (`STF-SEC-NOHOTEL`, no `hotelId`) whose baseline count (`staff: 1`) is dropped when legacy `POST /api/pms/modules/staff` performs hotel-scoped array replacement. Running `run-legacy` before `test:integration` (the exact `.github/workflows/ci.yml` order) passes cleanly (`37/37` + `8/8`).

### 3.2 GitHub Actions CI Runs (`check`, `db-tests (document)`, `db-tests (collections)`, `db-tests (mysql)`)

| Step | Commit | GitHub Run ID | Overall | Jobs |
| --- | --- | --- | --- | --- |
| Step 1 | `9904a66` | [`47352227445`](https://github.com/Harsh02032002/directstay-v2/actions/runs/47352227445) | **Success** | 4/4 green (`check`, `db-tests (document)`, `db-tests (collections)`, `db-tests (mysql)`) |
| Step 2 | `0ed9db1` | [`47352865522`](https://github.com/Harsh02032002/directstay-v2/actions/runs/47352865522) | **Success** | 4/4 green (`check`, `db-tests (document)`, `db-tests (collections)`, `db-tests (mysql)`) |
| Step 3 | `9a9e6b3` | [`47356020238`](https://github.com/Harsh02032002/directstay-v2/actions/runs/47356020238) | **Success** (`3m 49s`) | 4/4 green: `check` (`3m 46s`), `db-tests (document)` (`53s`), `db-tests (collections)` (`1m 9s`), `db-tests (mysql)` (`1m 18s`) |

---

## 4. Benchmark Numbers & What Is Not Done Yet (Steps 4–6)

- **Steps 4–6 intentionally deferred to parallel branch:** Per user instruction assigning Steps **1–3** to `antigravity/mysql-phase2` and Steps **4–6** to Claude's parallel branch (so both tracks avoid conflicting edits in `core.ts` and `mysqlStateStore.ts`), the following handoff items are **not** included on this branch:
  1. **Step 4:** Per-hotel write locks replacing the global write lock (`withStateWriteLock` / `core.ts` / `mysqlStateStore.ts`) and stale cross-request in-memory state cleanup.
  2. **Step 5:** Stopping `FULL_PMS_BACKUP` mirror writes once direct SQL write paths replace full-snapshot rewrites.
  3. **Step 6:** Production-scale seeded multi-hotel performance benchmark comparison. Because Step 6 belongs to the combined Steps 4–6 workstream and production databases are untouched, no synthetic benchmark claims are listed in this report.
- **Additional follow-up wiring opportunity:** In `mysqlReadRepositories.ts`, `queryInvoicesSql`, `queryPaymentLedgerSql`, and `queryExpensesRangeSql` are implemented and parity-tested in `mysqlStorage.test.ts` alongside the active Step 3 callers (`bookings.routes.ts`, `pmsModules.routes.ts`, `auditLogs.repository.ts`, `guests.repository.ts`, `customGuests.repository.ts`, and `finance.service.ts`), and can be wired into standalone `/api/invoices` or `/api/payments` routes if further profiling warrants it after Steps 4–5 land.
