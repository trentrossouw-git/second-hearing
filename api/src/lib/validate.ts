import { z } from 'zod';
import { ERAS } from '../types';
import { ApiError } from './errors';

const text = (max: number) => z.string().trim().max(max, 'That is too long.');
const seconds = z.number().int().min(0).max(86_400);

export const pieceIdSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "That isn't a piece's id.").max(300);

/** "Plan" and "Wildcards" are what the app calls being on the plan and on no list. */
const listName = text(40).refine((n) => n !== '' && !n.includes(',') && !/^(plan|wildcards)$/i.test(n), {
  error: 'Choose another name for that list.',
});

export const pieceSchema = z
  .object({
    title: text(200).min(1, 'Add the name of the piece.'),
    composer: text(100).min(1, 'Add the composer.'),
    year: text(40).default(''),
    era: z.enum(['', ...ERAS], 'Choose an era from the list.').default(''),
    week: z.number('Week is a number.').int().min(1, 'Weeks go from 1 to 53.').max(53, 'Weeks go from 1 to 53.').nullable().default(null),
    yt: z.string().regex(/^([\w-]{11})?$/, "That doesn't look like a YouTube link.").default(''),
    start: seconds.default(0),
    end: seconds.default(0),
    lead: text(200).default(''),
    inst: text(300).default(''),
    wiki: text(300).default(''),
    recording: text(200).default(''),
    bpm: z.number().min(0).max(400).default(0),
    lists: z.array(listName).max(20).default([]),
  })
  .refine((p) => p.week !== null || p.lists.length > 0, { error: 'Give it a week or a list.' });

export type PieceInput = z.output<typeof pieceSchema>;

/** The JSON body, checked. Anything else is a 400 that says what was wrong. */
export async function parseBody<S extends z.ZodType>(
  c: { req: { json: () => Promise<unknown> } },
  schema: S,
): Promise<z.output<S>> {
  const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    throw new ApiError(400, 'INVALID_BODY', parsed.error.issues[0]?.message ?? 'Invalid body');
  }
  return parsed.data;
}
