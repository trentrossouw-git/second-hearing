import { Hono } from 'hono';
import { z } from 'zod';
import { logError } from '../lib/errors';
import { parseBody } from '../lib/validate';
import { describe, isUsedUp } from '../lookup/describe';
import { videoDetails } from '../lookup/youtube';
import { requireEditor, type App } from '../middleware/auth';
import type { Lookup } from '../types';

export const lookupRoutes = new Hono<App>();
// Each lookup uses some of the account's daily AI allowance, so it isn't open to everyone.
lookupRoutes.use(requireEditor);

const videoSchema = z.object({ yt: z.string("That doesn't look like a YouTube link.").regex(/^[\w-]{11}$/, "That doesn't look like a YouTube link.") });

/** What a video probably is. Nothing is saved: the person checks it and adds it. */
lookupRoutes.post('/', async (c) => {
  const { yt } = await parseBody(c, videoSchema);
  const video = await videoDetails(c.env, yt);
  // Without the model the link and the video's title are still worth having.
  let guess: Lookup['guess'] = null;
  let problem = "Couldn't work out the piece. Fill it in below.";
  try {
    guess = await describe(c.env, video);
  } catch (e) {
    logError('describe_failed', e);
    if (isUsedUp(e)) problem = 'Today’s free lookups are used up. Fill it in below, or try again tomorrow.';
  }
  return c.json({ video, guess, problem: guess ? '' : problem } satisfies Lookup);
});
