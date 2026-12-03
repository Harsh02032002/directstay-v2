# Manual Testing Guide (v2)

Run this on **your own computer** with a **test copy** of the data. Never point v2 at the production database and never
deploy it to the VPS until every section below is green.

## 0. Safety rules (built in)

- Without `DIRECTSTAY_MODE=production`, the server **refuses to start** unless the database name contains `test`,
  `local`, `sandbox`, `staging`, `dev`, `qa` or `e2e` (for example `hotel_local`).
- In that mode no real e-mail is sent (it is only printed in the server log as `[sandbox] e-mail NOT sent`), and
  every outbound HTTP call except `localhost` is blocked: Razorpay, Aiosell / OTA, WhatsApp, Gemini and webhooks.
- `tests/run-legacy.mjs --db` uses `TEST_MONGODB_URI` only, and only for a test database name.

## 1. Setup (once)

```bash
git clone https://github.com/Harsh02032002/directstay-v2.git
cd directstay-v2
npm ci
cp .env.example .env
```

Edit `.env`:

```
PORT=3100
MONGODB_URI="mongodb://127.0.0.1:27017/hotel_local"
DIRECTSTAY_MODE=
```

**Test data.** Use your existing local `hotel_local` database. To refresh it from a backup made by
`scripts/backup-state.ts`, copy the backup folder from the VPS to your PC and run:

```bash
# dry run first (changes nothing)
MONGODB_URI="mongodb://127.0.0.1:27017/hotel_local" npx tsx scripts/restore-state.ts ./db-backups/<timestamp> --full
# then apply (v2 server stopped)
MONGODB_URI="mongodb://127.0.0.1:27017/hotel_local" npx tsx scripts/restore-state.ts ./db-backups/<timestamp> --full --apply --server-stopped
```

Start v2:

```bash
npm run build && npm start        # production-like build on http://localhost:3100
# or, while changing code:
npm run dev                       # Vite dev server inside the API on http://localhost:3100
```

Check: the log shows `[sandbox] Non-production mode …` and `Server running on http://localhost:3100`.

## 2. Automated tests that need the test database

```bash
TEST_MONGODB_URI="mongodb://127.0.0.1:27017/hotel_local" node tests/run-legacy.mjs --db
# with the v2 server running on the port the tests expect (3000 / 3031), also:
node tests/run-legacy.mjs --server
```

Expected: no failures except the 9 listed in `tests/legacy-known-failures.json` (they fail in v1 too).

## 3. Click-through checklist

Log in at `http://localhost:3100/admin` with a hotel admin of the test database. Tick each line. If anything differs
from v1, note the screen, the steps and a screenshot.

### Front Desk & stays
- [ ] Dashboard room rack loads; room colours and counts match v1 for the same data.
- [ ] New Reservation → save → appears in Reservation List (All, Group, Event, Corporate segments).
- [ ] Check-in a reservation: GRC number is allocated once (no duplicate on a second check-in); ID type Aadhaar / PAN /
      Other (custom label); upload front and back photo → after check-in the photos show in Guest Profiles.
- [ ] Walk-in check-in with extra person: extra person charge is added automatically.
- [ ] Edit the tariff of an in-house stay (e.g. 8000 → 8500 → 8000) → reopen the stay: the last tariff is kept.
- [ ] In-House Guests, Today's Arrivals / Departures, Due Out Today, Stay Overview calendar show the stay.
- [ ] Checkout with an advance: advance is adjusted, the balance is correct, the invoice opens.
- [ ] Undo Checkout → the stay is in-house again, the old invoice is marked superseded and cannot be edited, payments
      are not doubled. Check out again → new invoice number in the right series.

### POS & food bill
- [ ] Room order: Dashboard → room → Add Room Order → POS opens on **Room Service with that exact room** (also for a
      stay with two or more rooms: pick the second room → the order goes to the second room).
- [ ] KOT + Bill posted to the room → the stay drawer / checkout screen shows the food bill **immediately, without
      logout**. Open a second browser tab → it updates there too within a few seconds.
- [ ] Menu item with Half / Full variants: the price of the chosen variant is billed and the name shows "(Half)".
- [ ] Table order, split bill, settle with two payment modes; KDS shows the KOT; digital menu `/digital-menu/<hotelId>`.

### Billing, invoices, payments
- [ ] GST hotel: tax invoice number uses the GST series; non-GST bill of supply uses its own series; numbers never repeat.
- [ ] Damage fine on a folio: no GST on the fine; GST on room / food is unchanged.
- [ ] Room bill and food bill can be printed separately; split payment (cash + UPI) saves both lines.
- [ ] Credit note on an invoice → amounts reverse correctly in the invoice list and the Finance Hub.
- [ ] Print: tax invoice A4, GRC, POS A4 invoice, POS receipt, PDF download.

### Finance & reports
- [ ] Finance Hub: every tab opens (Overview, Income, Expenses, Petty Cash, Cash & Bank, Payment / Receipt Voucher,
      Vendors, Owner Payments, Reimbursements, Daily Closing, P&L / GST). Room and POS payments of today appear in Income.
- [ ] Daily Collection Report (Guest Status → Collection Report) opens without a blank page; totals match the payments
      made above.
- [ ] Reports & Graphs: open each of the 28 reports once.

### Other modules
- [ ] Housekeeping (dirty rooms, tasks, Lost & Found), Inventory, HRM (directory, roles, attendance, payroll, roster,
      leaves), Users & permissions (a Reception user cannot open Finance), Property Setup, Configuration, Audit Logs.
- [ ] Channel Manager / Booking Engine screens open. OTA pushes show as blocked (sandbox), not as sent.
- [ ] Hotel Owner panel `/hotelowner`, Superadmin `/superadmin`, public site `/`, `/features/`, `/pricing/`,
      public booking `/book/<hotelId>`.
- [ ] E-mail actions (send invoice, booking confirmation) → server log shows `[sandbox] e-mail NOT sent`.

## 4. Things known to be different from v1

See FEATURE_PARITY_REPORT.md → "Known differences". In short: sandbox mode, a crashing request returns an error instead
of stopping the server, rate limits (429) and timeouts (503) at abuse level, and a session only ever sees its own hotel.
