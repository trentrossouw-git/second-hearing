# Second Hearing

Learn to recognise classical pieces by ear: a test each week, and games to play with them.

The app is at **https://trentrossouw-git.github.io/second-hearing/**, on GitHub Pages. The lists are in a D1 database behind a small API on Cloudflare, on the free plan.

## Layout

```
second-hearing/
├── cloudflare.config.ts     The Worker's settings: address, database, who may call it
├── vite.config.ts           Builds the app, for Cloudflare and for GitHub Pages
├── index.html               Where the app starts
├── api/                     Hono API
│   ├── migrations/          D1 schema, and the lists from the old Google Sheet
│   ├── scripts/             d1.mjs (migrations), e2e/ (tests against the real Worker)
│   ├── src/
│   │   ├── index.ts         where requests come in
│   │   ├── types.ts         Env, and every shape the API returns
│   │   ├── middleware/      which sites may call it, and the edit key
│   │   ├── routes/          library, pieces, notes, lookup
│   │   ├── lookup/          what a YouTube link is: YouTube's title, then a small AI model
│   │   ├── db/              every query
│   │   └── lib/             validation, errors
│   └── tests/               unit tests (vitest)
├── web/                     React app
│   ├── redirect.html        sends links to the app's old address on to the new one
│   └── src/
│       ├── pages/           Home, Test, Listen, Pieces, Add, and the games
│       ├── components/      the stage, the answer, notes, forms
│       ├── hooks/           fetching the lists, running actions
│       ├── data/            instruments and Wikipedia articles for known pieces
│       └── lib/             API client, router, YouTube player, marking, curtain, orchestra
├── .github/workflows/       builds and publishes the app on every push to main
└── docs/SETUP.md            deploying it, and running it
```

## Quick start (local)

```bash
npm install
cp .dev.vars.example .dev.vars
npm run migrate:local          # makes the database, with the lists in it
npm run dev                    # http://localhost:5173, app and API together
```

To try editing, type the key from `.dev.vars` into Add, which Pieces > Unlock opens.

YouTube links are only worked out with `npm run dev:ai`, which uses the real model, so run `npx cf auth login` first.

Deployment is in **[docs/SETUP.md](docs/SETUP.md)**.

## Checks

```bash
npm run check                  # types, unit tests, and both builds
npm run test:e2e               # the real Worker and a fresh local D1
```

## Changing the lists

Press **Unlock** in Pieces and enter the edit key. **Add** then appears in the menu, and everything you add, edit or delete is for everyone, and so are notes. Without the key, changes to planned pieces and notes stay in that browser.

**Add** takes a YouTube link, or several with one on each line, and fills in what each video probably is. Check it, pick who it's for, and press Add. The year and era are guesses. Tempo is for you to fill in, in beats a minute, and sets how fast the conductor goes in Timeline. Everything else is under More.

**Pieces > Download as CSV** gives you everything as a spreadsheet, which is also a backup.

## How it works

- **Reading is open to anyone**, as the sheet was, so keep private things out of it.
- **Scores stay in the browser**, along with what you've heard. They were kept under the same name before, so nobody loses theirs.
- **If the API can't be reached**, the app uses the last lists that browser saw.
- **The look** is plain CSS in `web/src/index.css`. SWAY and SPEED at the top of `web/src/lib/curtain.ts` set how much the curtain moves.

Hanken Grotesk is under the SIL Open Font License.
