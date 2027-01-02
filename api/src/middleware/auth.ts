import type { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { ApiError } from '../lib/errors';
import type { Env } from '../types';

export type App = { Bindings: Env };

/** Shorter than this could be guessed, so it counts as not set. */
export const MIN_KEY_LENGTH = 16;

/** The app is on GitHub Pages and this isn't, so browsers ask first. */
export const allowApp: MiddlewareHandler<App> = cors({
  origin: (origin, c) => ((c.env as Env).APP_ORIGINS.split(/\s+/).includes(origin) ? origin : null),
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowHeaders: ['Authorization', 'Content-Type'],
  maxAge: 86_400,
});

/** Compares hashes, so how long it takes says nothing about the key. */
export async function sameKey(given: string, real: string): Promise<boolean> {
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(given), hash(real)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]!), 0) === 0;
}

/**
 * Anyone may read the lists. Changing them takes the edit key, sent as a header
 * rather than a cookie, so no other site can make a browser send it.
 */
export const requireEditor: MiddlewareHandler<App> = async (c, next) => {
  const real = c.env.EDIT_KEY ?? '';
  if (real.length < MIN_KEY_LENGTH) throw new ApiError(503, 'EDITING_OFF', "Editing hasn't been set up yet.");
  const given = /^Bearer (.+)$/.exec(c.req.header('Authorization') ?? '')?.[1] ?? '';
  if (!(await sameKey(given, real))) throw new ApiError(401, 'WRONG_KEY', "That edit key isn't right.");
  await next();
};
