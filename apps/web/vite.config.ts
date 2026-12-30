import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {createRequire} from 'module';
import {defineConfig, type Plugin} from 'vite';
import {nightTheme} from './build/nightTheme';

// The Downloads path is a junction to D:. Vite otherwise compares C: and D: and
// emits index.html with an absolute file name, which Rollup rejects.
const root = fs.realpathSync(__dirname);

// Firebase scripts for the push service worker are served from our own origin
// (/firebase/*.js) instead of gstatic.com, so push works on networks that block it.
const FIREBASE_SW_FILES = ['firebase-app-compat.js', 'firebase-messaging-compat.js'];
function firebaseSwScripts(): Plugin {
  const req = createRequire(import.meta.url);
  const dir = path.dirname(req.resolve('firebase/package.json'));
  const read = (name: string) => fs.readFileSync(path.join(dir, name));
  return {
    name: 'directstay-firebase-sw-scripts',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = (request.url || '').split('?')[0].replace(/^\/firebase\//, '');
        if (!request.url?.startsWith('/firebase/') || !FIREBASE_SW_FILES.includes(name)) return next();
        response.setHeader('Content-Type', 'application/javascript');
        response.end(read(name));
      });
    },
    generateBundle() {
      for (const name of FIREBASE_SW_FILES) this.emitFile({type: 'asset', fileName: `firebase/${name}`, source: read(name)});
    },
  };
}

export default defineConfig(() => {
  return {
    root,
    plugins: [react(), tailwindcss(), nightTheme(), firebaseSwScripts()],
    resolve: {
      alias: {
        '@': root,
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            // Rollup otherwise emits 100+ tiny (~1 KB) per-icon chunks when icons are
            // shared across lazy route chunks, causing multi-wave HTTP/1.1 waterfalls.
            if (
              id.includes('/node_modules/lucide-react/') ||
              id.includes('\\node_modules\\lucide-react\\')
            ) {
              return 'lucide-icons';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  };
});
