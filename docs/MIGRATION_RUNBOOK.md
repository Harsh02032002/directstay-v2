# DirectStay PMS — Collection Storage Migration Runbook

> **IMPORTANT SAFETY RULES**
> - **Do NOT execute this runbook against production MongoDB Atlas or the live VPS.**
> - `STATE_STORAGE=document` remains the default in code and in production.
> - First rehearse the full cycle on a **copy of production** provided by the owner in a **separate test cluster / test database** (whose database name contains `test`, `staging`, `sandbox`, `local`, `dev`, `qa`, or `e2e`).
> - Switching production to `STATE_STORAGE=collections` is strictly the owner's decision, performed later during a planned maintenance window with a fresh backup.
> - Never trigger real payments, real guest/owner emails, or live OTA channel pushes during rehearsal.

---

## Overview

DirectStay v2 supports two state storage modes controlled by `STATE_STORAGE`:

1. **`document` (default, v1-compatible):** All hotel state lives in a single document: `pms_app_state` (`_id: "FULL_PMS_BACKUP"`).
2. **`collections` (optional, opt-in):** Each state entity array lives in its own prefixed collection (`pms_hotels`, `pms_rooms`, `pms_bookings`, `pms_checkins`, `pms_invoices`, `pms_pos_orders`, etc.), non-array/unknown keys live in `pms_state_kv`, and revision/marker metadata lives in `pms_state_meta`. `FULL_PMS_BACKUP` is left frozen as the pre-migration copy until rollback exports changes back to it.

The server checks `pms_state_meta._id = "storage"` on startup and refuses to start (`StorageModeMismatchError`, exit code `1`) if `STATE_STORAGE` does not match the database's active storage mode.

---

## Rehearsal on a Copy of Production (Separate Test Cluster)

Set a shell variable pointing **only** to the owner-provided copy in the separate test cluster (verify the hostname and database name twice before running any command):

```bash
export REHEARSAL_MONGODB_URI="mongodb+srv://<test-user>:<test-pass>@<separate-test-cluster>/directstay_rehearsal_test?retryWrites=true&w=majority"
export BACKUP_DIR="./rehearsal-backups"
```

Confirm no application server is currently writing to the rehearsal database before starting migrations.

### Step 1 — Take a Full Read-Only Backup

Creates `<BACKUP_DIR>/<timestamp>/<collection>.ejson.gz` + `manifest.json` without writing to MongoDB:

```bash
MONGODB_URI="$REHEARSAL_MONGODB_URI" BACKUP_DIR="$BACKUP_DIR" npx tsx scripts/backup-state.ts
```

Verify the backup output prints `✅ Backup complete` and inspect `manifest.json` to confirm `stateRevision` and document counts look right.

### Step 2 — Check Initial Migration Status

```bash
npm run migrate -- status --uri "$REHEARSAL_MONGODB_URI"
```

Expected: migrations `001-create-collections` through `010-activate-collection-storage` are listed as `pending`.

*(Optional dry-run preview before writing anything)*:

```bash
npm run migrate -- up --dry-run --uri "$REHEARSAL_MONGODB_URI"
```

### Step 3 — Run Migrations (`001`–`010`)

Copies every state domain from `FULL_PMS_BACKUP` into `pms_*` collections, saves an automatic in-DB snapshot in `pms_state_snapshots`, verifies every migration, and activates `collections` mode in `pms_state_meta`:

```bash
npm run migrate -- up --uri "$REHEARSAL_MONGODB_URI"
```

Expected: all 10 migrations print `✔ 001-create-collections` through `✔ 010-activate-collection-storage` with exit code `0`.

### Step 4 — Verify Applied Migrations (Read-Only)

```bash
npm run migrate -- verify --uri "$REHEARSAL_MONGODB_URI"
```

Expected: every migration prints `✔` and exits `0`.

### Step 5 — Compare Collections Against `FULL_PMS_BACKUP` (Read-Only)

Performs a key-by-key, hotel-by-hotel, record-by-record hash comparison between the new collections and the frozen `FULL_PMS_BACKUP`:

```bash
npm run migrate -- compare --uri "$REHEARSAL_MONGODB_URI"
```

Expected: prints `✔ identical` and exits `0`.

*(Optional status check)*:

```bash
npm run migrate -- status --uri "$REHEARSAL_MONGODB_URI"
```

Expected: all 10 migrations show `applied`.

### Step 6 — Verify Storage-Mode Safety Guard

Confirm a server accidentally started in `document` mode refuses to touch the migrated database:

```bash
STATE_STORAGE=document MONGODB_URI="$REHEARSAL_MONGODB_URI" PORT=3099 node apps/api/dist/server.cjs --prod
```

