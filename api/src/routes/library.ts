import { Hono } from 'hono';
import { readLibrary } from '../db/library';
import type { App } from '../middleware/auth';

export const libraryRoutes = new Hono<App>();

/** Public, as the sheet was. */
libraryRoutes.get('/', async (c) => c.json(await readLibrary(c.env)));
