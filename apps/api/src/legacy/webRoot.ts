import fs from 'node:fs';
import path from 'node:path';

/**
 * Folder of the web app (apps/web): its index.html is used by the Vite dev middleware and its dist/ is served in
 * production. v1 used process.cwd(); in the monorepo the API can be started from the repo root or from apps/api.
 * Override with WEB_ROOT_DIR.
 */
function findWebRoot(): string {
  const candidates = [
    process.env.WEB_ROOT_DIR,
    path.resolve(process.cwd(), 'apps/web'),
    path.resolve(process.cwd(), '../web'),
    path.resolve(process.cwd(), '../../apps/web'),
  ].filter(Boolean) as string[];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'vite.config.ts')) || fs.existsSync(path.join(dir, 'dist', 'index.html'))) {
      return fs.realpathSync(dir);
    }
  }
  return process.cwd();
}

export const WEB_ROOT = findWebRoot();
/** Monorepo root (Vite must be allowed to serve packages/shared from here). */
export const REPO_ROOT = path.resolve(WEB_ROOT, '../..');
