import type { Env, Era, Library, SharedNote } from '../types';

interface PieceRow {
  id: string;
  title: string;
  composer: string;
  year: string;
  era: Era | '';
  week: number | null;
  youtube: string;
  start_s: number;
  end_s: number;
  lead: string;
  instruments: string;
  wikipedia: string;
  recording: string;
  tempo: number;
  updated_at: number;
  lists: string;
}

/** Everything the app shows, in the order it was added. */
export async function readLibrary(env: Env): Promise<Library> {
  const [pieces, notes] = await env.DB.batch([
    env.DB.prepare(
      `SELECT p.*, (SELECT json_group_array(l.name) FROM list_pieces lp JOIN lists l ON l.id = lp.list_id
                     WHERE lp.piece_id = p.id) AS lists
         FROM pieces p ORDER BY p.rowid`,
    ),
    env.DB.prepare('SELECT piece_id AS piece, at_s AS t, text, id AS at FROM notes ORDER BY id'),
  ]);
  return {
    pieces: ((pieces?.results ?? []) as PieceRow[]).map((r) => ({
      id: r.id,
      title: r.title,
      composer: r.composer,
      year: r.year,
      era: r.era,
      week: r.week,
      yt: r.youtube,
      start: r.start_s,
      end: r.end_s,
      lead: r.lead,
      inst: r.instruments,
      wiki: r.wikipedia,
      recording: r.recording,
      bpm: r.tempo,
      at: r.updated_at,
      lists: JSON.parse(r.lists) as string[],
    })),
    notes: (notes?.results ?? []) as SharedNote[],
  };
}
