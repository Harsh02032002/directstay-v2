# Multi-hotel MySQL booking architecture: review and plan

Status: **plan for review**. No code, schema or data has been changed. Nothing in this plan runs on production
without the owner's approval.

Target:
- 10,000 hotels in one shared MySQL database.
- At least 1,000 booking requests from 1,000 different hotels in the same second, saved safely: no duplicate
  booking, no lost booking, no partial booking.

Nothing here is a performance promise. Every number must come from the load test in section 9.

## 1. What the code does today

| Area | Today | Where |
| --- | --- | --- |
| Source of truth at runtime | One in-memory object (`memStateDoc`) holds every hotel's data. Routes change this object and then persist it. | `apps/api/src/legacy/core.ts` |
| MySQL tables | One table per list (`pms_bookings`, `pms_rooms`, `pms_invoices` …). Each row has `hotel_id` (FK → `tenants`), the whole record as JSON in `data`, and a few generated, indexed lookup columns. | `apps/api/src/db/mysql/schema.ts` |
| Write lock | Every save takes one in-process lock (`withStateWriteLock`) **and** locks the single row of `pms_state_meta` (`SELECT … FOR UPDATE`, one global revision). All hotels' writes therefore run one after another. | `apps/api/src/db/mysql/mysqlStateStore.ts` |
| Admin bookings (create, edit, cancel, room move) | No server API. The browser edits its own copy of the bookings list and sends whole lists to `POST /api/db/sync`. The double-booking check runs only in the browser. | API inventory `docs/api-routes.json`; `apps/web/src/data/supabaseClient.ts` |
| Check-in | `POST /api/billing/stays/checkin` runs inside the global lock. GRC and invoice numbers, the payment ledger and the idempotency key are written in **separate** transactions from the state save. | `apps/api/src/modules/stays/stays.checkin.service.ts` |
| Website booking and OTA webhook | Overlap check over the in-memory list of **all hotels'** bookings, inside the global lock. | `stays.public.service.ts`, `ota.webhook.controller.ts` (~line 258) |
| Idempotency | `idempotency_keys` table: a key is claimed before the work and marked completed after it. If the process dies between the state save and "completed", the key is reclaimed after 30 s and the request can run a second time. | `apps/api/src/db/statePersistence.ts` (`claimIdempotencyKey`) |
| Rooms in bookings | Bookings store room **numbers** (`roomNumber`, `bookedRooms[].roomNumber`), not room ids. | `packages/shared/src/types/pms.ts` |
| Measured speed | 50 hotels, 45,000 records: 17.8 check-ins/s with 20 at once, p50 590 ms, 0 failed. | `docs/MYSQL_PHASE2_FINAL_REPORT.md` |

**Conclusion.** MySQL already stores the data, but it is not yet the transactional source of truth. Three things
block the target:
- **The global lock:** one hotel waits for every other hotel.
- **The single in-memory object:** it has to fit all hotels in memory; 10,000 hotels will not fit in one process.
- **Client-built booking lists:** the server cannot enforce "one room, one night, one booking".

## 2. Target architecture

```
  Browser / mobile app / hotel website / OTA channel manager
                         │  HTTPS (keep-alive, HTTP/2)
                      Apache (reverse proxy)
                         │
        ┌────────────────┼─────────────────┐
   API worker 1     API worker 2   …   API worker N       stateless Node.js (PM2 cluster),
        │                │                 │             no booking data kept in memory
        └────────────────┼─────────────────┘
                         │ short InnoDB transactions (connection pool)
                ┌────────▼─────────┐
                │   MySQL 8.4      │  single source of truth, one shared database,
                │   (InnoDB)       │  every hotel row carries hotel_id
                └────────┬─────────┘
                         │ outbox rows (written in the same transaction as the booking)
                ┌────────▼─────────┐
                │ Background worker│  email, WhatsApp, notifications, OTA push
                │ (SKIP LOCKED)    │  retries with back-off; never blocks a booking
                └──────────────────┘
  Backups: daily dump + binary log (point-in-time restore); a replica later.
```

