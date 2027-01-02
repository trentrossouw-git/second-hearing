import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';

// Two builds come from here. `cf dev` and `cf build` run the app and the Worker
// together, with the Worker's settings from cloudflare.config.ts. `--mode pages`
// builds only the app, for GitHub Pages.
export default defineConfig(({ mode }) => ({
  publicDir: false,
  // Pages serves the site from a folder, so every address in it is relative.
  base: mode === 'pages' ? './' : '/',
  plugins: [
    // The end-to-end tests keep their database apart from yours.
    mode !== 'pages' && cloudflare(process.env.E2E_STATE ? { persistState: { path: process.env.E2E_STATE } } : {}),
    react(),
  ],
  server: { port: 5173 },
  build: { sourcemap: false, ...(mode === 'pages' ? { outDir: 'web/dist' } : {}) },
}));
