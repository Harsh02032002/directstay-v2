# MySQL regression and migration speed

Base commit: `cdb0f6c` on `feature/mysql-phase2`. Local tests used MySQL 8.4.13 and MongoDB 8.3.4 on
loopback, with disposable databases and `STATE_DIFF_VERIFY=1` for the APIs.

## Browser regression

Real headless Chromium against the MySQL-backed API exercised 92 screens and reported zero page or
error-screen failures. Phase 1 also reported 92 screens and zero errors. The same three sidebar entries
were unclickable as in the checked-in baseline:

- Front Office / Availability / Room Status
- Front Office / Guest Status / Checked In Guest
- Financial Hub / Vouchers / Payment Voucher

Run `SMOKE_LIVE_API=1 npx tsx tests/e2e/ui-smoke.ts http://127.0.0.1:3000 mysql-ui-smoke.json` against a
seeded disposable MySQL server. The existing CI smoke continues to run in its default mocked mode.

## API regression

All 13 local status and nested JSON shape checks passed. The comparison covers login, dashboard state,
check-in, bookings list, payment, POS order, checkout, mobile invoice generation, invoice conditions,
finance hub, daily collection, guests and audit logs. Mobile login uses the admin portal and its dashboard
reads the state snapshot.

Set `TEST_MYSQL_PARITY=1` when seeding a fresh test MongoDB. Migrate that database into an empty MySQL
test database before starting the document and MySQL APIs on separate ports. Run
`npx tsx tests/mysql-api-parity.ts http://127.0.0.1:3090 http://127.0.0.1:3091`. Use fresh fixtures for
each run because the scenario writes a stay, receipts, a POS order and an invoice. The MySQL CI job runs
this scenario against a dedicated pair of databases.

## Migration and first-write measurements

The Phase 2 handoff records 5.9 s before typed generated columns and 32.5 s with them. The local Windows
benchmark used 50 generated hotels with 300 historical stays each and 18.9 MB of input JSON. These
are individual runs, and the machine experienced disk and memory pressure during testing.

| Local configuration | First write |
| --- | ---: |
| Phase 2 baseline, 500 rows per insert | 103.750 s |
| Trial, up to 4,000 rows per insert | 119.368 s |
| Trial, larger batches plus deferred typed query indexes | 131.419 s |

Both trials were removed after slower measured results.
`npx tsx scripts/bench/mysql-bench.ts --mysql <loopback-test-url> --seed-only --out bench.json` captures
`seedStoreMs` on a fresh test database without running the endpoint benchmark.

Migration and standalone verification returned zero problems on the seeded fixture. The MySQL storage
suite passed 8/8, including the migration of 4,006 records and a saved snapshot. All 58 PMS and tenant
table definitions matched verbatim between the migrated database and a fresh import of
`docs/mysql/schema.sql` using utf8mb4.

### Generated columns deferred during the initial copy

On a new database, the migration stages tables with at least 4,000 source records. The state write
runs in one transaction with primary keys and the tenant foreign keys active. Once the write finishes,
MySQL restores the generated columns and secondary indexes using the same definitions and ordering as
the fresh schema. An incomplete schema cannot receive the storage marker, and the pending row makes
the target ineligible for a second import. The verifier runs after the full schema has been restored.

The actual `migrate:mysql` CLI ran against the same seeded MongoDB database and two new MySQL databases
on the same Windows machine. The fixture contained 15,000 bookings, 15,000 check-ins, 15,004 invoices
and 2,053 hotel and room records. The timings include target setup, state copy, generated column
materialization where applicable, and record verification.

| CLI path | Elapsed | Verified records | Verification problems |
| --- | ---: | ---: | ---: |
| Baseline, commit `cdb0f6c` | 108.197 s | 47,057 | 0 |
| Staged first write | 58.717 s | 47,057 | 0 |

The staged copy took 45.7% less time. The standalone verifier returned zero problems on the optimized
target. All 58 PMS and tenant `SHOW CREATE TABLE` outputs matched the baseline. The tracked SQL schema
was identical byte for byte. The storage test also exercises the staging guard and compares the
rebuilt booking table with a fresh install.

A separate SQL experiment on 45,000 records measured 117.795 s for direct writes versus 63.936 s
for the staged writes and full rebuild. It compared every application payload and generated value
in all three tables. Only independently assigned database write timestamps were excluded.