Principles:
1. A booking is saved only by a MySQL transaction. Success is returned **after COMMIT**.
2. The database itself refuses a double booking, through a primary key on (hotel, room, night).
3. No global lock. Two hotels never touch the same rows, so their bookings run in parallel. The same hotel serialises
   only on its own counter rows, for a few milliseconds.
4. Every query is scoped by the `hotel_id` taken from the verified session, never from the request body.
5. Slow integrations run after the commit, from a queue.
6. Caches (if any) are read-only copies, refreshed after commit by a per-hotel revision. They are never written back.

## 3. Table design (new tables, added next to the existing ones)

Every table below has `hotel_id` as the first column of its primary key. InnoDB stores rows in primary-key order, so
one hotel's rows sit together and hotel-scoped queries read few pages. Each record also keeps its full original JSON
(`data`), so no current field is lost (GST flags, `bookedRooms`, rates …). The columns are what the database needs for
constraints and queries.

| Table | Key columns | Primary key / unique | Other indexes |
| --- | --- | --- | --- |
| `tenants` (exists) | hotel_id, name, status | PK (hotel_id) | — |
| `rooms` | hotel_id, room_id, room_number, room_type, active | PK (hotel_id, room_id); UNIQUE (hotel_id, room_number) | (hotel_id, room_type) |
| `bookings` | hotel_id, booking_id, status, source, check_in_date, check_out_date, booked_at, guest_id, guest_phone, ota_channel, ota_ref, version, data | PK (hotel_id, booking_id); UNIQUE (hotel_id, ota_channel, ota_ref) | (hotel_id, check_in_date), (hotel_id, check_out_date), (hotel_id, status, check_in_date), (hotel_id, booked_at), (hotel_id, guest_phone) |
| `booking_rooms` | hotel_id, booking_id, room_id, room_number, rate, guests | PK (hotel_id, booking_id, room_id) | (hotel_id, room_id) |
| **`room_nights`** (the inventory guard) | hotel_id, room_id, stay_date, booking_id, kind (booking / stay / block) | **PK (hotel_id, room_id, stay_date)** | (hotel_id, stay_date), (hotel_id, booking_id) |
| `stays` (check-ins / GRC) | hotel_id, stay_id, booking_id, grc_number, status, checked_in_at, checked_out_at, data | PK (hotel_id, stay_id); UNIQUE (hotel_id, grc_number) | (hotel_id, booking_id), (hotel_id, status) |
| `guests` | hotel_id, guest_id, name, phone, email, data | PK (hotel_id, guest_id) | (hotel_id, phone), (hotel_id, name) |
| `invoices` | hotel_id, invoice_id, invoice_number, booking_id, stay_id, status, total, issued_at, data | PK (hotel_id, invoice_id); UNIQUE (hotel_id, invoice_number) | (hotel_id, booking_id), (hotel_id, issued_at) |
| `payments` | hotel_id, payment_id, booking_id, invoice_id, amount, mode, paid_at, data | PK (hotel_id, payment_id) | (hotel_id, booking_id), (hotel_id, paid_at) |
| `hotel_counters` | hotel_id, counter (invoice / grc), period (financial year), next_value | PK (hotel_id, counter, period) | — |
| `idempotency_keys` | hotel_id, scope, idem_key, request_hash, status, response, expires_at | PK (hotel_id, scope, idem_key) | (expires_at) |
| `audit_logs` (exists as `doc_audit_logs`) | hotel_id, id, at, actor, action, entity, details | PK (id) | (hotel_id, at) |
| `outbox` | id (auto), hotel_id, topic, payload, status, attempts, available_at, dedupe_key | PK (id); UNIQUE (dedupe_key) | (status, available_at) |
| `hotel_revisions` | hotel_id, revision, updated_at | PK (hotel_id) | (updated_at) |

How `room_nights` works:
- A booking for rooms 101 and 102 from 10 to 12 December writes four rows: (101, 10 Dec), (101, 11 Dec),
  (102, 10 Dec) and (102, 11 Dec). The check-out day is not a night.
- A second booking that wants room 101 on 11 December cannot insert (101, 11 Dec): MySQL rejects it with a
  duplicate-key error. This holds across all API workers and servers, whatever the browser checked.
- Room blocks and maintenance use the same rows (`kind = block`), so they are protected the same way.
- Past nights can be moved to an archive table later to keep the table small. Bookings keep their own dates.

