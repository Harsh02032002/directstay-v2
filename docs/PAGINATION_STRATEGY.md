# Pagination, Search and Sort Strategy

_Applies to every `/api/v2` list endpoint. Implemented in `apps/api/src/utils/pagination.ts`,
`apps/api/src/utils/search.ts`, `packages/shared/src/api/contracts.ts`; reference module: `modules/guests`._

## 1. Rules

| Rule | Value |
|---|---|
| Default page size | 25 |
| Allowed page sizes | 10, 25, 50, 100. Anything else → 400 (`validation_failed` / `invalid_page_size`). Never silently raised or lowered |
| Response | `{ success: true, data: [...], pagination: { page, limit, total, totalPages, hasNextPage, hasPrevPage } }` |
| Hotel filter | Always the first condition (`{ hotelId, ... }`), taken from the session, never from the request |
| Sort | `?sort=<key>&order=asc\|desc`; `<key>` must be in the endpoint's whitelist, which maps it to an indexed field. `_id` is always added as tie-breaker so pages never overlap or skip rows |
| Search | `?q=` trimmed, spaces collapsed, ignored below 2 characters, refused above 100. Escaped before use in a regex (no regex injection) |
| Date range | `?from=YYYY-MM-DD&to=YYYY-MM-DD`, both inclusive (the whole `to` day, also for ISO timestamps) |
| Projection | Lists never return heavy fields (ID photos, signatures, full folios). A detail endpoint returns the full record |
| Count | `countDocuments(filter)` on the same indexed filter, run in parallel with the page query |

## 2. Offset or cursor

| Use | Mode | Why | Lists |
|---|---|---|---|
| Screens with page numbers, totals and jump-to-page | **Offset** (`page`, `limit`) | Users expect "page 3 of 12"; hotel-filtered sets stay in the thousands, where `skip` is cheap with the right index | Reservations, stays / in-house history, guests, invoices, credit notes, expenses, vendors, inventory items, staff, housekeeping tasks, lost & found, OTA bookings |
| Endless, append-only feeds | **Cursor** (`cursor`, `limit` → `nextCursor`) | `skip` over 100k audit rows is slow and rows shift while you page; a cursor continues exactly after the last row | Audit logs, payment ledger / transactions, notifications, e-mail logs, stock movements |

Cursor format: base64url of `[sortValue, _id]` of the last row. The next page is `sortField < v OR (sortField = v AND
_id < id)` (for `desc`), served by an index on `{ hotelId, sortField, _id }`. A tampered cursor → 400 `invalid_cursor`.

## 3. Not paginated (on purpose)

| Data | Why |
|---|---|
| Room rack / room status board, room list of a hotel | The whole board is the screen; a hotel has tens to a few hundred rooms |
| Active KOT queue / KDS, open table orders | Must show every open ticket at once; the set is small and short-lived |
| Today's arrivals / departures / in-house (operational views) | Bounded by the number of rooms; filtered by date on the server |
| Dropdown masters (room types, rate plans, payment modes, menu categories) | Small reference lists, cached by React Query |

These still filter on the server (hotel, date, status) and use projections.

## 4. Search fields and indexes (per module, filled in as each module moves to v2)

| Module | Search (`q`) | Sort keys | Index |
|---|---|---|---|
| Guests (`/api/v2/guests`) ✅ | name, company, e-mail (case-insensitive "starts with"); a number of 3+ digits searches the mobile | `name`, `createdAt`, `updatedAt` | `{ hotelId, name, _id }`, `{ hotelId, updatedAt, _id }` |
| Reservations | guest name, booking id, mobile, OTA reference | check-in date, created, status | Batch 5 (`DATABASE_INDEXES.md`) |
| Invoices | invoice number, guest name, booking id | date, number, amount | Batch 5 |
| Audit logs (cursor) | action, user, entity id | time | Batch 5 |

Large sets that need "contains" search get a lower-cased search field (e.g. `search.name`) so a case-sensitive
anchored regex can use the index (`searchFilter(q, fields, { lowercased: true })`).

## 5. Frontend contract

- `useXxx({ page, limit, q, sort, order, from, to })` — the parameters are part of the React Query key, scoped by
  hotel; `placeholderData: keepPreviousData` keeps the old page visible while the next loads.
- Search input is debounced 300 ms; React Query passes an `AbortSignal`, so a newer search cancels the older request.
- Exports never page through the UI: they call the export endpoint, which streams every matching record
  (`MAX_EXPORT_ROWS` = 100 000 per export).
