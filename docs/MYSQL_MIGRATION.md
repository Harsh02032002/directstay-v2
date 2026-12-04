# MySQL 8.4 storage — design and cutover runbook

Branch: `feature/mysql-migration`. Nothing here is deployed. **Do not run any step on the live server or the
production database without written approval.** v1 is not touched.

## 1. What changed

| Before (MongoDB) | After (`STATE_STORAGE=mysql`) |
| --- | --- |
| Whole PMS state in one document `pms_app_state/FULL_PMS_BACKUP` (4–6 MB) | **No FULL_PMS_BACKUP.** 55 InnoDB tables, one per entity (`pms_bookings`, `pms_invoices`, `pms_checkins`, …), one row per record |
| A save re-uploads whole arrays | A save writes only the rows that changed (one changed booking = 1 row) in one InnoDB transaction |
| Hotel data mixed in one document | Every record row has `hotel_id` (FK → `tenants`), indexed `(hotel_id, sort_order)` and `(hotel_id, record_id)` |
| Side collections (audit logs, counters, idempotency keys, ledgers, …) in MongoDB | `doc_<name>` InnoDB tables behind a MongoDB-compatible adapter; unique indexes are real `UNIQUE` keys |
| `mongodb` driver | `mysql2/promise` pool (`MYSQL_POOL_SIZE`, default 10), utf8mb4, UTC |

Routes, business logic, API responses and the web/mobile clients are unchanged: the server still builds the same
state object in memory, so every API contract stays identical.

### Files

- `apps/api/src/db/mysql/pool.ts` — pool, transactions (READ COMMITTED), deadlock retry
- `apps/api/src/db/mysql/schema.ts` — DDL for `tenants`, `pms_state_meta`, `pms_state_kv` and the 55 entity tables
  (review copy: `docs/mysql/schema.sql`)
- `apps/api/src/db/mysql/mysqlStateStore.ts` — loads/saves the state; every save is revision-checked
  (`SELECT … FOR UPDATE` on the meta row) inside one transaction, so two servers can never overwrite each other
- `apps/api/src/db/mysql/docCollection.ts` + `mongoQuery.ts` — the MongoDB collection API used by the modules
  (find / update operators / upserts / `$inc` counters / bulkWrite / aggregate subset / TTL) on MySQL tables
- `apps/api/src/db/mysql/migrateFromMongo.ts` + `cli.ts` — the copy + verification command
- `apps/api/src/legacy/core.ts` — `connectMySqlDatabase()`; chosen when `STATE_STORAGE=mysql`

### Transactions

Bookings, check-ins, payments, invoices, POS orders and every other state change go through
`commitAuthoritativeStateMutation` → `MySqlStateStore.persist`: all changed rows, the tenant rows and the new revision
are written in **one InnoDB transaction**; if another process stored a newer revision the transaction writes nothing
and the API returns a conflict (409) instead of losing data. Invoice/GRC counters use row-locked `$inc` upserts
(`SELECT … FOR UPDATE`), so numbers stay unique with many concurrent requests (tested with 40 parallel calls).

### Safety switches

- The server refuses an empty MySQL database (data not copied yet) and a database with data but no migration marker
  (copy did not finish). `MYSQL_ALLOW_EMPTY=true` is only for a brand-new installation.
- `/api/db/test` cannot switch a MySQL server to a MongoDB URI.
- The migration command refuses database names that do not look like test databases unless
  `DIRECTSTAY_MODE=production` **and** `--confirm-production` are given.
- The migration command refuses to copy into a database that already holds data.

## 2. Settings

```
STATE_STORAGE=mysql
MYSQL_URL=mysql://directstay:<password>@<host>:3306/directstay
MYSQL_POOL_SIZE=10          # optional
MYSQL_ALLOW_EMPTY=false     # optional, new installations only
```

`MONGODB_URI` is not used by the server in this mode (it is still needed by the migration command as the source).

MySQL server: 8.4 LTS, InnoDB, `utf8mb4`. Create an empty database and a user with rights on that database only.

MySQL 8.4 logins use `caching_sha2_password`. Add one option to `MYSQL_URL` (without it the first login fails with
"needs the server's RSA public key"):

- database on **another machine**: TLS — `…/directstay?ssl={"rejectUnauthorized":true}` (URL-encode the JSON; for a
  managed database add its CA, see the mysql2 `ssl` option);
- database on the **same machine / private network**: `…/directstay?allowPublicKeyRetrieval=true`.

## 3. Cutover runbook (staging first, then production only with approval)

1. **Staging rehearsal** on a copy of the production data (never on production itself):
   1. Restore the latest production backup into a new MongoDB database named like `directstay_staging`.
   2. Create an empty MySQL database `directstay_staging`.
   3. `npm run migrate:mysql -- --mongo <staging mongodb uri> --mysql <staging mysql url> --report staging-report.json`
      — exit code 0 means every state key, every record and every side-collection document was compared and matched.
   4. `npm run migrate:mysql -- verify --mongo … --mysql …` (read-only re-check).
   5. Start a v2 staging server with `STATE_STORAGE=mysql`, test every module by hand
      (docs/MANUAL_TESTING_GUIDE.md), compare reports/invoices with v1 for the same dates.
2. **Production** (after sign-off; plan a short maintenance window):
   1. Stop the app (no writes during the copy). Take a full MongoDB backup (Atlas snapshot and `npx tsx scripts/backup-state.ts`, see docs/MIGRATION_RUNBOOK.md).
   2. Create the empty production MySQL database.
   3. `DIRECTSTAY_MODE=production npm run migrate:mysql -- --mongo <prod uri> --mysql <prod mysql url> --confirm-production --report prod-report.json`
   4. Only if it printed `✅ Copied and verified`: set `STATE_STORAGE=mysql` + `MYSQL_URL` and start the app.
   5. Smoke-test login, check-in, payment, invoice, POS, finance hub.
3. **Rollback**: stop the app, set `STATE_STORAGE=document` (MongoDB settings unchanged), start again. MongoDB was
   only read by the migration, so it is exactly as it was before the cutover. Writes made on MySQL after the cutover
   are not copied back automatically (export them before rolling back if needed).

## 4. Known limits (Phase 2 work)

See `docs/MYSQL_MIGRATION_REPORT.md` §5.
