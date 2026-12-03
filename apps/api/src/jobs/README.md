Scheduled jobs (daily sales email, subscription alerts, nightly backup) live here — one file per job,
started from `src/index.ts`. They call module services; they never contain business rules themselves.
