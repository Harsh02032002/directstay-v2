# Deployment Guide (v2)

> **Nothing in this guide has been run against production.** v2 is not deployed. Follow it only with the owner's
> go-ahead, after the manual checklist (MANUAL_TESTING_GUIDE.md) passes on a test copy of the data.

## 1. Shape

| Part | Runs as | Notes |
|---|---|---|
| API (`apps/api/dist/server.cjs`) | One PM2 **fork** process (`ecosystem.config.cjs`) | Also serves the built web app unless Apache serves `apps/web/dist` itself |
| Web (`apps/web/dist`) | Static files | Hashed assets cached for a year; `index.html` never cached (so a deploy is picked up and stale chunks reload) |
| MongoDB | Atlas (unchanged) | Pool 50, timeouts set in `config/env.ts` |

One process on purpose: rate limits, live-update streams and the state cache live in memory. Cluster mode needs those
moved to a shared store first.

## 2. Build

```bash
npm ci
npm run check          # typecheck + lint + tests + build (the same gates as CI)
```

## 3. Environment (`.env` on the server, never committed)

| Variable | Production value |
|---|---|
| `DIRECTSTAY_MODE` | `production` (anything else = sandbox: test DBs only, no e-mail / payments / OTA) |
| `DIRECTSTAY_SANDBOX_ALLOW_EMAIL` | `true` = in sandbox mode, send e-mail for real (SMTP_* / EMAIL_WEBHOOK_URL); payments, OTA, WhatsApp stay blocked |
| `MONGODB_URI` | the Atlas URI |
| `PORT` | e.g. `3005` (behind Apache) |
| `CORS_ORIGINS` | `https://directstay.online,https://www.directstay.online` |
| `TRUST_PROXY` | `loopback` (Apache on the same machine) |
| SMTP / payment / OTA keys | as in v1 |

All other platform settings have safe defaults (`.env.example`).

## 4. PM2

```bash
pm2 start ecosystem.config.cjs          # first time
pm2 reload ecosystem.config.cjs --update-env
pm2 save
```

`kill_timeout` is 45 s: on reload the server stops taking requests, finishes running ones (`SHUTDOWN_DRAIN_MS`,
20 s), closes live streams (browsers reconnect after 3 s), waits up to 15 s for pending state writes, closes MongoDB
and exits. `max_memory_restart` 1800 MB. Logs are JSON lines (`pm2 logs directstay-v2-api`); every line carries
`requestId`, and `hotelId` when known.

## 5. Apache (reverse proxy)

```apache
ProxyPreserveHost On
ProxyTimeout 130
# Live updates (Server-Sent Events): no buffering, no compression, long timeout. Must come BEFORE "ProxyPass /api"
# (the first matching rule wins).
ProxyPassMatch "^/api/(notifications/stream|v2/events)(.*)$" "http://127.0.0.1:3005/api/$1$2" flushpackets=on timeout=86400
SetEnvIf Request_URI "^/api/(notifications/stream|v2/events)" no-gzip=1
ProxyPass        /api http://127.0.0.1:3005/api
ProxyPassReverse /api http://127.0.0.1:3005/api
# Everything else (web app) — or serve apps/web/dist directly with the cache headers below
ProxyPass        / http://127.0.0.1:3005/
ProxyPassReverse / http://127.0.0.1:3005/
RequestHeader set X-Forwarded-Proto "https"
```

If Apache serves `apps/web/dist` itself:

```apache
<FilesMatch "\.(js|css|woff2|png|jpg|svg|webp)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
</FilesMatch>
<Files "index.html">
    Header set Cache-Control "no-store, no-cache, must-revalidate"
</Files>
```

Nginx equivalent for the stream: `proxy_buffering off; proxy_read_timeout 24h;` (the server also sends
`X-Accel-Buffering: no`).

## 6. Health checks

| URL | Use |
|---|---|
| `/api/health/live` | Uptime monitor: restart only if this fails |
| `/api/ready` | Deploy check / load balancer: 200 only when MongoDB answers and the server is not shutting down |
| `/api/v2/system/metrics` (SuperAdmin) | p95 per route, slow queries, pool, memory, event-loop delay |

## 7. Side-by-side cut-over (when approved)

1. Backup: `scripts/backup-state.ts` (and an Atlas snapshot).
2. Start v2 on a new port with PM2 under its own name; v1 keeps running.
3. Test v2 through an SSH tunnel / temporary sub-domain with the manual checklist.
4. Switch the Apache `ProxyPass` port to v2; `apachectl graceful`.
5. Watch `/api/ready`, the logs and the metrics for an hour.

Rollback: switch the port back to v1 and `apachectl graceful` (ROLLBACK_GUIDE.md, written with Batch 12).
