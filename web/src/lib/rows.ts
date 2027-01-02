import { enrich } from './book';
import { clock, parseYt, plain, secs } from './text';
import { ERAS, type LocalPiece, type Piece } from './types';

/** Column names we understand, and what each one is. The link can be in any column. */
const HEADS: Record<string, string> = {
  piece: 'title', title: 'title', song: 'title', track: 'title', name: 'title',
  composer: 'composer', artist: 'composer', by: 'composer',
  year: 'year', era: 'era', week: 'week',
  lead: 'lead', 'lead instrument': 'lead', instruments: 'inst', 'other instruments': 'inst',
  wikipedia: 'wiki', recording: 'recording', start: 'start', end: 'end', tempo: 'bpm', bpm: 'bpm',
}; // prettier-ignore
const DEFAULT_HEAD = ['week', 'month', 'title', 'composer', 'year', 'era'];

/** Rows copied from a spreadsheet, or the contents of a CSV file. */
export function table(text: string): string[][] {
  const sep = (text.split('\n')[0] ?? '').includes('\t') ? '\t' : ',';
  const rows: string[][] = [[]];
  let quoted = false;
  let cell = '';
  const endCell = () => {
    rows.at(-1)!.push(cell);
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === sep) endCell();
    else if (ch === '\n') {
      endCell();
      rows.push([]);
    } else if (ch !== '\r') cell += ch;
  }
  endCell();
  return rows.filter((r) => r.some((x) => x.trim()));
}

/**
 * Reads rows into pieces. `needsWeek` is for the plan, where a row without one
 * has nowhere to go. Rows that can't be used are counted in `bad`.
 */
export function rowsToPieces(rows: string[][], needsWeek: boolean): { out: LocalPiece[]; bad: number } {
  let head = DEFAULT_HEAD;
  const named = rows[0]?.some((x) => HEADS[plain(x)] === 'composer') ?? false;
  if (named) head = rows[0]!.map((x) => HEADS[plain(x)] ?? '');
  const out: LocalPiece[] = [];
  let bad = 0;
  for (const row of named ? rows.slice(1) : rows) {
    const get = (key: string) => (head.includes(key) ? (row[head.indexOf(key)] ?? '').trim() : '');
    const era = ERAS.find((e) => plain(e) === plain(get('era')) || plain(e) === plain(`${get('era')} on`)) ?? '';
    const week = Number(get('week')) || 0;
    // Without column names, a row with no era is probably laid out some other way.
    if (!get('title') || !get('composer') || (!named && !era) || (needsWeek && !week)) {
      bad++;
      continue;
    }
    const link = row.filter((x) => /youtu\.?be/.test(x)).map(parseYt).find(Boolean);
    out.push(
      enrich({
        title: get('title'),
        composer: get('composer'),
        year: get('year'),
        era,
        yt: link?.yt ?? '',
        start: secs(get('start')) || link?.start || 0,
        end: secs(get('end')),
        lead: get('lead'),
        inst: get('inst'),
        wiki: get('wiki'),
        recording: get('recording'),
        bpm: Number(get('bpm')) || 0,
        ...(week ? { week } : { unseen: true }),
      }),
    );
  }
  return { out, bad };
}

/** Everything as a spreadsheet, with columns rowsToPieces can read back. */
export function toCsv(pieces: Piece[]): string {
  const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const head = ['Piece', 'Composer', 'Year', 'Era', 'Week', 'Lists', 'YouTube', 'Start', 'End', 'Lead instrument', 'Other instruments', 'Wikipedia', 'Recording', 'Tempo'];
  const rows = pieces.map((p) => [
    p.title, p.composer, p.year, p.era, p.week ?? '', p.lists.join(', '), p.yt ? `https://www.youtube.com/watch?v=${p.yt}` : '',
    p.start ? clock(p.start) : '', p.end ? clock(p.end) : '', p.lead ?? '', p.inst ?? '', p.wiki ?? '', p.recording ?? '', p.bpm || '',
  ]); // prettier-ignore
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\n');
}
