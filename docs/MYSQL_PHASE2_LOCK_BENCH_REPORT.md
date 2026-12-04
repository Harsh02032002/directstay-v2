# MySQL Phase 2 — steps 4–6 (write path, mirrors, benchmark)

Date: 2026-12-04 · Branch: `feature/mysql-phase2-lock-bench` (from `feature/mysql-migration` `e3417e6`) · Not
deployed, not merged. Steps 1–3 (typed columns, relation check / FKs, SQL read paths) are on
`antigravity/mysql-phase2`.

## 1. Summary

| Step | Status |
| --- | --- |
| 4. Per-hotel write lock | **Not done as written — not safe yet** (§3). Did the part that actually costs time: a save now does work in proportion to the records that changed, not to all hotels' records. |
| 5. Stop mirror writes in MySQL mode | **Not done** — mirror tables are still read in MySQL mode (§4). The handoff rule says to stop them only once nothing reads them. |
| 6. Benchmark | **Done** — script `scripts/bench/mysql-bench.ts`, results below and in `docs/mysql/bench/`. |

Check-in on a large database (50 hotels, 45,000 bookings/check-ins/invoices, 18.9 MB state), same machine, same
data:

| Measure | Before | After |
| --- | --- | --- |
| Check-in, one hotel, sequential — p50 | 261.6 ms | **101.2 ms** (2.6× faster) |
| Check-in, one hotel, sequential — p95 | 558.7 ms | 395.1 ms |
| 20 check-ins at once in 20 different hotels — total time | 4,506 ms | **1,977 ms** |
| — per request p50 | 2,768 ms | 1,190 ms |
| — throughput | 4.4 / s | **10.1 / s** (0 failed) |
| Storage part of one save (`persist`, CPU profile) | ~51 ms | ~12 ms |

Reads were already fast and did not change (p50: app state load 13 ms, booking list 3 ms, guest list 2–3 ms,
finance hub 80–110 ms, login 4 ms).

## 2. What changed (step 4 work)

Profiling showed check-in time was almost all CPU in one Node.js process: every save serialised **every record of
every hotel** to JSON to find the few that changed (`diffRecords` in `apps/api/src/db/stateCodec.ts`, used by the
MySQL and the MongoDB-collections stores).

