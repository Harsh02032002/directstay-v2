# Security Architecture

_Status after Batch 4. ✅ = implemented and tested · 🟡 = partly · ⏳ = planned (batch named)._

## 1. Request path

```
client ─▶ Apache (TLS, proxy) ─▶ Node: request id ─▶ access log + metrics ─▶ security headers / CORS ─▶ rate limit
        ─▶ timeout ─▶ gzip ─▶ JSON body (25 MB) ─▶ operator-injection check ─▶ route
           v2 route: requireAuth ─▶ hotelScope ─▶ (requireRole) ─▶ validate (zod) ─▶ (idempotent) ─▶ handler
        ─▶ error handler (JSON, no internal details) 
```

Code: `apps/api/src/platform/install.ts`, `apps/api/src/middleware/*.middleware.ts`.

## 2. Controls

| Area | Control | Status | Where / test |
|---|---|---|---|
| Authentication | Server-side session registry (`pms_sessions` + memory); token in `x-session-token` / `Authorization: Bearer`; `?token=` only for the SSE stream | ✅ | `auth.middleware.ts`; guests + integration tests |
| Session expiry / logout | Expired or logged-out tokens refused at once on v1 and v2 routes (v2 uses the server's own registry, no cache window) | ✅ | `tests/integration/platform.test.ts` |
| Session durability | Login waits (≤ 1.5 s) until the session is stored | ✅ | `qa-backend-db-audit` (CI) |
| Tenant isolation | Hotel comes from the session only. v1 hole (session re-bound to the hotel the browser sent) closed; staff without a hotel refused | ✅ | `tests/security/tenant-isolation.test.ts`, `hotelScope.middleware.ts` |
| Authorization | `requireRole()` for server-enforced actions (metrics: SuperAdmin) | 🟡 | Per-action role checks move into each module's routes as it is refactored (Batch 8) |
| Input validation | zod schemas per v2 route (body / query / params); unknown fields dropped (cannot set `hotelId`, `_id`) | ✅ v2 · ⏳ v1 routes as they move | `validation.middleware.ts`, guests tests |
| NoSQL injection | `$`-keys refused in every query string and in auth / public / v2 bodies | ✅ | `security.middleware.ts`, platform + integration tests |
| Regex injection | Search text escaped; length-limited | ✅ | `utils/search.ts` |
| Rate limiting | Failed sign-ins 30 / 15 min / IP; 1200 calls / min / session; public 300 / min / IP; webhooks (signature-checked), media and probes exempt | ✅ | `rateLimit.middleware.ts`, platform tests |
| Client IP | `trust proxy = loopback`: only a proxy on the same machine may set `X-Forwarded-For` (no spoofing by hitting the Node port directly) | ✅ | `config/env.ts` |
| Body size | 25 MB JSON (ID photos); 413 JSON answer | ✅ | |
| Timeouts | Reads 30 s, writes / long routes 120 s; Node `requestTimeout` 120 s; MongoDB socket / pool-wait timeouts | ✅ | |
| Headers | `nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy` (camera self only), HSTS over HTTPS, no `X-Powered-By` | ✅ | |
| CORS | Allowlist via `CORS_ORIGINS` (v1 behaviour when unset; public endpoints stay open) | ✅ (set it in production) | |
| CSRF | Auth is a header token, not a cookie, so a cross-site form cannot act as the user. The only cookie (`pms_backend_active`) carries no authority | ✅ by design | |
| XSS | React escapes output; print templates escape interpolated values | 🟡 | Audit of `dangerouslySetInnerHTML` / print HTML in Batch 14 |
| Idempotency | `Idempotency-Key` on v2 writes; stored in `idempotency_keys` (TTL 30 days) and marked completed **before** the answer; v1 check-in / payments / checkout keep their existing keys | ✅ | `idempotency.middleware.ts`, guests + integration tests |
| Errors | Unknown errors answer `internal_error` with a request id; details only in the server log | ✅ | |
| Logging | Structured JSON; passwords, tokens, OTPs, API keys, cookies, Aadhaar / PAN / ID numbers, ID images and DB credentials redacted; slow-query logs carry command + collection only, never filter values | ✅ | `utils/redact.ts`, `db/mongo.ts`, platform tests |
| Secrets | Only from the environment / `.env` (never committed); `.env.example` has no values | ✅ | |
| Sandbox | Outside `DIRECTSTAY_MODE=production`: non-test DB names refused, outbound HTTP and e-mail blocked | ✅ | `legacy/sandbox.ts` tests |
| Webhooks | Signature checks in the OTA / payment gateway routes (v1 logic) | 🟡 | Review + tests in Batch 14 |
| Media | ID documents private (served only by hash to the app), uploads validated | 🟡 | Batch 9 (media module) |
| Passwords | Unsalted SHA-256, hash accepted from the client (finding S-1) | ⏳ | Batch 14: scrypt/argon2 with re-hash on login |
| Audit logging | Append-only `audit_logs` with actor, hotel, action, entity | ✅ (v1) | |

## 3. Known open items

See FEATURE_PARITY_REPORT.md "Findings": S-1 (password hashing), S-2 (v1 production still has the fixed holes).
v1 is not modified by this project.
