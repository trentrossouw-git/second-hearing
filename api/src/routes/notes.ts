import { Hono } from 'hono';
import { z } from 'zod';
import { addNotes, removeNote } from '../db/notes';
import { parseBody, pieceIdSchema } from '../lib/validate';
import { requireEditor, type App } from '../middleware/auth';

export const noteRoutes = new Hono<App>();
noteRoutes.use(requireEditor);

const notesSchema = z.object({
  notes: z
    .array(
      z.object({
        piece: pieceIdSchema,
        t: z.number().int().min(0).max(86_400),
        text: z.string().trim().min(1, 'Write something first.').max(300, 'That note is too long.'),
        at: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
      }),
    )
    .min(1)
    .max(1000),
});

noteRoutes.post('/', async (c) => c.json({ added: await addNotes(c.env, (await parseBody(c, notesSchema)).notes) }, 201));

noteRoutes.delete('/:at{[0-9]+}', async (c) => {
  await removeNote(c.env, Number(c.req.param('at')));
  return c.json({ deleted: true });
});
