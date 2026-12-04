# MySQL Phase 2 — final combined report

Date: 2026-12-04 · Branch: **`feature/mysql-phase2-final`** · Not deployed, not merged to `main`.

This branch combines all Phase 2 work on top of Phase 1 (`feature/mysql-migration`):

| Part | Branch merged | Report |
| --- | --- | --- |
| Steps 1–3: typed columns + indexes, relation check / FK policy, SQL reads with pagination | `antigravity/mysql-phase2` | `docs/MYSQL_PHASE2_REPORT.md` |
| Steps 4 + 6: saves proportional to changed records, benchmark | `feature/mysql-phase2-lock-bench`, `feature/mysql-phase2-perf` | `docs/MYSQL_PHASE2_LOCK_BENCH_REPORT.md` |
| Step 5: mirror writes off in MySQL mode (readers moved to SQL first) | `antigravity/mysql-mirrors-off` | `docs/MYSQL_PHASE2_MIRRORS_REPORT.md` |
| Regression (UI smoke, web/mobile API parity document vs MySQL) + faster migration | `codex/mysql-regression-and-migration-speed` | `docs/MYSQL_REGRESSION_AND_MIGRATION_SPEED_REPORT.md` |
| Per-hotel state + lock: plan only | — | `docs/MYSQL_PER_HOTEL_STATE_PLAN.md` |

All merges were clean (no conflicts). Before merging, the agents' changes were reviewed: no test assertion was
removed or weakened (in MySQL mode the tests now check the authoritative `pms_*` tables instead of the switched-off
mirror tables), every remaining mirror read is guarded to non-MySQL modes, and `audit_logs` is still written.

## Speed (local benchmark, same data: 50 hotels, 45,000 bookings/check-ins/invoices, 18.9 MB)

| Measure | Phase 1 | Final |
| --- | --- | --- |
| Check-in, sequential — p50 | 261.6 ms | **61.1 ms** (4.3× faster) |
| Check-in, sequential — p95 (first check-ins after start) | 558.7 ms | 322.2 ms |
| 20 check-ins at once in 20 hotels — total | 4,506 ms | **1,125 ms** |
| — per request p50 | 2,768 ms | 590 ms |
| — throughput | 4.4 / s | **17.8 / s** (0 failed) |
| Login p50 | 4.1 ms | 4.1 ms |
| App state load p50 | 13.9 ms | 13.5 ms |
| Booking list p50 (SQL, paginated) | 3.1 ms | 5.7 ms |
| Guest list p50 (paged) | 2.7 ms | 2.1 ms |
| Finance hub p50 | 109 ms | 94 ms |
| First write of all 45,000 records into an empty database | 5.9 s | 19.2 s |

The last row is the one-time copy; it is slower than Phase 1 because the typed columns and indexes are filled, and
Codex's change (generated columns added after the bulk load) brought it down from 32.5 s. Raw results:
`docs/mysql/bench/50x300-6-final.json`.

## Tests on the final branch (local, MySQL 8.0, two API servers on one database, `STATE_DIFF_VERIFY=1`)

| Check | Result |
| --- | --- |
| Legacy DB suites (`run-legacy.mjs --db --server`) | 37 / 37 PASS |
| Security + integration (`TEST_STORAGE=mysql`) | 8 / 8 PASS, 0 skipped |
| MySQL storage tests (`npm run test:mysql`) | 9 / 9 PASS |
| Unit tests | shared 12 / 12, api 72 / 72 PASS |
| Typecheck / lint | no new errors / no new problems |
| Verify-mode errors in server logs | 0 |

CI (all 4 jobs, MySQL 8.4 + MongoDB 7, including Codex's document-vs-MySQL API parity step and the UI smoke): see
the run for this branch.

## Not done (honest list)

1. **Per-hotel write lock** — all hotels still share one in-memory state and one write lock; a per-hotel lock is not
   safe until the state is split per hotel. Plan: `docs/MYSQL_PER_HOTEL_STATE_PLAN.md`. Throughput is already 4×
   higher because each save is much cheaper.
2. **Production-size rehearsal** — only test data was used. The staging rehearsal on a copy of production
   (`docs/MYSQL_MIGRATION.md` §3) is for the owner; it will also give the real migration time for the maintenance
   window.

## Before production (owner decides)

1. Staging: restore a production backup into a staging MongoDB, run `npm run migrate:mysql` (+ `verify`,
   `check-relations`) into a staging MySQL, note the time.
2. Start a staging server with `STATE_STORAGE=mysql`, test every module by hand (`docs/MANUAL_TESTING_GUIDE.md`),
   compare invoices/reports with v1 for the same dates.
3. Only after sign-off: merge, then the production cutover in a maintenance window, with the rollback in
   `docs/MYSQL_MIGRATION.md` §3 ready.