The index pairs asked for map to:
- `(hotel_id, booking_date)` → `(hotel_id, booked_at)` and `(hotel_id, check_in_date)`;
- `(hotel_id, room_id, stay_date)` → the primary key of `room_nights`.

Every index is checked with `EXPLAIN ANALYZE` on the 10,000-hotel test data before it is accepted (section 9). The
plan must show an index range scan on the hotel's rows, never a full table scan.

## 4. Transaction flow: create a booking

```
1  Auth → hotel_id from the session. Validate the input: dates, rooms belong to this hotel, prices recomputed on
   the server as today.
2  BEGIN   (isolation READ COMMITTED: no gap locks; uniqueness is enforced by keys)
3  INSERT idempotency_keys (hotel_id, scope, key, request_hash, 'processing')
     · duplicate key + completed → ROLLBACK, return the stored response (same booking, no second copy)
     · duplicate key + processing → ROLLBACK, 409 "already in progress"
     · duplicate key + different request_hash → ROLLBACK, 422
4  INSERT room_nights rows, sorted by (room_id, stay_date)
     · duplicate key → ROLLBACK → 409 "room not available" (which room and which nights)
5  INSERT bookings, booking_rooms (and guests, if new)
6  If an invoice or GRC number is needed:
     UPDATE hotel_counters SET next_value = LAST_INSERT_ID(next_value + 1) WHERE (hotel, counter, period)
     → INSERT invoices / stays (UNIQUE (hotel_id, invoice_number) is the final guard)
7  INSERT payments (if an advance is paid), audit_logs, outbox (email / WhatsApp / notification / OTA push)
8  UPDATE idempotency_keys → 'completed' + response
9  UPDATE hotel_revisions SET revision = revision + 1   (last, so the per-hotel row lock is held briefly)
10 COMMIT  → only now respond 201 with the booking
   On any error, timeout or process crash before COMMIT: MySQL rolls everything back, including the idempotency row
   and the counter, so a retry with the same key is safe and invoice numbers have no gaps from failures.
   Deadlock or lock-wait timeout: retry the whole transaction up to 3 times with jitter (existing helper
   retryOnDeadlock in apps/api/src/db/mysql/pool.ts). The idempotency key makes the retry safe.
```

Other flows use the same pattern in one transaction:
- **Modify dates or room / room move:** delete this booking's `room_nights` rows, insert the new ones, update the booking.
- **Cancel:** delete the `room_nights` rows (frees the room), set the status, add an audit row and an outbox row.
- **Check-in:** change the booking's nights to `kind = stay`, insert the stay with its GRC number from `hotel_counters`,
  and the invoice and payment if needed.
- **Check-out:** finalise the invoice (unique number), release future nights on early check-out.
- **OTA and website bookings:** the same create flow. The OTA reference is unique per hotel and channel, so a
  re-delivered webhook cannot create a second booking.

## 5. Locking strategy

| Lock | Scope | Held for | Who waits |
| --- | --- | --- | --- |
| `room_nights` primary-key rows | one room, one night | until COMMIT (a few ms) | only a request for the **same room and night**, which is a real conflict and is rejected |
| `hotel_counters` row | one hotel, one counter | from step 6 to COMMIT | only the same hotel's invoice/GRC creation |
| `hotel_revisions` row | one hotel | step 9 to COMMIT (shortest) | only the same hotel's writes |
| Global app lock / `pms_state_meta` | **removed** for booking writes | — | — |

- Different hotels share no locked rows, so they run fully in parallel. The limits become CPU, disk commits per
  second and connections, which the load test measures.
- `SELECT … FOR UPDATE` over date ranges is not used. Range locks cause gap locks and deadlocks; unique keys do the
  job without them.
- `innodb_lock_wait_timeout` is lowered for booking transactions (for example 5 s), so overload fails fast with a
  clear error instead of hanging.
- Durability settings stay strict: `innodb_flush_log_at_trx_commit = 1` and `sync_binlog = 1`. Relaxing them would
  risk losing committed bookings on a crash, so they are not traded for speed.

## 6. Background queue

- The outbox row is written **inside** the booking transaction. If the booking rolls back, no message exists. If it
  commits, the message is never lost.
