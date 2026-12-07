# Server performance: sync, first state read, hub summary, page-load requests

Branch `claude/perf-sync-state-hub`. No API, response or UI changes. Not deployed. Nothing was run against v1, the
live VPS or any production database.

## How it was measured

- Local MySQL 8.4 test databases only (throw-away, on this machine):
  - `directstay_perf_test`: 18 hotels, 1,020 check-ins, 1,024 invoices, 1,020 bookings, 682 rooms,
    50,000 audit logs, 200 invoice-registry rows, 60 inline photos on one hotel.
  - `directstay_hub_test`: a copy where one hotel has about 3,060 check-ins, bookings and invoices.
- Server: `node apps/api/dist/server.cjs --prod` with `STATE_STORAGE=mysql`, called on localhost. The VPS adds its
  network time (the ~173 ms ping) to every request on top of these numbers.
- Probe scripts time each request from the client side: GET state, sync, hub summary, and a Playwright run that
  records every `/api` request a page makes while it loads.

## Results

| What | Before | After |
| --- | --- | --- |
| Audit-log save (what every logged action sends: 1 new entry + the ~250 the client already had), the next request waits for its background work | 252–715 ms | 17–32 ms |
| POST /api/db/sync, super admin, full state with no changes | 377–748 ms | 19–43 ms |
| GET /api/db/state, super admin (50,000 audit logs) | 387–429 ms | 44–76 ms |
| GET /api/db/state, hotel admin | 46–74 ms | 23–32 ms |
| GET /api/finance/hub-summary, first call (hotel with ~3,060 records) | 830–1,630 ms | 82–113 ms |
| GET /api/finance/hub-summary, repeat call (nothing changed) | 68–110 ms | 3–7 ms |
| /api requests before data shows on /admin | 9 | 8 |
| /api requests before data shows on /superadmin | 7 | 7 (see below) |

## 1. POST /api/db/sync

There were three causes. Each fix stores exactly the same data as before.

1. **Audit logs echoed back on every save (the biggest cost).**
   - What happened: the web client saves with `savePmsData({ auditLogs: [newLog, ...previous] })` on every logged
     action. That is the new entry plus up to 250 older ones that GET /api/db/state returned. Since audit logs moved
     to the `audit_logs` collection, the server's in-state list is nearly empty. So the merge took all ~251 entries
     for new ones.
   - Each save then did all of this in the background: wrote them into the state (`pms_audit_logs`), upserted them
     into `audit_logs` twice (a no-op, the writes are `$setOnInsert`), and deleted them from the state again. The
     next request waited for all of it.
   - Fix: one primary-key lookup (`findStoredAuditLogIds`) finds which incoming ids are already stored, and those are
     left out of the merge. This is what the merge already did for ids still in the state list.
   - What stays the same:
     - an entry that would trip the cross-hotel check is kept, so that request is still refused with 403;
     - ids still in the state list are not looked up, so the immutability check still sees them;
     - if the lookup fails, every entry is merged as before.
   - Tests: `state.sync.tenant.test.ts`.
   - This is the most likely reason for the slow sync seen when opening /superadmin. Any audit entry written there
     sends the whole list, and in the old code that made the following requests wait.
2. **Every historical Cancelled/Superseded invoice was written to `invoice_registry` on every sync.** This was one
   round trip and commit per invoice. Fix: the registry rows are read in one query, and only rows whose status
   differs are written.
   - The old code used `updateOne` without upsert, so a missing row was never created, and it still is not.
   - If one number has several rows (possible only without the unique index), it is always written.
   - If the lookup fails, every row is written as before.
3. **Every check-in and invoice was rebuilt as a new object on every sync**, so the state store re-serialised and
   re-wrote all of them. Fix: records that normalisation does not change keep their identity, and the store skips
   them.

Equivalence:
- An old-vs-new harness ran 160 randomised syncs with duplicate and missing registry rows. The stored state and
  `invoice_registry` were identical in every run, apart from the `updatedAt` of registry rows that were not
  rewritten.
- `state.sync.invoices.test.ts` fails on the old code and passes on the new.

Behaviour notes:
- Registry rows that already have the right status no longer get a new `updatedAt` on every sync.
- In local runs, opening /superadmin with a ready session sends no sync during page load (Playwright, 10 s). If the
  VPS still shows one, the DevTools Network → Payload of that request shows which keys it sends.

