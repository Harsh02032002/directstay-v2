# DirectStay PMS — v2

Separated **frontend** (`apps/web`), **backend** (`apps/api`) and **shared rules** (`packages/shared`).
Modules are moved here from v1 one at a time — see `docs/MIGRATION.md`; the target design is in `docs/ARCHITECTURE.md`.

```
apps/
  api/   Express API — src/modules/<area>/{routes,service,repository,test}.ts, realtime (SSE), jobs
  web/   React + Vite — src/app (router, layout), src/data (API client, cache, live sync), src/features/<area>
packages/
  shared/  types + business rules used by both sides (ID validation, billing, dates)
```

## Run locally
```bash
npm install
cp .env.example .env          # set MONGODB_URI (use a test database, never production)
npm run dev:api               # http://localhost:4000
npm run dev:web               # http://localhost:5173 (proxies /api to the API)
```

## Before every push
```bash
npm run check                 # typecheck + tests + build (CI runs the same)
```

## Rules
1. One page/tab/dialog per file; one copy of each screen.
2. Server data only through `apps/web/src/data` hooks — never copied into component state.
3. API layers: routes (HTTP) → service (rules) → repository (MongoDB).
4. Every write returns `{ ok, data, changes }` and publishes a live-sync event.
5. Business calculations live in `packages/shared` and have tests.
