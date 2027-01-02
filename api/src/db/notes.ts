import type { Env, SharedNote } from '../types';

/** Notes on a piece that isn't shared are left out. Returns how many were new. */
export async function addNotes(env: Env, notes: SharedNote[]): Promise<number> {
  const run = await env.DB.prepare(
    `INSERT INTO notes (id, piece_id, at_s, text)
     SELECT n.value->>'at', pieces.id, n.value->>'t', n.value->>'text'
       FROM json_each(?1) n JOIN pieces ON pieces.id = n.value->>'piece' WHERE true
     ON CONFLICT DO NOTHING`,
  )
    .bind(JSON.stringify(notes))
    .run();
  return run.meta.changes;
}

export async function removeNote(env: Env, at: number): Promise<void> {
  await env.DB.prepare('DELETE FROM notes WHERE id = ?1').bind(at).run();
}
