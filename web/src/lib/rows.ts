import { clock } from './text';
import type { Piece } from './types';

/** Everything as a spreadsheet. */
export function toCsv(pieces: Piece[]): string {
  const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const head = ['Piece', 'Composer', 'Year', 'Era', 'Week', 'Lists', 'YouTube', 'Start', 'End', 'Lead instrument', 'Other instruments', 'Wikipedia', 'Recording', 'Tempo'];
  const rows = pieces.map((p) => [
    p.title, p.composer, p.year, p.era, p.week ?? '', p.lists.join(', '), p.yt ? `https://www.youtube.com/watch?v=${p.yt}` : '',
    p.start ? clock(p.start) : '', p.end ? clock(p.end) : '', p.lead ?? '', p.inst ?? '', p.wiki ?? '', p.recording ?? '', p.bpm || '',
  ]); // prettier-ignore
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\n');
}
