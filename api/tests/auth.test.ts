import { describe, expect, it } from 'vitest';
import worker from '../src/index';
import type { Env } from '../src/types';

const ask = (env: Partial<Env>, key?: string) =>
  worker.fetch(
    new Request('https://api.test/api/editor', { headers: key ? { Authorization: `Bearer ${key}` } : {} }),
    { APP_ORIGINS: 'https://app.test', ...env } as Env,
    {} as ExecutionContext,
  );

describe('the edit key', () => {
  it('lets in the right key and nothing else', async () => {
    expect((await ask({ EDIT_KEY: 'short' }, 'short')).status).toBe(200);
    const env = { EDIT_KEY: 'sixteen-letters-or-more' };
    expect((await ask(env, 'sixteen-letters-or-more')).status).toBe(200);
    for (const key of [undefined, 'sixteen', 'sixteen-letters-or-morE', 'sixteen-letters-or-more ']) {
      // Spaces at the end of a header are trimmed on the way in, so the last one is the right key.
      expect((await ask(env, key)).status, key).toBe(key?.endsWith(' ') ? 200 : 401);
    }
  });

  it('keeps editing off when it is missing or empty', async () => {
    for (const EDIT_KEY of [undefined, '']) expect((await ask({ EDIT_KEY }, EDIT_KEY)).status).toBe(503);
  });
});
