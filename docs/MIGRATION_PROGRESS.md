# Migration Progress

Status legend: ✅ done · 🟡 migrated as-is, refactor pending · ⏳ not started

**Approach.** Each module is first moved as-is with an automated lift-and-shift, so behaviour stays identical. It is
then refactored inside v2, with the regression tests re-run after every step. Nothing was rewritten by hand, so no
module, tab, button, popup or print format can be lost in the move. Section 3 lists what "refactor pending" means.

## 1. Batches

Order follows the restructuring spec (§23): safety → contracts → data layer → shared UI → modules → migration →
performance → security → integration. Every batch: tests, verify, commit, docs.

| Batch | Scope | Status | Commit | Notes |
|---|---|---|---|---|
| 1 | Lift-and-shift: every v1 file into `apps/web`, `apps/api`, `packages/shared`; sandbox; CI | ✅ | `82cc616` | 216 files, 0 unresolved imports, 212 byte-identical; UI identical (92-screen smoke) |
| 2 | API: 122 routes out of `server.ts` into 25 modules; state / persistence in `legacy/core.ts` | ✅ | `444479d` | Route-by-route verification (REGRESSION_TEST_RESULTS.md §3) |
| 2a | Async route errors no longer crash the server | ✅ | `ac3c690` | v1 production still has the crash |
| 3 | **Safety net**: the 9 failing v1 tests fixed (stale expectations), DB + server tests in CI against a throw-away MongoDB (37/37), security tests, ESLint + import-cycle gates | ✅ | `fb1743c` … `9c35f5e` | Real bugs found and fixed: checkout popup hook crash, cross-hotel session re-binding, staff-without-hotel login, non-durable login session |
| 4 | **API platform**: shared contracts (`success` envelope, pagination meta, list query schema), zod validation, central errors, request ids + structured logs + metrics, slow API / query detection, MongoDB pool + timeouts + monitoring, rate limits, timeouts, security headers + CORS allowlist, NoSQL-injection guard, gzip, idempotency middleware, OpenAPI + generated API docs, health / readiness, graceful shutdown, PM2 config | ✅ | this batch | Reference module `/api/v2/guests` (paged, search, sort, idempotent create). Installed into the running server, so v1 routes get it too |
| 5 | **Collection storage (built, NOT switched on)**: `db/collections.ts` (55 state arrays → `pms_*` collections), lossless codec (`db/stateCodec.ts`), `CollectionStateStore` (per-record deltas, revision check, transactions), storage marker that stops a server started in the wrong format, migrations 001–010 with verify / rollback / lock / snapshot (`npm run migrate`, test DBs only, never at startup) | ✅ checkpoint | this batch | Default stays `STATE_STORAGE=document`: Atlas keeps using FULL_PMS_BACKUP unchanged. Cut-over deferred by the owner until separately tested. CI runs the v1 + integration suites in both modes |
| 6 | v2 list endpoints (paged / search / sort) for every list module; finance summary aggregations | ⏳ | — | |
| 7 | Frontend data layer (`apiClient`, `queryClient`, `queryKeys`, `liveSync`, hooks), shared UI kit, route-level code splitting with chunk-error retry, module error boundaries | ⏳ | — | |
| 8+ | Module refactors: Front Desk → POS → Billing & Payments → Finance & Reports → remaining → owner / superadmin panels → public site | ⏳ | — | One file per tab / dialog; services + repositories; React Query |
| 12 | DB migration rehearsal on a copy of production data | ⏳ | — | Owner's go-ahead needed |
| 13–15 | Performance baseline + load tests, security hardening (S-1), full integration / E2E | ⏳ | — | No capacity claims without measurements |

## 2. Per module

Old = v1 path (`direct_stay_vps`). New = v2 path. API = route module in `apps/api/src/modules`. Tests = automated
tests covering it (see REGRESSION_TEST_RESULTS.md). Parity = smoke / identical-code result.

