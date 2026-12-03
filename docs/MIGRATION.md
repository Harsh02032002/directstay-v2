# Moving a module from v1 to v2 (checklist)

v1 (`direct_stay_vps`) stays live. Modules move one at a time ("strangler" pattern). Both apps use the **same
MongoDB database and the same login sessions** (`pms_sessions`), so users do not notice the switch.

## For each module
1. **Read the v1 code** for the module (routes in `server.ts`, logic in `src/server/*`, screen in `src/pms-integrated/*`
   or `src/components/*` — use the one that is actually rendered, see v1 `docs/ARCHITECTURE_PLAN.md`).
2. **Shared rules first:** move pure business logic (calculations, validation) into `packages/shared` with tests.
3. **API module** in `apps/api/src/modules/<name>/`:
   - `<name>.repository.ts` — MongoDB only. Use the same collection/document shape as v1 unless a migration says otherwise.
   - `<name>.service.ts` — rules; throws `HttpError`; returns `WriteResult` (`{ ok, data, changes }`) and calls
     `events.publish(hotelId, [collections])` after every write.
   - `<name>.routes.ts` — HTTP only. Mount it in `app.ts` under `/api/v2/<name>`.
   - `<name>.test.ts` — in-memory repository + real HTTP calls (see `guests.test.ts`).
4. **Web feature** in `apps/web/src/features/<name>/`:
   - `api.ts` — `useXxx()` query hooks with query key = collection name, mutations invalidate that key.
   - one file per page / tab / dialog; no server data copied into `useState`.
   - add the route in `app/router.tsx` and set `migrated: true` in `app/navigation.ts`.
5. `npm run check` (typecheck + tests + build) must pass; CI runs it on every push.
6. Test against a copy of the data (`hotel_local`), never production.
7. **Switch traffic** for that module only (Apache): `/api/v2/<name>` → v2 API, and the v1 sidebar link → v2 page.
   Keep the v1 code until the v2 module has run in production for a while; then delete it from v1.

## Suggested order
guests (done) → audit-logs → media → rooms/housekeeping → POS → stays (check-in/out) & billing → payments →
finance → reports → OTA → auth/onboarding → superadmin/owner portals.

## Deploying v2 next to v1 (VPS)
```
cd /opt && git clone <v2 repo> directstay-v2 && cd directstay-v2
cp .env.example .env    # set MONGODB_URI (same DB as v1), PORT=4000
npm ci && npm run build
pm2 start apps/api/dist/index.cjs --name directstay-api-v2
```
Apache (inside the existing VirtualHost, before the v1 `/` proxy):
```
ProxyPass        /api/v2/ http://127.0.0.1:4000/api/v2/
ProxyPassReverse /api/v2/ http://127.0.0.1:4000/api/v2/
ProxyPass        /api/events http://127.0.0.1:4000/api/events flushpackets=on
Alias /v2 /opt/directstay-v2/apps/web/dist     # static frontend (add SPA fallback to index.html)
```
