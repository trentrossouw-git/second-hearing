import { Hono } from 'hono';
import { z } from 'zod';
import { addPieces, removePiece, savePiece } from '../db/pieces';
import { parseBody, pieceIdSchema, pieceSchema } from '../lib/validate';
import { requireEditor, type App } from '../middleware/auth';

export const pieceRoutes = new Hono<App>();
pieceRoutes.use(requireEditor);

const manySchema = z.object({
  pieces: z
    .array(z.intersection(z.object({ id: pieceIdSchema }), pieceSchema))
    .min(1, 'There are no pieces there.')
    .max(500, 'That is more than 500 pieces. Add them in parts.'),
});

pieceRoutes.post('/', async (c) => {
  const { pieces } = await parseBody(c, manySchema);
  return c.json(await addPieces(c.env, pieces, Date.now()), 201);
});

pieceRoutes.put('/:id', async (c) => {
  const id = await parseBody({ req: { json: async () => c.req.param('id') } }, pieceIdSchema);
  await savePiece(c.env, { id, ...(await parseBody(c, pieceSchema)) }, Date.now());
  return c.json({ saved: true });
});

pieceRoutes.delete('/:id', async (c) => {
  await removePiece(c.env, c.req.param('id'));
  return c.json({ deleted: true });
});
