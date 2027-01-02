# Deploying Second Hearing

Two halves:

- **The API and database** are one Cloudflare Worker, `second-hearing-api`. It fits the free plan and can go on any Cloudflare account. You deploy it from a computer signed in to that account, with [`cf`](https://developers.cloudflare.com/cf/).
- **The app** is on GitHub Pages. GitHub builds and publishes it on every push to `main`.

Do the steps in this order. **Merging before step 4 takes the live site down**, because Pages would still be looking for the old files.

Every command runs from the project root.

---

## 1. Create the database

```bash
npm install
npx cf auth login                  # as someone with access to the account it will live on
npx cf auth whoami                 # check it's the right one
npx cf d1 create --name second-hearing
```

Copy the uuid it prints into `cloudflare.config.ts`, as the `id` of `DB`. Then make the tables and add the lists:

```bash
npm run migrate:remote
```

## 2. Choose an edit key

Whoever has it can change the shared lists and use the AI lookups. It can be any length, but a short one can be guessed, and the site is public. Each browser remembers it once it's been entered, until someone presses Lock in Add.

Never put the key in this folder, because the repository is public. Write it down somewhere: Cloudflare won't show it again.

## 3. Deploy the API

The first deploy has to bring the edit key with it. This asks for the key, and keeps it in a temporary file only while it deploys:

```bash
npm run check
printf 'Edit key: '; read -r k; f=$(mktemp); printf 'EDIT_KEY=%s\n' "$k" > "$f"; npx cf deploy --secrets-file "$f"; rm "$f"
```

Later deploys keep the key, so they are just `npm run deploy`. To change it:

```bash
npx cf workers secrets update EDIT_KEY --worker second-hearing-api --type secret_text --text 'the key'
```

An account that has never had a Worker needs a workers.dev subdomain first, which is chosen once under **Workers & Pages** in the dashboard.

The address looks like `https://second-hearing-api.<subdomain>.workers.dev`. Put it in `.env.pages`, with no slash at the end, and commit that along with the database id. Then check it:

```bash
source .env.pages
curl -s $VITE_API_URL/api/health
curl -s $VITE_API_URL/api/library | head -c 300
```

**To use a domain instead**, it has to be on the same Cloudflare account. In `cloudflare.config.ts`, replace `workersDev: true` with `workersDev: false` and `domains: ['the.address']`, deploy, and put the new address in `.env.pages`.

## 4. Switch GitHub Pages to Actions

Someone with admin rights on the repository opens **Settings > Pages** and sets **Source** to **GitHub Actions**. The site that's already up stays up.

## 5. Merge

Merge to `main`. The Pages workflow builds the app and publishes it at https://trentrossouw-git.github.io/second-hearing/. Links to the old address, one folder further down, are sent on to it. Open it, and check that the pieces load and that the edit key works in Add.

---

## Running it

**Changing the app.** Push to `main`.

**Changing the API.** `npm run check && npm run deploy`. The edit key stays as it is. If a change needs both halves, deploy the API first.

**Changing the database.** Add a numbered file to `api/migrations/`, run `npm run migrate:local`, test, then `npm run migrate:remote` before deploying. Never edit a migration that has already run.

**Changing the edit key.** Repeat steps 2 and 3. Everyone using the old key has to enter the new one.

**The model.** Add > Start from a YouTube link asks YouTube for the video's title and channel, then a small model on Workers AI which piece it is. There's nothing to set up. It needs the edit key, because every lookup uses some of the account's free daily allowance of 10,000 neurons, shared with anything else on the account that uses Workers AI. One lookup takes about 5, so that's well over a thousand a day. On the free plan, once it's used up, lookups stop until 00:00 UTC and nothing is charged. On a paid plan, going over costs money.

Cloudflare retires models now and then, and lookups then stop finding anything. To change it, set `LOOKUP_MODEL` in `cloudflare.config.ts` to another text model and deploy. Some need a paid plan: [the pricing page](https://developers.cloudflare.com/workers-ai/platform/pricing/) lists them.

**Backups.** Pieces > Download as CSV has the pieces and their lists, but not the notes. D1 also keeps its own history (Time Travel), which can put the whole database back to an earlier minute, up to 7 days back on the free plan.

**Going back to the old site.** Revert the merge on `main`, then set the Pages source back to **Deploy from a branch**, `main`, `/ (root)`. The old site reads the Google Sheet, so leave that shared until you're happy.
