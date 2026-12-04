# Per-Hotel State & Per-Hotel Write Lock — Design Plan (No Code)

> Design-only plan for splitting the single in-memory PMS state and global write lock per hotel in `STATE_STORAGE=mysql` mode, while preserving exact `/api/db/state`, `/api/db/sync`, web, and mobile API contracts.

---

## 1. Why a Per-Hotel Lock Alone Is Unsafe Today

As documented in [MYSQL_PHASE2_LOCK_BENCH_REPORT.md §3](./MYSQL_PHASE2_LOCK_BENCH_REPORT.md):

1. Every API server keeps **one** shared in-memory `memStateDoc` containing every hotel's arrays (`bookings`, `checkins`, `invoices`, `rooms`, …).
2. Route handlers and write services clone (`slice()` / spread) those shared arrays and persist the full array back to `pms_app_state`.
3. Replacing `withStateWriteLock` with a per-hotel mutex while keeping the shared arrays would allow Hotel A and Hotel B to fork from the same array snapshot concurrently, causing either lost updates or spurious `409` revision conflicts.
4. Before a per-hotel lock can safely allow concurrent writes across different hotels, **the in-memory cache, revision counter, and `persist` path must also be scoped per hotel**.

---

## 2. What Must Change

### 2.1 Storage & Revision Model (MySQL)

- Add a `hotel_revisions` table: `(hotel_id VARCHAR(191) PRIMARY KEY, revision BIGINT NOT NULL DEFAULT 0, updated_at TIMESTAMP(3))`.
- Keep `pms_state_meta` (`id = 'storage'`) for **platform-wide** state keys (`packages`, `systemWebsite`, `customPages`, global SuperAdmin settings, and records with `hotel_id IS NULL` or `'SUPERADMIN'`).
- Split `MySqlStateStore` into two focused primitives:
  - `loadHotelSlice(hotelId)` / `persistHotelSlice(hotelId, slice, guardHotelRevision)` — reads/diffs/writes **only rows with `WHERE hotel_id = ?`** in tenant-scoped `pms_*` tables (`TENANT_SCOPED_STATE_KEYS` in `apps/api/src/legacy/core.ts`), atomically bumping `hotel_revisions` (`SET revision = revision + 1 WHERE hotel_id = ? AND revision = ?`) inside one InnoDB transaction.
  - `loadPlatformSlice()` / `persistPlatformSlice(slice, guardGlobalRevision)` — manages platform-wide tables (`packages`, `systemWebsite`, `pms_state_kv` settings).

### 2.2 Server Cache & Locking (`apps/api/src/legacy/core.ts` & `statePersistence.ts`)

- Replace the single global `memStateDoc` in MySQL mode with:
  - `hotelStateCache: Map<string, { data: HotelSlice; revision: number; loadedAt: number }>` (lazily loaded per hotel on first read/write, evicted with LRU/TTL if needed when hotel count grows).
  - `platformStateCache: { data: PlatformSlice; revision: number }`.
- Replace `withStateWriteLock(fn)` with:
  - `withHotelWriteLock(hotelId, fn)` for all tenant-scoped mutations (login, booking, check-in, payment, POS, checkout, expense, staff, room, OTA sync for one hotel). Two different hotels never wait on each other's mutex or InnoDB revision row.
  - `withPlatformWriteLock(fn)` for platform/SuperAdmin writes; if an operation spans both a hotel and platform (e.g., hotel approval/subscription renewal), acquire `platformLock` before `hotelLock(hotelId)` in a strict fixed order to avoid deadlocks.

### 2.3 Remaining Multi-Hotel In-Memory Consumers & Contracts

- Finish migrating any remaining handler still reading `pms_app_state` directly across all hotels (SuperAdmin cross-hotel dashboards, `/api/db/state` when `caller.role === 'SuperAdmin'`) to compose either:
  - the single requested hotel's slice + platform slice for hotel callers (no change to API JSON response), or
  - bounded SQL queries across `pms_*` for SuperAdmin summary/overview routes.
- Preserve `/api/db/sync` and SSE (`state_changed`) contracts:
  - `state_changed` events continue emitting `{ hotelIds: [hotelId], revision }` (using that hotel's `hotel_revisions.revision` for hotel-scoped clients, or a composite revision token if clients compare `expectedRevision`).
  - Frontend clients pass `_stateRevision` / `expectedRevision` unchanged.

---

## 3. Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| **Partial-state `stale revision` edge case:** if a route sends `expectedRevision` from a combined state view while another hotel bumped global revision | For hotel callers, derive `_stateRevision` returned in `/api/db/state` from `hotel_revisions[hotelId]` (`+ platformRevision` if needed, or strictly `hotel_revisions[hotelId]` for hotel mutations) so unrelated hotels never invalidate a hotel's `expectedRevision`. |
| **Lock-ordering deadlocks** on SuperAdmin endpoints touching platform + hotel(s) | Enforce canonical lock acquisition order: `platformLock` -> sorted `hotelId` list (`hotelIds.sort()`). |
| **Hidden direct readers of `memStateDoc`** across `legacy/*` and `modules/*` | Keep a TypeScript guard/adapter on `memStateDoc` during rollout (`grep memStateDoc` across `apps/api/src`) and audit every call site before turning off global `memStateDoc`. |
| **Entity ownership ambiguity (`hotel_id IS NULL` vs `'hotel-1'`)** | Audit and normalize any remaining legacy rows lacking `hotelId` via a read-only check before enabling per-hotel isolation in production. |

---

## 4. Verification & Test Plan

1. **Unit tests (`stateCodec` & `MySqlStateStore`):**
   - `persistHotelSlice('h1', ...)` touches only `h1` rows and bumps only `hotel_revisions['h1']`, leaving `'h2'` untouched and causing zero `StateWriteConflictError` between concurrent `'h1'` and `'h2'` saves.
   - Concurrent writes within `'h1'` across two store instances still raise `StateWriteConflictError` on stale `guardHotelRevision`.
2. **Contract & Regression Suites:**
   - All existing suites on 2 API servers (`run-legacy --db --server` 37/37, `test:integration` 8/8, `test:mysql`, UI smoke) passing with `STATE_DIFF_VERIFY=1` enabled.
   - Cross-hotel isolation test asserting `/api/db/state` and SSE `state_changed` for Hotel B never trigger refetches or 409 conflicts during burst writes in Hotel A.
3. **Load Benchmark (`scripts/bench/mysql-bench.ts` 50×300):**
   - Compare 20 concurrent multi-hotel check-ins **before vs after** per-hotel lock across wall time, p50/p95, throughput, and zero failed requests.
