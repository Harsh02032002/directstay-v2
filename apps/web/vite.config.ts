import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In development the API runs separately (npm run dev:api, port 4000); Vite forwards /api to it.
// In production the web build is plain static files served by Apache/nginx, which proxies /api to the API.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: true } } },
  build: { outDir: 'dist', sourcemap: true },
});
