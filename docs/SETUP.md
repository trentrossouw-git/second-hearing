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

Whoever has it can change the shared lists. It has to be 16 characters or more. This makes a good one:

```bash
openssl rand -base64 24
```

Put `EDIT_KEY=<the key>` in a file **outside this folder**, because the repository is public. Keep the key in a password manager too: Cloudflare won't show it again.

## 3. Deploy the API

```bash
npm run check
npx cf deploy --secrets-file <that file>
```

Delete the file afterwards. An account that has never had a Worker needs a workers.dev subdomain first, which is chosen once under **Workers & Pages** in the dashboard.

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

Merge to `main`. The Pages workflow builds the app and publishes it at the same address as before. Open it, and check that the pieces load and that the edit key works in Add.

---

## Running it

**Changing the app.** Push to `main`.

**Changing the API.** `npm run check && npm run deploy`. The edit key stays as it is. If a change needs both halves, deploy the API first.

**Changing the database.** Add a numbered file to `api/migrations/`, run `npm run migrate:local`, test, then `npm run migrate:remote` before deploying. Never edit a migration that has already run.

**Changing the edit key.** Repeat steps 2 and 3. Everyone using the old key has to enter the new one.

**Backups.** Pieces > Download as CSV has the pieces and their lists, but not the notes. D1 also keeps its own history (Time Travel), which can put the whole database back to an earlier minute, up to 7 days back on the free plan.

**Going back to the old site.** Revert the merge on `main`, then set the Pages source back to **Deploy from a branch**, `main`, `/ (root)`. The old site reads the Google Sheet, so leave that shared until you're happy.
