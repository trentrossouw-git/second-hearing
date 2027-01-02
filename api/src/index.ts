import { Hono } from 'hono';
import { ApiError, logError } from './lib/errors';
import { allowApp, requireEditor, type App } from './middleware/auth';
import { libraryRoutes } from './routes/library';
import { lookupRoutes } from './routes/lookup';
import { noteRoutes } from './routes/notes';
import { pieceRoutes } from './routes/pieces';
import type { Env } from './types';

const app = new Hono<App>();

app.onError((err, c) => {
  if (err instanceof ApiError) return c.json(err.toBody(), err.status as 400);
  logError('request_failed', err);
  return c.json({ error: { code: 'FAILED', message: 'Something went wrong. Try again.' } }, 500);
});

app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'No such route.' } }, 404));

app.use('/api/*', allowApp, async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Cache-Control', 'no-store');
});

// Liveness. Free of any data.
app.get('/api/health', (c) => c.json({ ok: true, service: 'second-hearing-api' }));

// Whether an edit key works, for the app to check before keeping it.
app.get('/api/editor', requireEditor, (c) => c.json({ editor: true }));

app.route('/api/library', libraryRoutes);
app.route('/api/pieces', pieceRoutes);
app.route('/api/notes', noteRoutes);
app.route('/api/lookup', lookupRoutes);

export default { fetch: app.fetch } satisfies ExportedHandler<Env>;