| Module | Status | Old files | New files | API | Tests | Parity | Notes |
|---|---|---|---|---|---|---|---|
| Authentication (login, logout, sessions, POS hand-off, forgot password OTP) | 🟡 | `components/LoginView.tsx`, `server.ts` /api/auth | `features/auth/LoginView.tsx` | `auth/auth.routes.ts` (8) | smoke `/login`, `/admin`, `/superadmin`, `/hotelowner` | ✅ identical | Sessions shared with v1 (`pms_sessions`) |
| Dashboard & Room Rack | 🟡 | `pms-integrated/modules/DashboardModule.tsx`, `components/DashboardView.tsx`, `utils/dashboardMetrics.ts` | `features/dashboard/*` | `state/state.routes.ts` | `dashboard-sidebar` (fails in v1 too), smoke | ✅ | `DashboardView` is the unused duplicate |
| Front Desk (reservation list, group / event, self service, services) | 🟡 | `components/FrontDeskView.tsx`, `pms-integrated/modules/FrontDeskModule.tsx` | `features/front-desk/FrontDeskView.tsx`, `FrontDeskModule.tsx` | `billing`, `bookings`, `guest-services` | `reservation-list`, `room-transfer-services-nav`, smoke | ✅ | FrontDeskView is 9.6k lines: split per tab next |
| Reservations | 🟡 | `components/ReservationView.tsx`, `pms-integrated/components/QuickAddBookingModal.tsx`, `utils/reservationHelpers.ts` | `features/front-desk/*` | `bookings/bookings.routes.ts` | `reservation-list`, smoke | ✅ | |
| Check-In (incl. guest ID upload, GRC) | 🟡 | `components/CheckInFormView.tsx`, `QuickCheckInModal.tsx`, `utils/checkInExtraCharges.ts` | `features/front-desk/*` | `billing` (`/api/billing/stays/checkin`), `grc` | `checkin-extra-charges`, `extra-pax-auto-calc`, `checkin-grc-hk-services`, `test-back-dated-checkin`, smoke | ✅ | 13k lines: split into form sections next |
| In-House Guests / Today's Arrivals & Departures | 🟡 | `components/TodayBookingsView.tsx`, FrontDeskView tabs | `features/front-desk/TodayBookingsView.tsx` | `state` | `inhouse-checkout-date-filter` (fails in v1 too), smoke | ✅ | |
| Stay Overview (calendar) | 🟡 | `components/CalendarBookingView.tsx` | `features/front-desk/CalendarBookingView.tsx` | `state` | `calendar-booking` (hard-coded past date, fails in v1 too), smoke | ✅ | |
| Checkout / Undo Checkout | 🟡 | `pms-integrated/components/CheckoutClearanceModal.tsx`, `EditCheckoutModal.tsx`, `utils/undoCheckoutLifecycle.ts` | `features/front-desk/*`, `packages/shared/src/billing/undoCheckoutLifecycle.ts` | `billing` (`checkout/finalize`, `revise`, `undo`) | `test-phase5-payments-undo-sync` (DB) | ✅ | |
| Guest Profiles | 🟡 | `components/GuestUserListView.tsx`, `utils/customGuestsApi.ts`, `guestIdProfile.ts`, `guestCascadeDelete.ts` | `features/guests/*` | `guests/customGuests.routes.ts` (4) + `/api/v2/guests` (5: paged list, detail, create, update, delete) | api guests tests (11), integration (idempotency in MongoDB), smoke | ✅ | Reference v2 module: schema → routes (defineRoute + OpenAPI) → service → repository. The screen still uses the v1 routes until Batch 8 |
| Room Management (rooms, categories, rate plans, amenities, building & floor, blocked rooms) | 🟡 | `components/RoomManagementView.tsx`, `rooms/BuildingFloorView.tsx` | `features/rooms/*` | `pms-modules`, `state` | `invoice-gst-and-rooms-view`, smoke | ✅ | `RoomManagementModule` is the unused duplicate |
| POS (terminal, room service, tables, KDS, history, menu, reports, digital menu, QR standee) | 🟡 | `pms-integrated/modules/PosModule.tsx`, `StandalonePosLayout.tsx`, `AddRoomOrderModal.tsx`, `components/DigitalMenuView.tsx`, `utils/posA4Invoice.ts`, `posConfigHelpers.ts` | `features/pos/*` | `pos/pos.routes.ts` (3) | `pos-billing` (37/38, #38 fails in v1 too), `pos-separate-interface`, `qr-standee-self-service`, smoke `/pos`, `/digital-menu` | ✅ | PosModule 9.4k lines: split per sub-tab next. Legacy `PosView` + `components/pos/*` kept in `features/pos/legacy-pos-view` (unused in v1 too) |
| Menu Management / KOT / Room Service / Food Billing | 🟡 | inside PosModule, `utils/posBilling.ts` | `features/pos/PosModule.tsx`, `packages/shared/src/billing/posBilling.ts` | `pos`, `billing` | `pos-billing` | ✅ | |
| Room Billing / Invoice Management / Credit notes | 🟡 | `pms-integrated/modules/InvoiceModule.tsx`, `components/InvoiceView.tsx`, `InvoicePreviewModal.tsx`, `EditInvoiceModal.tsx`, `RecordPaymentDrawer.tsx` | `features/billing/*` | `invoices` (4), `billing` (9), `payments` (2) | `invoice-gst-and-rooms-view`, `test_bill_calculator`, `test-phase4-invoice-lifecycle` (DB) | ✅ | Two live copies (InvoiceModule + InvoiceView), as in v1: unify next |
| Finance Hub (overview, income, expenses, petty cash, cash & bank, vouchers, vendors, owner payments, reimbursements, daily closing, P&L / GST) | 🟡 | `pms-integrated/modules/FinanceModule.tsx`, `components/CashHandoverView.tsx`, `utils/financeHubBilling.ts` | `features/finance/*`, `modules/finance/*` | `finance/finance.routes.ts` (10) | `test-financial-reconciliation`, `test-dashboard-and-finance-hub-reconciliation`, `test-phase6-finance-and-tariff` (DB), smoke (11 tabs) | ✅ | |
| Daily Collection Report & all reports (28 in the catalogue) | 🟡 | `pms-integrated/modules/ReportsModule.tsx`, `ReportsHub.tsx`, `components/ReportsView.tsx`, `DailyReportView.tsx`, `DailyCollectionSheet.tsx`, `utils/reportsCatalog.ts` | `features/reports/*` | `reports/reports.routes.ts` (7), `cron` | `reporting-dates`, `reports-catalog` (fails in v1 too), `test_additional_sheet_features`, smoke | ✅ | |
| Inventory | 🟡 | `pms-integrated/modules/InventoryModule.tsx`, `components/InventoryView.tsx` | `features/inventory/*` | `pms-modules` | smoke | ✅ | Two live copies, as in v1 |
| Housekeeping (+ dirty rooms, room tasks) | 🟡 | `pms-integrated/modules/HousekeepingModule.tsx`, `components/DirtyRoomsPanel.tsx`, `RoomTasksDrawer.tsx` | `features/housekeeping/*` | `state` | `stay-housekeeping`, `checkin-grc-hk-services`, smoke | ✅ | |
| Lost & Found | 🟡 | `pms-integrated/components/LostAndFoundWorkspace.tsx` | `features/lost-and-found/*` | `state` | smoke | ✅ | |
| HRM / Staff Management / Users & Permissions | 🟡 | `components/StaffManagementView.tsx`, `hrm/*`, `pms-integrated/utils/rbacPermissions.ts` | `features/staff/*`, `app/rbacPermissions.ts` | `state`, `auth` | `test-staff-and-users-suite`, `test-hrm-administration-suite` (fails in v1 too), smoke (6 tabs) | ✅ | |
| OTA / Channel Manager / Booking Engine | 🟡 | `pms-integrated/modules/OtaManagerModule.tsx`, `AiosellChannelPanel.tsx`, `PublicBookingModule.tsx` | `features/ota/*`, `features/public-booking/*` | `ota/ota.routes.ts` (23, incl. webhooks) | `verify-ota-complete` (needs running API), smoke | ✅ | Outbound OTA calls blocked in sandbox |
| Hotel Settings (profile, tax, payment modes, WhatsApp, shifts, coupons, master setup, properties, policies) | 🟡 | `components/ProfileSettingsView.tsx`, `profile/*`, `PolicyManager.tsx` | `features/settings/*` | `hotels` (3), `state` | `test-configuration-submodules`, smoke (7 tabs) | ✅ | |
| Subscription Management | 🟡 | `components/MembershipRenewalCheckout.tsx`, `SubscriptionInvoiceModal.tsx` | `features/subscription/*` | `subscriptions` (2) | smoke | ✅ | Payments blocked in sandbox |
| Hotel Owner Panel | 🟡 | `components/HotelOwnerView.tsx` | `features/owner/*` | `tenant`, `state` | smoke `/hotelowner` | ✅ | |
| Superadmin Panel | 🟡 | `components/SuperAdminHub.tsx` | `features/superadmin/*` | `superadmin`, `system`, `state` | smoke `/superadmin` | ✅ | 9.7k lines |
| Public Website (+ SEO pages, blog, sitemap, robots) | 🟡 | `components/FrontWebsitePrototype.tsx`, `utils/seoManager.ts`, `scripts/sync-build.mjs` | `features/public-site/*`, `apps/web/scripts/sync-build.mjs` | `public` (7), robots / sitemap in `legacy/server.ts` | smoke (13 public pages) | ✅ | |
| Public Booking | 🟡 | `components/HotelPublicBookingPage.tsx` | `features/public-booking/*` | `public` | smoke `/book/hotel-1` | ✅ | |
| Email & Notifications (bell, drawer, SSE stream, e-mail templates, daily sales e-mail) | 🟡 | `components/NotificationBellAndDrawer.tsx`, `utils/emailService.ts`, `pmsEmailDispatcher.ts`, `server/dailySalesEmailScheduler.ts` | `features/notifications/*`, `modules/email/email.service.ts`, `jobs/dailySalesEmail.job.ts` | `email` (13), `notifications` (8) | sandbox test (e-mail not sent) | ✅ | E-mails only logged in sandbox |
| Audit Logs | 🟡 | `pms-integrated/modules/AuditLogsModule.tsx`, `ServerAuditLogsPanel.tsx`, `server/auditLogStore.ts` | `features/audit-logs/*`, `modules/audit-logs/*` | `audit-logs` (4) | smoke | ✅ | |
| Recycle Bin (deleted folder) | 🟡 | `components/DeletedFolderView.tsx` | `features/recycle-bin/*` | `state` | — | ✅ code identical | Not in the sidebar tree |
| Travel Agents / Corporate clients | 🟡 | `components/TravelAgentManagerView.tsx` | `features/front-desk/TravelAgentManagerView.tsx` | `state` | smoke | ✅ | |
| Guest Services (create / allocate) | 🟡 | FrontDeskView tab | `features/front-desk/*` | `guest-services` (3) | smoke | ✅ | |
| AI analysis | 🟡 | `server.ts` /api/ai | `modules/ai/ai.routes.ts` | `ai` (1) | asyncErrors test | ✅ | Crash fixed in v2 only |
| Media (ID photos, images) | ✅ | `server/mediaStore.ts` | `modules/media/media.repository.ts` | `/api/media/:hash` | — | ✅ | |
| Backup & restore | ✅ | `scripts/backup-state.ts`, `restore-state.ts` | `scripts/*` | — | — | ✅ | |

## 3. What "refactor pending" means for each 🟡 module

1. **API:** the routes are in their module, but they still read and write the shared in-memory state through
   `legacy/core.ts`. Next: a `<area>.service.ts` that holds the business rules and a `<area>.repository.ts` that does all
   MongoDB access. `guests` already works this way (`/api/v2/guests`).
2. **Web:** screens still get their data as props from `App.tsx` / `IntegratedAdminPmsHub.tsx`. Next:
   React Query hooks in `apps/web/src/data/queries/` per module, and screens read by id. This removes the
   "only after logout" class of bugs.
3. **Big files:** split into one file per tab or dialog (FrontDeskView, CheckInFormView, PosModule, FinanceModule,
   SuperAdminHub, ReservationView).
4. **Duplicates:** InvoiceModule / InvoiceView, ReportsModule / ReportsView, InventoryModule / InventoryView and
   DashboardModule / TodayBookingsView become one implementation each. Unused copies are deleted: DashboardView,
   FrontDeskModule, PosView + `legacy-pos-view`, FinanceView, ExpenseView, HousekeepingView, OtaManagerView,
   RoomManagementModule, StaffModule, NotificationsModule, ProfileSettingsModule, FrontWebsite, SignaturePadInput,
   SupabaseDatabaseCard.

Every step must keep `npm test`, the UI smoke and the route manifest green.