## 2. First GET /api/db/state after a restart

- **Cause.** Super admin reads the latest 250 audit logs of all hotels on every GET state. The SQL query sorted the
  whole `doc_audit_logs` table by a JSON expression, and also ran `COUNT(*)` each time. With 50,000 logs that was
  most of the ~400 ms.
- **Fix.**
  - New VIRTUAL generated column `log_sort_dt`. It holds exactly the old sort key, with the same `utf8mb4_bin`
    collation.
  - Two new indexes: `(log_sort_dt, seq)` and `(hotel_id, log_sort_dt, seq)`.
  - The query uses the index only when there is no other filter.
  - It falls back to the full sort if any row's key is longer than 255 characters, or if the column does not exist.
  - GET state no longer runs the total count. The state response never included it.
- **Proof.** A test in `mysqlStorage.test.ts` compares the index path with the old full-sort SQL. It covers odd
  `dateTime` values, ties, rows with no hotel, overlong keys and the total.
- **Warm-up.** After the pre-warm, the server now walks the in-memory state once for inline images and runs the
  audit query once in the background. I could not show a clear local gain. It is harmless and only reads.
- **Schema change on first start.** On an existing database, the column is added instantly and the two indexes are
  built online. Locally this took about 1.4 s per 50,000 audit logs, and reads and writes continue during it.

## 3. GET /api/finance/hub-summary

The response is identical: 24 of 24 captured responses (dashboard and finance queries, several hotels and dates)
were byte-identical before and after. These changes made it faster:

- A repeat call used to load the whole state just to find that its cache was still valid. It now waits for any
  pending write, then compares one revision number (`readStateRevisionSql`).
- The food-invoice summary scanned every invoice for every booking. The candidate invoices (active, separate
  food-only, not folio) are now filtered once.
- `Intl` formatters were created on every call (`formatMoney`, `getIstDateParts`). They are now cached, and payment
  dates are normalised once per distinct text.
- Stored JSON without `$date`, `$binary` or escapes is parsed without the reviver. The output is the same
  (`ejson.test.ts`).

## 4. Requests before data shows

/admin, after:
- POST auth/pos-handoff
- GET db/state + notifications/stream + db/revision (in parallel)
- roomBlocks
- hub-summary
- rbacMatrix
- unread-count (deferred about 5 s on purpose)

/superadmin, after:
- POST auth/pos-handoff
- GET db/state + stream + db/revision
- stream reconnect + db/revision
- unread-count (deferred)

What changed:
- **Removed:** a duplicate full GET /api/db/state on /admin. The revision probe that runs when the live stream
  connects asked for a refetch even when the first load already had that revision. A refetch now runs only for a
  revision newer than the one the client has, or when the revision is unknown. Test: `tests/legacy/live-state-sync.test.ts`.
- **Kept on purpose:**
  - The /superadmin stream reconnect and its second revision call happen because the stream effect restarts when
    the selected hotel is set. Removing that could miss changes after a hotel switch.
  - `rbacMatrix` is loaded when the browser is idle.
  - `unread-count` is deferred.
- **Polling:** no polling was added. Changes arrive over the live stream.

## Not changed here (needs the VPS owner)

- **Connection reuse.** Each request pays the full round trip (~173 ms ping). Three server settings help: keep-alive
  and HTTP/2 on Apache, and keep-alive from Apache to Node (`ProxyPass ... keepalive=On`). Choosing them needs the
  output of `a2query -M` and `grep -ri "^\s*KeepAlive" /etc/apache2/apache2.conf`. Nothing was changed on the server.
- **Existing problem, separate from this work.** In MySQL mode, the boot chain stops at `migrateAuditLogsOutOfState`
  with "FULL_PMS_BACKUP is not stored in MySQL". The server logs this as a warning, and the steps after it in that
  chain do not run. It needs its own fix.

## Checks run

- `npm run typecheck`: no new errors.
- `npm run lint`: no new problems.
- `STATE_DIFF_VERIFY=1 npm test`: 15 + 71 passed; legacy 27 passed, 11 skipped (they need a database or server).
- MySQL storage tests (`STATE_DIFF_VERIFY=1`): 11 of 11 passed.
- `npm run build`: passed.
- UI smoke: 92 screens compared, 0 differ.
- The db-tests jobs (document, collections, mysql) need MongoDB and run in CI.
