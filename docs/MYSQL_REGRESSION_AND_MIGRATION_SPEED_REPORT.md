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

Both trials were removed after slower measured results. A first-write speedup remains open.
`npx tsx scripts/bench/mysql-bench.ts --mysql <loopback-test-url> --seed-only --out bench.json` captures
`seedStoreMs` on a fresh test database without running the endpoint benchmark.

Migration and standalone verification returned zero problems on the seeded fixture. The MySQL storage
suite passed 8/8, including the migration of 4,006 records and a saved snapshot. All 58 PMS and tenant
table definitions matched verbatim between the migrated database and a fresh import of
`docs/mysql/schema.sql` using utf8mb4.
