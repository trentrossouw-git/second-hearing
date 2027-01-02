# Second Hearing

Learn to recognise classical pieces by ear: a test each week, and games to play with them.

The app is at **https://trentrossouw-git.github.io/second-hearing/second-hearing/**, on GitHub Pages. The lists are in a D1 database behind a small API on Cloudflare, on the free plan.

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
│   ├── redirect.html        sends the top of the Pages site to the app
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

To try editing, type the key from `.dev.vars` into Add > Shared lists.

YouTube links are only worked out with `npm run dev:ai`, which uses the real model, so run `npx cf auth login` first.

Deployment is in **[docs/SETUP.md](docs/SETUP.md)**.

## Checks

```bash
npm run check                  # types, unit tests, and both builds
npm run test:e2e               # the real Worker and a fresh local D1
```

## Changing the lists

**With the edit key**, in Add > Shared lists, what you add, edit or delete is for everyone, and so are notes. **Without it**, changes stay in that browser. If you enter the key later, Add offers to share what was only there.

**Start from a YouTube link**, also with the edit key, fills in the form with what the video probably is. Check it before adding: the year, era and instruments are guesses.

**Paste rows** takes rows copied from any spreadsheet, or CSV, with column names. Piece and Composer are needed. Week, Year, Era, YouTube, Start, End, Lead, Instruments, Wikipedia, Recording and Tempo are optional. Rows with a Week go on the plan. A piece needs a YouTube link before it's played.

**Pieces > Download as CSV** gives you everything as a spreadsheet, which is also a backup.

## How it works

- **Reading is open to anyone**, as the sheet was, so keep private things out of it.
- **Scores stay in the browser**, along with what you've heard. They were kept under the same name before, so nobody loses theirs.
- **If the API can't be reached**, the app uses the last lists that browser saw.
- **The look** is plain CSS in `web/src/index.css`. SWAY and SPEED at the top of `web/src/lib/curtain.ts` set how much the curtain moves.

Hanken Grotesk is under the SIL Open Font License.
