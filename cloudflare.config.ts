import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './api/src/index.ts' with { type: 'cf-worker' };

/**
 * One Worker: it answers /api/* and, like Repertoire, carries a copy of the app.
 * The address people use is still GitHub Pages (.github/workflows/pages.yml),
 * which calls this one from outside, so APP_ORIGINS says who may.
 *
 * `npm run dev` runs the app and the API together at http://localhost:5173.
 */
export default defineConfig(({ mode }) => ({
  worker: {
    name: 'second-hearing-api',
    compatibilityDate: '2026-09-01',
    entrypoint,

    assets: {
      // Without this, a wrong /api address gets the app's page instead of an error.
      runWorkerFirst: ['/api/*'],
    },

    // The API's address is https://second-hearing-api.<account's subdomain>.workers.dev,
    // so this works on any Cloudflare account, with no domain needed. The app
    // finds it through .env.pages, the only place the address is written down.
    workersDev: true,

    observability: { enabled: true, headSamplingRate: 1 },

    env: {
      // api/scripts/d1.mjs reads the id from here. This one is a placeholder
      // until the database exists: docs/SETUP.md, step 1.
      DB: bindings.d1({ name: 'second-hearing', id: '00000000-0000-4000-8000-000000000000' }),

      // Pages allowed to call the API from a browser, separated by spaces.
      APP_ORIGINS: bindings.text('https://trentrossouw-git.github.io'),

      // Whoever has this can change the shared lists. docs/SETUP.md, step 2.
      EDIT_KEY: mode === 'e2e' ? bindings.text('end-to-end-edit-key') : bindings.secret(),
    },
  },
}));
