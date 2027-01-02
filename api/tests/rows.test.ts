import { describe, expect, it } from 'vitest';
import { mergePieces } from '../../web/src/lib/book';
import { rowsToPieces, table, toCsv } from '../../web/src/lib/rows';
import { idOf, parseYt, secs } from '../../web/src/lib/text';
import { pieceSchema } from '../src/lib/validate';

describe('pasted rows', () => {
  it("reads the sheet's own columns, quotes and accents included", () => {
    const csv = `Piece,Composer,Year,Era,YouTube,Lead instrument,Other instruments,Wikipedia,Recording,Tempo
"Piano Concerto No. 2 in E, mvt 2",Moszkowski,1898,Romantic,https://www.youtube.com/watch?v=4iXawr9iVjY,Piano,orchestra,Piano Concerto No. 2 (Moszkowski),"Markus Pawlik, Antoni Wit",76
Eclogue,Finzi,1927,20th century,https://youtu.be/rGO9LpZTpRU?t=1m5s,Piano,strings,Gerald Finzi,,65`;
    const { out, bad } = rowsToPieces(table(csv), false);
    expect(bad).toBe(0);
    expect(out[0]).toMatchObject({ title: 'Piano Concerto No. 2 in E, mvt 2', yt: '4iXawr9iVjY', recording: 'Markus Pawlik, Antoni Wit', bpm: 76, unseen: true });
    expect(out[1]).toMatchObject({ era: '20th century on', start: 65 });
  });

  it('reads plan rows without column names, and counts ones it cannot use', () => {
    const rows = table('2\tJan\tBoléro\tRavel\t1928\t20th century on\n\tJan\tNo week\tRavel\t1928\tRomantic\nfoo\tbar');
    const { out, bad } = rowsToPieces(rows, true);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ title: 'Boléro', week: 2, lead: 'Snare drum' });
    expect(bad).toBe(2);
  });

  it('gives back what the download wrote, in a form the API accepts', () => {
    const piece = { title: 'A "quoted", piece', composer: 'Dvořák', year: 'c. 1890', era: 'Romantic' as const, yt: 'zfP29uN33L8', start: 65, end: 0, lead: 'Cellos', inst: 'a, b', wiki: '', recording: '', bpm: 131 };
    const all = mergePieces({ pieces: [{ ...piece, id: idOf(piece), week: 3, at: 0, lists: [] }], notes: [] }, { pieces: {}, notes: [], gone: {}, log: [], heard: {}, off: {}, names: [], card: null });
    const { out } = rowsToPieces(table(toCsv(all)), true);
    expect(out[0]).toEqual({ ...piece, week: 3 });
    expect(pieceSchema.safeParse(out[0]).success).toBe(true);
  });
});

describe('links and times', () => {
  it('finds the video in any kind of YouTube link', () => {
    for (const link of ['https://youtu.be/zfP29uN33L8', 'https://www.youtube.com/watch?list=x&v=zfP29uN33L8', 'https://youtube.com/shorts/zfP29uN33L8', 'zfP29uN33L8']) {
      expect(parseYt(link)?.yt, link).toBe('zfP29uN33L8');
    }
    expect(parseYt('https://example.com/video')).toBeNull();
    expect([secs('1:05'), secs('1h1m1s'), secs('90'), secs('')]).toEqual([65, 3661, 90, 0]);
  });
});