- A separate worker process reads due rows with `SELECT … FOR UPDATE SKIP LOCKED LIMIT 50`, sends them, marks them
  done, and retries failures with back-off. After N failures it parks them in a dead-letter status visible to the
  super admin.
- Every message has a `dedupe_key`, so a resend after a crash does not send twice.
- Email, WhatsApp, SMS and OTA providers are switched off (mocked) in every non-production environment.
- No new infrastructure is needed (no Redis) for the first version.

## 7. API and app changes (what moves where)

| Today | New |
| --- | --- |
| Admin booking create / edit / cancel / room move through `POST /api/db/sync` (whole lists) | `POST /api/bookings`, `PATCH /api/bookings/:id`, `POST /api/bookings/:id/cancel`, `POST /api/bookings/:id/move`, each with an `Idempotency-Key` header |
| Check-in inside the global lock | The same URL `POST /api/billing/stays/checkin` with the same response shape, rebuilt on the transaction flow |
| Website and OTA bookings: in-memory overlap check | The same URLs, rebuilt on the transaction flow |
| `GET /api/db/state` from the global object | Built per hotel from SQL (the read repositories already exist); optional small cache per hotel keyed by `hotel_revisions` |
| Live updates through an in-process event | The same SSE stream. Each worker watches `hotel_revisions` for its connected hotels, so all workers see every commit. |

- Response shapes the web and mobile apps use stay the same.
- For hotels moved to the new engine, `POST /api/db/sync` stops accepting the booking-related keys (bookings,
  check-ins, room status, invoices). Then a stale browser tab can no longer overwrite them.

## 8. Migration plan (no data or booking rule changes)

Order: staging copy first, then pilot hotels, then everyone. Every step is additive. Old tables are not dropped until
the owner approves, after a long safe period.

1. **Backups first:** a MySQL dump of staging, the existing MongoDB backup of v1 production, and a snapshot before
   every step. Write down and test the restore commands on a scratch database.
2. **Add the new tables** with versioned migration files (up and down), with online DDL only. No change to existing
   tables or data.
3. **Backfill** per hotel, in batches, from the existing `pms_*` JSON rows into the relational tables, and build
   `room_nights` from active bookings, stays and blocks.
   - Records that would break a rule are **not changed and not dropped**. They go to a `migration_conflicts` report:
     the same room booked twice for one night, duplicate invoice numbers, a room number that no longer exists, bad
     dates.
   - The owner decides each case.
4. **Verify**, with all of these required to match:
   - per-hotel counts (JSON vs relational) for bookings, stays, invoices and payments;
   - checksums of key fields;
   - room nights equal to nights × rooms for active bookings;
   - invoice numbers unique;
   - 100 random bookings per hotel compared field by field;
   - the existing v1 regression suites and the UI smoke test on MySQL.
5. **Compatibility projection.** During the move, each booking transaction also updates the matching `pms_*` row in
   the **same** transaction. Modules not moved yet keep reading what they read today.
6. **Feature flag per hotel.** Pilot hotels on staging first, then production pilots, then everyone.
   - Rollback = switch the flag off. Because of step 5, the old tables are already up to date.
7. **Move the remaining modules** (invoices, payments, POS, finance) the same way. Only then remove the global
   in-memory object and the global lock.
8. **v1 → v2 production cutover** is a separate approved event:
   - a short write freeze;
   - the existing verified MongoDB → MySQL copy (`migrateFromMongo`), then steps 3–4;
   - switch traffic.
   - The v1 MongoDB data is left untouched, so going back to v1 stays possible. Bookings made on v2 after the switch
     would have to be exported and replayed into v1; that is why the freeze and the checks come first.

## 9. Load test plan

**Dataset** (generated on a throw-away database `directstay_load_test`, on a test server sized like production,
never the production VPS):
- 10,000 hotels, 20–100 rooms each (about 400,000 rooms).
- 60 future days at about 40 % occupancy (about 10 million room nights, about 3 million bookings) plus some history.
- Realistic JSON sizes per record.

**Load generator:** a Node.js script on a **separate machine**. It keeps a ledger of every request and response, so
lost and duplicate bookings can be proven.

