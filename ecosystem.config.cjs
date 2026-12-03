/**
 * PM2 process file for DirectStay v2 (see docs/DEPLOYMENT_GUIDE.md).
 *   pm2 start ecosystem.config.cjs            # first start
 *   pm2 reload ecosystem.config.cjs --update-env
 *   pm2 logs directstay-v2-api
 * One fork process on purpose: rate limits, the live-update streams and the state cache live in this process.
 * Do not switch to cluster mode before those move to a shared store (see docs/ARCHITECTURE.md).
 * Values here are not secrets; MONGODB_URI, SMTP and payment keys stay in .env on the server.
 */
module.exports = {
  apps: [
    {
      name: 'directstay-v2-api',
      script: 'apps/api/dist/server.cjs',
      args: '--prod',
      cwd: __dirname,
      exec_mode: 'fork',
      instances: 1,
      node_args: '--enable-source-maps --max-old-space-size=1536',
      // Restart before the VPS runs out of memory (the state cache is large; normal use is well below this).
      max_memory_restart: '1800M',
      // Graceful shutdown: SHUTDOWN_DRAIN_MS (20 s) for running requests + up to 15 s to finish pending state
      // writes + closing MongoDB. PM2's default (1.6 s) could kill the process in the middle of a write.
      kill_timeout: 45_000,
      // A crash loop backs off instead of hammering MongoDB.
      exp_backoff_restart_delay: 200,
      max_restarts: 50,
      min_uptime: '30s',
      merge_logs: true,
      time: true,
      env: {
        NODE_ENV: 'production',
        LOG_FORMAT: 'json',
        SHUTDOWN_DRAIN_MS: '20000',
      },
    },
  ],
};
