# Migration

Superseded. See:
- `HANDOVER.md` — current state and next steps
- `MIGRATION_PROGRESS.md` — batches and per-module status
- `OLD_TO_NEW_FILE_MAPPING.md`, `FEATURE_PARITY_REPORT.md`, `REGRESSION_TEST_RESULTS.md`, `MANUAL_TESTING_GUIDE.md`

## Side-by-side deployment (when the owner decides to try v2 in production)
1. Fresh backup: `npx tsx scripts/backup-state.ts` on the VPS.
2. Build v2 in its own folder (`/opt/directstay-v2`), `.env` with `DIRECTSTAY_MODE=production`, a different `PORT`.
3. Start it with PM2 under a new name; test it through an SSH tunnel or a temporary sub-domain.
4. Switch the Apache proxy only after the manual checklist passes; keep v1 running to switch back.
