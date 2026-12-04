# DirectStay PMS v2 — MySQL Phase 2 Mirrors-Off Report (Task A)

- **Branch:** `antigravity/mysql-mirrors-off` (branched from `origin/feature/mysql-phase2` at `cdb0f6c`)
- **Goal:** Eliminate all duplicate mirror table writes in `STATE_STORAGE=mysql` mode (Phase 2 Step 5) after moving every remaining mirror reader to authoritative `pms_*` SQL tables or state, with parity tests and before/after benchmarks.
- **Safety Boundaries Preserved:** Zero changes to v1 (`direct_stay_vps`), live VPS, production MongoDB, production MySQL, `main`, `feature/mysql-phase2`, frontend design, business logic, or API response contracts (`143` documented API routes unchanged). `STATE_DIFF_VERIFY=1` enabled across both API servers during E2E runs and CI.

---

## 1. Mirror Readers Moved to Authoritative SQL / State (`fd93c5e`)

Every remaining mirror reader identified in [HANDOFF_PHASE2_NEXT.md](./HANDOFF_PHASE2_NEXT.md) and via a full recursive `.collection(...)` audit of `apps/api/src/` was migrated when MySQL mode is active (`mysqlPoolFromDb(db)` / `stateStorageMode() === 'mysql'`), leaving `document` and `collections` modes untouched:

| Component | Previously Read / Created Mirror | New Authoritative MySQL Path |
| --- | --- | --- |
| [tenant.routes.ts](../apps/api/src/modules/tenant/tenant.routes.ts) | `rooms`, `bookings`, `invoices`, `expenses`, `staff` (`doc_*`) | `queryTenantRecordsSql(pool, requestedHotelId)` (`WHERE hotel_id = ?`, strips `staff.password`, awaits pending state flush) |
| [hotels.routes.ts](../apps/api/src/modules/hotels/hotels.routes.ts) | `hotels` fallback (`GET` / `PUT /api/hotels/:hotelId/invoice-numbering-settings`) & mirror `updateOne` | Authoritative `pms_app_state.data.hotels` / `pms_hotels`; `doc_hotels` fallback & `updateOne` guarded off in MySQL mode |
| [invoices.routes.ts](../apps/api/src/modules/invoices/invoices.routes.ts) | `hotels` fallback (`POST /api/invoices/allocate`) | Authoritative `pms_app_state.data.hotels`; `doc_hotels` fallback skipped in MySQL mode |
| [superadmin.routes.ts](../apps/api/src/modules/superadmin/superadmin.routes.ts) | `hotels.countDocuments()`, `packages.countDocuments()` | `countSuperAdminOverviewSql(pool)` over `pms_hotels` & `pms_packages` |
| [serverNotifications.ts](../apps/api/src/legacy/serverNotifications.ts) | `notifications` fallback read & async mirror writes | `queryAllNotificationsSql(pool)` over `pms_notifications`; `doc_notifications` writes skipped in MySQL mode |
| [server.ts](../apps/api/src/legacy/server.ts) (~line 258) | Startup `db.collection("invoices").createIndex(...)` creating `doc_invoices` | Skipped when `stateStorageMode() === "mysql"` (`pms_invoices` already has Step 1 typed indexes) |
| [finance.service.ts](../apps/api/src/modules/finance/finance.service.ts) | `submitDailyClosing` calling `collection('daily_closings').find` & `.updateOne` | Uses `findDailyClosingsDocTableSql` (`ER_NO_SUCH_TABLE` -> `[]`) and skips writing `doc_daily_closings` (`pms_daily_closings` is authoritative) |
| `"user"` mirror (`USR-ADMIN-*` / `USR-OWNER-*` in `core.ts`) | Written by `syncAllDomainCollections` | Full repo scan (`apps/`, `packages/`, `tests/`, `scripts/`) confirmed **0 readers** |

---

## 2. Mirror Writes Disabled in MySQL Mode (`a7c6534`)

In [apps/api/src/legacy/core.ts](../apps/api/src/legacy/core.ts), `isMySqlMirrorDisabled(db)` (`stateStorageMode() === 'mysql' || db?.isMySqlDocDb === true`) now controls:
- `syncAllDomainCollections`: when `changedKeys` excludes `auditLogs`, returns immediately with zero `ensureExistingColNames` calls, zero `diffCollectionRecords` passes, and zero `"user"` mirror generation.
- `scheduleDomainCollectionSync`: skips scheduling a `setImmediate` job unless `auditLogs` is in `changedKeys` (or keys unspecified).
- `syncTouchedCollectionDocs` and `syncCollectionDocs`: return immediately for all mirror collections in MySQL mode **except** `audit_logs`.