| Scenario | What | Expected |
| --- | --- | --- |
| A. Burst | 1,000 create-booking requests from 1,000 different hotels released at the same instant | all valid requests 201 |
| B. Sustained | 1,000 requests/s for 60 s, random hotels | all valid requests 201 |
| C. Same room, same night | 100 requests for one room and night in one hotel; also partly overlapping ranges and multi-room bookings | exactly one 201, the rest 409 |
| D. Retries | the same idempotency key sent 2–5 times at once and after a forced client timeout | exactly one booking per key |
| E. Mixed | 70 % different hotels, 20 % same hotel and different rooms, 10 % conflicts, plus normal read traffic | as above |
| F. Failure | kill an API worker during the run; restart the test MySQL | no partial booking, no lost committed booking |

**Report:**
- throughput (bookings/s);
- p50, p95 and p99 response time;
- errors by type (409 expected; 5xx and timeouts unexpected);
- MySQL CPU and RAM, Node CPU and RAM per worker, connection-pool waits;
- deadlocks, lock waits and lock-wait timeouts (InnoDB metrics);
- commits/s.

**Checks after every run:**
- duplicates: room nights grouped by (hotel, room, night) having more than one row must be 0;
- lost bookings: every 201 in the ledger exists in the database;
- partial bookings: every booking has all its room nights, and no room night is orphaned;
- invoice and GRC numbers unique per hotel;
- one booking per idempotency key.

**Success criteria:**
- every valid request saved;
- every conflict rejected with 409;
- 0 duplicate, 0 lost and 0 partial bookings;
- 0 unexpected 5xx;
- deadlocks retried transparently;
- the response-time target met and measured. Proposal for the owner to confirm: p95 ≤ 1 s and p99 ≤ 2 s for burst A.

## 10. Risks and decisions for the owner

| # | Risk / question | Plan |
| --- | --- | --- |
| 1 | Admin booking flows are built in the browser around whole lists. Moving them to server APIs touches the calendar, today's bookings, check-in, room move and checkout screens. | Largest piece of work. Move one flow at a time behind the per-hotel flag, with the v1 regression suites and the UI smoke test on every step. |
| 2 | **Decision:** may the same room ever be booked twice on purpose (override, overbooking)? | Default is no; the database blocks it. If yes, it needs an explicit, audited override path. |
| 3 | **Decision:** are there bookings without a room (room type only), or day-use / hourly bookings? | Room-type-only needs a counter table per type and night; day-use needs a slot model. Both must be designed before migration. |
| 4 | Existing data may already contain double bookings or duplicate invoice numbers. | Conflict report in step 3; nothing is deleted automatically. |
| 5 | Bookings refer to room **numbers**. Renamed rooms can break the mapping. | Map number → room_id per hotel during backfill; unknown numbers go to the conflict report. |
| 6 | Two write paths during the move. | Compatibility projection in the same transaction, the per-hotel flag, and stopping `db/sync` booking keys for flagged hotels. |
| 7 | Disk speed limits commits/s. A small VPS may not reach 1,000 bookings/s with strict durability. | The load test decides. It may need a dedicated database server with NVMe. Durability will not be relaxed. |
| 8 | One MySQL server is a single point of failure. | Daily dump + binary log now; a replica for failover later. |
| 9 | Live updates across several API workers. | Per-hotel revision watch first; Redis pub/sub only if needed. |
| 10 | v1 production still runs on MongoDB. | No dual writing between v1 and v2. One planned cutover with a freeze and the checks in section 8. |
| 11 | **Decision:** response-time target and the server size for production and for the load test. | The owner confirms before the load test. |

## 11. Proposed order of work (each step reviewed before the next)

1. The owner answers decisions 2, 3 and 11.
2. New tables + backfill + conflict report + verification, on a staging copy only.
3. Booking create / modify / cancel / move APIs + idempotency + counters + outbox, with tests including concurrency
   tests (same room/night, retries, deadlock retry).
4. Load-test dataset and generator. First measurement, then tuning. Report.
5. Check-in, website and OTA flows on the new engine. Frontend switched behind the per-hotel flag.
6. Remaining modules; then remove the global object and lock.
7. Production cutover, with approval.
