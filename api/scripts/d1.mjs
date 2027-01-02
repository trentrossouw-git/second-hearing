#!/usr/bin/env node
/**
 * The database from the command line, through `cf`. Used by the
 * end-to-end tests, and by itself to apply migrations:
 *
 *   node api/scripts/d1.mjs migrate --local|--remote
 */

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** cf goes by id rather than name. cloudflare.config.ts is the one place it's written down. */
export function databaseId() {
  const id = /bindings\.d1\(\{[^}]*\bid: '([0-9a-f-]{36})'/.exec(readFileSync(join(ROOT, 'cloudflare.config.ts'), 'utf8'));
  if (!id) throw new Error("Couldn't find the database id in cloudflare.config.ts.");
  return id[1];
}

/** cf works on the real thing unless told otherwise, so every caller has to say which. */
export function where({ local, persistTo }) {
  if (typeof local !== 'boolean') throw new Error('Say whether this is local.');
  return local ? ['--local', ...(persistTo ? ['--persist-to', persistTo] : [])] : [];
}

/** Runs one statement and gives back its rows as objects. */
export function sql(text, target) {
  const run = spawnSync('npx', ['cf', 'd1', 'raw', databaseId(), '--sql', text, ...where(target)], {
    encoding: 'utf8',
    cwd: ROOT,
  });
  let out;
  try {
    out = JSON.parse(run.stdout);
  } catch {
    throw new Error(run.stderr || run.stdout || run.error?.message || 'cf failed.');
  }
  if (run.status || !Array.isArray(out)) throw new Error(out.error?.message ?? (run.stderr || run.stdout));
  const { columns = [], rows = [] } = out.at(-1).results ?? {};
  return rows.map((row) => Object.fromEntries(columns.map((name, n) => [name, row[n]])));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2);
  const local = args.includes('--local');
  if (command !== 'migrate' || local === args.includes('--remote')) {
    console.error('Usage: node api/scripts/d1.mjs migrate --local|--remote');
    process.exit(1);
  }
  const persistTo = args.includes('--persist-to') ? args[args.indexOf('--persist-to') + 1] : undefined;
  const run = spawnSync(
    'npx',
    ['cf', 'd1', 'migrations', 'apply', databaseId(), '--dir', 'api/migrations', ...where({ local, persistTo })],
    { stdio: 'inherit', cwd: ROOT },
  );
  process.exit(run.status ?? 1);
}
