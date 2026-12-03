# Rules for coding agents (Claude, Codex, Antigravity)

Current goal: **module-wise restructuring of the existing, working code**. Same features, same UI, same API, same
calculations, same permissions. No new features, no redesign, no database change.

## Never

- Touch the v1 repository (`direct_stay_vps`), the production VPS or the production MongoDB.
- Send real e-mails, payments or OTA calls; deploy anything.
- Change a business rule, a calculation (billing / GST / payments / finance), an API path or response shape, a
  permission check, text the user sees, a CSS class or the layout.
- Change the database format: keep `STATE_STORAGE=document` (FULL_PMS_BACKUP). The collection storage in
  `apps/api/src/db` and `apps/api/src/migrations` is finished but switched off; leave it alone.
- Delete a feature, a tab, a button, a popup, a print format or an export, even if it looks unused.
- Hide or skip a failing test, or raise a baseline to make a check pass.
- Edit files outside the folders you own (table below). Need a change elsewhere? Write it in your final report.

## How to split a giant file (the only kind of change wanted)

Mechanical extraction, no rewriting:

1. Move a block of JSX (a tab, form, modal, drawer, table, print template) into its own component file **unchanged**:
   same markup, same classes, same handlers. Pass what it uses as props, or put shared state in a small context /
   hook inside the same feature folder.
2. Move pure helpers (formatters, calculations, filters) into `utils/*.ts` unchanged, and import them.
3. Folder layout per screen:
   ```
   features/<module>/<screen>/
     index.tsx           the screen (state + layout), re-exported under the OLD file path
     tabs/ forms/ modals/ drawers/ components/ hooks/ utils/
   ```
4. Keep the old file path working (`export { default } from './<screen>'` or re-export the named exports) so no other
   import breaks.
5. Target: no file above ~600 lines. Hooks keep the same order (React rules of hooks).
6. Billing / GST / payment / finance calculations live in `packages/shared/src/billing` and are owned by Claude. If you
   find a duplicate calculation in a screen, do not change it: list it in your report.

## Checks before every commit (all must pass)

```bash
npm ci
npm run typecheck   # no NEW type errors (baseline 92 in scripts/typecheck-baseline.json)
npm run lint        # no NEW lint problems / import cycles
npm test            # route manifest + unit tests + v1 regression tests
npm run build
```

CI (`.github/workflows/ci.yml`) also runs the UI smoke test (every sidebar screen + public pages) and the database
tests on every pushed branch. A branch is mergeable only when CI is green.

## Branches and ownership (parallel work)

| Agent | Branch | Owns (may edit) |
|---|---|---|
| Claude | `main` (merges the others after CI is green) | `apps/api/**`, `packages/shared/**`, `apps/web/src/app/**`, `apps/web/src/data/**`, `apps/web/src/shared/**`, CI, docs; web modules not listed below |
| Codex | `codex/split-front-desk-billing` | `apps/web/src/features/front-desk/**`, `apps/web/src/features/billing/**` |
| Antigravity | `antigravity/split-pos-finance-reports` | `apps/web/src/features/pos/**`, `apps/web/src/features/finance/**`, `apps/web/src/features/reports/**`, `apps/web/src/features/superadmin/**` |

Start from the latest `main`, commit small steps (one screen per commit), push your branch, and do not merge into
`main` yourself.

## Where things are

- `apps/web` React app, `apps/api` Express API (`legacy/server.ts` + `modules/*`), `packages/shared` code used by both.
- `docs/HANDOVER.md` how to run, test and continue. `docs/FEATURE_PARITY_REPORT.md` known differences.