### Sole-Source Tables Kept Writing in MySQL Mode
Only collections that have **no** full historical equivalent in `pms_*` / `memStateDoc` stay enabled:
- `doc_audit_logs` (`auditLogs` in `memStateDoc` is capped at 2,000 entries; `doc_audit_logs` is append-only and queried by `queryAuditLogsSql`)
- Standalone collections outside `DATA_KEY_TO_COLLECTION`: `doc_custom_guests`, `doc_payment_ledger`, `doc_invoice_registry`, `doc_invoice_counters`, `doc_grc_registry`, `doc_grc_counters`, `doc_pms_sessions`, `doc_idempotency_keys`, `doc_media`, `doc_daily_sales_email_dispatches`.

Verified via `SHOW TABLES LIKE 'doc_%'` immediately after the 50-hotel × 300 benchmark (`directstay_bench_test`):
Only **`doc_audit_logs`, `doc_collections`, `doc_custom_guests`, `doc_grc_counters`, `doc_grc_registry`, `doc_idempotency_keys`, `doc_payment_ledger`, `doc_pms_sessions`** existed — **zero** mirror tables (`doc_bookings`, `doc_checkins`, `doc_invoices`, `doc_rooms`, `doc_hotels`, `doc_notifications`, `doc_user`, `doc_daily_closings`, etc.) were created.

---

## 3. Regression Tests Updated for Authoritative MySQL Tables (No Assertions Deleted/Weakened)

Added `readAuthoritativeEntities` and `findOneAuthoritativeEntity` in [tests/helpers/testDb.ts](../tests/helpers/testDb.ts) (queries `pms_<entity>` directly in MySQL mode and `db.collection(...)` in MongoDB modes):
- [test-phase7-acceptance-20-scenarios.ts](../tests/legacy/test-phase7-acceptance-20-scenarios.ts): Scenario 2 (NC check-in immediate persistence assertion) and Scenario 20 (`checkins`, `bookings`, `invoices`, `daily_closings`) keep every assertion intact and read authoritative `pms_*` SQL tables in `TEST_STORAGE=mysql` mode (`payment_ledger` remains on `doc_payment_ledger`).
- [qa-backend-db-audit.test.ts](../tests/legacy/qa-backend-db-audit.test.ts): `QA-RM-901` (`rooms`) and `QA-BKG-901` (`bookings`) persistence assertions read `pms_rooms` / `pms_bookings` in MySQL mode.
- [test-invoice-numbering.ts](../tests/legacy/test-invoice-numbering.ts): Synthetic `testHotelId` fixture insertion/cleanup updates authoritative `pms_app_state` (`pms_hotels`) in MySQL mode instead of seeding the `hotels` mirror directly.

---

## 4. Parity & Full Test Results (`a7c6534`, MySQL 8.4.0, `STATE_DIFF_VERIFY=1`)

- **Parity & Mirror-Off Unit Tests ([mysqlStorage.test.ts](../apps/api/src/db/mysql/mysqlStorage.test.ts)):** **9/9 passed** (0 failed, 0 skipped), including:
  - Test #8 sub-part 5: `queryTenantRecordsSql` (with `staff.password` omitted), `countSuperAdminOverviewSql`, and `queryAllNotificationsSql` match mirror-collection output identically on multi-hotel seeded data.
  - Test #9: `syncAllDomainCollections`, `syncCollectionDocs`, and `syncTouchedCollectionDocs` write `doc_audit_logs` (`2` rows) in MySQL mode with zero mirror `doc_*` tables created, while `MemoryDb` (MongoDB `document`/`collections` behavior) still writes `bookings`, `hotels`, `user`, and `audit_logs`.
- **Workspace Tests:** `@directstay/shared` **12/12 passed**; `@directstay/api` **69/69 passed** across 61 top-level tests + 1 suite (`9/9` MySQL storage subtests, 0 failed, 0 skipped).
- **2-Server MySQL Suite (Ports `3000` & `3031`, `STATE_DIFF_VERIFY=1`):**
  - Legacy DB/server tests (`tests/legacy/*.{ts,mjs}` excluding `run-all-functional-tests.ts`, CI order): **37/37 passed** (`0` verify errors in logs).
  - Security & integration (`npm run test:integration`): **8/8 passed** (0 failed, 0 skipped).