Expected: exits immediately with code `1` and logs a message containing `keeps the state in per-entity collections`.

### Step 7 — Run the App with `STATE_STORAGE=collections`

Build first (if not already built):

```bash
npm ci
npm run build
```

Start the server against the rehearsal database in `collections` mode (keep external email/OTA/payment gateways disabled or in test mode):

```bash
STATE_STORAGE=collections MONGODB_URI="$REHEARSAL_MONGODB_URI" PORT=3000 node apps/api/dist/server.cjs --prod
```

Confirm startup logs show `(state storage: collections)` and verify health/readiness:

```bash
curl -sf http://127.0.0.1:3000/api/health
curl -sf http://127.0.0.1:3000/api/ready
```

### Step 8 — Manual Verification Checklist (in `collections` Mode)

Open the rehearsal app in a browser (`http://127.0.0.1:3000`) and verify:

1. **Authentication & Tenant Isolation:** Sign in as SuperAdmin and as a hotel Admin; confirm only the hotel's own data loads.
2. **Dashboard & Room Rack:** Room counts, statuses, occupancy KPIs, and revenue figures match pre-migration values.
3. **Front Desk End-to-End:** Create a test reservation or walk-in check-in, add a payment or extra charge, finalize checkout, and revise checkout. Hard-refresh the browser and confirm all values persist identically.
4. **POS & Food Billing:** Open POS, inspect existing menu items/orders, create a test order, and verify totals.
5. **Invoices & Print Preview:** Open existing historical invoices and the newly created test invoice; verify invoice numbering, GST/Non-GST breakdowns, and print preview.
6. **Finance & Reports:** Check Daily Collection Sheet, Daily Report, Finance Hub summary, and Opening/Closing cash balances.
7. **Restart Durability:** Stop the server cleanly (`SIGTERM` / `Ctrl+C`), confirm `process.shutdown_complete` in logs, start it again with `STATE_STORAGE=collections`, and confirm the test booking/invoice created above is still present.

### Step 9 — Stop Server and Roll Back to `document` Mode

Stop the `collections`-mode server cleanly first (`SIGTERM`, wait for `process.shutdown_complete`):

```bash
kill -TERM <server_pid>
```

Run `rollback-storage` (equivalent to `down --to 001`). This snapshots the old `FULL_PMS_BACKUP` to `pms_state_snapshots`, exports all changes made while running in `collections` mode back into `FULL_PMS_BACKUP`, verifies the exported document matches the collections key-for-key, clears the `pms_*` state collections, and sets the storage marker back to `document`:

```bash
npm run migrate -- rollback-storage --uri "$REHEARSAL_MONGODB_URI"
```

Expected: prints `↩ 010-activate-collection-storage` (with `exported` metadata when writes occurred) down to `↩ 002-migrate-hotels-users`, and exits `0`.

### Step 10 — Verify App Works Again in `document` Mode

Start the server in the default `document` mode:

```bash
STATE_STORAGE=document MONGODB_URI="$REHEARSAL_MONGODB_URI" PORT=3000 node apps/api/dist/server.cjs --prod
```

Confirm:
1. Startup logs show `(state storage: document)`.
2. `curl -sf http://127.0.0.1:3000/api/ready` returns HTTP 200.
3. Open the UI in a browser and confirm all pre-migration data **plus** the test records created during Step 8 are present and intact in `document` mode.

---

## Future Production Switch (Owner Decision Only — Later)

Do **not** execute until the rehearsal above has passed cleanly and the owner approves a scheduled maintenance window:

1. Put the app in maintenance mode / stop all running API workers cleanly (`SIGTERM`, confirm `process.shutdown_complete`) so nothing writes to `FULL_PMS_BACKUP` during migration.
2. Take a fresh full backup with `scripts/backup-state.ts` (and verify an Atlas snapshot exists).
3. Run migrations with explicit production confirmation flags (`DIRECTSTAY_MODE=production` and `--confirm-production`):
   - `DIRECTSTAY_MODE=production npm run migrate -- up --confirm-production`
   - `DIRECTSTAY_MODE=production npm run migrate -- verify --confirm-production`
   - `DIRECTSTAY_MODE=production npm run migrate -- compare --confirm-production`
4. Set `STATE_STORAGE=collections` in the production environment configuration and start the API workers.
5. Verify `/api/health`, `/api/ready`, login, dashboard, and one read/write check.
6. If any issue occurs, stop all workers, run `DIRECTSTAY_MODE=production npm run migrate -- rollback-storage --confirm-production`, set `STATE_STORAGE=document`, and restart the workers.
