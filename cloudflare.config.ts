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
  // Trent's Cloudflare account. Commands here go to it, whoever is logged in.
  accountId: 'd224b56df118cef4fdb18fd1924fc5d3',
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
      // api/scripts/d1.mjs reads the id from here.
      DB: bindings.d1({ name: 'second-hearing', id: '5542ed64-316d-45f1-80c1-4eef9e8e2c6e' }),

      // Pages allowed to call the API from a browser, separated by spaces.
      APP_ORIGINS: bindings.text('https://trentrossouw-git.github.io'),

      // Whoever has this can change the shared lists. docs/SETUP.md, step 2.
      EDIT_KEY: mode === 'e2e' ? bindings.text('end-to-end-edit-key') : bindings.secret(),

      // Works out which piece a YouTube link is, on the account's free daily
      // allowance. There's no local copy, and `cf dev` won't start with it unless
      // you're logged in, so `npm run dev` leaves it out and `npm run dev:ai`
      // has it. The end-to-end tests use stand-ins.
      ...(mode === 'e2e' && {
        AI_TEST_URL: bindings.text('http://127.0.0.1:5175/ai'),
        YOUTUBE_TEST_URL: bindings.text('http://127.0.0.1:5175'),
      }),
      ...(mode !== 'e2e' && mode !== 'development' && { AI: bindings.ai() }),
      // Has to be one the free plan may use. docs/SETUP.md, "The model".
      LOOKUP_MODEL: bindings.text('@cf/google/gemma-4-26b-a4b-it'),
    },
  },
}));