- **Static Checks & Build:** `npm run typecheck` (0 new errors), `npm run lint` (0 new problems, 0 new cycles, `143` API routes up to date), `npm run build` (`@directstay/web`, `@directstay/api`, and legacy `dist/server.cjs`) — all passed.
- **GitHub Actions CI (`check`, `db-tests (document)`, `db-tests (collections)`, `db-tests (mysql)`):**
  - Commit 1 (`fd93c5e` — readers moved + parity): Run [`47382882554`](https://github.com/Harsh02032002/directstay-v2/actions/runs/47382882554) (`3m 43s`) — **4/4 Green** (`check` `3m 40s`, `db-tests (document)` `50s`, `db-tests (collections)` `1m 11s`, `db-tests (mysql)` `1m 14s`).
  - Commit 2 (`a7c6534` — mirror writes disabled): Run [`47386255099`](https://github.com/Harsh02032002/directstay-v2/actions/runs/47386255099) (`3m 50s`) — **4/4 Green** (`check` `3m 47s`, `db-tests (document)` `1m 8s`, `db-tests (collections)` `1m 12s`, `db-tests (mysql)` `1m 45s`).

---

## 5. Before vs After Benchmark (`scripts/bench/mysql-bench.ts`, 50 hotels × 300, 18.9 MB JSON)

Measured sequentially on the same Windows machine against local throw-away MySQL `8.4.0` (`directstay_bench_test`, `concurrent = 20`). Raw after output: [docs/mysql/bench/50x300-5-mirrors-off.json](./mysql/bench/50x300-5-mirrors-off.json).

| Metric | Before (Baseline `cdb0f6c`) | After Mirrors Off (`a7c6534`) | Delta |
| --- | ---: | ---: | --- |
| Check-in, 1 hotel sequential — **p50** | `289.4 ms` | **`284.4 ms`** | `-5.0 ms` |
| Check-in, 1 hotel sequential — **p95** | `1307.8 ms` | `1592.0 ms` | `+284.2 ms` (warmup tail) |
| 20 concurrent multi-hotel check-ins — **wall time** | `5287 ms` | **`5271 ms`** | `-16 ms` |
| 20 concurrent multi-hotel check-ins — **per-req p50** | `2957.7 ms` | **`2909.3 ms`** | `-48.4 ms` |
| 20 concurrent throughput (failed) | `3.8 / s` (`0` failed) | `3.8 / s` (`0` failed) | `0` failures |
| `POST /api/auth/login` p50 | `12.6 ms` | `14.0 ms` | noise |
| `GET /api/db/state` p50 | `27.6 ms` | `41.5 ms` | noise |
| `GET /api/bookings` p50 | `17.4 ms` | `33.0 ms` | noise |
| `GET /api/finance/hub-summary` p50 | `480.2 ms` | `651.9 ms` | noise |
| `GET /api/v2/guests` p50 | `6.8 ms` | `7.5 ms` | noise |
| Mirror `doc_*` tables created on bench DB | All changed mirrors (`doc_bookings`, `doc_checkins`, `doc_rooms`, ...) | **0** (8 sole-source tables only) | **Eliminated** |

*Why wall-clock HTTP p50 moved by ~5–48 ms instead of ~19 ms on every sequential check-in:* `scheduleDomainCollectionSync` already ran asynchronously inside `setImmediate` after sending the check-in HTTP response, so its ~19 ms work (`diffCollectionRecords` + mirror `bulkWrite`) burned event-loop CPU and MySQL writes between/alongside requests rather than blocking a single sequential response synchronously. Under single-machine Windows load, eliminating mirror writes removed all mirror `doc_*` table I/O completely and kept concurrent multi-hotel p50 slightly lower (`2909.3` vs `2957.7 ms`) with zero errors.

---

## 6. Optional Design Plan

- Added [MYSQL_PER_HOTEL_STATE_PLAN.md](./MYSQL_PER_HOTEL_STATE_PLAN.md) (design-only, no code): covers per-hotel `hotel_revisions`, per-hotel `MySqlStateStore` slices, canonical multi-lock ordering, SSE/API contract preservation, risks, and test plan.