1. **Unchanged objects are not serialised again.** State updates replace a changed record with a new object
   (mutations work on `slice()` copies; v1's targeted update already relies on this). The store remembers the object
   it last wrote for each record; the same object again means the same content.
2. **Arrays are aligned by object identity.** The store keeps a snapshot of the array it last wrote. The next save
   walks both arrays, skips records that are the same object in the same place and only examines the small windows
   that changed (a new check-in at the top, a booking replaced in the middle, a deleted record). The positions of
   records outside the windows are kept; the window is placed between its unchanged neighbours.
3. **Falls back to the full diff** whenever the shortcut cannot prove it gives the same result: duplicate ids near
   a change, positions that would need renumbering, a large change, or no snapshot (first save after start).

No routes, API responses, business logic or stored formats changed. Storage rows are identical to before.

### Safety net

- `STATE_DIFF_VERIFY=1` (now on in all three CI DB jobs): every save also runs the full diff and **fails** if the
  result differs in any record, id, position, write or delete, or if a record was changed in place (same object,
  new content — which would make the shortcut miss it).
- Unit tests (`apps/api/src/db/stateCodec.test.ts`, 5 new): 1,500 random saves (inserts, deletes, replacements,
  moves, prepends, duplicate ids, records without id), each compared with the full diff and decoded back from the
  written rows — always identical to the in-memory array.
- Full suites on MySQL with verify mode on both servers: 0 mismatches, 0 in-place changes.

## 3. Why there is no per-hotel lock yet (step 4 as written)

- The server keeps **one** state object for all hotels. Bookings, check-ins, invoices… of every hotel are in the same
  arrays, and every route reads and replaces those arrays. With a lock per hotel, two hotels could build their new
  arrays from the same old array at the same time and one would silently drop the other's change (lost update).
  The database revision check would turn that into 409 errors instead of data loss, but users would see failures.
- The time is spent in CPU work on one Node.js thread, so a finer lock would not run two check-ins in parallel
  anyway. Making each save cheaper (§2) is what increased throughput (4.4 → 10.1 check-ins/s).
- A real per-hotel lock needs the state split per hotel (each hotel's records loaded and saved on their own, with a
  per-hotel revision) — the larger refactor described in the handoff. It is a separate step and should follow
  Antigravity's SQL read paths (step 3), because those remove most of the code that needs all hotels in memory.

## 4. Mirror tables (step 5)

`syncAllDomainCollections` still copies changed records to the mirror tables (`doc_bookings`, `doc_invoices`, …).
They are still read in MySQL mode, so stopping the copy now would break these endpoints:

| Reader | Tables |
| --- | --- |
| `apps/api/src/modules/tenant/tenant.routes.ts` | rooms, bookings, invoices, expenses, staff |
| `apps/api/src/modules/hotels/hotels.routes.ts`, `superadmin/superadmin.routes.ts`, `invoices/invoices.routes.ts` | hotels, packages |
| `apps/api/src/legacy/serverNotifications.ts` | notifications |
| `apps/api/src/legacy/server.ts` (line ~259) | invoices |

The legacy test `test-phase7` also checks that a check-in appears in the `checkins` mirror. Next step: move these
readers to the state / SQL read paths (step 3), then switch the mirror copy off in MySQL mode only. The copy costs
about 19 ms per check-in today.

## 5. Where the remaining check-in time goes (CPU profile, 10 check-ins)

| Part | Per check-in |
| --- | --- |
| Mirror copy (`syncAllDomainCollections` → `diffCollectionRecords`) | ~19 ms |
| Check-in business logic (`changedForHotel` in the stays module) | ~13 ms |
| Storage diff + MySQL transaction | ~12 ms |
| Media offload scan (`offloadDataUris`) | ~7 ms |
| Garbage collection, HTTP, JSON | rest |

The p95 (395 ms) comes from the first check-ins after start (JIT warm-up and the first full diff without a
snapshot); later ones are 70–130 ms.

## 6. Tests run (local, MySQL 8.0, two API servers on one database, `STATE_DIFF_VERIFY=1`)

| Check | Result |
| --- | --- |
| Legacy DB suites (`run-legacy.mjs --db --server`) | 37 / 37 PASS |
| Security + integration (`npm run test:integration`, `TEST_STORAGE=mysql`) | 8 / 8 PASS, 0 skipped |
| MySQL storage tests (`npm run test:mysql`) | 5 / 5 PASS |
| Unit tests | shared 12 / 12, api 60 / 60 PASS |
| Typecheck / lint | no new errors / no new problems |
| Verify-mode errors in server logs | 0 |

The MongoDB modes (`document`, `collections`) use the same diff code; they run in CI with verify mode on.

## 7. How to reproduce the benchmark (local throw-away database only)

```
mysql -e "DROP DATABASE IF EXISTS directstay_bench_test; CREATE DATABASE directstay_bench_test"
npm run build:legacy -w @directstay/api
npx tsx scripts/bench/mysql-bench.ts --mysql "mysql://root@127.0.0.1:3306/directstay_bench_test" \
  --hotels 50 --history 300 --concurrent 20 --port 3010 --out bench.json
```

The script refuses database names that do not contain `bench` or `test`, generates the hotels/rooms/history, starts
its own server on that database and stops it afterwards. Raw results: `docs/mysql/bench/50x300-*.json`
(1 = before, 2 = reference skip only, 3 = reference skip + aligned diff).

## 8. Combined with steps 1–3 (`feature/mysql-phase2`)

`antigravity/mysql-phase2` (`8e0493d`, its CI green) merged into this branch without conflicts (no shared code on
the write path). On the merged code, locally, verify mode on: legacy 37/37, integration 8/8, MySQL storage tests
8/8 (3 new from steps 1–3), unit 12/12 + 60/60, typecheck/lint clean, `check-relations` runs, 0 verify errors.

Benchmark, same data (`docs/mysql/bench/50x300-4-combined-steps-1-6.json`):

| Measure | Phase 1 | Steps 1–6 |
| --- | --- | --- |
| Check-in p50 / p95 | 261.6 / 558.7 ms | **97.1** / 391.3 ms |
| 20 hotels at once — total / throughput | 4,506 ms / 4.4 per s | **1,807 ms / 11.1 per s** (0 failed) |
| Booking list p50 (now SQL with pagination) | 3.1 ms | 10 ms |
| Finance hub p50 | 109 ms | 91 ms |
| Writing 45,000 records into an empty database | 5.9 s | 32.5 s |

The last row is the one-time copy (migration / seed): the typed generated columns and their indexes are computed
for every row. Plan a longer maintenance window for the production copy and measure it in the staging rehearsal.

## 9. Follow-up: no per-save copies (`feature/mysql-phase2-perf`)

- The fast diff no longer copies the record index (one map entry per record, 45,000 here) on every save: it returns
  the changes and applies them in place **only after the write is stored** (`RecordDiff.commit()`, called by both
  stores when they accept the new state). A failed write leaves the index untouched (new unit test), and the stores
  already reload from the database after a failure.
- `offloadDataUris` (inline images → media URLs, runs on every save) copies an array or object only from the first
  changed value on, so large unchanged arrays are no longer re-allocated per save (new unit tests).

Same data (`docs/mysql/bench/50x300-5-no-copy.json`): check-in p50 97.1 → **92.7 ms**; 20 hotels at once
1,807 → 1,763 ms, per request p50 1,190 → 970 ms, 11.3 per s, 0 failed. Tests on MySQL with verify mode: legacy
37/37, integration 8/8, MySQL 8/8, unit 12/12 + 71/71, typecheck/lint clean, 0 verify errors.
