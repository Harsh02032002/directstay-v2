# DirectStay PMS — v2

Separated **frontend** (`apps/web`), **backend** (`apps/api`) and **shared rules** (`packages/shared`).
The complete v1 app has been migrated here (see `docs/HANDOVER.md`); modules are now refactored one at a time
(`docs/MIGRATION_PROGRESS.md`). Target design: `docs/ARCHITECTURE.md`.

```
apps/
  api/   Express API — src/modules/<area>/*.routes.ts (+ service / repository), src/legacy (bootstrap, shared state),
         src/realtime (SSE), src/jobs
  web/   React + Vite — src/app (shell), src/data (API client, React Query, live sync), src/features/<area>, src/shared
packages/
  shared/  types + business rules used by both sides (billing, GST, invoice numbering, payments, dates, print)
tests/     legacy (v1 regression tests), e2e (UI smoke)
```

## Run locally
```bash
npm ci
cp .env.example .env          # MONGODB_URI must be a TEST database (e.g. .../hotel_local) — production is refused
npm run dev                   # whole app on http://localhost:$PORT (API + Vite dev server)
```
Outside production (`DIRECTSTAY_MODE` empty) e-mails are not sent and outbound HTTP (payments, OTA) is blocked.

## Before every push
```bash
npm run check                 # typecheck (no new errors) + tests + build (CI also runs the UI smoke)
```

## Rules
1. One page/tab/dialog per file; one copy of each screen.
2. Server data only through `apps/web/src/data` hooks — never copied into component state.
3. API layers: routes (HTTP) → service (rules) → repository (MongoDB).
4. Every write returns `{ ok, data, changes }` and publishes a live-sync event.
5. Business calculations live in `packages/shared` and have tests.
