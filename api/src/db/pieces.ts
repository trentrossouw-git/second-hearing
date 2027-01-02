import type { PieceInput } from '../lib/validate';
import type { AddResult, Env } from '../types';

export type IdentifiedPiece = PieceInput & { id: string };

// Each statement takes the whole batch as one JSON array, so adding 200 pieces
// is as many queries as adding one.

const INSERT = `
  INSERT INTO pieces (id, title, composer, year, era, week, youtube, start_s, end_s, lead, instruments, wikipedia, recording, tempo, updated_at)
  SELECT value->>'id', value->>'title', value->>'composer', value->>'year', value->>'era', value->>'week', value->>'yt',
         value->>'start', value->>'end', value->>'lead', value->>'inst', value->>'wiki', value->>'recording', value->>'bpm', ?2
    FROM json_each(?1) WHERE true`;

const MAKE_LISTS = `
  INSERT INTO lists (name)
  SELECT l.value FROM json_each(?1) p, json_each(p.value, '$.lists') l WHERE true
  ON CONFLICT DO NOTHING`;

const JOIN_LISTS = `
  INSERT INTO list_pieces (list_id, piece_id)
  SELECT lists.id, p.value->>'id' FROM json_each(?1) p, json_each(p.value, '$.lists') l JOIN lists ON lists.name = l.value WHERE true
  ON CONFLICT DO NOTHING`;

const DROP_EMPTY_LISTS = 'DELETE FROM lists WHERE id NOT IN (SELECT list_id FROM list_pieces)';
const COUNT = 'SELECT COUNT(*) AS n FROM pieces';

/**
 * Adds pieces. One that's already there keeps its details, and only joins the
 * lists, and the plan if it wasn't on it.
 */
export async function addPieces(env: Env, pieces: IdentifiedPiece[], now: number): Promise<AddResult> {
  const json = JSON.stringify(pieces);
  const results = await env.DB.batch<{ n: number }>([
    env.DB.prepare(COUNT),
    env.DB.prepare(
      `${INSERT} ON CONFLICT (id) DO UPDATE SET week = excluded.week, updated_at = excluded.updated_at
         WHERE pieces.week IS NULL AND excluded.week IS NOT NULL`,
    ).bind(json, now),
    env.DB.prepare(MAKE_LISTS).bind(json),
    env.DB.prepare(JOIN_LISTS).bind(json),
    env.DB.prepare(COUNT),
  ]);
  const added = (results[4]?.results[0]?.n ?? 0) - (results[0]?.results[0]?.n ?? 0);
  return { added, already: pieces.length - added };
}

/** Saves one piece exactly as given, adding it if it's new. */
export async function savePiece(env: Env, piece: IdentifiedPiece, now: number): Promise<void> {
  const json = JSON.stringify([piece]);
  await env.DB.batch([
    env.DB.prepare(
      `${INSERT} ON CONFLICT (id) DO UPDATE SET
         title = excluded.title, composer = excluded.composer, year = excluded.year, era = excluded.era, week = excluded.week,
         youtube = excluded.youtube, start_s = excluded.start_s, end_s = excluded.end_s, lead = excluded.lead,
         instruments = excluded.instruments, wikipedia = excluded.wikipedia, recording = excluded.recording,
         tempo = excluded.tempo, updated_at = excluded.updated_at`,
    ).bind(json, now),
    env.DB.prepare('DELETE FROM list_pieces WHERE piece_id = ?1').bind(piece.id),
    env.DB.prepare(MAKE_LISTS).bind(json),
    env.DB.prepare(JOIN_LISTS).bind(json),
    env.DB.prepare(DROP_EMPTY_LISTS),
  ]);
}

/** Its notes and its places on lists go with it. */
export async function removePiece(env: Env, id: string): Promise<void> {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM pieces WHERE id = ?1').bind(id),
    env.DB.prepare(DROP_EMPTY_LISTS),
  ]);
}
